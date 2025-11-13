<?php
require_once __DIR__ . '/../core/Database.php';
require_once __DIR__ . '/../core/Security.php';
require_once __DIR__ . '/../models/User.php';

class Token
{
    public static function createAuthorizationCode(int $userId, string $clientId, string $redirectUri, ?string $scope): string
    {
        $pdo = Database::getInstance();
        $code = Security::randomString(40);
        $config = require __DIR__ . '/../config.php';
        $expires = (new DateTimeImmutable('+'.((int) $config['provider']['code_ttl']).' seconds'))->format(DATE_ATOM);
        $stmt = $pdo->prepare('INSERT INTO oauth_authorization_codes (user_id, client_id, code, redirect_uri, scope, expires_at, created_at) VALUES (:user_id, :client_id, :code, :redirect_uri, :scope, :expires_at, :created_at)');
        $now = (new DateTimeImmutable())->format(DATE_ATOM);
        $stmt->execute([
            ':user_id' => $userId,
            ':client_id' => $clientId,
            ':code' => $code,
            ':redirect_uri' => $redirectUri,
            ':scope' => $scope,
            ':expires_at' => $expires,
            ':created_at' => $now,
        ]);
        return $code;
    }

    public static function exchangeAuthorizationCode(string $code, string $clientId, string $redirectUri): ?array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM oauth_authorization_codes WHERE code = :code AND client_id = :client_id LIMIT 1');
        $stmt->execute([
            ':code' => $code,
            ':client_id' => $clientId,
        ]);
        $record = $stmt->fetch();
        if (!$record) {
            return null;
        }
        if (!hash_equals($record['redirect_uri'], $redirectUri)) {
            return null;
        }
        if (new DateTimeImmutable($record['expires_at']) < new DateTimeImmutable()) {
            return null;
        }
        $pdo->prepare('DELETE FROM oauth_authorization_codes WHERE id = :id')->execute([':id' => $record['id']]);
        return $record;
    }

    public static function issueTokens(int $userId, string $clientId, ?string $scope): array
    {
        $pdo = Database::getInstance();
        $config = require __DIR__ . '/../config.php';
        $accessToken = Security::randomString(60);
        $refreshToken = Security::randomString(60);
        $issuedAt = new DateTimeImmutable();
        $expiresAt = $issuedAt->modify('+' . (int) $config['provider']['token_ttl'] . ' seconds');
        $refreshExpires = $issuedAt->modify('+' . (int) $config['provider']['refresh_ttl'] . ' seconds');
        $idToken = self::generateIdToken($userId, $clientId, $scope, $issuedAt);

        $stmt = $pdo->prepare('INSERT INTO oauth_tokens (user_id, client_id, access_token, refresh_token, scope, expires_at, issued_at, token_type, id_token) VALUES (:user_id, :client_id, :access_token, :refresh_token, :scope, :expires_at, :issued_at, "Bearer", :id_token)');
        $stmt->execute([
            ':user_id' => $userId,
            ':client_id' => $clientId,
            ':access_token' => $accessToken,
            ':refresh_token' => $refreshToken,
            ':scope' => $scope,
            ':expires_at' => $expiresAt->format(DATE_ATOM),
            ':issued_at' => $issuedAt->format(DATE_ATOM),
            ':id_token' => $idToken,
        ]);

        return [
            'access_token' => $accessToken,
            'token_type' => 'Bearer',
            'expires_in' => $config['provider']['token_ttl'],
            'refresh_token' => $refreshToken,
            'refresh_expires_in' => $config['provider']['refresh_ttl'],
            'id_token' => $idToken,
            'scope' => $scope,
        ];
    }

    public static function refresh(string $refreshToken, string $clientId): ?array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM oauth_tokens WHERE refresh_token = :refresh_token AND client_id = :client_id LIMIT 1');
        $stmt->execute([
            ':refresh_token' => $refreshToken,
            ':client_id' => $clientId,
        ]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        $config = require __DIR__ . '/../config.php';
        $issuedAt = new DateTimeImmutable();
        $expiresAt = $issuedAt->modify('+' . (int) $config['provider']['token_ttl'] . ' seconds');
        $accessToken = Security::randomString(60);
        $idToken = self::generateIdToken((int) $row['user_id'], $clientId, $row['scope'], $issuedAt);
        $stmt = $pdo->prepare('UPDATE oauth_tokens SET access_token = :access, expires_at = :expires, issued_at = :issued, id_token = :id_token WHERE id = :id');
        $stmt->execute([
            ':access' => $accessToken,
            ':expires' => $expiresAt->format(DATE_ATOM),
            ':issued' => $issuedAt->format(DATE_ATOM),
            ':id_token' => $idToken,
            ':id' => $row['id'],
        ]);
        return [
            'access_token' => $accessToken,
            'token_type' => 'Bearer',
            'expires_in' => $config['provider']['token_ttl'],
            'refresh_token' => $refreshToken,
            'id_token' => $idToken,
            'scope' => $row['scope'],
        ];
    }

    public static function validateAccessToken(string $token): ?array
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM oauth_tokens WHERE access_token = :token LIMIT 1');
        $stmt->execute([':token' => $token]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        if (new DateTimeImmutable($row['expires_at']) < new DateTimeImmutable()) {
            return null;
        }
        return $row;
    }

    public static function revokeAccessToken(string $token): void
    {
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('DELETE FROM oauth_tokens WHERE access_token = :token');
        $stmt->execute([':token' => $token]);
    }

    private static function generateIdToken(int $userId, string $clientId, ?string $scope, DateTimeImmutable $issuedAt): string
    {
        $config = require __DIR__ . '/../config.php';
        $user = User::findById($userId);
        $payload = [
            'iss' => $config['provider']['issuer'],
            'aud' => $clientId,
            'iat' => $issuedAt->getTimestamp(),
            'exp' => $issuedAt->getTimestamp() + (int) $config['provider']['token_ttl'],
            'sub' => 'user_' . $userId,
            'email' => $user['email'] ?? '',
            'display_name' => $user['display_name'] ?? '',
            'scope' => $scope,
        ];
        $header = ['alg' => 'HS256', 'typ' => 'JWT'];
        $segments = [
            self::base64UrlEncode(json_encode($header, JSON_UNESCAPED_SLASHES)),
            self::base64UrlEncode(json_encode($payload, JSON_UNESCAPED_SLASHES)),
        ];
        $signature = hash_hmac('sha256', implode('.', $segments), $config['provider']['jwt_secret'], true);
        $segments[] = self::base64UrlEncode($signature);
        return implode('.', $segments);
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
