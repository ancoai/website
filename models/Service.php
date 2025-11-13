<?php
require_once __DIR__ . '/../core/Database.php';

class Service
{
    public static function all(): array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->query('SELECT * FROM services ORDER BY id DESC');
        return $stmt->fetchAll();
    }

    public static function findByKey(string $key): ?array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM services WHERE service_key = :key LIMIT 1');
        $stmt->execute([':key' => $key]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public static function find(int $id): ?array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM services WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public static function create(array $data): int
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('INSERT INTO services (service_key, name, description, points_cost, is_active, created_at, updated_at) VALUES (:service_key, :name, :description, :points_cost, :is_active, :created_at, :updated_at)');
        $now = (new DateTimeImmutable())->format(DATE_ATOM);
        $stmt->execute([
            ':service_key' => $data['service_key'],
            ':name' => $data['name'],
            ':description' => $data['description'],
            ':points_cost' => $data['points_cost'],
            ':is_active' => $data['is_active'],
            ':created_at' => $now,
            ':updated_at' => $now,
        ]);
        return (int) $pdo->lastInsertId();
    }

    public static function update(int $id, array $data): bool
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('UPDATE services SET service_key = :service_key, name = :name, description = :description, points_cost = :points_cost, is_active = :is_active, updated_at = :updated_at WHERE id = :id');
        return $stmt->execute([
            ':service_key' => $data['service_key'],
            ':name' => $data['name'],
            ':description' => $data['description'],
            ':points_cost' => $data['points_cost'],
            ':is_active' => $data['is_active'],
            ':updated_at' => (new DateTimeImmutable())->format(DATE_ATOM),
            ':id' => $id,
        ]);
    }
}
