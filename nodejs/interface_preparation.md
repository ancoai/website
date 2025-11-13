# 接口预备文档（Node.js 对接草案）

本文档汇总当前 PHP 用户中心系统已经提供的关键接口与约定，方便即将开发的 Node.js 子系统参考和预对接。正式开发前，请根据最新代码库再次核对。

## 1. OAuth2 / OIDC Provider 端点

| 接口 | 方法 | 描述 |
| --- | --- | --- |
| `/.well-known/openid-configuration` | GET | 标准发现文档，列出授权、令牌、用户信息等端点地址及支持的授权类型。 |
| `/jwks.json` | GET | 返回用于验证 ID Token 的 JWK 列表（当前为对称签名时的占位信息）。 |
| `/oauth2/authorize` | GET | 授权码流程入口，校验 `client_id`、`redirect_uri`、`scope`、`state` 等参数。 |
| `/oauth2/token` | POST | 授权码/刷新令牌换取 Access Token、Refresh Token 与 ID Token。支持 `client_secret_basic` 与请求体提交凭据。 |
| `/oauth2/userinfo` | GET | 需携带 `Authorization: Bearer <access_token>`，返回 `sub`、`email`、`display_name`、`avatar_url` 等信息。 |
| `/oauth2/logout` | POST | 使 Access Token/Refresh Token 失效，终止外部会话。 |

### 授权码流程关键点
- Node.js 应用必须在管理后台 `/admin/clients` 预先登记 `client_id`、`client_secret`、`redirect_uri`。
- 授权请求需带上随机 `state`，回调时校验一致性。
- Token 响应示例：
  ```json
  {
    "access_token": "...",
    "token_type": "Bearer",
    "expires_in": 3600,
    "refresh_token": "...",
    "id_token": "..."
  }
  ```
- Refresh Token 调用同一 `/oauth2/token`，参数：`grant_type=refresh_token` 与原 `refresh_token`。

## 2. 服务计费 API

- 统一入口：`POST /api/service`
- 请求头：
  - `Authorization: Bearer <access_token>`
  - `X-Client-ID: <client_id>`
  - `Content-Type: application/json`
- 请求体：
  ```json
  {
    "service_key": "ai_generate",
    "payload": { "text": "Hello" }
  }
  ```
- 响应（示例成功）：
  ```json
  {
    "status": "success",
    "result": "AI: Hello",
    "points_left": 95
  }
  ```
- 失败场景：
  - 未登录/令牌失效 → `401` + `{ "error": "invalid_token" }`
  - 积分不足 → `402` + `{ "error": "insufficient_points", "message": "Not enough points to use this service." }`
  - 服务未定义/停用 → `404` + `{ "error": "service_not_found" }`

## 3. 积分与签到逻辑

- 用户积分余额保存在 `users.points`；流水记录在 `points_log`。
- `Points::add` 与 `Points::consume` 统一写入积分变动，`reason` 字段用于标识业务（如 `daily_signin`、`service:ai_generate`）。
- 每日签到接口 `/user/signin`（GET 页面 + POST JSON）会根据连续天数自动发放积分。

## 4. 本地用户相关接口

| 路径 | 方法 | 功能 |
| --- | --- | --- |
| `/auth/register` | GET/POST | 注册页面及表单提交。注册成功后发送欢迎邮件。 |
| `/auth/login` | GET/POST | 登录页面及表单提交。支持本地账号登录。 |
| `/auth/forgot` | GET/POST | 请求重置密码，生成一次性 Token 并邮件发送链接。 |
| `/auth/reset` | GET/POST | 根据邮件中 Token 设置新密码。 |
| `/user/dashboard` | GET | 用户中心主页，概览积分、签到状态。 |
| `/user/points` | GET | 积分流水列表。 |
| `/user/profile` | GET/POST | 查看与更新昵称、头像、密码。 |

## 5. 管理后台关键路径

- `/admin`：仪表盘，显示用户数、积分总览、服务调用统计。
- `/admin/users`：用户列表，可启用/禁用账号。
- `/admin/points`：全站积分流水查看。
- `/admin/services`：服务定义管理，可创建/编辑 `service_key` 与积分消耗。
- `/admin/clients`：外部 OAuth 客户端管理，生成 `client_id`、`client_secret`。

## 6. 下一步 Node.js 对接建议

1. **建立配置模块**：用于读取 `client_id`、`client_secret`、`redirect_uri`、API 基础路径等。
2. **实现 OAuth 客户端**：
   - 构造授权 URL，封装回调解析与状态验证。
   - 使用 `fetch`/`axios` 在服务器端交换 Token，并缓存 `access_token` 与 `refresh_token`。
3. **封装计费请求 SDK**：
   - 提供统一函数 `callService(serviceKey, payload)`。
   - 自动刷新 Token，处理 401/402/404 错误。
4. **日志与错误处理**：记录每次调用的请求参数、响应结果，方便调试与审计。

---

如需更多字段或额外接口，请在 Node.js 对接需求确定后再补充。当前文档仅做预备参考。
