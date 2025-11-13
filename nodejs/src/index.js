import fs from 'fs';
import path from 'path';
import express from 'express';
import session from 'express-session';
import SQLiteStoreFactory from 'connect-sqlite3';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

import './db/migrate.js';
import authRoutes from './routes/authRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import modelRoutes from './routes/modelRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import userService from './services/userService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
} else {
  dotenv.config({ path: path.resolve(__dirname, '../.env.example') });
}

const app = express();
const SQLiteStore = SQLiteStoreFactory(session);

const sessionStoreDir = path.resolve(__dirname, '../data');
if (!fs.existsSync(sessionStoreDir)) {
  fs.mkdirSync(sessionStoreDir, { recursive: true });
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(session({
  store: new SQLiteStore({
    dir: sessionStoreDir,
    db: 'sessions.db',
  }),
  secret: process.env.SESSION_SECRET || 'change_this_secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
  },
}));

app.use((req, res, next) => {
  if (req.session && req.session.user) {
    const fresh = userService.findById(req.session.user.id);
    if (fresh) {
      req.session.user = {
        id: fresh.id,
        email: fresh.email,
        is_admin: !!fresh.is_admin,
        is_blocked: !!fresh.is_blocked,
        aurora_user_id: fresh.aurora_user_id,
      };
    }
  }
  next();
});

app.use('/public', express.static(path.resolve(__dirname, '../public')));
app.get('/', (req, res) => {
  res.redirect('/public/user/index.html');
});
app.get('/admin', (req, res) => {
  res.redirect('/public/admin/index.html');
});

app.use('/auth', authRoutes);
app.use('/api/models', modelRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/chat', chatRoutes);
app.use('/admin/api', adminRoutes);
app.use('/health', healthRoutes);

app.use((err, req, res, next) => {
  console.error('Unhandled error', err);
  res.status(500).json({ error: 'internal_error', message: err.message });
});

const port = process.env.PORT || 8080;
app.listen(port, () => {
  console.log(`Mika AI Dialogue Station listening on port ${port}`);
});
