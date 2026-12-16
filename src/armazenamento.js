// Tudo o que o site guarda fica no localStorage deste navegador, com o prefixo kube-learn:.
// O acesso pode falhar (janela anônima, dados bloqueados): o site continua funcionando sem guardar.
import { conquistasMigradas, hojeLocal } from './jogo/gamificacao.js';
import { INTERVALOS } from './jogo/revisao.js';

const PREFIXO = 'kube-learn:';
const PREFIXO_ATIVIDADE = `${PREFIXO}atividade:`;

// Lembra apenas se houve atividade nesta missão na aba atual. Os comandos e o cluster ficam em memória.
export function atividadeNaAba(id, registrar = false) {
  try {
    const chave = PREFIXO_ATIVIDADE + id;
    if (registrar) sessionStorage.setItem(chave, '1');
    return sessionStorage.getItem(chave) === '1';
  } catch {
    return false;
  }
}

/** As chaves que o site grava (a página de privacidade lista estas). */
export const CHAVES = {
  progresso: 'progresso', // { [idDoItem]: { status: 'resolvido' | 'tentado', em: 'AAAA-MM-DD' } }
  conquistas: 'conquistas', // { lacres: { [nivel]: 'AAAA-MM-DD' }, navio: 'AAAA-MM-DD' }: o que já foi ganho (missão nova não tira)
  arquivos: 'arquivos:', // arquivos:<idDoItem> → { nome: conteúdo } que o aluno escreveu
  dias: 'dias', // ['AAAA-MM-DD', ...]: os dias em que o aluno estudou (para a sequência 🔥)
  janelas: 'janelas', // a arrumação das janelas da tela do exercício
  preferencias: 'preferencias', // { tema, texto, movimento, som, idioma }
  revisao: 'revisao', // { [idDoTermo]: { caixa, proxima } }: os cartões da revisão do dia
  nome: 'nome', // o nome que vai no certificado (só se você escrever)
  recordes: 'recordes', // { [idDoExercicio]: ms }: o menor tempo de cada exercício da Oficina do kubectl
  plantoes: 'plantoes', // { [idDoPlantao]: { ms, entregas } }: o tempo e as entregas da primeira vez que resolveu
  plantaoAberto: 'plantaoAberto', // { [idDoPlantao]: { ms, entregas } }: o plantão em andamento (sai ao resolver)
  homelab: 'homelab', // { registro, concluidos, dicas, fixacao, aquecimento, simulado, recorde }: o seu home lab (refeito a partir do registro)
};

/** O que cada chave guarda, em português (a página de privacidade mostra esta lista). */
export const DESCRICOES = {
  progresso: 'Quais missões você resolveu ou tentou, e quando.',
  conquistas: 'Os lacres dos níveis e o navio carregado, com a data: missão nova que chega depois não tira.',
  'arquivos:': 'Os arquivos que você escreveu em cada missão.',
  dias: 'Os dias em que você estudou (para a sequência 🔥).',
  janelas: 'Onde você deixou as janelas da tela do exercício.',
  preferencias: 'Tema, tamanho do texto, reduzir movimento, efeitos sonoros e idioma.',
  revisao: 'Em que caixa está cada cartão da revisão e quando ele volta.',
  nome: 'O nome que você escreveu para o certificado.',
  recordes: 'O seu menor tempo em cada exercício da Oficina do kubectl.',
  plantoes: 'O tempo e o número de entregas de cada Plantão do dia que você atendeu (a primeira vez).',
  plantaoAberto: 'O tempo e as entregas do Plantão do dia que você começou e ainda não resolveu.',
  homelab: 'O que você fez no Home Lab (os comandos, para refazer as máquinas), os passos concluídos, as dicas usadas e o seu tempo no simulado.',
};

/**
 * A forma de cada chave (o padrão de quem lê): o que o restaurar aceita de um arquivo. Toda chave de CHAVES tem a sua
 * (tests/armazenamento.test.js confere).
 */
export const FORMAS = {
  progresso: {},
  conquistas: {},
  'arquivos:': {},
  dias: [],
  janelas: {},
  preferencias: {},
  revisao: {},
  nome: '',
  recordes: {},
  plantoes: {},
  plantaoAberto: {},
  homelab: {},
};

/** O valor tem a forma do padrão: nem null, nem outro tipo, nem lista no lugar de objeto (ou o contrário). */
const mesmaForma = (v, padrao) => v !== null && typeof v === typeof padrao && Array.isArray(v) === Array.isArray(padrao);

const ehObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const ehData = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const ehInteiro = (v, min, max = Infinity) => Number.isInteger(v) && v >= min && v <= max;
const ehPlacar = (v) => ehObjeto(v) && Number.isFinite(v.ms) && v.ms >= 0 && ehInteiro(v.entregas, 0);
/** O objeto só com as entradas que passam. */
const filtrar = (o, ok) => Object.fromEntries(Object.entries(o).filter(([, x]) => ok(x)));

/**
 * Por dentro: o que fica de cada chave (já com a forma de fora certa). Entrada torta de objeto sai, item torto de lista
 * sai: quem lê não encontra um NaN, uma data inválida ou um lacre sem data. Sem limpeza aqui, só as entradas null saem.
 */
const LIMPEZAS = {
  // Uma data torta não leva a missão resolvida junto: sai só a data (ela é opcional).
  progresso: (v) => Object.fromEntries(Object.entries(v).filter(([, p]) => ['resolvido', 'tentado'].includes(p?.status))
    .map(([id, p]) => [id, ehData(p.em) ? { status: p.status, em: p.em } : { status: p.status }])),
  conquistas: (v) => ({ ...(ehObjeto(v.lacres) && { lacres: filtrar(v.lacres, ehData) }), ...(ehData(v.navio) && { navio: v.navio }) }),
  'arquivos:': (v) => filtrar(v, (x) => typeof x === 'string'),
  dias: (v) => v.filter(ehData),
  revisao: (v) => filtrar(v, (c) => ehObjeto(c) && ehInteiro(c.caixa, 1, 5) && ehData(c.proxima)),
  recordes: (v) => filtrar(v, (ms) => Number.isFinite(ms) && ms > 0),
  plantoes: (v) => filtrar(v, ehPlacar),
  plantaoAberto: (v) => filtrar(v, ehPlacar),
};
const limpar = (chave, v) => {
  const limpeza = LIMPEZAS[chave.startsWith(CHAVES.arquivos) ? CHAVES.arquivos : chave];
  if (limpeza) return limpeza(v);
  return ehObjeto(v) ? filtrar(v, (x) => x !== null) : v;
};

/** Todas as chaves do site neste navegador. */
export function todasAsChaves() {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(PREFIXO));
  } catch {
    return [];
  }
}

/** O conteúdo do "Baixar meus dados": cada chave lida como o site lê (limpa), para o restaurar sempre aceitar o arquivo. */
export function exportarTudo() {
  const chaves = todasAsChaves().map((k) => k.slice(PREFIXO.length)).filter((k) => formaDa(k) !== undefined);
  return Object.fromEntries(chaves.map((k) => [k, ler(k, formaDa(k))]));
}

export function apagarTudo() {
  for (const k of todasAsChaves()) apagar(k.slice(PREFIXO.length));
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIXO_ATIVIDADE)) sessionStorage.removeItem(k);
  } catch { /* sem sessionStorage */ }
}

/** Marca hoje como dia de estudo (para a sequência de dias). */
export function registrarDia(hoje) {
  const dias = ler(CHAVES.dias, []);
  if (!dias.includes(hoje)) gravar(CHAVES.dias, [...dias, hoje].slice(-400));
}

/**
 * O valor guardado. Um valor de outra forma (um 'null', um texto onde vai um objeto) volta como o padrão, sem apagar o
 * guardado; por dentro, as entradas tortas somem (LIMPEZAS). A forma é a do padrão; sem padrão, a da chave (FORMAS).
 */
export function ler(chave, padrao = null) {
  try {
    const bruto = localStorage.getItem(PREFIXO + chave);
    if (bruto === null) return padrao;
    const v = JSON.parse(bruto);
    const forma = padrao ?? formaDa(chave);
    if (forma === undefined) return v; // chave que o site não conhece, sem padrão: como está
    return mesmaForma(v, forma) ? limpar(chave, v) : padrao;
  } catch {
    return padrao;
  }
}

export function gravar(chave, valor) {
  try {
    localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
  } catch { /* sem armazenamento: segue sem guardar */ }
}

export function apagar(chave) {
  try {
    localStorage.removeItem(PREFIXO + chave);
  } catch { /* idem */ }
}

/** Marca o item como resolvido (não desfaz) ou tentado. */
export function registrarResultado(id, resolvido, hoje = hojeLocal()) { // a data local (em UTC, depois das 21h no Brasil já era amanhã)
  const p = ler(CHAVES.progresso, {});
  if (p[id]?.status === 'resolvido') return p;
  p[id] = { status: resolvido ? 'resolvido' : 'tentado', em: hoje };
  gravar(CHAVES.progresso, p);
  globalThis.dispatchEvent?.(new Event('kube-learn:progresso')); // o placar do topo se atualiza
  return p;
}

/** A forma esperada da chave (arquivos:<id> usa a de arquivos:), ou undefined se a chave não é do site. */
function formaDa(chave) {
  if (chave.startsWith(CHAVES.arquivos)) return chave.length > CHAVES.arquivos.length ? FORMAS[CHAVES.arquivos] : undefined;
  return Object.values(CHAVES).includes(chave) ? FORMAS[chave] : undefined; // lidas na hora: a chave nova já vale
}

/**
 * Confere o conteúdo do arquivo do "Baixar meus dados" (já lido como JSON). Devolve o problema, { texto, valores }
 * para o t(), ou null se dá para restaurar.
 */
export function conferirDados(dados) {
  // Vazio ({}) também não: restaurar apagaria tudo sem perguntar (sem progresso aqui, não há confirmação).
  if (!dados || typeof dados !== 'object' || Array.isArray(dados) || !Object.keys(dados).length) return { texto: 'Este arquivo não tem os dados do kube-learn.' };
  for (const [chave, valor] of Object.entries(dados)) {
    const forma = formaDa(chave);
    if (forma === undefined) return { texto: 'O arquivo tem uma chave que o kube-learn não conhece: {chave}.', valores: { chave } };
    if (!mesmaForma(valor, forma)) return { texto: 'O valor de {chave} no arquivo não tem a forma esperada.', valores: { chave } };
  }
  return null;
}

/**
 * Troca tudo o que o site guarda pelo conteúdo do arquivo (não mescla). Com qualquer problema, não grava nada e
 * devolve o problema (como o conferirDados); senão, null. O placar do topo se atualiza pelo evento.
 */
export function restaurar(dados) {
  const problema = conferirDados(dados);
  if (problema) return problema;
  apagarTudo();
  for (const [chave, valor] of Object.entries(dados)) gravar(chave, limpar(chave, valor)); // por dentro, como o ler()
  globalThis.dispatchEvent?.(new Event('kube-learn:progresso'));
  return null;
}

/** Junta mapas por id. Em uma colisão, a função recebe primeiro o valor deste navegador. */
function juntarMapas(local = {}, recebido = {}, conciliar) {
  const mapa = new Map(Object.entries(local));
  for (const [id, valor] of Object.entries(recebido)) {
    mapa.set(id, mapa.has(id) ? conciliar(mapa.get(id), valor) : valor);
  }
  return Object.fromEntries(mapa);
}

const primeiraData = (a, b) => (a < b ? a : b);
const manterLocal = (a) => a;

function juntarResultado(a, b) {
  if (a.status !== b.status) return a.status === 'resolvido' ? a : b;
  if (!a.em || !b.em) return a.em ? a : b;
  return a.status === 'resolvido' ? (a.em <= b.em ? a : b) : (a.em >= b.em ? a : b);
}

// Recupera a data da resposta mesmo em backups antigos, que só guardam a caixa e a próxima revisão.
const ultimaResposta = ({ proxima, caixa }) => Date.parse(proxima) - INTERVALOS[caixa - 1] * 86_400_000;
function juntarCartao(a, b) {
  const local = ultimaResposta(a);
  const recebido = ultimaResposta(b);
  if (!Number.isFinite(recebido)) return a;
  if (!Number.isFinite(local) || recebido > local) return b;
  // Em caso de empate, a caixa mais baixa traz o assunto de volta mais cedo.
  return recebido === local && b.caixa < a.caixa ? b : a;
}

/** Importa o mesmo arquivo da Privacidade, preservando o progresso já feito neste navegador. */
export function importarProgresso(dados, niveis) {
  const problema = conferirDados(dados);
  if (problema) return { problema };
  const local = exportarTudo();
  const recebido = Object.fromEntries(Object.entries(dados).map(([chave, valor]) => [chave, limpar(chave, valor)]));
  const progresso = juntarMapas(local.progresso, recebido.progresso, juntarResultado);
  const lacres = juntarMapas(local.conquistas?.lacres, recebido.conquistas?.lacres, primeiraData);
  const navioEm = [local.conquistas?.navio, recebido.conquistas?.navio].filter(Boolean).sort()[0];
  const conquistas = { ...(Object.keys(lacres).length && { lacres }), ...(navioEm && { navio: navioEm }) };
  const plantoes = juntarMapas(local.plantoes, recebido.plantoes, manterLocal);
  const abertos = juntarMapas(local.plantaoAberto, recebido.plantaoAberto, (a, b) => (a.ms >= b.ms ? a : b));
  const unido = {
    progresso,
    conquistas: conquistasMigradas(niveis, progresso, conquistas) ?? conquistas,
    dias: [...new Set([...(local.dias ?? []), ...(recebido.dias ?? [])])].sort().slice(-400),
    revisao: juntarMapas(local.revisao, recebido.revisao, juntarCartao),
    recordes: juntarMapas(local.recordes, recebido.recordes, Math.min),
    plantoes,
    plantaoAberto: Object.fromEntries(Object.entries(abertos).filter(([id]) => !Object.hasOwn(plantoes, id) && progresso[id]?.status !== 'resolvido')),
  };
  if (!local.nome && recebido.nome) unido.nome = recebido.nome;

  let conflitos = 0;
  for (const [chave, arquivos] of Object.entries(recebido)) {
    if (!chave.startsWith(CHAVES.arquivos)) continue;
    const aqui = ler(chave);
    if (!aqui) {
      unido[chave] = arquivos;
    } else if (Object.keys(aqui).length !== Object.keys(arquivos).length
      || Object.entries(arquivos).some(([nome, texto]) => !Object.hasOwn(aqui, nome) || aqui[nome] !== texto)) {
      conflitos += 1;
    }
  }

  // Guarda os valores anteriores para desfazer uma gravação parcial (por exemplo, se o espaço acabar).
  const escritas = [];
  try {
    for (const [chave, valor] of Object.entries(unido)) {
      if (!Object.hasOwn(local, chave) && typeof valor === 'object' && !Object.keys(valor).length) continue;
      const endereco = PREFIXO + chave;
      const anterior = localStorage.getItem(endereco);
      const json = JSON.stringify(valor);
      if (json === anterior) continue;
      localStorage.setItem(endereco, json);
      escritas.push([endereco, anterior]);
    }
  } catch {
    for (const [endereco, anterior] of escritas.reverse()) {
      if (anterior === null) localStorage.removeItem(endereco);
      else localStorage.setItem(endereco, anterior);
    }
    return { problema: { texto: 'O navegador não conseguiu salvar a importação. Confira se ele permite salvar dados e se há espaço, depois tente de novo.' } };
  }
  globalThis.dispatchEvent?.(new Event('kube-learn:progresso'));
  return { conflitos };
}
