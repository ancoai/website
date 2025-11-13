<section class="card narrow">
    <h1 class="card-title"><?= $service ? '编辑服务' : '新增服务' ?></h1>
    <form method="post" action="/admin/services/save" class="form">
        <input type="hidden" name="_token" value="<?= htmlspecialchars($csrfToken, ENT_QUOTES) ?>">
        <input type="hidden" name="id" value="<?= $service['id'] ?? '' ?>">
        <label>服务键
            <input type="text" name="service_key" value="<?= htmlspecialchars($service['service_key'] ?? '', ENT_QUOTES) ?>" required>
        </label>
        <label>名称
            <input type="text" name="name" value="<?= htmlspecialchars($service['name'] ?? '', ENT_QUOTES) ?>" required>
        </label>
        <label>描述
            <textarea name="description" rows="3" placeholder="服务描述..."><?= htmlspecialchars($service['description'] ?? '', ENT_QUOTES) ?></textarea>
        </label>
        <label>单次消耗积分
            <input type="number" name="points_cost" value="<?= htmlspecialchars((string)($service['points_cost'] ?? 0), ENT_QUOTES) ?>" min="0" required>
        </label>
        <label class="checkbox">
            <input type="checkbox" name="is_active" <?= (!isset($service) || (int)($service['is_active'] ?? 1) === 1) ? 'checked' : '' ?>> 启用
        </label>
        <button class="btn" type="submit">保存</button>
        <a class="btn ghost" href="/admin/services">返回</a>
    </form>
</section>
