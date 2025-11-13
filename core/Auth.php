<?php
require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/../models/User.php';

class Auth
{
    private static ?array $cachedUser = null;

    public static function user(): ?array
    {
        $userId = Session::get('user_id');
        if (!$userId) {
            self::$cachedUser = null;
            return null;
        }
        if (self::$cachedUser && self::$cachedUser['id'] === $userId) {
            return self::$cachedUser;
        }
        $user = User::findById($userId);
        if ($user && (int) $user['status'] === 1) {
            self::$cachedUser = $user;
            return $user;
        }
        return null;
    }

    public static function check(): bool
    {
        return self::user() !== null;
    }

    public static function attempt(string $email, string $password): bool
    {
        $user = User::findByEmail($email);
        if (!$user || (int) $user['status'] !== 1) {
            return false;
        }
        if (!password_verify($password, $user['password_hash'])) {
            return false;
        }
        Session::set('user_id', $user['id']);
        self::$cachedUser = $user;
        User::updateLastLogin($user['id']);
        return true;
    }

    public static function loginUserId(int $userId): void
    {
        Session::set('user_id', $userId);
        self::$cachedUser = null;
        User::updateLastLogin($userId);
    }

    public static function logout(): void
    {
        Session::remove('user_id');
        self::$cachedUser = null;
    }

    public static function refresh(): void
    {
        $userId = Session::get('user_id');
        if ($userId) {
            self::$cachedUser = User::findById((int) $userId);
        } else {
            self::$cachedUser = null;
        }
    }

    public static function requireLogin(): void
    {
        if (!self::check()) {
            header('Location: /?route=login');
            exit;
        }
    }

    public static function requireAdmin(): void
    {
        $user = self::user();
        if (!$user || (int) $user['is_admin'] !== 1) {
            http_response_code(403);
            echo 'Forbidden';
            exit;
        }
    }
}
