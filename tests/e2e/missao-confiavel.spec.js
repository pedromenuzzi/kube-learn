// A tela da missão confiável: comemora o XP certo (e não comemora duas vezes), o Aplicar não esconde os passos, voltar
// de outra página (ou trocar o idioma) não perde o cluster nem o cronômetro, e o shell do exec -it não vaza.
import { test, expect } from './base.js';
import { ITENS } from '../../src/conteudo/index.js';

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
    await page.goto('#/trilha');
    await expect(page.locator('#nivel-0')).toContainText('1 de 11 missões (9%)');
    await expect(page.locator('#nivel-0')).toContainText('Faltam 7 práticas ou quizzes para abrir o nível 1.');
  });
});

test('a vistoria exige que o Pod recriado esteja pronto no cluster do terminal', async ({ page }) => {
  const item = ITENS.find((i) => i.id === 'n5-vistoria');
  await page.goto(`#/ex/${item.id}`);
  const saida = page.locator('.term-saida');
  const entregar = page.getByRole('button', { name: 'Entregar' });
  await digitar(page, 'kubectl logs painel -c painel --previous');
  await expect(saida).toContainText('/config/pronto');
  await page.getByRole('textbox', { name: 'Editor: painel.yaml' }).fill(item.solucao['painel.yaml']);
  await page.getByRole('button', { name: 'Aplicar' }).click();
  await expect(saida).toContainText('Forbidden');
  await expect(page.locator('.ex-aviso')).toContainText('O kubectl encontrou um erro ao aplicar');
  await entregar.click();
  await expect(page.locator('.ex-aviso')).toContainText('Veja o que faltou');
  await expect(page.locator('.placar-item.xp')).toHaveText(/^\s*0\s*XP/);
  await digitar(page, 'kubectl delete pod painel');
  await page.getByRole('button', { name: 'Aplicar' }).click();
  await digitar(page, 'kubectl get pod painel');
  await expect(saida).toContainText(/painel\s+0\/1\s+Init:/);
  await page.getByRole('button', { name: '+30s' }).click();
  await digitar(page, 'kubectl get pod painel');
  await expect(saida).toContainText(/painel\s+1\/1\s+Running\s+0\b/);
  await entregar.click();
  await expect(page.locator('.ex-aviso')).toContainText('Missão cumprida');
});

test('o rollout encerra o encaminhamento antigo e permite reutilizar a mesma porta', async ({ page }) => {
  const item = ITENS.find((i) => i.id === 'n4-aviso-novo');
  await page.goto(`#/ex/${item.id}`);
  await page.getByRole('textbox', { name: 'Editor: config.yaml' }).fill(item.solucao['config.yaml']);
  await page.getByRole('button', { name: 'Aplicar' }).click();
  const saida = page.locator('.term-saida');
  const encaminhar = () => digitar(page, 'kubectl port-forward svc/loja 8080:80');
  const consultar = () => digitar(page, 'curl localhost:8080');
  await encaminhar();
  await consultar();
  await expect(saida).toContainText('"cor":"azul"');
  await digitar(page, 'kubectl rollout restart deployment/loja');
  await page.getByRole('button', { name: '+30s' }).click();
  await encaminhar();
  await consultar();
  await expect(saida).not.toContainText('address already in use');
  await expect(saida).toContainText('"cor":"verde"');
  await page.getByRole('button', { name: 'Entregar' }).click();
  await expect(page.locator('.ex-aviso')).toContainText('Missão cumprida');
});

test('o Service já existe, e a entrega exige corrigir o seletor no cluster do terminal', async ({ page }) => {
  const item = ITENS.find((i) => i.id === 'n3-ramal-mudo');
  const endpoints = 'kubectl get endpointslices -l kubernetes.io/service-name=loja';
  await page.goto(`#/ex/${item.id}`);
  await expect(page.locator('#lado-missao')).toContainText('<unset>');
  await digitar(page, endpoints);
  const saida = page.locator('.term-saida');
  await expect(saida).toContainText(/loja-\S+\s+IPv4\s+<unset>\s+<unset>/);
  await page.getByRole('textbox', { name: 'Editor: servico.yaml' }).fill(item.solucao['servico.yaml']);
  const entregar = page.getByRole('button', { name: 'Entregar' });
  await entregar.click();
  await expect(page.locator('.ex-aviso')).toContainText('Veja o que faltou');
  await page.getByRole('button', { name: 'Aplicar' }).click();
  await digitar(page, endpoints);
  await expect(saida).toContainText(/8080\s+(\d+\.\d+\.\d+\.\d+,){2}\d+\.\d+\.\d+\.\d+/);
  await entregar.click();
  await expect(page.locator('.ex-aviso')).toContainText('Missão cumprida');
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

test('voltar à missão recupera a saída anterior e informa que o watch parou', async ({ page }) => {
  await page.goto('#/ex/n6-pronto-para-atender');
  await digitar(page, 'kubectl get pods -w');
  const saida = page.locator('.term-saida');
  await expect(saida).toContainText('kubectl get pods -w');
  await expect(saida).toContainText(/loja-\S+\s+1\/1\s+Running/);
  await page.goto('#/glossario');
  await expect(page.getByRole('heading', { name: 'Glossário' })).toBeVisible();
  await page.goBack();
  await expect(saida).toContainText('A observação do terminal parou');
  await expect(saida).toContainText(/loja-\S+\s+1\/1\s+Running/);
  await terminal(page).press('ArrowUp');
  await expect(terminal(page)).toHaveValue('kubectl get pods -w');
});

test('ao avançar no projeto, os arquivos continuam e Aplicar prepara o cenário novo', async ({ page }) => {
  const item = ITENS.find((i) => i.id === 'n11-loja-1');
  await page.goto(`#/ex/${item.id}`);
  await page.getByRole('textbox', { name: 'Editor: api.yaml' }).fill(`# Minha API do projeto\n${item.solucao['api.yaml']}`);
  await page.getByRole('button', { name: 'Entregar' }).click();
  await expect(page.locator('.ex-aviso')).toContainText('Missão cumprida');
  await page.getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.locator('.ex-aviso')).toContainText('Esta missão já está resolvida');
  await page.locator('.ex-aviso a[href="#/ex/n11-loja-2"]').click();
  await expect(page.getByRole('textbox', { name: 'Editor: api.yaml' })).toContainText('Minha API do projeto');
  await expect(page.getByRole('button', { name: 'redis.yaml', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Aplicar' }).click();
  await page.getByRole('button', { name: '+30s' }).click();
  await digitar(page, 'kubectl get endpointslices -l kubernetes.io/service-name=redis');
  await expect(page.locator('.term-saida')).toContainText(/redis-\S+\s+IPv4\s+<unset>\s+<unset>/);
});

test('contar os objetos do chart exige renderizar com o Ingress ativo', async ({ page }) => {
  await page.goto('#/ex/n10-template');
  const entregar = page.getByRole('button', { name: 'Entregar' });
  await digitar(page, 'helm template loja kube-learn/loja');
  await page.getByRole('textbox', { name: 'Quantos objetos' }).fill('3');
  await entregar.click();
  await expect(page.locator('.ex-aviso')).toContainText('Veja o que faltou');
  await digitar(page, 'helm template loja kube-learn/loja --set=ingress.enabled=true');
  await expect(page.locator('.term-saida')).toContainText('kind: Ingress');
  await entregar.click();
  await expect(page.locator('.ex-aviso')).toContainText('Missão cumprida');
});

test('projetos com muitos arquivos mantêm uma linha de abas e o foco ao abrir pelo teclado', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('#/ex/n11-ambientes-5');
  const arquivos = page.locator('.ex-arquivos-projeto .arquivos');
  await expect(arquivos).toBeVisible();
  const medida = await arquivos.evaluate((el) => ({ linhas: new Set([...el.children].map((li) => li.offsetTop)).size, rola: el.scrollWidth > el.clientWidth }));
  expect(medida).toEqual({ linhas: 1, rola: true });
  const arquivo = arquivos.getByRole('button', { name: 'overlays/prod/namespace.yaml', exact: true });
  await arquivo.press('Enter');
  await expect(arquivo).toBeFocused();
  await expect(arquivo).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('textbox', { name: 'Editor: overlays/prod/namespace.yaml' })).toContainText('prod-k');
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
