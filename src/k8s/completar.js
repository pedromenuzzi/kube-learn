// O Tab do terminal, como o bash com a completion do kubectl (e do helm) instalada: completa o comando, os aliases do
// aluno (alias k=kubectl), os subcomandos (create deployment, rollout status, config use-context), as flags de cada
// (sub)comando (da mesma tabela que o kubectl simulado lê), os valores das flags (-o yaml, --dry-run=client, -n e os
// namespaces, -c e os contêineres do pod), os tipos e os nomes dos objetos do cluster (deploy/<Tab>), as releases e
// os charts do helm e os arquivos do editor (-f, cat, >). Puro: não mexe no cluster, só lê.
//
// completarLinha(linha, { cluster, arquivos, comandosExtras, completadores }) → as linhas candidatas inteiras. Uma
// palavra completa ganha um espaço no fim (como o bash), menos a que termina em / ou = (ainda falta um pedaço).
import { COMANDOS as COMANDOS_DO_SHELL, aliasesDe } from './linha.js';
import { FLAGS_DOS_COMANDOS, FLAGS_GLOBAIS } from './kubectl/index.js';
import { caminhoDoComando, flagsDoCaminho, SUBCOMANDOS_SIMULADOS, SUBCOMANDOS_HELM, FLAGS_HELM } from './kubectl/ajuda.js';
import { todosOsRecursos, acharRecurso } from './recursos.js';
import { CHARTS } from './charts.js';

/** A palavra em que o cursor está e o que vem antes dela, no último comando da linha (depois do último |, && ou ;). */
function cortarLinha(linha) {
  let aspas = null;
  let inicioDoComando = 0;
  let inicioDaPalavra = 0;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (aspas) {
      if (ch === aspas) aspas = null;
      else if (ch === '\\' && aspas === '"') i++;
      continue;
    }
    if (ch === '"' || ch === "'") aspas = ch;
    else if (ch === '\\') i++;
    else if (ch === '|' || ch === ';' || (ch === '&' && linha[i + 1] === '&')) {
      if (ch === '&' || (ch === '|' && linha[i + 1] === '|')) i++;
      inicioDoComando = inicioDaPalavra = i + 1;
    } else if (/\s/.test(ch)) inicioDaPalavra = i + 1;
  }
  const atual = linha.slice(inicioDaPalavra);
  const antes = linha.slice(inicioDoComando, inicioDaPalavra).trim();
  return { base: linha.slice(0, inicioDaPalavra), atual, palavras: antes ? antes.split(/\s+/).map(semAspas) : [] };
}

const semAspas = (p) => p.replace(/^(['"])(.*)\1$/, '$2');

/** As palavras que começam com o pedaço digitado, sem repetir, na ordem de quem pediu. */
const filtrar = (lista, pedaco) => [...new Set(lista)].filter((x) => x.startsWith(pedaco));

/** Uma palavra completa leva espaço (o bash já pula para a próxima); a que termina em / ou = ainda espera o resto. */
const fechar = (palavra) => (/[/=]$/.test(palavra) ? palavra : `${palavra} `);

// ---------- o cluster ----------
const nomesDe = (cluster, r, ns) => (cluster && r ? [...new Set(cluster.listar(r.kind, r.namespaced ? ns ?? undefined : undefined).map((o) => o.metadata.name))] : []);

/** Os tipos para o Tab: os plurais; se nenhum casar, os singulares e os apelidos (po, deploy, svc). */
function tipos(pedaco, permitidos = null) {
  const rs = todosOsRecursos().filter((r) => !permitidos || permitidos.includes(r.kind));
  const plurais = filtrar(rs.map((r) => r.plural), pedaco);
  return plurais.length ? plurais : filtrar(rs.flatMap((r) => [r.singular, ...r.curtos]), pedaco);
}

/** 'deploy/w' → ['deploy/web', 'deploy/worker'] (mantém o tipo como foi digitado). */
function tipoBarraNome(ctx, pedaco) {
  const [tipo, nome = ''] = pedaco.split('/');
  const r = acharRecurso(tipo);
  return r ? filtrar(nomesDe(ctx.cluster, r, ctx.ns), nome).map((n) => `${tipo}/${n}`) : [];
}

/** O objeto apontado por 'pod/web', 'deploy/web' ou ('pods', 'web'). */
function objetoDe(ctx, tipo, nome) {
  if (!ctx.cluster || !tipo) return null;
  let t = tipo;
  let n = nome;
  if (tipo.includes('/')) [t, n] = tipo.split('/');
  const r = acharRecurso(t);
  return r && n ? ctx.cluster.obter(r.kind, r.namespaced ? ctx.ns : null, n) : null;
}

const moldeDe = (o) => (o?.kind === 'Pod' ? o.spec : o?.kind === 'CronJob' ? o.spec?.jobTemplate?.spec?.template?.spec : o?.spec?.template?.spec);
const conteineresDe = (o) => (moldeDe(o)?.containers ?? []).map((c) => c.name);

function labelsDoNamespace(ctx, r) {
  if (!ctx.cluster) return [];
  const kinds = r ? [r] : [acharRecurso('pods')];
  return kinds.flatMap((x) => ctx.cluster.listar(x.kind, x.namespaced ? ctx.ns ?? undefined : undefined))
    .flatMap((o) => Object.entries(o.metadata.labels ?? {}).map(([k, v]) => `${k}=${v}`)).sort();
}

const arquivosDe = (ctx) => Object.keys(ctx.arquivos ?? {}).sort();
const pastasDe = (ctx) => ['.', ...new Set(arquivosDe(ctx).filter((a) => a.includes('/')).map((a) => `${a.slice(0, a.lastIndexOf('/'))}/`))];

// ---------- kubectl ----------
const FORMATOS = ['json', 'yaml', 'wide', 'name', 'jsonpath=', 'jsonpath-as-json=', 'custom-columns=', 'go-template=', 'kyaml'];
const VERBOS = ['get', 'list', 'watch', 'create', 'update', 'patch', 'delete', 'deletecollection', '*'];
const COM_MOLDE = ['Pod', 'ReplicationController', 'Deployment', 'DaemonSet', 'StatefulSet', 'ReplicaSet', 'Job', 'CronJob'];

/** Os tipos que cada comando aceita (sem a entrada: todos). */
const TIPOS_DO_COMANDO = {
  scale: ['Deployment', 'ReplicaSet', 'StatefulSet', 'ReplicationController'],
  autoscale: ['Deployment', 'ReplicaSet', 'StatefulSet', 'ReplicationController'],
  'rollout status': ['Deployment', 'DaemonSet', 'StatefulSet'],
  'rollout restart': ['Deployment', 'DaemonSet', 'StatefulSet'],
  'rollout history': ['Deployment', 'DaemonSet', 'StatefulSet'],
  'rollout undo': ['Deployment', 'DaemonSet', 'StatefulSet'],
  'rollout pause': ['Deployment'],
  'rollout resume': ['Deployment'],
  'set image': COM_MOLDE,
  'set env': COM_MOLDE,
  'set resources': COM_MOLDE,
  expose: ['Pod', 'Service', 'ReplicationController', 'Deployment', 'ReplicaSet'],
  taint: ['Node'],
};
/** Os comandos de "TIPO [NOME...]" (ou TIPO/NOME). */
const TIPO_E_NOME = new Set(['get', 'describe', 'delete', 'label', 'annotate', 'edit', 'scale', 'patch', 'expose', 'autoscale', 'wait', 'taint', ...Object.keys(TIPOS_DO_COMANDO).filter((k) => k.includes(' '))]);

/** O valor de uma flag: -o, --dry-run, -n, -c, -f... `pos`: os argumentos depois do (sub)comando. */
function valoresDaFlag(nome, caminho, pos, ctx) {
  const cmd = caminho.split(' ')[0];
  switch (nome) {
    case 'output':
      if (cmd === 'version') return ['json', 'yaml'];
      if (cmd === 'api-resources') return ['wide', 'name'];
      return ['get', 'top'].includes(cmd) ? FORMATOS : FORMATOS.filter((f) => f !== 'wide');
    case 'dry-run': return ['client', 'server', 'none'];
    case 'namespace': return nomesDe(ctx.cluster, acharRecurso('namespaces'));
    case 'context': return ctx.cluster ? [ctx.cluster.contexto.nome] : [];
    case 'type':
      if (cmd === 'patch') return ['json', 'merge', 'strategic'];
      if (caminho === 'create secret generic') return ['Opaque'];
      return ['ClusterIP', 'NodePort', 'LoadBalancer', 'ExternalName'];
    case 'restart': return cmd === 'run' ? ['Always', 'OnFailure', 'Never'] : ['OnFailure', 'Never'];
    case 'image-pull-policy': return ['Always', 'IfNotPresent', 'Never'];
    case 'cascade': return ['background', 'orphan', 'foreground'];
    case 'validate': return ['strict', 'warn', 'ignore', 'true', 'false'];
    case 'types': return ['Normal', 'Warning'];
    case 'verb': return VERBOS;
    case 'resource': return todosOsRecursos().map((r) => r.plural);
    case 'role': return nomesDe(ctx.cluster, acharRecurso('roles'), ctx.ns);
    case 'clusterrole': return nomesDe(ctx.cluster, acharRecurso('clusterroles'));
    case 'serviceaccount': return ctx.cluster ? ctx.cluster.listar('ServiceAccount').map((o) => `${o.metadata.namespace}:${o.metadata.name}`) : [];
    case 'filename': return [...arquivosDe(ctx), '-'];
    case 'patch-file': return arquivosDe(ctx);
    case 'kustomize': return pastasDe(ctx);
    case 'selector': return labelsDoNamespace(ctx, TIPO_E_NOME.has(caminho) || cmd === 'top' ? acharRecurso(pos[0]?.split('/')[0] ?? (caminho === 'top node' ? 'nodes' : 'pods')) : null);
    case 'container':
    case 'containers': // logs web -c <Tab>, exec deploy/web -c <Tab>, set env deploy web -c <Tab>
      if (cmd === 'set') return conteineresDe(objetoDe(ctx, pos[0], pos[1]));
      return conteineresDe(pos[0]?.includes('/') ? objetoDe(ctx, pos[0]) : objetoDe(ctx, 'pods', pos[0]));
    case 'for':
      if (cmd === 'wait') return ['condition=', 'condition=Ready', 'condition=Available', 'condition=Complete', 'delete', 'create', 'jsonpath='];
      return todosOsRecursos().map((r) => `${r.singular}/`);
    case 'from':
      if (cmd === 'set') return ['configmap/', 'secret/'];
      return ['cronjob/'];
    case 'sort-by': return cmd === 'top' ? ['cpu', 'memory'] : ['.metadata.name', '.metadata.creationTimestamp', '.status.startTime'];
    case 'subresource': return ['log', 'scale', 'status', 'exec'];
    case 'namespaced': return ['true', 'false'];
    default: return [];
  }
}

/** O que a palavra `pedaco` pode ser, quando ela é um valor (-o <Tab>) com `prefixo` na frente (--dry-run=<Tab>). */
function completarValor(nome, caminho, pos, ctx, pedaco, prefixo = '') {
  // --from=cronjob/<Tab>, --for=pod/<Tab>: o nome depois da barra
  if (['from', 'for'].includes(nome) && pedaco.includes('/')) return tipoBarraNome(ctx, pedaco).map((x) => prefixo + x);
  return filtrar(valoresDaFlag(nome, caminho, pos, ctx), pedaco).map((x) => prefixo + x);
}

/** Lê as palavras depois de `kubectl`: o (sub)comando, os argumentos, o namespace e a flag que espera valor. */
function lerKubectl(palavras) {
  const cmd = varrer(palavras, FLAGS_GLOBAIS).pos[0] ?? null; // o comando: a primeira palavra que não é flag global (nem o valor dela)
  return { cmd, ...varrer(palavras, { ...FLAGS_GLOBAIS, ...(FLAGS_DOS_COMANDOS[cmd] ?? {}) }) };
}

function varrer(palavras, tabela) {
  const curtos = Object.fromEntries(Object.entries(tabela).filter(([, d]) => d.curto).map(([n, d]) => [d.curto, n]));
  const pos = [];
  let ns = null;
  let todosNs = false;
  let esperando = null; // a flag (nome) que pede valor na próxima palavra
  let depoisDoTraco = false;
  for (let i = 0; i < palavras.length; i++) {
    const p = palavras[i];
    if (esperando) {
      if (esperando === 'namespace') ns = p;
      esperando = null;
      continue;
    }
    if (p === '--') {
      depoisDoTraco = true;
      break;
    }
    if (p.startsWith('--')) {
      const [nome, ...valor] = p.slice(2).split('=');
      if (nome === 'all-namespaces' && !valor.length) todosNs = true;
      if (nome === 'namespace' && valor.length) ns = valor.join('=');
      if (!valor.length && tabela[nome] && tabela[nome].tipo !== 'bool') esperando = nome;
      continue;
    }
    if (p.startsWith('-') && p.length > 1) {
      // -it, -n loja, -nloja, -oyaml: as letras bool juntas; a primeira que pede valor leva o resto (ou a próxima palavra)
      for (let j = 1; j < p.length; j++) {
        const nome = curtos[p[j]];
        if (nome === 'all-namespaces') todosNs = true;
        if (!nome || tabela[nome].tipo === 'bool') continue;
        const valor = p.slice(j + 1).replace(/^=/, '');
        if (valor) {
          if (nome === 'namespace') ns = valor;
        } else esperando = nome;
        break;
      }
      continue;
    }
    pos.push(p);
  }
  return { tabela, pos, ns, todosNs, esperando, depoisDoTraco };
}

function completarKubectl(palavras, atual, ctxBase) {
  const lido = lerKubectl(palavras);
  const ctx = { ...ctxBase, ns: lido.todosNs ? null : lido.ns ?? ctxBase.cluster?.contexto.namespace ?? 'default' };
  if (lido.depoisDoTraco) return []; // o comando do contêiner (exec ... -- sh): o Tab não sabe o que tem lá dentro
  if (!lido.cmd && !lido.esperando) {
    if (atual.startsWith('-')) return flagsParaTab(Object.entries(FLAGS_GLOBAIS).filter(([n]) => n !== 'help'), atual);
    return filtrar(Object.keys(FLAGS_DOS_COMANDOS).sort(), atual).map(fechar);
  }
  const caminho = lido.cmd ? caminhoDoComando(lido.pos, lido.tabela) ?? lido.cmd : '';
  const profundidade = caminho ? caminho.split(' ').length : 0;
  const args = lido.pos.slice(profundidade); // os argumentos depois do (sub)comando
  // o valor de uma flag: -o <Tab>, -n <Tab>, --dry-run=<Tab>
  if (lido.esperando) return completarValor(lido.esperando, caminho, args, ctx, atual).map(fechar);
  const comIgual = atual.match(/^--([\w-]+)=(.*)$/);
  if (comIgual) return completarValor(comIgual[1], caminho, args, ctx, comIgual[2], `--${comIgual[1]}=`).map(fechar);
  const comLetra = atual.match(/^-([a-zA-Z])(.+)$/); // -oy<Tab> → -oyaml
  if (comLetra && !atual.startsWith('--')) {
    const nome = Object.entries(lido.tabela).find(([, d]) => d.curto === comLetra[1])?.[0];
    if (nome && lido.tabela[nome].tipo !== 'bool') return completarValor(nome, caminho, args, ctx, comLetra[2], `-${comLetra[1]}`).map(fechar);
  }
  if (atual.startsWith('-')) {
    const daqui = flagsDoCaminho(caminho, FLAGS_DOS_COMANDOS[lido.cmd]);
    const globais = Object.entries(FLAGS_GLOBAIS).filter(([n]) => n !== 'help' && !daqui.some(([m]) => m === n));
    return flagsParaTab([...daqui, ...globais], atual);
  }
  // o subcomando: create <Tab>, rollout <Tab>, create service <Tab>
  const subs = SUBCOMANDOS_SIMULADOS[caminho];
  if (subs && !args.length) return filtrar(subs, atual).map(fechar);
  return argumentos(caminho, args, atual, ctx).map(fechar);
}

/** As flags para o Tab: `--nome=` (as que levam valor) ou `--nome`; com um `-` só, também as curtas. */
function flagsParaTab(lista, atual) {
  const longas = lista.map(([n, d]) => `--${n}${d.tipo === 'bool' ? '' : '='}`);
  const curtas = atual === '-' ? lista.filter(([, d]) => d.curto).map(([, d]) => `-${d.curto}`) : [];
  return filtrar([...curtas.sort(), ...longas.sort()], atual).map(fechar);
}

/** Os argumentos de cada (sub)comando. */
function argumentos(caminho, args, atual, ctx) {
  const cmd = caminho.split(' ')[0];
  const nomes = (tipo) => filtrar(nomesDe(ctx.cluster, acharRecurso(tipo), ctx.ns), atual);
  if (atual.includes('/') && !['apply', 'kustomize', 'create'].includes(cmd)) return tipoBarraNome(ctx, atual);
  switch (caminho) {
    case 'logs':
    case 'exec':
    case 'port-forward':
    case 'attach':
      return args.length ? [] : nomes('pods');
    case 'cordon':
    case 'uncordon':
    case 'drain':
    case 'top node':
      return args.length ? [] : nomes('nodes');
    case 'top pod':
      return args.length ? [] : nomes('pods');
    case 'explain':
      return args.length ? [] : tipos(atual);
    case 'config use-context':
    case 'config set-context':
      return args.length || !ctx.cluster ? [] : filtrar([ctx.cluster.contexto.nome], atual);
    case 'auth can-i':
      if (!args.length) return filtrar(VERBOS, atual);
      return args.length === 1 ? tipos(atual) : [];
    case 'kustomize':
      return args.length ? [] : filtrar(pastasDe(ctx), atual);
    case 'help':
      return args.length ? [] : filtrar(Object.keys(FLAGS_DOS_COMANDOS).sort(), atual);
    default:
  }
  if (!TIPO_E_NOME.has(caminho)) return [];
  const permitidos = TIPOS_DO_COMANDO[caminho] ?? null;
  const [tipo] = args;
  if (!tipo) {
    const lista = tipos(atual, permitidos);
    return caminho === 'get' && 'all'.startsWith(atual) ? [...lista, 'all'] : lista;
  }
  // set image deploy/web <Tab> → web= (os contêineres do molde)
  if (caminho === 'set image') {
    const o = tipo.includes('/') ? objetoDe(ctx, tipo) : objetoDe(ctx, tipo, args[1]);
    if (o && (tipo.includes('/') || args.length >= 2)) return filtrar([...conteineresDe(o).map((c) => `${c}=`), '*='], atual);
  }
  if (tipo.includes('/') || tipo.includes(',')) return [];
  const r = acharRecurso(tipo);
  if (!r) return [];
  if (caminho === 'taint' || ['scale', 'expose', 'autoscale', 'edit', 'patch'].includes(caminho) || caminho.includes(' ')) {
    if (args.length > 1) return [];
  }
  const ja = new Set(args.slice(1));
  return filtrar(nomesDe(ctx.cluster, r, ctx.ns), atual).filter((n) => !ja.has(n));
}

// ---------- helm ----------
function completarHelm(palavras, atual, ctxBase) {
  const COM_VALOR = new Set(['-n', '--namespace', '--set', '--set-string', '-f', '--values', '--version', '--description', '-o', '--output', '--timeout', '--revision']);
  const pos = [];
  let ns = null;
  let todosNs = false;
  let esperando = null;
  for (const p of palavras) {
    if (esperando) {
      if (['-n', '--namespace'].includes(esperando)) ns = p;
      esperando = null;
    } else if (p.startsWith('-')) {
      if (p.startsWith('--namespace=')) ns = p.slice('--namespace='.length);
      else if (p === '-A' || p === '--all-namespaces') todosNs = true;
      else if (COM_VALOR.has(p)) esperando = p;
    } else pos.push(p);
  }
  const cluster = ctxBase.cluster;
  const nsAtual = todosNs ? null : ns ?? cluster?.contexto.namespace ?? 'default';
  const estado = cluster?.helm ?? { repos: new Map(), releases: new Map() };
  if (esperando) {
    if (['-f', '--values'].includes(esperando)) return filtrar(arquivosDe(ctxBase), atual).map(fechar);
    if (['-n', '--namespace'].includes(esperando)) return filtrar(nomesDe(cluster, acharRecurso('namespaces')), atual).map(fechar);
    return [];
  }
  const [sub, ...args] = pos;
  if (!sub) {
    if (atual.startsWith('-')) return filtrar(['--help', '--namespace=', '--kube-context=', '--kubeconfig='], atual).map(fechar);
    return filtrar(SUBCOMANDOS_HELM[''], atual).map(fechar);
  }
  if (atual.startsWith('-')) return filtrar(FLAGS_HELM[sub] ?? ['--namespace', '--help'], atual).map((f) => (f === '--namespace' ? f : fechar(f)));
  const releases = [...estado.releases.keys()].filter((k) => nsAtual === null || k.startsWith(`${nsAtual}/`)).map((k) => k.split('/')[1]);
  const charts = [...estado.repos.keys()].flatMap((repo) => Object.values(CHARTS).map((c) => `${repo}/${c.nome}`));
  const subs = SUBCOMANDOS_HELM[sub];
  if (subs && !args.length) return filtrar(subs, atual).map(fechar);
  let lista = [];
  switch (sub) {
    case 'install':
    case 'template':
      if (args.length === 1) lista = charts;
      break;
    case 'upgrade':
      lista = args.length === 0 ? releases : args.length === 1 ? charts : [];
      break;
    case 'uninstall':
    case 'delete':
    case 'status':
    case 'history':
    case 'hist':
      lista = releases;
      break;
    case 'rollback':
      if (!args.length) lista = releases;
      break;
    case 'get':
      if (args.length === 1) lista = releases;
      break;
    case 'show':
      if (args.length === 1) lista = charts;
      break;
    case 'search':
      if (args.length === 1) lista = [...estado.repos.keys()];
      break;
    case 'help':
      if (!args.length) lista = SUBCOMANDOS_HELM[''];
      break;
    default:
  }
  return filtrar(lista, atual).map(fechar);
}

// ---------- a linha ----------
const COM_ARQUIVOS = new Set(['cat', 'head', 'tail', 'wc', 'sort', 'grep', 'awk', 'base64', 'ls']);

/**
 * Completa a linha do terminal. → as linhas candidatas inteiras (vazio: nada a completar).
 * opções:
 * - `cluster`: o cluster simulado (os nomes dos objetos, os namespaces, os aliases do aluno, as releases do helm);
 * - `arquivos`: os arquivos do editor ({ nome: texto }), para -f, cat e >;
 * - `comandosExtras`: comandos a mais para a primeira palavra (['ssh', 'kubeadm', 'clear']);
 * - `completadores`: { comando: (palavras, ctx) → [palavras candidatas] } — `palavras` são as palavras do comando,
 *   a primeira é o próprio comando e a última é o pedaço que está sendo completado (pode ser ''). O Tab filtra pelo
 *   pedaço e põe o espaço no fim. Vale também para trocar o de um comando que já existe.
 */
export function completarLinha(linha, { cluster = null, arquivos = {}, comandosExtras = [], completadores = {} } = {}) {
  const { base, atual, palavras: brutas } = cortarLinha(linha);
  const ctx = { cluster, arquivos };
  const aliases = cluster ? aliasesDe(cluster) : new Map();
  // > arquivo, >> arquivo, 2> arquivo
  if (/^\d?>>?$/.test(brutas.at(-1) ?? '') || /^\d?>>?/.test(atual)) {
    const seta = atual.match(/^\d?>>?/)?.[0] ?? '';
    return filtrar(arquivosDe(ctx), atual.slice(seta.length)).map((a) => `${base}${seta}${fechar(a)}`);
  }
  // pula o VAR=valor da frente (KUBE_EDITOR=...)
  const i = brutas.findIndex((p) => !/^[A-Za-z_]\w*=/.test(p));
  if (i < 0) {
    const comandos = [...COMANDOS_DO_SHELL, ...comandosExtras, ...aliases.keys(), ...Object.keys(completadores)].sort();
    return filtrar(comandos, atual).map((c) => `${base}${fechar(c)}`);
  }
  // o alias do aluno (e o k) viram o que eles valem: k get → kubectl get
  let palavras = brutas.slice(i);
  const vistos = new Set();
  while (aliases.has(palavras[0]) && !vistos.has(palavras[0])) {
    vistos.add(palavras[0]);
    palavras = [...aliases.get(palavras[0]).trim().split(/\s+/), ...palavras.slice(1)];
  }
  const [cmd, ...resto] = palavras;
  const programa = cmd === 'k' && !completadores.k ? 'kubectl' : cmd;
  let candidatos;
  if (completadores[programa]) candidatos = filtrar(completadores[programa]([programa, ...resto, atual], ctx) ?? [], atual).map(fechar);
  else if (programa === 'kubectl') candidatos = completarKubectl(resto, atual, ctx);
  else if (programa === 'helm') candidatos = completarHelm(resto, atual, ctx);
  else if (COM_ARQUIVOS.has(programa) && !atual.startsWith('-')) candidatos = filtrar(arquivosDe(ctx), atual).map(fechar);
  else candidatos = [];
  return [...new Set(candidatos)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).map((c) => `${base}${c}`);
}

/** O começo que todas as linhas têm em comum (o que o primeiro Tab já pode escrever). */
export function prefixoComum(linhas) {
  if (!linhas.length) return '';
  return linhas.reduce((a, b) => {
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(0, i);
  });
}

/** As palavras em colunas, como o bash lista as candidatas no segundo Tab (de cima para baixo, depois para o lado). */
export function emColunas(palavras, largura = 80) {
  if (!palavras.length) return '';
  const coluna = Math.max(...palavras.map((p) => p.length)) + 2;
  const quantas = Math.max(1, Math.floor((largura + 2) / coluna));
  const linhas = Math.ceil(palavras.length / quantas);
  const saida = [];
  for (let l = 0; l < linhas; l++) {
    const desta = [];
    for (let c = 0; c * linhas + l < palavras.length; c++) desta.push(palavras[c * linhas + l]);
    saida.push(desta.map((p, i) => (i === desta.length - 1 ? p : p.padEnd(coluna))).join(''));
  }
  return `${saida.join('\n')}\n`;
}

/** A palavra que o Tab mostra na lista de candidatas (o duplo Tab): o que vem depois do começo da palavra atual. */
export function palavraDaCandidata(linha, candidata) {
  const { base } = cortarLinha(linha);
  return candidata.slice(base.length).trimEnd();
}
