<?php
require_once __DIR__ . '/../core/Database.php';
require_once __DIR__ . '/../models/User.php';

class Points
{
    public static function getBalance(int $userId): int
    {
        $user = User::findById($userId);
        return (int) ($user['points'] ?? 0);
    }

    public static function add(int $userId, int $amount, string $reason, ?string $serviceKey = null, ?string $externalClient = null): bool
    {
        if ($amount <= 0) {
            return false;
        }
        return self::updateBalance($userId, $amount, $reason, $serviceKey, $externalClient);
    }

    public static function consume(int $userId, int $amount, string $reason, ?string $serviceKey = null, ?string $externalClient = null): bool
    {
        if ($amount <= 0) {
            return false;
        }
        return self::updateBalance($userId, -$amount, $reason, $serviceKey, $externalClient);
    }

    private static function updateBalance(int $userId, int $delta, string $reason, ?string $serviceKey, ?string $externalClient): bool
    {
        $pdo = Database::getInstance();
        $pdo->beginTransaction();
        try {
            try {
                $stmt = $pdo->prepare('SELECT points FROM users WHERE id = :id LIMIT 1 FOR UPDATE');
            } catch (PDOException $e) {
                $stmt = $pdo->prepare('SELECT points FROM users WHERE id = :id LIMIT 1');
            }
            $stmt->execute([':id' => $userId]);
            $row = $stmt->fetch();
            if (!$row) {
                $pdo->rollBack();
                return false;
            }
            $current = (int) $row['points'];
            $new = $current + $delta;
            if ($new < 0) {
                $pdo->rollBack();
                return false;
            }
            $update = $pdo->prepare('UPDATE users SET points = :points WHERE id = :id');
            $update->execute([
                ':points' => $new,
                ':id' => $userId,
            ]);
            $log = $pdo->prepare('INSERT INTO points_log (user_id, delta, reason, service_key, external_client, created_at) VALUES (:user_id, :delta, :reason, :service_key, :external_client, :created_at)');
            $log->execute([
                ':user_id' => $userId,
                ':delta' => $delta,
                ':reason' => $reason,
                ':service_key' => $serviceKey,
                ':external_client' => $externalClient,
                ':created_at' => (new DateTimeImmutable())->format(DATE_ATOM),
            ]);
            $pdo->commit();
            return true;
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            return false;
        }
    }

    public static function getLogs(int $userId, int $limit = 50, int $offset = 0): array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM points_log WHERE user_id = :user_id ORDER BY id DESC LIMIT :limit OFFSET :offset');
        $stmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    public static function allLogs(int $limit = 100, int $offset = 0): array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT points_log.*, users.email FROM points_log INNER JOIN users ON users.id = points_log.user_id ORDER BY points_log.id DESC LIMIT :limit OFFSET :offset');
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }
}
