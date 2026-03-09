import { Router } from 'express';
import { getHistory, getConversation } from '../firebase.js';

const router = Router();

// GET /api/history?limit=50
router.get('/', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    res.json(await getHistory(limit));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/history/:jid
router.get('/:jid', async (req, res) => {
  try {
    const conv = await getConversation(decodeURIComponent(req.params.jid));
    if (!conv) return res.status(404).json({ error: 'Conversa não encontrada' });
    res.json(conv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
