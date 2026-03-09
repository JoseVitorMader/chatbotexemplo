import axios from 'axios';

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000',
  timeout: 10000,
});

// ─── Flow ─────────────────────────────────────────────────
export const getFlow = () => API.get('/api/flow');
export const saveFlowFull = (flow) => API.put('/api/flow', flow);
export const saveNode = (nodeId, data) => API.post('/api/flow/node', { nodeId, ...data });
export const deleteNode = (nodeId) => API.delete(`/api/flow/node/${nodeId}`);

// ─── Settings ─────────────────────────────────────────────
export const getSettings = () => API.get('/api/settings');
export const saveSettings = (data) => API.put('/api/settings', data);

// ─── History ──────────────────────────────────────────────
export const getHistory = (limit = 50) => API.get(`/api/history?limit=${limit}`);
export const getConversation = (jid) =>
  API.get(`/api/history/${encodeURIComponent(jid)}`);

// ─── Status ───────────────────────────────────────────────
export const getStatus = () => API.get('/api/status');

export default API;
