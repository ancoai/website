<?php
require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/../models/User.php';

class Bootstrap
{
    public static function init(): void
    {
        $config = require __DIR__ . '/../config.php';
        $dbPath = $config['db_path'];
        $dir = dirname($dbPath);
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $pdo = Database::getInstance();
        self::createTables($pdo);
        self::ensureAdmin($pdo);
    }

    private static function createTables(PDO $pdo): void
    {
        $queries = [
            'CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                display_name TEXT,
                avatar_url TEXT,
                created_at TEXT NOT NULL,
                last_login_at TEXT,
                last_signin_date TEXT,
                signin_streak INTEGER DEFAULT 0,
                points INTEGER DEFAULT 0,
                is_admin INTEGER DEFAULT 0,
                status INTEGER DEFAULT 1
            )',
            'CREATE TABLE IF NOT EXISTS oauth_accounts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                provider TEXT NOT NULL,
                provider_user_id TEXT NOT NULL,
                access_token TEXT,
                refresh_token TEXT,
                expires_at TEXT,
                created_at TEXT,
                updated_at TEXT
            )',
            'CREATE TABLE IF NOT EXISTS oauth_provider_clients (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                client_id TEXT UNIQUE NOT NULL,
                client_secret TEXT NOT NULL,
                name TEXT NOT NULL,
                redirect_uri TEXT NOT NULL,
                scopes TEXT,
                is_confidential INTEGER DEFAULT 1,
                is_active INTEGER DEFAULT 1,
                created_at TEXT,
                updated_at TEXT
            )',
            'CREATE TABLE IF NOT EXISTS oauth_tokens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                client_id TEXT NOT NULL,
                access_token TEXT UNIQUE NOT NULL,
                refresh_token TEXT UNIQUE,
                scope TEXT,
                expires_at TEXT NOT NULL,
                issued_at TEXT NOT NULL,
                token_type TEXT DEFAULT "Bearer",
                id_token TEXT
            )',
            'CREATE TABLE IF NOT EXISTS services (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                service_key TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                description TEXT,
                points_cost INTEGER NOT NULL,
                is_active INTEGER DEFAULT 1,
                created_at TEXT,
                updated_at TEXT
            )',
            'CREATE TABLE IF NOT EXISTS points_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                delta INTEGER NOT NULL,
                reason TEXT NOT NULL,
                service_key TEXT,
                external_client TEXT,
                created_at TEXT NOT NULL
            )',
            'CREATE TABLE IF NOT EXISTS service_requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                service_key TEXT NOT NULL,
                client_id TEXT,
                request_payload TEXT,
                response_status TEXT NOT NULL,
                points_cost INTEGER NOT NULL,
                created_at TEXT NOT NULL
            )',
            'CREATE TABLE IF NOT EXISTS password_resets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL,
                token TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                created_at TEXT NOT NULL
            )',
            'CREATE TABLE IF NOT EXISTS oauth_authorization_codes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                client_id TEXT NOT NULL,
                code TEXT UNIQUE NOT NULL,
                redirect_uri TEXT NOT NULL,
                scope TEXT,
                expires_at TEXT NOT NULL,
                created_at TEXT NOT NULL
            )'
        ];

        foreach ($queries as $sql) {
            $pdo->exec($sql);
        }
    }

    private static function ensureAdmin(PDO $pdo): void
    {
        $stmt = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
        $stmt->execute([':email' => 'admin@example.com']);
        if (!$stmt->fetch()) {
            $now = (new DateTimeImmutable())->format(DATE_ATOM);
            $hash = password_hash('admin/123456', PASSWORD_DEFAULT);
            $insert = $pdo->prepare('INSERT INTO users (email, password_hash, display_name, created_at, is_admin, status, points, signin_streak) VALUES (:email, :hash, :name, :created_at, 1, 1, 0, 0)');
            $insert->execute([
                ':email' => 'admin@example.com',
                ':hash' => $hash,
                ':name' => 'Administrator',
                ':created_at' => $now,
            ]);
        }
    }
}
