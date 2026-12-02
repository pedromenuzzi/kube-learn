// A tela da revisão do dia: um cartão por vez, com a explicação depois de responder.
import { NIVEIS } from '../conteudo/index.js';
import { GLOSSARIO } from '../conteudo/glossario.js';
import { calcularJornada, hojeLocal } from '../jogo/gamificacao.js';
import { responder, termosVistos, proximaRevisao } from '../jogo/revisao.js';
import { montarSessao } from '../jogo/cartoes-revisao.js';
import { ler, gravar, CHAVES, registrarDia } from '../armazenamento.js';
import { escapar } from './util.js';
import { icone } from './icones.js';
import { focarMostrando } from './leitura.js';
import { idioma, t } from '../i18n.js';

// 'AAAA-MM-DD' → 21/10/2026 (em inglês, Oct 21, 2026)
const mostrarData = (d) => (idioma() === 'en' ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' }) : d.split('-').reverse().join('/'));

// A sessão do dia fica aqui, fora da página: trocar o idioma (ou sair e voltar) refaz os mesmos cartões, no mesmo ponto.
// { hoje, plano: [id do termo], i (o cartão da vez), acertos, resposta: id da alternativa escolhida | null }
let sessao = null;

/** Depois de responder: a certa com ✓ e "resposta certa", a escolhida errada com ✗ e "sua resposta" (texto, não só cor). */
function marcar(form, c, resposta) {
  form.querySelectorAll('input, button').forEach((el) => { el.disabled = true; });
  // O Responder já fez o seu trabalho: sai da frente, e o Próximo fica logo abaixo das alternativas.
  form.querySelector('[type=submit]').closest('p').hidden = true;
  form.querySelectorAll('.alternativa').forEach((rotulo, k) => {
    const o = c.opcoes[k];
    if (o.id === resposta.id) rotulo.querySelector('input').checked = true;
    const [classe, sinal, texto] = o.certa ? ['certa', '✓', t('resposta certa')] : o.id === resposta.id ? ['errada', '✗', t('sua resposta')] : [];
    if (!classe) return;
    rotulo.classList.add(classe);
    rotulo.insertAdjacentHTML('beforeend', `<span class="resultado-alternativa"><span class="visualmente-oculto">, </span><span aria-hidden="true">${sinal}</span> ${texto}</span>`);
  });
}

export async function paginaRevisao(_parametro, opcoes = {}) {
  const baralho = idioma() === 'en' ? (await import('../i18n/en/conteudo/cartoes-revisao.js')).default : undefined;
  return (main) => {
    const hoje = hojeLocal();
    let estado = ler(CHAVES.revisao, {});
    const termos = termosVistos(GLOSSARIO, calcularJornada(NIVEIS, ler(CHAVES.progresso, {})));
    // A sessão de hoje continua até o fim (e o resumo fica na troca de idioma); acabada, a próxima visita monta outra.
    const acabou = sessao && sessao.i >= sessao.plano.length;
    if (sessao?.hoje !== hoje || (acabou && !opcoes.manter)) sessao = { hoje, plano: null, i: 0, acertos: 0, resposta: null };
    const cartoes = montarSessao({ termos, estado, hoje, plano: sessao.plano, baralho });
    sessao.plano ??= cartoes.map(({ id }) => id);

    const cabecalho = `<p class="sobretitulo">${t('Um pouco por dia')}</p><h1 class="pixel">${t('Revisão do dia')}</h1>
      <p>${t('Cartões com os termos que a trilha já te ensinou. Acertou, o cartão volta daqui a mais dias; errou, volta amanhã. É assim que a memória fixa: pouco por dia, no dia certo.')}</p>`;

    if (!termos.length) {
      main.innerHTML = `${cabecalho}<p class="nota">${t('Ainda não há cartões: cada lição da trilha traz para a revisão os termos que ela ensina.')}</p>
        <p><a class="botao" href="#/trilha">${icone('trilha')} ${t('Ir para a trilha')}</a></p>`;
      return {};
    }
    if (!cartoes.length) {
      const prox = proximaRevisao(estado, termos);
      main.innerHTML = `${cabecalho}<p class="quiz-retorno ok"><b>${t('Tudo revisado por hoje.')}</b> ${prox ? t('Os próximos cartões vencem em {data}.', { data: mostrarData(prox) }) : ''}</p>
        <p><a href="#/glossario">${t('Ver o glossário inteiro')}</a></p>`;
      return {};
    }

    /**
     * A explicação depois de responder (no aria-live), com o botão do próximo cartão logo abaixo do veredito: por
     * longa que seja a explicação, o ✓/✗ das alternativas e o Próximo cabem juntos na tela do celular (e a 200%).
     */
    const mostrarRetorno = (retorno, cartao, resposta) => {
      const certa = cartao.opcoes.find((o) => o.certa);
      const item = GLOSSARIO.find((g) => g.id === cartao.id).item;
      retorno.className = `quiz-retorno ${resposta.certa ? 'ok' : 'falha'}`;
      retorno.innerHTML = `<p class="retorno-veredito"><b>${resposta.certa ? t('Certo!') : t('Não foi dessa vez.')}</b>
          <button type="button" class="botao" data-proximo>${sessao.i + 1 < cartoes.length ? `${t('Próximo cartão')} ${icone('seguir')}` : t('Terminar')}</button></p>
        <p><b>${t('Por que essa é a resposta')}</b><br>${escapar(certa.motivo)}</p>
        ${resposta.certa ? '' : `<p><b>${t('Sobre a sua escolha')}</b><br>${escapar(resposta.motivo)}</p>`}
        <p><a href="#/ex/${escapar(item)}">${t('Rever na trilha')}</a></p>`;
      const proximo = retorno.querySelector('[data-proximo]');
      proximo.addEventListener('click', () => {
        sessao.i++;
        sessao.resposta = null;
        desenhar();
      });
      return proximo;
    };

    const desenhar = () => {
      const { i } = sessao;
      if (i >= cartoes.length) {
        const prox = proximaRevisao(estado, termos);
        main.innerHTML = `${cabecalho}<p class="quiz-retorno ok" role="status"><b>${t('Revisão feita: {acertos} de {total} certos.', { acertos: sessao.acertos, total: cartoes.length })}</b>
          ${sessao.acertos < cartoes.length ? t('Os cartões errados voltam amanhã.') : ''} ${prox ? t('Próxima revisão: {data}.', { data: mostrarData(prox) }) : ''}</p>
          <p><a class="botao" href="#/trilha">${icone('trilha')} ${t('Voltar à trilha')}</a></p>`;
        main.querySelector('.botao').focus();
        return;
      }
      const c = cartoes[i];
      main.innerHTML = `${cabecalho}
        <article class="cartao-revisao">
          <p class="progresso-revisao"><span>${t('Cartão {n} de {total}', { n: i + 1, total: cartoes.length })}</span><span class="barra" aria-hidden="true"><span style="width: ${(i / cartoes.length) * 100}%"></span></span></p>
          <form class="quiz">
            <fieldset><legend>${escapar(c.pergunta)}</legend>
              ${c.opcoes.map((o) => `<label class="alternativa"><input type="radio" name="escolha" value="${o.id}" required> <span>${escapar(o.texto)}</span></label>`).join('')}
            </fieldset>
            <p><button type="submit" class="botao">${icone('certo')} ${t('Responder')}</button></p>
          </form>
          <div class="quiz-retorno" role="status" aria-live="polite"></div>
        </article>`;
      const form = main.querySelector('form');
      const retorno = main.querySelector('.quiz-retorno');
      // Já respondido (a troca de idioma depois de responder): mostra a resposta, sem contar de novo.
      if (sessao.resposta !== null) {
        const resposta = c.opcoes.find((o) => o.id === sessao.resposta);
        marcar(form, c, resposta);
        mostrarRetorno(retorno, c, resposta);
        return;
      }
      // O foco no primeiro rádio, e o cartão (o "Cartão N de 10" e a pergunta) logo abaixo do topo: a página não volta
      // ao começo entre um cartão e outro.
      focarMostrando(form.querySelector('input'), main.querySelector('.cartao-revisao'));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = new FormData(form).get('escolha');
        const escolhida = c.opcoes.find((o) => o.id === id);
        if (!escolhida || sessao.resposta !== null) return;
        sessao.resposta = escolhida.id;
        if (escolhida.certa) sessao.acertos++;
        estado = responder(estado, c.id, escolhida.certa, hoje);
        gravar(CHAVES.revisao, estado);
        registrarDia(hoje);
        dispatchEvent(new Event('kube-learn:progresso')); // o topo conta junto: a aba Revisão e o dia de estudo
        marcar(form, c, escolhida);
        // O foco no Próximo, e da primeira alternativa marcada (o ✓ ou o ✗) para baixo à vista, fora do topo.
        focarMostrando(mostrarRetorno(retorno, c, escolhida), form.querySelector('.alternativa.certa, .alternativa.errada'));
      });
    };
    desenhar();
    return {};
  };
}
