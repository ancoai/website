<?php
require_once __DIR__ . '/../core/Database.php';

class User
{
    public static function create(string $email, string $password, string $displayName): ?int
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('INSERT INTO users (email, password_hash, display_name, created_at, points, signin_streak, status, is_admin) VALUES (:email, :hash, :display_name, :created_at, 0, 0, 1, 0)');
        $createdAt = (new DateTimeImmutable())->format(DATE_ATOM);
        $hash = password_hash($password, PASSWORD_DEFAULT);
        try {
            $stmt->execute([
                ':email' => $email,
                ':hash' => $hash,
                ':display_name' => $displayName,
                ':created_at' => $createdAt,
            ]);
            return (int) $pdo->lastInsertId();
        } catch (PDOException $e) {
            return null;
        }
    }

    public static function findByEmail(string $email): ?array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM users WHERE email = :email LIMIT 1');
        $stmt->execute([':email' => $email]);
        $user = $stmt->fetch();
        return $user ?: null;
    }

    public static function findById(int $id): ?array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        $user = $stmt->fetch();
        return $user ?: null;
    }

    public static function updateProfile(int $id, string $displayName, ?string $avatarUrl): bool
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('UPDATE users SET display_name = :display_name, avatar_url = :avatar_url WHERE id = :id');
        return $stmt->execute([
            ':display_name' => $displayName,
            ':avatar_url' => $avatarUrl,
            ':id' => $id,
        ]);
    }

    public static function updatePassword(int $id, string $newPassword): bool
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('UPDATE users SET password_hash = :hash WHERE id = :id');
        return $stmt->execute([
            ':hash' => password_hash($newPassword, PASSWORD_DEFAULT),
            ':id' => $id,
        ]);
    }

    public static function updatePoints(int $id, int $points): bool
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('UPDATE users SET points = :points WHERE id = :id');
        return $stmt->execute([
            ':points' => $points,
            ':id' => $id,
        ]);
    }

    public static function updateSignin(int $id, int $streak, string $date): bool
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('UPDATE users SET signin_streak = :streak, last_signin_date = :date WHERE id = :id');
        return $stmt->execute([
            ':streak' => $streak,
            ':date' => $date,
            ':id' => $id,
        ]);
    }

    public static function updateLastLogin(int $id): void
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('UPDATE users SET last_login_at = :last_login WHERE id = :id');
        $stmt->execute([
            ':last_login' => (new DateTimeImmutable())->format(DATE_ATOM),
            ':id' => $id,
        ]);
    }

    public static function all(int $limit = 100, int $offset = 0): array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM users ORDER BY id DESC LIMIT :limit OFFSET :offset');
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    public static function setStatus(int $id, int $status): bool
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('UPDATE users SET status = :status WHERE id = :id');
        return $stmt->execute([
            ':status' => $status,
            ':id' => $id,
        ]);
    }

    public static function count(): int
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->query('SELECT COUNT(*) as cnt FROM users');
        $row = $stmt->fetch();
        return (int) ($row['cnt'] ?? 0);
    }

    public static function totalPoints(): int
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->query('SELECT SUM(points) as total FROM users');
        $row = $stmt->fetch();
        return (int) ($row['total'] ?? 0);
    }
}
