import fetch from 'node-fetch';
import configService from './configService.js';

function getAuroraConfig() {
  const aurora = configService.getConfig('aurora') || {};
  return aurora;
}

async function exchangeCodeForToken({ code, redirect_uri }) {
  const aurora = getAuroraConfig();
  if (!aurora.token_endpoint) {
    throw new Error('Aurora token endpoint not configured');
  }
  const params = new URLSearchParams();
  params.set('grant_type', 'authorization_code');
  params.set('code', code);
  params.set('redirect_uri', redirect_uri);
  params.set('client_id', aurora.client_id);
  params.set('client_secret', aurora.client_secret);

  const res = await fetch(aurora.token_endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error(`Aurora token parse error: ${text}`);
  }
  if (!res.ok) {
    throw new Error(`Aurora token error: ${res.status} ${text}`);
  }
  return data;
}

async function fetchUserInfo(accessToken) {
  const aurora = getAuroraConfig();
  if (!aurora.userinfo_endpoint) {
    throw new Error('Aurora userinfo endpoint not configured');
  }
  const res = await fetch(aurora.userinfo_endpoint, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Aurora userinfo: ${res.status}`);
  }
  return res.json();
}

async function callService(accessToken, clientId, serviceKey, payload) {
  const aurora = getAuroraConfig();
  if (!aurora.base_url) {
    throw new Error('Aurora base URL not configured');
  }
  const endpoint = new URL('/api/service', aurora.base_url).toString();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'X-Client-ID': clientId,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ service_key: serviceKey, payload }),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    data = { raw: text };
  }
  return { status: res.status, data };
}

export default {
  getAuroraConfig,
  exchangeCodeForToken,
  fetchUserInfo,
  callService,
};
