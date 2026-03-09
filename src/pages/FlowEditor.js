import React, { useEffect, useState, useCallback } from 'react';
import { getFlow, saveNode, deleteNode } from '../api';
import './FlowEditor.css';

const EMPTY_NODE = {
  name: '',
  message: '',
  options: [],
  isStart: false,
};

export default function FlowEditor() {
  const [flow, setFlow]             = useState({ startNode: '', nodes: {} });
  const [selectedId, setSelectedId] = useState(null);
  const [editNode, setEditNode]     = useState(null);
  const [newNodeId, setNewNodeId]   = useState('');
  const [showNew, setShowNew]       = useState(false);
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [toast, setToast]           = useState(null);
  const [search, setSearch]         = useState('');

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const loadFlow = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getFlow();
      setFlow(data);
    } catch {
      showToast('Erro ao carregar fluxo', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadFlow(); }, [loadFlow]);

  const selectNode = (id) => {
    setSelectedId(id);
    setEditNode({ ...flow.nodes[id], id });
  };

  const handleField = (field, value) =>
    setEditNode((n) => ({ ...n, [field]: value }));

  const handleOptionChange = (i, field, value) =>
    setEditNode((n) => {
      const opts = [...n.options];
      opts[i] = { ...opts[i], [field]: value };
      return { ...n, options: opts };
    });

  const addOption = () =>
    setEditNode((n) => ({
      ...n,
      options: [...(n.options || []), { key: '', label: '', next: '' }],
    }));

  const removeOption = (i) =>
    setEditNode((n) => {
      const opts = [...n.options];
      opts.splice(i, 1);
      return { ...n, options: opts };
    });

  const handleSave = async () => {
    if (!editNode) return;
    setSaving(true);
    try {
      const { id, ...data } = editNode;
      const { data: updatedFlow } = await saveNode(id, data);
      setFlow(updatedFlow);
      showToast('Nó salvo com sucesso! ✅');
    } catch {
      showToast('Erro ao salvar nó', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(`Deletar o nó "${flow.nodes[id]?.name}"?`)) return;
    try {
      const { data: updatedFlow } = await deleteNode(id);
      setFlow(updatedFlow);
      if (selectedId === id) { setSelectedId(null); setEditNode(null); }
      showToast('Nó removido');
    } catch {
      showToast('Erro ao deletar nó', 'error');
    }
  };

  const handleCreateNode = async () => {
    const id = newNodeId.trim().replace(/\s+/g, '_').toLowerCase();
    if (!id) return showToast('Digite um ID válido', 'error');
    if (flow.nodes[id]) return showToast('ID já existe', 'error');
    try {
      const { data: updatedFlow } = await saveNode(id, { ...EMPTY_NODE, name: id });
      setFlow(updatedFlow);
      setShowNew(false);
      setNewNodeId('');
      selectNode(id);
      showToast('Nó criado!');
    } catch {
      showToast('Erro ao criar nó', 'error');
    }
  };

  const nodeList = Object.values(flow.nodes || {}).filter((n) =>
    n.name?.toLowerCase().includes(search.toLowerCase()) ||
    n.id?.toLowerCase().includes(search.toLowerCase())
  );

  const preview = buildPreview(editNode);

  return (
    <div className="page">
      {toast && (
        <div className={`toast toast--${toast.type}`}>{toast.msg}</div>
      )}

      <header className="page__header">
        <h1>🔀 Editor de Fluxo</h1>
        <div className="header__actions">
          <button className="btn btn--primary" onClick={() => setShowNew(true)}>
            + Novo nó
          </button>
        </div>
      </header>

      {/* Modal novo nó */}
      {showNew && (
        <div className="modal-overlay" onClick={() => setShowNew(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Criar novo nó</h3>
            <p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>
              O ID será usado internamente (ex: <code>vagas_tech</code>)
            </p>
            <input
              className="input"
              placeholder="ID do nó (ex: vagas_ti)"
              value={newNodeId}
              onChange={(e) => setNewNodeId(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateNode()}
              autoFocus
            />
            <div className="modal__actions">
              <button className="btn btn--outline" onClick={() => setShowNew(false)}>Cancelar</button>
              <button className="btn btn--primary" onClick={handleCreateNode}>Criar</button>
            </div>
          </div>
        </div>
      )}

      <div className="flow-layout">
        {/* ─── Lista de nós ─────────────────────── */}
        <div className="flow-list">
          <input
            className="input"
            placeholder="🔍 Buscar nó…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ marginBottom: 12 }}
          />
          {loading && <p className="text-muted">Carregando fluxo…</p>}
          {!loading && nodeList.length === 0 && (
            <p className="text-muted">Nenhum nó encontrado.</p>
          )}
          <div className="node-grid">
            {nodeList.map((n) => (
              <div
                key={n.id}
                className={`node-card${selectedId === n.id ? ' node-card--active' : ''}`}
                onClick={() => selectNode(n.id)}
              >
                <div className="node-card__header">
                  <span className="node-card__name">{n.name || n.id}</span>
                  {flow.startNode === n.id && (
                    <span className="badge badge--green" style={{ fontSize: 10 }}>⭐ Início</span>
                  )}
                </div>
                <p className="node-card__msg">
                  {n.message?.slice(0, 60)}{n.message?.length > 60 ? '…' : ''}
                </p>
                <div className="node-card__footer">
                  <span className="text-muted" style={{ fontSize: 12 }}>
                    {n.options?.length || 0} opções
                  </span>
                  <button
                    className="btn-icon btn-icon--danger"
                    onClick={(e) => { e.stopPropagation(); handleDelete(n.id); }}
                    title="Deletar nó"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ─── Editor ───────────────────────────── */}
        <div className="flow-editor">
          {!editNode ? (
            <div className="flow-editor__empty">
              <span>👈</span>
              <p>Selecione um nó para editar</p>
            </div>
          ) : (
            <>
              <div className="editor-section">
                <label className="label">ID do nó</label>
                <input className="input input--readonly" value={editNode.id} readOnly />
              </div>

              <div className="editor-section">
                <label className="label">Nome do nó</label>
                <input
                  className="input"
                  value={editNode.name || ''}
                  onChange={(e) => handleField('name', e.target.value)}
                  placeholder="Ex: Menu Principal"
                />
              </div>

              <div className="editor-section">
                <label className="label">
                  Mensagem
                  <span className="label__hint">
                    Variáveis: {'{empresa}'} {'{email_rh}'} {'{telefone}'} {'{horario}'}
                  </span>
                </label>
                <textarea
                  className="textarea"
                  value={editNode.message || ''}
                  onChange={(e) => handleField('message', e.target.value)}
                  rows={7}
                  placeholder="Digite a mensagem que o bot irá enviar…"
                />
              </div>

              <div className="editor-section">
                <div className="section-header">
                  <label className="label" style={{ marginBottom: 0 }}>Opções</label>
                  <button className="btn btn--sm btn--outline" onClick={addOption}>+ Adicionar opção</button>
                </div>

                {editNode.options?.length === 0 && (
                  <p className="text-muted" style={{ fontSize: 13 }}>
                    Sem opções — nó será tratado como fim de fluxo.
                  </p>
                )}

                {editNode.options?.map((opt, i) => (
                  <div key={i} className="option-row">
                    <input
                      className="input input--sm"
                      placeholder="Tecla"
                      value={opt.key}
                      onChange={(e) => handleOptionChange(i, 'key', e.target.value)}
                      style={{ width: 60 }}
                      title="Tecla que o usuário digita"
                    />
                    <input
                      className="input input--sm"
                      placeholder="Rótulo"
                      value={opt.label}
                      onChange={(e) => handleOptionChange(i, 'label', e.target.value)}
                      style={{ flex: 1 }}
                      title="Texto exibido ao usuário"
                    />
                    <select
                      className="input input--sm"
                      value={opt.next}
                      onChange={(e) => handleOptionChange(i, 'next', e.target.value)}
                      style={{ flex: 1 }}
                      title="Próximo nó"
                    >
                      <option value="">— próximo nó —</option>
                      {Object.keys(flow.nodes || {}).map((nid) => (
                        <option key={nid} value={nid}>
                          {flow.nodes[nid].name || nid}
                        </option>
                      ))}
                    </select>
                    <button className="btn-icon btn-icon--danger" onClick={() => removeOption(i)}>✕</button>
                  </div>
                ))}
              </div>

              {/* Preview */}
              <div className="editor-section">
                <label className="label">Pré-visualização</label>
                <div className="preview">
                  <pre>{preview}</pre>
                </div>
              </div>

              <div className="editor-actions">
                <button
                  className="btn btn--primary"
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? 'Salvando…' : '💾 Salvar nó'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function buildPreview(node) {
  if (!node) return '';
  let text = node.message || '';
  text = text
    .replace(/\{empresa\}/gi, 'Empresa')
    .replace(/\{email_rh\}/gi, 'rh@empresa.com.br')
    .replace(/\{telefone\}/gi, '(11) 99999-9999')
    .replace(/\{horario\}/gi, '09:00 às 18:00');
  if (node.options?.length > 0) {
    text += '\n\n' + node.options.map((o) => `*${o.key}*. ${o.label}`).join('\n');
  }
  return text;
}
