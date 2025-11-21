/**
 * Mika AI Dialogue Platform V200
 * Main Server Entry Point
 */
import express from 'express';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import config from './config/env.js';
import corsMiddleware from './middleware/cors.js';
import { rateLimiter } from './middleware/rateLimit.js';

// Import routes
import authRoutes from './routes/authRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import modelRoutes from './routes/modelRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import tokenUsageRoutes from './routes/tokenUsageRoutes.js';
import htmlPreviewRoutes from './routes/htmlPreviewRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();

// Basic middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// CORS
app.use(corsMiddleware);

// Session configuration
app.use(session({
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: config.nodeEnv === 'production' && config.baseUrl.startsWith('https'),
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    }
}));

// Rate limiting (applied globally except for static files)
// Auth routes are excluded to avoid breaking login flows when users hit limits elsewhere.
app.use('/api', rateLimiter);
app.use('/admin/api', rateLimiter);

// API Routes
app.use('/health', healthRoutes);
app.use('/auth', authRoutes);
app.use('/api/models', modelRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/token-usage', tokenUsageRoutes);
app.use('/api/html-preview', htmlPreviewRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/admin/api', adminRoutes);

// Serve static files - order matters!
// Static file serving for different sections
app.use('/admin', express.static(join(__dirname, '../public/admin')));
app.use('/user', express.static(join(__dirname, '../public/user')));
app.use(express.static(join(__dirname, '../public')));

// Specific HTML routes (after static middleware so JS/CSS files are served first)
app.get('/admin/login', (req, res) => {
    res.sendFile(join(__dirname, '../public/admin-login.html'));
});

app.get('/token-usage', (req, res) => {
    res.sendFile(join(__dirname, '../public/token-usage.html'));
});

app.get('/html-preview/:token', (req, res) => {
    res.sendFile(join(__dirname, '../public/html-preview.html'));
});

app.get('/chat', (req, res) => {
    res.sendFile(join(__dirname, '../public/user/index.html'));
});

app.get('/admin/*', (req, res) => {
    res.sendFile(join(__dirname, '../public/admin/index.html'));
});

app.get('/', (req, res) => {
    res.sendFile(join(__dirname, '../public/index.html'));
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({
        error: 'Internal Server Error',
        message: config.nodeEnv === 'development' ? err.message : 'Something went wrong'
    });
});

// Start server
const server = app.listen(config.port, config.host, () => {
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║     Mika AI Dialogue Platform V200                         ║');
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log(`║  🚀 Server running on ${config.host}:${config.port.toString().padEnd(29)} ║`);
    console.log(`║  🌐 Base URL: ${config.baseUrl.padEnd(44)} ║`);
    console.log(`║  📝 Environment: ${config.nodeEnv.padEnd(41)} ║`);
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log('║  👤 Default Admin Login:                                   ║');
    console.log('║     Email: admin@example.com                               ║');
    console.log('║     Password: admin/123456                                 ║');
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log('║  📚 API Endpoints:                                         ║');
    console.log('║     GET  /health                                           ║');
    console.log('║     POST /auth/admin/login                                 ║');
    console.log('║     GET  /auth/login (Aurora OAuth2)                       ║');
    console.log('║     GET  /api/models                                       ║');
    console.log('║     POST /api/chat/stream                                  ║');
    console.log('║     GET  /admin/api/config                                 ║');
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log('║  🎨 Web Interfaces:                                        ║');
    console.log('║     User Chat:  /                                          ║');
    console.log('║     Admin Panel: /admin                                    ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log('');
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

export default app;
