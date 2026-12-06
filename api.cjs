const { authMiddleware } = require('./auth.cjs');
const db = require('./db.cjs');

// rutas de la API (protegidas)
function apiRoutes(app) {
  // transacciones
  app.get('/api/transactions', authMiddleware, (req, res) => {
    try {
      const data = db.getTransactions(req.userId);
      res.json({ data, error: null });
    } catch (err) {
      console.error('GET /api/transactions error:', err);
      res.status(500).json({ error: 'Error al obtener transacciones' });
    }
  });

  app.post('/api/transactions', authMiddleware, (req, res) => {
    try {
      // los pagos de tarjeta solo se crean por /api/card-payments (asi quedan ligados y cuadran con la deuda)
      const body = req.body.source === 'credit_payment' ? { ...req.body, source: 'debit', credit_card_id: null } : req.body;
      const tx = db.createTransaction({ ...body, user_id: req.userId });
      // compra con tarjeta de credito: sube la deuda
      if (body.credit_card_id && body.type === 'expense') {
        db.adjustCardDebt(body.credit_card_id, req.userId, Number(body.amount) || 0);
      }
      res.json({ data: tx, error: null });
    } catch (err) {
      console.error('POST /api/transactions error:', err);
      res.status(500).json({ error: 'Error al crear transacción' });
    }
  });

  app.put('/api/transactions/:id', authMiddleware, (req, res) => {
    try {
      const tx = db.updateTransactionCascade(req.params.id, req.userId, req.body);
      if (!tx) return res.status(404).json({ error: 'Transacción no encontrada' });
      res.json({ data: tx, error: null });
    } catch (err) {
      console.error('PUT /api/transactions error:', err);
      res.status(500).json({ error: 'Error al actualizar transacción' });
    }
  });

  app.delete('/api/transactions/:id', authMiddleware, (req, res) => {
    try {
      db.deleteTransactionCascade(req.params.id, req.userId);
      res.json({ data: null, error: null });
    } catch (err) {
      console.error('DELETE /api/transactions error:', err);
      res.status(500).json({ error: 'Error al eliminar transacción' });
    }
  });

  // categorias
  app.get('/api/categories', authMiddleware, (req, res) => {
    try {
      const data = db.getCategories(req.userId);
      res.json({ data, error: null });
    } catch (err) {
      console.error('GET /api/categories error:', err);
      res.status(500).json({ error: 'Error al obtener categorías' });
    }
  });

  app.post('/api/categories', authMiddleware, (req, res) => {
    try {
      const cat = db.createCategory({ ...req.body, user_id: req.userId });
      res.json({ data: cat, error: null });
    } catch (err) {
      console.error('POST /api/categories error:', err);
      res.status(500).json({ error: 'Error al crear categoría' });
    }
  });

  app.put('/api/categories/:id', authMiddleware, (req, res) => {
    try {
      const cat = db.updateCategory(req.params.id, req.userId, req.body || {});
      if (!cat) return res.status(404).json({ error: 'Categoría no encontrada' });
      res.json({ data: cat, error: null });
    } catch (err) {
      console.error('PUT /api/categories error:', err);
      res.status(500).json({ error: 'Error al actualizar categoría' });
    }
  });

  app.delete('/api/categories/:id', authMiddleware, (req, res) => {
    try {
      db.deleteCategory(req.params.id, req.userId);
      res.json({ data: null, error: null });
    } catch (err) {
      console.error('DELETE /api/categories error:', err);
      res.status(500).json({ error: 'Error al eliminar categoría' });
    }
  });

  // cuentas
  app.get('/api/accounts', authMiddleware, (req, res) => {
    try {
      const data = db.getAccounts(req.userId);
      res.json({ data, error: null });
    } catch (err) {
      console.error('GET /api/accounts error:', err);
      res.status(500).json({ error: 'Error al obtener cuentas' });
    }
  });

  app.post('/api/accounts', authMiddleware, (req, res) => {
    try {
      const acct = db.createAccount({ ...req.body, user_id: req.userId });
      res.json({ data: acct, error: null });
    } catch (err) {
      console.error('POST /api/accounts error:', err);
      res.status(500).json({ error: 'Error al crear cuenta' });
    }
  });

  app.put('/api/accounts/:id', authMiddleware, (req, res) => {
    try {
      const acct = db.updateAccount(req.params.id, req.userId, req.body || {});
      if (!acct) return res.status(404).json({ error: 'Cuenta no encontrada' });
      res.json({ data: acct, error: null });
    } catch (err) {
      console.error('PUT /api/accounts error:', err);
      res.status(500).json({ error: 'Error al actualizar cuenta' });
    }
  });

  app.delete('/api/accounts/:id', authMiddleware, (req, res) => {
    try {
      db.deleteAccount(req.params.id, req.userId);
      res.json({ data: null, error: null });
    } catch (err) {
      console.error('DELETE /api/accounts error:', err);
      res.status(500).json({ error: 'Error al eliminar cuenta' });
    }
  });

  // feedback
  app.post('/api/feedback', authMiddleware, (req, res) => {
    try {
      db.createFeedback({ ...req.body, user_id: req.userId });
      res.json({ data: null, error: null });
    } catch (err) {
      console.error('POST /api/feedback error:', err);
      res.status(500).json({ error: 'Error al enviar feedback' });
    }
  });

  // suscripciones
  app.get('/api/subscriptions', authMiddleware, (req, res) => {
    try {
      const data = db.getSubscriptions(req.userId);
      res.json({ data, error: null });
    } catch (err) {
      console.error('GET /api/subscriptions error:', err);
      res.status(500).json({ error: 'Error al obtener suscripciones' });
    }
  });

  app.post('/api/subscriptions', authMiddleware, (req, res) => {
    try {
      const sub = db.createSubscription({ ...req.body, user_id: req.userId });
      res.json({ data: sub, error: null });
    } catch (err) {
      console.error('POST /api/subscriptions error:', err);
      res.status(500).json({ error: 'Error al crear suscripción' });
    }
  });

  app.put('/api/subscriptions/:id', authMiddleware, (req, res) => {
    try {
      const sub = db.updateSubscription(req.params.id, req.userId, req.body);
      if (!sub) return res.status(404).json({ error: 'Suscripción no encontrada' });
      res.json({ data: sub, error: null });
    } catch (err) {
      console.error('PUT /api/subscriptions error:', err);
      res.status(500).json({ error: 'Error al actualizar suscripción' });
    }
  });

  app.delete('/api/subscriptions/:id', authMiddleware, (req, res) => {
    try {
      db.deleteSubscription(req.params.id, req.userId);
      res.json({ data: null, error: null });
    } catch (err) {
      console.error('DELETE /api/subscriptions error:', err);
      res.status(500).json({ error: 'Error al eliminar suscripción' });
    }
  });

  // tarjetas de credito
  app.get('/api/credit-cards', authMiddleware, (req, res) => {
    try {
      const data = db.getCreditCards(req.userId);
      res.json({ data, error: null });
    } catch (err) {
      console.error('GET /api/credit-cards error:', err);
      res.status(500).json({ error: 'Error al obtener tarjetas' });
    }
  });

  app.post('/api/credit-cards', authMiddleware, (req, res) => {
    try {
      const card = db.createCreditCard({ ...req.body, user_id: req.userId });
      res.json({ data: card, error: null });
    } catch (err) {
      console.error('POST /api/credit-cards error:', err);
      res.status(500).json({ error: 'Error al crear tarjeta' });
    }
  });

  app.put('/api/credit-cards/:id', authMiddleware, (req, res) => {
    try {
      const card = db.updateCreditCard(req.params.id, req.userId, req.body);
      if (!card) return res.status(404).json({ error: 'Tarjeta no encontrada' });
      res.json({ data: card, error: null });
    } catch (err) {
      console.error('PUT /api/credit-cards error:', err);
      res.status(500).json({ error: 'Error al actualizar tarjeta' });
    }
  });

  app.delete('/api/credit-cards/:id', authMiddleware, (req, res) => {
    try {
      db.deleteCreditCard(req.params.id, req.userId);
      res.json({ data: null, error: null });
    } catch (err) {
      console.error('DELETE /api/credit-cards error:', err);
      res.status(500).json({ error: 'Error al eliminar tarjeta' });
    }
  });

  // pagos de tarjetas
  app.get('/api/credit-cards/:cardId/payments', authMiddleware, (req, res) => {
    try {
      const data = db.getCardPayments(req.params.cardId, req.userId);
      res.json({ data, error: null });
    } catch (err) {
      console.error('GET /api/credit-cards/:cardId/payments error:', err);
      res.status(500).json({ error: 'Error al obtener pagos' });
    }
  });

  app.get('/api/card-payments', authMiddleware, (req, res) => {
    try {
      const data = db.getAllCardPayments(req.userId);
      res.json({ data, error: null });
    } catch (err) {
      console.error('GET /api/card-payments error:', err);
      res.status(500).json({ error: 'Error al obtener pagos' });
    }
  });

  app.post('/api/card-payments', authMiddleware, (req, res) => {
    try {
      if (!(Number(req.body.amount) > 0)) return res.status(400).json({ error: 'Monto inválido' });
      // baja la deuda y crea el movimiento en la cuenta de origen, todo junto
      const payment = db.createCardPayment({ ...req.body, user_id: req.userId });
      if (!payment) return res.status(404).json({ error: 'Tarjeta no encontrada' });
      res.json({ data: payment, error: null });
    } catch (err) {
      console.error('POST /api/card-payments error:', err);
      res.status(500).json({ error: 'Error al registrar pago' });
    }
  });

  app.delete('/api/card-payments/:id', authMiddleware, (req, res) => {
    try {
      db.deleteCardPayment(req.params.id, req.userId);
      res.json({ data: null, error: null });
    } catch (err) {
      console.error('DELETE /api/card-payments error:', err);
      res.status(500).json({ error: 'Error al eliminar pago' });
    }
  });

  // perfil y ajustes del usuario
  app.get('/api/user/profile', authMiddleware, (req, res) => {
    try {
      const profile = db.getUserProfile(req.userId);
      res.json({ data: profile, error: null });
    } catch (err) {
      console.error('GET /api/user/profile error:', err);
      res.status(500).json({ error: 'Error al obtener perfil' });
    }
  });

  app.put('/api/user/profile', authMiddleware, (req, res) => {
    try {
      const profile = db.updateUserProfile(req.userId, req.body);
      res.json({ data: profile, error: null });
    } catch (err) {
      console.error('PUT /api/user/profile error:', err);
      res.status(500).json({ error: 'Error al actualizar perfil' });
    }
  });

  app.put('/api/user/password', authMiddleware, async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body;
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: 'Contraseña actual y nueva requeridas' });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
      }

      const bcrypt = require('bcryptjs');
      const user = db.getDb().prepare('SELECT password_hash FROM users WHERE id = ?').get(req.userId);
      if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

      const valid = await bcrypt.compare(currentPassword, user.password_hash);
      if (!valid) return res.status(401).json({ error: 'Contraseña actual incorrecta' });

      const newHash = await bcrypt.hash(newPassword, 10);
      db.updateUserPassword(req.userId, user.password_hash, newHash);
      res.json({ data: { success: true }, error: null });
    } catch (err) {
      console.error('PUT /api/user/password error:', err);
      res.status(500).json({ error: 'Error al cambiar contraseña' });
    }
  });

  app.get('/api/user/settings', authMiddleware, (req, res) => {
    try {
      const settings = db.getUserSettings(req.userId);
      res.json({ data: settings, error: null });
    } catch (err) {
      console.error('GET /api/user/settings error:', err);
      res.status(500).json({ error: 'Error al obtener configuración' });
    }
  });

  app.put('/api/user/settings', authMiddleware, (req, res) => {
    try {
      const settings = db.updateUserSettings(req.userId, req.body);
      res.json({ data: settings, error: null });
    } catch (err) {
      console.error('PUT /api/user/settings error:', err);
      res.status(500).json({ error: 'Error al actualizar configuración' });
    }
  });

  // apariencia personalizada (paleta, blobs, grano). Se sanea todo: solo claves y rangos conocidos.
  const PRESETS = ['aurora', 'oceano', 'atardecer', 'bosque', 'neon', 'grafito', 'custom'];
  const HEX = /^#[0-9a-fA-F]{6}$/;
  const clamp = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const sanitizeAppearance = (b) => {
    const o = b && typeof b === 'object' ? b : {};
    return {
      preset: PRESETS.includes(o.preset) ? o.preset : 'aurora',
      customA: HEX.test(o.customA) ? o.customA : '#6622d6',
      customB: HEX.test(o.customB) ? o.customB : '#ff2a85',
      intensity: clamp(o.intensity, 0.3, 1.5, 1),
      speed: clamp(o.speed, 0.2, 2.5, 1),
      grain: clamp(o.grain, 0, 2, 1),
    };
  };

  app.get('/api/user/appearance', authMiddleware, (req, res) => {
    try {
      res.json({ data: db.getUserAppearance(req.userId), error: null });
    } catch (err) {
      console.error('GET /api/user/appearance error:', err);
      res.status(500).json({ error: 'Error al obtener apariencia' });
    }
  });

  app.put('/api/user/appearance', authMiddleware, (req, res) => {
    try {
      const data = db.setUserAppearance(req.userId, sanitizeAppearance(req.body));
      res.json({ data, error: null });
    } catch (err) {
      console.error('PUT /api/user/appearance error:', err);
      res.status(500).json({ error: 'Error al guardar apariencia' });
    }
  });

  app.delete('/api/user/account', authMiddleware, async (req, res) => {
    try {
      const { password } = req.body;
      if (!password) {
        return res.status(400).json({ error: 'Contraseña requerida para eliminar la cuenta' });
      }
      const bcrypt = require('bcryptjs');
      const user = db.getDb().prepare('SELECT password_hash FROM users WHERE id = ?').get(req.userId);
      if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) return res.status(401).json({ error: 'Contraseña incorrecta' });

      db.deleteUserAccount(req.userId);
      res.json({ data: { success: true }, error: null });
    } catch (err) {
      console.error('DELETE /api/user/account error:', err);
      res.status(500).json({ error: 'Error al eliminar cuenta' });
    }
  });
}

module.exports = { apiRoutes };
