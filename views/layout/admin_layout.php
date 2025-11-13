<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Admin · <?= htmlspecialchars($appName, ENT_QUOTES) ?></title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="stylesheet" href="/public/css/app.css">
    <script src="/public/js/app.js" defer></script>
</head>
<body class="gradient-bg">
<header class="top-nav admin-nav">
    <div class="container nav-inner">
        <a href="/admin" class="brand">管理后台</a>
        <nav>
            <a href="/admin">仪表盘</a>
            <a href="/admin/users">用户</a>
            <a href="/admin/clients">外部客户端</a>
            <a href="/admin/services">服务</a>
            <a href="/admin/points">积分日志</a>
            <a href="/">返回前台</a>
        </nav>
    </div>
</header>
<main class="container page-content">
    <?= $content ?>
</main>
<footer class="footer">
    <div class="container">管理员视图 · <?= htmlspecialchars($appName, ENT_QUOTES) ?></div>
</footer>
</body>
</html>
