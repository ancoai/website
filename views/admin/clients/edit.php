<section class="card narrow">
    <h1 class="card-title"><?= $client ? '编辑客户端' : '新增客户端' ?></h1>
    <form method="post" action="/admin/clients/save" class="form">
        <input type="hidden" name="_token" value="<?= htmlspecialchars($csrfToken, ENT_QUOTES) ?>">
        <input type="hidden" name="id" value="<?= $client['id'] ?? '' ?>">
        <label>名称
            <input type="text" name="name" value="<?= htmlspecialchars($client['name'] ?? '', ENT_QUOTES) ?>" required>
        </label>
        <label>Client ID
            <input type="text" name="client_id" value="<?= htmlspecialchars($client['client_id'] ?? '', ENT_QUOTES) ?>" required>
        </label>
        <label>Client Secret <small>(留空自动生成)</small>
            <input type="text" name="client_secret" value="<?= htmlspecialchars($client['client_secret'] ?? '', ENT_QUOTES) ?>" placeholder="留空则自动生成随机密钥">
        </label>
        <label>重定向 URI（多个以分号分隔）
            <input type="text" name="redirect_uri" value="<?= htmlspecialchars($client['redirect_uri'] ?? '', ENT_QUOTES) ?>" required>
        </label>
        <label>Scopes（逗号分隔）
            <input type="text" name="scopes" value="<?= htmlspecialchars($client['scopes'] ?? '', ENT_QUOTES) ?>">
        </label>
        <label class="checkbox">
            <input type="checkbox" name="is_confidential" <?= (!isset($client) || (int)($client['is_confidential'] ?? 1) === 1) ? 'checked' : '' ?>> 机密客户端
        </label>
        <label class="checkbox">
            <input type="checkbox" name="is_active" <?= (!isset($client) || (int)($client['is_active'] ?? 1) === 1) ? 'checked' : '' ?>> 启用
        </label>
        <button class="btn" type="submit">保存</button>
        <a class="btn ghost" href="/admin/clients">返回</a>
    </form>
</section>
