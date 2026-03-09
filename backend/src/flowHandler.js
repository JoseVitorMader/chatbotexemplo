import { getFlow, getSettings, saveMessage } from './firebase.js';

// Sessões em memória: Map<jid, { currentNode, lastActivity, sentOffHoursMsg }>
const sessions = new Map();

// Limpar sessões inativas a cada 5 minutos (timeout: 30 min)
setInterval(() => {
  const now = Date.now();
  for (const [jid, session] of sessions.entries()) {
    if (now - session.lastActivity > 30 * 60 * 1000) {
      sessions.delete(jid);
    }
  }
}, 5 * 60 * 1000);

// Palavras que reiniciam o fluxo para o menu principal
const MENU_COMMANDS = ['menu', '0', 'oi', 'ola', 'olá', 'inicio', 'início', 'start', 'comecar', 'começar', 'voltar'];

export async function handleMessage(jid, text, sendFn) {
  const settings = await getSettings();

  // Bot desativado
  if (!settings.ativar_bot) return;

  // Verificar horário comercial
  if (settings.ativar_horario && !isWithinBusinessHours(settings)) {
    const session = sessions.get(jid) || {};
    if (!session.sentOffHoursMsg) {
      await sendFn(jid, settings.mensagem_fora_horario || 'Fora do horário de atendimento.');
      sessions.set(jid, { ...session, sentOffHoursMsg: true, lastActivity: Date.now() });
    }
    return;
  }

  const flow = await getFlow();
  const normalizedText = text.trim();
  const lowerText = normalizedText.toLowerCase();

  // Salvar mensagem no histórico
  await saveMessage(jid, { text, from: 'user' });

  const startNode = settings.startNode || 'boas_vindas';

  // Comandos globais de menu
  if (MENU_COMMANDS.includes(lowerText)) {
    const session = { currentNode: startNode, lastActivity: Date.now(), sentOffHoursMsg: false };
    sessions.set(jid, session);
    await sendNode(jid, flow.nodes[startNode], settings, sendFn);
    return;
  }

  // Obter ou criar sessão
  let session = sessions.get(jid);
  if (!session) {
    session = { currentNode: startNode, lastActivity: Date.now(), sentOffHoursMsg: false };
    sessions.set(jid, session);
    await sendNode(jid, flow.nodes[startNode], settings, sendFn);
    return;
  }

  session.lastActivity = Date.now();

  // Nó atual
  const currentNode = flow.nodes[session.currentNode];
  if (!currentNode) {
    session.currentNode = startNode;
    sessions.set(jid, session);
    await sendNode(jid, flow.nodes[startNode], settings, sendFn);
    return;
  }

  // Nó sem opções → voltar ao início
  if (!currentNode.options || currentNode.options.length === 0) {
    session.currentNode = startNode;
    sessions.set(jid, session);
    await sendNode(jid, flow.nodes[startNode], settings, sendFn);
    return;
  }

  // Encontrar opção selecionada
  const option = currentNode.options.find(
    (o) => o.key === normalizedText || o.key.toLowerCase() === lowerText
  );

  if (!option) {
    const opts = formatOptions(currentNode.options);
    await sendFn(jid, `❌ Opção inválida. Escolha uma das opções abaixo:\n\n${opts}`);
    return;
  }

  // Navegar para o próximo nó
  const nextNode = flow.nodes[option.next];
  if (!nextNode) {
    await sendFn(jid, '⚠️ Opção indisponível no momento. Voltando ao menu...');
    session.currentNode = startNode;
    sessions.set(jid, session);
    await sendNode(jid, flow.nodes[startNode], settings, sendFn);
    return;
  }

  session.currentNode = option.next;
  sessions.set(jid, session);
  await sendNode(jid, nextNode, settings, sendFn);
}

async function sendNode(jid, node, settings, sendFn) {
  if (!node) return;
  let message = replaceVars(node.message, settings);
  if (node.options && node.options.length > 0) {
    message += `\n\n${formatOptions(node.options)}`;
  }
  await sendFn(jid, message);
}

function formatOptions(options) {
  return options.map((o) => `*${o.key}*. ${o.label}`).join('\n');
}

function replaceVars(text, settings) {
  return text
    .replace(/\{empresa\}/gi, settings.empresa || 'Empresa')
    .replace(/\{email_rh\}/gi, settings.email_rh || 'rh@empresa.com.br')
    .replace(/\{telefone\}/gi, settings.telefone || '(11) 99999-9999')
    .replace(
      /\{horario\}/gi,
      `${settings.horario_inicio || '09:00'} às ${settings.horario_fim || '18:00'}`
    );
}

function isWithinBusinessHours(settings) {
  const now = new Date();
  const day = now.getDay(); // 0 = Dom, 6 = Sab
  if (day === 0 || day === 6) return false;

  const [sh, sm] = (settings.horario_inicio || '09:00').split(':').map(Number);
  const [eh, em] = (settings.horario_fim || '18:00').split(':').map(Number);
  const cur = now.getHours() * 60 + now.getMinutes();
  return cur >= sh * 60 + sm && cur <= eh * 60 + em;
}
