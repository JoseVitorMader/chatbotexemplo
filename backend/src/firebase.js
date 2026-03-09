import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  getDocs,
  query,
  orderBy,
  limit,
  arrayUnion,
  updateDoc,
} from 'firebase/firestore';
import dotenv from 'dotenv';

dotenv.config();

// ─── Inicialização ────────────────────────────────────────
const firebaseConfig = {
  apiKey:            process.env.FIREBASE_API_KEY,
  authDomain:        process.env.FIREBASE_AUTH_DOMAIN,
  projectId:         process.env.FIREBASE_PROJECT_ID,
  storageBucket:     process.env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
  appId:             process.env.FIREBASE_APP_ID,
};

const firebaseApp = getApps().length === 0
  ? initializeApp(firebaseConfig)
  : getApps()[0];

const db = getFirestore(firebaseApp);

// ─── FLOW ─────────────────────────────────────────────────

export async function getFlow() {
  try {
    const ref = doc(db, 'chatbot', 'flow');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await seedDefaultFlow();
      return (await getDoc(ref)).data();
    }
    return snap.data();
  } catch (err) {
    console.error('Erro ao buscar flow:', err.message);
    return { startNode: 'boas_vindas', nodes: {} };
  }
}

export async function saveFlow(flowData) {
  await setDoc(doc(db, 'chatbot', 'flow'), flowData);
  return flowData;
}

export async function saveNode(nodeId, nodeData) {
  const ref = doc(db, 'chatbot', 'flow');
  const snap = await getDoc(ref);
  const flow = snap.exists() ? snap.data() : { startNode: 'boas_vindas', nodes: {} };
  flow.nodes = flow.nodes || {};
  flow.nodes[nodeId] = { ...nodeData, id: nodeId, updatedAt: new Date().toISOString() };
  await setDoc(ref, flow);
  return flow;
}

export async function deleteNode(nodeId) {
  const ref = doc(db, 'chatbot', 'flow');
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const flow = snap.data();
  delete flow.nodes[nodeId];
  // Remover referências ao nó deletado
  for (const node of Object.values(flow.nodes)) {
    if (node.options) {
      node.options = node.options.filter((o) => o.next !== nodeId);
    }
  }
  await setDoc(ref, flow);
  return flow;
}

// ─── SETTINGS ─────────────────────────────────────────────

export async function getSettings() {
  try {
    const ref = doc(db, 'chatbot', 'settings');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await seedDefaultSettings();
      return (await getDoc(ref)).data();
    }
    return snap.data();
  } catch (err) {
    console.error('Erro ao buscar settings:', err.message);
    return { empresa: 'Empresa', startNode: 'boas_vindas', ativar_bot: true };
  }
}

export async function updateSettings(settingsData) {
  await setDoc(doc(db, 'chatbot', 'settings'), settingsData, { merge: true });
  return settingsData;
}

// ─── HISTÓRICO ────────────────────────────────────────────

export async function saveMessage(jid, message) {
  try {
    const ref = doc(db, 'history', jid.replace(/[/:]/g, '_'));
    const snap = await getDoc(ref);
    const entry = { ...message, timestamp: new Date().toISOString() };
    if (snap.exists()) {
      await updateDoc(ref, {
        updatedAt: new Date().toISOString(),
        messages: arrayUnion(entry),
      });
    } else {
      await setDoc(ref, {
        jid,
        updatedAt: new Date().toISOString(),
        messages: [entry],
      });
    }
  } catch (err) {
    console.error('Erro ao salvar mensagem:', err.message);
  }
}

export async function getHistory(limitCount = 50) {
  const q = query(
    collection(db, 'history'),
    orderBy('updatedAt', 'desc'),
    limit(limitCount)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => d.data());
}

export async function getConversation(jid) {
  const ref = doc(db, 'history', jid.replace(/[/:]/g, '_'));
  const snap = await getDoc(ref);
  return snap.exists() ? snap.data() : null;
}

// ─── SEED DATA ────────────────────────────────────────────

async function seedDefaultFlow() {
  const flow = {
    startNode: 'boas_vindas',
    nodes: {
      boas_vindas: {
        id: 'boas_vindas',
        name: 'Boas-Vindas',
        message:
          '👋 Olá! Bem-vindo(a) ao RH da *{empresa}*!\n\nComo posso te ajudar hoje?',
        options: [
          { key: '1', label: '📋 Vagas disponíveis', next: 'vagas' },
          { key: '2', label: '📄 Documentos / Onboarding', next: 'documentos' },
          { key: '3', label: '💰 Benefícios', next: 'beneficios' },
          { key: '4', label: '🏖️ Férias e Folgas', next: 'ferias' },
          { key: '5', label: '👤 Falar com o RH', next: 'contato_rh' },
        ],
        isStart: true,
      },
      vagas: {
        id: 'vagas',
        name: 'Vagas',
        message:
          '📋 *Vagas Disponíveis*\n\nNo momento temos as seguintes oportunidades:\n\n• Analista de RH — São Paulo\n• Desenvolvedor Full Stack — Remoto\n• Assistente Administrativo — São Paulo\n\nInteressado(a) em alguma vaga?',
        options: [
          { key: '1', label: '📨 Enviar currículo', next: 'enviar_curriculo' },
          { key: '2', label: '❓ Mais informações', next: 'info_vagas' },
          { key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' },
        ],
      },
      enviar_curriculo: {
        id: 'enviar_curriculo',
        name: 'Enviar Currículo',
        message:
          '📨 *Envio de Currículo*\n\nEnvie seu currículo para:\n📧 *rh@{empresa}.com.br*\n\nAssunto: nome do cargo de interesse.\nRetornaremos em até 5 dias úteis. ✅',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      info_vagas: {
        id: 'info_vagas',
        name: 'Info sobre Vagas',
        message:
          '❓ *Informações sobre Vagas*\n\nAcesse nosso site:\n🌐 *www.{empresa}.com.br/vagas*\n\nOu ligue: {telefone}',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      documentos: {
        id: 'documentos',
        name: 'Documentos',
        message: '📄 *Documentos e Onboarding*\n\nQue tipo de ajuda você precisa?',
        options: [
          { key: '1', label: '📋 Documentos admissionais', next: 'docs_admissao' },
          { key: '2', label: '📝 Holerite / Contracheque', next: 'holerite' },
          { key: '3', label: '📃 Declaração de vínculo', next: 'declaracao' },
          { key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' },
        ],
      },
      docs_admissao: {
        id: 'docs_admissao',
        name: 'Docs Admissionais',
        message:
          '📋 *Documentos para Admissão*\n\n• RG e CPF\n• Carteira de Trabalho\n• Comprovante de residência\n• Foto 3x4\n• Certidão de nascimento/casamento\n• Comprovante de escolaridade\n• PIS/PASEP\n\nDúvidas? Entre em contato com o RH.',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      holerite: {
        id: 'holerite',
        name: 'Holerite',
        message:
          '📝 *Holerite / Contracheque*\n\nAcesse o portal do colaborador:\n🌐 *portal.{empresa}.com.br*\n\nProblemas de acesso?\nRamal 1234 ou {email_rh}',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      declaracao: {
        id: 'declaracao',
        name: 'Declaração de Vínculo',
        message:
          '📃 *Declaração de Vínculo*\n\n1. Envie e-mail para {email_rh}\n2. Assunto: "Declaração de Vínculo — [Seu Nome]"\n3. Prazo de entrega: 3 dias úteis',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      beneficios: {
        id: 'beneficios',
        name: 'Benefícios',
        message: '💰 *Benefícios*\n\nSobre qual benefício você gostaria de saber?',
        options: [
          { key: '1', label: '🍽️ Vale Refeição / Alimentação', next: 'vale_refeicao' },
          { key: '2', label: '🚌 Vale Transporte', next: 'vale_transporte' },
          { key: '3', label: '🏥 Plano de Saúde', next: 'plano_saude' },
          { key: '4', label: '📚 Desenvolvimento Profissional', next: 'desenvolvimento' },
          { key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' },
        ],
      },
      vale_refeicao: {
        id: 'vale_refeicao',
        name: 'Vale Refeição',
        message:
          '🍽️ *Vale Refeição / Alimentação*\n\n• VR: R$ 35,00/dia\n• VA: R$ 650,00/mês\n• Bandeira: Alelo\n• Crédito: Todo dia 25\n\nConsultar saldo: Ligue 0800 xxx-xxxx',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      vale_transporte: {
        id: 'vale_transporte',
        name: 'Vale Transporte',
        message:
          '🚌 *Vale Transporte*\n\nCrédito disponível todo dia 25.\n\nAtualizar endereço ou linha:\ne-mail: {email_rh}\nAssunto: "Atualização VT — [Nome]"',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      plano_saude: {
        id: 'plano_saude',
        name: 'Plano de Saúde',
        message:
          '🏥 *Plano de Saúde*\n\n• Operadora: Unimed\n• Plano: Empresarial Plus\n• Carência: 30 dias\n• Cobertura nacional\n\n2ª via ou adicionar dependentes:\n{email_rh}',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      desenvolvimento: {
        id: 'desenvolvimento',
        name: 'Desenvolvimento Profissional',
        message:
          '📚 *Desenvolvimento Profissional*\n\n• Bolsa de estudos: até 50%\n• Treinamentos internos: mensais\n• Plataforma EAD: acesso gratuito\n\nSolicitações: {email_rh}',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      ferias: {
        id: 'ferias',
        name: 'Férias e Folgas',
        message: '🏖️ *Férias e Folgas*\n\nO que você precisa?',
        options: [
          { key: '1', label: '📅 Solicitar férias', next: 'agendar_ferias' },
          { key: '2', label: '📊 Saldo de férias', next: 'saldo_ferias' },
          { key: '3', label: '🏠 Home office / Banco de horas', next: 'banco_horas' },
          { key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' },
        ],
      },
      agendar_ferias: {
        id: 'agendar_ferias',
        name: 'Solicitar Férias',
        message:
          '📅 *Solicitação de Férias*\n\n1. Converse com seu gestor\n2. E-mail: {email_rh}\n3. Assunto: "Férias — [Seu Nome]"\n4. Informe o período desejado\n5. Antecedência mínima: 30 dias',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      saldo_ferias: {
        id: 'saldo_ferias',
        name: 'Saldo de Férias',
        message:
          '📊 *Saldo de Férias*\n\nConsulte seu saldo no portal do colaborador:\n🌐 *portal.{empresa}.com.br*\n\nOu via e-mail: {email_rh}',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      banco_horas: {
        id: 'banco_horas',
        name: 'Home Office / Banco de Horas',
        message:
          '🏠 *Home Office e Banco de Horas*\n\n📌 Home Office: 2 dias/semana (acordo com gestor), solicitar com 48h de antecedência.\n\n📌 Banco de Horas: consulte no portal. Máximo acumulado: 40h.',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
      contato_rh: {
        id: 'contato_rh',
        name: 'Falar com o RH',
        message:
          '👤 *Falar com o RH*\n\n📅 Horário: Seg a Sex, {horario}\n📧 E-mail: {email_rh}\n📞 Telefone: {telefone}\n💬 Ramal: 1234\n\nUm atendente entrará em contato em breve! ✅',
        options: [{ key: '0', label: '🔙 Voltar ao menu', next: 'boas_vindas' }],
      },
    },
  };

  await setDoc(doc(db, 'chatbot', 'flow'), flow);
  console.log('✅ Flow padrão criado no Firebase');
}

async function seedDefaultSettings() {
  const settings = {
    empresa: 'Empresa',
    email_rh: 'rh@empresa.com.br',
    telefone: '(11) 99999-9999',
    startNode: 'boas_vindas',
    horario_inicio: '09:00',
    horario_fim: '18:00',
    mensagem_fora_horario:
      '⏰ Olá! Nosso horário de atendimento é de Seg a Sex, das 9h às 18h.\n\nDeixe sua mensagem e retornaremos em breve!',
    ativar_horario: false,
    ativar_bot: true,
    createdAt: new Date().toISOString(),
  };

  await setDoc(doc(db, 'chatbot', 'settings'), settings);
  console.log('✅ Configurações padrão criadas no Firebase');
}

export { db, firebaseApp };
