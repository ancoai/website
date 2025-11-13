<?php
require_once __DIR__ . '/../core/Database.php';

class OAuthAccount
{
    public static function find(string $provider, string $providerUserId): ?array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM oauth_accounts WHERE provider = :provider AND provider_user_id = :puid LIMIT 1');
        $stmt->execute([
            ':provider' => $provider,
            ':puid' => $providerUserId,
        ]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public static function create(int $userId, string $provider, string $providerUserId, array $tokens): int
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('INSERT INTO oauth_accounts (user_id, provider, provider_user_id, access_token, refresh_token, expires_at, created_at, updated_at) VALUES (:user_id, :provider, :puid, :access, :refresh, :expires, :created, :updated)');
        $now = (new DateTimeImmutable())->format(DATE_ATOM);
        $stmt->execute([
            ':user_id' => $userId,
            ':provider' => $provider,
            ':puid' => $providerUserId,
            ':access' => $tokens['access_token'] ?? null,
            ':refresh' => $tokens['refresh_token'] ?? null,
            ':expires' => $tokens['expires_at'] ?? null,
            ':created' => $now,
            ':updated' => $now,
        ]);
        return (int) $pdo->lastInsertId();
    }
}
