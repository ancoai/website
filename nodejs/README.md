# Mika AI Dialogue Platform V200

A complete full-stack AI chat platform with Aurora Identity & Points Center integration and newapi gateway, featuring a sophisticated dual-ledger billing system.

## 🌟 Features

### Core Capabilities
- **ChatGPT-style User Interface**: Modern, responsive chat interface with markdown rendering, code highlighting, and LaTeX support
- **Aurora OAuth2 Integration**: Secure authentication using Aurora Identity & Points Center
- **newapi Gateway**: OpenAI-compatible API integration for multiple AI models
- **Dual-Ledger Billing System**: Precise token tracking with threshold-based billing
- **Multi-modal Support**: Text and image inputs
- **Voice Input**: Web Speech API integration for voice-to-text
- **Conversation Management**: Persistent conversation history stored server-side
- **Admin Panel**: Comprehensive graphical administration interface
- **Rate Limiting**: Token bucket algorithm for smooth rate limiting
- **Mobile Responsive**: Fully responsive design for mobile and desktop

### Security
- Server-side session management
- Password hashing with bcrypt
- CORS protection
- Rate limiting per user and IP
- Secure API key storage (never exposed to frontend)
- OAuth2 state validation

## 📋 Prerequisites

- **Node.js** >= 18.0.0
- **Aurora Identity & Points Center** (configured as external client)
- **newapi** (OpenAI-compatible API gateway)

## 🚀 Installation

### 1. Clone or Extract the Project

```bash
cd /path/to/mika-ai-dialogue-station/nodejs
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Server Configuration
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
BASE_URL=http://localhost:3000

# Session Secret (MUST CHANGE!)
SESSION_SECRET=your-random-secret-key-at-least-32-characters-long

# Database
DATABASE_PATH=./data/mika.db

# Aurora Platform (can also be configured via admin panel)
AURORA_BASE_URL=https://your-aurora-platform.com
AURORA_CLIENT_ID=your-client-id
AURORA_CLIENT_SECRET=your-client-secret
AURORA_REDIRECT_URI=http://localhost:3000/auth/callback
AURORA_SERVICE_KEY=ai_generate

# newapi (can also be configured via admin panel)
NEWAPI_BASE_URL=https://your-newapi.com/v1
NEWAPI_API_KEY=your-newapi-key

# Billing Configuration
BILLING_THRESHOLD_TOKENS=10000
AURORA_DEDUCTION_UNIT=10

# Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=30
RATE_LIMIT_MAX_CONCURRENT_STREAMS=3
```

### 4. Initialize Database

```bash
npm run init-db
```

This will:
- Create the SQLite database
- Initialize all tables
- Create the default admin user:
  - **Email**: `admin@example.com`
  - **Password**: `admin/123456`

### 5. Start the Server

```bash
npm start
```

For development with auto-reload:

```bash
npm run dev
```

The server will start on `http://localhost:3000` (or your configured port).

## 🔧 Configuration

### Aurora Platform Setup

1. Log into your **Aurora Identity & Points Center** admin panel
2. Navigate to **External Clients**
3. Create a new client:
   - **Name**: Mika AI Dialogue Station
   - **Redirect URI**: `http://localhost:3000/auth/callback` (or your BASE_URL + /auth/callback)
   - **Scopes**: `openid profile email`
4. Note the **Client ID** and **Client Secret**
5. Navigate to **Services**
6. Create a service:
   - **Service Key**: `ai_generate` (or custom)
   - **Points Cost**: 10 (or your desired cost per billing batch)

### newapi Setup

1. Ensure your newapi instance is running
2. Obtain an API key from newapi
3. Note the base URL (e.g., `https://newapi.example.com/v1`)

### Initial Admin Configuration

1. Open your browser and go to `http://localhost:3000/admin`
2. Login with:
   - Email: `admin@example.com`
   - Password: `admin/123456`
3. **Configure Aurora OAuth2** (first and required):
   - Enter Aurora Base URL
   - Enter Client ID and Client Secret
   - Enter Redirect URI (must match Aurora configuration)
   - Enter Service Key
   - Click "Save Configuration"
   - Click "Start OAuth2 Authorization" to complete the OAuth2 flow
4. After Aurora is configured, other tabs will unlock:
   - **newapi Config**: Configure newapi connection
   - **Models**: Select which AI models to enable
   - **Billing**: Configure dual-ledger thresholds
   - **Rate Limit**: Configure rate limiting parameters
   - **Logs & Users**: View billing logs and manage users

## 🏗️ Architecture

### Backend Structure

```
nodejs/
├── src/
│   ├── config/
│   │   └── env.js                 # Environment configuration
│   ├── db/
│   │   ├── client.js              # Database connection
│   │   ├── schema.sql             # Database schema
│   │   └── init.js                # Database initialization
│   ├── middleware/
│   │   ├── authGuard.js           # Authentication middleware
│   │   ├── adminGuard.js          # Admin authorization
│   │   ├── rateLimit.js           # Rate limiting
│   │   └── cors.js                # CORS configuration
│   ├── services/
│   │   ├── auroraClient.js        # Aurora OAuth2 & billing
│   │   ├── newapiClient.js        # newapi integration
│   │   ├── billingService.js      # Dual-ledger billing logic
│   │   ├── userService.js         # User management
│   │   ├── conversationService.js # Conversation management
│   │   └── configService.js       # Configuration management
│   ├── routes/
│   │   ├── authRoutes.js          # Authentication endpoints
│   │   ├── chatRoutes.js          # Chat streaming endpoint
│   │   ├── modelRoutes.js         # Model listing
│   │   ├── conversationRoutes.js  # Conversation CRUD
│   │   ├── adminRoutes.js         # Admin API
│   │   └── healthRoutes.js        # Health check
│   └── index.js                   # Main server entry
├── public/
│   ├── user/                      # User chat frontend
│   │   ├── index.html
│   │   └── app.js
│   └── admin/                     # Admin panel frontend
│       ├── index.html
│       └── admin.js
└── data/
    └── mika.db                    # SQLite database
```

### Database Schema

- **users**: User accounts (local admin + Aurora OAuth users)
- **sessions**: Server-side session storage
- **config**: System configuration (Aurora, newapi, models, billing, rate limits)
- **conversations**: User conversations
- **messages**: Conversation messages with multi-modal content
- **usage_ledger**: Internal token balance per user
- **billing_logs**: Aurora /api/service call records
- **oauth_tokens**: Stored Aurora OAuth2 tokens

## 💰 Dual-Ledger Billing System

### How It Works

The dual-ledger system tracks AI usage internally and bills Aurora platform when a threshold is reached:

1. **Internal Tracking**: Each API call's token usage is added to the user's `usage_ledger`
2. **Threshold Check**: When `usage_ledger >= thresholdTokens`, billing is triggered
3. **Aurora Billing**: System calls Aurora `/api/service` to deduct points
4. **Batch Processing**: Multiple batches are processed if balance exceeds threshold significantly
5. **Ledger Update**: Successfully billed tokens are deducted from internal ledger
6. **Insufficient Points**: If Aurora returns 402, user is blocked from further chat

### Configuration

- **thresholdTokens**: Number of tokens before triggering Aurora billing (default: 10000)
- **auroraDeductionUnit**: Points to deduct per batch (must match Aurora service configuration)

### Example Flow

```
User makes a chat request (uses 1500 tokens)
→ usage_ledger: 0 + 1500 = 1500 (below threshold, no billing)

User makes another request (uses 9000 tokens)
→ usage_ledger: 1500 + 9000 = 10500 (above threshold!)
→ System calculates: floor(10500 / 10000) = 1 batch
→ Call Aurora /api/service to deduct 10 points
→ If successful: usage_ledger: 10500 - 10000 = 500
```

## 🔐 Security Best Practices

1. **Change Default Admin Password**: Immediately after first login
2. **Use HTTPS in Production**: Set `BASE_URL` to https:// and use SSL certificate
3. **Strong Session Secret**: Use a cryptographically random string (min 32 chars)
4. **Secure Database**: Set appropriate file permissions on `mika.db`
5. **Environment Variables**: Never commit `.env` to version control
6. **Aurora Client Secret**: Keep confidential, rotate regularly
7. **newapi API Key**: Store securely, only in backend

## 🎨 User Features

### Chat Interface

- **Conversation List**: Sidebar showing all conversations
- **New Chat**: Create new conversations
- **Message Input**: Multi-line text input with auto-resize
- **Image Upload**: Attach up to 5 images per message
- **Voice Input**: Click microphone to use voice-to-text
- **Markdown Rendering**: Messages rendered with markdown, code highlighting, LaTeX
- **Auto-scroll**: Smart scrolling to bottom during streaming
- **Mobile Responsive**: Collapsible sidebar on mobile

### Limitations (By Design)

The following controls are **not** available to end users (only configurable by admin):

- Temperature
- Top-p
- System prompt
- Max tokens
- Other advanced parameters

This ensures consistent behavior and prevents abuse.

## 👨‍💼 Admin Features

### Aurora OAuth2 Tab
- Configure Aurora platform connection
- Test OAuth2 authorization

### newapi Config Tab
- Configure newapi connection
- Test API key validity
- View number of available models

### Models Tab
- Load models from newapi
- Enable/disable specific models
- Set default model

### Billing Tab
- Configure threshold tokens
- Configure Aurora deduction unit

### Rate Limit Tab
- Set rate limit window
- Set max requests per window
- Set max concurrent streams

### Logs & Users Tab
- View billing logs with success/failure status
- View user list
- Block/unblock users

## 🛠️ API Endpoints

### Authentication
- `POST /auth/admin/login` - Admin local login
- `GET /auth/login` - Initiate Aurora OAuth2
- `GET /auth/callback` - OAuth2 callback
- `POST /auth/logout` - Logout
- `GET /auth/me` - Get current user

### Chat
- `GET /api/models` - Get enabled models
- `GET /api/conversations` - List conversations
- `POST /api/conversations` - Create conversation
- `GET /api/conversations/:id` - Get conversation with messages
- `DELETE /api/conversations/:id` - Delete conversation
- `POST /api/chat/stream` - Stream chat completion (SSE)

### Admin (requires admin auth)
- `GET /admin/api/config` - Get all configuration
- `POST /admin/api/config/aurora` - Set Aurora config
- `POST /admin/api/config/newapi` - Set newapi config
- `POST /admin/api/config/models` - Set models config
- `POST /admin/api/config/billing` - Set billing config
- `POST /admin/api/config/rate-limit` - Set rate limit config
- `GET /admin/api/models/available` - Get available models from newapi
- `GET /admin/api/billing/logs` - Get billing logs
- `GET /admin/api/users` - Get user list
- `POST /admin/api/users/:id/block` - Block/unblock user

## 🐛 Troubleshooting

### Cannot Login as Admin
- Ensure database was initialized: `npm run init-db`
- Default credentials: `admin@example.com` / `admin/123456`
- Check server logs for errors

### Aurora OAuth2 Fails
- Verify Aurora configuration in admin panel
- Ensure redirect URI matches exactly (including protocol and port)
- Check Aurora platform logs
- Verify client ID and secret are correct

### newapi Connection Failed
- Verify newapi is running and accessible
- Check base URL format (should end with `/v1`)
- Verify API key is valid
- Check network connectivity

### User Gets "Insufficient Points" Error
- Check Aurora platform - user may actually have insufficient points
- Check billing logs in admin panel
- Verify Aurora service is configured correctly
- User may be blocked - check Users tab

### Chat Streaming Doesn't Work
- Check browser console for errors
- Verify newapi configuration
- Check rate limit settings
- Ensure user is not blocked

## 📊 Monitoring

### Health Check
```bash
curl http://localhost:3000/health
```

Response:
```json
{
  "status": "healthy",
  "service": "Mika AI Dialogue Platform",
  "version": "200.0.0",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### Logs
Server logs are printed to stdout. In production, redirect to a file:

```bash
npm start > mika.log 2>&1
```

## 🚢 Production Deployment

### Using PM2

```bash
npm install -g pm2
pm2 start src/index.js --name mika-ai
pm2 save
pm2 startup
```

### Using Docker (create your own Dockerfile)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY . .
RUN npm run init-db
EXPOSE 3000
CMD ["npm", "start"]
```

### Nginx Reverse Proxy

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 📝 License

MIT

## 🤝 Support

For issues and questions:
1. Check this README
2. Review server logs
3. Check Aurora platform logs
4. Verify newapi status

## 🔄 Updates

To update the system:
1. Backup your database: `cp data/mika.db data/mika.db.backup`
2. Pull new code
3. Install dependencies: `npm install`
4. Restart server

## 📚 Additional Notes

### Token Estimation
The system attempts to get precise token counts from:
1. newapi completion response `usage.total_tokens`
2. newapi `/tokenize` endpoint (if available)
3. Fallback: Rough estimation (~4 chars per token)

### Admin User
- The admin user (`admin@example.com`) is local only
- Admin users do NOT trigger billing
- Admin can use chat without Aurora OAuth2

### Data Persistence
- All conversations and messages are stored in SQLite
- Frontend does NOT use localStorage or IndexedDB for chat data
- Conversation history is always loaded from server

### Rate Limiting
- Uses token bucket algorithm for smooth rate limiting
- Per-user and per-IP limits
- Configurable via admin panel
- Limits apply to `/api/*` and `/auth/*` endpoints

---

**Mika AI Dialogue Platform V200** - A complete, production-ready AI chat platform with Aurora integration and dual-ledger billing.
