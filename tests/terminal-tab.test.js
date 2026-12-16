// O Tab na linha do terminal (src/ui/terminal.js), como o bash: uma candidata entra inteira (com o espaço do
// completarLinha); várias escrevem o começo comum; o segundo Tab seguido lista as palavras inteiras, em colunas.
import { describe, expect, it } from 'vitest';
import { criarTerminal } from '../src/ui/terminal.js';

function montar(completar) {
  const raiz = document.createElement('div');
  document.body.append(raiz);
  criarTerminal(raiz, { executar: () => ({ saida: '' }), completar });
  const entrada = raiz.querySelector('input');
  const tab = () => entrada.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
  const saida = () => [...raiz.querySelectorAll('.term-saida pre')].map((p) => p.textContent);
  return { entrada, tab, saida };
}

describe('o Tab do terminal', () => {
  it('uma candidata: entra inteira', () => {
    const { entrada, tab } = montar(() => ['kubectl get ']);
    entrada.value = 'kubectl g';
    expect(tab()).toBe(false); // preventDefault: o foco fica na linha
    expect(entrada.value).toBe('kubectl get ');
  });

  it('várias: o começo comum; o segundo Tab seguido lista as palavras inteiras', () => {
    const { entrada, tab, saida } = montar((l) => (l.startsWith('kubectl get pods -o js') ? ['kubectl get pods -o json ', 'kubectl get pods -o jsonpath-as-json=', 'kubectl get pods -o jsonpath='] : []));
    entrada.value = 'kubectl get pods -o js';
    tab();
    expect(entrada.value).toBe('kubectl get pods -o json');
    expect(saida()).toEqual([]);
    tab();
    expect(entrada.value).toBe('kubectl get pods -o json');
    const linhas = saida();
    expect(linhas[0]).toMatch(/kubectl get pods -o json$/);
    expect(linhas[1].split(/\s+/)).toEqual(['json', 'jsonpath-as-json=', 'jsonpath=']);
  });

  it('outra tecla no meio: o próximo Tab volta a ser o primeiro', () => {
    const { entrada, tab, saida } = montar(() => ['a b ', 'a c ']);
    entrada.value = 'a ';
    tab();
    entrada.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true }));
    tab();
    expect(saida()).toEqual([]);
  });

  it('linha vazia: o Tab segue pela página', () => {
    const { entrada, tab } = montar(() => ['kubectl ']);
    entrada.value = '';
    expect(tab()).toBe(true);
  });
});
