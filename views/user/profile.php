<section class="card narrow">
    <h1 class="card-title">个人资料</h1>
    <?php if (!empty($message)): ?>
        <div class="alert alert-success"><?= htmlspecialchars($message, ENT_QUOTES) ?></div>
    <?php endif; ?>
    <?php if (!empty($error)): ?>
        <div class="alert alert-error"><?= htmlspecialchars($error, ENT_QUOTES) ?></div>
    <?php endif; ?>
    <form method="post" action="/user/profile" class="form">
        <input type="hidden" name="_token" value="<?= htmlspecialchars($csrfToken, ENT_QUOTES) ?>">
        <label>邮箱
            <input type="email" value="<?= htmlspecialchars($user['email'], ENT_QUOTES) ?>" disabled>
        </label>
        <label>显示名称
            <input type="text" name="display_name" value="<?= htmlspecialchars($user['display_name'] ?? '', ENT_QUOTES) ?>">
        </label>
        <label>头像链接
            <input type="url" name="avatar_url" value="<?= htmlspecialchars($user['avatar_url'] ?? '', ENT_QUOTES) ?>" placeholder="https://...">
        </label>
        <hr>
        <label>新密码（至少 6 位）
            <input type="password" name="password" minlength="6">
        </label>
        <label>确认新密码
            <input type="password" name="password_confirmation" minlength="6">
        </label>
        <button class="btn" type="submit">保存修改</button>
    </form>
</section>
