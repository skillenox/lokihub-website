const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./db.cjs');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error('JWT_SECRET es obligatorio: defínelo como variable de entorno');
const JWT_EXPIRES_IN = '30d';

// middleware de autenticacion JWT
function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token requerido' });
  }

  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, JWT_SECRET);
    req.userId = payload.sub;
    req.userEmail = payload.email;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

// rutas de autenticacion
function authRoutes(app) {
  // ── cuenta única de pako.lol: Críptico es la principal (entra con Google) ──
  // El navegador pide un pase a criptico.pako.lol/api/pase-pako y aquí se canjea; la cuenta local queda unida a ella.
  const pakoColumna = () => {
    const cols = db.getDb().prepare('PRAGMA table_info(users)').all().map((c) => c.name);
    if (!cols.includes('pako_sub')) db.getDb().exec('ALTER TABLE users ADD COLUMN pako_sub TEXT');
  };
  const canjearPase = async (pase) => {
    const r = await fetch('https://criptico.pako.lol/api/pase-pako/canjear', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-criptico': '1' }, body: JSON.stringify({ pase }),
    });
    if (!r.ok) throw new Error('pase');
    return r.json();
  };
  // huella de la cuenta: la misma que calcula Críptico, para saber si esta sesión es la de la cuenta de pako.lol
  // el nombre y el correo de la cuenta de pako.lol mandan también aquí
  const sincronizarPako = (q, id, d) => {
    if (d.nombre) {
      q.prepare('INSERT INTO user_settings (user_id) VALUES (?) ON CONFLICT(user_id) DO NOTHING').run(id);
      q.prepare("UPDATE user_settings SET display_name = ?, updated_at = datetime('now') WHERE user_id = ?").run(String(d.nombre).slice(0, 40), id);
    }
    const email = String(d.email || '').toLowerCase();
    if (email && !q.prepare('SELECT 1 FROM users WHERE email = ? AND id <> ?').get(email, id)) q.prepare('UPDATE users SET email = ? WHERE id = ?').run(email, id);
  };
  const refPako = (sub) => crypto.createHash('sha256').update('pako:' + sub).digest('hex').slice(0, 16);
  // lo que el perfil de pako.lol muestra de esta app; el pase de Críptico dice de quién es
  const progresoPako = (q, u) => {
    const n = q.prepare('SELECT COUNT(*) n, MAX(date) ultima FROM transactions WHERE user_id = ?').get(u.id);
    const cuentas = q.prepare('SELECT COUNT(*) n FROM accounts WHERE user_id = ?').get(u.id).n;
    return { nombre: null, datos: [['Movimientos', String(n.n)], ['Cuentas', String(cuentas)], ['Último', n.ultima ? String(n.ultima).slice(0, 10) : '—']] };
  };
  app.get('/api/pako/progreso', async (req, res) => {
    res.set({ 'Access-Control-Allow-Origin': 'https://pako.lol', 'Cache-Control': 'no-store' });
    let d;
    try { d = await canjearPase(String(req.query.pase || '').slice(0, 100)); } catch { return res.status(401).json({ error: 'Pase inválido' }); }
    pakoColumna();
    const q = db.getDb();
    const u = q.prepare('SELECT * FROM users WHERE pako_sub = ?').get(d.sub);
    res.json(u ? { cuenta: true, ...progresoPako(q, u) } : { cuenta: false });
  });
  // el perfil de pako.lol cierra la sesión en todas las apps a la vez
  app.post('/api/pako/salir', (req, res) => res.json({ ok: true }));   // la sesión es un JWT: el navegador lo suelta
  app.get('/api/pako/estado', (req, res) => {
    pakoColumna();
    const u = (() => { const h = req.headers.authorization || ''; try { return h.startsWith('Bearer ') ? db.getDb().prepare('SELECT * FROM users WHERE id = ?').get(jwt.verify(h.slice(7), JWT_SECRET).sub) : null; } catch { return null; } })();
    res.json({ cuenta: !!u, unida: !!(u && u.pako_sub), ref: u && u.pako_sub ? refPako(u.pako_sub) : null, nombre: u ? ((db.getDb().prepare('SELECT display_name FROM user_settings WHERE user_id = ?').get(u.id) || {}).display_name || null) : null, email: u ? u.email : null });
  });
  app.post('/api/pako/entrar', async (req, res) => {
    let d;
    try { d = await canjearPase(String((req.body || {}).pase || '')); } catch { return res.status(401).json({ error: 'No se pudo confirmar tu cuenta de Google' }); }
    pakoColumna();
    const q = db.getDb();
    const actual = (() => { const h = req.headers.authorization || ''; try { return h.startsWith('Bearer ') ? db.getDb().prepare('SELECT * FROM users WHERE id = ?').get(jwt.verify(h.slice(7), JWT_SECRET).sub) : null; } catch { return null; } })();
    let u = q.prepare('SELECT * FROM users WHERE pako_sub = ?').get(d.sub);
    if (actual && !actual.pako_sub) {                                                   // la cuenta con la que entraste aquí se une, con todo lo suyo
      if (u) q.prepare('UPDATE users SET pako_sub = NULL WHERE id = ?').run(u.id);      // y suelta la que Google tuviera
      u = actual;
    }
    if (!u && d.email) u = q.prepare('SELECT * FROM users WHERE email = ? AND pako_sub IS NULL').get(String(d.email).toLowerCase());
    if (!u) {
      u = db.createUser(String(d.email || db.uuid() + '@pako.lol').toLowerCase(), 'pako$');
    }
    q.prepare('UPDATE users SET pako_sub = ? WHERE id = ?').run(d.sub, u.id);
    sincronizarPako(q, u.id, d);
    const token = jwt.sign({ email: u.email }, JWT_SECRET, { subject: u.id, expiresIn: JWT_EXPIRES_IN });
    res.json({ token });
  });

  // registro
  app.post('/api/auth/signup', async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: 'Email y contraseña requeridos' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
      }

      const existing = db.getUserByEmail(email);
      if (existing) {
        return res.status(409).json({ error: 'Este email ya está registrado' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = db.createUser(email, passwordHash);

      const token = jwt.sign({ email: user.email }, JWT_SECRET, {
        subject: user.id,
        expiresIn: JWT_EXPIRES_IN,
      });

      res.json({
        user: { id: user.id, email: user.email },
        session: { access_token: token, expires_in: 2592000 },
      });
    } catch (err) {
      console.error('Signup error:', err);
      res.status(500).json({ error: 'Error al crear la cuenta' });
    }
  });

  // inicio de sesion
  app.post('/api/auth/signin', async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: 'Email y contraseña requeridos' });
      }

      const user = db.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ error: 'Credenciales inválidas' });
      }

      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) {
        return res.status(401).json({ error: 'Credenciales inválidas' });
      }

      const token = jwt.sign({ email: user.email }, JWT_SECRET, {
        subject: user.id,
        expiresIn: JWT_EXPIRES_IN,
      });

      res.json({
        user: { id: user.id, email: user.email },
        session: { access_token: token, expires_in: 2592000 },
      });
    } catch (err) {
      console.error('Signin error:', err);
      res.status(500).json({ error: 'Error al iniciar sesión' });
    }
  });

  // validar sesion (token)
  app.get('/api/auth/session', authMiddleware, (req, res) => {
    const user = db.getUserById(req.userId);
    if (!user) {
      return res.status(401).json({ error: 'Usuario no encontrado' });
    }
    res.json({ user });
  });
}

module.exports = { authMiddleware, authRoutes };
