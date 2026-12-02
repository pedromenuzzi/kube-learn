// A revisão do dia (repetição espaçada, sistema de Leitner): cada termo do glossário que o aluno já viu vira um
// cartão. Acertou, o cartão sobe de caixa e volta mais tarde; errou, volta para a caixa 1 (amanhã).
// Seleção e agendamento dos termos, usados na revisão e na contagem do topo.

/** Dias até o cartão voltar, para cada caixa (1 a 5). */
export const INTERVALOS = [1, 2, 4, 7, 15];
export const POR_DIA = 10;

export const somarDias = (dia, n) => {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * Os termos que a trilha já ensinou: o termo entra quando a missão que o apresenta (`item`) está resolvida, quando alguma
 * missão depois dela no mesmo nível está resolvida (quem pulou a lição não perde o termo) ou quando o nível passou dos 70%.
 */
export function termosVistos(glossario, jornada) {
  const vistos = new Set();
  for (const n of jornada.niveis) {
    const ate = n.passou ? n.itens.length : n.itens.findLastIndex((i) => i.estado === 'concluido') + 1;
    for (const i of n.itens.slice(0, ate)) vistos.add(i.id);
  }
  return glossario.filter((g) => vistos.has(g.item));
}

/** Quantos cartões o aluno já respondeu hoje (quem responde hoje fica com a próxima data = hoje + o intervalo da caixa). */
const respondidosHoje = (estado, hoje) => Object.values(estado).filter((e) => e.proxima === somarDias(hoje, INTERVALOS[e.caixa - 1])).length;

/**
 * Os termos da revisão de hoje: primeiro os vencidos (das caixas mais baixas), depois os novos. `max` é a revisão do dia
 * inteira, vencidos incluídos: quem já respondeu `max` cartões hoje não recebe mais nenhum (quem parou no meio recebe o
 * resto), e os vencidos que não couberam esperam até amanhã. É a mesma conta da sessão (montarSessao), do número da aba e
 * do painel Hoje. `estado`: { [idDoTermo]: { caixa, proxima } }. O estado de um termo que não está em `termos` fica
 * guardado, parado.
 */
export function termosDeHoje({ termos, estado = {}, hoje, max = POR_DIA }) {
  const vencidos = termos.filter((g) => estado[g.id] && estado[g.id].proxima <= hoje)
    .sort((a, b) => estado[a.id].caixa - estado[b.id].caixa || estado[a.id].proxima.localeCompare(estado[b.id].proxima));
  const novos = termos.filter((g) => !estado[g.id]);
  return [...vencidos, ...novos].slice(0, Math.max(0, max - respondidosHoje(estado, hoje)));
}

/** Registra a resposta: acertou sobe de caixa (até 5), errou volta para a 1. */
export function responder(estado, id, certo, hoje) {
  const caixa = certo ? Math.min((estado[id]?.caixa ?? 0) + 1, INTERVALOS.length) : 1;
  return { ...estado, [id]: { caixa, proxima: somarDias(hoje, INTERVALOS[caixa - 1]) } };
}

/** A próxima data com cartão vencido (para "volte em ..."), entre os `termos` vistos (sem eles, entre todos). */
export const proximaRevisao = (estado, termos) => Object.entries(estado)
  .filter(([id]) => !termos || termos.some((g) => g.id === id)).map(([, e]) => e.proxima).sort()[0] ?? null;
