# Mika AI Dialogue Station (V200)

一个基于 Node.js + SQLite 的全栈对话系统，集成 newapi（OpenAI 兼容接口）与 Aurora 积分平台，实现 OAuth2 登录、双账本计费以及可视化管理后台。

## 特性概览

- ✅ 使用 Aurora 平台 OAuth2/OIDC 完成用户登录，管理员首次通过默认账号初始化后即转向 OAuth2。
- ✅ 双账本计费：精确记录每个会话的 token 用量，并在达到阈值后调用 Aurora `/api/service` 完成积分扣费。
- ✅ 支持 SSE 流式对话、Markdown 渲染、代码高亮、图片消息与语音输入提示。
- ✅ 可视化管理后台：Aurora/newapi 配置、模型与别名、限流策略、扣费日志、用户冻结管理。
- ✅ 所有数据（用户、会话、消息、账本、配置、日志）均保存在本地 SQLite 数据库。

## 目录结构

```
nodejs/
  package.json
  README.md
  .env.example
  public/
    user/
    admin/
    assets/
  src/
    index.js
    config/
    db/
    middleware/
    routes/
    services/
    utils/
```

## 环境要求

- Node.js >= 18
- npm >= 9

## 安装与初始化

```bash
cd nodejs
cp .env.example .env   # 根据实际部署调整 BASE_URL、Aurora/newapi 预配置
npm install
npm run migrate        # 创建 SQLite 数据库并写入默认管理员账号
npm start
```

首次运行会自动创建以下管理员账号（仅供初始化登录）：

- Email: `admin@example.com`
- Password: `admin/123456`

成功使用上述账号登录管理后台后，系统会立即禁用密码登录，后续必须通过 Aurora OAuth2 登录。

## 运行说明

- 后端监听 `PORT`（默认 8080）。
- 前端静态资源通过 `/public/user/` 与 `/public/admin/` 提供。
- 健康检查：`GET /health`。

## 与 Aurora 平台对接流程

1. 在 Aurora 管理后台创建外部客户端，记录 `client_id` / `client_secret` / `redirect_uri`。
2. 在本系统后台的 “Aurora 配置” 页面填写上述信息与 `/oauth2/*` 端点。
3. 点击 “前往 Aurora OAuth 登录” 按钮，完成授权测试，成功后系统会标记 `aurora_ready=true`。
4. 在 Aurora 平台配置 `service_key`（如 `ai_generate`），确保积分扣费逻辑匹配。

## 与 newapi 对接

1. 获取 newapi 基础 URL 与 API Key。
2. 在后台 “newapi 配置” 页面填写信息，设置默认模型。
3. 在 “模型管理” 页面维护启用列表与别名。

## 双账本工作原理

- 所有普通用户的每次对话调用均记录 `total_tokens`，累加到 `usage_ledger`。
- 当 `token_balance >= billing_threshold_tokens` 时，系统按照 `floor(balance / threshold)` 次调用 Aurora `/api/service` 扣费。
- 扣费成功会减去相应批次；若返回 402 `insufficient_points`，立即冻结用户，并拒绝后续对话请求。
- 管理员账号不参与计费，也不会触发 Aurora 扣费。

## 数据库初始化

`npm run migrate` 会执行 `src/db/schema.sql` 并写入：

- 所有必需的数据表（users、conversations、messages、usage_ledger、billing_logs 等）。
- 默认配置项（Aurora/newapi/计费/限流/管理员密码状态）。
- 默认管理员账号。

## 常见问题

- **如何解冻用户？** 在后台 “用户管理” 页面点击对应操作即可。
- **管理员密码被禁用后怎么办？** 直接通过 `/auth/login` 触发 Aurora OAuth 流程，使用在 Aurora 平台具有管理员权限的账号登录。
- **如何修改数据库位置？** 在 `.env` 中调整 `DATABASE_PATH`，重新运行 `npm run migrate` 即可。

## 开发与测试

- 推荐使用 `npm run dev` 以 `node --watch` 模式热重载。
- 可借助 `nodejs/src/db/schema.sql` 在测试环境快速初始化。

