const Database = require('better-sqlite3');
const path = require('path');
const crypto = require('crypto');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'lokicoin.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initSchema();
  }
  return db;
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT DEFAULT 'Sin categoría',
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      date TEXT,
      account_id TEXT,
      category_id TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      color TEXT DEFAULT '#7B2FBE',
      icon TEXT DEFAULT 'tag',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      type TEXT DEFAULT 'bank',
      initial_balance REAL DEFAULT 0,
      icon TEXT DEFAULT 'wallet',
      color TEXT DEFAULT '#00E5FF',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      display_name TEXT DEFAULT '',
      notifications_enabled INTEGER DEFAULT 1,
      theme TEXT DEFAULT 'dark',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_appearance (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      amount REAL NOT NULL,
      billing_cycle TEXT NOT NULL CHECK(billing_cycle IN ('weekly', 'biweekly', 'monthly', 'quarterly', 'biannual', 'annual')),
      next_billing TEXT,
      category TEXT DEFAULT 'Sin categoría',
      color TEXT DEFAULT '#00E5FF',
      icon TEXT DEFAULT 'repeat',
      active INTEGER DEFAULT 1,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_user ON transactions(user_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
    CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id);
    CREATE INDEX IF NOT EXISTS idx_accounts_user ON accounts(user_id);
    CREATE INDEX IF NOT EXISTS idx_feedback_user ON feedback(user_id);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);

    CREATE TABLE IF NOT EXISTS credit_cards (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      bank TEXT DEFAULT '',
      total_debt REAL NOT NULL DEFAULT 0,
      credit_limit REAL DEFAULT 0,
      interest_rate REAL DEFAULT 0,
      monthly_payment REAL DEFAULT 0,
      cutoff_date INTEGER DEFAULT 1,
      payment_due_date INTEGER DEFAULT 15,
      current_quota INTEGER DEFAULT 0,
      total_quotas INTEGER DEFAULT 0,
      quota_amount REAL DEFAULT 0,
      color TEXT DEFAULT '#FF6B5E',
      icon TEXT DEFAULT 'credit-card',
      active INTEGER DEFAULT 1,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS card_payments (
      id TEXT PRIMARY KEY,
      card_id TEXT NOT NULL REFERENCES credit_cards(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount REAL NOT NULL,
      payment_date TEXT NOT NULL,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_credit_cards_user ON credit_cards(user_id);
    CREATE INDEX IF NOT EXISTS idx_card_payments_card ON card_payments(card_id);
    CREATE INDEX IF NOT EXISTS idx_card_payments_user ON card_payments(user_id);
  `);

  // migracion: agregar columnas nuevas a transactions (si no existen)
  try { db.exec("ALTER TABLE transactions ADD COLUMN credit_card_id TEXT REFERENCES credit_cards(id)"); } catch (e) { /* ya existe */ }
  try { db.exec("ALTER TABLE transactions ADD COLUMN source TEXT DEFAULT 'debit'"); } catch (e) { /* ya existe */ }

  // migracion: pagos recurrentes (servicios + suscripciones)
  try { db.exec("ALTER TABLE subscriptions ADD COLUMN kind TEXT DEFAULT 'subscription'"); } catch (e) { /* ya existe */ }
  try { db.exec("ALTER TABLE subscriptions ADD COLUMN account_id TEXT"); } catch (e) { /* ya existe */ }
  try { db.exec("ALTER TABLE subscriptions ADD COLUMN variable INTEGER DEFAULT 0"); } catch (e) { /* ya existe */ }
  try { db.exec("ALTER TABLE subscriptions ADD COLUMN last_paid TEXT"); } catch (e) { /* ya existe */ }

  // migracion: pagos de tarjeta ligados a su cuenta de origen y a su movimiento
  try { db.exec("ALTER TABLE card_payments ADD COLUMN account_id TEXT"); } catch (e) { /* ya existe */ }
  try { db.exec("ALTER TABLE card_payments ADD COLUMN transaction_id TEXT"); } catch (e) { /* ya existe */ }

  // migracion de datos (una sola vez, versionada con user_version)
  const version = db.pragma('user_version', { simple: true });
  if (version < 1) {
    // las fechas elegidas a mano se guardaban como medianoche UTC ("2026-10-20T00:00:00.000Z") o sin hora,
    // y en Colombia se veian un dia antes. Se pasan al mediodia UTC: el mismo dia en cualquier zona de America/Europa.
    db.exec(`
      UPDATE transactions SET date = substr(date, 1, 10) || 'T12:00:00.000Z' WHERE date LIKE '____-__-__T00:00:00.000Z';
      UPDATE transactions SET date = date || 'T12:00:00.000Z' WHERE length(date) = 10;
    `);
    db.pragma('user_version = 1');
  }
}

// Solo se pueden actualizar columnas reales de la tabla (nunca id/user_id/created_at).
// Evita que las claves de req.body se interpolen en el SQL.
function allowedColumns(table) {
  return getDb().prepare(`PRAGMA table_info(${table})`).all()
    .map((c) => c.name)
    .filter((n) => !['id', 'user_id', 'created_at'].includes(n));
}
function safeUpdate(table, id, userId, updates) {
  const allowed = new Set(allowedColumns(table));
  const fields = [];
  const values = [];
  for (const [key, value] of Object.entries(updates || {})) {
    if (!allowed.has(key)) continue;
    fields.push(`${key} = ?`);
    values.push(typeof value === 'boolean' ? (value ? 1 : 0) : value);
  }
  if (fields.length === 0) return null;
  values.push(id, userId);
  getDb().prepare(`UPDATE ${table} SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`).run(...values);
  return getDb().prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
}

function uuid() {
  return crypto.randomUUID();
}

// usuarios
function createUser(email, passwordHash) {
  const id = uuid();
  getDb().prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)').run(id, email, passwordHash);
  return { id, email };
}

function getUserByEmail(email) {
  return getDb().prepare('SELECT * FROM users WHERE email = ?').get(email);
}

function getUserById(id) {
  return getDb().prepare('SELECT id, email, created_at FROM users WHERE id = ?').get(id);
}

// transacciones
function getTransactions(userId) {
  return getDb().prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC, created_at DESC').all(userId);
}

function createTransaction(tx) {
  const id = uuid();
  getDb().prepare(`
    INSERT INTO transactions (id, user_id, description, amount, category, type, date, account_id, category_id, credit_card_id, source)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, tx.user_id, tx.description, tx.amount, tx.category, tx.type, tx.date, tx.account_id || null, tx.category_id || null, tx.credit_card_id || null, tx.source || 'debit');
  return getDb().prepare('SELECT * FROM transactions WHERE id = ?').get(id);
}

function updateTransaction(id, userId, updates) {
  return safeUpdate('transactions', id, userId, updates);
}

function deleteTransaction(id, userId) {
  return getDb().prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?').run(id, userId);
}

// categorias
function getCategories(userId) {
  return getDb().prepare('SELECT * FROM categories WHERE user_id = ? ORDER BY created_at ASC').all(userId);
}

function createCategory(cat) {
  const id = uuid();
  getDb().prepare('INSERT INTO categories (id, user_id, name, color, icon) VALUES (?, ?, ?, ?, ?)').run(id, cat.user_id, cat.name, cat.color, cat.icon);
  return getDb().prepare('SELECT * FROM categories WHERE id = ?').get(id);
}

function updateCategory(id, userId, updates) {
  const before = getDb().prepare('SELECT name FROM categories WHERE id = ? AND user_id = ?').get(id, userId);
  if (!before) return null;
  const clean = {};
  if (typeof updates.name === 'string' && updates.name.trim()) clean.name = updates.name.trim().slice(0, 40);
  if (typeof updates.color === 'string') clean.color = updates.color;
  if (typeof updates.icon === 'string') clean.icon = updates.icon;
  const run = getDb().transaction(() => {
    const row = safeUpdate('categories', id, userId, clean);
    // los movimientos y pagos recurrentes guardan la categoria por nombre: renombrar en cascada
    if (clean.name && clean.name !== before.name) {
      getDb().prepare('UPDATE transactions SET category = ? WHERE category = ? AND user_id = ?').run(clean.name, before.name, userId);
      getDb().prepare('UPDATE subscriptions SET category = ? WHERE category = ? AND user_id = ?').run(clean.name, before.name, userId);
    }
    return row;
  });
  return run();
}

function deleteCategory(id, userId) {
  // obtener el nombre de la categoria antes de borrarla
  const cat = getDb().prepare('SELECT name FROM categories WHERE id = ? AND user_id = ?').get(id, userId);
  const catName = cat ? cat.name : null;

  // borrar la categoria
  const result = getDb().prepare('DELETE FROM categories WHERE id = ? AND user_id = ?').run(id, userId);

  // si existia, pasar sus transacciones a "Sin categoria"
  if (catName) {
    getDb().prepare("UPDATE transactions SET category = 'Sin categoría', category_id = NULL WHERE category = ? AND user_id = ?").run(catName, userId);
    getDb().prepare("UPDATE subscriptions SET category = 'Sin categoría' WHERE category = ? AND user_id = ?").run(catName, userId);
  }

  return result;
}

// cuentas
function getAccounts(userId) {
  return getDb().prepare('SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at ASC').all(userId);
}

function createAccount(acct) {
  const id = uuid();
  getDb().prepare('INSERT INTO accounts (id, user_id, name, type, initial_balance, icon, color) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, acct.user_id, acct.name, acct.type, acct.initial_balance || 0, acct.icon, acct.color);
  return getDb().prepare('SELECT * FROM accounts WHERE id = ?').get(id);
}

function updateAccount(id, userId, updates) {
  const clean = {};
  if (typeof updates.name === 'string' && updates.name.trim()) clean.name = updates.name.trim().slice(0, 40);
  for (const k of ['type', 'color', 'icon']) if (typeof updates[k] === 'string') clean[k] = updates[k];
  if (updates.initial_balance !== undefined && isFinite(Number(updates.initial_balance))) clean.initial_balance = Number(updates.initial_balance);
  return safeUpdate('accounts', id, userId, clean);
}

function deleteAccount(id, userId) {
  const run = getDb().transaction(() => {
    // sus movimientos y pagos quedan "sin cuenta" (no apuntando a una cuenta que ya no existe)
    getDb().prepare('UPDATE transactions SET account_id = NULL WHERE account_id = ? AND user_id = ?').run(id, userId);
    getDb().prepare('UPDATE subscriptions SET account_id = NULL WHERE account_id = ? AND user_id = ?').run(id, userId);
    getDb().prepare('UPDATE card_payments SET account_id = NULL WHERE account_id = ? AND user_id = ?').run(id, userId);
    return getDb().prepare('DELETE FROM accounts WHERE id = ? AND user_id = ?').run(id, userId);
  });
  return run();
}

// feedback
function createFeedback(fb) {
  const id = uuid();
  getDb().prepare('INSERT INTO feedback (id, user_id, type, message) VALUES (?, ?, ?, ?)').run(id, fb.user_id, fb.type, fb.message);
  return { id };
}

// perfil y ajustes del usuario
function updateUserProfile(userId, updates) {
  const { email, display_name } = updates;
  if (email) {
    getDb().prepare('UPDATE users SET email = ? WHERE id = ?').run(email, userId);
  }
  // crear o actualizar ajustes
  const existing = getDb().prepare('SELECT user_id FROM user_settings WHERE user_id = ?').get(userId);
  if (existing) {
    getDb().prepare('UPDATE user_settings SET display_name = ?, updated_at = datetime(\'now\') WHERE user_id = ?')
      .run(display_name || '', userId);
  } else {
    getDb().prepare('INSERT INTO user_settings (user_id, display_name) VALUES (?, ?)')
      .run(userId, display_name || '');
  }
  return getUserProfile(userId);
}

function getUserProfile(userId) {
  const user = getDb().prepare('SELECT id, email, created_at FROM users WHERE id = ?').get(userId);
  const settings = getDb().prepare('SELECT * FROM user_settings WHERE user_id = ?').get(userId);
  return { ...user, display_name: settings?.display_name || '', notifications_enabled: settings?.notifications_enabled !== 0, theme: settings?.theme || 'dark' };
}

function updateUserPassword(userId, currentPasswordHash, newPasswordHash) {
  const user = getDb().prepare('SELECT password_hash FROM users WHERE id = ?').get(userId);
  if (!user) return { error: 'Usuario no encontrado' };

  // la comparacion del hash se hace en la capa de rutas
  getDb().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newPasswordHash, userId);
  return { success: true };
}

function deleteUserAccount(userId) {
  getDb().prepare('DELETE FROM users WHERE id = ?').run(userId);
  return { success: true };
}

// apariencia (paleta, blobs, grano): JSON saneado por la ruta
function getUserAppearance(userId) {
  const row = getDb().prepare('SELECT data FROM user_appearance WHERE user_id = ?').get(userId);
  if (!row) return null;
  try { return JSON.parse(row.data); } catch { return null; }
}

function setUserAppearance(userId, data) {
  getDb().prepare(
    "INSERT INTO user_appearance (user_id, data) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = datetime('now')"
  ).run(userId, JSON.stringify(data));
  return data;
}

function getUserSettings(userId) {
  const settings = getDb().prepare('SELECT * FROM user_settings WHERE user_id = ?').get(userId);
  if (!settings) {
    // valores por defecto
    return { display_name: '', notifications_enabled: true, theme: 'dark' };
  }
  return {
    display_name: settings.display_name || '',
    notifications_enabled: settings.notifications_enabled !== 0,
    theme: settings.theme || 'dark',
  };
}

function updateUserSettings(userId, settings) {
  const existing = getDb().prepare('SELECT user_id FROM user_settings WHERE user_id = ?').get(userId);
  if (existing) {
    getDb().prepare(
      'UPDATE user_settings SET notifications_enabled = ?, theme = ?, updated_at = datetime(\'now\') WHERE user_id = ?'
    ).run(settings.notifications_enabled ? 1 : 0, settings.theme || 'dark', userId);
  } else {
    getDb().prepare(
      'INSERT INTO user_settings (user_id, notifications_enabled, theme) VALUES (?, ?, ?)'
    ).run(userId, settings.notifications_enabled ? 1 : 0, settings.theme || 'dark');
  }
  return getUserSettings(userId);
}

// suscripciones
function getSubscriptions(userId) {
  return getDb().prepare('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at ASC').all(userId);
}

const SUB_KINDS = ['service', 'subscription', 'other'];

function createSubscription(sub) {
  const id = uuid();
  const kind = SUB_KINDS.includes(sub.kind) ? sub.kind : 'subscription';
  getDb().prepare(`
    INSERT INTO subscriptions (id, user_id, name, amount, billing_cycle, next_billing, category, color, icon, active, notes, kind, account_id, variable, last_paid)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, sub.user_id, sub.name, sub.amount, sub.billing_cycle, sub.next_billing || null, sub.category || 'Sin categoría', sub.color || '#00E5FF', sub.icon || 'repeat', sub.active !== false ? 1 : 0, sub.notes || '', kind, sub.account_id || null, sub.variable ? 1 : 0, sub.last_paid || null);
  return getDb().prepare('SELECT * FROM subscriptions WHERE id = ?').get(id);
}

function updateSubscription(id, userId, updates) {
  if (updates && updates.kind !== undefined && !SUB_KINDS.includes(updates.kind)) delete updates.kind;
  return safeUpdate('subscriptions', id, userId, updates);
}

function deleteSubscription(id, userId) {
  return getDb().prepare('DELETE FROM subscriptions WHERE id = ? AND user_id = ?').run(id, userId);
}

// tarjetas de credito
function getCreditCards(userId) {
  return getDb().prepare('SELECT * FROM credit_cards WHERE user_id = ? ORDER BY created_at ASC').all(userId);
}

function createCreditCard(card) {
  const id = uuid();
  getDb().prepare(`
    INSERT INTO credit_cards (id, user_id, name, bank, total_debt, credit_limit, interest_rate, monthly_payment, cutoff_date, payment_due_date, current_quota, total_quotas, quota_amount, color, icon, active, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, card.user_id, card.name, card.bank || '', card.total_debt || 0, card.credit_limit || 0, card.interest_rate || 0, card.monthly_payment || 0, card.cutoff_date || 1, card.payment_due_date || 15, card.current_quota || 0, card.total_quotas || 0, card.quota_amount || 0, card.color || '#FF6B5E', card.icon || 'credit-card', card.active !== false ? 1 : 0, card.notes || '');
  return getDb().prepare('SELECT * FROM credit_cards WHERE id = ?').get(id);
}

function updateCreditCard(id, userId, updates) {
  return safeUpdate('credit_cards', id, userId, updates);
}

function deleteCreditCard(id, userId) {
  const run = getDb().transaction(() => {
    // los movimientos ya hechos se conservan; sin esto la llave foranea impedia borrar la tarjeta
    getDb().prepare('UPDATE transactions SET credit_card_id = NULL WHERE credit_card_id = ? AND user_id = ?').run(id, userId);
    return getDb().prepare('DELETE FROM credit_cards WHERE id = ? AND user_id = ?').run(id, userId);
  });
  return run();
}

function adjustCardDebt(cardId, userId, delta) {
  const card = getDb().prepare('SELECT total_debt FROM credit_cards WHERE id = ? AND user_id = ?').get(cardId, userId);
  if (card) getDb().prepare('UPDATE credit_cards SET total_debt = ? WHERE id = ? AND user_id = ?').run(Math.max(0, card.total_debt + delta), cardId, userId);
}

// pagos de tarjetas
function getCardPayments(cardId, userId) {
  return getDb().prepare('SELECT * FROM card_payments WHERE card_id = ? AND user_id = ? ORDER BY payment_date DESC').all(cardId, userId);
}

function getAllCardPayments(userId) {
  return getDb().prepare('SELECT * FROM card_payments WHERE user_id = ? ORDER BY payment_date DESC').all(userId);
}

/**
 * Pago a una tarjeta: baja la deuda y crea el movimiento (gasto) en la cuenta de origen.
 * Todo en una transaccion de SQLite para que nunca quede a medias.
 */
function createCardPayment(payment) {
  const run = getDb().transaction(() => {
    const card = getDb().prepare('SELECT name FROM credit_cards WHERE id = ? AND user_id = ?').get(payment.card_id, payment.user_id);
    if (!card) return null;
    const amount = Number(payment.amount) || 0;
    const day = /^\d{4}-\d{2}-\d{2}$/.test(payment.payment_date || '') ? payment.payment_date : new Date().toISOString().slice(0, 10);
    const tx = createTransaction({
      user_id: payment.user_id,
      description: `Pago ${card.name}`,
      amount,
      category: 'Tarjeta de Crédito',
      type: 'expense',
      date: payment.date_iso || day + 'T12:00:00.000Z',
      account_id: payment.account_id || null,
      credit_card_id: payment.card_id,
      source: 'credit_payment',
    });
    const id = uuid();
    getDb().prepare('INSERT INTO card_payments (id, card_id, user_id, amount, payment_date, notes, account_id, transaction_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, payment.card_id, payment.user_id, amount, day, payment.notes || '', payment.account_id || null, tx.id);
    adjustCardDebt(payment.card_id, payment.user_id, -amount);
    return getDb().prepare('SELECT * FROM card_payments WHERE id = ?').get(id);
  });
  return run();
}

/** movimiento de un pago (los pagos viejos no guardaban el id: se busca por tarjeta, monto y dia) */
function paymentTransaction(p) {
  if (p.transaction_id) return getDb().prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?').get(p.transaction_id, p.user_id);
  return getDb().prepare(
    "SELECT * FROM transactions WHERE user_id = ? AND source = 'credit_payment' AND credit_card_id = ? AND amount = ? AND substr(date, 1, 10) = ? LIMIT 1"
  ).get(p.user_id, p.card_id, p.amount, String(p.payment_date).slice(0, 10));
}

/** Borrar un pago devuelve la deuda y quita su movimiento */
function deleteCardPayment(id, userId) {
  const run = getDb().transaction(() => {
    const p = getDb().prepare('SELECT * FROM card_payments WHERE id = ? AND user_id = ?').get(id, userId);
    if (!p) return null;
    const tx = paymentTransaction(p);
    if (tx) getDb().prepare('DELETE FROM transactions WHERE id = ?').run(tx.id);
    getDb().prepare('DELETE FROM card_payments WHERE id = ?').run(id);
    adjustCardDebt(p.card_id, userId, p.amount);
    return p;
  });
  return run();
}

/**
 * Efectos de borrar/editar un movimiento ligado a una tarjeta:
 * - compra con tarjeta (source credit): la deuda sube o baja con el monto
 * - pago de tarjeta (source credit_payment): se actualiza/borra el pago y la deuda en sentido contrario
 */
function deleteTransactionCascade(id, userId) {
  const run = getDb().transaction(() => {
    const tx = getDb().prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?').get(id, userId);
    if (!tx) return null;
    if (tx.credit_card_id && tx.source === 'credit') adjustCardDebt(tx.credit_card_id, userId, -tx.amount);
    if (tx.credit_card_id && tx.source === 'credit_payment') {
      const p = getDb().prepare('SELECT * FROM card_payments WHERE transaction_id = ? AND user_id = ?').get(id, userId)
        || getDb().prepare("SELECT * FROM card_payments WHERE user_id = ? AND card_id = ? AND amount = ? AND payment_date = ? AND transaction_id IS NULL LIMIT 1")
          .get(userId, tx.credit_card_id, tx.amount, String(tx.date).slice(0, 10));
      if (p) getDb().prepare('DELETE FROM card_payments WHERE id = ?').run(p.id);
      adjustCardDebt(tx.credit_card_id, userId, tx.amount);
    }
    return getDb().prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?').run(id, userId);
  });
  return run();
}

function updateTransactionCascade(id, userId, updates) {
  const run = getDb().transaction(() => {
    const before = getDb().prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?').get(id, userId);
    if (!before) return null;
    const row = safeUpdate('transactions', id, userId, updates);
    if (row && before.credit_card_id && Number(row.amount) !== Number(before.amount)) {
      const diff = Number(row.amount) - Number(before.amount);
      if (before.source === 'credit') adjustCardDebt(before.credit_card_id, userId, diff);
      if (before.source === 'credit_payment') {
        adjustCardDebt(before.credit_card_id, userId, -diff);
        getDb().prepare('UPDATE card_payments SET amount = ? WHERE transaction_id = ? AND user_id = ?').run(row.amount, id, userId);
      }
    }
    return row;
  });
  return run();
}

module.exports = {
  getDb,
  uuid,
  createUser,
  getUserByEmail,
  getUserById,
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
  adjustCardDebt,
  deleteTransactionCascade,
  updateTransactionCascade,
  createFeedback,
  updateUserProfile,
  getUserProfile,
  updateUserPassword,
  deleteUserAccount,
  getUserSettings,
  getUserAppearance,
  setUserAppearance,
  updateUserSettings,
  getSubscriptions,
  createSubscription,
  updateSubscription,
  deleteSubscription,
  getCreditCards,
  createCreditCard,
  updateCreditCard,
  deleteCreditCard,
  getCardPayments,
  getAllCardPayments,
  createCardPayment,
  deleteCardPayment,
};
