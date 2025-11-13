import db from '../db/client.js';
import configService from './configService.js';
import auroraClient from './auroraClient.js';
import userService from './userService.js';

function recordBillingLog({ user_id, tokens_batch, threshold, request, response_code, response_body, success }) {
  db.prepare(`INSERT INTO billing_logs (user_id, tokens_batch, threshold, aurora_request_json, aurora_response_code, aurora_response_body, success, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?);`)
    .run(user_id, tokens_batch, threshold, JSON.stringify(request), response_code, JSON.stringify(response_body), success ? 1 : 0, new Date().toISOString());
}

async function attemptAuroraCharges({ user, tokenBalance, accessToken, clientId }) {
  const billingConfig = configService.getConfig('billing') || {};
  const threshold = billingConfig.billing_threshold_tokens || 10;
  const serviceKey = billingConfig.aurora_service_key || 'ai_generate';
  const deductionUnit = billingConfig.aurora_deduction_unit || threshold;

  if (tokenBalance < threshold) {
    return { triggered: false, remaining: tokenBalance };
  }

  const batches = Math.floor(tokenBalance / threshold);
  let remainingTokens = tokenBalance;
  for (let i = 0; i < batches; i++) {
    const payload = {
      aurora_user_id: user.aurora_user_id,
      user_email: user.email,
      tokens: threshold,
      deduction_unit: deductionUnit,
      triggered_at: new Date().toISOString(),
    };
    const response = await auroraClient.callService(accessToken, clientId, serviceKey, payload);
    const success = response.status >= 200 && response.status < 300;
    recordBillingLog({
      user_id: user.id,
      tokens_batch: threshold,
      threshold,
      request: payload,
      response_code: response.status,
      response_body: response.data,
      success,
    });
    if (!success) {
      if (response.status === 402) {
        userService.setBlocked(user.id, true);
      }
      return { triggered: true, remaining: remainingTokens, failed: true };
    }
    remainingTokens -= threshold;
  }
  userService.updateUsageLedger(user.id, remainingTokens);
  return { triggered: true, remaining: remainingTokens };
}

function addUsageTokens(userId, tokens) {
  const ledger = userService.getUsageLedger(userId);
  const newBalance = (ledger?.token_balance || 0) + tokens;
  userService.updateUsageLedger(userId, newBalance);
  return newBalance;
}

export default {
  attemptAuroraCharges,
  addUsageTokens,
};
