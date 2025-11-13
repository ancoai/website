<?php
return [
    'app_name' => 'Aurora Identity & Points Center',
    'base_url' => '',
    'db_path' => __DIR__ . '/storage/database.sqlite',
    'smtp' => [
        'host' => 'smtp.example.com',
        'port' => 587,
        'username' => 'user@example.com',
        'password' => 'password',
        'encryption' => 'tls',
        'from_email' => 'noreply@example.com',
        'from_name' => 'Aurora Center',
    ],
    'oauth_clients' => [
        'github' => [
            'client_id' => 'your_github_client_id',
            'client_secret' => 'your_github_client_secret',
            'redirect_uri' => '/oauth/callback?provider=github',
            'authorize_url' => 'https://github.com/login/oauth/authorize',
            'token_url' => 'https://github.com/login/oauth/access_token',
            'user_api' => 'https://api.github.com/user',
        ],
    ],
    'provider' => [
        'jwt_secret' => 'super_secret_change_me',
        'issuer' => 'https://example.com',
        'token_ttl' => 3600,
        'refresh_ttl' => 86400,
        'code_ttl' => 300,
    ],
];
