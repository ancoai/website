<section class="card">
    <h1 class="card-title">你好，<?= htmlspecialchars($user['display_name'] ?? $user['email'], ENT_QUOTES) ?></h1>
    <p class="card-subtitle">欢迎回到你的星光控制台。</p>
    <div class="stats-grid">
        <div class="stat-card">
            <span class="stat-number"><?= (int)$user['points'] ?></span>
            <span class="stat-label">当前积分</span>
        </div>
        <div class="stat-card">
            <span class="stat-number"><?= (int)$user['signin_streak'] ?></span>
            <span class="stat-label">连续签到</span>
        </div>
    </div>
    <div class="actions">
        <a class="btn" href="/user/signin">立即签到</a>
        <a class="btn ghost" href="/user/profile">编辑资料</a>
    </div>
</section>
<section class="card">
    <h2 class="card-title">OAuth 集成</h2>
    <p>通过 GitHub 登录，或在外部系统中使用本站作为身份提供方。</p>
    <ul class="feature-list">
        <li>OAuth Client：<a href="/oauth/login?provider=github">GitHub 登录</a></li>
        <li>OAuth Provider：/oauth2/authorize · /oauth2/token · /oauth2/userinfo</li>
    </ul>
</section>
