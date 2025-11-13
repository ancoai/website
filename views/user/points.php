<section class="card">
    <h1 class="card-title">积分总览</h1>
    <p class="card-subtitle">当前余额：<strong><?= (int)$user['points'] ?></strong></p>
    <table class="table">
        <thead>
        <tr>
            <th>时间</th>
            <th>变化</th>
            <th>原因</th>
            <th>服务</th>
            <th>外部客户端</th>
        </tr>
        </thead>
        <tbody>
        <?php foreach ($logs as $log): ?>
            <tr>
                <td><?= htmlspecialchars($log['created_at'], ENT_QUOTES) ?></td>
                <td class="<?= $log['delta'] >= 0 ? 'positive' : 'negative' ?>"><?= (int)$log['delta'] ?></td>
                <td><?= htmlspecialchars($log['reason'], ENT_QUOTES) ?></td>
                <td><?= htmlspecialchars($log['service_key'] ?? '', ENT_QUOTES) ?></td>
                <td><?= htmlspecialchars($log['external_client'] ?? '', ENT_QUOTES) ?></td>
            </tr>
        <?php endforeach; ?>
        </tbody>
    </table>
</section>
