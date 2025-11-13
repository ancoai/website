<?php
class Router
{
    public static function dispatch(): void
    {
        $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/';
        if (str_starts_with($path, '/public/')) {
            self::servePublic($path);
            return;
        }

        $route = $_GET['route'] ?? null;
        if ($route !== null) {
            $route = trim((string)$route, '/');
            $route = rawurldecode($route);
            if ($route === '') {
                $route = 'home';
            }
        } else {
            $route = self::mapPathToRoute($path) ?? 'home';
        if (!$route) {
            $route = self::mapPathToRoute($path);
        }

        switch ($route) {
            case 'home':
                self::call('HomeController', 'index');
                break;
            case 'login':
                self::call('AuthController', $_SERVER['REQUEST_METHOD'] === 'POST' ? 'loginPost' : 'login');
                break;
            case 'register':
                self::call('AuthController', $_SERVER['REQUEST_METHOD'] === 'POST' ? 'registerPost' : 'register');
                break;
            case 'logout':
                self::call('AuthController', 'logout');
                break;
            case 'forgot':
                self::call('AuthController', $_SERVER['REQUEST_METHOD'] === 'POST' ? 'forgotPost' : 'forgot');
                break;
            case 'reset':
                self::call('AuthController', $_SERVER['REQUEST_METHOD'] === 'POST' ? 'resetPost' : 'reset');
                break;
            case 'user/dashboard':
                self::call('UserController', 'dashboard');
                break;
            case 'user/profile':
                self::call('UserController', $_SERVER['REQUEST_METHOD'] === 'POST' ? 'profileUpdate' : 'profile');
                break;
            case 'user/points':
                self::call('UserController', 'points');
                break;
            case 'user/signin':
                self::call('UserController', $_SERVER['REQUEST_METHOD'] === 'POST' ? 'signinAction' : 'signin');
                break;
            case 'admin':
                self::call('AdminController', 'dashboard');
                break;
            case 'admin/users':
                if ($_SERVER['REQUEST_METHOD'] === 'POST') {
                    self::call('AdminController', 'toggleUser');
                } else {
                    self::call('AdminController', 'users');
                }
                break;
            case 'admin/points':
                self::call('AdminPointsController', 'index');
                break;
            case 'admin/clients':
                self::call('AdminClientsController', 'index');
                break;
            case 'admin/clients_edit':
                self::call('AdminClientsController', 'edit');
                break;
            case 'admin/clients_save':
                self::call('AdminClientsController', 'save');
                break;
            case 'admin/services':
                self::call('AdminServicesController', 'index');
                break;
            case 'admin/services_edit':
                self::call('AdminServicesController', 'edit');
                break;
            case 'admin/services_save':
                self::call('AdminServicesController', 'save');
                break;
            case 'oauth/login':
                self::call('OAuthClientController', 'redirect');
                break;
            case 'oauth/callback':
                self::call('OAuthClientController', 'callback');
                break;
            case 'oauth2/authorize':
                self::call('OAuthProviderController', 'authorize');
                break;
            case 'oauth2/token':
                self::call('OAuthProviderController', 'token');
                break;
            case 'oauth2/userinfo':
                self::call('OAuthProviderController', 'userinfo');
                break;
            case 'oauth2/logout':
                self::call('OAuthProviderController', 'logout');
                break;
            case 'oauth2/discovery':
                self::call('OAuthProviderController', 'discovery');
                break;
            case 'oauth2/jwks':
                self::call('OAuthProviderController', 'jwks');
                break;
            case 'api/service':
                self::call('ServiceApiController', 'handle');
                break;
            default:
                http_response_code(404);
                echo 'Page not found';
        }
    }

    private static function mapPathToRoute(string $path): ?string
    {
        $map = [
    private static function mapPathToRoute(string $path): string
    {
        return match ($path) {
            '/' => 'home',
            '/login' => 'login',
            '/register' => 'register',
            '/logout' => 'logout',
            '/forgot' => 'forgot',
            '/reset' => 'reset',
            '/user/dashboard' => 'user/dashboard',
            '/user/profile' => 'user/profile',
            '/user/points' => 'user/points',
            '/user/signin' => 'user/signin',
            '/admin' => 'admin',
            '/admin/users' => 'admin/users',
            '/admin/points' => 'admin/points',
            '/admin/clients' => 'admin/clients',
            '/admin/clients/edit' => 'admin/clients_edit',
            '/admin/clients/save' => 'admin/clients_save',
            '/admin/services' => 'admin/services',
            '/admin/services/edit' => 'admin/services_edit',
            '/admin/services/save' => 'admin/services_save',
            '/oauth/login' => 'oauth/login',
            '/oauth/callback' => 'oauth/callback',
            '/oauth2/authorize' => 'oauth2/authorize',
            '/oauth2/token' => 'oauth2/token',
            '/oauth2/userinfo' => 'oauth2/userinfo',
            '/oauth2/logout' => 'oauth2/logout',
            '/.well-known/openid-configuration' => 'oauth2/discovery',
            '/jwks.json' => 'oauth2/jwks',
            '/api/service' => 'api/service',
        ];

        return $map[$path] ?? null;
            default => null,
            default => 'home',
        };
    }

    private static function servePublic(string $path): void
    {
        $fullPath = __DIR__ . '/../' . ltrim($path, '/');
        if (!str_starts_with(realpath($fullPath) ?: '', realpath(__DIR__ . '/..'))) {
            http_response_code(403);
            exit;
        }
        if (is_file($fullPath)) {
            $ext = pathinfo($fullPath, PATHINFO_EXTENSION);
            $map = [
                'css' => 'text/css; charset=utf-8',
                'js' => 'application/javascript; charset=utf-8',
                'png' => 'image/png',
                'jpg' => 'image/jpeg',
                'jpeg' => 'image/jpeg',
                'svg' => 'image/svg+xml',
            ];
            $type = $map[$ext] ?? 'application/octet-stream';
            header('Content-Type: ' . $type);
            readfile($fullPath);
            exit;
        }
        http_response_code(404);
    }

    private static function call(string $controller, string $method): void
    {
        $file = __DIR__ . '/../controllers/' . $controller . '.php';
        if (!is_file($file)) {
            http_response_code(500);
            echo 'Controller not found';
            return;
        }
        require_once $file;
        if (!class_exists($controller)) {
            http_response_code(500);
            echo 'Controller class missing';
            return;
        }
        $instance = new $controller();
        if (!method_exists($instance, $method)) {
            http_response_code(404);
            echo 'Action not found';
            return;
        }
        $instance->$method();
    }
}
