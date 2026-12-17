// @vitest-environment node
// O Home Lab: o roteiro inteiro, passo a passo, com os comandos que um aluno digitaria. Cada passo começa sem passar
// (nada vem pronto) e passa depois dos comandos; o registro refaz o lab igual; e o inglês tem a mesma estrutura.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { Lab } from '../src/homelab/lab.js';
import { MODULOS_HOMELAB, SIMULADO } from '../src/conteudo/homelab.js';

const VMS = ['cp1', 'worker1', 'worker2'];
const ETCD = '--endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key';
const REPO = (v) => `echo 'deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v${v}/deb/ /' | sudo tee /etc/apt/sources.list.d/kubernetes.list`;

/** Em cada VM: entra, roda os comandos e sai. */
const emCada = (vms, ...cmds) => (lab, run) => { for (const vm of vms) { run(`ssh ${vm}`); cmds.forEach((c) => (typeof c === 'function' ? c(lab, run, vm) : run(c))); run('exit'); } };
const naCp1 = (...cmds) => emCada(['cp1'], ...cmds);
const esperar = (ms) => (lab) => lab.avancar(ms);

/** A solução de cada passo (o que um aluno digitaria), a partir do notebook e voltando para ele. */
const SOLUCOES = {
  'hl-ssh': [emCada(VMS, 'hostname -I', 'free -h')],
  'hl-swap': [emCada(VMS, 'sudo swapoff -a', "sudo sed -i '/\\sswap\\s/ s/^/#/' /etc/fstab")],
  'hl-modulos': [emCada(VMS, 'sudo modprobe overlay && sudo modprobe br_netfilter', "printf 'overlay\\nbr_netfilter\\n' | sudo tee /etc/modules-load.d/k8s.conf")],
  'hl-sysctl': [emCada(VMS, "printf 'net.ipv4.ip_forward = 1\\n' | sudo tee /etc/sysctl.d/k8s.conf", 'sudo sysctl --system')],
  'hl-reboot': [emCada(VMS, 'sudo reboot'), esperar(60_000), emCada(VMS, 'free -h')],
  'hl-containerd': [emCada(VMS, 'sudo apt-get update && sudo apt-get install -y containerd', 'systemctl is-enabled containerd')],
  'hl-cgroup': [emCada(VMS, 'sudo mkdir -p /etc/containerd', 'containerd config default | sudo tee /etc/containerd/config.toml > /dev/null', "sudo sed -i 's/SystemdCgroup = false/SystemdCgroup = true/' /etc/containerd/config.toml", 'sudo systemctl restart containerd')],
  'hl-repo': [emCada(VMS, 'curl -fsSL https://pkgs.k8s.io/core:/stable:/v1.36/deb/Release.key | sudo gpg --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg', REPO('1.36'), 'sudo apt-get update')],
  'hl-pacotes': [emCada(VMS, 'sudo apt-get install -y kubelet kubeadm kubectl', 'sudo apt-mark hold kubelet kubeadm kubectl')],
  'hl-init': [naCp1('sudo kubeadm init --pod-network-cidr=10.244.0.0/16'), esperar(20_000)],
  'hl-kubeconfig': [naCp1('mkdir -p $HOME/.kube', 'sudo cp -i /etc/kubernetes/admin.conf $HOME/.kube/config', 'sudo chown $(id -u):$(id -g) $HOME/.kube/config', 'kubectl get nodes')],
  'hl-cni': [naCp1('kubectl apply -f https://github.com/flannel-io/flannel/releases/latest/download/kube-flannel.yml'), esperar(60_000)],
  'hl-join': [(lab, run) => {
    run('ssh cp1');
    const join = run('sudo kubeadm token create --print-join-command').saida.trim();
    run('exit');
    emCada(['worker1', 'worker2'], `sudo ${join}`)(lab, run);
  }, esperar(60_000)],
  'hl-papeis': [naCp1('kubectl label node worker1 node-role.kubernetes.io/worker=', 'kubectl label node worker2 node-role.kubernetes.io/worker=')],
  'hl-web': [naCp1('kubectl create deployment web --image=nginx --replicas=3'), esperar(60_000)],
  'hl-nodeport': [(lab, run) => {
    run('ssh cp1');
    run('kubectl expose deployment web --type=NodePort --port=80');
    const porta = run('kubectl get svc web -o jsonpath={.spec.ports[0].nodePort}').saida.trim();
    run('exit');
    expect(porta).toMatch(/^3\d{4}$/);
    run(`curl http://172.18.0.3:${porta}`);
  }],
  'hl-backup': [naCp1('sudo apt-get install -y etcd-client', `sudo ETCDCTL_API=3 etcdctl snapshot save /opt/etcd-backup.db ${ETCD}`)],
  'hl-restore': [naCp1('sudo etcdutl snapshot restore /opt/etcd-backup.db --data-dir /var/lib/etcd-from-backup', "sudo sed -i 's#path: /var/lib/etcd$#path: /var/lib/etcd-from-backup#' /etc/kubernetes/manifests/etcd.yaml"), esperar(60_000)],
  'hl-upgrade-cp': [naCp1(
    "sudo sed -i 's/v1.36/v1.37/' /etc/apt/sources.list.d/kubernetes.list && sudo apt-get update",
    'sudo apt-mark unhold kubeadm kubelet kubectl',
    'sudo apt-get install -y kubeadm=1.37.1-1.1',
    'sudo kubeadm upgrade apply v1.37.1',
    'kubectl drain cp1 --ignore-daemonsets',
    'sudo apt-get install -y kubelet=1.37.1-1.1 kubectl=1.37.1-1.1',
    'sudo systemctl daemon-reload && sudo systemctl restart kubelet',
    'kubectl uncordon cp1',
    'sudo apt-mark hold kubeadm kubelet kubectl',
  ), esperar(60_000)],
  'hl-upgrade-workers': [(lab, run) => {
    for (const w of ['worker1', 'worker2']) {
      naCp1(`kubectl drain ${w} --ignore-daemonsets`)(lab, run);
      emCada([w], "sudo sed -i 's/v1.36/v1.37/' /etc/apt/sources.list.d/kubernetes.list && sudo apt-get update && sudo apt-mark unhold kubeadm kubelet kubectl && sudo apt-get install -y kubeadm=1.37.1-1.1 && sudo kubeadm upgrade node && sudo apt-get install -y kubelet=1.37.1-1.1 kubectl=1.37.1-1.1 && sudo systemctl daemon-reload && sudo systemctl restart kubelet && sudo apt-mark hold kubeadm kubelet kubectl")(lab, run);
      lab.avancar(30_000);
      naCp1(`kubectl uncordon ${w}`)(lab, run);
    }
  }, esperar(30_000)],
  'hl-ts-worker2': [emCada(['worker2'], 'sudo swapoff -a', "sudo sed -i '/\\sswap\\s/ s/^/#/' /etc/fstab", 'sudo systemctl restart kubelet'), esperar(60_000)],
  'hl-ts-scheduler': [naCp1("sudo sed -i 's/-rc.0//' /etc/kubernetes/manifests/kube-scheduler.yaml"), esperar(60_000)],
};

const PASSOS = MODULOS_HOMELAB.flatMap((m) => m.passos);
const tudoOk = (lab, passo) => passo.verificar(lab).every((r) => r.ok);

describe('Home Lab: o roteiro inteiro', () => {
  const lab = new Lab();
  const saidas = [];
  const run = (l) => {
    const r = lab.executar(l);
    saidas.push(`${lab.prompt()}${l}\n${r.saida}`);
    return r;
  };

  it('todo passo de terminal tem solução, e toda pergunta tem a primeira opção certa com explicação', () => {
    for (const p of PASSOS) {
      if (p.pergunta) {
        expect(p.pergunta.opcoes.length, p.id).toBeGreaterThanOrEqual(3);
        for (const o of p.pergunta.opcoes) expect(o, p.id).toHaveLength(2);
      } else expect(SOLUCOES[p.id], `falta a solução de ${p.id}`).toBeTruthy();
      expect(p.dicas, p.id).toHaveLength(3);
    }
    for (const m of MODULOS_HOMELAB) expect(m.fixacao.length, m.id).toBeGreaterThanOrEqual(1);
  });

  for (const passo of PASSOS.filter((p) => !p.pergunta)) {
    it(`${passo.id}: começa faltando e passa depois dos comandos`, () => {
      if (passo.falha) lab.processar({ f: passo.falha });
      expect(tudoOk(lab, passo), `${passo.id} já passava antes dos comandos`).toBe(false);
      for (const s of SOLUCOES[passo.id]) s(lab, run);
      const faltam = passo.verificar(lab).filter((r) => !r.ok).map((r) => `${r.c} ${r.m ?? ''}`);
      expect(faltam, `${passo.id}\n${saidas.slice(-8).join('\n')}`).toEqual([]);
    });
  }

  it('no fim, com o web em 2 réplicas, o cluster do simulado está entregue', () => {
    expect(SIMULADO.verificar(lab).every((r) => r.ok)).toBe(false); // são 3 réplicas
    naCp1('kubectl scale deployment web --replicas=2')(lab, run);
    lab.avancar(30_000);
    expect(SIMULADO.verificar(lab).filter((r) => !r.ok)).toEqual([]);
  });

  it('o registro refaz o mesmo lab (é assim que o progresso volta ao abrir a página)', () => {
    const copia = new Lab({ registro: JSON.parse(JSON.stringify(lab.registro)) });
    const ver = (l) => { l.sessao.maquina = 'cp1'; l.sessao.root = false; return l.executar('kubectl get nodes').saida; };
    const original = ver(lab);
    expect(original).toContain('Ready');
    expect(ver(copia)).toBe(original);
    for (const p of PASSOS.filter((x) => !x.pergunta)) expect(tudoOk(copia, p), p.id).toBe(tudoOk(lab, p));
  });
});

describe('Home Lab: o que um Ubuntu de verdade responderia', () => {
  it('sem sudo, os comandos de root falham com a mensagem real', () => {
    const lab = new Lab();
    lab.executar('ssh cp1');
    expect(lab.executar('swapoff -a').saida).toMatch(/swapoff/);
    expect(lab.executar('swapoff -a').codigo).not.toBe(0);
    expect(lab.executar('apt-get install -y containerd').saida).toMatch(/Permission denied|are you root/);
  });

  it('kubeadm init com a swap ligada para no preflight', () => {
    const lab = new Lab();
    lab.executar('ssh cp1');
    const r = lab.executar('sudo kubeadm init');
    expect(r.codigo).not.toBe(0);
  });

  it('sem os pacotes, o kubectl nem existe ainda', () => {
    const lab = new Lab();
    lab.executar('ssh cp1');
    expect(lab.executar('kubectl get nodes').saida).toMatch(/Command 'kubectl' not found/);
  });
});

describe('Home Lab: o inglês', () => {
  const caminho = new URL('../src/i18n/en/conteudo/homelab.json', import.meta.url);
  it('existe, com os mesmos módulos, passos, dicas, critérios e perguntas', () => {
    expect(existsSync(caminho)).toBe(true);
    const en = JSON.parse(readFileSync(caminho, 'utf8'));
    const erros = [];
    const igual = (pt, x, onde) => {
      if (typeof pt === 'string') { if (typeof x !== 'string' || !x.trim()) erros.push(`${onde}: falta`); else if ((pt.match(/<code>/g) ?? []).length !== (x.match(/<code>/g) ?? []).length) erros.push(`${onde}: <code>`); return; }
      if (Array.isArray(pt)) { if (!Array.isArray(x) || x.length !== pt.length) erros.push(`${onde}: ${pt.length} itens`); else pt.forEach((y, i) => igual(y, x[i], `${onde}[${i}]`)); return; }
      for (const k of Object.keys(pt)) igual(pt[k], x?.[k], `${onde}.${k}`);
    };
    for (const m of MODULOS_HOMELAB) {
      igual({ titulo: m.titulo, fixacao: m.fixacao }, en[m.id], m.id);
      for (const p of m.passos) {
        const pt = { titulo: p.titulo, objetivo: p.objetivo, porque: p.porque, cka: p.cka, dicas: p.dicas };
        if (p.criterios) pt.criterios = p.criterios;
        if (p.pergunta) Object.assign(pt, { enunciado: p.pergunta.enunciado, opcoes: p.pergunta.opcoes });
        igual(pt, en[p.id], p.id);
      }
    }
    igual({ titulo: SIMULADO.titulo, objetivo: SIMULADO.objetivo }, en[SIMULADO.id], SIMULADO.id);
    expect(erros).toEqual([]);
  });
});

describe('Home Lab: --help', () => {
  it('os utilitários do Ubuntu respondem --help na saída padrão, com código 0', () => {
    const lab = new Lab();
    lab.executar('ssh cp1');
    for (const cmd of ['swapoff --help', 'sysctl --help', 'systemctl --help', 'modprobe -h', 'sed --help', 'curl -h']) {
      const r = lab.executar(cmd);
      expect(r.codigo, cmd).toBe(0);
      expect(r.saida, cmd).toMatch(/usage|Usage|USAGE|OPTIONS/);
    }
  });
});

describe('Home Lab: o relógio e o Tab', () => {
  const montarCp1 = () => {
    const lab = new Lab();
    for (const s of ['hl-swap', 'hl-modulos', 'hl-sysctl', 'hl-containerd', 'hl-cgroup', 'hl-repo', 'hl-pacotes', 'hl-init', 'hl-kubeconfig']) for (const f of SOLUCOES[s]) f(lab, (l) => lab.executar(l));
    return lab;
  };

  it('a aba aberta muito tempo: refeito do registro, o cluster tem a mesma idade', () => {
    const lab = montarCp1();
    for (let i = 0; i < 600; i++) lab.avancar(1000); // vira um { t: 600000 } só no registro
    const copia = new Lab({ registro: lab.registro });
    expect(copia.cluster.agora).toBe(lab.cluster.agora);
    expect(copia.agora).toBe(lab.agora);
  });

  it('o Tab só enxerga o cluster de onde o kubectl chegaria', () => {
    const lab = montarCp1();
    lab.executar('ssh cp1');
    expect(lab.clusterAlcancavel()).toBe(lab.cluster);
    lab.executar('exit');
    expect(lab.clusterAlcancavel()).toBeNull(); // o notebook não tem kubectl
    lab.executar('ssh worker1');
    expect(lab.clusterAlcancavel()).toBeNull(); // nem o worker, nem o kubeconfig
  });
});

describe('Home Lab: o vim num arquivo do root', () => {
  it('sem sudo: avisa [readonly] ao abrir e, ao salvar, diz para usar sudo; com sudo, comentar a swap no fstab funciona', () => {
    const lab = new Lab();
    lab.executar('ssh cp1');
    const comentar = (texto) => texto.replace('\n/swap.img', '\n# /swap.img');

    const semSudo = lab.executar('vim /etc/fstab');
    expect(semSudo.editar.aviso).toContain('sudo vim /etc/fstab');
    const falhou = semSudo.editar.concluir(comentar(semSudo.editar.texto));
    expect(falhou.codigo).toBe(1);
    expect(falhou.saida).toContain('E212');
    expect(falhou.saida).toContain('sudo vim /etc/fstab');

    const comSudo = lab.executar('sudo vim /etc/fstab');
    expect(comSudo.editar.aviso).toBeUndefined();
    expect(comSudo.editar.concluir(comentar(comSudo.editar.texto)).codigo).toBe(0);
    expect(lab.executar('grep swap /etc/fstab').saida).toMatch(/^# \/swap\.img/m);
  });
});
