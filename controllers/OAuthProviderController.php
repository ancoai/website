<?php
require_once __DIR__ . '/BaseController.php';
require_once __DIR__ . '/../models/OAuthProviderClient.php';
require_once __DIR__ . '/../models/Token.php';
require_once __DIR__ . '/../models/User.php';

class OAuthProviderController extends BaseController
{
    public function authorize(): void
    {
        if (!Auth::check()) {
            Session::set('redirect_after_login', $_SERVER['REQUEST_URI'] ?? '/oauth2/authorize');
            header('Location: /login');
            return;
        }
        Session::remove('redirect_after_login');
        $clientId = Security::sanitizeString($_GET['client_id'] ?? '');
        $redirectUri = $_GET['redirect_uri'] ?? '';
        $responseType = $_GET['response_type'] ?? '';
        $scope = $_GET['scope'] ?? '';
        $state = $_GET['state'] ?? '';

        $client = OAuthProviderClient::findByClientId($clientId);
        if (!$client || (int) $client['is_active'] !== 1) {
            $this->authorizationError('invalid_client', $redirectUri, $state);
            return;
        }
        if ($responseType !== 'code') {
            $this->authorizationError('unsupported_response_type', $redirectUri, $state);
            return;
        }
        $validRedirect = false;
        $allowed = array_map('trim', explode(';', (string) $client['redirect_uri']));
        foreach ($allowed as $allowedUri) {
            if ($allowedUri !== '' && hash_equals($allowedUri, $redirectUri)) {
                $validRedirect = true;
                break;
            }
        }
        if (!$validRedirect) {
            $this->authorizationError('invalid_redirect_uri', $redirectUri, $state);
            return;
        }
        $user = Auth::user();
        $code = Token::createAuthorizationCode((int) $user['id'], $clientId, $redirectUri, $scope);
        $query = ['code' => $code];
        if ($state !== '') {
            $query['state'] = $state;
        }
        $separator = str_contains($redirectUri, '?') ? '&' : '?';
        header('Location: ' . $redirectUri . $separator . http_build_query($query));
    }

    public function token(): void
    {
        $config = require __DIR__ . '/../config.php';
        $headers = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        $clientId = Security::sanitizeString($_POST['client_id'] ?? '');
        $clientSecret = Security::sanitizeString($_POST['client_secret'] ?? '');
        if (str_starts_with($headers, 'Basic ')) {
            $decoded = base64_decode(substr($headers, 6));
            if ($decoded) {
                [$basicId, $basicSecret] = array_pad(explode(':', $decoded, 2), 2, '');
                $clientId = Security::sanitizeString($basicId);
                $clientSecret = Security::sanitizeString($basicSecret);
            }
        }
        $client = OAuthProviderClient::findByClientId($clientId);
        if (!$client || !hash_equals($client['client_secret'], $clientSecret)) {
            $this->json(['error' => 'invalid_client'], 401);
            return;
        }
        $grantType = $_POST['grant_type'] ?? '';
        if ($grantType === 'authorization_code') {
            $code = $_POST['code'] ?? '';
            $redirectUri = $_POST['redirect_uri'] ?? '';
            if ($code === '' || $redirectUri === '') {
                $this->json(['error' => 'invalid_request'], 400);
                return;
            }
            $authCode = Token::exchangeAuthorizationCode($code, $clientId, $redirectUri);
            if (!$authCode) {
                $this->json(['error' => 'invalid_grant'], 400);
                return;
            }
            $tokens = Token::issueTokens((int) $authCode['user_id'], $clientId, $authCode['scope']);
            $this->json(array_merge(['status' => 'success'], $tokens));
            return;
        }
        if ($grantType === 'refresh_token') {
            $refreshToken = $_POST['refresh_token'] ?? '';
            if ($refreshToken === '') {
                $this->json(['error' => 'invalid_request'], 400);
                return;
            }
            $tokens = Token::refresh($refreshToken, $clientId);
            if (!$tokens) {
                $this->json(['error' => 'invalid_grant'], 400);
                return;
            }
            $this->json(array_merge(['status' => 'success'], $tokens));
            return;
        }
        $this->json(['error' => 'unsupported_grant_type'], 400);
    }

    public function userinfo(): void
    {
        $token = $this->extractBearerToken();
        if (!$token) {
            $this->json(['error' => 'invalid_token'], 401);
            return;
        }
        $record = Token::validateAccessToken($token);
        if (!$record) {
            $this->json(['error' => 'invalid_token'], 401);
            return;
        }
        $user = User::findById((int) $record['user_id']);
        $data = [
            'sub' => 'user_' . $user['id'],
            'email' => $user['email'],
            'display_name' => $user['display_name'],
            'avatar_url' => $user['avatar_url'],
        ];
        $this->json($data);
    }

    public function discovery(): void
    {
        $config = require __DIR__ . '/../config.php';
        $base = $config['provider']['issuer'];
        $this->json([
            'issuer' => $base,
            'authorization_endpoint' => $base . '/oauth2/authorize',
            'token_endpoint' => $base . '/oauth2/token',
            'userinfo_endpoint' => $base . '/oauth2/userinfo',
            'jwks_uri' => $base . '/jwks.json',
            'response_types_supported' => ['code'],
            'grant_types_supported' => ['authorization_code', 'refresh_token'],
            'scopes_supported' => ['openid', 'profile', 'email'],
            'token_endpoint_auth_methods_supported' => ['client_secret_basic', 'client_secret_post'],
            'id_token_signing_alg_values_supported' => ['HS256'],
        ]);
    }

    public function jwks(): void
    {
        $config = require __DIR__ . '/../config.php';
        $secret = $config['provider']['jwt_secret'];
        $this->json([
            'keys' => [[
                'kty' => 'oct',
                'k' => rtrim(strtr(base64_encode($secret), '+/', '-_'), '='),
                'alg' => 'HS256',
                'use' => 'sig',
                'kid' => 'aurora-hs256',
            ]],
        ]);
    }

    public function logout(): void
    {
        $token = $this->extractBearerToken();
        if ($token) {
            Token::revokeAccessToken($token);
        }
        $this->json(['status' => 'success']);
    }

    private function authorizationError(string $error, string $redirectUri, string $state): void
    {
        if ($redirectUri !== '') {
            $params = ['error' => $error];
            if ($state !== '') {
                $params['state'] = $state;
            }
            $separator = str_contains($redirectUri, '?') ? '&' : '?';
            header('Location: ' . $redirectUri . $separator . http_build_query($params));
        } else {
            $this->json(['error' => $error], 400);
        }
    }

    private function extractBearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (str_starts_with($header, 'Bearer ')) {
            return trim(substr($header, 7));
        }
        return null;
    }
}
