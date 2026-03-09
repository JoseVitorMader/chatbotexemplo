import express from 'express';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';

import flowRouter from './routes/flow.js';
import settingsRouter from './routes/settings.js';
import historyRouter from './routes/history.js';
import { initWhatsApp, setSocketIO, getStatus, disconnectWhatsApp } from './whatsapp.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// ─── Middleware ───────────────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '10mb' }));

// ─── Rotas API ───────────────────────────────────────────
app.use('/api/flow', flowRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/history', historyRouter);

app.get('/api/status', (_req, res) => res.json(getStatus()));

// ─── Socket.io ───────────────────────────────────────────
io.on('connection', (socket) => {
  console.log('🔌 Painel conectado:', socket.id);
  socket.emit('connection-status', getStatus());

  socket.on('restart-whatsapp', async () => {
    console.log('🔄 Reiniciando WhatsApp...');
    await disconnectWhatsApp();
    setTimeout(() => initWhatsApp(io), 2000);
  });

  socket.on('logout-whatsapp', async () => {
    console.log('🚪 Desconectando WhatsApp (logout)...');
    await disconnectWhatsApp(true);
    io.emit('connection-status', { status: 'disconnected', qr: null, number: null });
  });

  socket.on('disconnect', () => {
    console.log('🔌 Painel desconectado:', socket.id);
  });
});

setSocketIO(io);

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`\n🤖 ─── Chatbot RH ──────────────────────────────`);
  console.log(`🚀  Servidor rodando em: http://localhost:${PORT}`);
  console.log(`📡  Frontend esperado: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`);
  console.log(`────────────────────────────────────────────────\n`);
  initWhatsApp(io);
});
