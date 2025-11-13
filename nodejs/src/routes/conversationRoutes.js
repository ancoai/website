import express from 'express';
import { requireAuth } from '../middleware/authGuard.js';
import conversationService from '../services/conversationService.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', (req, res) => {
  const conversations = conversationService.listConversations(req.session.user.id);
  res.json({ data: conversations });
});

router.post('/', (req, res) => {
  const conversation = conversationService.createConversation(req.session.user.id, req.body.title || '');
  res.json({ status: 'success', conversation });
});

router.get('/:id', (req, res) => {
  const convo = conversationService.getConversation(req.params.id, req.session.user.id);
  if (!convo) {
    return res.status(404).json({ error: 'not_found' });
  }
  const messages = conversationService.listMessages(req.params.id, req.session.user.id);
  res.json({ conversation: convo, messages });
});

router.delete('/:id', (req, res) => {
  const convo = conversationService.getConversation(req.params.id, req.session.user.id);
  if (!convo) {
    return res.status(404).json({ error: 'not_found' });
  }
  conversationService.deleteConversation(req.params.id, req.session.user.id);
  res.json({ status: 'success' });
});

export default router;
