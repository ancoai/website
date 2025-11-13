<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title><?= htmlspecialchars($appName, ENT_QUOTES) ?></title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="stylesheet" href="/public/css/app.css">
    <script src="/public/js/app.js" defer></script>
</head>
<body class="gradient-bg">
<header class="top-nav">
    <div class="container nav-inner">
        <a href="/" class="brand"><?= htmlspecialchars($appName, ENT_QUOTES) ?></a>
        <nav>
            <a href="/">首页</a>
            <?php if ($currentUser): ?>
                <a href="/user/dashboard">用户中心</a>
                <a href="/user/points">积分</a>
                <a href="/user/signin">签到</a>
                <?php if ((int)$currentUser['is_admin'] === 1): ?>
                    <a href="/admin">后台</a>
                <?php endif; ?>
                <a href="/logout">退出</a>
            <?php else: ?>
                <a href="/login">登录</a>
                <a href="/register">注册</a>
            <?php endif; ?>
        </nav>
    </div>
</header>
<main class="container page-content">
    <?= $content ?>
</main>
<footer class="footer">
    <div class="container">© <?= date('Y') ?> <?= htmlspecialchars($appName, ENT_QUOTES) ?> · Crafted with stardust.</div>
</footer>
</body>
</html>
