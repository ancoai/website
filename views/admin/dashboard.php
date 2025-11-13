<section class="card">
    <h1 class="card-title">后台概览</h1>
    <div class="stats-grid">
        <div class="stat-card">
            <span class="stat-number"><?= (int)$userCount ?></span>
            <span class="stat-label">用户总数</span>
        </div>
        <div class="stat-card">
            <span class="stat-number"><?= (int)$totalPoints ?></span>
            <span class="stat-label">全站积分</span>
        </div>
        <div class="stat-card">
            <span class="stat-number"><?= (int)$serviceCount ?></span>
            <span class="stat-label">今日服务调用</span>
        </div>
    </div>
</section>
<section class="card">
    <h2 class="card-title">快速导航</h2>
    <div class="actions">
        <a class="btn" href="/admin/users">管理用户</a>
        <a class="btn" href="/admin/services">管理服务</a>
        <a class="btn" href="/admin/clients">管理客户端</a>
    </div>
</section>
