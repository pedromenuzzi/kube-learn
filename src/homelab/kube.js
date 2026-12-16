// O Kubernetes do home lab: o kubeadm (init, join, token, reset, upgrade, certs), o kubelet como serviço do systemd,
// o crictl, o etcdctl/etcdutl (backup e restore) e a ponte do kubectl para o cluster simulado (src/k8s). O cluster só
// nasce no `kubeadm init`; até lá, o kubectl responde como o de verdade sem kubeconfig.
import { parse as lerYamlTexto } from 'yaml';
import { Cluster } from '../k8s/cluster.js';
import { IMAGENS, referencia } from '../k8s/imagens.js';
import { hexDe } from '../k8s/aleatorio.js';
import { HOME, USUARIO, instalado, servico, containerdRodando, systemdCgroup, mkdirP, gravar, existeDir } from './linux.js';

const PKI = ['ca.crt', 'ca.key', 'apiserver.crt', 'apiserver.key', 'apiserver-kubelet-client.crt', 'apiserver-kubelet-client.key', 'front-proxy-ca.crt', 'front-proxy-ca.key', 'front-proxy-client.crt', 'front-proxy-client.key', 'sa.key', 'sa.pub',
  'etcd/ca.crt', 'etcd/ca.key', 'etcd/server.crt', 'etcd/server.key', 'etcd/peer.crt', 'etcd/peer.key', 'etcd/healthcheck-client.crt', 'etcd/healthcheck-client.key', 'apiserver-etcd-client.crt', 'apiserver-etcd-client.key'];
export const COMPONENTES = ['etcd', 'kube-apiserver', 'kube-controller-manager', 'kube-scheduler'];

const v = (pacote) => (pacote ? `v${pacote.split('-')[0]}` : null);
export const versaoKubeadm = (m) => v(m.pacotes.get('kubeadm'));

// ---------- o kubelet ----------
/**
 * O kubelet desta máquina: { ok } ou { ok: false, ativo, linhas } (o que o journal mostra). Ele só fica de pé com a
 * configuração do kubeadm, sem swap, com o containerd no ar e com o mesmo driver de cgroup do containerd.
 */
export function estadoKubelet(lab, m) {
  if (!instalado(m, 'kubelet')) return { ok: false, existe: false };
  const s = servico(m, 'kubelet');
  if (!s.ativo) return { ok: false, existe: true, ativo: false, linhas: [] };
  const falha = (...linhas) => ({ ok: false, existe: true, ativo: true, reiniciando: true, linhas });
  if (!m.arquivos.has('/var/lib/kubelet/config.yaml')) {
    return falha('"command failed" err="failed to load kubelet config file, path: /var/lib/kubelet/config.yaml, error: failed to load Kubelet config file /var/lib/kubelet/config.yaml, error failed to read kubelet config file \\"/var/lib/kubelet/config.yaml\\", error: open /var/lib/kubelet/config.yaml: no such file or directory"');
  }
  if (m.swap) return falha('"command failed" err="failed to run Kubelet: running with swap on is not supported, please disable swap or set --fail-swap-on flag to false"');
  if (!containerdRodando(m)) {
    return falha('"command failed" err="failed to run Kubelet: validate service connection: validate CRI v1 runtime API for endpoint \\"unix:///var/run/containerd/containerd.sock\\": rpc error: code = Unavailable desc = connection error: desc = \\"transport: Error while dialing: dial unix /var/run/containerd/containerd.sock: connect: no such file or directory\\""');
  }
  if (!servico(m, 'containerd').cgroupLido) {
    return falha('"Failed to start ContainerManager" err="failed to initialize top level QOS containers: root container [kubepods] doesn\'t exist"',
      '"Unhandled Error" err="misconfiguration: kubelet cgroup driver: \\"systemd\\" is different from the container runtime cgroup driver: \\"cgroupfs\\" (SystemdCgroup = false in /etc/containerd/config.toml)"');
  }
  if (m.kube.papel === 'worker' && m.kube.clusterId !== lab.clusterId) {
    return falha(`"Unable to register node with API server" err="Post \\"https://${lab.endpoint ?? '172.18.0.2:6443'}/api/v1/nodes\\": tls: failed to verify certificate: x509: certificate signed by unknown authority" node="${m.nome}"`);
  }
  return { ok: true, existe: true, ativo: true };
}

// ---------- os arquivos que o kubeadm escreve ----------
const kubeconfig = (usuario, servidor) => `apiVersion: v1
clusters:
- cluster:
    certificate-authority-data: LS0tLS1CRUdJTiBDRVJUSUZJQ0FURS0tLS0tCk1JSURCVENDQWUyZ0F3SUJBZ0lJVk5rUjNYZzZ...
    server: https://${servidor}
  name: kubernetes
contexts:
- context:
    cluster: kubernetes
    user: ${usuario}
  name: ${usuario}@kubernetes
current-context: ${usuario}@kubernetes
kind: Config
users:
- name: ${usuario}
  user:
    client-certificate-data: LS0tLS1CRUdJTiBDRVJUSUZJQ0FURS0tLS0tCk1JSURLVENDQWhHZ0F3SUJBZ0lJ...
    client-key-data: LS0tLS1CRUdJTiBSU0EgUFJJVkFURSBLRVktLS0tLQpNSUlFb3dJQkFBS0NBUUVB...
`;

export function manifestoEstatico(comp, { versao, ip, podCidr }) {
  const imagem = comp === 'etcd' ? 'registry.k8s.io/etcd:3.6.4-0' : `registry.k8s.io/${comp}:${versao}`;
  const comandos = {
    etcd: ['etcd', `--advertise-client-urls=https://${ip}:2379`, '--cert-file=/etc/kubernetes/pki/etcd/server.crt', '--client-cert-auth=true', '--data-dir=/var/lib/etcd',
      `--initial-advertise-peer-urls=https://${ip}:2380`, `--initial-cluster=cp1=https://${ip}:2380`, '--key-file=/etc/kubernetes/pki/etcd/server.key', `--listen-client-urls=https://127.0.0.1:2379,https://${ip}:2379`,
      '--name=cp1', '--peer-cert-file=/etc/kubernetes/pki/etcd/peer.crt', '--peer-key-file=/etc/kubernetes/pki/etcd/peer.key', '--snapshot-count=10000', '--trusted-ca-file=/etc/kubernetes/pki/etcd/ca.crt'],
    'kube-apiserver': ['kube-apiserver', `--advertise-address=${ip}`, '--allow-privileged=true', '--authorization-mode=Node,RBAC', '--client-ca-file=/etc/kubernetes/pki/ca.crt', '--enable-admission-plugins=NodeRestriction',
      '--etcd-cafile=/etc/kubernetes/pki/etcd/ca.crt', '--etcd-certfile=/etc/kubernetes/pki/apiserver-etcd-client.crt', '--etcd-keyfile=/etc/kubernetes/pki/apiserver-etcd-client.key', '--etcd-servers=https://127.0.0.1:2379',
      '--secure-port=6443', '--service-account-issuer=https://kubernetes.default.svc.cluster.local', '--service-account-key-file=/etc/kubernetes/pki/sa.pub', '--service-account-signing-key-file=/etc/kubernetes/pki/sa.key',
      '--service-cluster-ip-range=10.96.0.0/12', '--tls-cert-file=/etc/kubernetes/pki/apiserver.crt', '--tls-private-key-file=/etc/kubernetes/pki/apiserver.key'],
    'kube-controller-manager': ['kube-controller-manager', '--authentication-kubeconfig=/etc/kubernetes/controller-manager.conf', '--authorization-kubeconfig=/etc/kubernetes/controller-manager.conf', '--bind-address=127.0.0.1',
      ...(podCidr ? [`--allocate-node-cidrs=true`, `--cluster-cidr=${podCidr}`] : []), '--cluster-name=kubernetes', '--cluster-signing-cert-file=/etc/kubernetes/pki/ca.crt', '--cluster-signing-key-file=/etc/kubernetes/pki/ca.key',
      '--controllers=*,bootstrapsigner,tokencleaner', '--kubeconfig=/etc/kubernetes/controller-manager.conf', '--leader-elect=true', '--root-ca-file=/etc/kubernetes/pki/ca.crt', '--service-account-private-key-file=/etc/kubernetes/pki/sa.key', '--use-service-account-credentials=true'],
    'kube-scheduler': ['kube-scheduler', '--authentication-kubeconfig=/etc/kubernetes/scheduler.conf', '--authorization-kubeconfig=/etc/kubernetes/scheduler.conf', '--bind-address=127.0.0.1', '--kubeconfig=/etc/kubernetes/scheduler.conf', '--leader-elect=true'],
  }[comp];
  const volumes = {
    etcd: [['etcd-certs', '/etc/kubernetes/pki/etcd', 'DirectoryOrCreate'], ['etcd-data', '/var/lib/etcd', 'DirectoryOrCreate']],
    'kube-apiserver': [['ca-certs', '/etc/ssl/certs', 'DirectoryOrCreate'], ['k8s-certs', '/etc/kubernetes/pki', 'DirectoryOrCreate']],
    'kube-controller-manager': [['k8s-certs', '/etc/kubernetes/pki', 'DirectoryOrCreate'], ['kubeconfig', '/etc/kubernetes/controller-manager.conf', 'FileOrCreate']],
    'kube-scheduler': [['kubeconfig', '/etc/kubernetes/scheduler.conf', 'FileOrCreate']],
  }[comp];
  return `apiVersion: v1
kind: Pod
metadata:
  labels:
    component: ${comp}
    tier: control-plane
  name: ${comp}
  namespace: kube-system
spec:
  containers:
  - command:
${comandos.map((c) => `    - ${c}`).join('\n')}
    image: ${imagem}
    imagePullPolicy: IfNotPresent
    name: ${comp}
    volumeMounts:
${volumes.map(([nome, caminho]) => `    - mountPath: ${caminho}\n      name: ${nome}`).join('\n')}
  hostNetwork: true
  priority: 2000001000
  priorityClassName: system-node-critical
  volumes:
${volumes.map(([nome, caminho, tipo]) => `  - hostPath:\n      path: ${caminho}\n      type: ${tipo}\n    name: ${nome}`).join('\n')}
status: {}
`;
}

const CONFIG_KUBELET = `apiVersion: kubelet.config.k8s.io/v1beta1
authentication:
  anonymous:
    enabled: false
  webhook:
    enabled: true
  x509:
    clientCAFile: /etc/kubernetes/pki/ca.crt
cgroupDriver: systemd
clusterDNS:
- 10.96.0.10
clusterDomain: cluster.local
kind: KubeletConfiguration
rotateCertificates: true
staticPodPath: /etc/kubernetes/manifests
`;

/** O kubeadm init escreve isto (os certificados, os kubeconfigs, os manifestos dos pods estáticos e a config do kubelet). */
function escreverArquivosDoControlPlane(m, init) {
  for (const d of ['/etc/kubernetes', '/etc/kubernetes/pki', '/etc/kubernetes/pki/etcd', '/etc/kubernetes/manifests', '/var/lib/kubelet', '/var/lib/etcd', '/var/lib/etcd/member']) mkdirP(m, d);
  for (const p of PKI) m.arquivos.set(`/etc/kubernetes/pki/${p}`, { texto: p.endsWith('.key') ? '-----BEGIN RSA PRIVATE KEY-----\n(chave)\n-----END RSA PRIVATE KEY-----\n' : '-----BEGIN CERTIFICATE-----\n(certificado)\n-----END CERTIFICATE-----\n', dono: 'root', modo: p.endsWith('.key') ? 0o600 : 0o644 });
  for (const [nome, usuario] of [['admin.conf', 'kubernetes-admin'], ['super-admin.conf', 'kubernetes-super-admin'], ['controller-manager.conf', 'system:kube-controller-manager'], ['scheduler.conf', 'system:kube-scheduler'], ['kubelet.conf', 'system:node:cp1']]) {
    m.arquivos.set(`/etc/kubernetes/${nome}`, { texto: kubeconfig(usuario, `${m.ip}:6443`), dono: 'root', modo: 0o600 });
  }
  for (const comp of COMPONENTES) m.arquivos.set(`/etc/kubernetes/manifests/${comp}.yaml`, { texto: manifestoEstatico(comp, { ...init, ip: m.ip }), dono: 'root', modo: 0o600 });
  m.arquivos.set('/var/lib/kubelet/config.yaml', { texto: CONFIG_KUBELET, dono: 'root', modo: 0o644 });
  m.arquivos.set('/var/lib/etcd/member/snap/db', { texto: 'etcd-data:atual', dono: 'root', modo: 0o600 });
  mkdirP(m, '/var/lib/etcd/member/snap');
}

function apagarArquivosDoKube(m) {
  for (const p of [...m.arquivos.keys()]) if (p.startsWith('/etc/kubernetes/') || p.startsWith('/var/lib/kubelet/') || p.startsWith('/var/lib/etcd')) m.arquivos.delete(p);
  for (const d of [...m.dirs]) if (d.startsWith('/etc/kubernetes/') || d.startsWith('/var/lib/kubelet/') || d.startsWith('/var/lib/etcd/')) m.dirs.delete(d);
  m.dirs.add('/etc/kubernetes');
  m.dirs.add('/etc/kubernetes/manifests');
}

// ---------- kubeadm ----------
const ERRO_PREFLIGHT = (erros) => `error execution phase preflight: [preflight] Some fatal errors occurred:\n${erros.map((e) => `\t[ERROR ${e}\n`).join('')}[preflight] If you know what you are doing, you can make a check non-fatal with \`--ignore-preflight-errors=...\`\nTo see the stack trace of this error execute with --v=5 or higher\n`;

/** As checagens que o kubeadm faz antes de mexer na máquina (as fatais e os avisos). */
function preflight(lab, m, root, { join = false } = {}) {
  const erros = [];
  const avisos = [];
  if (!root) return { erros: ['IsPrivilegedUser]: user is not running as root'], avisos };
  if (!containerdRodando(m)) erros.push('CRI]: container runtime is not running: output: time="2026-10-16T12:00:00Z" level=fatal msg="validate service connection: validate CRI v1 runtime API for endpoint \\"unix:///var/run/containerd/containerd.sock\\": rpc error: code = Unavailable desc = connection error: desc = \\"transport: Error while dialing: dial unix /var/run/containerd/containerd.sock: connect: no such file or directory\\""\n, error: exit status 1');
  if (m.sysctl['net.ipv4.ip_forward'] !== '1') erros.push('FileContent--proc-sys-net-ipv4-ip_forward]: /proc/sys/net/ipv4/ip_forward contents are not set to 1');
  if (!instalado(m, 'kubelet')) erros.push('FileExisting-kubelet]: kubelet not found in system path');
  if (!instalado(m, 'conntrack')) erros.push('FileExisting-conntrack]: conntrack not found in system path');
  const jaTem = join ? m.arquivos.has('/etc/kubernetes/kubelet.conf') : m.arquivos.has('/etc/kubernetes/manifests/kube-apiserver.yaml');
  if (jaTem) {
    if (join) erros.push('FileAvailable--etc-kubernetes-kubelet.conf]: /etc/kubernetes/kubelet.conf already exists');
    else {
      erros.push('Port-6443]: Port 6443 is in use', 'FileAvailable--etc-kubernetes-manifests-kube-apiserver.yaml]: /etc/kubernetes/manifests/kube-apiserver.yaml already exists');
      if (m.dirs.has('/var/lib/etcd/member')) erros.push('DirAvailable--var-lib-etcd]: /var/lib/etcd is not empty');
    }
  }
  if (m.swap) avisos.push('Swap]: swap is supported for cgroup v2 only. The kubelet must be properly configured to use swap. Please refer to https://kubernetes.io/docs/concepts/architecture/nodes/#swap-memory, or disable swap on the node');
  if (instalado(m, 'kubelet') && !servico(m, 'kubelet').habilitado) avisos.push("Service-Kubelet]: kubelet service is not enabled, please run 'systemctl enable kubelet.service'");
  if (instalado(m, 'containerd') && !m.arquivos.has('/etc/containerd/config.toml')) {
    avisos.push('detected that the sandbox image "registry.k8s.io/pause:3.8" of the container runtime is inconsistent with that used by kubeadm. It is recommended to use "registry.k8s.io/pause:3.10" as the CRI sandbox image.');
  }
  return { erros, avisos };
}

const textoAvisos = (avisos) => avisos.map((a) => (a.includes(']: ') ? `\t[WARNING ${a}\n` : `W1016 12:00:01.204118    4211 checks.go:846] ${a}\n`)).join('');

const KUBELET_NAO_SAUDAVEL = `[kubelet-check] Waiting for a healthy kubelet at http://127.0.0.1:10248/healthz. This can take up to 4m0s
[kubelet-check] The kubelet is not healthy after 4m0.000507s

Unfortunately, an error has occurred, likely caused by:
\t- The kubelet is not running
\t- The kubelet is unhealthy due to a misconfiguration of the node in some way (required cgroups disabled)

If you are on a systemd-powered system, you can try to troubleshoot the error with the following commands:
\t- 'systemctl status kubelet'
\t- 'journalctl -xeu kubelet'
`;

function opcoesDe(args) {
  const o = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith('--')) continue;
    const [k, val] = a.slice(2).split('=');
    o[k] = val ?? (args[i + 1] && !args[i + 1].startsWith('-') ? args[++i] : true);
  }
  return o;
}

export function kubeadm(ctx) {
  const { lab, m, args, root } = ctx;
  if (!instalado(m, 'kubeadm')) return { err: 'kubeadm: command not found\n', codigo: 127 };
  const [sub, ...resto] = args.filter((a, i) => i > 0 || !a.startsWith('-'));
  const o = opcoesDe(resto);
  const versao = versaoKubeadm(m);
  if (!sub || sub === 'help' || o.help) return { out: AJUDA_KUBEADM, codigo: 0 };
  if (sub === 'version') return { out: o.output === 'short' || resto.includes('-o') ? `${versao}\n` : `kubeadm version: &version.Info{Major:"1", Minor:"${versao.split('.')[1]}", GitVersion:"${versao}", GoVersion:"go1.25.3", Compiler:"gc", Platform:"linux/amd64"}\n`, codigo: 0 };

  if (sub === 'init') {
    if (m.nome !== 'cp1') return { err: lab.nota('Neste lab o control plane é a cp1: rode o kubeadm init lá. Os workers entram depois, com kubeadm join.'), codigo: 1 };
    const { erros, avisos } = preflight(lab, m, root);
    let out = `[init] Using Kubernetes version: ${versao}\n[preflight] Running pre-flight checks\n${textoAvisos(avisos)}`;
    if (erros.length) return { out, err: ERRO_PREFLIGHT(erros), codigo: 1 };
    const podCidr = typeof o['pod-network-cidr'] === 'string' ? o['pod-network-cidr'] : null;
    if (o['apiserver-advertise-address'] && o['apiserver-advertise-address'] !== m.ip) {
      return { out, err: `error execution phase preflight: [preflight] Some fatal errors occurred:\n\t[ERROR Port-6443]: unable to bind to ${o['apiserver-advertise-address']}:6443: cannot assign requested address\n`, codigo: 1 };
    }
    const init = { versao, podCidr };
    out += `[preflight] Pulling images required for setting up a Kubernetes cluster\n[preflight] This might take a minute or two, depending on the speed of your internet connection\n[preflight] You can also perform this action beforehand using 'kubeadm config images pull'
[certs] Using certificateDir folder "/etc/kubernetes/pki"
[certs] Generating "ca" certificate and key
[certs] Generating "apiserver" certificate and key
[certs] apiserver serving cert is signed for DNS names [cp1 kubernetes kubernetes.default kubernetes.default.svc kubernetes.default.svc.cluster.local] and IPs [10.96.0.1 ${m.ip}]
[certs] Generating "etcd/ca" certificate and key
[certs] Generating "etcd/server" certificate and key
[certs] Generating "sa" key and public key
[kubeconfig] Using kubeconfig folder "/etc/kubernetes"
[kubeconfig] Writing "admin.conf" kubeconfig file
[kubeconfig] Writing "super-admin.conf" kubeconfig file
[kubeconfig] Writing "kubelet.conf" kubeconfig file
[kubeconfig] Writing "controller-manager.conf" kubeconfig file
[kubeconfig] Writing "scheduler.conf" kubeconfig file
[etcd] Creating static Pod manifest for local etcd in "/etc/kubernetes/manifests"
[control-plane] Using manifest folder "/etc/kubernetes/manifests"
[control-plane] Creating static Pod manifest for "kube-apiserver"
[control-plane] Creating static Pod manifest for "kube-controller-manager"
[control-plane] Creating static Pod manifest for "kube-scheduler"
[kubelet-start] Writing kubelet environment file with flags to file "/var/lib/kubelet/kubeadm-flags.env"
[kubelet-start] Writing kubelet configuration to file "/var/lib/kubelet/config.yaml"
[kubelet-start] Starting the kubelet
[wait-control-plane] Waiting for the kubelet to boot up the control plane as static Pods from directory "/etc/kubernetes/manifests"
`;
    escreverArquivosDoControlPlane(m, init);
    const k = servico(m, 'kubelet');
    k.ativo = true;
    k.versaoRodando = v(m.pacotes.get('kubelet'));
    m.kube.papel = 'control-plane';
    const kubelet = estadoKubelet(lab, m);
    if (!kubelet.ok) return { out: out + KUBELET_NAO_SAUDAVEL, err: 'error execution phase wait-control-plane: could not initialize a Kubernetes cluster\nTo see the stack trace of this error execute with --v=5 or higher\n', codigo: 1 };
    lab.criarCluster(init);
    const { token, hash } = lab.novoToken();
    out += `[kubelet-check] Waiting for a healthy kubelet at http://127.0.0.1:10248/healthz. This can take up to 4m0s
[kubelet-check] The kubelet is healthy after 1.001853426s
[control-plane-check] Waiting for healthy control plane components. This can take up to 4m0s
[control-plane-check] kube-controller-manager is healthy after 2.12s
[control-plane-check] kube-scheduler is healthy after 2.84s
[control-plane-check] kube-apiserver is healthy after 4.50s
[upload-config] Storing the configuration used in ConfigMap "kubeadm-config" in the "kube-system" Namespace
[mark-control-plane] Marking the node cp1 as control-plane by adding the labels: [node-role.kubernetes.io/control-plane node.kubernetes.io/exclude-from-external-load-balancers]
[mark-control-plane] Marking the node cp1 as control-plane by adding the taints [node-role.kubernetes.io/control-plane:NoSchedule]
[bootstrap-token] Using token: ${token}
[bootstrap-token] Configuring bootstrap tokens, cluster-info ConfigMap, RBAC Roles
[addons] Applied essential addon: CoreDNS
[addons] Applied essential addon: kube-proxy

Your Kubernetes control-plane has initialized successfully!

To start using your cluster, you need to run the following as a regular user:

  mkdir -p $HOME/.kube
  sudo cp -i /etc/kubernetes/admin.conf $HOME/.kube/config
  sudo chown $(id -u):$(id -g) $HOME/.kube/config

Alternatively, if you are the root user, you can run:

  export KUBECONFIG=/etc/kubernetes/admin.conf

You should now deploy a pod network to the cluster.
Run "kubectl apply -f [podnetwork].yaml" with one of the options listed at:
  https://kubernetes.io/docs/concepts/cluster-administration/addons/

Then you can join any number of worker nodes by running the following on each as root:

kubeadm join ${m.ip}:6443 --token ${token} \\
\t--discovery-token-ca-cert-hash sha256:${hash}
`;
    return { out, codigo: 0 };
  }

  if (sub === 'join') {
    const { erros, avisos } = preflight(lab, m, root, { join: true });
    let out = `[preflight] Running pre-flight checks\n${textoAvisos(avisos)}`;
    if (erros.length) return { out, err: ERRO_PREFLIGHT(erros), codigo: 1 };
    const endpoint = resto.find((a) => !a.startsWith('-') && /:\d+$/.test(a) && a !== o.token && a !== o['discovery-token-ca-cert-hash']);
    const alvo = endpoint?.replace(/^cp1:/, '172.18.0.2:');
    if (!lab.cluster || !lab.apiNoAr() || alvo !== lab.endpoint) {
      return { out, err: `error execution phase preflight: couldn't validate the identity of the API Server: Get "https://${endpoint ?? 'localhost:6443'}/api/v1/namespaces/kube-public/configmaps/cluster-info?timeout=10s": dial tcp ${endpoint ?? '127.0.0.1:6443'}: connect: connection refused\nTo see the stack trace of this error execute with --v=5 or higher\n`, codigo: 1 };
    }
    if (m.nome === 'cp1') return { err: lab.nota('A cp1 já é o control plane deste cluster: o join é para os workers.'), codigo: 1 };
    const tok = lab.tokens.find((x) => x.token === o.token);
    if (!o.token || !tok) return { out, err: `error execution phase preflight: couldn't validate the identity of the API Server: could not find a JWS signature in the cluster-info ConfigMap for token ID "${String(o.token ?? '').split('.')[0]}"\nTo see the stack trace of this error execute with --v=5 or higher\n`, codigo: 1 };
    const hash = String(o['discovery-token-ca-cert-hash'] ?? '');
    if (hash !== `sha256:${lab.hashCa}` && !o['discovery-token-unsafe-skip-ca-verification']) {
      return { out, err: `error execution phase preflight: couldn't validate the identity of the API Server: cluster CA found in cluster-info ConfigMap is invalid: none of the public keys "sha256:${lab.hashCa}" are pinned\nTo see the stack trace of this error execute with --v=5 or higher\n`, codigo: 1 };
    }
    for (const d of ['/etc/kubernetes', '/etc/kubernetes/pki', '/var/lib/kubelet']) mkdirP(m, d);
    m.arquivos.set('/etc/kubernetes/kubelet.conf', { texto: kubeconfig(`system:node:${m.nome}`, lab.endpoint), dono: 'root', modo: 0o600 });
    m.arquivos.set('/etc/kubernetes/pki/ca.crt', { texto: '-----BEGIN CERTIFICATE-----\n(certificado)\n-----END CERTIFICATE-----\n', dono: 'root', modo: 0o644 });
    m.arquivos.set('/var/lib/kubelet/config.yaml', { texto: CONFIG_KUBELET, dono: 'root', modo: 0o644 });
    m.kube = { papel: 'worker', clusterId: lab.clusterId };
    const k = servico(m, 'kubelet');
    k.ativo = true;
    k.versaoRodando = v(m.pacotes.get('kubelet'));
    out += `[preflight] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...
[preflight] Use 'kubeadm init phase upload-config kubeadm --config your-config-file' to re-upload it.
[kubelet-start] Writing kubelet configuration to file "/var/lib/kubelet/config.yaml"
[kubelet-start] Writing kubelet environment file with flags to file "/var/lib/kubelet/kubeadm-flags.env"
[kubelet-start] Starting the kubelet
[kubelet-check] Waiting for a healthy kubelet at http://127.0.0.1:10248/healthz. This can take up to 4m0s
`;
    if (!estadoKubelet(lab, m).ok) return { out: out.replace(/\[kubelet-check\][^\n]*\n$/, '') + KUBELET_NAO_SAUDAVEL, err: 'error execution phase kubelet-start: failed while waiting for the kubelet to start\nTo see the stack trace of this error execute with --v=5 or higher\n', codigo: 1 };
    lab.registrarNode(m);
    out += `[kubelet-check] The kubelet is healthy after 1.002182637s
[kubelet-start] Waiting for the kubelet to perform the TLS Bootstrap

This node has joined the cluster:
* Certificate signing request was sent to apiserver and a response was received.
* The Kubelet was informed of the new secure connection details.

Run 'kubectl get nodes' on the control-plane to see this node join the cluster.

`;
    return { out, codigo: 0 };
  }

  if (sub === 'token') {
    if (!root) return { err: 'failed to load admin kubeconfig: open /etc/kubernetes/admin.conf: permission denied\nTo see the stack trace of this error execute with --v=5 or higher\n', codigo: 1 };
    if (m.kube.papel !== 'control-plane' || !lab.cluster) return { err: 'failed to load admin kubeconfig: open /etc/kubernetes/admin.conf: no such file or directory\nTo see the stack trace of this error execute with --v=5 or higher\n', codigo: 1 };
    if (!lab.apiNoAr()) return { err: `failed to list bootstrap tokens: Get "https://${lab.endpoint}/api/v1/namespaces/kube-system/secrets?fieldSelector=type%3Dbootstrap.kubernetes.io%2Ftoken": dial tcp ${lab.endpoint}: connect: connection refused\n`, codigo: 1 };
    if (resto[0] === 'list') {
      return { out: `TOKEN                     TTL         EXPIRES                USAGES                   DESCRIPTION                                                EXTRA GROUPS\n${lab.tokens.map((x) => `${x.token}   23h         2026-10-17T12:00:00Z   authentication,signing   ${x.inicial ? 'The default bootstrap token generated by \'kubeadm init\'.' : '<none>'}${x.inicial ? '   ' : '                                                   '}system:bootstrappers:kubeadm:default-node-token`).join('\n')}\n`, codigo: 0 };
    }
    if (resto[0] === 'create') {
      const { token, hash } = lab.novoToken();
      return { out: resto.includes('--print-join-command') ? `kubeadm join ${lab.endpoint} --token ${token} --discovery-token-ca-cert-hash sha256:${hash} \n` : `${token}\n`, codigo: 0 };
    }
    return { err: `unknown command "${resto[0] ?? ''}" for "kubeadm token"\n`, codigo: 1 };
  }

  if (sub === 'reset') {
    if (!root) return { err: '[preflight] Running pre-flight checks\nerror execution phase preflight: [preflight] Some fatal errors occurred:\n\t[ERROR IsPrivilegedUser]: user is not running as root\n', codigo: 1 };
    if (!o.force && !resto.includes('-f')) return { out: "W1016 12:00:00.000000    4211 preflight.go:56] [reset] WARNING: Changes made to this host by 'kubeadm init' or 'kubeadm join' will be reverted.\n[reset] Are you sure you want to proceed? [y/N]: \n", err: lab.nota('Este terminal não responde perguntas: use kubeadm reset -f.'), codigo: 1 };
    const eraCp = m.kube.papel === 'control-plane';
    apagarArquivosDoKube(m);
    m.kube = { papel: null };
    if (eraCp) lab.destruirCluster();
    else if (lab.cluster) lab.desregistrarKubelet(m);
    return { out: `[reset] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n[preflight] Running pre-flight checks\n[reset] Deleted contents of the etcd data directory: /var/lib/etcd\n[reset] Stopping the kubelet service\n[reset] Unmounting mounted directories in "/var/lib/kubelet"\n[reset] Deleting contents of directories: [/etc/kubernetes/manifests /var/lib/kubelet /etc/kubernetes/pki]\n[reset] Deleting files: [/etc/kubernetes/admin.conf /etc/kubernetes/super-admin.conf /etc/kubernetes/kubelet.conf /etc/kubernetes/controller-manager.conf /etc/kubernetes/scheduler.conf]\n\nThe reset process does not clean CNI configuration. To do so, you must remove /etc/cni/net.d\n\nThe reset process does not reset or clean up iptables rules or IPVS tables.\n\nThe reset process does not clean your kubeconfig files and you must remove them manually.\nPlease, check the contents of the $HOME/.kube/config file.\n`, codigo: 0 };
  }

  if (sub === 'certs') {
    if (resto[0] !== 'check-expiration') return { err: `unknown command "${resto[0] ?? ''}" for "kubeadm certs"\nRun 'kubeadm certs --help' for usage.\n`, codigo: 1 };
    if (!root || m.kube.papel !== 'control-plane') return { err: 'error reading configuration: failed to load admin kubeconfig: open /etc/kubernetes/admin.conf: permission denied\n', codigo: 1 };
    const linha = (nome, ca) => `${nome.padEnd(25)}Oct 16, 2027 12:00 UTC   364d            ${ca.padEnd(23)}no\n`;
    return { out: `[check-expiration] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n\nCERTIFICATE                EXPIRES                  RESIDUAL TIME   CERTIFICATE AUTHORITY   EXTERNALLY MANAGED\n${linha('admin.conf', 'ca')}${linha('apiserver', 'ca')}${linha('apiserver-etcd-client', 'etcd-ca')}${linha('apiserver-kubelet-client', 'ca')}${linha('controller-manager.conf', 'ca')}${linha('etcd-healthcheck-client', 'etcd-ca')}${linha('etcd-peer', 'etcd-ca')}${linha('etcd-server', 'etcd-ca')}${linha('front-proxy-client', 'front-proxy-ca')}${linha('scheduler.conf', 'ca')}${linha('super-admin.conf', 'ca')}\nCERTIFICATE AUTHORITY   EXPIRES                  RESIDUAL TIME   EXTERNALLY MANAGED\nca                      Oct 14, 2036 12:00 UTC   9y              no\netcd-ca                 Oct 14, 2036 12:00 UTC   9y              no\nfront-proxy-ca          Oct 14, 2036 12:00 UTC   9y              no\n`, codigo: 0 };
  }

  if (sub === 'upgrade') return upgrade(ctx, resto, o, versao);
  if (sub === 'config' && resto[0] === 'images') return { out: ['kube-apiserver', 'kube-controller-manager', 'kube-scheduler', 'kube-proxy'].map((c) => `registry.k8s.io/${c}:${versao}\n`).join('') + 'registry.k8s.io/coredns/coredns:v1.12.4\nregistry.k8s.io/pause:3.10\nregistry.k8s.io/etcd:3.6.4-0\n', codigo: 0 };
  return { err: `unknown command "${sub}" for "kubeadm"\nRun 'kubeadm --help' for usage.\n`, codigo: 1 };
}

function upgrade(ctx, resto, o, versao) {
  const { lab, m, root } = ctx;
  const [acao, alvoBruto] = resto.filter((a) => !a.startsWith('-'));
  if (!root) return { err: 'couldn\'t create a Kubernetes client from file "/etc/kubernetes/admin.conf": failed to load admin kubeconfig: open /etc/kubernetes/admin.conf: permission denied\n', codigo: 1 };
  if (acao === 'node') {
    if (m.kube.papel !== 'worker') return { err: lab.nota('O kubeadm upgrade node é para os outros nodes (os workers). Na cp1 use kubeadm upgrade apply.'), codigo: 1 };
    m.kube.upgradeNode = versao;
    return { out: `[upgrade] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n[preflight] Running pre-flight checks\n[preflight] Skipping prepull. Not a control plane node.\n[upgrade] Skipping phase. Not a control plane node.\n[upgrade/kubelet-config] The kubelet configuration for this node was successfully upgraded!\n[upgrade/addon] Skipping the addon/coredns phase. Not a control plane node.\n[upgrade/addon] Skipping the addon/kube-proxy phase. Not a control plane node.\n`, codigo: 0 };
  }
  if (m.kube.papel !== 'control-plane' || !lab.cluster) return { err: 'couldn\'t create a Kubernetes client from file "/etc/kubernetes/admin.conf": failed to load admin kubeconfig: open /etc/kubernetes/admin.conf: no such file or directory\n', codigo: 1 };
  const atual = lab.cluster.versao;
  if (acao === 'plan') {
    const alvo = versao > atual ? versao : null;
    return { out: `[preflight] Running pre-flight checks.\n[upgrade/config] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n[upgrade] Running cluster health checks\n[upgrade] Fetching available versions to upgrade to\n[upgrade/versions] Cluster version: ${atual}\n[upgrade/versions] kubeadm version: ${versao}\n[upgrade/versions] Target version: v1.37.1\n[upgrade/versions] Latest version in the v1.${atual.split('.')[1]} series: ${atual}\n\n${alvo || versao === 'v1.36.4' ? `Components that must be upgraded manually after you have upgraded the control plane with 'kubeadm upgrade apply':\nCOMPONENT   NODE      CURRENT   TARGET\nkubelet     cp1       ${atual}   v1.37.1\n\nUpgrade to the latest stable version:\n\nCOMPONENT                 NODE      CURRENT   TARGET\nkube-apiserver            cp1       ${atual}   v1.37.1\nkube-controller-manager   cp1       ${atual}   v1.37.1\nkube-scheduler            cp1       ${atual}   v1.37.1\nkube-proxy                          ${atual}   v1.37.1\nCoreDNS                             v1.12.4   v1.12.4\netcd                      cp1       3.6.4-0   3.6.4-0\n\nYou can now apply the upgrade by executing the following command:\n\n\tkubeadm upgrade apply v1.37.1\n\n${versao === 'v1.36.4' ? 'Note: Before you can perform this upgrade, you have to update kubeadm to v1.37.1.\n\n' : ''}` : 'Awesome, you\'re up-to-date! Enjoy!\n'}_____________________________________________________________________\n`, codigo: 0 };
  }
  if (acao === 'apply') {
    const alvo = alvoBruto?.startsWith('v') ? alvoBruto : alvoBruto && `v${alvoBruto}`;
    if (!alvo) return { err: '[upgrade] FATAL: missing one or more required arguments. Required arguments: [version]\n', codigo: 1 };
    const out = `[upgrade] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n[preflight] Running pre-flight checks.\n[upgrade] Running cluster health checks\n[upgrade/init config] Validating the specified upgrade version against the cluster version: ${atual} -> ${alvo}\n`;
    if (alvo !== 'v1.37.1' && alvo !== atual) return { out, err: `[upgrade/version] FATAL: the --version argument is invalid due to these fatal errors:\n\n\t- Specified version to upgrade to "${alvo}" is not available in the release channel\n`, codigo: 1 };
    if (alvo > versao) return { out, err: `[upgrade/version] FATAL: the --version argument is invalid due to these fatal errors:\n\n\t- Specified version to upgrade to "${alvo}" is higher than the kubeadm version "${versao}". Upgrade kubeadm first using the tool you used to install kubeadm\n\nCan be bypassed if you pass the --force flag\n`, codigo: 1 };
    if (!lab.apiNoAr()) return { out, err: `[upgrade/health] FATAL: [preflight] Some fatal errors occurred:\n\t[ERROR ControlPlaneNodesReady]: there are NotReady control-planes in the cluster: [cp1]\n`, codigo: 1 };
    lab.atualizarControlPlane(alvo);
    return { out: `${out}[upgrade] Are you sure you want to proceed? [y/N]: y\n[upgrade/control-plane] Upgrading your static Pod-hosted control plane to version "${alvo}" (timeout: 5m0s)...\n[upgrade/staticpods] Writing new Static Pod manifests to "/etc/kubernetes/tmp/kubeadm-upgraded-manifests"\n[upgrade/staticpods] Moving new manifest to "/etc/kubernetes/manifests/kube-apiserver.yaml" and backing up old manifest to "/etc/kubernetes/tmp/kubeadm-backup-manifests"\n[upgrade/staticpods] Component "kube-apiserver" upgraded successfully!\n[upgrade/staticpods] Component "kube-controller-manager" upgraded successfully!\n[upgrade/staticpods] Component "kube-scheduler" upgraded successfully!\n[upgrade/addon] Applied essential addon: CoreDNS\n[upgrade/addon] Applied essential addon: kube-proxy\n\n[upgrade] SUCCESS! A control plane node of your cluster was upgraded to "${alvo}".\n\n[upgrade] Now please proceed with upgrading the rest of the nodes by following the right order.\n`, codigo: 0 };
  }
  return { err: `unknown command "${acao ?? ''}" for "kubeadm upgrade"\n`, codigo: 1 };
}

const AJUDA_KUBEADM = `

    ┌──────────────────────────────────────────────────────────┐
    │ KUBEADM                                                  │
    │ Easily bootstrap a secure Kubernetes cluster             │
    └──────────────────────────────────────────────────────────┘

Example usage:

    Create a two-machine cluster with one control-plane node
    (which controls the cluster), and one worker node
    (where your workloads, like Pods and Deployments run).

    ┌──────────────────────────────────────────────────────────┐
    │ On the first machine:                                    │
    ├──────────────────────────────────────────────────────────┤
    │ control-plane# kubeadm init                              │
    └──────────────────────────────────────────────────────────┘

    ┌──────────────────────────────────────────────────────────┐
    │ On the second machine:                                   │
    ├──────────────────────────────────────────────────────────┤
    │ worker# kubeadm join <arguments-returned-from-init>      │
    └──────────────────────────────────────────────────────────┘

Usage:
  kubeadm [command]

Available Commands:
  certs       Commands related to handling Kubernetes certificates
  config      Manage configuration for a kubeadm cluster persisted in a ConfigMap in the cluster
  init        Run this command in order to set up the Kubernetes control plane
  join        Run this on any machine you wish to join an existing cluster
  reset       Performs a best effort revert of changes made to this host by 'kubeadm init' or 'kubeadm join'
  token       Manage bootstrap tokens
  upgrade     Upgrade your cluster smoothly to a newer version with this command
  version     Print the version of kubeadm

Flags:
  -h, --help   help for kubeadm

Use "kubeadm [command] --help" for more information about a command.
`;

// ---------- crictl ----------
export function crictl(ctx) {
  const { lab, m, args, root } = ctx;
  if (!instalado(m, 'cri-tools')) return { err: 'crictl: command not found\n', codigo: 127 };
  const sock = '"unix:///run/containerd/containerd.sock"';
  if (!root) return { err: `FATA[0000] validate service connection: validate CRI v1 runtime API for endpoint ${sock}: rpc error: code = Unavailable desc = connection error: desc = "transport: Error while dialing: dial unix /run/containerd/containerd.sock: connect: permission denied"\n`, codigo: 1 };
  if (!containerdRodando(m)) return { err: `FATA[0000] validate service connection: validate CRI v1 runtime API for endpoint ${sock}: rpc error: code = Unavailable desc = connection error: desc = "transport: Error while dialing: dial unix /run/containerd/containerd.sock: connect: no such file or directory"\n`, codigo: 1 };
  const sub = args.find((a) => !a.startsWith('-'));
  const pods = lab.cluster && estadoKubelet(lab, m).ok ? lab.cluster.listar('Pod').filter((p) => p.spec.nodeName === m.nome && p.status?.phase === 'Running') : [];
  const id = (p) => hexDe(p.metadata.uid, 16).slice(0, 13);
  if (sub === 'ps') {
    return { out: `CONTAINER           IMAGE               CREATED             STATE               NAME                      ATTEMPT             POD ID              POD\n${pods.flatMap((p) => p.spec.containers.map((c) => `${id(p)}       ${hexDe(c.image, 16).slice(0, 13)}       2 minutes ago       Running             ${c.name.padEnd(26)}0                   ${hexDe(p.metadata.name, 16).slice(0, 13)}       ${p.metadata.name}`)).join('\n')}${pods.length ? '\n' : ''}`, codigo: 0 };
  }
  if (sub === 'pods') return { out: `POD ID              CREATED             STATE               NAME                      NAMESPACE           ATTEMPT             RUNTIME\n${pods.map((p) => `${hexDe(p.metadata.name, 16).slice(0, 13)}       2 minutes ago       Ready               ${p.metadata.name.padEnd(26)}${p.metadata.namespace.padEnd(20)}0                   (default)`).join('\n')}${pods.length ? '\n' : ''}`, codigo: 0 };
  if (sub === 'images') return { out: `IMAGE                                     TAG                 IMAGE ID            SIZE\n${[...new Set(pods.flatMap((p) => p.spec.containers.map((c) => c.image)))].map((i) => { const r = referencia(i); return `${r.repo.replace(/^docker\.io\/(library\/)?/, 'docker.io/').padEnd(42)}${r.tag.padEnd(20)}${hexDe(i, 16).slice(0, 13)}       20.1MB`; }).join('\n')}\n`, codigo: 0 };
  return { out: 'NAME:\n   crictl - client for CRI\n\nCOMMANDS:\n   ps       List containers\n   pods     List pods\n   images   List images\n   logs     Fetch the logs of a container\n', codigo: 0 };
}

// ---------- etcd ----------
const CERTS_ETCD = { cacert: '/etc/kubernetes/pki/etcd/ca.crt', cert: ['/etc/kubernetes/pki/etcd/server.crt', '/etc/kubernetes/pki/etcd/healthcheck-client.crt', '/etc/kubernetes/pki/apiserver-etcd-client.crt', '/etc/kubernetes/pki/etcd/peer.crt'], key: ['/etc/kubernetes/pki/etcd/server.key', '/etc/kubernetes/pki/etcd/healthcheck-client.key', '/etc/kubernetes/pki/apiserver-etcd-client.key', '/etc/kubernetes/pki/etcd/peer.key'] };
const ts = '2026-10-16T12:00:00.000Z';

export function etcdctl(ctx, { utl = false } = {}) {
  const { lab, m, args, root, env } = ctx;
  const nome = utl ? 'etcdutl' : 'etcdctl';
  if (!instalado(m, 'etcd-client')) return { err: `${nome}: command not found\n`, codigo: 127 };
  const o = opcoesDe(args);
  const pos = args.filter((a, i) => !a.startsWith('-') && !(args[i - 1]?.startsWith('--') && !args[i - 1].includes('=') && ['endpoints', 'cacert', 'cert', 'key', 'data-dir', 'write-out'].includes(args[i - 1].slice(2))) && !(args[i - 1] === '-w'));
  const [sub, acao, arquivoBruto] = pos;
  const caminho = arquivoBruto && ctx.resolver(arquivoBruto);
  if (args.includes('--help') || args.includes('-h') || !sub) return { out: `NAME:\n\t${nome} - A simple command line client for etcd3.\n\nUSAGE:\n\t${nome} [flags]\n\nCOMMANDS:\n${utl ? '\tsnapshot restore\tRestores an etcd member snapshot to an etcd directory\n\tsnapshot status\tGets backend snapshot status of a given file\n' : '\tsnapshot save\t\tStores an etcd node backend snapshot to a given file\n\tsnapshot status\t\t[deprecated] Gets backend snapshot status of a given file\n\tsnapshot restore\t[deprecated] Restores an etcd member snapshot to an etcd directory\n\tmember list\t\tLists all members in the cluster\n\tendpoint health\t\tChecks the healthiness of endpoints specified in `--endpoints` flag\n'}\nOPTIONS:\n      --cacert=""\t\t\t\tverify certificates of TLS-enabled secure servers using this CA bundle\n      --cert=""\t\t\t\t\tidentify secure client using this TLS certificate file\n      --endpoints=[127.0.0.1:2379]\t\tgRPC endpoints\n      --key=""\t\t\t\t\tidentify secure client using this TLS key file\n  -w, --write-out="simple"\t\t\tset the output format (fields, json, protobuf, simple, table)\n`, codigo: 0 };
  if (sub === 'version') return { out: `${nome} version: 3.5.16\nAPI version: 3.5\n`, codigo: 0 };
  if (sub === 'snapshot' && acao === 'status') {
    const a = caminho && m.arquivos.get(caminho);
    if (!a) return { err: `Error: stat ${caminho ?? ''}: no such file or directory\n`, codigo: 1 };
    if (!a.texto.startsWith('etcd-snapshot:')) return { err: 'Error: invalid database\n', codigo: 1 };
    const tabela = (o['write-out'] ?? (args.includes('-w') ? args[args.indexOf('-w') + 1] : '')) === 'table';
    const [, , rv, chaves] = a.texto.trim().split(':');
    return { out: `${utl ? '' : 'Deprecated: Use `etcdutl snapshot status` instead.\n\n'}${tabela ? `+----------+----------+------------+------------+\n|   HASH   | REVISION | TOTAL KEYS | TOTAL SIZE |\n+----------+----------+------------+------------+\n| ${hexDe(a.texto, 8)} | ${rv.padStart(8)} | ${chaves.padStart(10)} |     2.4 MB |\n+----------+----------+------------+------------+\n` : `${hexDe(a.texto, 8)}, ${rv}, ${chaves}, 2.4 MB\n`}`, codigo: 0 };
  }
  if (sub === 'snapshot' && acao === 'restore') {
    const dir = typeof o['data-dir'] === 'string' ? ctx.resolver(o['data-dir']) : ctx.resolver('default.etcd');
    const a = caminho && m.arquivos.get(caminho);
    if (!a) return { err: `Error: stat ${caminho ?? ''}: no such file or directory\n`, codigo: 1 };
    if (!root && !ctx.podeGravar(dir)) return { err: `Error: mkdir ${dir}: permission denied\n`, codigo: 1 };
    if ([...m.arquivos.keys()].some((p) => p.startsWith(`${dir}/`))) return { err: `Error: data-dir "${dir}" not empty or could not be read\n`, codigo: 1 };
    mkdirP(m, `${dir}/member/snap`);
    mkdirP(m, `${dir}/member/wal`);
    m.arquivos.set(`${dir}/member/snap/db`, { texto: a.texto.replace('etcd-snapshot:', 'etcd-data:'), dono: 'root', modo: 0o600 });
    return { out: `${utl ? '' : 'Deprecated: Use `etcdutl snapshot restore` instead.\n\n'}${ts}\tinfo\tsnapshot/v3_snapshot.go:265\trestoring snapshot\t{"path": "${caminho}", "wal-dir": "${dir}/member/wal", "data-dir": "${dir}", "snap-dir": "${dir}/member/snap"}\n${ts}\tinfo\tsnapshot/v3_snapshot.go:293\trestored snapshot\t{"path": "${caminho}", "wal-dir": "${dir}/member/wal", "data-dir": "${dir}", "snap-dir": "${dir}/member/snap"}\n`, codigo: 0 };
  }
  if (utl) return { err: `Error: unknown command "${sub}" for "etcdutl"\n`, codigo: 1 };
  if (env.ETCDCTL_API && env.ETCDCTL_API !== '3') return { err: lab.nota('Com ETCDCTL_API=2 o etcdctl fala a API velha. No Kubernetes é sempre ETCDCTL_API=3 (o padrão desde o etcd 3.4).'), codigo: 1 };
  // Falar com o etcd: precisa estar na cp1 (ou apontar o --endpoints para ela) e com os certificados certos.
  const endpoint = String(o.endpoints ?? '127.0.0.1:2379').replace(/^https?:\/\//, '');
  const local = m.nome === 'cp1' && /^(127\.0\.0\.1|localhost|172\.18\.0\.2):2379$/.test(endpoint);
  const remoto = m.nome !== 'cp1' && /^(172\.18\.0\.2|cp1):2379$/.test(endpoint);
  if (!lab.cluster || !lab.etcdNoAr() || !(local || remoto)) return { err: `{"level":"warn","ts":"${ts}","logger":"etcd-client","caller":"v3@v3.5.16/retry_interceptor.go:63","msg":"retrying of unary invoker failed","target":"etcd-endpoints://0xc000020000/${endpoint}","attempt":0,"error":"rpc error: code = DeadlineExceeded desc = latest balancer error: last connection error: connection error: desc = \\"transport: Error while dialing: dial tcp ${endpoint}: connect: connection refused\\""}\nError: context deadline exceeded\n`, codigo: 1 };
  const temCerts = o.cacert === CERTS_ETCD.cacert && CERTS_ETCD.cert.includes(o.cert) && CERTS_ETCD.key.includes(o.key) && CERTS_ETCD.cert.indexOf(o.cert) === CERTS_ETCD.key.indexOf(o.key);
  if (!temCerts || !/^https:\/\//.test(String(o.endpoints ?? 'https://'))) {
    return { err: `{"level":"warn","ts":"${ts}","logger":"etcd-client","caller":"v3@v3.5.16/retry_interceptor.go:63","msg":"retrying of unary invoker failed","target":"etcd-endpoints://0xc000020000/${endpoint}","attempt":0,"error":"rpc error: code = DeadlineExceeded desc = latest balancer error: last connection error: connection error: desc = \\"${o.cacert ? 'transport: authentication handshake failed: remote error: tls: certificate required' : 'error reading server preface: EOF'}\\""}\nError: context deadline exceeded\n`, codigo: 1 };
  }
  if (!root) return { err: `Error: open ${o.key}: permission denied\n`, codigo: 1 };
  if (sub === 'member') return { out: `${hexDe('membro', 16)}, started, cp1, https://172.18.0.2:2380, https://172.18.0.2:2379, false\n`, codigo: 0 };
  if (sub === 'endpoint') return { out: `https://${endpoint} is healthy: successfully committed proposal: took = 9.38714ms\n`, codigo: 0 };
  if (sub === 'snapshot' && acao === 'save') {
    if (!caminho) return { err: 'Error: snapshot save expects one argument\n', codigo: 1 };
    if (!ctx.podeGravar(caminho) || !existeDir(m, caminho.replace(/\/[^/]+$/, '') || '/')) return { err: `Error: could not open ${caminho}.part (open ${caminho}.part: ${existeDir(m, caminho.replace(/\/[^/]+$/, '') || '/') ? 'permission denied' : 'no such file or directory'})\n`, codigo: 1 };
    const chaves = lab.cluster.todos().length;
    if (lab.cluster.obter('Deployment', 'default', 'web')) lab.fatos.add('backup-com-web');
    gravar(m, caminho, `etcd-snapshot:${lab.indiceDoLog}:${lab.cluster.rv}:${chaves}\n`, { root });
    return { out: `{"level":"info","ts":"${ts}","caller":"snapshot/v3_snapshot.go:65","msg":"created temporary db file","path":"${caminho}.part"}\n{"level":"info","ts":"${ts}","logger":"client","caller":"v3@v3.5.16/maintenance.go:212","msg":"opened snapshot stream; downloading"}\n{"level":"info","ts":"${ts}","caller":"snapshot/v3_snapshot.go:73","msg":"fetching snapshot","endpoint":"https://${endpoint}"}\n{"level":"info","ts":"${ts}","caller":"snapshot/v3_snapshot.go:88","msg":"fetched snapshot","endpoint":"https://${endpoint}","size":"2.4 MB","took":"now"}\n{"level":"info","ts":"${ts}","caller":"snapshot/v3_snapshot.go:97","msg":"saved","path":"${caminho}"}\nSnapshot saved at ${caminho}\n`, codigo: 0 };
  }
  return { err: `Error: unknown command "${[sub, acao].filter(Boolean).join(' ')}" for "etcdctl"\n`, codigo: 1 };
}

/** Lê um manifesto de pod estático: { ok, pod } ou { ok: false, motivo }. */
export function lerManifesto(texto) {
  if (texto === undefined) return { ok: false, motivo: 'sumiu' };
  try {
    const pod = lerYamlTexto(texto);
    const ct = pod?.spec?.containers?.[0];
    if (pod?.kind !== 'Pod' || !ct?.image) return { ok: false, motivo: 'invalido' };
    const r = referencia(ct.image);
    const repo = IMAGENS[r.repo];
    if (!repo?.tags?.[r.tag]) return { ok: false, motivo: 'imagem', pod, imagem: ct.image };
    return { ok: true, pod };
  } catch {
    return { ok: false, motivo: 'yaml' };
  }
}

/** O diretório de dados que o manifesto do etcd monta (o hostPath do volume etcd-data). */
export function dirDoEtcd(pod) {
  return pod?.spec?.volumes?.find((x) => x.name === 'etcd-data')?.hostPath?.path ?? null;
}

export { Cluster, HOME, USUARIO, gravar };
export const cgroupOk = systemdCgroup;
