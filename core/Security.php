<?php
class Security
{
    public static function csrfToken(): string
    {
        $token = Session::get('_csrf_token');
        if (!$token) {
            $token = bin2hex(random_bytes(16));
            Session::set('_csrf_token', $token);
        }
        return $token;
    }

    public static function verifyCsrf(?string $token): bool
    {
        $stored = Session::get('_csrf_token');
        return $stored !== null && is_string($token) && hash_equals($stored, $token);
    }

    public static function randomString(int $length = 32): string
    {
        return bin2hex(random_bytes((int) max(1, $length / 2)));
    }

    public static function sanitizeString(?string $value): string
    {
        $filtered = filter_var($value ?? '', FILTER_UNSAFE_RAW, FILTER_FLAG_STRIP_LOW | FILTER_FLAG_STRIP_HIGH);
        return trim((string) $filtered);
    }

    public static function sanitizeEmail(?string $value): string
    {
        return trim(filter_var($value ?? '', FILTER_SANITIZE_EMAIL));
    }
}
