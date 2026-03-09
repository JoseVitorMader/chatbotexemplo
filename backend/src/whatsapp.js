import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  Browsers,
  fetchLatestBaileysVersion,
  isJidGroup,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, rmSync } from 'fs';
import { handleMessage } from './flowHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const AUTH_PATH = join(__dirname, '../../auth_info');

let sock = null;
let ioInstance = null;
let currentStatus = { status: 'disconnected', qr: null, number: null };

export function setSocketIO(io) {
  ioInstance = io;
}

export function getStatus() {
  return currentStatus;
}

export async function disconnectWhatsApp(logout = false) {
  try {
    if (sock) {
      if (logout) {
        try { await sock.logout(); } catch (_) { /* ignorar */ }
        if (existsSync(AUTH_PATH)) rmSync(AUTH_PATH, { recursive: true, force: true });
      } else {
        sock.end(undefined);
      }
      sock = null;
    }
  } catch (err) {
    console.error('Erro ao desconectar:', err.message);
  }
  currentStatus = { status: 'disconnected', qr: null, number: null };
  ioInstance?.emit('connection-status', currentStatus);
}

export async function initWhatsApp(io) {
  if (io) ioInstance = io;

  try {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_PATH);
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
      version,
      auth: state,
      printQRInTerminal: true,
      logger: pino({ level: 'silent' }),
      browser: Browsers.ubuntu('Chrome'),
      syncFullHistory: false,
      markOnlineOnConnect: false,
      generateHighQualityLinkPreview: false,
    });

    // ─── Eventos de Conexão ───────────────────────────────
    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        const qrDataURL = await QRCode.toDataURL(qr, { width: 300, margin: 2 });
        currentStatus = { status: 'qr', qr: qrDataURL, number: null };
        ioInstance?.emit('connection-status', currentStatus);
        console.log('📱 QR Code gerado — escaneie com seu WhatsApp');
      }

      if (connection === 'close') {
        const code = lastDisconnect?.error?.output?.statusCode;
        const loggedOut = code === DisconnectReason.loggedOut;
        console.log(`⚠️  Conexão fechada. Código: ${code}. Reconectar: ${!loggedOut}`);

        if (loggedOut) {
          currentStatus = { status: 'logged_out', qr: null, number: null };
          ioInstance?.emit('connection-status', currentStatus);
          if (existsSync(AUTH_PATH)) rmSync(AUTH_PATH, { recursive: true, force: true });
        } else {
          currentStatus = { status: 'reconnecting', qr: null, number: null };
          ioInstance?.emit('connection-status', currentStatus);
          console.log('🔄 Reconectando em 5 segundos...');
          setTimeout(() => initWhatsApp(), 5000);
        }
      }

      if (connection === 'open') {
        const rawId = sock?.user?.id || '';
        const number = rawId.split(':')[0].replace('@s.whatsapp.net', '');
        currentStatus = { status: 'connected', qr: null, number };
        ioInstance?.emit('connection-status', currentStatus);
        console.log(`✅ WhatsApp conectado! Número: ${number}`);
      }
    });

    sock.ev.on('creds.update', saveCreds);

    // ─── Mensagens Recebidas ──────────────────────────────
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;

      for (const message of messages) {
        if (message.key.fromMe) continue;
        if (isJidGroup(message.key.remoteJid)) continue;

        const jid = message.key.remoteJid;
        const text = extractText(message);
        if (!text) continue;

        console.log(`📨 ${jid}: ${text}`);

        ioInstance?.emit('new-message', {
          jid,
          text,
          timestamp: message.messageTimestamp,
          from: 'user',
        });

        try {
          await handleMessage(jid, text, sendText);
        } catch (err) {
          console.error('Erro ao processar mensagem:', err.message);
        }
      }
    });
  } catch (err) {
    console.error('Erro ao inicializar WhatsApp:', err.message);
    currentStatus = { status: 'error', qr: null, number: null };
    ioInstance?.emit('connection-status', currentStatus);
    setTimeout(() => initWhatsApp(), 15000);
  }
}

async function sendText(jid, text) {
  if (!sock) throw new Error('WhatsApp não conectado');
  await sock.sendMessage(jid, { text });

  ioInstance?.emit('new-message', {
    jid,
    text,
    timestamp: Math.floor(Date.now() / 1000),
    from: 'bot',
  });
}

function extractText(message) {
  const m = message.message;
  if (!m) return null;
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.buttonsResponseMessage?.selectedDisplayText ||
    m.listResponseMessage?.title ||
    null
  );
}
