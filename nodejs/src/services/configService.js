import db from '../db/client.js';

function getConfig(key) {
  const row = db.prepare('SELECT value_json FROM config WHERE key = ?').get(key);
  if (!row) return null;
  try {
    return JSON.parse(row.value_json);
  } catch (err) {
    return null;
  }
}

function setConfig(key, value) {
  const now = new Date().toISOString();
  const payload = JSON.stringify(value);
  const exists = db.prepare('SELECT key FROM config WHERE key = ?').get(key);
  if (exists) {
    db.prepare('UPDATE config SET value_json = ?, updated_at = ? WHERE key = ?').run(payload, now, key);
  } else {
    db.prepare('INSERT INTO config (key, value_json, updated_at) VALUES (?, ?, ?)').run(key, payload, now);
  }
  return value;
}

function requireConfig(key) {
  const value = getConfig(key);
  if (!value) {
    throw new Error(`Configuration missing for ${key}`);
  }
  return value;
}

function allConfig() {
  const rows = db.prepare('SELECT key, value_json FROM config').all();
  const result = {};
  for (const row of rows) {
    result[row.key] = JSON.parse(row.value_json);
  }
  return result;
}

export default {
  getConfig,
  setConfig,
  requireConfig,
  allConfig,
};
