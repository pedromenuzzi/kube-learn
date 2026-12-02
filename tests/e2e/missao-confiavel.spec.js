// A tela da missão confiável: comemora o XP certo (e não comemora duas vezes), o Aplicar não esconde os passos, voltar
// de outra página (ou trocar o idioma) não perde o cluster nem o cronômetro, e o shell do exec -it não vaza.
import { test, expect } from './base.js';

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => d.accept());
});

const terminal = (page) => page.locator('input.term-entrada');
const digitar = async (page, linha) => {
  await terminal(page).fill(linha);
  await terminal(page).press('Enter');
};

for (const ingles of [false, true]) {
  test(`a primeira lição: só conclui com o Pod pronto e dá +5 XP uma vez${ingles ? ' (em inglês)' : ''}`, async ({ page }) => {
    if (ingles) {
      await page.goto('#/');
      await page.locator('[data-idioma=en]').click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    }
    await page.goto('#/ex/n0-primeiro-pod');
    await expect(page.locator('[data-acao=aplicar]')).toContainText(ingles ? 'Apply' : 'Aplicar');
    await expect(page.locator('.ex-topo')).toContainText('5 XP');
    await page.locator('[data-acao=entregar]').click();
    await expect(page.locator('.ex-aviso')).toContainText(ingles ? 'Select Apply to create the Pod' : 'Clique em Aplicar para criar o Pod');
    await expect(page.locator('.placar-item.xp')).toHaveText(/^\s*0\s*XP/);
    await page.locator('#lado-aba-missao').click();
    await page.locator('[data-acao=aplicar]').click();
    await expect(page.locator('.term-saida')).toContainText('pod/primeiro-pod created');
    await expect(page.locator('.ex-aviso')).toContainText(ingles ? 'Now follow the mission’s steps' : 'Agora siga os passos da missão');
    await expect(page.locator('#lado-missao')).toBeVisible();
    await expect(page.locator('#lado-missao')).toContainText('kubectl get pods');

    await page.getByRole('button', { name: '+30s' }).click();
    await digitar(page, 'kubectl get pods');
    await expect(page.locator('.term-saida')).toContainText(/primeiro-pod\s+1\/1\s+Running/);
    await page.locator('[data-acao=entregar]').click();
    await expect(page.locator('.ex-aviso')).toContainText(ingles ? 'Your first Pod is ready.' : 'Seu primeiro Pod está pronto.');
    await expect(page.locator('.ex-aviso')).toContainText('+5 XP');
    await expect(page.locator('.placar-item.xp')).toHaveText(/^\s*5\s*XP/);
    await page.locator('[data-acao=entregar]').click();
    await expect(page.locator('.ex-aviso')).toContainText(ingles ? 'Solved again' : 'Resolvida de novo');
    await expect(page.locator('.ex-aviso')).not.toContainText(/\+\d+ XP/);
    await expect(page.locator('.placar-item.xp')).toHaveText(/^\s*5\s*XP/);
  });
}

test.describe('no celular', () => {
  test.use({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  test('da home ao primeiro Pod: a saída do Aplicar está à vista e a entrega leva à próxima lição', async ({ page }) => {
    await page.goto('#/');
    await page.locator('main a[href="#/ex/n0-primeiro-pod"]').first().click();
    await page.locator('[data-acao=aplicar]').click();
    await expect(page.locator('.term-saida pre', { hasText: 'pod/primeiro-pod created' })).toBeInViewport();
    await page.getByRole('button', { name: '+30s' }).click();
    await digitar(page, 'kubectl get pods');
    await expect(page.locator('.term-saida')).toContainText(/primeiro-pod\s+1\/1\s+Running/);
    await page.locator('[data-acao=entregar]').click();
    const proxima = page.locator('.ex-aviso').getByRole('link', { name: /Próxima:.*Funciona na minha máquina/ });
    await expect(proxima).toBeFocused();
    await expect.poll(() => proxima.evaluate((a) => a.getBoundingClientRect().bottom <= document.querySelector('.nav').getBoundingClientRect().top)).toBe(true);
    await proxima.click();
    await expect(page.getByRole('heading', { name: /Funciona na minha máquina/ })).toBeVisible();
  });
});

test('ir ao Glossário e voltar: o cluster, o histórico e o Entregar continuam', async ({ page }) => {
  await page.goto('#/ex/kubectl-escalar');
  await digitar(page, 'kubectl scale deployment loja --replicas=5');
  await expect(page.locator('.term-saida')).toContainText('deployment.apps/loja scaled');
  await page.getByRole('button', { name: '+30s' }).click();
  await page.goto('#/glossario');
  await expect(page.locator('h1')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.term-saida')).toContainText('Seu cluster continua como você deixou');
  await expect(page.locator('.ex-retomada')).toHaveCount(0);
  await digitar(page, 'kubectl get deploy loja');
  await expect(page.locator('.term-saida')).toContainText(/loja\s+5\/5/);
  await terminal(page).press('ArrowUp');
  await terminal(page).press('ArrowUp');
  await expect(terminal(page)).toHaveValue('kubectl scale deployment loja --replicas=5');
  await page.getByRole('button', { name: 'Entregar' }).click();
  await expect(page.locator('.ex-aviso')).toContainText('Missão cumprida');
});

test('recarregar mantém o YAML e explica como recriar os recursos do cluster', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('#/ex/n2-seletor-torto');
  const editor = page.locator('.cm-content');
  const yaml = (await editor.innerText()).replace('app: lojinha', 'app: loja');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(yaml);
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await expect(page.locator('.term-saida')).toContainText('deployment.apps/loja created');
  await page.reload();
  const retomada = page.locator('.ex-retomada');
  await expect(retomada).toContainText('Seus arquivos salvos estão no editor.');
  await expect(retomada).toContainText('Use Aplicar');
  await expect(editor).not.toContainText('lojinha');
  await digitar(page, 'kubectl get deployments');
  await expect(page.locator('.term-saida')).toContainText('No resources found');
  await expect(retomada).toBeVisible();
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(retomada).toContainText('Your saved files are in the editor.');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.locator('.term-saida')).toContainText('deployment.apps/loja created');
  await expect(retomada).toHaveCount(0);
});

test('a resposta permanece ao consultar a trilha, e recarregar explica que o terminal recomeçou', async ({ page }) => {
  await page.goto('#/ex/n1-quantos-nodes');
  await expect(page.locator('.ex-retomada')).toHaveCount(0);
  await digitar(page, 'kubectl get nodes');
  await page.locator('#resposta-aluno').fill('2');
  await page.goto('#/glossario');
  await expect(page.getByRole('heading', { name: 'Glossário', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.locator('#resposta-aluno')).toHaveValue('2');
  await page.reload();
  const retomada = page.locator('.ex-retomada');
  await expect(retomada).toContainText('Refaça no terminal');
  await digitar(page, 'kubectl get nodes');
  await expect(retomada).toHaveCount(0);
});

test('uma verificação atrasada do Aplicar não mexe na tela após sair da missão', async ({ page }) => {
  await page.goto('#/ex/n0-primeiro-pod');
  await expect(page.locator('.term-entrada')).toBeVisible();
  await page.evaluate(() => {
    const agendar = window.setTimeout;
    window.setTimeout = (fn, espera, ...args) => {
      if (espera !== 30) return agendar(fn, espera, ...args);
      window.finalizarVerificacao = () => fn(...args);
      return 0;
    };
    try {
      document.querySelector('[data-acao=aplicar]').click();
    } finally {
      window.setTimeout = agendar;
    }
  });
  await page.goto('#/glossario');
  const titulo = page.getByRole('heading', { name: 'Glossário', exact: true });
  await expect(titulo).toBeVisible();
  await page.evaluate(() => window.finalizarVerificacao());
  await expect(titulo).toBeVisible();
});

test('Oficina: trocar o idioma no meio não zera o cronômetro (sem recorde falso)', async ({ page }) => {
  await page.goto('#/ex/of-desfazer');
  await expect(page.locator('.chip-cronometro')).toContainText('0:03', { timeout: 10_000 });
  await page.locator('[data-idioma=en]').click();
  await expect(page.locator('.term-saida')).toContainText('Your cluster is just as you left it');
  const [m, s] = (await page.locator('.cronometro-tempo').textContent()).trim().split(':').map(Number);
  expect(m * 60 + s).toBeGreaterThanOrEqual(3);
  await digitar(page, 'kubectl rollout undo deployment/loja');
  await page.getByRole('button', { name: '+30s' }).click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.locator('.ex-aviso')).toContainText('Done in');
  const recorde = await page.evaluate(() => JSON.parse(localStorage.getItem('kube-learn:recordes'))['of-desfazer']);
  expect(recorde).toBeGreaterThanOrEqual(3000);
});

test('exec -it: o shell tem histórico próprio, Ctrl+C fica nele e o Resetar fecha o shell do cluster velho', async ({ page }) => {
  await page.goto('#/ex/n1-cofre');
  await digitar(page, 'kubectl get pods');
  await digitar(page, 'kubectl exec -it cofre -- sh');
  await expect(page.locator('.term-prompt')).toHaveText('/ #');
  await terminal(page).press('ArrowUp');
  await expect(terminal(page)).toHaveValue(''); // o ↑ não traz um comando do host para dentro do contêiner
  await digitar(page, 'echo segredo > /tmp/marca');
  await digitar(page, 'ls /tmp');
  await expect(page.locator('.term-saida')).toContainText('marca');
  await terminal(page).press('ArrowUp');
  await expect(terminal(page)).toHaveValue('ls /tmp');
  await terminal(page).fill('abc');
  await terminal(page).press('Control+c');
  await expect(page.locator('.term-saida pre').last()).toHaveText('/ # abc^C');

  await page.getByRole('button', { name: 'Resetar cluster' }).click();
  await expect(page.locator('.term-prompt')).toHaveText('aluno@kube-learn:~$');
  await page.getByRole('button', { name: '+30s' }).click();
  await digitar(page, 'kubectl exec cofre -- ls /tmp');
  await expect(page.locator('.term-saida pre').last()).toHaveText('aluno@kube-learn:~$ kubectl exec cofre -- ls /tmp');
  await terminal(page).press('ArrowUp');
  await expect(terminal(page)).toHaveValue('kubectl exec cofre -- ls /tmp');
  await expect(page.locator('.term-saida')).not.toContainText('marca');
});

test('a saudação não entrega quantos nodes há', async ({ page }) => {
  await page.goto('#/ex/n1-quantos-nodes');
  await expect(page.locator('.term-saida')).toContainText('Cluster pronto. Digite help para ajuda.');
  await expect(page.locator('.term-saida')).not.toContainText(/workers|control plane/);
});

test('o Tab respeita o -n', async ({ page }) => {
  await page.goto('#/ex/n3-dns-namespace');
  await terminal(page).fill('kubectl logs -n estoque ');
  await terminal(page).press('Tab');
  await expect(terminal(page)).toHaveValue(/^kubectl logs -n estoque estoque-\w+-/);
});

test('um comando no Playground já conta como dia de estudo', async ({ page }) => {
  await page.goto('#/livre');
  await expect(terminal(page)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('kube-learn:dias'))).toBeNull();
  await digitar(page, 'kubectl get pods');
  await expect(page.locator('.term-saida')).toContainText('No resources found');
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('kube-learn:dias')))).toHaveLength(1);
});
