<section class="card">
    <h1 class="card-title">欢迎来到 <?= htmlspecialchars($appName, ENT_QUOTES) ?></h1>
    <p class="card-subtitle">一个统一身份、积分与服务的光辉中心。</p>
    <div class="stats-grid">
        <div class="stat-card">
            <span class="stat-number"><?= (int)$stats['user_count'] ?></span>
            <span class="stat-label">注册用户</span>
        </div>
        <div class="stat-card">
            <span class="stat-number"><?= (int)$stats['total_points'] ?></span>
            <span class="stat-label">累计积分</span>
        </div>
    </div>
    <div class="actions">
        <a class="btn" href="/register">立即加入</a>
        <a class="btn ghost" href="/login">已有账号？登录</a>
    </div>
</section>
<section class="card">
    <h2 class="card-title">系统能力</h2>
    <ul class="feature-list">
        <li>OAuth2 / OIDC 身份提供与接入</li>
        <li>每日签到与连续奖励</li>
        <li>精细化积分结算与扣费</li>
        <li>外部服务统一计费网关</li>
    </ul>
</section>
