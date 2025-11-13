<section class="card narrow">
    <h1 class="card-title">找回密码</h1>
    <?php if (!empty($error)): ?>
        <div class="alert alert-error"><?= htmlspecialchars($error, ENT_QUOTES) ?></div>
    <?php endif; ?>
    <?php if (!empty($message)): ?>
        <div class="alert alert-success"><?= htmlspecialchars($message, ENT_QUOTES) ?></div>
    <?php endif; ?>
    <form method="post" action="/forgot" class="form">
        <input type="hidden" name="_token" value="<?= htmlspecialchars($csrfToken, ENT_QUOTES) ?>">
        <label>注册邮箱
            <input type="email" name="email" required>
        </label>
        <button class="btn" type="submit">发送重置链接</button>
        <div class="form-links">
            <a href="/login">返回登录</a>
        </div>
    </form>
</section>
