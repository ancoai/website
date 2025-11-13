<?php
require_once __DIR__ . '/BaseController.php';
require_once __DIR__ . '/../models/User.php';

class HomeController extends BaseController
{
    public function index(): void
    {
        $stats = [
            'user_count' => User::count(),
            'total_points' => User::totalPoints(),
        ];
        $this->render('home/index.php', ['stats' => $stats]);
    }
}
