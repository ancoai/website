<?php
require_once __DIR__ . '/BaseController.php';
require_once __DIR__ . '/../models/OAuthClient.php';
require_once __DIR__ . '/../models/OAuthAccount.php';
require_once __DIR__ . '/../models/User.php';

class OAuthClientController extends BaseController
{
    public function redirect(): void
    {
        $provider = Security::sanitizeString($_GET['provider'] ?? '');
        $config = OAuthClient::getConfig($provider);
        if (!$config) {
            http_response_code(404);
            echo 'Unknown provider';
            return;
        }
        $state = Security::randomString(32);
        Session::set('oauth_state_' . $provider, $state);
        $redirectUri = $this->resolveRedirectUri($config['redirect_uri']);
        $params = http_build_query([
            'client_id' => $config['client_id'],
            'redirect_uri' => $redirectUri,
        $params = http_build_query([
            'client_id' => $config['client_id'],
            'redirect_uri' => $config['redirect_uri'],
            'state' => $state,
            'scope' => 'read:user user:email',
            'allow_signup' => 'true',
        ]);
        header('Location: ' . $config['authorize_url'] . '?' . $params);
    }

    public function callback(): void
    {
        $provider = Security::sanitizeString($_GET['provider'] ?? '');
        $config = OAuthClient::getConfig($provider);
        if (!$config) {
            http_response_code(404);
            echo 'Unknown provider';
            return;
        }
        $state = $_GET['state'] ?? '';
        $code = $_GET['code'] ?? '';
        $sessionState = Session::get('oauth_state_' . $provider);
        if (!$code || !$state || !$sessionState || !hash_equals($sessionState, $state)) {
            http_response_code(400);
            echo 'Invalid state';
            return;
        }
        Session::remove('oauth_state_' . $provider);
        $redirectUri = $this->resolveRedirectUri($config['redirect_uri']);
        $tokenData = $this->fetchAccessToken($config, $code, $redirectUri);
        $tokenData = $this->fetchAccessToken($config, $code);
        if (!$tokenData) {
            http_response_code(400);
            echo 'Failed to obtain token';
            return;
        }
        $userInfo = $this->fetchUserInfo($config, $tokenData['access_token']);
        if (!$userInfo) {
            http_response_code(400);
            echo 'Failed to obtain user info';
            return;
        }
        $providerUserId = (string) ($userInfo['id'] ?? '');
        if ($providerUserId === '') {
            http_response_code(400);
            echo 'Invalid provider data';
            return;
        }
        $account = OAuthAccount::find($provider, $providerUserId);
        if ($account) {
            Auth::loginUserId((int) $account['user_id']);
            header('Location: /user/dashboard');
            return;
        }
        $email = $userInfo['email'] ?? $providerUserId . '@github.local';
        $displayName = $userInfo['login'] ?? ('GitHubUser_' . substr($providerUserId, -6));
        $existing = User::findByEmail($email);
        if ($existing) {
            $userId = (int) $existing['id'];
        } else {
            $password = Security::randomString(12);
            $userId = User::create($email, $password, $displayName);
        }
        OAuthAccount::create($userId, $provider, $providerUserId, $tokenData);
        Auth::loginUserId($userId);
        header('Location: /user/dashboard');
    }

    private function fetchAccessToken(array $config, string $code, string $redirectUri): ?array
    private function fetchAccessToken(array $config, string $code): ?array
    {
        $payload = [
            'client_id' => $config['client_id'],
            'client_secret' => $config['client_secret'],
            'code' => $code,
            'redirect_uri' => $redirectUri,
            'redirect_uri' => $config['redirect_uri'],
        ];
        $ch = curl_init($config['token_url']);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($payload));
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'Accept: application/json',
            'Content-Type: application/x-www-form-urlencoded',
            'User-Agent: AuroraCenter',
        ]);
        curl_setopt($ch, CURLOPT_HTTPHEADER, ['Accept: application/json']);
        $response = curl_exec($ch);
        if ($response === false) {
            curl_close($ch);
            return null;
        }
        curl_close($ch);
        $data = json_decode($response, true);
        if (!is_array($data) || empty($data)) {
            parse_str($response, $data);
        }
        if (!is_array($data) || empty($data['access_token'])) {
            return null;
        }
        return $data;
    }

    private function fetchUserInfo(array $config, string $accessToken): ?array
    {
        $ch = curl_init($config['user_api']);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'User-Agent: AuroraCenter',
            'Authorization: Bearer ' . $accessToken,
            'Accept: application/vnd.github+json',
        ]);
        $response = curl_exec($ch);
        if ($response === false) {
            curl_close($ch);
            return null;
        }
        curl_close($ch);
        return json_decode($response, true);
    }

    private function resolveRedirectUri(string $configuredUri): string
    {
        $parts = parse_url($configuredUri);
        if (isset($parts['scheme']) && isset($parts['host'])) {
            return $configuredUri;
        }
        $config = require __DIR__ . '/../config.php';
        $base = trim($config['base_url'] ?? '', '/');
        if ($base !== '') {
            return rtrim($base, '/') . '/' . ltrim($configuredUri, '/');
        }
        $scheme = (!empty($_SERVER['HTTPS']) && strtolower($_SERVER['HTTPS']) !== 'off') ? 'https' : 'http';
        $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
        return $scheme . '://' . $host . '/' . ltrim($configuredUri, '/');
    }
}
