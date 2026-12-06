const express = require('express');
const path = require('path');
const cors = require('cors');
const crypto = require('crypto');
const { authRoutes } = require('./auth.cjs');
const { apiRoutes } = require('./api.cjs');

// generar JWT_SECRET aleatorio si no esta en .env
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) {
  console.log('[AUTH] JWT_SECRET not set - using random secret');
  process.env.JWT_SECRET = JWT_SECRET;
}

const app = express();
app.use(cors());
app.use(express.json());

// rutas de autenticacion y api
authRoutes(app);
apiRoutes(app);

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_BASE_URL = 'https://api.deepseek.com/v1';
const DEEPRELAY_API_KEY = process.env.DEEPRELAY_API_KEY;
const DEEPRELAY_BASE_URL = 'https://api.deeprelay.ai/v1';

// proveedores en orden: Deeprelay (deepseek v4.1 flash, plan mensual) y si falla, DeepSeek directo
const PROVIDERS = [
  DEEPRELAY_API_KEY && { name: 'deeprelay', url: DEEPRELAY_BASE_URL, key: DEEPRELAY_API_KEY, model: 'deeprelay/deepseek-v4.1-flash' },
  DEEPSEEK_API_KEY && { name: 'deepseek', url: DEEPSEEK_BASE_URL, key: DEEPSEEK_API_KEY, model: 'deepseek-v4-flash' },
].filter(Boolean);

// solo estos modelos estan permitidos
const ALLOWED_MODELS = ['deepseek-v4-flash'];

// rate limiting sencillo (en memoria)
const requestCounts = new Map();
const BLOCKED_IPS = new Set();

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_PER_WINDOW = 15;
const RATE_LIMIT_HOURLY_MAX = 100;
const hourlyCounts = new Map();

function getClientIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim()
    || req.headers['x-real-ip']
    || req.connection.remoteAddress
    || req.ip;
}

function isRateLimited(ip) {
  const now = Date.now();
  if (BLOCKED_IPS.has(ip)) {
    return { limited: true, reason: 'IP bloqueada por comportamiento sospechoso' };
  }
  let minuteData = requestCounts.get(ip);
  if (!minuteData || now - minuteData.windowStart > RATE_LIMIT_WINDOW_MS) {
    minuteData = { count: 0, windowStart: now };
    requestCounts.set(ip, minuteData);
  }
  minuteData.count++;
  if (minuteData.count > RATE_LIMIT_MAX_PER_WINDOW) {
    console.warn('[SECURITY] Rate limit exceeded (per-minute) by IP:', ip);
    return { limited: true, reason: 'Demasiadas peticiones. Intenta de nuevo en un minuto.' };
  }
  let hourData = hourlyCounts.get(ip);
  if (!hourData || now - hourData.windowStart > 60 * 60 * 1000) {
    hourData = { count: 0, windowStart: now };
    hourlyCounts.set(ip, hourData);
  }
  hourData.count++;
  if (hourData.count > RATE_LIMIT_HOURLY_MAX) {
    console.warn('[SECURITY] Rate limit exceeded (per-hour) by IP:', ip, 'Blocking IP.');
    BLOCKED_IPS.add(ip);
    return { limited: true, reason: 'Limite horario excedido. IP bloqueada temporalmente.' };
  }
  return { limited: false };
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, data] of requestCounts) {
    if (now - data.windowStart > RATE_LIMIT_WINDOW_MS * 2) {
      requestCounts.delete(ip);
    }
  }
  for (const [ip, data] of hourlyCounts) {
    if (now - data.windowStart > 60 * 60 * 1000 * 2) {
      hourlyCounts.delete(ip);
    }
  }
}, 10 * 60 * 1000);

app.post('/api/chat', async (req, res) => {
  const clientIp = getClientIp(req);
  const userAgent = req.headers['user-agent'] || 'unknown';
  console.log('[API] /api/chat from IP=' + clientIp + ' UA="' + userAgent + '"');
  const rateCheck = isRateLimited(clientIp);
  if (rateCheck.limited) {
    console.warn('[SECURITY] BLOCKED /api/chat from IP=' + clientIp + ': ' + rateCheck.reason);
    return res.status(429).json({ error: rateCheck.reason });
  }
  if (!PROVIDERS.length) {
    return res.status(500).json({ error: 'falta la api key de la IA' });
  }
  try {
    const { messages, tools, model } = req.body;
    const requestedModel = model || 'deepseek-v4-flash';
    if (!ALLOWED_MODELS.includes(requestedModel)) {
      console.warn('[SECURITY] BLOCKED invalid model "' + requestedModel + '" from IP=' + clientIp);
      return res.status(403).json({ error: 'Modelo no permitido' });
    }
    let lastStatus = 502;
    for (const p of PROVIDERS) {
      const body = {
        model: p.model,
        // reasoning_content solo lo entiende DeepSeek directo
        messages: p.name === 'deepseek' ? messages : messages.map(({ reasoning_content, ...m }) => m),
        tools: tools || undefined,
        tool_choice: tools ? 'auto' : undefined,
        max_tokens: 1024,
      };
      try {
        const response = await fetch(p.url + '/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + p.key,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(30000),
        });
        if (response.ok) {
          const data = await response.json();
          return res.json(data);
        }
        lastStatus = response.status;
        console.error('error ' + p.name + ' (' + response.status + '):', (await response.text()).slice(0, 500));
      } catch (err) {
        console.error('error ' + p.name + ':', err.message);
      }
    }
    res.status(lastStatus).json({ error: 'la IA fallo, revisa los logs' });
  } catch (err) {
    console.error('crash en /api/chat:', err);
    res.status(500).json({ error: 'algo se rompio en el servidor' });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(express.static(path.join(__dirname, 'dist')));

app.use((_req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('PakoCoin corriendo en el puerto ' + PORT);
  console.log('[SECURITY] Modelos permitidos: ' + ALLOWED_MODELS.join(', '));
  console.log('[IA] proveedores: ' + PROVIDERS.map((p) => p.name + '/' + p.model).join(' -> '));
  console.log('[SECURITY] Rate limit: ' + RATE_LIMIT_MAX_PER_WINDOW + '/min, ' + RATE_LIMIT_HOURLY_MAX + '/hora por IP');
});
