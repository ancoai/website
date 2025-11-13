import { nanoid } from 'nanoid';
import db from '../db/client.js';

function createConversation(userId, title = '') {
  const id = nanoid();
  const now = new Date().toISOString();
  db.prepare('INSERT INTO conversations (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, userId, title, now, now);
  return getConversation(id, userId);
}

function getConversation(id, userId) {
  return db.prepare('SELECT * FROM conversations WHERE id = ? AND user_id = ?').get(id, userId);
}

function listConversations(userId) {
  return db.prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId);
}

function updateConversationTitle(id, userId, title) {
  db.prepare('UPDATE conversations SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .run(title, new Date().toISOString(), id, userId);
}

function deleteConversation(id, userId) {
  db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(id);
  db.prepare('DELETE FROM conversations WHERE id = ? AND user_id = ?').run(id, userId);
}

function deleteAllConversations(userId) {
  const ids = db.prepare('SELECT id FROM conversations WHERE user_id = ?').all(userId);
  const stmtMessages = db.prepare('DELETE FROM messages WHERE conversation_id = ?');
  db.transaction(() => {
    ids.forEach(({ id }) => {
      stmtMessages.run(id);
    });
    db.prepare('DELETE FROM conversations WHERE user_id = ?').run(userId);
  })();
}

function exportConversations(userId) {
  const conversations = db.prepare('SELECT * FROM conversations WHERE user_id = ? ORDER BY created_at ASC').all(userId);
  const stmtMessages = db.prepare(`SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC`);
  return conversations.map((conversation) => ({
    ...conversation,
    messages: stmtMessages.all(conversation.id),
  }));
}

function addMessage(conversationId, role, content) {
  const id = nanoid();
  const now = new Date().toISOString();
  db.prepare('INSERT INTO messages (id, conversation_id, role, content_json, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, conversationId, role, JSON.stringify(content), now);
  db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?')
    .run(now, conversationId);
  return id;
}

function listMessages(conversationId, userId) {
  return db.prepare(`SELECT m.* FROM messages m
                     JOIN conversations c ON c.id = m.conversation_id
                     WHERE m.conversation_id = ? AND c.user_id = ?
                     ORDER BY m.created_at ASC`).all(conversationId, userId);
}

export default {
  createConversation,
  getConversation,
  listConversations,
  updateConversationTitle,
  deleteConversation,
  deleteAllConversations,
  exportConversations,
  addMessage,
  listMessages,
};
