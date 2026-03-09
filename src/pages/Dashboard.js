import React, { useEffect, useState, useCallback } from 'react';
import socket from '../socket';
import { getStatus } from '../api';
import './Dashboard.css';

const STATUS_LABEL = {
  connected:    { text: 'Conectado',     cls: 'badge--green'  },
  qr:           { text: 'Aguardando QR', cls: 'badge--yellow' },
  reconnecting: { text: 'Reconectando…', cls: 'badge--yellow' },
  logged_out:   { text: 'Deslogado',     cls: 'badge--red'    },
  error:        { text: 'Erro',          cls: 'badge--red'    },
  disconnected: { text: 'Desconectado',  cls: 'badge--red'    },
};

export default function Dashboard() {
  const [status, setStatus]   = useState({ status: 'disconnected', qr: null, number: null });
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  const addMessage = useCallback((msg) => {
    setMessages((prev) => [msg, ...prev].slice(0, 50));
  }, []);

  useEffect(() => {
    getStatus()
      .then((r) => setStatus(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));

    socket.on('connection-status', (s) => setStatus(s));
    socket.on('new-message', addMessage);

    return () => {
      socket.off('connection-status');
      socket.off('new-message');
    };
  }, [addMessage]);

  const handleRestart = () => socket.emit('restart-whatsapp');
  const handleLogout  = () => { if (window.confirm('Deseja deslogar o WhatsApp?')) socket.emit('logout-whatsapp'); };

  const info = STATUS_LABEL[status.status] || STATUS_LABEL.disconnected;
  const isConnected = status.status === 'connected';

  return (
    <div className="page">
      <header className="page__header">
        <h1>📊 Dashboard</h1>
        <div className="header__actions">
          <button className="btn btn--outline" onClick={handleRestart}>🔄 Reiniciar</button>
          {isConnected && (
            <button className="btn btn--danger-outline" onClick={handleLogout}>🚪 Deslogar</button>
          )}
        </div>
      </header>

      {/* Status Card */}
      <div className="dash__top">
        <div className="card status-card">
          <div className="status-card__info">
            <p className="status-card__label">Status WhatsApp</p>
            <span className={`badge ${info.cls}`}>{info.text}</span>
            {status.number && (
              <p className="status-card__number">📱 +{status.number}</p>
            )}
          </div>
          <div className="status-card__icon">{isConnected ? '✅' : '📵'}</div>
        </div>

        <div className="card stat-card">
          <span className="stat-card__icon">💬</span>
          <div>
            <p className="stat-card__val">{messages.filter(m => m.from === 'user').length}</p>
            <p className="stat-card__lbl">Msgs recebidas</p>
          </div>
        </div>

        <div className="card stat-card">
          <span className="stat-card__icon">🤖</span>
          <div>
            <p className="stat-card__val">{messages.filter(m => m.from === 'bot').length}</p>
            <p className="stat-card__lbl">Msgs enviadas</p>
          </div>
        </div>

        <div className="card stat-card">
          <span className="stat-card__icon">👥</span>
          <div>
            <p className="stat-card__val">
              {new Set(messages.map(m => m.jid)).size}
            </p>
            <p className="stat-card__lbl">Conversas ativas</p>
          </div>
        </div>
      </div>

      {/* QR Code */}
      {status.status === 'qr' && status.qr && (
        <div className="card qr-card">
          <div className="qr-card__text">
            <h2>📱 Conectar WhatsApp</h2>
            <ol>
              <li>Abra o WhatsApp no celular</li>
              <li>Toque em <strong>Dispositivos vinculados</strong></li>
              <li>Toque em <strong>Vincular um dispositivo</strong></li>
              <li>Aponte a câmera para o QR Code</li>
            </ol>
          </div>
          <img src={status.qr} alt="QR Code WhatsApp" className="qr-card__img" />
        </div>
      )}

      {status.status === 'reconnecting' && (
        <div className="card info-banner info-banner--yellow">
          🔄 Reconectando ao WhatsApp… aguarde.
        </div>
      )}

      {/* Feed de mensagens */}
      <div className="card">
        <h2 className="card__title">📨 Atividade em tempo real</h2>
        {loading && <p className="text-muted">Carregando…</p>}
        {!loading && messages.length === 0 && (
          <p className="text-muted">Nenhuma mensagem ainda. As mensagens aparecerão aqui em tempo real.</p>
        )}
        <div className="feed">
          {messages.map((m, i) => (
            <div key={i} className={`feed__item feed__item--${m.from}`}>
              <span className="feed__tag">{m.from === 'bot' ? '🤖 Bot' : '👤 Usuário'}</span>
              <span className="feed__jid">{formatJid(m.jid)}</span>
              <span className="feed__text">{m.text}</span>
              <span className="feed__time">{formatTime(m.timestamp)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function formatJid(jid) {
  if (!jid) return '';
  return '+' + jid.replace('@s.whatsapp.net', '');
}

function formatTime(ts) {
  if (!ts) return '';
  const d = typeof ts === 'number' ? new Date(ts * 1000) : new Date(ts);
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
