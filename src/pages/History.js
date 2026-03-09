import React, { useEffect, useState, useCallback } from 'react';
import { getHistory, getConversation } from '../api';
import './History.css';

export default function History() {
  const [conversations, setConversations] = useState([]);
  const [selectedJid, setSelectedJid]     = useState(null);
  const [conv, setConv]                   = useState(null);
  const [loading, setLoading]             = useState(true);
  const [loadingConv, setLoadingConv]     = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getHistory(100);
      setConversations(data);
    } catch {
      /* silent */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  const openConversation = async (jid) => {
    setSelectedJid(jid);
    setLoadingConv(true);
    try {
      const { data } = await getConversation(jid);
      setConv(data);
    } catch {
      setConv(null);
    } finally {
      setLoadingConv(false);
    }
  };

  return (
    <div className="page">
      <header className="page__header">
        <h1>💬 Histórico de Conversas</h1>
        <button className="btn btn--outline" onClick={loadHistory}>🔄 Atualizar</button>
      </header>

      <div className="history-layout">
        {/* Lista */}
        <div className="conv-list">
          {loading && <p className="text-muted">Carregando…</p>}
          {!loading && conversations.length === 0 && (
            <p className="text-muted">Nenhuma conversa registrada ainda.</p>
          )}
          {conversations.map((c) => (
            <div
              key={c.jid}
              className={`conv-item${selectedJid === c.jid ? ' conv-item--active' : ''}`}
              onClick={() => openConversation(c.jid)}
            >
              <span className="conv-item__avatar">👤</span>
              <div className="conv-item__info">
                <p className="conv-item__number">{formatJid(c.jid)}</p>
                <p className="conv-item__last">
                  {c.messages?.slice(-1)[0]?.text?.slice(0, 40) || '—'}
                </p>
              </div>
              <span className="conv-item__count">{c.messages?.length || 0}</span>
            </div>
          ))}
        </div>

        {/* Mensagens */}
        <div className="conv-messages">
          {!selectedJid && (
            <div className="conv-empty">
              <span>💬</span>
              <p>Selecione uma conversa</p>
            </div>
          )}

          {selectedJid && loadingConv && (
            <p className="text-muted" style={{ padding: 20 }}>Carregando…</p>
          )}

          {selectedJid && !loadingConv && conv && (
            <>
              <div className="conv-messages__header">
                <strong>{formatJid(conv.jid)}</strong>
                <span className="text-muted" style={{ fontSize: 12 }}>
                  {conv.messages?.length} mensagens
                </span>
              </div>
              <div className="bubbles">
                {conv.messages?.map((m, i) => (
                  <div key={i} className={`bubble bubble--${m.from}`}>
                    <p className="bubble__text">{m.text}</p>
                    <span className="bubble__time">{formatTime(m.timestamp)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function formatJid(jid) {
  if (!jid) return '';
  return '+' + jid.replace('@s.whatsapp.net', '').replace(/_/g, ':');
}

function formatTime(ts) {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}
