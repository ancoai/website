<section class="card narrow">
    <h1 class="card-title">重置密码</h1>
    <?php if (!empty($error)): ?>
        <div class="alert alert-error"><?= htmlspecialchars($error, ENT_QUOTES) ?></div>
    <?php endif; ?>
    <form method="post" action="/reset" class="form">
        <input type="hidden" name="_token" value="<?= htmlspecialchars($csrfToken, ENT_QUOTES) ?>">
        <input type="hidden" name="token" value="<?= htmlspecialchars($token ?? '', ENT_QUOTES) ?>">
        <label>新密码
            <input type="password" name="password" required minlength="6">
        </label>
        <label>确认新密码
            <input type="password" name="password_confirmation" required minlength="6">
        </label>
        <button class="btn" type="submit">更新密码</button>
    </form>
</section>
