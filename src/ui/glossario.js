import { NIVEIS } from '../conteudo/indice.js';
import { CONSULTAS_GLOSSARIO } from '../conteudo/consultas-glossario.js';
import { idioma, t } from '../i18n.js';
import { icone } from './icones.js';
import { escapar } from './util.js';

const PALAVRAS_COMUNS = new Set('a as ao aos o os da das de do dos em no na nos nas pra para um uma e que qual quais como eu meu minha quero pode posso comando how what which do to in on the and of at for is i my can command'.split(' '));
const COMANDO_SEM_RECURSO = new Set(['logs', 'apply', 'explain']);
const normalizar = (texto) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const indexar = ({ principais, exemplos, descricao }) => [
  [principais, 6], [exemplos, 3], [descricao, 1],
].map(([textos, peso]) => {
  const frases = textos.map(normalizar);
  return { frases, palavras: [...new Set(frases.flatMap((s) => s.split(' ')))], peso };
});

function pontuar(indice, { frase, tokens }) {
  let pontos = 0;
  for (const token of tokens) {
    const peso = indice.find(({ palavras }) => palavras.some((p) => p === token || (token.length >= 3 && p.startsWith(token))))?.peso;
    if (!peso) return 0;
    pontos += peso;
  }
  for (const campo of indice) {
    if (campo.frases.includes(frase)) pontos += campo.peso * 10;
    else if (campo.frases.some((s) => ` ${s} `.includes(` ${frase} `))) pontos += campo.peso * 2;
  }
  return pontos;
}

// Ao colar um comando, o nome do recurso e do namespace do aluno pode ser diferente do exemplo.
function pontuarComando(comando, frase) {
  if (!comando || !frase.startsWith('kubectl ')) return 0;
  const digitado = frase.split(' ');
  const exemplo = normalizar(comando).split(' ');
  const tamanho = COMANDO_SEM_RECURSO.has(exemplo[1]) ? 2 : 3;
  if (digitado.length < tamanho || !exemplo.slice(0, tamanho).every((p, i) => p === digitado[i])) return 0;
  return 1 + exemplo.slice(tamanho).filter((p) => digitado.includes(p)).length;
}

const filtrar = (registros, busca, nivel) => registros
  .filter((x) => !nivel || String(x.nivel) === nivel)
  .map((x) => [x, busca.frase ? pontuar(x.indice, busca) || pontuarComando(x.comando, busca.frase) : 1])
  .filter(([, pontos]) => pontos > 0)
  .sort((a, b) => b[1] - a[1])
  .map(([x]) => x);

const linkTrilha = (item, rotulo) => `<a class="link-seta" href="#/ex/${escapar(item)}">${rotulo} ${icone('seguir')}</a>`;

function cartaoTermo(g) {
  return `<article class="termo" id="termo-${g.id}">
    <h3>${escapar(g.termo)}</h3>
    <p>${escapar(g.definicao)}</p>
    ${g.exemplo ? `<pre><code>${escapar(g.exemplo)}</code></pre>` : ''}
    ${linkTrilha(g.item, t('Ver na trilha'))}
    <details class="glossario-analogia">
      <summary>${t('Comparação com a vida real')}</summary>
      <p>${escapar(g.vidaReal)}</p>
      <p><b>${t('Limite da comparação')}</b><br>${escapar(g.limite)}</p>
    </details>
  </article>`;
}

function cartaoConsulta(g) {
  return `<article class="consulta-glossario">
    <h3>${escapar(g.titulo)}</h3>
    <p>${escapar(g.uso)}</p>
    <pre><code>${escapar(g.comando)}</code></pre>
    <div class="consulta-acoes"><button type="button" class="link-botao" data-copiar-comando aria-label="${t('Copiar comando de {titulo}', { titulo: escapar(g.titulo) })}">${t('Copiar comando')}</button>
      ${linkTrilha(g.item, g.exercicio ? t('Praticar na trilha') : t('Ver na trilha'))}</div>
    <p><b>${t('O que observar')}</b><br>${escapar(g.observar)}</p>
    <p role="status" class="nota consulta-copia"></p>
  </article>`;
}

// Voltar da trilha ou trocar o idioma conserva a consulta atual dentro da aba.
let texto = '';
let nivel = '';

export async function paginaGlossario(referencia) {
  const { GLOSSARIO, acharItem } = await import('../conteudo/index.js');
  const [termoPedido, origem] = referencia?.split('/') ?? [];
  const quiz = acharItem(origem);
  const voltar = quiz?.tipo === 'quiz' && quiz.referencia === termoPedido;
  return (main) => {
    const termos = GLOSSARIO.map((g) => ({
      ...g,
      indice: indexar({
        principais: [g.id, g.termo, g._pt?.termo ?? g.termo],
        exemplos: [g.exemplo ?? ''],
        descricao: [g.definicao, g.vidaReal],
      }),
    }));
    const porId = new Map(termos.map((g) => [g.id, g]));
    const consultas = CONSULTAS_GLOSSARIO.map((g, id) => {
      const [titulo, , uso, observar] = g[idioma()];
      const termo = porId.get(g.termo);
      return {
        ...g, id, titulo, uso, observar, nivel: termo.nivel, item: g.exercicio ?? termo.item,
        indice: indexar({ principais: [g.pt[0], g.pt[1], g.en[0], g.en[1]], exemplos: [g.comando], descricao: [uso, observar] }),
      };
    });
    const niveis = NIVEIS.filter((n) => termos.some((g) => g.nivel === n.numero));
    main.innerHTML = `
      ${voltar ? `<p class="migalhas"><a href="#/ex/${escapar(quiz.id)}">${icone('voltar')} ${t('Voltar ao quiz')}</a></p>` : ''}
      <p class="sobretitulo">${t('Referência')}</p>
      <h1 class="pixel">${t('Glossário')}</h1>
      <p>${t('Busque um conceito, um comando ou um sintoma do Kubernetes.')}</p>
      <div class="glossario-barra">
        <div class="campo-busca">${icone('busca')}<label for="busca-glossario" class="visualmente-oculto">${t('Buscar')}</label>
          <input id="busca-glossario" type="search" placeholder="${t('Ex.: ver logs, Pending, matchLabels')}" autocomplete="off"></div>
        <div class="glossario-filtro">
          <label for="assunto-glossario">${t('Assunto')}</label>
          <select id="assunto-glossario"><option value="">${t('Todos os assuntos')}</option>
            ${niveis.map((n) => `<option value="${n.numero}">${escapar(n.titulo)}</option>`).join('')}
          </select>
          <button type="button" class="link-botao" data-limpar>${t('Limpar busca')}</button>
        </div>
        <div class="glossario-atalhos" aria-label="${t('Buscas rápidas')}" role="group">
          ${consultas.slice(0, 6).map((g) => `<button type="button" data-consulta="${g.id}">${escapar(g.titulo)}</button>`).join('')}
        </div>
      </div>
      <p class="nota" role="status" id="glossario-total"></p>
      <div id="glossario-resultados"></div>`;
    const busca = main.querySelector('#busca-glossario');
    const assunto = main.querySelector('#assunto-glossario');
    const limpar = main.querySelector('[data-limpar]');
    const total = main.querySelector('#glossario-total');
    const resultados = main.querySelector('#glossario-resultados');
    const atalhos = main.querySelector('.glossario-atalhos');
    busca.value = referencia ? porId.get(termoPedido)?.termo ?? termoPedido : texto;
    assunto.value = referencia ? '' : nivel;

    const mostrar = () => {
      const consulta = busca.value;
      const filtro = assunto.value;
      if (!referencia) {
        texto = consulta;
        nivel = filtro;
      }
      const frase = normalizar(consulta);
      const todas = frase.split(' ').filter(Boolean);
      const relevantes = todas.filter((x) => !PALAVRAS_COMUNS.has(x));
      const tokens = [...new Set(relevantes.length ? relevantes : todas)];
      const encontrados = filtrar(frase || filtro ? [...consultas, ...termos] : termos, { frase, tokens }, filtro);
      const achados = encontrados.filter((g) => !g.comando);
      const guias = encontrados.filter((g) => g.comando);
      limpar.hidden = !consulta && !filtro;
      atalhos.hidden = Boolean(frase || filtro);
      const contagens = [];
      if (guias.length) contagens.push(t(guias.length === 1 ? '{n} guia' : '{n} guias', { n: guias.length }));
      if (achados.length || !guias.length) contagens.push(t(achados.length === 1 ? '{n} termo' : '{n} termos', { n: achados.length }));
      total.textContent = contagens.join(' · ');
      if (!achados.length && !guias.length) {
        resultados.innerHTML = `<p>${t('Nenhum resultado. Tente um termo, um comando curto ou o nome do erro.')}</p>
          ${filtro ? `<button type="button" data-todos>${t('Buscar em todos os assuntos')}</button>` : ''}`;
        return;
      }
      const lista = (titulo, html) => `<section class="grupo-glossario"><h2 tabindex="-1">${titulo}</h2><div class="grade-termos">${html}</div></section>`;
      if (frase) {
        resultados.innerHTML = lista(t('Resultados da busca'), encontrados.map((g) => g.comando ? cartaoConsulta(g) : cartaoTermo(g)).join(''));
        return;
      }
      const comandos = guias.length ? lista(t('Comandos e diagnósticos'), guias.map(cartaoConsulta).join('')) : '';
      const definicoes = niveis.filter((n) => achados.some((g) => g.nivel === n.numero)).map((n) => lista(
        `<span aria-hidden="true">${n.icone}</span> ${escapar(n.titulo)}`,
        achados.filter((g) => g.nivel === n.numero).map(cartaoTermo).join(''),
      )).join('');
      resultados.innerHTML = comandos + definicoes;
    };
    const barra = main.querySelector('.glossario-barra');
    barra.addEventListener('click', (e) => {
      const atalho = e.target.closest('[data-consulta]');
      if (atalho) {
        busca.value = consultas[Number(atalho.dataset.consulta)].titulo;
        assunto.value = '';
      } else if (e.target.closest('[data-limpar]')) {
        busca.value = assunto.value = '';
      } else {
        return;
      }
      mostrar();
      (atalho ? resultados.querySelector('h2') ?? busca : busca).focus();
    });
    busca.addEventListener('input', mostrar);
    busca.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) resultados.querySelector('h2')?.focus();
    });
    assunto.addEventListener('change', mostrar);
    resultados.addEventListener('click', async (e) => {
      if (e.target.closest('[data-todos]')) {
        assunto.value = '';
        mostrar();
        busca.focus();
        return;
      }
      const botao = e.target.closest('[data-copiar-comando]');
      if (!botao) return;
      const cartao = botao.closest('.consulta-glossario');
      const estado = cartao.querySelector('.consulta-copia');
      try {
        await navigator.clipboard.writeText(cartao.querySelector('code').textContent);
        estado.textContent = t('Comando copiado.');
      } catch {
        estado.textContent = t('Não deu para copiar. Selecione o comando e copie manualmente.');
      }
    });
    mostrar();
    return {};
  };
}
