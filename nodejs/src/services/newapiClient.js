import fetch from 'node-fetch';
import configService from './configService.js';

function getHeaders(apiKey) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
}

function getNewapiConfig() {
  return configService.getConfig('newapi') || { base_url: '', api_key: '', default_model: '', enabled_models: [], model_aliases: {} };
}

async function listModels() {
  const cfg = getNewapiConfig();
  if (!cfg.base_url || !cfg.api_key) {
    throw new Error('newapi not configured');
  }
  const res = await fetch(new URL('/models', cfg.base_url).toString(), {
    headers: getHeaders(cfg.api_key),
  });
  if (!res.ok) {
    throw new Error(`newapi models failed: ${res.status}`);
  }
  return res.json();
}

async function createChatCompletion({ model, messages, stream = true }) {
  const cfg = getNewapiConfig();
  if (!cfg.base_url || !cfg.api_key) {
    throw new Error('newapi not configured');
  }
  const endpoint = new URL('/chat/completions', cfg.base_url).toString();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: getHeaders(cfg.api_key),
    body: JSON.stringify({ model, messages, stream }),
  });
  if (!res.ok) {
    throw new Error(`newapi chat failed: ${res.status}`);
  }
  return res;
}

async function tokenize(model, messages) {
  const cfg = getNewapiConfig();
  if (!cfg.base_url || !cfg.api_key) {
    throw new Error('newapi not configured');
  }
  const endpoint = new URL('/tokenize', cfg.base_url).toString();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: getHeaders(cfg.api_key),
    body: JSON.stringify({ model, messages }),
  });
  if (!res.ok) {
    throw new Error(`newapi tokenize failed: ${res.status}`);
  }
  return res.json();
}

export default {
  getNewapiConfig,
  listModels,
  createChatCompletion,
  tokenize,
};
