// O Linux de cada máquina do home lab (Ubuntu 24.04): arquivos, swap, módulos do kernel, sysctl, pacotes (apt) e
// serviços (systemd). Nada roda de verdade: cada comando muda este estado e responde como o Ubuntu responderia, com as
// mesmas mensagens de erro (inclusive as de quem esqueceu o sudo). O que é do Kubernetes (kubeadm, kubectl, etcdctl,
// crictl) fica em kube.js.

export const USUARIO = 'aluno';
export const HOME = '/home/aluno';
export const UID = 1000;

export const VERSOES_K8S = { '1.36': '1.36.4', '1.37': '1.37.1' }; // o último patch de cada repositório do pkgs.k8s.io
export const CHAVE_GPG_ARMOR = '-----BEGIN PGP PUBLIC KEY BLOCK-----\n\nmQENBGMHoXcBCADukGOEQyleViOgtkMVa7hKifP6POCTh+98xNW4TfHK/nBJN2sm\nu4XaiUmtB9UuGt9jl8VxQg4hOMRf40coIwHsNwtSrc2R9v5Kgpvcv537QVIigVHH\n=W0yW\n-----END PGP PUBLIC KEY BLOCK-----\n';
export const CHAVE_GPG_BINARIA = '\u0099\u0001\r\u0004c\u0007¡w\u0001\b\u0000î\u0090c\u0084C)^V# ä\u008bCZî¸J\u0089óú<à\u0093\u0087ï|ÅÔØMñÊþ[k8s-apt-keyring]';

const FSTAB = `# /etc/fstab: static file system information.
#
# Use 'blkid' to print the universally unique identifier for a
# device; this may be used with UUID= as a more robust way to name devices
# that works even if disks are added and removed. See fstab(5).
#
# <file system> <mount point>   <type>  <options>       <dump>  <pass>
/dev/disk/by-uuid/9c1f2e7a-4b1d-4c55-8f0e-2a7d3c9b1e44 / ext4 defaults 0 1
/swap.img\tnone\tswap\tsw\t0\t0
`;

const OS_RELEASE = `PRETTY_NAME="Ubuntu 24.04.3 LTS"
NAME="Ubuntu"
VERSION_ID="24.04"
VERSION="24.04.3 LTS (Noble Numbat)"
VERSION_CODENAME=noble
ID=ubuntu
ID_LIKE=debian
HOME_URL="https://www.ubuntu.com/"
UBUNTU_CODENAME=noble
`;

/** As máquinas do lab: o seu notebook e três VMs vazias na mesma rede. */
export const MAQUINAS = [
  { nome: 'notebook', ip: '172.18.0.1', notebook: true },
  { nome: 'cp1', ip: '172.18.0.2', indice: 0 },
  { nome: 'worker1', ip: '172.18.0.3', indice: 1 },
  { nome: 'worker2', ip: '172.18.0.4', indice: 2 },
];
const HOSTS = `127.0.0.1 localhost\n${MAQUINAS.filter((m) => !m.notebook).map((m) => `${m.ip} ${m.nome}`).join('\n')}\n`;

const arquivo = (texto, dono = 'root', modo = 0o644) => ({ texto, dono, modo });

export function novaMaquina({ nome, ip, notebook = false, indice = null }) {
  const m = {
    nome, ip, notebook, indice,
    boots: 1,
    swap: !notebook,
    modulos: new Set(['ext4', 'ip_tables', 'x_tables']),
    sysctl: { 'net.ipv4.ip_forward': '0', 'net.bridge.bridge-nf-call-iptables': '1', 'net.bridge.bridge-nf-call-ip6tables': '1' },
    pacotes: new Map([['curl', '8.5.0-2ubuntu10.6'], ['gpg', '2.4.4-2ubuntu17.3'], ['ca-certificates', '20240203'], ['apt-transport-https', '2.8.3']]),
    hold: new Set(),
    servicos: {}, // nome → { ativo, habilitado, desde, parado (o aluno parou de propósito) }
    arquivos: new Map(),
    dirs: new Set(['/', '/etc', '/home', HOME, '/root', '/tmp', '/opt', '/var', '/var/lib', '/usr', '/usr/bin', '/etc/apt', '/etc/apt/sources.list.d', '/etc/apt/keyrings', '/etc/modules-load.d', '/etc/sysctl.d', '/proc', '/proc/sys', '/proc/sys/net', '/proc/sys/net/ipv4', '/run', '/var/log']),
    listasApt: null, // o que o último apt-get update leu (null: nunca rodou)
    kube: { papel: null }, // papel: 'control-plane' | 'worker'; clusterId: de qual cluster ele faz parte
  };
  m.arquivos.set('/etc/hostname', arquivo(`${nome}\n`));
  m.arquivos.set('/etc/hosts', arquivo(HOSTS));
  m.arquivos.set('/etc/os-release', arquivo(OS_RELEASE));
  m.arquivos.set('/etc/apt/sources.list.d/ubuntu.sources', arquivo('Types: deb\nURIs: http://archive.ubuntu.com/ubuntu\nSuites: noble noble-updates noble-backports\nComponents: main restricted universe multiverse\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\n'));
  m.arquivos.set(`${HOME}/.bashrc`, arquivo('# ~/.bashrc: executed by bash(1) for non-login shells.\n', USUARIO));
  if (!notebook) m.arquivos.set('/etc/fstab', arquivo(FSTAB));
  return m;
}

// ---------- caminhos e permissões ----------
export function resolver(cwd, caminho, home = HOME) {
  if (!caminho) return cwd;
  let p = caminho.replace(/^~(?=\/|$)/, home);
  if (!p.startsWith('/')) p = `${cwd}/${p}`;
  const partes = [];
  for (const x of p.split('/')) {
    if (!x || x === '.') continue;
    if (x === '..') partes.pop();
    else partes.push(x);
  }
  return `/${partes.join('/')}`;
}
export const pai = (p) => p.replace(/\/[^/]+$/, '') || '/';
export const base = (p) => p.split('/').pop();

/** Arquivos que o Linux inventa na hora (o /proc). */
export function lerVirtual(m, p) {
  if (p === '/proc/sys/net/ipv4/ip_forward') return `${m.sysctl['net.ipv4.ip_forward']}\n`;
  if (p === '/proc/swaps') return `Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n${m.swap ? '/swap.img                               file\t\t4194300\t\t0\t\t-2\n' : ''}`;
  if (p === '/proc/sys/net/bridge/bridge-nf-call-iptables') return m.modulos.has('br_netfilter') ? `${m.sysctl['net.bridge.bridge-nf-call-iptables']}\n` : undefined;
  return undefined;
}

export const existeDir = (m, p) => m.dirs.has(p);
export const existe = (m, p) => m.arquivos.has(p) || m.dirs.has(p) || lerVirtual(m, p) !== undefined;

/** Pode ler? root lê tudo; o aluno lê o que é dele e o que tem leitura para todos (o admin.conf é 600). */
export function podeLer(m, p, root) {
  const a = m.arquivos.get(p);
  return root || !a || a.dono === USUARIO || (a.modo & 0o004) !== 0;
}

/** Pode gravar? root grava tudo; o aluno só na casa dele e no /tmp (e no que já é dele). */
export function podeGravar(m, p, root) {
  if (root) return true;
  const a = m.arquivos.get(p);
  if (a) return a.dono === USUARIO;
  const dir = pai(p);
  return dir === HOME || dir.startsWith(`${HOME}/`) || dir === '/tmp' || dir.startsWith('/tmp/');
}

export function gravar(m, p, texto, { root, anexar = false } = {}) {
  const antes = m.arquivos.get(p);
  m.arquivos.set(p, { texto: anexar && antes ? antes.texto + texto : texto, dono: antes?.dono ?? (root ? 'root' : USUARIO), modo: antes?.modo ?? 0o644 });
  m.mudou = true;
}

export function mkdirP(m, p) {
  const partes = p.split('/').filter(Boolean);
  for (let i = 1; i <= partes.length; i++) m.dirs.add(`/${partes.slice(0, i).join('/')}`);
}

/** O que está dentro de uma pasta: nomes, com / no fim das subpastas. */
export function listar(m, dir) {
  const nomes = new Set();
  const prefixo = dir === '/' ? '/' : `${dir}/`;
  for (const p of [...m.arquivos.keys(), ...m.dirs]) {
    if (!p.startsWith(prefixo) || p === dir) continue;
    const resto = p.slice(prefixo.length);
    if (!resto) continue;
    const [primeiro, ...mais] = resto.split('/');
    nomes.add(mais.length || m.dirs.has(`${prefixo}${primeiro}`) ? `${primeiro}/` : primeiro);
  }
  return [...nomes].sort();
}

// ---------- o estado do sistema ----------
/** Linhas do fstab que ligam a swap (sem # na frente). */
export const swapNoFstab = (m) => (m.arquivos.get('/etc/fstab')?.texto ?? '').split('\n').some((l) => /^\s*[^#\s]\S*\s+\S+\s+swap\s/.test(l));

/** Os módulos que sobem no boot (/etc/modules-load.d/*.conf). */
export function modulosDoBoot(m) {
  const mods = new Set();
  for (const [p, a] of m.arquivos) {
    if (!p.startsWith('/etc/modules-load.d/') || !p.endsWith('.conf')) continue;
    for (const l of a.texto.split('\n')) if (l.trim() && !/^\s*[#;]/.test(l)) mods.add(l.trim());
  }
  return mods;
}

/** As chaves do sysctl que sobem no boot (e no sysctl --system), na ordem dos arquivos. */
export function sysctlDoBoot(m) {
  const valores = [];
  const arquivos = [...m.arquivos.keys()].filter((p) => (p.startsWith('/etc/sysctl.d/') && p.endsWith('.conf')) || p === '/etc/sysctl.conf').sort();
  for (const p of arquivos) {
    for (const l of m.arquivos.get(p).texto.split('\n')) {
      const x = l.match(/^\s*([\w.-]+)\s*=\s*(\S+)\s*$/);
      if (x && !l.trim().startsWith('#')) valores.push({ arquivo: p, chave: x[1], valor: x[2] });
    }
  }
  return valores;
}

export const instalado = (m, pkg) => m.pacotes.has(pkg);
export const servico = (m, nome) => (m.servicos[nome] ??= { ativo: false, habilitado: false, desde: 0 });

/** O containerd lê o config.toml: com SystemdCgroup = true, ele usa o mesmo driver de cgroup do kubelet. */
export function systemdCgroup(m) {
  const cfg = m.arquivos.get('/etc/containerd/config.toml')?.texto;
  return !!cfg && /^\s*SystemdCgroup\s*=\s*true\s*$/m.test(cfg);
}

export const containerdRodando = (m) => instalado(m, 'containerd') && servico(m, 'containerd').ativo;

/** Reiniciar: o que não foi gravado em arquivo some. */
export function reiniciar(m, agora) {
  m.boots++;
  m.swap = swapNoFstab(m);
  m.modulos = new Set(['ext4', 'ip_tables', 'x_tables', ...modulosDoBoot(m)]);
  m.sysctl = { 'net.ipv4.ip_forward': '0', 'net.bridge.bridge-nf-call-iptables': '1', 'net.bridge.bridge-nf-call-ip6tables': '1' };
  for (const { chave, valor } of sysctlDoBoot(m)) if (chave in m.sysctl) m.sysctl[chave] = valor;
  for (const s of Object.values(m.servicos)) {
    s.ativo = s.habilitado;
    s.desde = agora;
    s.cgroupLido = undefined;
  }
  if (instalado(m, 'containerd')) servico(m, 'containerd').cgroupLido = systemdCgroup(m);
}

// ---------- apt ----------
const UBUNTU = {
  containerd: '1.7.28-0ubuntu1~24.04.1', runc: '1.3.0-0ubuntu2~24.04.1', 'etcd-client': '3.5.16-1ubuntu0.1', socat: '1.8.0.0-4build3', conntrack: '1:1.4.8-1ubuntu1',
  jq: '1.7.1-3build1', vim: '2:9.1.0016-1ubuntu7.8', curl: '8.5.0-2ubuntu10.6', gpg: '2.4.4-2ubuntu17.3', 'ca-certificates': '20240203', 'apt-transport-https': '2.8.3',
};
const DO_K8S = (minor) => ({ kubelet: `${VERSOES_K8S[minor]}-1.1`, kubeadm: `${VERSOES_K8S[minor]}-1.1`, kubectl: `${VERSOES_K8S[minor]}-1.1`, 'cri-tools': `${minor}.0-1.1`, 'kubernetes-cni': '1.7.1-1.1' });
const DEPENDENCIAS = { containerd: ['runc'], kubelet: ['kubernetes-cni', 'conntrack'], kubeadm: ['cri-tools'] };

/** O repositório do Kubernetes configurado: { minor, chave } (ou um problema: { erro }). */
export function repoK8s(m) {
  for (const [p, a] of m.arquivos) {
    if (!p.startsWith('/etc/apt/sources.list.d/')) continue;
    const linha = a.texto.split('\n').find((l) => /pkgs\.k8s\.io/.test(l) && !l.trim().startsWith('#'));
    if (!linha) continue;
    const x = linha.match(/^deb\s+\[signed-by=(\S+)\]\s+https:\/\/pkgs\.k8s\.io\/core:\/stable:\/v(1\.\d+)\/deb\/\s+\/\s*$/);
    if (!x) return { erro: 'malformado', linha, arquivo: p };
    return { minor: x[2], chave: x[1], arquivo: p };
  }
  return null;
}

export function aptGet(ctx) {
  const { m, args, root } = ctx;
  const sub = args.find((a) => !a.startsWith('-'));
  const sim = args.some((a) => a === '-y' || a === '--yes' || a === '-qy' || a === '-yq');
  if (!sub) return { out: 'apt 2.8.3 (amd64)\nUsage: apt-get [options] command\n\nMost used commands:\n  update - Retrieve new lists of packages\n  upgrade - Perform an upgrade\n  install - Install new packages (pkg is libc6 not libc6.deb)\n  remove - Remove packages\n', codigo: 0 };
  if (sub === 'update') {
    if (!root) return { out: 'Reading package lists... Done\n', err: 'E: Could not open lock file /var/lib/apt/lists/lock - open (13: Permission denied)\nE: Unable to lock directory /var/lib/apt/lists/\n', codigo: 100 };
    let out = 'Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease\nGet:2 http://archive.ubuntu.com/ubuntu noble-updates InRelease [126 kB]\nHit:3 http://archive.ubuntu.com/ubuntu noble-backports InRelease\nGet:4 http://security.ubuntu.com/ubuntu noble-security InRelease [126 kB]\n';
    const repo = repoK8s(m);
    let err = '';
    let k8s = null;
    if (repo?.erro) {
      return { out, err: `E: Malformed entry 1 in list file ${repo.arquivo} (Component)\nE: The list of sources could not be read.\n`, codigo: 100 };
    } else if (repo) {
      const url = `https://prod-cdn.packages.k8s.io/repositories/isv:/kubernetes:/core:/stable:/v${repo.minor}/deb`;
      const chave = m.arquivos.get(repo.chave);
      if (!VERSOES_K8S[repo.minor]) {
        err += `E: Failed to fetch https://pkgs.k8s.io/core:/stable:/v${repo.minor}/deb/InRelease  403  Forbidden [IP: 104.18.0.164 443]\nE: The repository 'https://pkgs.k8s.io/core:/stable:/v${repo.minor}/deb  InRelease' is not signed.\n`;
      } else if (!chave || chave.texto !== CHAVE_GPG_BINARIA) {
        out += `Get:5 ${url}  InRelease [1,227 B]\n`;
        err += `${chave ? '' : `W: Signature by key DE15B14486CD377B9E876E1A234654DA9A296436 uses weak algorithm\n`}Err:5 ${url}  InRelease\n  The following signatures couldn't be verified because the public key is not available: NO_PUBKEY 234654DA9A296436\nE: The repository 'https://pkgs.k8s.io/core:/stable:/v${repo.minor}/deb  InRelease' is not signed.\nN: Updating from such a repository can't be done securely, and is therefore disabled by default.\n`;
      } else {
        out += `Get:5 ${url}  InRelease [1,227 B]\nGet:6 ${url}  Packages [6,051 B]\n`;
        k8s = repo.minor;
      }
    }
    m.listasApt = { k8s };
    out += 'Fetched 258 kB in 1s (241 kB/s)\nReading package lists... Done\n';
    return { out, err, codigo: err.includes('E: ') ? 100 : 0 };
  }
  if (!['install', 'upgrade', 'remove', 'purge'].includes(sub)) return { err: `E: Invalid operation ${sub}\n`, codigo: 100 };
  if (!root) return { err: 'E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)\nE: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?\n', codigo: 100 };
  const disponiveis = { ...(m.listasApt ? UBUNTU : {}), ...(m.listasApt?.k8s ? DO_K8S(m.listasApt.k8s) : {}) };
  const pedidos = args.slice(args.indexOf(sub) + 1).filter((a) => !a.startsWith('-'));
  const trocaHold = args.includes('--allow-change-held-packages');
  let out = 'Reading package lists... Done\nBuilding dependency tree... Done\nReading state information... Done\n';
  if (sub === 'remove' || sub === 'purge') {
    for (const p of pedidos) {
      if (m.hold.has(p) && !trocaHold) return { out, err: 'E: Held packages were changed and -y was used without --allow-change-held-packages.\n', codigo: 100 };
      m.pacotes.delete(p);
    }
    return { out: `${out}Removing ${pedidos.join(', ')} ...\n`, codigo: 0 };
  }
  if (sub === 'upgrade') {
    const presos = [...m.hold].filter((p) => m.pacotes.has(p));
    return { out: `${out}Calculating upgrade... Done\n${presos.length ? `The following packages have been kept back:\n  ${presos.sort().join(' ')}\n` : ''}0 upgraded, 0 newly installed, 0 to remove and ${presos.length} not upgraded.\n`, codigo: 0 };
  }
  if (!pedidos.length) return { out: `${out}0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.\n`, codigo: 0 };
  const plano = [];
  for (const pedido of pedidos) {
    const [nome, versao] = pedido.split('=');
    if (!disponiveis[nome]) return { out, err: `E: Unable to locate package ${nome}\n`, codigo: 100 };
    if (versao && versao !== disponiveis[nome]) {
      // Pedir uma versão de outro minor: o repositório configurado só tem um.
      return { out, err: `E: Version '${versao}' for '${nome}' was not found\n`, codigo: 100 };
    }
    if (m.hold.has(nome) && m.pacotes.get(nome) !== disponiveis[nome] && !trocaHold) {
      return { out, err: `${sim ? '' : ''}E: Held packages were changed and -y was used without --allow-change-held-packages.\n`, codigo: 100 };
    }
    plano.push(nome, ...(DEPENDENCIAS[nome] ?? []).filter((d) => !m.pacotes.has(d) && disponiveis[d]));
  }
  const novos = [...new Set(plano)].filter((p) => m.pacotes.get(p) !== disponiveis[p]);
  if (!novos.length) return { out: `${out}${pedidos.map((p) => `${p.split('=')[0]} is already the newest version (${m.pacotes.get(p.split('=')[0])}).`).join('\n')}\n0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.\n`, codigo: 0 };
  const atualizados = novos.filter((p) => m.pacotes.has(p));
  out += `The following ${atualizados.length === novos.length ? 'packages will be upgraded' : 'NEW packages will be installed'}:\n  ${novos.join(' ')}\n${novos.length - atualizados.length} upgraded, ${novos.length - atualizados.length} newly installed, 0 to remove and 0 not upgraded.\n`.replace(/^(\d+) upgraded, (\d+) newly/m, `${atualizados.length} upgraded, ${novos.length - atualizados.length} newly`);
  for (const p of novos) {
    out += `Setting up ${p} (${disponiveis[p]}) ...\n`;
    m.pacotes.set(p, disponiveis[p]);
    ctx.lab?.aoInstalar(m, p);
  }
  if (novos.includes('containerd') && !atualizados.includes('containerd')) out += 'Created symlink /etc/systemd/system/multi-user.target.wants/containerd.service → /usr/lib/systemd/system/containerd.service.\n';
  if (novos.includes('kubelet') && !atualizados.includes('kubelet')) out += 'Created symlink /etc/systemd/system/multi-user.target.wants/kubelet.service → /usr/lib/systemd/system/kubelet.service.\n';
  out += 'Processing triggers for man-db (2.12.0-4build2) ...\n';
  return { out, codigo: 0 };
}

export function aptMark(ctx) {
  const { m, args, root } = ctx;
  const [sub, ...pkgs] = args;
  if (sub === 'showhold') return { out: [...m.hold].sort().map((p) => `${p}\n`).join(''), codigo: 0 };
  if (!['hold', 'unhold'].includes(sub)) return { err: `E: Invalid operation ${sub ?? ''}\n`, codigo: 100 };
  if (!root) return { err: 'E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)\nE: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?\n', codigo: 100 };
  let out = '';
  for (const p of pkgs) {
    if (!m.pacotes.has(p)) {
      out += `E: Unable to locate package ${p}\n`;
      continue;
    }
    if (sub === 'hold') {
      out += m.hold.has(p) ? `${p} was already set on hold.\n` : `${p} set on hold.\n`;
      m.hold.add(p);
    } else {
      out += m.hold.has(p) ? `Canceled hold on ${p}.\n` : `${p} was already not on hold.\n`;
      m.hold.delete(p);
    }
  }
  return { out, codigo: 0 };
}

// ---------- os comandos de sempre ----------
export function free(ctx) {
  const { m, args } = ctx;
  const h = args.includes('-h');
  const swap = m.swap ? (h ? '4.0Gi' : '4194300') : (h ? '0B' : '0');
  return {
    out: `               total        used        free      shared  buff/cache   available
Mem:      ${h ? '       3.8Gi       612Mi       2.4Gi       1.1Mi       1.0Gi       3.2Gi' : '     4005304      626848     2524880        1136     1051664     3378456'}
Swap:     ${h ? `      ${swap.padStart(6)}          0B      ${swap.padStart(6)}` : `   ${swap.padStart(9)}           0   ${swap.padStart(9)}`}
`,
    codigo: 0,
  };
}

export function swapon(ctx) {
  const { m, args } = ctx;
  if (args.includes('--show') || !args.length) return { out: m.swap ? 'NAME      TYPE SIZE USED PRIO\n/swap.img file   4G   0B   -2\n' : '', codigo: 0 };
  if (!ctx.root) return { err: 'swapon: /swap.img: swapon failed: Operation not permitted\n', codigo: 255 };
  m.swap = true;
  return { codigo: 0 };
}

export function swapoff(ctx) {
  const { m, args } = ctx;
  if (!args.includes('-a') && !args.includes('/swap.img')) return { err: 'Usage:\n swapoff [options] [<spec>]\n\nDisable devices and files for paging and swapping.\n', codigo: 2 };
  if (!m.swap) return { codigo: 0 };
  if (!ctx.root) return { err: 'swapoff: /swap.img: swapoff failed: Operation not permitted\n', codigo: 255 };
  m.swap = false;
  return { codigo: 0 };
}

export function lsmod(ctx) {
  const tamanhos = { overlay: 212992, br_netfilter: 32768, ext4: 1081344, ip_tables: 32768, x_tables: 65536, bridge: 421888 };
  const mods = [...ctx.m.modulos];
  if (mods.includes('br_netfilter')) mods.push('bridge');
  return { out: `Module                  Size  Used by\n${mods.map((x) => `${x.padEnd(24)}${String(tamanhos[x] ?? 16384).padStart(7)}  0\n`).join('')}`, codigo: 0 };
}

const MODULOS_CONHECIDOS = new Set(['overlay', 'br_netfilter', 'ip_vs', 'ip_vs_rr', 'nf_conntrack', 'bridge']);
export function modprobe(ctx) {
  const { m, args } = ctx;
  const mods = args.filter((a) => !a.startsWith('-'));
  if (!mods.length) return { err: 'modprobe: ERROR: missing parameters. See -h.\n', codigo: 1 };
  for (const mod of mods) {
    if (!MODULOS_CONHECIDOS.has(mod) && !m.modulos.has(mod)) return { err: `modprobe: FATAL: Module ${mod} not found in directory /lib/modules/6.8.0-90-generic\n`, codigo: 1 };
    if (m.modulos.has(mod)) continue;
    if (!ctx.root) return { err: `modprobe: ERROR: could not insert '${mod}': Operation not permitted\n`, codigo: 1 };
    m.modulos.add(mod);
  }
  return { codigo: 0 };
}

export function sysctl(ctx) {
  const { m, args, root } = ctx;
  const chaveExiste = (k) => k in m.sysctl && (!k.startsWith('net.bridge.') || m.modulos.has('br_netfilter'));
  const semArquivo = (k) => `sysctl: cannot stat /proc/sys/${k.replaceAll('.', '/')}: No such file or directory\n`;
  if (args.includes('--system') || args.includes('-p')) {
    let out = '';
    let err = '';
    const vistos = new Set();
    for (const { arquivo, chave, valor } of sysctlDoBoot(m)) {
      if (!vistos.has(arquivo)) out += `* Applying ${arquivo} ...\n`;
      vistos.add(arquivo);
      if (!chaveExiste(chave)) {
        err += semArquivo(chave);
        continue;
      }
      if (!root) {
        err += `sysctl: permission denied on key "${chave}"\n`;
        continue;
      }
      m.sysctl[chave] = valor;
      out += `${chave} = ${valor}\n`;
    }
    return { out, err, codigo: err ? 255 : 0 };
  }
  const escrever = args.includes('-w');
  let out = '';
  let err = '';
  for (const a of args.filter((x) => !x.startsWith('-'))) {
    const [k, v] = a.split('=');
    if (!chaveExiste(k)) {
      err += semArquivo(k);
      continue;
    }
    if (v !== undefined) {
      if (!escrever && !a.includes('=')) continue;
      if (!root) {
        err += `sysctl: permission denied on key "${k}"\n`;
        continue;
      }
      m.sysctl[k] = v;
    }
    out += `${k} = ${m.sysctl[k]}\n`;
  }
  return { out, err, codigo: err ? 255 : 0 };
}

export function uname(ctx) {
  return { out: ctx.args.includes('-r') ? '6.8.0-90-generic\n' : ctx.args.includes('-a') ? `Linux ${ctx.m.nome} 6.8.0-90-generic #91-Ubuntu SMP PREEMPT_DYNAMIC x86_64 x86_64 x86_64 GNU/Linux\n` : 'Linux\n', codigo: 0 };
}

export function ip(ctx) {
  const { m, args } = ctx;
  if (args[0] === 'route' || args[0] === 'r') return { out: `default via 172.18.0.254 dev eth0 proto static\n172.18.0.0/24 dev eth0 proto kernel scope link src ${m.ip}\n`, codigo: 0 };
  if (args.includes('-br') || args.includes('-brief')) return { out: `lo               UNKNOWN        127.0.0.1/8 ::1/128\neth0             UP             ${m.ip}/24\n`, codigo: 0 };
  return { out: `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000\n    inet 127.0.0.1/8 scope host lo\n2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000\n    inet ${m.ip}/24 brd 172.18.0.255 scope global eth0\n`, codigo: 0 };
}
