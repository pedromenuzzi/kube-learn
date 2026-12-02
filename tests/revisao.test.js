// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { responder, termosVistos, termosDeHoje, somarDias, proximaRevisao } from '../src/jogo/revisao.js';
import { GLOSSARIO } from '../src/conteudo/glossario.js';
import { NIVEIS } from '../src/conteudo/index.js';
import { calcularJornada } from '../src/jogo/gamificacao.js';
import { montarSessao } from '../src/jogo/cartoes-revisao.js';
import PT from '../src/conteudo/cartoes-revisao.js';
import CARTOES_EN from '../src/i18n/en/conteudo/cartoes-revisao.js';
import * as EN from '../src/i18n/en/index.js';

const termos = GLOSSARIO.filter((g) => g.nivel <= 1);

describe('revisão do dia (Leitner)', () => {
  it('sessão nova: só cartões novos, no máximo 10, cada um com uma resposta certa', () => {
    const s = montarSessao({ termos, hoje: '2026-10-20' });
    expect(s).toHaveLength(10);
    for (const c of s) {
      expect(c.opcoes.filter((o) => o.certa)).toHaveLength(1);
      expect(new Set(c.opcoes.map((o) => o.texto)).size).toBe(c.opcoes.length);
    }
  });

  it('é estável no mesmo dia', () => {
    const a = montarSessao({ termos, hoje: '2026-10-20' });
    const b = montarSessao({ termos, hoje: '2026-10-20' });
    expect(a).toEqual(b);
  });

  it('acertou sobe de caixa e volta mais tarde; errou volta amanhã', () => {
    let e = responder({}, 'pod', true, '2026-10-20');
    expect(e.pod).toEqual({ caixa: 1, proxima: '2026-10-21' });
    e = responder(e, 'pod', true, '2026-10-21');
    expect(e.pod).toEqual({ caixa: 2, proxima: '2026-10-23' });
    e = responder(e, 'pod', false, '2026-10-23');
    expect(e.pod).toEqual({ caixa: 1, proxima: '2026-10-24' });
    expect(proximaRevisao(e)).toBe('2026-10-24');
  });

  it('os vencidos vêm antes dos novos; os que não venceram ficam de fora', () => {
    const estado = { pod: { caixa: 2, proxima: '2026-10-20' }, node: { caixa: 3, proxima: '2026-10-25' } };
    const s = montarSessao({ termos, estado, hoje: '2026-10-20', max: 3 });
    expect(s[0].id).toBe('pod');
    expect(s.map((c) => c.id)).not.toContain('node');
  });

  it('somarDias vira o ano', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
  });
});

// O progresso de quem resolveu estes itens (e, com `niveis`, todos os itens desses níveis).
const perfil = (ids, niveis = []) => {
  const p = {};
  for (const n of niveis) for (const i of NIVEIS[n].itens) p[i.id] = { status: 'resolvido', em: '2026-10-20' };
  for (const id of ids) p[id] = { status: 'resolvido', em: '2026-10-20' };
  return calcularJornada(NIVEIS, p);
};
const vistos = (jornada) => termosVistos(GLOSSARIO, jornada).map((g) => g.id);

describe('a revisão só cobra o que a trilha já ensinou', () => {
  it('todo termo tem o item que o apresenta, e o item existe num nível menor ou igual ao do termo', () => {
    const nivelDo = Object.fromEntries(NIVEIS.flatMap((n) => n.itens.map((i) => [i.id, n.numero])));
    for (const g of GLOSSARIO) {
      expect(g.item, `${g.id}.item`).toBeTruthy();
      expect(nivelDo[g.item], `${g.id}: o item ${g.item} não está na trilha`).toBeDefined();
      expect(nivelDo[g.item], `${g.id}: o item ${g.item} é de um nível depois do termo`).toBeLessThanOrEqual(g.nivel);
    }
  });

  it('só o primeiro pod: nada de Registry nem de Tag; depois de n0-registry-e-tags, eles entram', () => {
    const primeiro = vistos(perfil(['n0-primeiro-pod']));
    expect(primeiro).not.toContain('registry');
    expect(primeiro).not.toContain('tag');
    expect(vistos(perfil(['n0-primeiro-pod', 'n0-imagem-e-conteiner']))).toEqual(['imagem', 'conteiner']);
    expect(vistos(perfil(['n0-primeiro-pod', 'n0-imagem-e-conteiner', 'n0-registry-e-tags']))).toEqual(['imagem', 'conteiner', 'registry', 'tag']);
  });

  it('quem pulou a lição não perde o termo: vale um item depois dela no mesmo nível, ou o nível passar dos 70%', () => {
    expect(vistos(perfil(['n0-quiz-latest']))).toEqual(['imagem', 'conteiner', 'registry', 'tag']);
    // o nível 1 aberto e passado (70%) sem nenhuma lição: os termos dele entram todos
    const passou = perfil(NIVEIS[1].itens.filter((i) => i.tipo !== 'licao').slice(0, 15).map((i) => i.id), [0]);
    expect(passou.niveis[1].passou).toBe(true);
    expect(vistos(passou)).toEqual(expect.arrayContaining(GLOSSARIO.filter((g) => g.nivel === 1).map((g) => g.id)));
  });

  it('nível 5 completo e só a 1ª lição do nível 6: nenhum termo apresentado depois no nível 6', () => {
    const j = perfil(['n6-licao-probes'], [0, 1, 2, 3, 4, 5]);
    const n6 = vistos(j).filter((id) => GLOSSARIO.find((g) => g.id === id).nivel === 6);
    expect(n6.sort()).toEqual(['liveness', 'readiness', 'startup']);
    const cartoes = montarSessao({ termos: termosVistos(GLOSSARIO, j), estado: Object.fromEntries(GLOSSARIO.filter((g) => g.nivel < 6).map((g) => [g.id, { caixa: 5, proxima: '2026-12-01' }])), hoje: '2026-10-26' });
    expect(cartoes.map((c) => c.id).sort()).toEqual(['liveness', 'readiness', 'startup']);
  });
});

describe('a revisão de hoje', () => {
  const HOJE = '2026-10-20';
  const nivel01 = GLOSSARIO.filter((g) => g.nivel <= 1);

  it('depois de responder os 10 cartões, reabrir não traz nada: nem termo novo, nem um vencido de outro dia', () => {
    const sessao = montarSessao({ termos: nivel01, hoje: HOJE });
    expect(sessao).toHaveLength(10);
    let estado = {};
    for (const c of sessao) estado = responder(estado, c.id, true, HOJE);
    expect(montarSessao({ termos: nivel01, estado, hoje: HOJE })).toEqual([]);
    expect(termosDeHoje({ termos: nivel01, estado, hoje: HOJE })).toEqual([]);
    // um cartão de outro dia que vence hoje espera até amanhã: os 10 são a revisão do dia inteira
    const fora = nivel01.find((g) => !estado[g.id]);
    estado = { ...estado, [fora.id]: { caixa: 2, proxima: HOJE } };
    expect(montarSessao({ termos: nivel01, estado, hoje: HOJE })).toEqual([]);
    // amanhã, a revisão volta, com 10 cartões
    expect(montarSessao({ termos: nivel01, estado, hoje: somarDias(HOJE, 1) }).length).toBe(10);
  });

  it('o cartão de um termo ainda não apresentado fica parado: não vem, não conta na próxima data e volta com a mesma caixa', () => {
    const estado = { tag: { caixa: 3, proxima: '2026-10-18' }, imagem: { caixa: 2, proxima: '2026-10-25' } };
    const termos = GLOSSARIO.filter((g) => g.id === 'imagem' || g.id === 'conteiner');
    expect(montarSessao({ termos, estado, hoje: HOJE }).map((c) => c.id)).toEqual(['conteiner']);
    expect(proximaRevisao(estado, termos)).toBe('2026-10-25');
    const comTag = [...termos, GLOSSARIO.find((g) => g.id === 'tag')];
    expect(termosDeHoje({ termos: comTag, estado, hoje: HOJE }).map((g) => g.id)).toEqual(['tag', 'conteiner']);
  });

  it('trocar de idioma conserva os cartões, a ordem das alternativas e a opção certa', () => {
    const pt = montarSessao({ termos: nivel01, hoje: HOJE });
    const plano = pt.map(({ id }) => id);
    expect(montarSessao({ termos: nivel01, hoje: HOJE, plano })).toEqual(pt);
    const ordem = (cartoes) => cartoes.map(({ id, opcoes }) => [id, opcoes.map((o) => [o.id, o.certa])]);
    const en = montarSessao({ termos: nivel01, hoje: HOJE, plano, baralho: CARTOES_EN });
    expect(ordem(en)).toEqual(ordem(pt));
    for (const c of en) {
      expect(c.pergunta).toBe(CARTOES_EN[c.id].pergunta);
      for (const o of c.opcoes) {
        expect([o.texto, o.motivo]).toEqual(CARTOES_EN[c.id].opcoes[Number(o.id)]);
      }
    }
  });

});

describe('conteúdo dos cartões', () => {
  it.each([['português', PT], ['inglês', CARTOES_EN]])('cobre os termos do glossário em %s', (_idioma, baralho) => {
    expect(Object.keys(baralho).sort()).toEqual(GLOSSARIO.map((g) => g.id).sort());
    for (const [id, { pergunta, opcoes }] of Object.entries(baralho)) {
      expect(pergunta.trim(), id).toMatch(/\?$/);
      expect(opcoes, id).toHaveLength(3);
      expect(new Set(opcoes.map(([texto]) => texto)).size, id).toBe(3);
      expect(new Set(opcoes.map(([, motivo]) => motivo)).size, id).toBe(3);
      for (const [texto, motivo] of opcoes) {
        expect(texto.trim(), id).toBeTruthy();
        expect(motivo.trim(), id).not.toBe(texto.trim());
        expect(motivo.trim(), id).toMatch(/[.!?]$/);
      }
    }
  });
});

describe('o glossário não ensina errado', () => {
  it('kubelet e Node NotReady: o StatefulSet não renasce sozinho em outro node (português e inglês)', () => {
    const textos = [GLOSSARIO, Object.entries(EN.glossario).map(([id, g]) => ({ id, ...g }))]
      .flatMap((l) => l.filter((g) => g.id === 'kubelet' || g.id === 'node-notready'));
    expect(textos).toHaveLength(4);
    for (const g of textos) {
      expect(g.limite, g.id).not.toMatch(/\(Deployment, StatefulSet\)/);
      expect(g.limite, g.id).toMatch(/out-of-service/);
    }
  });
});
