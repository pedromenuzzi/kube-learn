// @vitest-environment node
// O --help (e o `kubectl help X`, o `kubectl options`): o texto do kubectl v1.37 real, encurtado, com a lista de opções
// tirada da tabela de flags do simulador (nunca mostra uma flag que ele não entende). E o --help do helm e dos filtros.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { criarCluster } from '../src/k8s/cluster.js';
import { kubectl, FLAGS_DOS_COMANDOS } from '../src/k8s/kubectl/index.js';
import { COMANDOS_COM_AJUDA, SUBCOMANDOS_SIMULADOS } from '../src/k8s/kubectl/ajuda.js';
import { rodarLinha } from '../src/k8s/linha.js';
import { helm } from '../src/k8s/helm.js';

const c = criarCluster();
const k = (linha) => kubectl(c, linha);
const FIM = 'Use "kubectl options" for a list of global command-line options (applies to all commands).\n';

/** As flags que a seção Options: lista: [curto ou null, longo]. */
const opcoesListadas = (texto) => [...(texto.split('\nOptions:\n')[1]?.split('\nUsage:\n')[0] ?? '').matchAll(/^ {4}(?:-(\w), )?--([\w-]+)=/gm)].map((m) => [m[1] ?? null, m[2]]);

describe('kubectl --help', () => {
  it('kubectl get --help: descrição, exemplos, opções, uso e a linha das opções globais, no stdout e com código 0', () => {
    const r = k('kubectl get --help');
    expect(r.codigo).toBe(0);
    expect(r.stderr).toBe('');
    expect(r.stdout).toMatch(/^Display one or many resources\.\n/);
    expect(r.stdout).toContain('\nExamples:\n  # List all pods in ps output format\n  kubectl get pods\n');
    expect(r.stdout).toContain('\nOptions:\n    -A, --all-namespaces=false:\n\tIf present, list the requested object(s) across all namespaces.');
    expect(r.stdout).toContain("    -o, --output='':\n\tOutput format. One of: (json, yaml, kyaml, name, go-template");
    expect(r.stdout).toContain('\nUsage:\n  kubectl get [(-o|--output=)json|yaml');
    expect(r.stdout.endsWith(`[options]\n\n${FIM}`)).toBe(true);
  });

  it('-h, --help depois dos argumentos e kubectl help get: o mesmo texto', () => {
    const texto = k('kubectl get --help').stdout;
    expect(k('kubectl get -h').stdout).toBe(texto);
    expect(k('kubectl get pods -n kube-system -o wide --help').stdout).toBe(texto);
    expect(k('kubectl help get').stdout).toBe(texto);
    expect(k('k get --help').stdout).toBe(texto);
  });

  it('o subcomando: create deployment (e o apelido deploy), create service nodeport, rollout status', () => {
    const dep = k('kubectl create deployment --help');
    expect(dep.stdout).toMatch(/^Create a deployment with the specified name\.\n/);
    expect(dep.stdout).toContain('  kubectl create deployment my-dep --image=nginx --replicas=3\n');
    expect(opcoesListadas(dep.stdout)).toEqual([[null, 'dry-run'], [null, 'image'], ['o', 'output'], [null, 'port'], ['r', 'replicas'], [null, 'save-config'], [null, 'validate']]);
    expect(k('kubectl create deploy web --image=nginx -h').stdout).toBe(dep.stdout);
    expect(k('kubectl help create deployment').stdout).toBe(dep.stdout);
    expect(k('kubectl create service nodeport -h').stdout).toContain('Usage:\n  kubectl create service nodeport NAME [--tcp=port:targetPort]');
    expect(opcoesListadas(k('kubectl create service nodeport -h').stdout).map(([, l]) => l)).toContain('node-port');
    const st = k('kubectl rollout status -h');
    expect(st.codigo).toBe(0);
    expect(st.stdout).toMatch(/^Show the status of the rollout\./);
    expect(opcoesListadas(st.stdout)).toEqual([[null, 'revision'], [null, 'timeout'], ['w', 'watch']]);
    expect(st.stdout).toContain('    -w, --watch=true:\n');
  });

  it('o comando com subcomandos lista os "Available Commands" e o "Use kubectl X <command> --help"', () => {
    const r = k('kubectl create --help');
    expect(r.stdout).toContain('\nAvailable Commands:\n  clusterrole           Create a cluster role\n');
    expect(r.stdout).toContain('Use "kubectl create <command> --help" for more information about a given command.\n');
    expect(k('kubectl rollout --help').stdout).toContain('  status    Show the status of the rollout\n');
    expect(k('kubectl config -h').stdout).toContain('  use-context       Set the current-context in a kubeconfig file\n');
    expect(k('kubectl top --help').stdout).toContain('  pod    Display resource (CPU/memory) usage of pods\n');
  });

  it('kubectl set sem subcomando continua igual ao kubectl real (golden)', () => {
    const golden = readFileSync(new URL('./golden/kind/oficina-set-sem-sub.txt', import.meta.url), 'utf8').replace(/exit=1\n$/, '');
    const r = k('kubectl set');
    expect(r.codigo).toBe(1);
    expect(r.stderr).toBe(golden);
    expect(k('kubectl set --help').stdout).toBe(golden);
  });

  it('todo comando e subcomando que o simulador roda tem ajuda, e a lista de opções nunca mente', () => {
    const caminhos = [
      ...Object.keys(FLAGS_DOS_COMANDOS).filter((x) => !['help', 'options'].includes(x)),
      ...Object.entries(SUBCOMANDOS_SIMULADOS).flatMap(([pai, subs]) => subs.map((s) => `${pai} ${s}`)),
    ];
    for (const caminho of caminhos) {
      const r = k(`kubectl ${caminho} --help`);
      expect(r.codigo, caminho).toBe(0);
      expect(r.stdout, caminho).toMatch(/\nUsage:\n {2}kubectl /);
      expect(r.stdout.endsWith(FIM), caminho).toBe(true);
      expect(r.stdout, caminho).not.toContain('kubectl controls the Kubernetes cluster manager');
      const tabela = FLAGS_DOS_COMANDOS[caminho.split(' ')[0]];
      for (const [curto, longo] of opcoesListadas(r.stdout)) {
        expect(tabela[longo], `${caminho} --${longo}`).toBeTruthy();
        expect(tabela[longo].curto ?? null, `${caminho} --${longo}`).toBe(curto);
      }
    }
    expect(COMANDOS_COM_AJUDA).toEqual(expect.arrayContaining(['get', 'describe', 'apply', 'create', 'run', 'delete', 'logs', 'exec', 'scale', 'rollout', 'set', 'patch', 'expose', 'port-forward', 'wait', 'autoscale', 'label', 'annotate', 'config', 'api-resources', 'explain', 'version', 'cluster-info', 'top', 'auth', 'kustomize', 'cordon', 'uncordon', 'taint', 'drain', 'edit', 'events']));
  });

  it('as ajudas dos subcomandos que o simulador ainda não roda também existem (create token, priorityclass)', () => {
    expect(k('kubectl create token -h').stdout).toMatch(/^Request a service account token\./);
    expect(k('kubectl create secret generic -h').stdout).toContain('--from-literal=[]:\n\tSpecify a key and literal value to insert in secret');
  });

  it('kubectl, kubectl --help e kubectl help: a ajuda geral; kubectl options: as opções globais', () => {
    const geral = k('kubectl').stdout;
    expect(geral).toMatch(/^kubectl controls the Kubernetes cluster manager\./);
    expect(geral).toContain('  rollout         Manage the rollout of a resource\n');
    expect(k('kubectl --help').stdout).toBe(geral);
    expect(k('kubectl help').stdout).toBe(geral);
    const op = k('kubectl options');
    expect(op.codigo).toBe(0);
    expect(op.stdout).toMatch(/^The following options can be passed to any command:\n\n/);
    expect(op.stdout).toContain("    -n, --namespace='':\n\tIf present, the namespace scope for this CLI request\n");
    expect(k('kubectl help options').stdout).toBe(op.stdout);
    expect(k('kubectl help nada').stdout).toMatch(/^Unknown help topic \[`nada`\]\n/);
  });

  it('o -h depois do -- é do comando do contêiner, não do kubectl', () => {
    expect(k('kubectl exec nada -- sh -h').stderr).toBe('Error from server (NotFound): pods "nada" not found\n');
  });
});

describe('helm --help', () => {
  const h = (linha) => helm(c, linha);
  it('helm, helm --help e helm help: a ajuda geral, com código 0', () => {
    for (const linha of ['helm', 'helm --help', 'helm -h', 'helm help']) {
      const r = h(linha);
      expect(r.codigo, linha).toBe(0);
      expect(r.stdout, linha).toMatch(/^The Kubernetes package manager\n/);
      expect(r.stdout).toContain('Use "helm [command] --help" for more information about a command.\n');
    }
  });

  it('helm install --help, helm help upgrade, helm ls -h', () => {
    const r = h('helm install --help');
    expect(r.codigo).toBe(0);
    expect(r.stdout).toMatch(/^This command installs a chart archive\./);
    expect(r.stdout).toContain('Usage:\n  helm install [NAME] [CHART] [flags]\n');
    expect(r.stdout).toContain('  -f, --values strings');
    expect(r.stdout).toContain('Global Flags:\n');
    expect(h('helm help upgrade').stdout).toContain('Usage:\n  helm upgrade [RELEASE] [CHART] [flags]\n');
    expect(h('helm ls -h').stdout).toContain('Usage:\n  helm list [flags]\n');
    expect(h('helm install minha kube-learn/loja --help').stdout).toBe(r.stdout);
  });
});

describe('o --help dos filtros e do bash', () => {
  const rodar = (linha) => rodarLinha(c, linha, { 'a.txt': 'Um\num\ndois\n' });
  it('grep, head, tail, wc, sort, cat, base64, export e alias', () => {
    for (const [cmd, comeco] of [['grep', 'Usage: grep [OPTION]... PATTERNS [FILE]...'], ['head', 'Usage: head [OPTION]... [FILE]...'], ['tail', 'Usage: tail'], ['wc', 'Usage: wc'], ['sort', 'Usage: sort'], ['cat', 'Usage: cat'], ['base64', 'Usage: base64'], ['awk', 'Usage: awk'], ['export', 'export: export [-fn]'], ['alias', 'alias: alias [-p]']]) {
      const r = rodar(`${cmd} --help`);
      expect(r.codigo, cmd).toBe(0);
      expect(r.stdout.startsWith(comeco), cmd).toBe(true);
    }
    expect(rodar('kubectl get ns | grep --help').stdout).toMatch(/^Usage: grep/);
  });

  it('as opções longas que a ajuda mostra funcionam', () => {
    expect(rodar('grep --ignore-case um a.txt').stdout).toBe('Um\num\n');
    expect(rodar('grep --count --invert-match um a.txt').stdout).toBe('2\n');
    expect(rodar('grep --regexp=dois a.txt').stdout).toBe('dois\n');
    expect(rodar('head --lines=1 a.txt').stdout).toBe('Um\n');
    expect(rodar('tail --lines 1 a.txt').stdout).toBe('dois\n');
    expect(rodar('wc --lines a.txt').stdout).toBe('3 a.txt\n');
    expect(rodar('sort --reverse a.txt').stdout).toBe(rodar('sort -r a.txt').stdout);
  });

  it('head e tail sem o número de linhas param, como o GNU', () => {
    expect(rodar('cat a.txt | head --lines')).toMatchObject({ codigo: 1, stderr: expect.stringContaining("option '--lines' requires an argument") });
    expect(rodar('cat a.txt | tail -n')).toMatchObject({ codigo: 1, stderr: expect.stringContaining("option requires an argument -- 'n'") });
  });
});
