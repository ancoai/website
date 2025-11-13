<section class="card narrow">
    <h1 class="card-title">登录账户</h1>
    <?php if (!empty($error)): ?>
        <div class="alert alert-error"><?= htmlspecialchars($error, ENT_QUOTES) ?></div>
    <?php endif; ?>
    <form method="post" action="/login" class="form">
        <input type="hidden" name="_token" value="<?= htmlspecialchars($csrfToken, ENT_QUOTES) ?>">
        <label>邮箱
            <input type="email" name="email" required>
        </label>
        <label>密码
            <input type="password" name="password" required>
        </label>
        <button class="btn" type="submit">登录</button>
        <div class="form-links">
            <a href="/forgot">忘记密码？</a>
            <a href="/register">没有账号？注册</a>
        </div>
    </form>
    <div class="oauth-login">
        <a class="btn ghost" href="/oauth/login?provider=github">使用 GitHub 登录</a>
    </div>
</section>
