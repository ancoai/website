<?php
class OAuthClient
{
    public static function getConfig(string $provider): ?array
    {
        $config = require __DIR__ . '/../config.php';
        return $config['oauth_clients'][$provider] ?? null;
    }
}
