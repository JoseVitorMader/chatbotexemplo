import React, { useEffect, useState, useCallback } from 'react';
import { getSettings, saveSettings, getFlow } from '../api';
import './Settings.css';

export default function Settings() {
  const [form, setForm]     = useState(null);
  const [nodes, setNodes]   = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [toast, setToast]     = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: s }, { data: f }] = await Promise.all([getSettings(), getFlow()]);
      setForm(s);
      setNodes(f.nodes || {});
    } catch {
      showToast('Erro ao carregar configurações', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleChange = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettings(form);
      showToast('Configurações salvas! ✅');
    } catch {
      showToast('Erro ao salvar', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="page"><p className="text-muted">Carregando…</p></div>;

  return (
    <div className="page">
      {toast && <div className={`toast toast--${toast.type}`}>{toast.msg}</div>}

      <header className="page__header">
        <h1>⚙️ Configurações</h1>
      </header>

      <form onSubmit={handleSave} className="settings-form">

        {/* ─── Empresa ─────────────────────────── */}
        <div className="card settings-section">
          <h2 className="settings-section__title">🏢 Empresa</h2>

          <div className="form-grid">
            <div className="form-group">
              <label className="label">Nome da Empresa <span className="label__hint">usada em {'{empresa}'}</span></label>
              <input className="input" value={form.empresa || ''} onChange={(e) => handleChange('empresa', e.target.value)} placeholder="Minha Empresa" />
            </div>
            <div className="form-group">
              <label className="label">E-mail do RH <span className="label__hint">usada em {'{email_rh}'}</span></label>
              <input className="input" value={form.email_rh || ''} onChange={(e) => handleChange('email_rh', e.target.value)} placeholder="rh@empresa.com.br" />
            </div>
            <div className="form-group">
              <label className="label">Telefone <span className="label__hint">usada em {'{telefone}'}</span></label>
              <input className="input" value={form.telefone || ''} onChange={(e) => handleChange('telefone', e.target.value)} placeholder="(11) 99999-9999" />
            </div>
          </div>
        </div>

        {/* ─── Bot ─────────────────────────────── */}
        <div className="card settings-section">
          <h2 className="settings-section__title">🤖 Bot</h2>

          <div className="form-grid">
            <div className="form-group">
              <label className="label">Nó inicial do fluxo</label>
              <select
                className="input"
                value={form.startNode || ''}
                onChange={(e) => handleChange('startNode', e.target.value)}
              >
                {Object.keys(nodes).map((id) => (
                  <option key={id} value={id}>{nodes[id].name || id}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="label">Bot ativo</label>
              <div className="toggle-row">
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={!!form.ativar_bot}
                    onChange={(e) => handleChange('ativar_bot', e.target.checked)}
                  />
                  <span className="toggle__slider" />
                </label>
                <span className="text-muted" style={{ fontSize: 13 }}>
                  {form.ativar_bot ? 'Bot respondendo automaticamente' : 'Bot pausado'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ─── Horário ─────────────────────────── */}
        <div className="card settings-section">
          <h2 className="settings-section__title">🕐 Horário de Atendimento</h2>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="toggle-row">
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={!!form.ativar_horario}
                  onChange={(e) => handleChange('ativar_horario', e.target.checked)}
                />
                <span className="toggle__slider" />
              </label>
              <span className="label" style={{ margin: 0 }}>
                Restringir por horário comercial
              </span>
            </label>
          </div>

          {form.ativar_horario && (
            <>
              <div className="form-grid">
                <div className="form-group">
                  <label className="label">Início</label>
                  <input type="time" className="input" value={form.horario_inicio || '09:00'} onChange={(e) => handleChange('horario_inicio', e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="label">Fim</label>
                  <input type="time" className="input" value={form.horario_fim || '18:00'} onChange={(e) => handleChange('horario_fim', e.target.value)} />
                </div>
              </div>

              <div className="form-group">
                <label className="label">Mensagem fora do horário</label>
                <textarea
                  className="textarea"
                  rows={4}
                  value={form.mensagem_fora_horario || ''}
                  onChange={(e) => handleChange('mensagem_fora_horario', e.target.value)}
                  placeholder="Olá! Nosso horário de atendimento é…"
                />
              </div>
            </>
          )}
        </div>

        <div className="settings-footer">
          <button className="btn btn--primary btn--lg" type="submit" disabled={saving}>
            {saving ? 'Salvando…' : '💾 Salvar configurações'}
          </button>
        </div>
      </form>
    </div>
  );
}
