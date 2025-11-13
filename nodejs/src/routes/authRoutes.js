import express from 'express';
import { nanoid } from 'nanoid';
import configService from '../services/configService.js';
import auroraClient from '../services/auroraClient.js';
import userService from '../services/userService.js';
import db from '../db/client.js';

const router = express.Router();

router.get('/login', (req, res) => {
  const aurora = configService.getConfig('aurora');
  if (!aurora || !aurora.authorization_endpoint || !aurora.client_id) {
    return res.status(500).json({ error: 'aurora_not_configured' });
  }
  const state = nanoid();
  req.session.oauthState = state;
  const redirectUri = aurora.redirect_uri || `${process.env.BASE_URL || ''}/auth/callback`;
  const params = new URLSearchParams({
    client_id: aurora.client_id,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid profile email',
    state,
  });
  res.redirect(`${aurora.authorization_endpoint}?${params.toString()}`);
});

router.get('/callback', async (req, res, next) => {
  try {
    const { code, state } = req.query;
    if (!code || !state || state !== req.session.oauthState) {
      return res.status(400).send('Invalid state');
    }
    delete req.session.oauthState;
    const aurora = configService.getConfig('aurora');
    const redirectUri = aurora.redirect_uri || `${process.env.BASE_URL || ''}/auth/callback`;
    const tokenResponse = await auroraClient.exchangeCodeForToken({ code, redirect_uri: redirectUri });
    const userInfo = await auroraClient.fetchUserInfo(tokenResponse.access_token);

    let user = userService.findByAuroraId(userInfo.sub);
    if (!user) {
      const existing = userService.findByEmail(userInfo.email);
      if (existing) {
        db.prepare('UPDATE users SET aurora_user_id = ?, updated_at = ? WHERE id = ?')
          .run(userInfo.sub, new Date().toISOString(), existing.id);
        user = userService.findById(existing.id);
      } else {
        user = userService.createFromAurora({ aurora_user_id: userInfo.sub, email: userInfo.email, is_admin: userInfo.email === 'admin@example.com' });
      }
    }

    if (user.is_blocked) {
      return res.redirect('/public/user/blocked.html');
    }

    req.session.user = {
      id: user.id,
      email: user.email,
      is_admin: !!user.is_admin,
      is_blocked: !!user.is_blocked,
      aurora_user_id: user.aurora_user_id,
    };
    req.session.aurora = {
      access_token: tokenResponse.access_token,
      refresh_token: tokenResponse.refresh_token,
      obtained_at: Date.now(),
      expires_in: tokenResponse.expires_in,
      token_type: tokenResponse.token_type,
      scope: tokenResponse.scope,
    };

    const auroraConfig = configService.getConfig('aurora') || {};
    auroraConfig.aurora_ready = true;
    configService.setConfig('aurora', auroraConfig);

    res.redirect(user.is_admin ? '/public/admin/index.html' : '/public/user/index.html');
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ status: 'success' });
  });
});

router.get('/password-status', (req, res) => {
  const config = configService.getConfig('admin_password');
  res.json({ enabled: config ? !!config.enabled : false });
});

router.post('/admin-password', express.json(), (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'missing_credentials' });
  }
  const result = userService.validateAdminPasswordLogin(email, password);
  if (!result) {
    return res.status(500).json({ error: 'config_missing' });
  }
  if (result.error === 'disabled') {
    return res.status(403).json({ error: 'password_login_disabled' });
  }
  if (result.error === 'invalid') {
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  const user = result.user;
  req.session.user = {
    id: user.id,
    email: user.email,
    is_admin: !!user.is_admin,
    is_blocked: !!user.is_blocked,
    aurora_user_id: user.aurora_user_id,
  };
  userService.disableAdminPasswordLogin();
  res.json({ status: 'success', user: req.session.user });
});

export default router;
