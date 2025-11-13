import express from 'express';
import { requireAuth } from '../middleware/authGuard.js';
import newapiClient from '../services/newapiClient.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const cfg = newapiClient.getNewapiConfig();
    if (!cfg.base_url || !cfg.api_key) {
      return res.json({ data: [] });
    }
    const remote = await newapiClient.listModels();
    const models = (remote.data || []).filter((m) => {
      if (!cfg.enabled_models || cfg.enabled_models.length === 0) return true;
      return cfg.enabled_models.includes(m.id);
    }).map((m) => ({
      id: m.id,
      name: cfg.model_aliases?.[m.id] || m.id,
      description: m.description,
    }));
    res.json({ data: models, default_model: cfg.default_model });
  } catch (err) {
    next(err);
  }
});

export default router;
