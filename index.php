<?php
declare(strict_types=1);

require_once __DIR__ . '/core/Session.php';
require_once __DIR__ . '/core/Security.php';
require_once __DIR__ . '/core/Bootstrap.php';
require_once __DIR__ . '/core/Router.php';

Session::start();
Bootstrap::init();
Router::dispatch();
