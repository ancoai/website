<section class="card narrow">
    <h1 class="card-title">创建新账户</h1>
    <?php if (!empty($error)): ?>
        <div class="alert alert-error"><?= htmlspecialchars($error, ENT_QUOTES) ?></div>
    <?php endif; ?>
    <form method="post" action="/register" class="form">
        <input type="hidden" name="_token" value="<?= htmlspecialchars($csrfToken, ENT_QUOTES) ?>">
        <label>邮箱
            <input type="email" name="email" required>
        </label>
        <label>昵称
            <input type="text" name="display_name" placeholder="星云旅者">
        </label>
        <label>密码
            <input type="password" name="password" required minlength="6">
        </label>
        <label>确认密码
            <input type="password" name="password_confirmation" required minlength="6">
        </label>
        <button class="btn" type="submit">注册</button>
        <div class="form-links">
            <a href="/login">已有账号？登录</a>
        </div>
    </form>
</section>
