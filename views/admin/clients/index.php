<section class="card">
    <div class="card-header">
        <h1 class="card-title">外部客户端</h1>
        <a class="btn" href="/admin/clients/edit">新增客户端</a>
    </div>
    <table class="table">
        <thead>
        <tr>
            <th>名称</th>
            <th>Client ID</th>
            <th>重定向 URI</th>
            <th>状态</th>
            <th>操作</th>
        </tr>
        </thead>
        <tbody>
        <?php foreach ($clients as $client): ?>
            <tr>
                <td><?= htmlspecialchars($client['name'], ENT_QUOTES) ?></td>
                <td><?= htmlspecialchars($client['client_id'], ENT_QUOTES) ?></td>
                <td><?= htmlspecialchars($client['redirect_uri'], ENT_QUOTES) ?></td>
                <td><?= (int)$client['is_active'] === 1 ? '启用' : '停用' ?></td>
                <td><a class="btn ghost" href="/admin/clients/edit?id=<?= (int)$client['id'] ?>">编辑</a></td>
            </tr>
        <?php endforeach; ?>
        </tbody>
    </table>
</section>
