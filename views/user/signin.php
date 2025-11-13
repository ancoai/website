<section class="card narrow" id="signin-card" data-token="<?= htmlspecialchars($csrfToken, ENT_QUOTES) ?>">
    <h1 class="card-title">每日签到</h1>
    <p class="card-subtitle">当前连续签到：<strong><?= (int)$user['signin_streak'] ?></strong> 天</p>
    <button class="btn" id="signin-button" type="button">立即签到</button>
    <div class="alert hidden" id="signin-result"></div>
</section>
