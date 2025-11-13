import express from 'express';
import { requireAdmin } from '../middleware/authGuard.js';
import configService from '../services/configService.js';
import userService from '../services/userService.js';
import newapiClient from '../services/newapiClient.js';
import db from '../db/client.js';

const router = express.Router();

router.use(requireAdmin);

router.get('/session', (req, res) => {
  const aurora = configService.getConfig('aurora') || {};
  res.json({ user: req.session.user, aurora_ready: !!aurora.aurora_ready });
});

router.get('/config', (req, res) => {
  res.json({ config: configService.allConfig() });
});

router.post('/config/aurora', (req, res) => {
  const { base_url, client_id, client_secret, authorization_endpoint, token_endpoint, userinfo_endpoint, redirect_uri } = req.body;
  const aurora = {
    base_url: base_url?.trim() || '',
    client_id: client_id?.trim() || '',
    client_secret: client_secret?.trim() || '',
    authorization_endpoint: authorization_endpoint?.trim() || '',
    token_endpoint: token_endpoint?.trim() || '',
    userinfo_endpoint: userinfo_endpoint?.trim() || '',
    redirect_uri: redirect_uri?.trim() || '',
    aurora_ready: false,
  };
  configService.setConfig('aurora', aurora);
  res.json({ status: 'success', aurora });
});

router.post('/config/newapi', (req, res) => {
  const { base_url, api_key, default_model } = req.body;
  const cfg = configService.getConfig('newapi') || {};
  const next = {
    ...cfg,
    base_url: base_url?.trim() || '',
    api_key: api_key?.trim() || '',
    default_model: default_model || cfg.default_model || '',
  };
  configService.setConfig('newapi', next);
  res.json({ status: 'success', newapi: next });
});

router.post('/config/models', (req, res) => {
  const { enabled_models, model_aliases, default_model } = req.body;
  const cfg = configService.getConfig('newapi') || {};
  const next = {
    ...cfg,
    enabled_models: Array.isArray(enabled_models) ? enabled_models : [],
    model_aliases: model_aliases || {},
    default_model: default_model || cfg.default_model || '',
  };
  configService.setConfig('newapi', next);
  res.json({ status: 'success', newapi: next });
});

router.get('/models/available', async (req, res) => {
  try {
    const payload = await newapiClient.listModels();
    const cfg = configService.getConfig('newapi') || {};
    const mapped = (payload.data || []).map((item) => ({
      id: item.id,
      created: item.created,
      description: item.description,
      owned_by: item.owned_by,
    }));
    res.json({
      data: mapped,
      config: {
        enabled_models: cfg.enabled_models || [],
        model_aliases: cfg.model_aliases || {},
        default_model: cfg.default_model || '',
      },
    });
  } catch (err) {
    res.status(400).json({
      error: 'newapi_unavailable',
      message: err.message || 'Unable to reach newapi',
    });
  }
});

router.post('/config/billing', (req, res) => {
  const { billing_threshold_tokens, aurora_service_key, aurora_deduction_unit } = req.body;
  const next = {
    billing_threshold_tokens: Number(billing_threshold_tokens) || 10,
    aurora_service_key: aurora_service_key || 'ai_generate',
    aurora_deduction_unit: Number(aurora_deduction_unit) || Number(billing_threshold_tokens) || 10,
  };
  configService.setConfig('billing', next);
  res.json({ status: 'success', billing: next });
});

router.post('/config/rate-limit', (req, res) => {
  const { per_minute, concurrent_streams, ip_per_minute } = req.body;
  const next = {
    per_minute: Number(per_minute) || 30,
    concurrent_streams: Number(concurrent_streams) || 3,
    ip_per_minute: Number(ip_per_minute) || 120,
  };
  configService.setConfig('rate_limit', next);
  res.json({ status: 'success', rate_limit: next });
});

router.get('/billing/logs', (req, res) => {
  const rows = db.prepare(`SELECT b.*, u.email FROM billing_logs b
    LEFT JOIN users u ON u.id = b.user_id
    ORDER BY b.created_at DESC LIMIT 200`).all();
  res.json({ data: rows });
});

router.get('/usage/:userId', (req, res) => {
  const ledger = userService.getUsageLedger(Number(req.params.userId));
  res.json({ ledger });
});

router.get('/users', (req, res) => {
  const users = userService.listUsers();
  res.json({ data: users });
});

router.post('/users/:id/block', (req, res) => {
  const userId = Number(req.params.id);
  const { blocked } = req.body;
  userService.setBlocked(userId, !!blocked);
  res.json({ status: 'success' });
});

export default router;
