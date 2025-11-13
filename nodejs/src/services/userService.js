import bcrypt from 'bcryptjs';
import db from '../db/client.js';

function findById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

function findByAuroraId(auroraId) {
  return db.prepare('SELECT * FROM users WHERE aurora_user_id = ?').get(auroraId);
}

function findByEmail(email) {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
}

function createFromAurora({ aurora_user_id, email, is_admin = 0 }) {
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO users (aurora_user_id, email, is_admin, is_blocked, created_at, updated_at)
              VALUES (?, ?, ?, 0, ?, ?)`).run(aurora_user_id, email, is_admin ? 1 : 0, now, now);
  return findByAuroraId(aurora_user_id);
}

function ensureUsageLedger(userId) {
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO usage_ledger (user_id, token_balance, updated_at) VALUES (?, 0, ?)').run(userId, now);
}

function updateUsageLedger(userId, tokenBalance) {
  const now = new Date().toISOString();
  db.prepare('UPDATE usage_ledger SET token_balance = ?, updated_at = ? WHERE user_id = ?')
    .run(tokenBalance, now, userId);
}

function getUsageLedger(userId) {
  ensureUsageLedger(userId);
  return db.prepare('SELECT * FROM usage_ledger WHERE user_id = ?').get(userId);
}

function setBlocked(userId, blocked) {
  db.prepare('UPDATE users SET is_blocked = ?, updated_at = ? WHERE id = ?')
    .run(blocked ? 1 : 0, new Date().toISOString(), userId);
}

function validateAdminPasswordLogin(email, password) {
  const adminConfig = db.prepare('SELECT value_json FROM config WHERE key = ?').get('admin_password');
  if (!adminConfig) return null;
  const { enabled } = JSON.parse(adminConfig.value_json);
  if (!enabled) {
    return { error: 'disabled' };
  }
  const user = findByEmail(email);
  if (!user || !user.is_admin) {
    return { error: 'invalid' };
  }
  if (!user.password_hash) {
    return { error: 'invalid' };
  }
  const ok = bcrypt.compareSync(password, user.password_hash);
  if (!ok) {
    return { error: 'invalid' };
  }
  return { user };
}

function disableAdminPasswordLogin() {
  const now = new Date().toISOString();
  db.prepare('UPDATE config SET value_json = ?, updated_at = ? WHERE key = ?')
    .run(JSON.stringify({ enabled: false, last_disabled_at: now }), now, 'admin_password');
}

function listUsers() {
  return db.prepare('SELECT id, email, is_admin, is_blocked, aurora_user_id, created_at FROM users ORDER BY created_at DESC').all();
}

export default {
  findById,
  findByAuroraId,
  findByEmail,
  createFromAurora,
  ensureUsageLedger,
  updateUsageLedger,
  getUsageLedger,
  setBlocked,
  validateAdminPasswordLogin,
  disableAdminPasswordLogin,
  listUsers,
};
