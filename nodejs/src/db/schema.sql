-- Mika AI Dialogue Platform V200 - Database Schema
-- SQLite3 Database Schema

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    aurora_user_id TEXT UNIQUE,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    is_admin BOOLEAN DEFAULT 0,
    is_blocked BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Sessions table (for server-side session management)
CREATE TABLE IF NOT EXISTS sessions (
    sid TEXT PRIMARY KEY,
    sess TEXT NOT NULL,
    expired INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS IDX_sessions_expired ON sessions(expired);

-- System configuration table
CREATE TABLE IF NOT EXISTS config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    value_json TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Conversations table
CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    title TEXT DEFAULT 'New Conversation',
    model TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS IDX_conversations_user_id ON conversations(user_id);
CREATE INDEX IF NOT EXISTS IDX_conversations_created_at ON conversations(created_at DESC);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
    content_json TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS IDX_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS IDX_messages_created_at ON messages(created_at);

-- Usage ledger table (internal token tracking)
CREATE TABLE IF NOT EXISTS usage_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER UNIQUE NOT NULL,
    token_balance INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS IDX_usage_ledger_user_id ON usage_ledger(user_id);

-- Billing logs table (Aurora /api/service call records)
CREATE TABLE IF NOT EXISTS billing_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    tokens_batch INTEGER NOT NULL,
    threshold INTEGER NOT NULL,
    aurora_request_json TEXT NOT NULL,
    aurora_response_code INTEGER,
    aurora_response_body TEXT,
    success BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS IDX_billing_logs_user_id ON billing_logs(user_id);
CREATE INDEX IF NOT EXISTS IDX_billing_logs_created_at ON billing_logs(created_at DESC);

-- OAuth tokens table (store Aurora OAuth2 tokens)
CREATE TABLE IF NOT EXISTS oauth_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER UNIQUE NOT NULL,
    access_token TEXT NOT NULL,
    refresh_token TEXT,
    token_type TEXT DEFAULT 'Bearer',
    expires_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS IDX_oauth_tokens_user_id ON oauth_tokens(user_id);

-- Initial admin user (password: admin/123456)
-- Password hash for 'admin/123456' using bcrypt
INSERT OR IGNORE INTO users (id, email, password_hash, is_admin, aurora_user_id)
VALUES (
    1,
    'admin@example.com',
    '$2a$10$YourBcryptHashWillBeGeneratedInCode',
    1,
    NULL
);

-- Initial configuration defaults
INSERT OR IGNORE INTO config (key, value_json) VALUES
('aurora_oauth', '{"base_url":"","client_id":"","client_secret":"","redirect_uri":"","service_key":"ai_generate","configured":false}'),
('newapi', '{"base_url":"","api_key":"","configured":false}'),
('models', '{"default_model":"gpt-4o-mini","title_generation_model":"gpt-4o-mini","enabled_models":[],"model_aliases":{}}'),
('billing', '{"threshold_tokens":10000,"aurora_deduction_unit":10}'),
('rate_limit', '{"window_ms":60000,"max_requests":30,"max_concurrent_streams":3}');
