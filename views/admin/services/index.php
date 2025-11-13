<section class="card">
    <div class="card-header">
        <h1 class="card-title">服务定义</h1>
        <a class="btn" href="/admin/services/edit">新增服务</a>
    </div>
    <table class="table">
        <thead>
        <tr>
            <th>服务键</th>
            <th>名称</th>
            <th>单次消耗</th>
            <th>状态</th>
            <th>操作</th>
        </tr>
        </thead>
        <tbody>
        <?php foreach ($services as $service): ?>
            <tr>
                <td><?= htmlspecialchars($service['service_key'], ENT_QUOTES) ?></td>
                <td><?= htmlspecialchars($service['name'], ENT_QUOTES) ?></td>
                <td><?= (int)$service['points_cost'] ?></td>
                <td><?= (int)$service['is_active'] === 1 ? '启用' : '停用' ?></td>
                <td><a class="btn ghost" href="/admin/services/edit?id=<?= (int)$service['id'] ?>">编辑</a></td>
            </tr>
        <?php endforeach; ?>
        </tbody>
    </table>
</section>
