// O terminal: digita uma linha, mostra a saída, guarda o histórico (↑/↓), completa com Tab, acompanha -w e -f
// (as linhas novas chegam a cada tique do relógio), vira o shell do contêiner no `exec -it` e abre o editor do
// `kubectl edit` (um diálogo com o arquivo temporário: salvar e sair, ou sair sem salvar).
import { escapar } from './util.js';
import { icone } from './icones.js';
import { criarEditor } from './editor.js';
import { t } from '../i18n.js';

const PROMPT = 'aluno@kube-learn:~$';
const MAX_LINHAS = 1500;

/**
 * opções: executar(linha) → { saida, codigo, observar?, sessao?, editar?, caixas? }; completar(linha) → [opções].
 * `editar` (o kubectl edit): { titulo, arquivo, texto, concluir(texto) → outro resultado como este }.
 */
export function criarTerminal(raiz, { executar, completar }) {
  raiz.classList.add('terminal');
  raiz.innerHTML = `
    <div class="term-saida" role="log" aria-live="polite" aria-label="${t('Saída do terminal')}"></div>
    <form class="term-linha">
      <label class="term-prompt" for="term-entrada">${PROMPT}</label>
      <input id="term-entrada" class="term-entrada" autocomplete="off" autocapitalize="off" spellcheck="false"
        aria-describedby="term-ajuda">
    </form>
    <p id="term-ajuda" class="term-ajuda">${t('↑/↓ histórico · Tab completa · Ctrl+C para · Ctrl+L limpa')}</p>`;
  const saida = raiz.querySelector('.term-saida');
  const entrada = raiz.querySelector('input');
  const rotulo = raiz.querySelector('.term-prompt');
  const historico = [];
  const historicoDaSessao = []; // o shell do contêiner tem o seu: o ↑ lá dentro não traz um comando do host
  let posicao = 0;
  let observador = null;
  let sessao = null;
  const promptAtual = () => (sessao ? sessao.prompt : `${PROMPT} `);
  const lista = () => (sessao ? historicoDaSessao : historico);

  const rolar = () => {
    while (saida.childElementCount > MAX_LINHAS) saida.firstElementChild.remove();
    saida.scrollTop = saida.scrollHeight;
  };
  const escrever = (texto, classe = '') => {
    if (!texto) return;
    const pre = document.createElement('pre');
    pre.className = classe;
    pre.textContent = texto.replace(/\n$/, '');
    saida.append(pre);
    rolar();
  };
  const caixa = (c) => {
    const div = document.createElement('div');
    div.className = 'term-caixa';
    div.innerHTML = `<p class="term-caixa-titulo">${icone('lampada')} ${c.titulo}</p><p>${c.texto}</p>${c.vidaReal ? `<p class="term-caixa-vida">${t('Na vida real')}: ${escapar(c.vidaReal)}</p>` : ''}`;
    saida.append(div);
    rolar();
  };
  const pararObservador = () => {
    if (!observador) return;
    observador = null;
    escrever('^C');
  };

  function rodar(linha, { mostrar = true } = {}) {
    pararObservador();
    if (mostrar) escrever(`${promptAtual()}${linha}`, 'term-comando');
    if (!linha.trim()) return null;
    if (sessao) {
      historicoDaSessao.push(linha);
      posicao = historicoDaSessao.length;
      const r = sessao.executar(linha);
      escrever(r.saida);
      if (r.sair) sairDaSessao();
      return r;
    }
    historico.push(linha);
    posicao = historico.length;
    const r = executar(linha);
    if (r.limpar) {
      saida.replaceChildren();
      return r;
    }
    exibir(r);
    return r;
  }

  function sairDaSessao() {
    sessao = null;
    posicao = historico.length;
    rotulo.textContent = PROMPT;
  }

  function exibir(r) {
    for (const p of r.partes ?? [{ texto: r.saida, fluxo: 'out' }]) escrever(p.texto, p.fluxo === 'err' ? 'term-erro' : '');
    for (const c of r.caixas ?? []) caixa(c);
    if (r.observar) observador = r.observar;
    if (r.sessao) {
      sessao = r.sessao;
      historicoDaSessao.length = 0;
      posicao = 0;
      rotulo.textContent = sessao.prompt.trim();
    }
    if (r.editar) editar(r.editar);
  }

  /**
   * O editor do kubectl edit, num diálogo modal (o foco fica nele e volta para a linha do terminal no fim). Salvar e
   * sair (Ctrl+S, o :wq) manda o texto ao kubectl; sair sem salvar (Esc, o :q!) devolve o texto de antes, como o vim.
   */
  function editar(pedido) {
    const d = document.createElement('dialog');
    d.className = 'edicao';
    d.setAttribute('aria-labelledby', 'edicao-titulo');
    d.setAttribute('aria-describedby', 'edicao-ajuda');
    d.innerHTML = `
      <h2 id="edicao-titulo"><code>${escapar(pedido.titulo)}</code></h2>
      <p class="edicao-arquivo">${escapar(pedido.arquivo)}</p>
      <div class="edicao-editor"></div>
      <p id="edicao-ajuda" class="nota">${t('Ctrl+S salva e sai (:wq); Esc sai sem salvar (:q!). As linhas que começam com # são ignoradas.')}</p>
      <p class="edicao-botoes">
        <button type="button" data-acao="sair">${t('Sair sem salvar')} <kbd>:q!</kbd></button>
        <button type="button" class="botao-forte" data-acao="salvar">${t('Salvar e sair')} <kbd>:wq</kbd></button>
      </p>`;
    raiz.append(d);
    let texto = pedido.texto;
    const ed = criarEditor(d.querySelector('.edicao-editor'), { texto, rotulo: t('Arquivo do kubectl edit: {arquivo}', { arquivo: pedido.arquivo }), aoMudar: (novo) => { texto = novo; } });
    const fechar = (salvo) => {
      ed.destruir();
      d.close();
      d.remove();
      entrada.focus();
      exibir(pedido.concluir(salvo ? texto : pedido.texto));
    };
    d.addEventListener('click', (e) => {
      const acao = e.target.closest('[data-acao]')?.dataset.acao;
      if (acao) fechar(acao === 'salvar');
    });
    d.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        fechar(true);
      }
    });
    d.addEventListener('cancel', (e) => { // Esc
      e.preventDefault();
      if (texto === pedido.texto || confirm(t('Sair sem salvar? O que você mudou se perde.'))) fechar(false);
    });
    d.showModal();
    ed.focar();
  }

  raiz.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const linha = entrada.value;
    entrada.value = '';
    rodar(linha);
  });

  entrada.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const h = lista();
      if (!h.length) return;
      e.preventDefault();
      posicao = Math.max(0, Math.min(h.length, posicao + (e.key === 'ArrowUp' ? -1 : 1)));
      entrada.value = h[posicao] ?? '';
    } else if (e.key === 'Tab' && entrada.value.trim() && !sessao) {
      // Com texto, o Tab completa; com a linha vazia, ele segue para o próximo elemento da página.
      const opcoes = completar(entrada.value);
      if (!opcoes.length) return;
      e.preventDefault();
      if (opcoes.length === 1) entrada.value = opcoes[0];
      else {
        const comum = opcoes.reduce((a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); });
        if (comum.length > entrada.value.length) entrada.value = comum;
        else escrever(opcoes.map((o) => o.split(' ').pop()).join('  '));
      }
    } else if (e.key === 'c' && e.ctrlKey && !window.getSelection()?.toString()) {
      e.preventDefault();
      if (observador) pararObservador();
      else {
        escrever(`${promptAtual()}${entrada.value}^C`, 'term-comando');
        entrada.value = '';
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      saida.replaceChildren();
    }
  });

  raiz.addEventListener('click', (e) => {
    if (!window.getSelection()?.toString() && e.target === saida) entrada.focus();
  });

  return {
    rodar,
    escrever,
    focar: () => entrada.focus(),
    /** Um cluster novo (Resetar, Tentar de novo): a tela limpa e o shell do contêiner e o -w do cluster velho fecham. */
    reiniciar() {
      saida.replaceChildren();
      observador = null;
      sairDaSessao();
    },
    /** Chamado a cada tique do relógio: as linhas novas do -w / -f. */
    tique() {
      if (observador) escrever(observador());
    },
    get historico() {
      return historico;
    },
    /** A saída e os comandos continuam na mesma aba. O watch é encerrado quando a missão é desmontada. */
    retrato() {
      return { comandos: [...historico], saida: [...saida.children], observando: !!observador };
    },
    lembrar(retrato) {
      historico.push(...retrato.comandos);
      posicao = historico.length;
      saida.replaceChildren(...retrato.saida);
      rolar();
    },
  };
}
