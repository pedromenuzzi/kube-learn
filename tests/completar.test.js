// @vitest-environment node
// O Tab do terminal (src/k8s/completar.js), como o bash com a completion do kubectl e do helm: comandos e aliases,
// subcomandos, flags e os valores delas, tipos e nomes do cluster, releases e charts, arquivos; o espaço no fim da
// palavra completa; e o que a tela do home lab acrescenta (comandosExtras, completadores).
import { describe, expect, it } from 'vitest';
import { criarCluster } from '../src/k8s/cluster.js';
import { rodarLinha } from '../src/k8s/linha.js';
import { completarLinha, prefixoComum, palavraDaCandidata, emColunas } from '../src/k8s/completar.js';

function montar() {
  const c = criarCluster();
  const arquivos = { 'pod.yaml': '', 'web.yaml': '', 'valores.yaml': '', 'base/kustomization.yaml': '' };
  for (const l of [
    'kubectl create deployment web --image=nginx:1.27 --replicas=2',
    'kubectl create deployment api --image=nginx:1.27',
    'kubectl create namespace loja',
    'kubectl run caixa --image=nginx -n loja',
    'kubectl create role leitor --verb=get --resource=pods',
    'helm repo add kube-learn https://pedromenuzzi.github.io/kube-learn/charts',
    'helm install vitrine kube-learn/loja',
  ]) expect(rodarLinha(c, l, arquivos).codigo, l).toBe(0);
  c.avancar('1m');
  return { c, arquivos };
}

const { c, arquivos } = montar();
const tab = (linha, extra = {}) => completarLinha(linha, { cluster: c, arquivos, ...extra });
/** Só as palavras completadas (o que o duplo Tab lista). */
const palavras = (linha, extra) => tab(linha, extra).map((x) => palavraDaCandidata(linha, x));
const pods = (prefixo) => c.listar('Pod', 'default').map((p) => p.metadata.name).filter((n) => n.startsWith(prefixo));

describe('a primeira palavra', () => {
  it('completa os comandos do terminal, com espaço no fim', () => {
    expect(tab('kubec')).toEqual(['kubectl ']);
    expect(tab('hel')).toEqual(['helm ']);
    expect(palavras('')).toEqual(expect.arrayContaining(['kubectl', 'helm', 'grep', 'cat', 'alias', 'k']));
  });

  it('os comandos extras (o home lab) e os aliases do aluno', () => {
    expect(tab('ss', { comandosExtras: ['ssh', 'systemctl'] })).toEqual(['ssh ']);
    expect(palavras('s', { comandosExtras: ['ssh', 'systemctl'] })).toEqual(['sort', 'ssh', 'systemctl']);
    const c2 = criarCluster();
    rodarLinha(c2, 'alias kc=kubectl', {});
    expect(completarLinha('kc', { cluster: c2 }).sort()).toEqual(['kc ']);
  });

  it('depois de |, && e ; vale de novo o comando', () => {
    expect(tab('kubectl get pods | gr')).toEqual(['kubectl get pods | grep ']);
    expect(tab('kubectl get ns && kubectl g')).toEqual(['kubectl get ns && kubectl get ']);
    expect(tab('KUBE_EDITOR=nano kubectl ed')).toEqual(['KUBE_EDITOR=nano kubectl edit ']);
  });
});

describe('kubectl: subcomandos', () => {
  it('kubectl <Tab> lista os comandos que o simulador roda', () => {
    const lista = palavras('kubectl ');
    expect(lista).toEqual(expect.arrayContaining(['get', 'describe', 'apply', 'create', 'rollout', 'config', 'top', 'auth', 'drain', 'options']));
    expect(tab('kubectl desc')).toEqual(['kubectl describe ']);
  });

  it('o k e o alias que o aluno criou valem o kubectl', () => {
    expect(tab('k desc')).toEqual(['k describe ']);
    const c2 = criarCluster();
    rodarLinha(c2, "alias k=kubectl && alias kgp='kubectl get pods'", {});
    expect(completarLinha('k rollout st', { cluster: c2 })).toEqual(['k rollout status ']);
    expect(completarLinha('kgp -o ya', { cluster: c2 })).toEqual(['kgp -o yaml ']);
  });

  it('create, rollout, config, set, top, auth e create service: os subcomandos', () => {
    expect(palavras('kubectl create ')).toEqual(expect.arrayContaining(['deployment', 'service', 'configmap', 'secret', 'namespace', 'job', 'cronjob', 'role', 'rolebinding', 'ingress', 'quota']));
    expect(palavras('kubectl rollout ')).toEqual(['history', 'pause', 'restart', 'resume', 'status', 'undo']);
    expect(palavras('kubectl config ')).toEqual(['current-context', 'get-contexts', 'set-context', 'use-context', 'view']);
    expect(palavras('kubectl set ')).toEqual(['env', 'image', 'resources']);
    expect(palavras('kubectl top ')).toEqual(['node', 'pod']);
    expect(palavras('kubectl auth ')).toEqual(['can-i']);
    expect(palavras('kubectl create service ')).toEqual(['clusterip', 'externalname', 'loadbalancer', 'nodeport']);
    expect(palavras('kubectl create secret ')).toEqual(['generic']);
    expect(tab('kubectl create dep')).toEqual(['kubectl create deployment ']);
  });
});

describe('kubectl: flags', () => {
  it('-<Tab> e --<Tab>: as flags do comando (da tabela do simulador) e as globais', () => {
    const longas = palavras('kubectl get pods --');
    expect(longas).toEqual(expect.arrayContaining(['--output=', '--selector=', '--all-namespaces', '--show-labels', '--watch', '--namespace=']));
    expect(longas).not.toContain('--replicas=');
    expect(palavras('kubectl get pods -')).toEqual(expect.arrayContaining(['-o', '-l', '-A', '-w', '-n']));
    expect(tab('kubectl get pods --show-l')).toEqual(['kubectl get pods --show-labels ']);
    expect(tab('kubectl get pods --out')).toEqual(['kubectl get pods --output=']);
  });

  it('as flags do subcomando: create deployment não oferece as do create role', () => {
    const fl = palavras('kubectl create deployment web --');
    expect(fl).toEqual(expect.arrayContaining(['--image=', '--replicas=', '--port=', '--dry-run=']));
    expect(fl).not.toContain('--verb=');
    expect(palavras('kubectl rollout status deploy/web --')).toEqual(expect.arrayContaining(['--timeout=', '--watch', '--revision=']));
  });

  it('o valor de -o, --dry-run, --type, --restart', () => {
    expect(palavras('kubectl get pods -o ')).toEqual(expect.arrayContaining(['yaml', 'json', 'wide', 'name', 'jsonpath=', 'custom-columns=']));
    expect(tab('kubectl get pods -o ya')).toEqual(['kubectl get pods -o yaml ']);
    expect(tab('kubectl get pods -o js')).toEqual(['kubectl get pods -o json ', 'kubectl get pods -o jsonpath-as-json=', 'kubectl get pods -o jsonpath=']);
    expect(tab('kubectl get pods --output=ya')).toEqual(['kubectl get pods --output=yaml ']);
    expect(tab('kubectl get pods -oy')).toEqual(['kubectl get pods -oyaml ']);
    expect(palavras('kubectl create deploy web --image=nginx --dry-run=')).toEqual(['--dry-run=client', '--dry-run=none', '--dry-run=server']);
    expect(palavras('kubectl expose deploy web --port=80 --type ')).toEqual(['ClusterIP', 'ExternalName', 'LoadBalancer', 'NodePort']);
    expect(palavras('kubectl patch deploy web --type=')).toEqual(['--type=json', '--type=merge', '--type=strategic']);
    expect(palavras('kubectl run x --image=nginx --restart=')).toEqual(['--restart=Always', '--restart=Never', '--restart=OnFailure']);
    expect(palavras('kubectl create deploy web --image=nginx -o ')).not.toContain('wide');
  });

  it('-n <Tab>: os namespaces; e o -n em qualquer lugar escolhe onde procurar os nomes', () => {
    expect(palavras('kubectl get pods -n ')).toEqual(expect.arrayContaining(['default', 'kube-system', 'loja']));
    expect(tab('kubectl get pods -n loj')).toEqual(['kubectl get pods -n loja ']);
    expect(tab('kubectl -n loja get pods ')).toEqual(['kubectl -n loja get pods caixa ']);
    expect(tab('kubectl get pods --namespace=loja ')).toEqual(['kubectl get pods --namespace=loja caixa ']);
    expect(tab('kubectl logs -n loja ')).toEqual(['kubectl logs -n loja caixa ']);
    expect(palavras('kubectl get pods -A ')).toEqual(expect.arrayContaining(['caixa', ...pods('web')]));
  });

  it('-f <Tab> e -k <Tab>: os arquivos e as pastas do editor', () => {
    expect(palavras('kubectl apply -f ')).toEqual(['-', 'base/kustomization.yaml', 'pod.yaml', 'valores.yaml', 'web.yaml']);
    expect(tab('kubectl apply -f po')).toEqual(['kubectl apply -f pod.yaml ']);
    expect(tab('kubectl apply --filename=w')).toEqual(['kubectl apply --filename=web.yaml ']);
    expect(palavras('kubectl apply -k ')).toEqual(['.', 'base/']);
  });

  it('-c <Tab>: os contêineres do pod; -l <Tab>: as labels', () => {
    const [pod] = pods('web');
    expect(tab(`kubectl logs ${pod} -c `)).toEqual([`kubectl logs ${pod} -c nginx `]);
    expect(palavras('kubectl get pods -l ')).toContain('app=web');
  });

  it('depois do -- é o comando do contêiner: nada a completar', () => {
    expect(tab(`kubectl exec ${pods('web')[0]} -- l`)).toEqual([]);
  });
});

describe('kubectl: tipos e nomes', () => {
  it('o tipo (pelo plural; e pelos apelidos quando nenhum plural casa)', () => {
    expect(tab('kubectl get deploy')).toEqual(['kubectl get deployments ']);
    expect(palavras('kubectl get po')).toEqual(['poddisruptionbudgets', 'pods']);
    expect(tab('kubectl get sv')).toEqual(['kubectl get svc ']);
    expect(tab('kubectl get al')).toEqual(['kubectl get all ']);
    expect(palavras('kubectl scale ')).toEqual(['deployments', 'replicasets', 'statefulsets']);
  });

  it('os nomes depois do tipo, pelo nome completo ou pelo apelido', () => {
    expect(palavras('kubectl get po ')).toEqual(pods(''));
    expect(palavras('kubectl get deploy ')).toEqual(['api', 'vitrine', 'web']);
    expect(tab('kubectl describe deployment w')).toEqual(['kubectl describe deployment web ']);
    expect(palavras('kubectl describe node ')).toEqual(['control-plane', 'node-1', 'node-2']);
    expect(palavras('kubectl get deploy,svc ')).toEqual([]);
  });

  it('TIPO/NOME: kubectl rollout status deploy/<Tab>', () => {
    expect(palavras('kubectl rollout status deploy/')).toEqual(['deploy/api', 'deploy/vitrine', 'deploy/web']);
    expect(tab('kubectl rollout status deployment/w')).toEqual(['kubectl rollout status deployment/web ']);
    expect(tab('kubectl rollout status deployment ap')).toEqual(['kubectl rollout status deployment api ']);
  });

  it('logs, exec -it, top, cordon e drain: os pods e os nodes direto', () => {
    expect(palavras('kubectl exec -it ')).toEqual(pods(''));
    expect(palavras('kubectl logs ')).toEqual(pods(''));
    expect(palavras('kubectl top node ')).toEqual(['control-plane', 'node-1', 'node-2']);
    expect(tab('kubectl drain node-')).toEqual(['kubectl drain node-1 ', 'kubectl drain node-2 ']);
    expect(tab('kubectl cordon contr')).toEqual(['kubectl cordon control-plane ']);
  });

  it('set image: os contêineres do molde, com o =', () => {
    expect(palavras('kubectl set image deploy/web ')).toEqual(['*=', 'nginx=']);
  });

  it('auth can-i, config use-context e --role', () => {
    expect(palavras('kubectl auth can-i ')).toEqual(expect.arrayContaining(['get', 'list', 'create', 'delete']));
    expect(tab('kubectl auth can-i list deploy')).toEqual(['kubectl auth can-i list deployments ']);
    expect(tab('kubectl config use-context ')).toEqual([`kubectl config use-context ${c.contexto.nome} `]);
    expect(tab('kubectl create rolebinding x --role ')).toEqual(['kubectl create rolebinding x --role leitor ']);
  });
});

describe('helm', () => {
  it('os subcomandos, as releases e os charts', () => {
    expect(palavras('helm ')).toEqual(expect.arrayContaining(['install', 'upgrade', 'list', 'repo', 'uninstall', 'rollback', 'history', 'status']));
    expect(palavras('helm repo ')).toEqual(['add', 'list', 'update']);
    expect(tab('helm install nova ')).toEqual(['helm install nova kube-learn/loja ']);
    expect(tab('helm upgrade ')).toEqual(['helm upgrade vitrine ']);
    expect(tab('helm upgrade vitrine ')).toEqual(['helm upgrade vitrine kube-learn/loja ']);
    expect(tab('helm uninstall v')).toEqual(['helm uninstall vitrine ']);
    expect(tab('helm get values ')).toEqual(['helm get values vitrine ']);
  });

  it('as flags e os arquivos do -f', () => {
    expect(palavras('helm install nova kube-learn/loja --')).toEqual(expect.arrayContaining(['--set', '--values', '--create-namespace']));
    expect(tab('helm install nova kube-learn/loja -f val')).toEqual(['helm install nova kube-learn/loja -f valores.yaml ']);
  });
});

describe('arquivos', () => {
  it('cat, > e os filtros', () => {
    expect(tab('cat w')).toEqual(['cat web.yaml ']);
    expect(tab('kubectl get pods -o yaml > p')).toEqual(['kubectl get pods -o yaml > pod.yaml ']);
    expect(tab('kubectl get pods -o yaml >p')).toEqual(['kubectl get pods -o yaml >pod.yaml ']);
    expect(tab('grep nginx w')).toEqual(['grep nginx web.yaml ']);
  });
});

describe('completadores de fora (o home lab)', () => {
  const extra = {
    comandosExtras: ['ssh', 'kubeadm'],
    completadores: { kubeadm: (ps) => (ps.length === 2 ? ['init', 'join', 'reset', 'token'] : ps[1] === 'token' ? ['create', 'list'] : []) },
  };
  it('o completador recebe as palavras (a última é o pedaço) e o Tab filtra e põe o espaço', () => {
    expect(tab('kubeadm i', extra)).toEqual(['kubeadm init ']);
    expect(palavras('kubeadm ', extra)).toEqual(['init', 'join', 'reset', 'token']);
    expect(tab('kubeadm token c', extra)).toEqual(['kubeadm token create ']);
    expect(tab('sudo kubeadm i', extra)).toEqual([]); // sem completador para o sudo
  });

  it('funciona sem cluster', () => {
    expect(completarLinha('kubeadm j', extra)).toEqual(['kubeadm join ']);
    expect(completarLinha('kubectl get po', {})).toEqual(['kubectl get poddisruptionbudgets ', 'kubectl get pods ']);
    expect(completarLinha('kubectl get pods ', {})).toEqual([]);
  });
});

describe('o que o terminal faz com as candidatas', () => {
  it('o prefixo comum e a palavra de cada uma', () => {
    const cs = tab('kubectl get pods -o js');
    expect(prefixoComum(cs)).toBe('kubectl get pods -o json');
    expect(cs.map((x) => palavraDaCandidata('kubectl get pods -o js', x))).toEqual(['json', 'jsonpath-as-json=', 'jsonpath=']);
  });

  it('as colunas, de cima para baixo, como o bash', () => {
    expect(emColunas(['a', 'bb', 'c', 'dd', 'e'], 10)).toBe('a   c   e\nbb  dd\n');
    expect(emColunas(['a', 'bb', 'c', 'dd', 'e'], 6)).toBe('a   dd\nbb  e\nc\n');
    expect(emColunas(['um', 'dois'], 80)).toBe('um    dois\n');
  });
});
