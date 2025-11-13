import express from 'express';
import { createParser } from 'eventsource-parser';
import { requireAuth } from '../middleware/authGuard.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import conversationService from '../services/conversationService.js';
import newapiClient from '../services/newapiClient.js';
import billingService from '../services/billingService.js';
import userService from '../services/userService.js';
import configService from '../services/configService.js';

const router = express.Router();
const rateLimiter = createRateLimiter(() => configService.getConfig('rate_limit') || {});

router.post('/stream', requireAuth, rateLimiter, async (req, res, next) => {
  try {
    const user = req.session.user;
    if (user.is_blocked) {
      return res.status(403).json({ error: 'user_blocked' });
    }

    let { conversation_id: conversationId, model, message } = req.body;
    if (!message || !message.text) {
      return res.status(400).json({ error: 'missing_message' });
    }

    const cfg = newapiClient.getNewapiConfig();
    model = model || cfg.default_model;
    if (!model) {
      return res.status(400).json({ error: 'model_required' });
    }

    let conversation;
    if (conversationId) {
      conversation = conversationService.getConversation(conversationId, user.id);
    }
    if (!conversation) {
      const created = conversationService.createConversation(user.id, '');
      conversationId = created.id;
      conversation = created;
    }

    const userContent = {
      text: message.text,
      images: Array.isArray(message.images) ? message.images.slice(0, 4) : [],
    };

    conversationService.addMessage(conversationId, 'user', userContent);

    const history = conversationService.listMessages(conversationId, user.id);
    const newapiMessages = history.map((msg) => {
      const content = JSON.parse(msg.content_json);
      const items = [];
      if (content.text) {
        items.push({ type: 'text', text: content.text });
      }
      if (Array.isArray(content.images)) {
        for (const img of content.images) {
          items.push({ type: 'image_url', image_url: { url: img } });
        }
      }
      return { role: msg.role, content: items };
    });

    const upstream = await newapiClient.createChatCompletion({ model, messages: newapiMessages, stream: true });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    let assistantText = '';
    let usageTotals = null;

    let finalized = false;

    async function finalize() {
      if (finalized) return;
      finalized = true;
      if (!assistantText) {
        assistantText = '[empty response]';
      }
      conversationService.addMessage(conversationId, 'assistant', { text: assistantText, images: [] });
      if (!conversation.title) {
        const first = assistantText || userContent.text;
        const title = (first || '新对话').slice(0, 40);
        conversationService.updateConversationTitle(conversationId, user.id, title);
      }

      if (!user.is_admin) {
        let tokensUsed = usageTotals?.total_tokens || 0;
        if (!tokensUsed && usageTotals?.completion_tokens && usageTotals?.prompt_tokens) {
          tokensUsed = usageTotals.completion_tokens + usageTotals.prompt_tokens;
        }
        if (!tokensUsed) {
          try {
            const tokenResp = await newapiClient.tokenize(model, newapiMessages);
            tokensUsed = tokenResp.total_tokens || 0;
          } catch (err) {
            tokensUsed = userContent.text.length + assistantText.length;
          }
        }
        billingService.addUsageTokens(user.id, tokensUsed);
        const ledger = userService.getUsageLedger(user.id);
        const billingCfg = configService.getConfig('billing') || {};
        const threshold = billingCfg.billing_threshold_tokens || 10;
        if (req.session.aurora && req.session.aurora.access_token && ledger.token_balance >= threshold) {
          try {
            await billingService.attemptAuroraCharges({
              user,
              tokenBalance: ledger.token_balance,
              accessToken: req.session.aurora.access_token,
              clientId: (configService.getConfig('aurora') || {}).client_id || '',
            });
          } catch (err) {
            console.error('Aurora billing error', err.message);
          }
        }
      }
    }

    const parser = createParser((event) => {
      if (event.type !== 'event') return;
      if (event.data === '[DONE]') {
        res.write('data: [DONE]\n\n');
        res.end();
        finalize().catch((err) => console.error('Finalize error', err));
        return;
      }
      try {
        const json = JSON.parse(event.data);
        if (json.usage) {
          usageTotals = json.usage;
        }
        const delta = json.choices?.[0]?.delta;
        if (delta?.content) {
          const segments = Array.isArray(delta.content) ? delta.content : [{ type: 'text', text: delta.content }];
          for (const seg of segments) {
            if (seg.type === 'text') {
              assistantText += seg.text;
            }
          }
        }
      } catch (err) {
        console.warn('Stream parse error', err);
      }
      res.write(`data: ${event.data}\n\n`);
    });

    upstream.body.on('data', (chunk) => {
      parser.feed(chunk.toString());
    });
    upstream.body.on('end', () => {
      res.end();
      finalize().catch((err) => console.error('Finalize error', err));
    });
    upstream.body.on('error', (err) => {
      res.write(`event: error\n`);
      res.write(`data: ${JSON.stringify({ message: err.message })}\n\n`);
      res.end();
    });
  } catch (err) {
    next(err);
  }
});

export default router;
