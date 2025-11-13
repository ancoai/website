import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPath = path.resolve(__dirname, '../../.env');
if (fs.existsSync(envPath)) {
  const dotenv = await import('dotenv');
  dotenv.config({ path: envPath });
}

const dbPath = process.env.DATABASE_PATH || path.resolve(__dirname, '../../data/mika_station.db');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);
const schemaPath = path.resolve(__dirname, 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf-8');
db.exec(schema);

const now = new Date().toISOString();
const adminEmail = 'admin@example.com';
const adminExists = db.prepare('SELECT 1 FROM users WHERE email = ?').get(adminEmail);
if (!adminExists) {
  const passwordHash = bcrypt.hashSync('admin/123456', 10);
  db.prepare(`INSERT INTO users (aurora_user_id, email, is_admin, is_blocked, password_hash, created_at, updated_at)
              VALUES (?, ?, 1, 0, ?, ?, ?);`).run(null, adminEmail, passwordHash, now, now);
  console.log('Seeded default admin account admin@example.com / admin/123456');
}

const configDefaults = [
  ['aurora', { base_url: '', client_id: '', client_secret: '', authorization_endpoint: '', token_endpoint: '', userinfo_endpoint: '', redirect_uri: '', aurora_ready: false }],
  ['newapi', { base_url: process.env.NEWAPI_BASE_URL || '', api_key: process.env.NEWAPI_API_KEY || '', default_model: '', enabled_models: [], model_aliases: {} }],
  ['billing', { billing_threshold_tokens: 10, aurora_service_key: process.env.AURORA_SERVICE_KEY || 'ai_generate', aurora_deduction_unit: 10 }],
  ['rate_limit', { per_minute: 30, concurrent_streams: 3, ip_per_minute: 120 }],
  ['admin_password', { enabled: true, last_disabled_at: null }]
];

for (const [key, value] of configDefaults) {
  const existing = db.prepare('SELECT key FROM config WHERE key = ?').get(key);
  if (!existing) {
    db.prepare('INSERT INTO config (key, value_json, updated_at) VALUES (?, ?, ?)')
      .run(key, JSON.stringify(value), now);
  }
}

console.log('Database migration completed.');
db.close();
