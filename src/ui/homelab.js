// A página do Home Lab (#/homelab): o roteiro à esquerda (módulos, o passo da vez, as dicas em degraus, o que falta e a
// fixação de cada módulo), o terminal e o painel das máquinas à direita. O lab (src/homelab/lab.js) é guardado como o
// registro do que você fez, e refeito ao abrir a página. O simulado é outro lab, sem dicas e contra o relógio.
import { Lab } from '../homelab/lab.js';
import { estadoKubelet } from '../homelab/kube.js';
import { containerdRodando, instalado } from '../homelab/linux.js';
import { MODULOS_HOMELAB, SIMULADO } from '../conteudo/homelab.js';
import { criarTerminal } from './terminal.js';
import { completarLinha } from '../k8s/completar.js';
import { ler, gravar, CHAVES, registrarDia } from '../armazenamento.js';
import { hojeLocal } from '../jogo/gamificacao.js';
import { icone } from './icones.js';
import { escapar } from './util.js';
import { idioma, t } from '../i18n.js';

const VMS = ['cp1', 'worker1', 'worker2'];
const PADRAO = () => ({ registro: [], concluidos: {}, dicas: {}, fixacao: {}, aquecimento: {}, simulado: null, recorde: null });

// ---------- o texto no idioma atual ----------
let EN = null;
const carregarIngles = () => (idioma() === 'en' && !EN ? import('../i18n/en/conteudo/homelab.json').then((m) => { EN = m.default; }) : Promise.resolve());
const tr = (id, campo, pt) => (idioma() === 'en' ? EN?.[id]?.[campo] ?? pt : pt);
const trCriterio = (id, c, pt) => (idioma() === 'en' ? EN?.[id]?.criterios?.[c] ?? pt : pt);

/** O próximo passo a fazer e se cada módulo está liberado (o anterior concluído e fixado). */
export function situacao(estado) {
  const modulos = MODULOS_HOMELAB.map((mod, i) => {
    const feitos = mod.passos.filter((p) => estado.concluidos[p.id]).length;
    return { mod, i, feitos, total: mod.passos.length, completo: feitos === mod.passos.length, fixado: !!estado.fixacao[mod.id] };
  });
  for (const m of modulos) m.liberado = m.i === 0 || (modulos[m.i - 1].completo && modulos[m.i - 1].fixado);
  const atual = modulos.find((m) => m.liberado && (!m.completo || !m.fixado));
  const passo = atual?.mod.passos.find((p) => !estado.concluidos[p.id]) ?? null;
  return { modulos, atual, passo, fim: !atual };
}

export function paginaHomelab() {
  return carregarIngles().then(() => (main) => montar(main));
}

function montar(main) {
  const estado = { ...PADRAO(), ...ler(CHAVES.homelab, {}) };
  let modo = 'lab'; // ou 'simulado'
  let lab = new Lab({ registro: estado.registro });
  let aberto = null; // o passo que o aluno escolheu ver (null: o da vez)
  let dicaVista = null;
  let diaMarcado = false;
  const fim = new AbortController();

  main.innerHTML = `
    <section class="homelab">
      <header class="hl-topo">
        <div>
          <p class="sobretitulo">${icone('casa')} ${t('Home Lab · do zero à CKA')}</p>
          <h1 class="pixel">${t('Monte o seu cluster')}</h1>
          <p class="hl-sub">${t('Três VMs vazias, um notebook e você. Nada vem pronto: o lab diz o que fazer e por quê; o como é com você (e com a documentação, como na prova).')}</p>
        </div>
        <div class="hl-acoes" id="hl-acoes"></div>
      </header>
      <div class="hl-corpo">
        <aside class="hl-roteiro" aria-label="${t('Roteiro do lab')}">
          <div id="hl-progresso"></div>
          <ol class="hl-modulos" id="hl-modulos"></ol>
        </aside>
        <div class="hl-meio">
          <article class="hl-passo" id="hl-passo" tabindex="-1"></article>
        </div>
        <div class="hl-direita">
          <div class="hl-maquinas" id="hl-maquinas" aria-label="${t('Estado das máquinas')}"></div>
          <div class="hl-terminal" id="hl-terminal"></div>
        </div>
      </div>
    </section>`;
  const $ = (s) => main.querySelector(s);

  // ---------- guardar ----------
  const salvar = () => {
    if (modo === 'lab') estado.registro = lab.registro;
    else estado.simulado.registro = lab.registro;
    gravar(CHAVES.homelab, estado);
  };

  // ---------- terminal ----------
  const programas = () => Object.keys(lab.programas());
  const caminhos = (palavra) => {
    const m = lab.m;
    const s = lab.sessao;
    const home = s.usuario === 'root' ? '/root' : '/home/aluno';
    const i = palavra.lastIndexOf('/');
    const dirTxt = i >= 0 ? palavra.slice(0, i + 1) : '';
    const dir = dirTxt ? (dirTxt.startsWith('/') ? dirTxt : dirTxt.startsWith('~') ? home + dirTxt.slice(1) : `${s.cwd}/${dirTxt}`) : s.cwd;
    const limpo = dir.replace(/\/+$/, '') || '/';
    const nomes = [...m.arquivos.keys(), ...m.dirs].filter((p) => p.startsWith(limpo === '/' ? '/' : `${limpo}/`) && p !== limpo)
      .map((p) => p.slice((limpo === '/' ? 1 : limpo.length + 1)).split('/')[0]);
    return [...new Set(nomes)].map((n) => `${dirTxt}${n}${m.dirs.has(`${limpo === '/' ? '' : limpo}/${n}`) ? '/' : ''}`);
  };
  const COM_ARQUIVO = new Set(['cat', 'vim', 'vi', 'nano', 'ls', 'cd', 'cp', 'mv', 'rm', 'tee', 'mkdir', 'touch', 'chown', 'chmod', 'sed', 'grep', 'head', 'tail', 'wc', 'less']);
  const SUBS = {
    systemctl: ['status', 'start', 'stop', 'restart', 'enable', 'disable', 'is-active', 'is-enabled', 'daemon-reload', 'list-units'],
    kubeadm: ['init', 'join', 'reset', 'token', 'upgrade', 'certs', 'config', 'version'],
    'apt-get': ['update', 'install', 'upgrade', 'remove'],
    apt: ['update', 'install', 'upgrade', 'remove'],
    'apt-mark': ['hold', 'unhold', 'showhold'],
    etcdctl: ['snapshot', 'member', 'endpoint', 'version'],
    etcdutl: ['snapshot', 'version'],
    crictl: ['ps', 'pods', 'images'],
  };
  const PACOTES = ['containerd', 'kubelet', 'kubeadm', 'kubectl', 'etcd-client', 'cri-tools', 'socat', 'conntrack', 'jq', 'vim', 'kubeadm=1.37.1-1.1', 'kubelet=1.37.1-1.1', 'kubectl=1.37.1-1.1'];
  const completadores = {
    ssh: (ps) => (ps.length === 2 ? VMS : []),
    ping: (ps) => (ps.length === 2 ? VMS : []),
    journalctl: (ps) => (ps.at(-2) === '-u' ? ['kubelet', 'containerd'] : ['-u', '-xeu', '--no-pager']),
    ...Object.fromEntries(Object.entries(SUBS).map(([cmd, subs]) => [cmd, (ps) => [...opcoesDe(cmd, subs, ps), ...(ps.at(-1).startsWith('-') ? ['--help'] : [])]])),
  };
  function opcoesDe(cmd, subs, ps) {
    if (ps.length === 2) return subs;
    if (cmd === 'systemctl') return ['kubelet', 'containerd'];
    if (cmd.startsWith('apt') && ps[1] !== 'update') return cmd === 'apt-mark' ? ['kubelet', 'kubeadm', 'kubectl'] : ['-y', ...PACOTES];
    if (cmd === 'kubeadm' && ps[1] === 'token') return ['create', 'list', '--print-join-command'];
    if (cmd === 'kubeadm' && ps[1] === 'upgrade') return ['plan', 'apply', 'node', 'v1.37.1'];
    if (cmd === 'kubeadm' && ps[1] === 'certs') return ['check-expiration'];
    if (cmd === 'kubeadm' && ps[1] === 'init') return ['--pod-network-cidr=', '--apiserver-advertise-address=', '--kubernetes-version='];
    if (cmd.startsWith('etcd') && ps[1] === 'snapshot') return ps.length === 3 ? ['save', 'restore', 'status'] : ['--endpoints=https://127.0.0.1:2379', '--cacert=', '--cert=', '--key=', '--data-dir='];
    return [];
  }
  function completar(linha) {
    // O sudo (e o VAR=valor) na frente não muda o que se completa: tira, completa e devolve.
    const prefixo = linha.match(/^(\s*(?:sudo\s+(?:-\w+\s+)*)?(?:\w+=\S*\s+)*)/)[1];
    const resto = linha.slice(prefixo.length);
    const ps = resto.split(/\s+/);
    const ultima = ps.at(-1);
    if (ps.length > 1 && (ultima.includes('/') || ultima.startsWith('~') || COM_ARQUIVO.has(ps[0]) || ps.at(-2) === '-f' || ps.at(-2) === '>')) {
      const base = linha.slice(0, linha.length - ultima.length);
      const achados = caminhos(ultima).filter((c) => c.startsWith(ultima));
      if (achados.length) return achados.map((c) => `${base}${c}${c.endsWith('/') || achados.length > 1 ? '' : ' '}`);
    }
    const achados = completarLinha(resto, { cluster: lab.clusterAlcancavel(/\bsudo\b/.test(prefixo)), arquivos: {}, comandosExtras: programas(), completadores }).map((c) => `${prefixo}${c}`);
    // Todo programa do lab entende --help: quem começa uma opção sempre tem pelo menos essa.
    if (!achados.length && ps.length > 1 && ultima.startsWith('-') && '--help'.startsWith(ultima)) return [`${linha.slice(0, linha.length - ultima.length)}--help `];
    return achados;
  }
  function executar(linha) {
    const r = lab.executar(linha);
    salvar();
    if (r.codigo === 0 && !diaMarcado) {
      diaMarcado = true;
      registrarDia(hojeLocal());
    }
    if (r.editar) {
      // Guarda o concluir do lab antes de trocar r.editar: dentro da função nova, r.editar já é ela mesma.
      const { concluir } = r.editar;
      r.editar = { ...r.editar, ajuda: t('Ctrl+S salva e sai (:wq); Esc sai sem salvar (:q!).'), rotulo: t('Editando {arquivo}', { arquivo: r.editar.arquivo }), concluir: (texto) => { const x = concluir(texto); salvar(); conferir(); return x; } };
    }
    setTimeout(conferir);
    return r;
  }
  let terminal = null;
  const novoTerminal = (boasVindas) => {
    terminal = criarTerminal($('#hl-terminal'), { executar, completar, prompt: () => lab.prompt() });
    terminal.escrever(boasVindas, 'term-info');
  };

  // ---------- o painel das máquinas ----------
  function pintarMaquinas() {
    const linhas = VMS.map((nome) => {
      const m = lab.maquinas[nome];
      const k = estadoKubelet(lab, m);
      const node = lab.cluster && lab.apiNoAr() ? lab.cluster.obter('Node', null, nome) : null;
      const pronto = node?.status.conditions.find((x) => x.type === 'Ready')?.status;
      const luz = (ok, rotulo, valor) => `<li class="hl-luz ${ok === null ? 'neutra' : ok ? 'ok' : 'ruim'}"><span class="hl-luz-ponto" aria-hidden="true"></span>${rotulo}: <b>${valor}</b></li>`;
      return `<li class="hl-maquina${lab.sessao.maquina === nome ? ' aqui' : ''}">
        <p class="hl-maquina-nome">${icone('terminal')} ${nome} <span class="nota">${m.ip}</span>${lab.sessao.maquina === nome ? ` <span class="chip">${t('você está aqui')}</span>` : ''}</p>
        <ul class="hl-luzes">
          ${luz(!m.swap, 'swap', m.swap ? t('ligada') : t('desligada'))}
          ${luz(instalado(m, 'containerd') ? containerdRodando(m) : null, 'containerd', !instalado(m, 'containerd') ? t('não instalado') : containerdRodando(m) ? t('rodando') : t('parado'))}
          ${luz(k.existe ? k.ok : null, 'kubelet', !k.existe ? t('não instalado') : k.ok ? t('rodando') : k.ativo ? t('reiniciando') : t('parado'))}
          ${luz(node ? pronto === 'True' : null, 'node', node ? (pronto === 'True' ? 'Ready' : 'NotReady') : t('fora do cluster'))}
        </ul></li>`;
    }).join('');
    const html = `<ul class="hl-lista-maquinas">${linhas}</ul>`;
    if ($('#hl-maquinas').innerHTML !== html) $('#hl-maquinas').innerHTML = html;
  }

  // ---------- o roteiro ----------
  function pintarRoteiro() {
    const s = situacao(estado);
    const total = MODULOS_HOMELAB.reduce((n, m) => n + m.passos.length, 0);
    const feitos = Object.keys(estado.concluidos).filter((id) => MODULOS_HOMELAB.some((m) => m.passos.some((p) => p.id === id))).length;
    $('#hl-progresso').innerHTML = `<p class="hl-progresso-texto">${t('{feitos} de {total} passos', { feitos, total })}</p><progress max="${total}" value="${feitos}" aria-label="${t('Progresso do lab')}"></progress>`;
    $('#hl-modulos').innerHTML = s.modulos.map(({ mod, i, feitos: f, total: tt, completo, fixado, liberado }) => `
      <li class="hl-modulo${s.atual?.mod === mod ? ' atual' : ''}${completo && fixado ? ' feito' : ''}${liberado ? '' : ' trancado'}">
        <p class="hl-modulo-titulo">${liberado ? (completo && fixado ? icone('certo') : `<span class="hl-num">${i}</span>`) : icone('cadeado')} ${escapar(tr(mod.id, 'titulo', mod.titulo))}</p>
        ${liberado ? `<ol class="hl-passos">${mod.passos.map((p) => `<li><button type="button" class="hl-ir${estado.concluidos[p.id] ? ' feito' : ''}${(aberto ?? s.passo?.id) === p.id ? ' aberto' : ''}" data-passo="${p.id}" ${estado.concluidos[p.id] || s.passo?.id === p.id ? '' : 'disabled'}>${estado.concluidos[p.id] ? icone('certo') : ''}${escapar(tr(p.id, 'titulo', p.titulo))}</button></li>`).join('')}
          ${completo ? `<li><button type="button" class="hl-ir${fixado ? ' feito' : ''}${aberto === `fix:${mod.id}` ? ' aberto' : ''}" data-passo="fix:${mod.id}">${fixado ? icone('certo') : icone('cartas')}${t('Fixação')}</button></li>` : ''}</ol>
          <p class="nota hl-modulo-conta">${t('{f} de {t} passos', { f, t: tt })}</p>` : ''}
      </li>`).join('');
  }

  const listaCriterios = (id, criterios, resultados) => `<ul class="hl-criterios">${resultados.map((r) => `<li class="${r.ok ? 'ok' : 'falta'}">${icone(r.ok ? 'certo' : 'alvo')} ${escapar(trCriterio(id, r.c, criterios[r.c]).replace('{m}', r.m ?? ''))}</li>`).join('')}</ul>`;

  function pintarPasso() {
    const s = situacao(estado);
    const alvo = $('#hl-passo');
    if (modo === 'simulado') return pintarSimulado(alvo);
    if (s.fim && !aberto) {
      alvo.innerHTML = `<p class="sobretitulo">${icone('lacre')} ${t('Lab concluído')}</p><h2>${t('Você montou, operou, atualizou e consertou um cluster kubeadm.')}</h2>
        <p>${t('Agora prove para você mesmo: o simulado pede tudo de novo, sem dica e contra o relógio.')}</p>
        <p><button type="button" class="botao" data-acao="simulado">${icone('relogio')} ${t('Começar o simulado')}</button></p>`;
      return;
    }
    const id = aberto ?? (s.atual && s.atual.completo ? `fix:${s.atual.mod.id}` : s.passo?.id);
    if (id?.startsWith('fix:')) return pintarFixacao(alvo, MODULOS_HOMELAB.find((m) => m.id === id.slice(4)));
    const mod = MODULOS_HOMELAB.find((m) => m.passos.some((p) => p.id === id));
    const passo = mod.passos.find((p) => p.id === id);
    // O defeito plantado entra quando o passo abre (uma vez só).
    if (passo.falha && !estado.concluidos[passo.id] && !lab.fatos.has(`falha:${passo.falha}`) && lab.cluster) {
      lab.processar({ f: passo.falha });
      salvar();
    }
    const nDicas = estado.dicas[passo.id] ?? 0;
    const dicas = tr(passo.id, 'dicas', passo.dicas);
    const feito = !!estado.concluidos[passo.id];
    const iModulo = MODULOS_HOMELAB.indexOf(mod);
    const aquecer = !feito && iModulo >= 2 && mod.passos[0] === passo && !estado.aquecimento[mod.id];
    alvo.innerHTML = `
      <p class="sobretitulo">${t('Módulo {n}', { n: iModulo })} · ${escapar(tr(mod.id, 'titulo', mod.titulo))}</p>
      <h2>${escapar(tr(passo.id, 'titulo', passo.titulo))}${feito ? ` <span class="chip chip-ok">${icone('certo')} ${t('feito')}</span>` : ''}</h2>
      ${aquecer ? aquecimento(mod, iModulo) : ''}
      <div class="hl-bloco hl-objetivo"><h3>${icone('alvo')} ${t('Objetivo')}</h3>${tr(passo.id, 'objetivo', passo.objetivo)}</div>
      ${passo.pergunta ? perguntaHtml(passo) : `<div class="hl-bloco"><h3>${icone('lista')} ${t('O lab confere')}</h3><div id="hl-criterios" aria-live="polite">${listaCriterios(passo.id, passo.criterios, passo.verificar(lab))}</div></div>`}
      <details class="hl-bloco"><summary>${icone('lampada')} ${t('Por quê?')}</summary>${tr(passo.id, 'porque', passo.porque)}</details>
      <details class="hl-bloco"><summary>${icone('raio')} ${t('Na prova CKA')}</summary>${tr(passo.id, 'cka', passo.cka)}</details>
      ${passo.docs.length ? `<p class="hl-docs">${icone('livro')} ${t('Documentação (a mesma que a prova deixa abrir)')}: ${passo.docs.map((d) => `<a href="${d.url}" target="_blank" rel="noopener">${escapar(d.titulo)}</a>`).join(' · ')}</p>` : ''}
      <div class="hl-bloco hl-dicas">
        <h3>${icone('lampada')} ${t('Dicas')}</h3>
        ${nDicas ? `<ol>${dicas.slice(0, nDicas).map((d, i) => `<li class="${i === 2 ? 'hl-dica-final' : ''}"${dicaVista === i ? ' tabindex="-1" data-nova' : ''}>${i === 2 ? `<b>${t('O comando')}:</b> ` : ''}${d}</li>`).join('')}</ol>` : `<p class="nota">${t('Tente primeiro sozinho: errar e ler a mensagem de erro é como se aprende. As dicas vêm em degraus (a ideia, onde procurar, o comando).')}</p>`}
        ${nDicas < 3 ? `<button type="button" data-acao="dica">${icone('lampada')} ${nDicas === 0 ? t('Quero uma dica') : nDicas === 1 ? t('Mais uma dica') : t('Me mostre o comando')} (${nDicas + 1}/3)</button>` : ''}
      </div>
      ${feito ? `<p class="hl-feito" role="status">${icone('certo')} ${t('Passo concluído.')} <button type="button" class="botao" data-acao="seguir">${t('Continuar')} ${icone('seguir')}</button></p>` : ''}`;
    if (dicaVista !== null) {
      alvo.querySelector('[data-nova]')?.focus();
      dicaVista = null;
    }
  }

  function aquecimento(mod, i) {
    // Uma pergunta de um módulo anterior, antes de começar o novo: lembrar de novo é o que fixa.
    const anterior = MODULOS_HOMELAB[i - 2]; // de dois módulos atrás: espaçado o bastante para custar lembrar
    const q = (anterior.fixacao ?? [])[i % anterior.fixacao.length];
    if (!q) return '';
    const qi = anterior.fixacao.indexOf(q);
    const tq = tr(anterior.id, 'fixacao', anterior.fixacao)[qi];
    return `<form class="hl-bloco hl-aquecimento" data-aquecimento="${mod.id}">
      <h3>${icone('cartas')} ${t('Aquecimento: lembra do módulo {n}?', { n: MODULOS_HOMELAB.indexOf(anterior) })}</h3>
      ${opcoesHtml(`aq-${mod.id}`, tq)}
      <p><button type="submit">${t('Responder')}</button> <button type="button" class="link" data-acao="pular-aquecimento">${t('Pular')}</button></p>
      <p class="hl-explicacao" aria-live="polite"></p></form>`;
  }

  // As alternativas embaralhadas de um jeito fixo (a primeira do conteúdo é a certa).
  const ordem = (n, semente) => [...Array(n).keys()].sort((a, b) => ((a * 7 + semente) % n) - ((b * 7 + semente) % n));
  function opcoesHtml(nome, q) {
    const sem = nome.length;
    return `<fieldset><legend>${escapar(q.pergunta ?? q.enunciado)}</legend>${ordem(q.opcoes.length, sem).map((i) => `<label class="hl-opcao"><input type="radio" name="${nome}" value="${i}" required> ${escapar(q.opcoes[i][0])}</label>`).join('')}</fieldset>`;
  }
  const perguntaHtml = (passo) => {
    const q = { ...passo.pergunta, enunciado: tr(passo.id, 'enunciado', passo.pergunta.enunciado), opcoes: tr(passo.id, 'opcoes', passo.pergunta.opcoes) };
    return `<form class="hl-bloco hl-pergunta" data-pergunta="${passo.id}"><h3>${icone('cartas')} ${t('Responda')}</h3>${opcoesHtml(`p-${passo.id}`, q)}
      <p><button type="submit" class="botao">${t('Responder')}</button></p><p class="hl-explicacao" aria-live="polite"></p></form>`;
  };

  function pintarFixacao(alvo, mod) {
    const qs = tr(mod.id, 'fixacao', mod.fixacao);
    alvo.innerHTML = `<p class="sobretitulo">${icone('cartas')} ${t('Fixação')} · ${escapar(tr(mod.id, 'titulo', mod.titulo))}</p>
      <h2>${t('Antes de seguir: explique para você mesmo')}</h2>
      <p class="nota">${t('Lembrar o porquê, sem olhar, é o que faz o conhecimento ficar. Acerte todas para liberar o próximo módulo (errar não custa nada: leia a explicação e tente de novo).')}</p>
      <form class="hl-fixacao" data-fixacao="${mod.id}">${qs.map((q, i) => `<div class="hl-bloco">${opcoesHtml(`f-${mod.id}-${i}`, q)}<p class="hl-explicacao" data-q="${i}" aria-live="polite"></p></div>`).join('')}
        <p><button type="submit" class="botao">${t('Conferir')}</button></p></form>
      ${estado.fixacao[mod.id] ? `<p class="hl-feito" role="status">${icone('certo')} ${t('Módulo fixado.')} <button type="button" class="botao" data-acao="seguir">${t('Continuar')} ${icone('seguir')}</button></p>` : ''}`;
  }

  // ---------- o simulado ----------
  const tempo = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  function pintarSimulado(alvo) {
    const sim = estado.simulado;
    const resultados = SIMULADO.verificar(lab);
    const pronto = resultados.every((r) => r.ok);
    if (pronto && !sim.fim) {
      sim.fim = true;
      if (!estado.recorde || sim.segundos < estado.recorde) estado.recorde = sim.segundos;
      salvar();
    }
    alvo.innerHTML = `<p class="sobretitulo">${icone('relogio')} ${t('Simulado')} · <span class="hl-cronometro">${tempo(sim.segundos)}</span>${estado.recorde ? ` · ${t('recorde {tempo}', { tempo: tempo(estado.recorde) })}` : ''}</p>
      <h2>${escapar(tr(SIMULADO.id, 'titulo', SIMULADO.titulo))}</h2>
      <div class="hl-bloco hl-objetivo">${tr(SIMULADO.id, 'objetivo', SIMULADO.objetivo)}</div>
      <div class="hl-bloco"><h3>${icone('lista')} ${t('O lab confere')}</h3><div id="hl-criterios" aria-live="polite">${listaCriterios(SIMULADO.id, SIMULADO.criterios, resultados)}</div></div>
      ${pronto ? `<p class="hl-feito" role="status">${icone('lacre')} ${t('Cluster entregue em {tempo}. Na prova, montar um cluster costuma valer uma questão inteira: quanto mais automático, mais tempo sobra.', { tempo: tempo(sim.segundos) })}</p>` : ''}
      <p class="hl-docs">${icone('livro')} <a href="https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/install-kubeadm/" target="_blank" rel="noopener">Installing kubeadm</a> · <a href="https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/" target="_blank" rel="noopener">Creating a cluster with kubeadm</a></p>`;
  }

  function pintarAcoes() {
    const s = situacao(estado);
    const simuladoLiberado = s.modulos[6]?.completo || estado.simulado;
    $('#hl-acoes').innerHTML = modo === 'lab'
      ? `${simuladoLiberado ? `<button type="button" data-acao="simulado">${icone('relogio')} ${estado.simulado && !estado.simulado.fim ? t('Voltar ao simulado') : t('Simulado (sem dicas)')}</button>` : `<button type="button" disabled title="${t('Libera quando o cluster estiver montado (módulo 6)')}">${icone('cadeado')} ${t('Simulado (sem dicas)')}</button>`}
         <button type="button" data-acao="recomecar">${icone('reiniciar')} ${t('Recomeçar o lab')}</button>`
      : `<button type="button" data-acao="voltar-lab">${icone('voltar')} ${t('Voltar ao meu lab')}</button>
         <button type="button" data-acao="novo-simulado">${icone('reiniciar')} ${t('Simulado do zero')}</button>`;
  }

  function pintarTudo() {
    pintarAcoes();
    pintarRoteiro();
    pintarPasso();
    pintarMaquinas();
  }

  // ---------- conferir o passo da vez ----------
  function conferir() {
    if (!main.isConnected) return;
    pintarMaquinas();
    if (modo === 'simulado') {
      const crit = $('#hl-criterios');
      const html = listaCriterios(SIMULADO.id, SIMULADO.criterios, SIMULADO.verificar(lab));
      if (!estado.simulado.fim && SIMULADO.verificar(lab).every((r) => r.ok)) pintarPasso();
      else if (crit && crit.innerHTML !== html) crit.innerHTML = html;
      return;
    }
    const s = situacao(estado);
    const passo = s.passo;
    if (!passo || passo.pergunta) return;
    const resultados = passo.verificar(lab);
    if (resultados.every((r) => r.ok)) {
      estado.concluidos[passo.id] = hojeLocal();
      salvar();
      terminal.escrever(`✔ ${t('Passo concluído: {passo}', { passo: tr(passo.id, 'titulo', passo.titulo) })}`, 'term-info');
      aberto = passo.id;
      pintarTudo();
      return;
    }
    if ((aberto ?? passo.id) === passo.id) {
      const crit = $('#hl-criterios');
      const html = listaCriterios(passo.id, passo.criterios, resultados);
      if (crit && crit.innerHTML !== html) crit.innerHTML = html;
    }
  }

  // ---------- eventos ----------
  main.addEventListener('click', (e) => {
    const ir = e.target.closest('[data-passo]');
    if (ir) {
      aberto = ir.dataset.passo;
      pintarRoteiro();
      pintarPasso();
      $('#hl-passo').focus();
      return;
    }
    const acao = e.target.closest('[data-acao]')?.dataset.acao;
    if (!acao) return;
    const s = situacao(estado);
    if (acao === 'dica') {
      const id = aberto ?? s.passo?.id;
      dicaVista = estado.dicas[id] ?? 0;
      estado.dicas[id] = dicaVista + 1;
      salvar();
      pintarPasso();
    } else if (acao === 'seguir') {
      aberto = null;
      pintarTudo();
      $('#hl-passo').focus();
    } else if (acao === 'pular-aquecimento') {
      estado.aquecimento[s.atual.mod.id] = true;
      salvar();
      pintarPasso();
    } else if (acao === 'recomecar') {
      if (!confirm(t('Recomeçar apaga as máquinas e o cluster do lab (os passos concluídos continuam marcados). Continuar?'))) return;
      estado.registro = [];
      lab = new Lab();
      salvar();
      novoTerminal(t('Lab novo: três VMs vazias esperando por você. Digite help para ver os comandos.'));
      pintarTudo();
    } else if (acao === 'simulado' || acao === 'novo-simulado') {
      if (acao === 'novo-simulado' || !estado.simulado || estado.simulado.fim) estado.simulado = { registro: [], segundos: 0, fim: false };
      salvar();
      modo = 'simulado';
      lab = new Lab({ registro: estado.simulado.registro });
      novoTerminal(t('Simulado: VMs vazias, sem dicas. O relógio corre enquanto esta aba está aberta. Boa prova!'));
      pintarTudo();
    } else if (acao === 'voltar-lab') {
      salvar();
      modo = 'lab';
      lab = new Lab({ registro: estado.registro });
      novoTerminal(t('De volta ao seu lab, como você deixou.'));
      pintarTudo();
    }
  }, { signal: fim.signal });

  main.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;
    const escolha = (nome) => Number(form.querySelector(`input[name="${nome}"]:checked`)?.value);
    if (form.dataset.pergunta) {
      const passo = MODULOS_HOMELAB.flatMap((m) => m.passos).find((p) => p.id === form.dataset.pergunta);
      const i = escolha(`p-${passo.id}`);
      const opcoes = tr(passo.id, 'opcoes', passo.pergunta.opcoes);
      const certo = i === 0;
      form.querySelector('.hl-explicacao').innerHTML = `${icone(certo ? 'certo' : 'fechar')} ${escapar(opcoes[i][1])}`;
      form.querySelector('.hl-explicacao').className = `hl-explicacao ${certo ? 'ok' : 'falta'}`;
      if (certo && !estado.concluidos[passo.id]) {
        estado.concluidos[passo.id] = hojeLocal();
        salvar();
        aberto = passo.id;
        setTimeout(() => { pintarRoteiro(); form.insertAdjacentHTML('afterend', `<p class="hl-feito" role="status">${icone('certo')} ${t('Passo concluído.')} <button type="button" class="botao" data-acao="seguir">${t('Continuar')} ${icone('seguir')}</button></p>`); }, 0);
      }
    } else if (form.dataset.fixacao) {
      const mod = MODULOS_HOMELAB.find((m) => m.id === form.dataset.fixacao);
      const qs = tr(mod.id, 'fixacao', mod.fixacao);
      let acertos = 0;
      qs.forEach((q, i) => {
        const x = escolha(`f-${mod.id}-${i}`);
        const p = form.querySelector(`[data-q="${i}"]`);
        if (Number.isNaN(x)) {
          p.className = 'hl-explicacao falta';
          p.textContent = t('Escolha uma resposta.');
          return;
        }
        if (x === 0) acertos++;
        p.className = `hl-explicacao ${x === 0 ? 'ok' : 'falta'}`;
        p.innerHTML = `${icone(x === 0 ? 'certo' : 'fechar')} ${escapar(q.opcoes[x][1])}`;
      });
      if (acertos === qs.length && !estado.fixacao[mod.id]) {
        estado.fixacao[mod.id] = hojeLocal();
        salvar();
        pintarRoteiro();
        pintarAcoes();
        form.insertAdjacentHTML('afterend', `<p class="hl-feito" role="status">${icone('certo')} ${t('Módulo fixado.')} <button type="button" class="botao" data-acao="seguir">${t('Continuar')} ${icone('seguir')}</button></p>`);
      }
    } else if (form.dataset.aquecimento) {
      const i = escolha(`aq-${form.dataset.aquecimento}`);
      const mod = MODULOS_HOMELAB.find((m) => m.id === form.dataset.aquecimento);
      const iMod = MODULOS_HOMELAB.indexOf(mod);
      const anterior = MODULOS_HOMELAB[iMod - 2];
      const q = tr(anterior.id, 'fixacao', anterior.fixacao)[iMod % anterior.fixacao.length];
      const p = form.querySelector('.hl-explicacao');
      p.className = `hl-explicacao ${i === 0 ? 'ok' : 'falta'}`;
      p.innerHTML = `${icone(i === 0 ? 'certo' : 'fechar')} ${escapar(q.opcoes[i][1])}`;
      if (i === 0) {
        estado.aquecimento[mod.id] = true;
        salvar();
      }
    }
  }, { signal: fim.signal });

  // ---------- relógio: 1 segundo do lab por segundo de verdade ----------
  let travado = false;
  let ultimoSalvo = 0;
  const relogio = setInterval(() => {
    if (document.hidden || travado || !main.isConnected) return;
    travado = true;
    try {
      lab.avancar(1000);
      if (modo === 'simulado' && !estado.simulado.fim) {
        estado.simulado.segundos++;
        const c = $('.hl-cronometro');
        if (c) c.textContent = tempo(estado.simulado.segundos);
      }
      if (Date.now() - ultimoSalvo > 10_000) {
        ultimoSalvo = Date.now();
        salvar();
      }
      conferir();
    } catch (erro) {
      console.error(erro);
    }
    travado = false;
  }, 1000);

  novoTerminal(estado.registro.length ? t('Seu lab continua como você deixou. Digite help para ver os comandos.') : t('Bem-vindo ao seu home lab. Você está no notebook; as VMs cp1, worker1 e worker2 estão na rede, vazias. Digite help para ver os comandos.'));
  pintarTudo();
  return {
    destruir() {
      clearInterval(relogio);
      salvar();
      fim.abort();
    },
  };
}
