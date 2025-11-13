<?php
require_once __DIR__ . '/../core/Database.php';

class OAuthProviderClient
{
    public static function all(): array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->query('SELECT * FROM oauth_provider_clients ORDER BY id DESC');
        return $stmt->fetchAll();
    }

    public static function findByClientId(string $clientId): ?array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM oauth_provider_clients WHERE client_id = :client_id LIMIT 1');
        $stmt->execute([':client_id' => $clientId]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public static function find(int $id): ?array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM oauth_provider_clients WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public static function create(array $data): int
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('INSERT INTO oauth_provider_clients (client_id, client_secret, name, redirect_uri, scopes, is_confidential, is_active, created_at, updated_at) VALUES (:client_id, :client_secret, :name, :redirect_uri, :scopes, :is_confidential, :is_active, :created_at, :updated_at)');
        $now = (new DateTimeImmutable())->format(DATE_ATOM);
        $stmt->execute([
            ':client_id' => $data['client_id'],
            ':client_secret' => $data['client_secret'],
            ':name' => $data['name'],
            ':redirect_uri' => $data['redirect_uri'],
            ':scopes' => $data['scopes'],
            ':is_confidential' => $data['is_confidential'],
            ':is_active' => $data['is_active'],
            ':created_at' => $now,
            ':updated_at' => $now,
        ]);
        return (int) $pdo->lastInsertId();
    }

    public static function update(int $id, array $data): bool
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('UPDATE oauth_provider_clients SET client_id = :client_id, client_secret = :client_secret, name = :name, redirect_uri = :redirect_uri, scopes = :scopes, is_confidential = :is_confidential, is_active = :is_active, updated_at = :updated_at WHERE id = :id');
        return $stmt->execute([
            ':client_id' => $data['client_id'],
            ':client_secret' => $data['client_secret'],
            ':name' => $data['name'],
            ':redirect_uri' => $data['redirect_uri'],
            ':scopes' => $data['scopes'],
            ':is_confidential' => $data['is_confidential'],
            ':is_active' => $data['is_active'],
            ':updated_at' => (new DateTimeImmutable())->format(DATE_ATOM),
            ':id' => $id,
        ]);
    }
}
