import cartoesPt from '../conteudo/cartoes-revisao.js';
import { criarAleatorio } from '../k8s/aleatorio.js';
import { POR_DIA, termosDeHoje } from './revisao.js';

/** O plano guarda os IDs do glossário. Trocar de idioma refaz as mesmas perguntas e mantém a ordem das opções. */
export function montarSessao({ termos, estado = {}, hoje, max = POR_DIA, plano, baralho = cartoesPt }) {
  const ids = plano ?? termosDeHoje({ termos, estado, hoje, max }).map(({ id }) => id);
  return ids.map((id) => {
    const { pergunta, opcoes } = baralho[id];
    const alternativas = opcoes.map(([texto, motivo], i) => ({ id: String(i), texto, motivo, certa: i === 0 }));
    const { proximo } = criarAleatorio(`revisao:${hoje}:${id}`);
    for (let i = alternativas.length - 1; i > 0; i--) {
      const j = Math.floor(proximo() * (i + 1));
      [alternativas[i], alternativas[j]] = [alternativas[j], alternativas[i]];
    }
    return { id, pergunta, opcoes: alternativas };
  });
}
