<section class="card">
    <h1 class="card-title">用户列表</h1>
    <table class="table">
        <thead>
        <tr>
            <th>ID</th>
            <th>邮箱</th>
            <th>昵称</th>
            <th>积分</th>
            <th>状态</th>
            <th>操作</th>
        </tr>
        </thead>
        <tbody>
        <?php foreach ($users as $user): ?>
            <tr>
                <td><?= (int)$user['id'] ?></td>
                <td><?= htmlspecialchars($user['email'], ENT_QUOTES) ?></td>
                <td><?= htmlspecialchars($user['display_name'] ?? '', ENT_QUOTES) ?></td>
                <td><?= (int)$user['points'] ?></td>
                <td><?= (int)$user['status'] === 1 ? '启用' : '禁用' ?></td>
                <td>
                    <form method="post" action="/admin/users" class="inline-form">
                        <input type="hidden" name="_token" value="<?= htmlspecialchars($csrfToken, ENT_QUOTES) ?>">
                        <input type="hidden" name="user_id" value="<?= (int)$user['id'] ?>">
                        <input type="hidden" name="status" value="<?= (int)$user['status'] === 1 ? 0 : 1 ?>">
                        <button class="btn ghost" type="submit"><?= (int)$user['status'] === 1 ? '禁用' : '启用' ?></button>
                    </form>
                </td>
            </tr>
        <?php endforeach; ?>
        </tbody>
    </table>
</section>
