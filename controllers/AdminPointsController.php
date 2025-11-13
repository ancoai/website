<?php
require_once __DIR__ . '/BaseController.php';
require_once __DIR__ . '/../models/Points.php';

class AdminPointsController extends BaseController
{
    public function index(): void
    {
        Auth::requireLogin();
        Auth::requireAdmin();
        $logs = Points::allLogs(200, 0);
        $this->render('admin/points.php', ['logs' => $logs], 'layout/admin_layout.php');
    }
}
