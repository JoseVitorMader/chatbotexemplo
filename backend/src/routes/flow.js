import { Router } from 'express';
import { getFlow, saveFlow, saveNode, deleteNode } from '../firebase.js';

const router = Router();

// GET  /api/flow
router.get('/', async (_req, res) => {
  try {
    res.json(await getFlow());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT  /api/flow  (salvar fluxo inteiro)
router.put('/', async (req, res) => {
  try {
    res.json(await saveFlow(req.body));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/flow/node  (criar ou atualizar nó)
router.post('/node', async (req, res) => {
  try {
    const { nodeId, ...nodeData } = req.body;
    if (!nodeId) return res.status(400).json({ error: 'nodeId obrigatório' });
    res.json(await saveNode(nodeId, nodeData));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/flow/node/:nodeId
router.delete('/node/:nodeId', async (req, res) => {
  try {
    res.json(await deleteNode(req.params.nodeId));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
