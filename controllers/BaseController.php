<?php
require_once __DIR__ . '/../core/Session.php';
require_once __DIR__ . '/../core/Auth.php';
require_once __DIR__ . '/../core/Security.php';

class BaseController
{
    protected function render(string $view, array $params = [], string $layout = 'layout/layout.php'): void
    {
        $config = require __DIR__ . '/../config.php';
        $viewPath = __DIR__ . '/../views/' . $view;
        if (!is_file($viewPath)) {
            throw new RuntimeException('View not found: ' . $view);
        }
        extract($params, EXTR_SKIP);
        $appName = $config['app_name'];
        $currentUser = Auth::user();
        $csrfToken = Security::csrfToken();
        ob_start();
        include $viewPath;
        $content = ob_get_clean();
        include __DIR__ . '/../views/' . $layout;
    }

    protected function json(array $data, int $status = 200): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE);
    }
}
