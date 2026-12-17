// O home lab: o seu notebook e três VMs vazias (cp1, worker1, worker2) que você transforma num cluster com kubeadm,
// passo a passo. Este arquivo é o shell (ssh, sudo, cano, &&, redirecionamento, vim) e a cola entre as máquinas
// (linux.js), o Kubernetes delas (kube.js) e o cluster simulado (src/k8s), que só nasce no kubeadm init.
//
// O lab é guardado como o registro do que o aluno fez (as linhas, os arquivos salvos no editor e o tempo que passou):
// abrir a página de novo refaz tudo, na mesma ordem. É também assim que o restore do etcd volta no tempo: o backup
// guarda em que ponto do registro ele foi tirado.
import { rodarLinha } from '../k8s/linha.js';
import { palavras } from '../k8s/kubectl/argv.js';
import { Cluster, INICIO } from '../k8s/cluster.js';
import { IMAGENS } from '../k8s/imagens.js';
import { hexDe } from '../k8s/aleatorio.js';
import * as L from './linux.js';
import { estadoKubelet, kubeadm, crictl, etcdctl, lerManifesto, dirDoEtcd, COMPONENTES, manifestoEstatico } from './kube.js';
import { URLS, MANIFESTOS, ARQUIVO, ehPodDeCni } from './cni.js';
import { t } from '../i18n.js';

const { HOME, USUARIO } = L;
const TIQUE_MAXIMO = 120_000; // um tique longo (a aba ficou aberta horas) refeito só até 2 minutos
const NAO_PRONTO = 'node.kubernetes.io/not-ready';
const NAO_RESPONDE = 'node.kubernetes.io/unreachable';
const MSG_SEM_CNI = 'container runtime network not ready: NetworkReady=false reason:NetworkPluginNotReady message:Network plugin returns error: cni plugin not initialized';
const DIAS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MESES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n) => String(n).padStart(2, '0');
const hora = (ms) => { const d = new Date(ms); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`; };
const dataSystemd = (ms) => { const d = new Date(ms); return `${DIAS[d.getUTCDay()]} ${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${hora(ms)} UTC`; };
const dataJournal = (ms) => { const d = new Date(ms); return `${MESES[d.getUTCMonth()]} ${p2(d.getUTCDate())} ${hora(ms)}`; };
const fazHa = (ms) => (ms < 60_000 ? `${Math.max(1, Math.floor(ms / 1000))}s ago` : ms < 3_600_000 ? `${Math.floor(ms / 60_000)}min ago` : `${Math.floor(ms / 3_600_000)}h ago`);

const ok = (out = '') => ({ out, codigo: 0 });
const erro = (err, codigo = 1) => ({ err, codigo });

/** Divide a linha nos operadores dados, fora das aspas. → [{ parte, sep }] (sep: o operador que vem depois). */
function dividir(texto, seps) {
  const partes = [];
  let atual = '';
  let aspas = null;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === aspas) aspas = null;
      else if (c === '\\' && aspas === '"') { atual += c + (texto[++i] ?? ''); continue; }
      atual += c;
      continue;
    }
    if (c === '"' || c === "'") { aspas = c; atual += c; continue; }
    if (c === '\\') { atual += c + (texto[++i] ?? ''); continue; }
    const sep = seps.find((s) => texto.startsWith(s, i) && !(s === '|' && (texto[i + 1] === '|' || texto[i - 1] === '|')) && !(s === '&&' && false));
    if (sep) {
      partes.push({ parte: atual, sep });
      atual = '';
      i += sep.length - 1;
      continue;
    }
    atual += c;
  }
  partes.push({ parte: atual, sep: null });
  return partes;
}

/** Tira os redirecionamentos do fim de um comando: > arq, >> arq, 2>&1, 2>/dev/null. */
function redirecoes(cmd) {
  const r = { cmd, saida: null, anexar: false, errNaSaida: false, semErr: false };
  let resto = cmd;
  for (;;) {
    let m;
    if ((m = resto.match(/\s*2>&1\s*$/))) r.errNaSaida = true;
    else if ((m = resto.match(/\s*2>\s*\/dev\/null\s*$/))) r.semErr = true;
    else if ((m = resto.match(/\s*(>>?)\s*("[^"]*"|'[^']*'|[^\s"'<>|]+)\s*$/)) && !/[<>]$/.test(resto.slice(0, resto.length - m[0].length))) {
      r.saida = m[2].replace(/^["']|["']$/g, '');
      r.anexar = m[1] === '>>';
    } else break;
    resto = resto.slice(0, resto.length - m[0].length);
  }
  r.cmd = resto;
  return r;
}

/** O --help dos utilitários do Ubuntu (o começo do texto real): o kubeadm, o etcdctl e o kubectl têm o seu. */
const AJUDAS = {
  swapoff: '\nUsage:\n swapoff [options] [<spec>]\n\nDisable devices and files for paging and swapping.\n\nOptions:\n -a, --all              disable all swaps from /proc/swaps\n -v, --verbose          verbose mode\n\n -h, --help             display this help\n -V, --version          display version\n\nFor more details see swapoff(8).\n',
  swapon: '\nUsage:\n swapon [options] [<spec>]\n\nEnable devices and files for paging and swapping.\n\nOptions:\n -a, --all                enable all swaps from /etc/fstab\n -s, --summary            display summary about used swap devices (DEPRECATED)\n     --show[=<columns>]   display summary in definable table\n\n -h, --help               display this help\n\nFor more details see swapon(8).\n',
  free: '\nUsage:\n free [options]\n\nOptions:\n -b, --bytes         show output in bytes\n -k, --kibi          show output in kibibytes\n -m, --mebi          show output in mebibytes\n -g, --gibi          show output in gibibytes\n -h, --human         show human-readable output\n -t, --total         show total for RAM + swap\n\n     --help     display this help and exit\n\nFor more details see free(1).\n',
  modprobe: 'Usage:\n\tmodprobe [options] [-i] [-b] modulename\n\tmodprobe [options] -a [-i] [-b] modulename [modulename...]\n\tmodprobe [options] -r [-i] modulename\n\nManagement Options:\n\t-a, --all                   Consider every non-argument to\n\t                            be a module name to be inserted\n\t-r, --remove                Remove modules instead of inserting\n\nGeneral Options:\n\t-h, --help                  show this help\n',
  lsmod: 'Usage:\n\tlsmod\n\nShow the status of modules in the Linux Kernel.\n',
  sysctl: '\nUsage:\n sysctl [options] [variable[=value] ...]\n\nOptions:\n  -a, --all            display all variables\n  -p, --load[=<file>]  read values from file\n  -w, --write          enable writing a value to variable\n      --system         read values from all system directories\n\n -h, --help     display this help and exit\n\nFor more details see sysctl(8).\n',
  systemctl: 'systemctl [OPTIONS...] COMMAND ...\n\nQuery or send control commands to the system manager.\n\nUnit Commands:\n  list-units [PATTERN...]             List units currently in memory\n  is-active PATTERN...                Check whether units are active\n  status [PATTERN...|PID...]          Show runtime status of one or more units\n  start UNIT...                       Start (activate) one or more units\n  stop UNIT...                        Stop (deactivate) one or more units\n  restart UNIT...                     Start or restart one or more units\n\nUnit File Commands:\n  enable [UNIT...|PATH...]            Enable one or more unit files\n  disable UNIT...                     Disable one or more unit files\n  is-enabled UNIT...                  Check whether unit files are enabled\n\nManager State Commands:\n  daemon-reload                       Reload systemd manager configuration\n\nOptions:\n  -h --help                           Show this help\n     --now                            Start or stop unit after enabling or\n                                      disabling it\n',
  journalctl: 'journalctl [OPTIONS...] [MATCHES...]\n\nQuery the journal.\n\nOptions:\n  -u --unit=UNIT             Show logs from the specified unit\n  -e --pager-end             Immediately jump to the end in the pager\n  -x --catalog               Add message explanations where available\n  -f --follow                Follow the journal\n  -n --lines[=INTEGER]       Number of journal entries to show\n     --no-pager              Do not pipe output into a pager\n  -h --help                  Show this help text\n',
  'apt-get': 'apt 2.8.3 (amd64)\nUsage: apt-get [options] command\n       apt-get [options] install|remove pkg1 [pkg2 ...]\n\nMost used commands:\n  update - Retrieve new lists of packages\n  upgrade - Perform an upgrade\n  install - Install new packages (pkg is libc6 not libc6.deb)\n  remove - Remove packages\n\nSee apt-get(8) for more information about the available commands.\n',
  'apt-mark': 'apt 2.8.3 (amd64)\nUsage: apt-mark [options] {auto|manual} pkg1 [pkg2 ...]\n\nMost used commands:\n  hold - Mark a package as held back\n  unhold - Unset a package set as held back\n  showhold - Print the list of packages on hold\n\nSee apt-mark(8) for more information.\n',
  curl: 'Usage: curl [options...] <url>\n -d, --data <data>           HTTP POST data\n -f, --fail                  Fail fast with no output on HTTP errors\n -h, --help <category>       Get help for commands\n -L, --location              Follow redirects\n -o, --output <file>         Write to file instead of stdout\n -s, --silent                Silent mode\n -S, --show-error            Show error even when -s is used\n\nThis is not the full help; this menu is split into categories.\n',
  tee: 'Usage: tee [OPTION]... [FILE]...\nCopy standard input to each FILE, and also to standard output.\n\n  -a, --append              append to the given FILEs, do not overwrite\n      --help        display this help and exit\n',
  sed: 'Usage: sed [OPTION]... {script-only-if-no-other-script} [input-file]...\n\n  -n, --quiet, --silent\n                 suppress automatic printing of pattern space\n  -e script, --expression=script\n                 add the script to the commands to be executed\n  -i[SUFFIX], --in-place[=SUFFIX]\n                 edit files in place (makes backup if SUFFIX supplied)\n  -E, -r, --regexp-extended\n                 use extended regular expressions in the script\n      --help     display this help and exit\n',
  grep: 'Usage: grep [OPTION]... PATTERNS [FILE]...\nSearch for PATTERNS in each FILE.\nExample: grep -i \'hello world\' menu.h main.c\n\n  -E, --extended-regexp     PATTERNS are extended regular expressions\n  -i, --ignore-case         ignore case distinctions in patterns and data\n  -v, --invert-match        select non-matching lines\n  -c, --count               print only a count of selected lines per FILE\n      --help                display this help text and exit\n',
  gpg: 'gpg (GnuPG) 2.4.4\n\nSyntax: gpg [options] [files]\nSign, check, encrypt or decrypt\n\nCommands:\n     --dearmor              De-Armor a file or stdin\n\nOptions:\n -o, --output FILE          write output to FILE\n',
  containerd: 'NAME:\n   containerd - \n                    __        _                     __\n  _________  ____  / /_____ _(_)___  ___  _________/ /\n / ___/ __ \\/ __ \\/ __/ __ `/ / __ \\/ _ \\/ ___/ __  /\n/ /__/ /_/ / / / / /_/ /_/ / / / / /  __/ /  / /_/ /\n\\___/\\____/_/ /_/\\__/\\__,_/_/_/ /_/\\___/_/   \\__,_/\n\nhigh performance container runtime\n\nUSAGE:\n   containerd [global options] command [command options] [arguments...]\n\nCOMMANDS:\n   config   Information on the containerd config\n   help, h  Shows a list of commands or help for one command\n',
};

export class Lab {
  /** registro: o que o aluno já fez (o lab refaz tudo). `aoMudar(registro)`: chamado quando o registro cresce. */
  constructor({ registro = [] } = {}) {
    this.maquinas = Object.fromEntries(L.MAQUINAS.map((d) => [d.nome, L.novaMaquina(d)]));
    this.pilha = [{ maquina: 'notebook', usuario: USUARIO, cwd: HOME, vars: {} }];
    this.agora = INICIO;
    this.cluster = null;
    this.clusterId = 0;
    this.tokens = [];
    this.clustersPorDir = new Map();
    this.componentes = {};
    this.espelhos = {};
    this.fatos = new Set();
    this.registro = [];
    this.historico = [];
    this.editPendente = null;
    for (const e of registro) this.processar(e);
  }

  get sessao() { return this.pilha.at(-1); }
  get m() { return this.maquinas[this.sessao.maquina]; }
  get indiceDoLog() { return this.registro.length - 1; }
  get root() { return this.sessao.usuario === 'root'; }

  prompt() {
    const s = this.sessao;
    const home = s.usuario === 'root' ? '/root' : HOME;
    const dir = s.cwd === home ? '~' : s.cwd.startsWith(`${home}/`) ? `~${s.cwd.slice(home.length)}` : s.cwd;
    return `${s.usuario}@${s.maquina}:${dir}${s.usuario === 'root' ? '#' : '$'} `;
  }

  /** A voz do lab (em português ou inglês), para o que um Ubuntu não diria. */
  nota(texto) {
    return `kube-learn: ${t(texto)}\n`;
  }

  // ---------- o registro ----------
  /** O ponto de entrada: { l: linha } | { e: texto do editor } | { t: ms } | { f: falha }. */
  processar(entrada) {
    if (entrada.t !== undefined) {
      const ultimo = this.registro.at(-1);
      if (ultimo?.t !== undefined) ultimo.t += entrada.t;
      else this.registro.push({ t: entrada.t });
      this.tique(entrada.t);
      return null;
    }
    this.registro.push(entrada);
    if (entrada.f) {
      this.aplicarFalha(entrada.f);
      this.vigiar();
      return null;
    }
    if (entrada.e !== undefined) {
      const aplicar = this.editPendente;
      this.editPendente = null;
      const r = aplicar ? aplicar(entrada.e) : ok();
      this.vigiar();
      return this.formatar(r);
    }
    this.historico.push(entrada.l);
    let r;
    try {
      r = this.linha(entrada.l);
    } catch (e) {
      console.error(e);
      r = erro(`${t('erro interno do simulador: {erro}', { erro: e.message })}\n`);
    }
    this.vigiar();
    return this.formatar(r);
  }

  executar(linha) {
    return this.processar({ l: linha });
  }

  avancar(ms) {
    this.processar({ t: ms });
  }

  formatar(r) {
    if (!r) return { saida: '', partes: [], codigo: 0 };
    const partes = r.partes ?? [...(r.out ? [{ fluxo: 'out', texto: r.out }] : []), ...(r.err ? [{ fluxo: 'err', texto: r.err }] : [])];
    const saida = partes.map((p) => p.texto).join('');
    const extra = {};
    if (r.limpar) extra.limpar = true;
    if (r.editar) {
      const { texto } = r.editar;
      this.editPendente = r.editar.aplicar;
      extra.editar = {
        titulo: r.editar.titulo, arquivo: r.editar.arquivo, texto, aviso: r.editar.aviso,
        concluir: (novo) => (novo === texto ? (this.editPendente = null, { saida: '', partes: [], codigo: 0 }) : this.processar({ e: novo })),
      };
    }
    return { saida, partes, codigo: r.codigo ?? 0, ...extra };
  }

  tique(ms) {
    // Segundo a segundo: o lab acompanha o cluster (a rede que fica pronta, o kubelet que cai) como o kubelet faria.
    let falta = Math.min(ms, TIQUE_MAXIMO);
    // O que passa do teto (a aba que ficou aberta muito tempo, refeita do registro) anda de uma vez, no lab e no
    // cluster: assim os dois relógios continuam como o aluno viu.
    this.agora += ms - falta;
    if (ms > falta && this.cluster && this.apiNoAr()) this.cluster.avancar(ms - falta);
    while (falta > 0) {
      const passo = Math.min(1000, falta);
      falta -= passo;
      this.agora += passo;
      if (this.cluster && this.apiNoAr()) this.cluster.avancar(passo);
      this.vigiar();
    }
  }

  // ---------- o shell ----------
  expandir(texto, vars) {
    const s = this.sessao;
    const home = s.usuario === 'root' ? '/root' : HOME;
    const uid = s.usuario === 'root' ? '0' : String(L.UID);
    const valores = { HOME: home, USER: s.usuario, KUBECONFIG: s.vars.KUBECONFIG ?? '', ...s.vars, ...vars };
    return texto
      .replace(/\$\(\s*id\s+-u\s*\)/g, uid).replace(/\$\(\s*id\s+-g\s*\)/g, uid).replace(/\$\(\s*(whoami|id\s+-un)\s*\)/g, s.usuario)
      .replace(/\$\(\s*hostname\s*\)/g, s.maquina)
      .replace(/\$\{(\w+)\}|\$(\w+)/g, (m, a, b) => valores[a ?? b] ?? '');
  }

  linha(bruta) {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#')) return ok();
    if (linha.includes('<<')) return erro(this.nota('Este terminal é de uma linha só: o heredoc (<<EOF) não cabe nele. Para escrever um arquivo, use o vim (ou o nano), ou printf e um sudo tee.'));
    let codigo = 0;
    let pular = false;
    const partes = [];
    for (const { parte, sep } of dividir(linha, ['&&', '||', ';'])) {
      if (!pular && parte.trim()) {
        const r = this.cano(parte.trim());
        codigo = r.codigo ?? 0;
        if (r.limpar || r.editar) return r;
        partes.push(...(r.partes ?? [...(r.out ? [{ fluxo: 'out', texto: r.out }] : []), ...(r.err ? [{ fluxo: 'err', texto: r.err }] : [])]));
      }
      pular = sep === '&&' ? codigo !== 0 : sep === '||' ? codigo === 0 : false;
    }
    return { partes, codigo };
  }

  /** Um cano (a | b | c), com os redirecionamentos de cada comando. */
  cano(texto) {
    const comandos = dividir(texto, ['|']).map((x) => x.parte.trim());
    // kubectl (com os filtros dele) vai inteiro para o simulador, que já entende canos, grep, awk e redirecionamento.
    const primeiro = palavras(this.expandir(comandos[0], {}));
    const semEnv = primeiro.filter((p, i) => !(i < primeiro.findIndex((x) => !/^\w+=/.test(x)) && /^\w+=/.test(p)));
    const semSudo = semEnv[0] === 'sudo' ? semEnv.slice(1).filter((p, i) => i > 0 || !p.startsWith('-')) : semEnv;
    if (['kubectl', 'k'].includes(semSudo[0])) return this.kubectl(texto);
    let entrada = '';
    let ultimo = ok();
    const errs = [];
    for (const cmd of comandos) {
      const red = redirecoes(this.expandir(cmd, {}));
      const r = this.comando(palavras(red.cmd), entrada, red);
      if (r.limpar || r.editar) return r;
      let out = r.out ?? '';
      let err = r.err ?? '';
      if (red.errNaSaida) { out += err; err = ''; }
      if (red.semErr) err = '';
      if (red.saida && red.saida !== '/dev/null') {
        const caminho = L.resolver(this.sessao.cwd, red.saida, this.root ? '/root' : HOME);
        if (!L.existeDir(this.m, L.pai(caminho))) err += `-bash: ${red.saida}: No such file or directory\n`;
        else if (!L.podeGravar(this.m, caminho, this.root)) err += `-bash: ${red.saida}: Permission denied\n`;
        else L.gravar(this.m, caminho, out, { root: this.root, anexar: red.anexar });
        out = '';
      } else if (red.saida === '/dev/null') out = '';
      if (err) errs.push(err);
      entrada = out;
      ultimo = { ...r, out };
    }
    // Só o último comando escreve na tela; os erros de todos aparecem (como no terminal).
    return { partes: [...(ultimo.out ? [{ fluxo: 'out', texto: ultimo.out }] : []), ...errs.map((e) => ({ fluxo: 'err', texto: e }))], codigo: ultimo.codigo ?? 0 };
  }

  /** Um comando com os argumentos já separados. Trata VAR=valor na frente e o sudo. */
  comando(args, entrada, red = {}) {
    const env = {};
    while (args.length && /^[A-Za-z_]\w*=/.test(args[0])) {
      const [k, ...v] = args.shift().split('=');
      env[k] = v.join('=');
    }
    if (!args.length) {
      Object.assign(this.sessao.vars, env); // VAR=valor sozinho: fica na sessão
      return ok();
    }
    let root = this.root;
    if (args[0] === 'sudo') {
      args.shift();
      if (args[0] === '-i' || args[0] === '-s' || (args[0] === 'su' && (!args[1] || args[1] === '-' || args[1] === 'root')) || (args[0] === '-u' && args[1] === 'root' && args.length === 2)) {
        this.pilha.push({ maquina: this.sessao.maquina, usuario: 'root', cwd: '/root', vars: {} });
        return ok();
      }
      while (args[0]?.startsWith('-')) args.shift(); // -E, -H
      while (args.length && /^[A-Za-z_]\w*=/.test(args[0])) {
        const [k, ...v] = args.shift().split('=');
        env[k] = v.join('=');
      }
      if (!args.length) return erro('usage: sudo -h | -K | -k | -V\nusage: sudo [-ABbEHnPS] [-C num] [-D directory] [-g group] [-h host] [-p prompt] [-R directory] [-T timeout] [-u user] [VAR=value] [-i | -s] [command [arg ...]]\n');
      root = true;
    }
    const [nome, ...resto] = args;
    const m = this.m;
    const ctx = {
      lab: this, m, args: resto, entrada, root, env: { ...this.sessao.vars, ...env }, red,
      usuario: root ? 'root' : this.sessao.usuario,
      resolver: (p) => L.resolver(this.sessao.cwd, p, root ? '/root' : HOME),
      podeGravar: (p) => L.podeGravar(m, p, root),
    };
    const f = this.programas()[nome];
    if (!f) return erro(`${nome}: command not found\n`, 127);
    if (f.pacote && !L.instalado(m, f.pacote)) return erro(`Command '${nome}' not found, but can be installed with:\n\nsudo apt install ${f.pacote}\n`, 127);
    if (AJUDAS[nome] && (resto.includes('--help') || (resto[0] === '-h' && ['swapoff', 'swapon', 'modprobe', 'sysctl', 'systemctl', 'journalctl', 'curl'].includes(nome)))) return ok(AJUDAS[nome]);
    return f.rodar(ctx);
  }

  programas() {
    if (this._programas) return this._programas;
    const p = (rodar, pacote) => ({ rodar, pacote });
    this._programas = {
      ssh: p((c) => this.ssh(c)),
      exit: p(() => this.sair()),
      logout: p(() => this.sair()),
      clear: p(() => ({ limpar: true, codigo: 0 })),
      history: p(() => ok(this.historico.map((l, i) => `  ${String(i + 1).padStart(3)}  ${l}\n`).join(''))),
      help: p(() => ok(this.ajuda())),
      hostname: p((c) => ok(c.args.includes('-I') ? `${c.m.ip} \n` : `${c.m.nome}\n`)),
      whoami: p((c) => ok(`${c.usuario}\n`)),
      id: p((c) => ok(c.usuario === 'root' ? 'uid=0(root) gid=0(root) groups=0(root)\n' : `uid=${L.UID}(${USUARIO}) gid=${L.UID}(${USUARIO}) groups=${L.UID}(${USUARIO}),4(adm),27(sudo)\n`)),
      pwd: p(() => ok(`${this.sessao.cwd}\n`)),
      cd: p((c) => {
        const alvo = c.resolver(c.args[0] ?? (this.root ? '/root' : HOME));
        if (!L.existeDir(c.m, alvo)) return erro(`-bash: cd: ${c.args[0]}: No such file or directory\n`);
        this.sessao.cwd = alvo;
        return ok();
      }),
      echo: p((c) => {
        let args = [...c.args];
        let n = false;
        let e = false;
        while (/^-[neE]+$/.test(args[0] ?? '')) {
          if (args[0].includes('n')) n = true;
          if (args[0].includes('e')) e = true;
          args.shift();
        }
        let texto = args.join(' ');
        if (e) texto = texto.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
        return ok(n ? texto : `${texto}\n`);
      }),
      printf: p((c) => {
        const [fmt = '', ...vals] = c.args;
        let i = 0;
        return ok(fmt.replace(/%s/g, () => vals[i++] ?? '').replace(/\\n/g, '\n').replace(/\\t/g, '\t'));
      }),
      export: p((c) => {
        for (const a of c.args) {
          const [k, ...v] = a.split('=');
          if (v.length) this.sessao.vars[k] = v.join('=');
        }
        return ok();
      }),
      unset: p((c) => { for (const a of c.args) delete this.sessao.vars[a]; return ok(); }),
      env: p((c) => ok(Object.entries({ HOME: c.usuario === 'root' ? '/root' : HOME, USER: c.usuario, ...c.env }).map(([k, v]) => `${k}=${v}\n`).join(''))),
      which: p((c) => {
        const progs = this.programas();
        const achados = c.args.filter((a) => progs[a] && (!progs[a].pacote || L.instalado(c.m, progs[a].pacote)));
        return { out: achados.map((a) => `/usr/bin/${a}\n`).join(''), codigo: achados.length === c.args.length ? 0 : 1 };
      }),
      ls: p((c) => this.ls(c)),
      cat: p((c) => this.cat(c)),
      mkdir: p((c) => this.mkdir(c)),
      touch: p((c) => {
        for (const a of c.args.filter((x) => !x.startsWith('-'))) {
          const caminho = c.resolver(a);
          if (c.m.arquivos.has(caminho)) continue;
          if (!L.existeDir(c.m, L.pai(caminho))) return erro(`touch: cannot touch '${a}': No such file or directory\n`);
          if (!c.podeGravar(caminho)) return erro(`touch: cannot touch '${a}': Permission denied\n`);
          L.gravar(c.m, caminho, '', { root: c.root });
        }
        return ok();
      }),
      cp: p((c) => this.cp(c)),
      mv: p((c) => this.cp(c, { mover: true })),
      rm: p((c) => this.rm(c)),
      chown: p((c) => this.chown(c)),
      chmod: p((c) => {
        const [modo, ...arqs] = c.args.filter((x) => !x.startsWith('-') || /^-?[0-7]+$/.test(x));
        for (const a of arqs) {
          const caminho = c.resolver(a);
          const arq = c.m.arquivos.get(caminho);
          if (!arq) return erro(`chmod: cannot access '${a}': No such file or directory\n`);
          if (!c.root && arq.dono !== USUARIO) return erro(`chmod: changing permissions of '${a}': Operation not permitted\n`);
          if (/^[0-7]{3,4}$/.test(modo)) arq.modo = parseInt(modo, 8);
          else if (modo === 'go-r' || modo === 'og-r') arq.modo &= ~0o044;
        }
        return ok();
      }),
      tee: p((c) => this.tee(c)),
      grep: p((c) => this.grep(c)),
      head: p((c) => this.pontas(c, 'head')),
      tail: p((c) => this.pontas(c, 'tail')),
      wc: p((c) => {
        const texto = c.args.filter((x) => !x.startsWith('-')).map((a) => c.m.arquivos.get(c.resolver(a))?.texto ?? '').join('') || c.entrada;
        const linhas = texto ? texto.split('\n').length - (texto.endsWith('\n') ? 1 : 0) : 0;
        return ok(c.args.includes('-l') ? `${linhas}\n` : `${String(linhas).padStart(7)} ${String(texto.split(/\s+/).filter(Boolean).length).padStart(7)} ${String(texto.length).padStart(7)}\n`);
      }),
      sed: p((c) => this.sed(c)),
      vim: p((c) => this.editor(c, 'vim')),
      vi: p((c) => this.editor(c, 'vim')),
      nano: p((c) => this.editor(c, 'nano')),
      free: p(L.free),
      swapon: p(L.swapon),
      swapoff: p(L.swapoff),
      lsmod: p(L.lsmod),
      modprobe: p(L.modprobe),
      sysctl: p(L.sysctl),
      uname: p(L.uname),
      ip: p(L.ip),
      ping: p((c) => {
        const alvo = c.args.find((a) => !a.startsWith('-'));
        const dest = L.MAQUINAS.find((x) => x.nome === alvo || x.ip === alvo);
        if (!dest) return erro(`ping: ${alvo ?? ''}: ${alvo ? 'Name or service not known' : 'usage error: Destination address required'}\n`, 2);
        return ok(`PING ${dest.nome} (${dest.ip}) 56(84) bytes of data.\n64 bytes from ${dest.nome} (${dest.ip}): icmp_seq=1 ttl=64 time=0.412 ms\n64 bytes from ${dest.nome} (${dest.ip}): icmp_seq=2 ttl=64 time=0.388 ms\n\n--- ${dest.nome} ping statistics ---\n2 packets transmitted, 2 received, 0% packet loss, time 1001ms\n`);
      }),
      apt: p(L.aptGet),
      'apt-get': p(L.aptGet),
      'apt-mark': p(L.aptMark),
      dpkg: p((c) => {
        const pacotes = [...c.m.pacotes].filter(([n]) => !c.args.slice(1).length || c.args.slice(1).some((a) => n.includes(a.replace(/\*/g, ''))));
        return ok(`Desired=Unknown/Install/Remove/Purge/Hold\n||/ Name           Version            Architecture Description\n+++-==============-==================-============-=================================\n${pacotes.map(([n, v]) => `${c.m.hold.has(n) ? 'hi' : 'ii'}  ${n.padEnd(15)}${v.padEnd(19)}amd64        ${n}\n`).join('')}`);
      }),
      curl: p((c) => this.curl(c)),
      wget: p((c) => this.curl({ ...c, args: ['-O', ...c.args.filter((a) => a !== '-q')] })),
      gpg: p((c) => this.gpg(c)),
      systemctl: p((c) => this.systemctl(c)),
      journalctl: p((c) => this.journalctl(c)),
      reboot: p((c) => this.reboot(c)),
      shutdown: p((c) => (c.args.includes('-r') ? this.reboot(c) : erro(this.nota('Desligar a VM não ajuda no lab: use sudo reboot para reiniciar.')))),
      containerd: p((c) => (c.args[0] === 'config' && c.args[1] === 'default' ? ok(CONFIG_CONTAINERD) : c.args.includes('--version') || c.args[0] === '-v' ? ok('containerd github.com/containerd/containerd 1.7.28\n') : erro('containerd: unknown command, try `containerd config default`\n')), 'containerd'),
      kubeadm: p(kubeadm, 'kubeadm'),
      kubelet: p((c) => (c.args.includes('--version') ? ok(`Kubernetes v${c.m.pacotes.get('kubelet').split('-')[0]}\n`) : erro(this.nota('O kubelet roda como serviço do systemd: use systemctl status kubelet e journalctl -u kubelet.'))), 'kubelet'),
      crictl: p(crictl, 'cri-tools'),
      etcdctl: p((c) => etcdctl(c), 'etcd-client'),
      etcdutl: p((c) => etcdctl(c, { utl: true }), 'etcd-client'),
    };
    return this._programas;
  }

  ajuda() {
    return t('O home lab é um Ubuntu 24.04 de verdade (simulado). Comandos que funcionam aqui:\n  ssh <máquina> · exit · sudo · sudo -i · cd · ls · cat · echo · printf · tee · mkdir · cp · mv · rm · chown · vim/nano\n  grep · head · tail · wc · sed -i · free · swapon · swapoff · lsmod · modprobe · sysctl · ip · ping · reboot\n  apt-get · apt-mark · dpkg -l · curl · gpg · systemctl · journalctl · containerd · kubeadm · kubectl · crictl · etcdctl · etcdutl\nOperadores: && || ; | > >> 2>&1. Máquinas: cp1, worker1, worker2 (ssh a partir do notebook).\n');
  }

  // ---------- sessões ----------
  ssh(c) {
    const alvo = c.args.find((a) => !a.startsWith('-'))?.replace(/^\w+@/, '');
    if (!alvo) return erro('usage: ssh [-46AaCfGgKkMNnqsTtVvXxYy] destination [command [argument ...]]\n', 255);
    const dest = L.MAQUINAS.find((x) => x.nome === alvo || x.ip === alvo);
    if (!dest || dest.notebook) return erro(`ssh: Could not resolve hostname ${alvo}: Name or service not known\n`, 255);
    this.pilha.push({ maquina: dest.nome, usuario: USUARIO, cwd: HOME, vars: {} });
    this.fatos.add(`ssh:${dest.nome}`);
    return ok(`Welcome to Ubuntu 24.04.3 LTS (GNU/Linux 6.8.0-90-generic x86_64)\n\n * Documentation:  https://help.ubuntu.com\n\nLast login: ${dataSystemd(this.agora - 3_600_000).replace(/ UTC$/, '')} from 172.18.0.1\n`);
  }

  sair() {
    if (this.pilha.length === 1) return erro(this.nota('Este é o seu notebook: daqui não dá para sair. Use ssh cp1 (ou worker1, worker2) para entrar numa máquina.'));
    const saiu = this.pilha.pop();
    const voltou = this.sessao;
    if (voltou.maquina === saiu.maquina) return ok('logout\n');
    return ok(`logout\nConnection to ${saiu.maquina} closed.\n`);
  }

  reboot(c) {
    if (c.m.notebook) return erro(this.nota('Melhor não reiniciar o seu notebook: o lab está nas outras máquinas.'));
    if (!c.root) return erro('Call to Reboot failed: Interactive authentication required.\n');
    L.reiniciar(c.m, this.agora);
    const nome = c.m.nome;
    while (this.pilha.length > 1 && this.pilha.some((s) => s.maquina === nome)) this.pilha.pop();
    return ok(`Connection to ${nome} closed by remote host.\nConnection to ${nome} closed.\n`);
  }

  // ---------- arquivos ----------
  ls(c) {
    const opcoes = c.args.filter((a) => a.startsWith('-')).join('');
    const alvos = c.args.filter((a) => !a.startsWith('-'));
    const longo = opcoes.includes('l');
    const ocultos = opcoes.includes('a');
    let out = '';
    let err = '';
    for (const a of alvos.length ? alvos : ['.']) {
      const caminho = c.resolver(a);
      if (c.m.arquivos.has(caminho) || L.lerVirtual(c.m, caminho) !== undefined) {
        out += longo ? this.linhaLs(c.m, caminho, a) : `${a}\n`;
        continue;
      }
      if (!L.existeDir(c.m, caminho)) {
        err += `ls: cannot access '${a}': No such file or directory\n`;
        continue;
      }
      if (!c.root && (caminho === '/root' || caminho.startsWith('/etc/kubernetes/pki/etcd') || caminho === '/var/lib/etcd')) {
        err += `ls: cannot open directory '${a}': Permission denied\n`;
        continue;
      }
      const nomes = L.listar(c.m, caminho).filter((n) => ocultos || !n.startsWith('.'));
      if (alvos.length > 1) out += `${a}:\n`;
      if (longo) out += `total ${nomes.length * 4}\n${nomes.map((n) => this.linhaLs(c.m, `${caminho === '/' ? '' : caminho}/${n.replace(/\/$/, '')}`, n.replace(/\/$/, ''))).join('')}`;
      else if (nomes.length) out += `${nomes.map((n) => n.replace(/\/$/, '')).join('  ')}\n`;
    }
    return { out, err, codigo: err ? 2 : 0 };
  }

  linhaLs(m, caminho, nome) {
    const a = m.arquivos.get(caminho);
    if (!a) return `drwxr-xr-x 2 root root 4096 Oct 16 12:00 ${nome}\n`;
    const bits = (x) => `${x & 4 ? 'r' : '-'}${x & 2 ? 'w' : '-'}${x & 1 ? 'x' : '-'}`;
    const modo = `-${bits(a.modo >> 6)}${bits(a.modo >> 3)}${bits(a.modo)}`;
    return `${modo} 1 ${a.dono.padEnd(5)} ${a.dono.padEnd(5)} ${String(a.texto.length).padStart(5)} Oct 16 12:00 ${nome}\n`;
  }

  cat(c) {
    const arqs = c.args.filter((a) => !a.startsWith('-') || a === '-');
    if (!arqs.length) return ok(c.entrada);
    let out = '';
    let err = '';
    for (const a of arqs) {
      const caminho = c.resolver(a);
      const virtual = L.lerVirtual(c.m, caminho);
      if (virtual !== undefined) { out += virtual; continue; }
      if (L.existeDir(c.m, caminho) && !c.m.arquivos.has(caminho)) { err += `cat: ${a}: Is a directory\n`; continue; }
      const arq = c.m.arquivos.get(caminho);
      if (!arq) { err += `cat: ${a}: No such file or directory\n`; continue; }
      if (!L.podeLer(c.m, caminho, c.root)) { err += `cat: ${a}: Permission denied\n`; continue; }
      out += arq.texto;
    }
    return { out, err, codigo: err ? 1 : 0 };
  }

  mkdir(c) {
    const p = c.args.includes('-p');
    for (const a of c.args.filter((x) => !x.startsWith('-'))) {
      const caminho = c.resolver(a);
      if (L.existeDir(c.m, caminho)) {
        if (!p) return erro(`mkdir: cannot create directory ‘${a}’: File exists\n`);
        continue;
      }
      if (!p && !L.existeDir(c.m, L.pai(caminho))) return erro(`mkdir: cannot create directory ‘${a}’: No such file or directory\n`);
      if (!c.root && !L.podeGravar(c.m, `${caminho}/x`, false) && !L.podeGravar(c.m, caminho, false)) return erro(`mkdir: cannot create directory ‘${a}’: Permission denied\n`);
      L.mkdirP(c.m, caminho);
    }
    return ok();
  }

  cp(c, { mover = false } = {}) {
    const nome = mover ? 'mv' : 'cp';
    const [origemTxt, destinoTxt] = c.args.filter((x) => !x.startsWith('-'));
    if (!destinoTxt) return erro(`${nome}: missing destination file operand after '${origemTxt ?? ''}'\n`);
    const origem = c.resolver(origemTxt);
    let destino = c.resolver(destinoTxt);
    if (L.existeDir(c.m, destino)) destino = `${destino === '/' ? '' : destino}/${L.base(origem)}`;
    const arq = c.m.arquivos.get(origem);
    if (!arq) return erro(`${nome}: cannot stat '${origemTxt}': No such file or directory\n`);
    if (!L.podeLer(c.m, origem, c.root)) return erro(`${nome}: cannot open '${origemTxt}' for reading: Permission denied\n`);
    if (!L.existeDir(c.m, L.pai(destino))) return erro(`${nome}: cannot create regular file '${destinoTxt}': No such file or directory\n`);
    if (!c.podeGravar(destino)) return erro(`${nome}: cannot create regular file '${destinoTxt}': Permission denied\n`);
    const antes = c.m.arquivos.get(destino);
    c.m.arquivos.set(destino, { texto: arq.texto, dono: mover ? arq.dono : antes?.dono ?? (c.root ? 'root' : USUARIO), modo: mover ? arq.modo : antes?.modo ?? arq.modo });
    if (mover) c.m.arquivos.delete(origem);
    return ok();
  }

  rm(c) {
    const opcoes = c.args.filter((a) => a.startsWith('-')).join('');
    for (const a of c.args.filter((x) => !x.startsWith('-'))) {
      const caminho = c.resolver(a);
      if (L.existeDir(c.m, caminho) && !c.m.arquivos.has(caminho)) {
        if (!opcoes.includes('r')) return erro(`rm: cannot remove '${a}': Is a directory\n`);
        if (!c.root && !caminho.startsWith(HOME) && !caminho.startsWith('/tmp')) return erro(`rm: cannot remove '${a}': Permission denied\n`);
        for (const k of [...c.m.arquivos.keys()]) if (k.startsWith(`${caminho}/`)) c.m.arquivos.delete(k);
        for (const d of [...c.m.dirs]) if (d === caminho || d.startsWith(`${caminho}/`)) c.m.dirs.delete(d);
        continue;
      }
      if (!c.m.arquivos.has(caminho)) {
        if (opcoes.includes('f')) continue;
        return erro(`rm: cannot remove '${a}': No such file or directory\n`);
      }
      if (!c.root && !L.podeGravar(c.m, caminho, false) && !caminho.startsWith(HOME)) return erro(`rm: cannot remove '${a}': Permission denied\n`);
      c.m.arquivos.delete(caminho);
    }
    return ok();
  }

  chown(c) {
    const [dono, ...arqs] = c.args.filter((x) => !x.startsWith('-'));
    const usuario = (dono ?? '').split(':')[0].replace(/^1000$/, USUARIO).replace(/^0$/, 'root');
    if (![USUARIO, 'root'].includes(usuario)) return erro(`chown: invalid user: ‘${dono}’\n`);
    for (const a of arqs) {
      const caminho = c.resolver(a);
      const arq = c.m.arquivos.get(caminho);
      if (!arq) return erro(`chown: cannot access '${a}': No such file or directory\n`);
      if (!c.root) return erro(`chown: changing ownership of '${a}': Operation not permitted\n`);
      arq.dono = usuario;
    }
    return ok();
  }

  tee(c) {
    const anexar = c.args.includes('-a');
    let err = '';
    for (const a of c.args.filter((x) => !x.startsWith('-'))) {
      const caminho = c.resolver(a);
      if (!L.existeDir(c.m, L.pai(caminho))) err += `tee: ${a}: No such file or directory\n`;
      else if (!c.podeGravar(caminho)) err += `tee: ${a}: Permission denied\n`;
      else L.gravar(c.m, caminho, c.entrada, { root: c.root, anexar });
    }
    return { out: c.entrada, err, codigo: err ? 1 : 0 };
  }

  textoDe(c, arquivos, nome) {
    if (!arquivos.length) return { texto: c.entrada };
    let texto = '';
    for (const a of arquivos) {
      const caminho = c.resolver(a);
      const virtual = L.lerVirtual(c.m, caminho);
      const arq = c.m.arquivos.get(caminho);
      if (virtual === undefined && !arq) return { err: `${nome}: ${a}: No such file or directory\n` };
      if (arq && !L.podeLer(c.m, caminho, c.root)) return { err: `${nome}: ${a}: Permission denied\n` };
      texto += virtual ?? arq.texto;
    }
    return { texto };
  }

  grep(c) {
    const opcoes = new Set();
    const resto = [];
    for (const a of c.args) {
      if (/^-[a-zA-Z]+$/.test(a)) for (const l of a.slice(1)) opcoes.add(l);
      else resto.push(a);
    }
    const [padrao, ...arqs] = resto;
    if (padrao === undefined) return erro('Usage: grep [OPTION]... PATTERNS [FILE]...\nTry \'grep --help\' for more information.\n', 2);
    const { texto, err } = this.textoDe(c, arqs, 'grep');
    if (err) return erro(err, 2);
    let re;
    try {
      re = new RegExp(opcoes.has('E') ? padrao : padrao.replace(/\\\|/g, '|').replace(/\\([()])/g, '$1'), opcoes.has('i') ? 'i' : '');
    } catch {
      re = new RegExp(padrao.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), opcoes.has('i') ? 'i' : '');
    }
    const linhas = (texto ?? '').replace(/\n$/, '').split('\n').map((l, i) => ({ l, i })).filter(({ l }) => re.test(l) !== opcoes.has('v'));
    if (opcoes.has('q')) return { codigo: linhas.length ? 0 : 1 };
    if (opcoes.has('c')) return { out: `${linhas.length}\n`, codigo: linhas.length ? 0 : 1 };
    return { out: linhas.map(({ l, i }) => `${opcoes.has('n') ? `${i + 1}:` : ''}${l}\n`).join(''), codigo: linhas.length ? 0 : 1 };
  }

  pontas(c, nome) {
    let n = 10;
    const arqs = [];
    for (let i = 0; i < c.args.length; i++) {
      const a = c.args[i];
      if (a === '-n') n = Number(c.args[++i]);
      else if (/^-\d+$/.test(a)) n = Number(a.slice(1));
      else if (/^-n\d+$/.test(a)) n = Number(a.slice(2));
      else if (!a.startsWith('-')) arqs.push(a);
    }
    const { texto, err } = this.textoDe(c, arqs, nome);
    if (err) return erro(err);
    const linhas = (texto ?? '').replace(/\n$/, '').split('\n');
    const sel = nome === 'head' ? linhas.slice(0, n) : linhas.slice(-n);
    return ok(texto ? `${sel.join('\n')}\n` : '');
  }

  /** O sed das receitas de instalação: s/a/b/g, /padrão/ s/^/#/, /padrão/d; com -i grava no arquivo. */
  sed(c) {
    let noLugar = false;
    let estendido = false;
    const scripts = [];
    const arqs = [];
    for (let i = 0; i < c.args.length; i++) {
      const a = c.args[i];
      if (/^-i/.test(a)) noLugar = true;
      else if (a === '-E' || a === '-r') estendido = true;
      else if (a === '-e') scripts.push(c.args[++i]);
      else if (!scripts.length && !a.startsWith('-')) scripts.push(a);
      else if (!a.startsWith('-')) arqs.push(a);
    }
    if (!scripts.length) return erro('Usage: sed [OPTION]... {script-only-if-no-other-script} [input-file]...\n', 1);
    const re = (padrao) => {
      let x = padrao;
      if (!estendido) x = x.replace(/\\\(/g, '⦅').replace(/\\\)/g, '⦆').replace(/([()|+?{}])/g, '\\$1').replace(/⦅/g, '(').replace(/⦆/g, ')');
      return x;
    };
    const comandos = [];
    for (const s of scripts.flatMap((x) => x.split(/;(?![^/]*\/[gip]*$)/))) {
      const m = s.trim().match(/^(?:\/((?:\\\/|[^/])*)\/\s*)?(?:s(.)(.*?)\2(.*?)\2([gI]*)|(d))$/s);
      if (!m) return erro(`sed: -e expression #1, char ${s.length}: unknown command: \`${s.trim()[0] ?? ''}'\n`);
      comandos.push({
        endereco: m[1] !== undefined ? new RegExp(re(m[1])) : null,
        apagar: !!m[6],
        busca: m[3] !== undefined ? new RegExp(re(m[3]), m[5]?.includes('g') ? 'g' : '') : null,
        troca: (m[4] ?? '').replace(/\\(\d)/g, '$$$1').replace(/(^|[^\\])&/g, '$1$$&').replace(/\\\//g, '/'),
      });
    }
    const aplicar = (texto) => texto.split('\n').flatMap((linha, i, todas) => {
      if (i === todas.length - 1 && linha === '') return [linha];
      let l = linha;
      for (const cmd of comandos) {
        if (cmd.endereco && !cmd.endereco.test(l)) continue;
        if (cmd.apagar) return [];
        l = l.replace(cmd.busca, cmd.troca);
      }
      return [l];
    }).join('\n');
    if (!arqs.length) return ok(aplicar(c.entrada));
    let out = '';
    for (const a of arqs) {
      const caminho = c.resolver(a);
      const arq = c.m.arquivos.get(caminho);
      if (!arq) return erro(`sed: can't read ${a}: No such file or directory\n`, 2);
      if (!L.podeLer(c.m, caminho, c.root)) return erro(`sed: couldn't open file ${a}: Permission denied\n`, 4);
      const novo = aplicar(arq.texto);
      if (noLugar) {
        if (!c.podeGravar(caminho)) return erro(`sed: couldn't open temporary file ${L.pai(caminho)}/sedK3x9Qa: Permission denied\n`, 4);
        L.gravar(c.m, caminho, novo, { root: c.root });
      } else out += novo;
    }
    return ok(out);
  }

  editor(c, nome) {
    const alvo = c.args.find((a) => !a.startsWith('-') && !a.startsWith('+'));
    if (!alvo) return erro(this.nota('Diga qual arquivo abrir: vim /caminho/do/arquivo.'));
    const caminho = c.resolver(alvo);
    if (L.existeDir(c.m, caminho)) return erro(`"${alvo}" is a directory\n`);
    const arq = c.m.arquivos.get(caminho);
    if (arq && !L.podeLer(c.m, caminho, c.root)) return erro(`"${alvo}" [Permission Denied]\n`);
    if (!arq && !L.existeDir(c.m, L.pai(caminho))) return erro(`"${alvo}" E212: Can't open file for writing\n`);
    const m = c.m;
    const root = c.root;
    // Como o vim real: abrir um arquivo do root sem sudo funciona, mas é [readonly] e o :wq falha. Aqui avisa já na
    // abertura (o diálogo não guarda o buffer depois do erro, então digitar tudo para perder no fim é pior que no vim).
    const somenteLeitura = !L.podeGravar(m, caminho, root);
    const comSudo = `sudo ${nome} ${alvo}`;
    return {
      codigo: 0,
      editar: {
        titulo: `${nome} ${alvo}`,
        arquivo: caminho,
        texto: arq?.texto ?? '',
        ...(somenteLeitura ? { aviso: t('"{arquivo}" [readonly]: este arquivo é do root e você abriu sem sudo, então não vai conseguir salvar. Saia sem salvar e abra com {comando}.', { arquivo: alvo, comando: comSudo }) } : {}),
        aplicar: (novo) => {
          if (!L.podeGravar(m, caminho, root)) return erro(`"${alvo}" E212: Can't open file for writing\nkube-learn: ${t('O arquivo é do root: abra de novo com {comando} (o que você digitou não foi salvo).', { comando: comSudo })}\n`);
          L.gravar(m, caminho, novo, { root });
          return ok(`"${alvo}" ${novo.split('\n').length - 1}L, ${novo.length}B written\n`);
        },
      },
    };
  }

  // ---------- rede ----------
  curl(c) {
    const salvarComo = c.args.includes('-O') || c.args.includes('-LO') || /^-\w*O\w*$/.test(c.args.find((a) => /^-\w*O/.test(a)) ?? '');
    const iSaida = c.args.indexOf('-o');
    const saida = iSaida >= 0 ? c.args[iSaida + 1] : null;
    const url = c.args.find((a, i) => /^https?:\/\//.test(a) || (/^[\w.-]+:\d+/.test(a) && c.args[i - 1] !== '-o'));
    if (!url) return erro('curl: try \'curl --help\' or \'curl --manual\' for more information\n', 2);
    let corpo;
    let x;
    if ((x = url.match(/^https:\/\/pkgs\.k8s\.io\/core:\/stable:\/v1\.\d+\/deb\/Release\.key$/))) corpo = L.CHAVE_GPG_ARMOR;
    else if (URLS[url]) corpo = MANIFESTOS[URLS[url]];
    else if ((x = url.match(/^(?:https?:\/\/)?([\w.-]+)(:\d+)?(\/.*)?$/)) && L.MAQUINAS.some((mq) => mq.nome === x[1] || mq.ip === x[1] || /^10\.\d+\.\d+\.\d+$/.test(x[1]))) {
      if (!this.cluster) return erro(`curl: (7) Failed to connect to ${x[1]} port ${x[2]?.slice(1) ?? 80} after 0 ms: Couldn't connect to server\n`, 7);
      const ipDe = L.MAQUINAS.find((mq) => mq.nome === x[1])?.ip ?? x[1];
      const r = rodarLinha(this.cluster, `curl ${c.args.filter((a) => a !== url && !a.startsWith('-')).join(' ')} http://${ipDe}${x[2] ?? ''}${x[3] ?? ''}`.replace(/\s+/g, ' '), {});
      if (r.codigo === 0) this.fatos.add(`curl:${c.m.nome}`);
      return { out: r.stdout, err: r.stderr, codigo: r.codigo };
    } else if (/pkgs\.k8s\.io|packages\.cloud\.google\.com|apt\.kubernetes\.io/.test(url)) {
      return erro(`curl: (22) The requested URL returned error: 404\n${this.nota('Confira a versão e o caminho da URL na documentação (Installing kubeadm).')}`, 22);
    } else return erro(`curl: (6) Could not resolve host: ${url.replace(/^https?:\/\//, '').split('/')[0]}\n${this.nota('No lab, a internet só tem o que a instalação precisa (o repositório do Kubernetes e os manifestos do Flannel e do Calico).')}`, 6);
    if (salvarComo || saida) {
      const destino = c.resolver(saida ?? url.split('/').pop());
      if (!c.podeGravar(destino)) return erro(`curl: (23) Failure writing output to destination, passed ${corpo.length} returned 0\n`, 23);
      L.gravar(c.m, destino, corpo, { root: c.root });
      return ok(c.args.some((a) => /^-\w*s/.test(a)) ? '' : `  % Total    % Received % Xferd  Average Speed   Time    Time     Time  Current\n                                 Dload  Upload   Total   Spent    Left  Speed\n100 ${String(corpo.length).padStart(5)}  100 ${String(corpo.length).padStart(5)}    0     0  41255      0 --:--:-- --:--:-- --:--:-- 41403\n`);
    }
    return ok(corpo);
  }

  gpg(c) {
    if (!c.args.includes('--dearmor')) return erro('gpg: Go ahead and type your message ...\n' + this.nota('Na instalação do Kubernetes o gpg só é usado assim: ... | sudo gpg --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg'), 2);
    if (!c.entrada.includes('BEGIN PGP PUBLIC KEY BLOCK')) return erro('gpg: no valid OpenPGP data found.\n', 2);
    const i = c.args.indexOf('-o') >= 0 ? c.args.indexOf('-o') : c.args.indexOf('--output');
    if (i < 0) return ok(L.CHAVE_GPG_BINARIA);
    const destino = c.resolver(c.args[i + 1]);
    if (c.m.arquivos.has(destino)) return erro(`File '${c.args[i + 1]}' exists. Overwrite? (y/N) gpg: signal Interrupt caught ... exiting\n${this.nota('O arquivo já existe. Se quiser gerar de novo, apague antes (sudo rm ...).')}`, 2);
    if (!L.existeDir(c.m, L.pai(destino))) return erro(`gpg: can't create '${c.args[i + 1]}': No such file or directory\ngpg: dearmoring failed: No such file or directory\n`, 2);
    if (!c.podeGravar(destino)) return erro(`gpg: can't create '${c.args[i + 1]}': Permission denied\ngpg: dearmoring failed: Permission denied\n`, 2);
    L.gravar(c.m, destino, L.CHAVE_GPG_BINARIA, { root: c.root });
    return ok();
  }

  // ---------- systemd ----------
  unidades(m) {
    return ['containerd', 'kubelet'].filter((u) => L.instalado(m, u));
  }

  systemctl(c) {
    const args = c.args.filter((a) => !['--no-pager', '-l', '--full', '-q', '--quiet'].includes(a));
    const agora = args.includes('--now');
    const [verbo, ...nomes] = args.filter((a) => a !== '--now');
    const unidades = nomes.map((n) => n.replace(/\.service$/, ''));
    if (!verbo) return erro(this.nota('Use systemctl status|start|stop|restart|enable|disable|is-active|daemon-reload <serviço>.'));
    if (verbo === 'daemon-reload') return c.root ? ok() : erro('Failed to reload daemon: Interactive authentication required.\n');
    if (verbo === 'list-units' || verbo === 'list-unit-files') return ok(`UNIT                 LOAD   ACTIVE SUB     DESCRIPTION\n${this.unidades(c.m).map((u) => `${`${u}.service`.padEnd(21)}loaded ${L.servico(c.m, u).ativo ? 'active running' : 'inactive dead '} ${u}\n`).join('')}`);
    let out = '';
    let err = '';
    let codigo = 0;
    for (const u of unidades) {
      if (!this.unidades(c.m).includes(u)) {
        if (verbo === 'status') { err += `Unit ${u}.service could not be found.\n`; codigo = 4; }
        else if (verbo === 'is-active') { out += 'inactive\n'; codigo = 3; }
        else { err += `Failed to ${verbo} ${u}.service: Unit ${u}.service not found.\n`; codigo = 5; }
        continue;
      }
      const s = L.servico(c.m, u);
      const estado = this.estadoDoServico(c.m, u);
      if (verbo === 'status') { out += this.statusDe(c.m, u); codigo = estado === 'active' ? 0 : 3; continue; }
      if (verbo === 'is-active') { out += `${estado === 'active' ? 'active' : estado === 'activating' ? 'activating' : 'inactive'}\n`; codigo = estado === 'active' ? 0 : 3; continue; }
      if (verbo === 'is-enabled') { out += `${s.habilitado ? 'enabled' : 'disabled'}\n`; codigo = s.habilitado ? 0 : 1; continue; }
      if (!c.root) {
        err += ['enable', 'disable'].includes(verbo) ? `Failed to ${verbo} unit: Interactive authentication required.\n` : `Failed to ${verbo} ${u}.service: Interactive authentication required.\nSee system logs and 'systemctl status ${u}.service' for details.\n`;
        codigo = 1;
        continue;
      }
      const ligar = () => {
        s.ativo = true;
        s.desde = this.agora;
        if (u === 'containerd') s.cgroupLido = L.systemdCgroup(c.m);
        if (u === 'kubelet') s.versaoRodando = `v${c.m.pacotes.get('kubelet').split('-')[0]}`;
      };
      if (verbo === 'start') { if (!s.ativo) ligar(); }
      else if (verbo === 'restart' || verbo === 'reload-or-restart') ligar();
      else if (verbo === 'stop') s.ativo = false;
      else if (verbo === 'enable') {
        if (!s.habilitado) err += `Created symlink /etc/systemd/system/multi-user.target.wants/${u}.service → /usr/lib/systemd/system/${u}.service.\n`;
        s.habilitado = true;
        if (agora && !s.ativo) ligar();
      } else if (verbo === 'disable') {
        if (s.habilitado) err += `Removed "/etc/systemd/system/multi-user.target.wants/${u}.service".\n`;
        s.habilitado = false;
        if (agora) s.ativo = false;
      } else { err += `Unknown command verb '${verbo}'.\n`; codigo = 1; }
    }
    return { out, err, codigo };
  }

  estadoDoServico(m, u) {
    const s = L.servico(m, u);
    if (!s.ativo) return 'inactive';
    if (u === 'kubelet' && !estadoKubelet(this, m).ok) return 'activating';
    return 'active';
  }

  statusDe(m, u) {
    const s = L.servico(m, u);
    const estado = this.estadoDoServico(m, u);
    const desc = u === 'kubelet' ? 'kubelet: The Kubernetes Node Agent' : 'containerd container runtime';
    const ativo = estado === 'active' ? `active (running) since ${dataSystemd(s.desde)}; ${fazHa(this.agora - s.desde)}`
      : estado === 'activating' ? `activating (auto-restart) (Result: exit-code) since ${dataSystemd(this.agora - 4000)}; 4s ago`
        : `inactive (dead)${s.desde ? ` since ${dataSystemd(s.desde)}; ${fazHa(this.agora - s.desde)}` : ''}`;
    const ponto = estado === 'active' ? '●' : estado === 'activating' ? '●' : '○';
    let texto = `${ponto} ${u}.service - ${desc}\n     Loaded: loaded (/usr/lib/systemd/system/${u}.service; ${s.habilitado ? 'enabled' : 'disabled'}; preset: enabled)\n`;
    if (u === 'kubelet') texto += '    Drop-In: /usr/lib/systemd/system/kubelet.service.d\n             └─10-kubeadm.conf\n';
    texto += `     Active: ${ativo}\n       Docs: ${u === 'kubelet' ? 'https://kubernetes.io/docs/' : 'https://containerd.io'}\n`;
    if (estado === 'activating') texto += `    Process: 4211 ExecStart=/usr/bin/kubelet $KUBELET_KUBECONFIG_ARGS $KUBELET_CONFIG_ARGS $KUBELET_KUBEADM_ARGS $KUBELET_EXTRA_ARGS (code=exited, status=1/FAILURE)\n   Main PID: 4211 (code=exited, status=1/FAILURE)\n        CPU: 87ms\n`;
    if (estado === 'active') texto += `   Main PID: ${u === 'kubelet' ? 4211 : 2213} (${u})\n      Tasks: ${u === 'kubelet' ? 14 : 9}\n     Memory: ${u === 'kubelet' ? '38.2M' : '21.4M'}\n        CPU: 1.204s\n     CGroup: /system.slice/${u}.service\n`;
    const diario = this.linhasDoDiario(m, u).slice(-3);
    if (diario.length) texto += `\n${diario.join('\n')}\n`;
    return texto;
  }

  linhasDoDiario(m, u) {
    const s = L.servico(m, u);
    const ag = this.agora;
    const pref = (dt, prog = `${u}[${u === 'kubelet' ? 4211 : 2213}]`) => `${dataJournal(ag - dt)} ${m.nome} ${prog}:`;
    if (u === 'containerd') {
      if (!s.ativo) return [`${pref(5000, 'systemd[1]')} Stopped containerd.service - containerd container runtime.`];
      return [`${pref(9000)} time="${new Date(s.desde).toISOString()}" level=info msg="starting containerd" revision= version=1.7.28`,
        `${pref(8000)} time="${new Date(s.desde).toISOString()}" level=info msg="Start cri plugin with config {PluginConfig:{ContainerdConfig:{Snapshotter:overlayfs DefaultRuntimeName:runc Runtimes:map[runc:{Type:io.containerd.runc.v2 Options:map[SystemdCgroup:${L.systemdCgroup(m)}]}]}}}"`,
        `${pref(7000)} time="${new Date(s.desde).toISOString()}" level=info msg="containerd successfully booted in 0.041297s"`];
    }
    const k = estadoKubelet(this, m);
    if (!k.existe) return [];
    if (!s.ativo) return [`${pref(5000, 'systemd[1]')} Stopped kubelet.service - kubelet: The Kubernetes Node Agent.`];
    if (k.ok) {
      return [`${pref(9000)} I1016 ${hora(ag - 9000)}.104512    4211 server.go:530] "Kubelet version" kubeletVersion="${s.versaoRodando ?? ''}"`,
        `${pref(8000)} I1016 ${hora(ag - 8000)}.392014    4211 kubelet_node_status.go:75] "Successfully registered node" node="${m.nome}"`,
        ...(this.cluster && !this.cniPronto(m.nome) ? [`${pref(2000)} E1016 ${hora(ag - 2000)}.204118    4211 kubelet.go:3115] "Container runtime network not ready" networkReady="NetworkReady=false reason:NetworkPluginNotReady message:Network plugin returns error: cni plugin not initialized"`] : [])];
    }
    return [0, 1].flatMap((i) => [
      `${pref(14000 - i * 10000, 'systemd[1]')} Started kubelet.service - kubelet: The Kubernetes Node Agent.`,
      ...k.linhas.map((l, j) => `${pref(13000 - i * 10000 - j)} E1016 ${hora(ag - 13000 + i * 10000)}.53901${j}    4211 run.go:72] ${l}`),
      `${pref(12900 - i * 10000, 'systemd[1]')} kubelet.service: Main process exited, code=exited, status=1/FAILURE`,
      `${pref(12800 - i * 10000, 'systemd[1]')} kubelet.service: Failed with result 'exit-code'.`,
    ]);
  }

  journalctl(c) {
    const i = c.args.findIndex((a) => a === '-u' || /^-\w*u$/.test(a));
    const u = (i >= 0 ? c.args[i + 1] : c.args.find((a) => a.startsWith('--unit='))?.slice(7))?.replace(/\.service$/, '');
    if (!u) return ok(`${dataJournal(this.agora)} ${c.m.nome} systemd[1]: Started session-3.scope - Session 3 of User aluno.\n${this.nota('Filtre por serviço: journalctl -u kubelet (ou -u containerd).')}`);
    const linhas = this.unidades(c.m).includes(u) ? this.linhasDoDiario(c.m, u) : [];
    if (!linhas.length) return ok('-- No entries --\n');
    const n = c.args.includes('-n') ? Number(c.args[c.args.indexOf('-n') + 1]) : linhas.length;
    return ok(`${linhas.slice(-n).join('\n')}\n`);
  }

  // ---------- o kubectl ----------
  /** O cluster que o kubectl desta máquina e deste usuário alcança agora (null se ele não chegaria): para o Tab. */
  clusterAlcancavel(sudo = false) {
    const m = this.m;
    if (!this.cluster || !this.apiNoAr() || !L.instalado(m, 'kubectl')) return null;
    const root = sudo || this.root;
    const home = root ? '/root' : HOME;
    const cfg = L.resolver(this.sessao.cwd, this.sessao.vars.KUBECONFIG ?? `${home}/.kube/config`, home);
    const arq = m.arquivos.get(cfg);
    if (!arq || !L.podeLer(m, cfg, root)) return null;
    return arq.texto.match(/server:\s*https:\/\/(\S+)/)?.[1] === this.endpoint ? this.cluster : null;
  }

  kubectl(texto) {
    const s = this.sessao;
    const m = this.m;
    const primeiro = palavras(this.expandir(dividir(texto, ['|'])[0].parte, {}));
    const env = {};
    let root = this.root;
    while (primeiro.length && (/^\w+=/.test(primeiro[0]) || primeiro[0] === 'sudo' || (root && primeiro[0].startsWith('-') && primeiro.indexOf('kubectl') > 0))) {
      const x = primeiro.shift();
      if (x === 'sudo') root = true;
      else if (x.includes('=')) { const [k, ...v] = x.split('='); env[k] = v.join('='); }
    }
    if (!L.instalado(m, 'kubectl')) return erro("Command 'kubectl' not found, but can be installed with:\n\nsudo snap install kubectl\n", 127);
    const home = root ? '/root' : HOME;
    const cfg = L.resolver(s.cwd, env.KUBECONFIG ?? (root && primeiro !== null && this.root ? s.vars.KUBECONFIG : !root ? s.vars.KUBECONFIG : undefined) ?? `${home}/.kube/config`, home);
    const arq = m.arquivos.get(cfg);
    const recusado = (onde) => erro(`E1016 ${hora(this.agora)}.104512   ${4000 + this.historico.length} memcache.go:265] "Unhandled Error" err="couldn't get current server API group list: Get \\"${onde === 'localhost:8080' ? 'http' : 'https'}://${onde}/api?timeout=32s\\": dial tcp ${onde.replace('localhost', '127.0.0.1')}: connect: connection refused"\nThe connection to the server ${onde} was refused - did you specify the right host or port?\n`);
    if (!arq) return recusado('localhost:8080');
    if (!L.podeLer(m, cfg, root)) return erro(`error: error loading config file "${cfg}": open ${cfg}: permission denied\n`);
    const servidor = arq.texto.match(/server:\s*https:\/\/(\S+)/)?.[1];
    if (!servidor) return erro(`error: error loading config file "${cfg}": couldn't get version/kind; json parse error\n`);
    if (!this.cluster || servidor !== this.endpoint || !this.apiNoAr()) return recusado(servidor);
    // A linha vai para o simulador sem o sudo e as variáveis; as URLs dos CNIs viram arquivos (o kubectl baixaria).
    let linha = texto.replace(/^\s*((\w+=\S*|sudo(\s+-\w+)*)\s+)+/, '');
    const arquivos = {};
    for (const [url, cni] of Object.entries(URLS)) {
      if (linha.includes(url)) {
        arquivos[ARQUIVO[cni]] = MANIFESTOS[cni];
        linha = linha.replaceAll(url, ARQUIVO[cni]);
      }
    }
    if (/-f\s+https?:\/\//.test(linha)) {
      const url = linha.match(/-f\s+(https?:\/\/\S+)/)[1];
      return erro(`error: unable to read URL "${url}", server reported 404 Not Found, status code=404\n`);
    }
    // Os arquivos da pasta atual (pelo nome) e os caminhos absolutos que o aluno pode ler.
    const pasta = s.cwd === '/' ? '/' : `${s.cwd}/`;
    for (const [p, a] of m.arquivos) {
      if (!L.podeLer(m, p, root)) continue;
      if (p.startsWith(pasta) && !p.slice(pasta.length).includes('/')) arquivos[p.slice(pasta.length)] ??= a.texto;
    }
    const antes = { ...arquivos };
    const r = rodarLinha(this.cluster, linha, arquivos);
    for (const [nome, conteudo] of Object.entries(arquivos)) {
      if (antes[nome] === conteudo) continue;
      const destino = L.resolver(s.cwd, nome, home);
      if (L.podeGravar(m, destino, this.root)) L.gravar(m, destino, conteudo, { root: this.root });
    }
    if (r.codigo === 0) this.fatos.add(`kubectl:${m.nome}:${root ? 'root' : USUARIO}`);
    this.vigiar();
    return { partes: r.partes, codigo: r.codigo };
  }

  // ---------- o cluster ----------
  criarCluster(init) {
    this.clusterId++;
    this.init = init;
    const cp = this.maquinas.cp1;
    this.endpoint = `${cp.ip}:6443`;
    this.hashCa = hexDe(`ca-${this.clusterId}`, 64);
    this.tokens = [];
    this.clustersPorDir = new Map();
    this.etcdDir = '/var/lib/etcd';
    const c = new Cluster({ nodes: [{ nome: 'cp1', controlPlane: true }], semente: `homelab-${this.clusterId}`, inicio: this.agora, nome: 'kubernetes', contexto: 'kubernetes-admin@kubernetes', uptime: '20s', versao: init.versao });
    // O kind traz rede (kindnet) e disco (local-path) prontos; o kubeadm não: o aluno instala o CNI.
    for (const [kind, ns, nome] of [['DaemonSet', 'kube-system', 'kindnet'], ['Deployment', 'local-path-storage', 'local-path-provisioner'], ['StorageClass', null, 'standard'], ['ServiceAccount', 'kube-system', 'kindnet'], ['Namespace', null, 'local-path-storage']]) {
      const obj = c.obter(kind, ns, nome);
      if (obj) c.remover(obj, { graca: 0 });
    }
    for (const pod of c.listar('Pod').filter((p) => p.metadata.name.startsWith('kindnet-') || p.metadata.name.startsWith('local-path-'))) c.finalizarRemocao(pod);
    const node = c.obter('Node', null, 'cp1');
    this.vestirNode(node);
    if (!init.podCidr) {
      delete node.spec.podCIDR;
      delete node.spec.podCIDRs;
    }
    c.salvar(node);
    c.criar({ apiVersion: 'v1', kind: 'ConfigMap', metadata: { name: 'kubeadm-config', namespace: 'kube-system' }, data: { ClusterConfiguration: `apiServer: {}\napiVersion: kubeadm.k8s.io/v1beta4\ncertificatesDir: /etc/kubernetes/pki\nclusterName: kubernetes\ncontrollerManager: {}\ndns: {}\nencryptionAlgorithm: RSA-2048\netcd:\n  local:\n    dataDir: /var/lib/etcd\nimageRepository: registry.k8s.io\nkind: ClusterConfiguration\nkubernetesVersion: ${init.versao}\nnetworking:\n  dnsDomain: cluster.local\n${init.podCidr ? `  podSubnet: ${init.podCidr}\n` : ''}  serviceSubnet: 10.96.0.0/12\nproxy: {}\nscheduler: {}\n` } });
    c.criar({ apiVersion: 'v1', kind: 'ConfigMap', metadata: { name: 'cluster-info', namespace: 'kube-public' }, data: { kubeconfig: `apiVersion: v1\nclusters:\n- cluster:\n    server: https://${this.endpoint}\n  name: ""\n` } });
    this.cluster = c;
    for (const comp of ['etcd', 'kube-apiserver', 'kube-controller-manager', 'kube-scheduler']) {
      const pod = c.obter('Pod', 'kube-system', `${comp}-cp1`);
      if (pod) this.espelhos[comp] = { apiVersion: 'v1', kind: 'Pod', metadata: { name: pod.metadata.name, namespace: 'kube-system', labels: pod.metadata.labels, annotations: pod.metadata.annotations }, spec: structuredClone(pod.spec) };
    }
    cp.kube.clusterId = this.clusterId;
    this.vigiar();
    for (const p of c.listar('Pod', 'kube-system').filter((x) => x.metadata.labels?.['k8s-app'] === 'kube-dns')) c.remover(p, { graca: 0 });
    c.reconciliar();
  }

  destruirCluster() {
    this.cluster = null;
    this.init = null;
    this.endpoint = null;
    this.tokens = [];
  }

  novoToken() {
    const n = this.tokens.length;
    const token = `${hexDe(`tok-${this.clusterId}-${n}`, 8).slice(0, 6)}.${hexDe(`tok2-${this.clusterId}-${n}`, 16)}`;
    this.tokens.push({ token, inicial: n === 0 });
    return { token, hash: this.hashCa };
  }

  registrarNode(m) {
    const c = this.cluster;
    if (!c) return;
    const versao = L.servico(m, 'kubelet').versaoRodando;
    if (c.obter('Node', null, m.nome)) {
      c.nodesCaidos.delete(m.nome);
      return;
    }
    c.criarNodes([{ nome: m.nome, versao }], m.indice);
    const node = c.obter('Node', null, m.nome);
    this.vestirNode(node);
    if (!this.init?.podCidr) {
      delete node.spec.podCIDR;
      delete node.spec.podCIDRs;
    }
    this.marcarPronto(node, false);
  }

  desregistrarKubelet(m) {
    L.servico(m, 'kubelet').ativo = false;
  }

  atualizarControlPlane(alvo) {
    const c = this.cluster;
    const cp = this.maquinas.cp1;
    const antes = c.versao;
    c.versao = alvo;
    this.init.versao = alvo;
    for (const comp of ['kube-apiserver', 'kube-controller-manager', 'kube-scheduler']) {
      const p = `/etc/kubernetes/manifests/${comp}.yaml`;
      const arq = cp.arquivos.get(p);
      if (arq) arq.texto = arq.texto.replaceAll(`${comp}:${antes}`, `${comp}:${alvo}`);
      else cp.arquivos.set(p, { texto: manifestoEstatico(comp, { versao: alvo, ip: cp.ip, podCidr: this.init.podCidr }), dono: 'root', modo: 0o600 });
    }
    const ds = c.obter('DaemonSet', 'kube-system', 'kube-proxy');
    if (ds) {
      ds.spec.template.spec.containers[0].image = `registry.k8s.io/kube-proxy:${alvo}`;
      c.salvar(ds, { spec: true });
    }
    const cm = c.obter('ConfigMap', 'kube-system', 'kubeadm-config');
    if (cm) {
      cm.data.ClusterConfiguration = cm.data.ClusterConfiguration.replace(/kubernetesVersion: \S+/, `kubernetesVersion: ${alvo}`);
      c.salvar(cm);
    }
  }

  /** Os componentes do control plane: o que os manifestos da cp1 dizem e o que o kubelet de lá consegue rodar. */
  lerComponentes() {
    const cp = this.maquinas.cp1;
    for (const comp of COMPONENTES) this.componentes[comp] = lerManifesto(cp.arquivos.get(`/etc/kubernetes/manifests/${comp}.yaml`)?.texto);
  }

  etcdNoAr() {
    if (!this.cluster) return false;
    const cp = this.maquinas.cp1;
    if (!estadoKubelet(this, cp).ok) return false;
    this.lerComponentes();
    const etcd = this.componentes.etcd;
    if (!etcd.ok) return false;
    const dir = dirDoEtcd(etcd.pod);
    return !!cp.arquivos.get(`${dir}/member/snap/db`)?.texto.startsWith('etcd-data:');
  }

  apiNoAr() {
    return this.etcdNoAr() && this.componentes['kube-apiserver'].ok && (this.componentes['kube-apiserver'].pod.spec.containers[0].command ?? []).includes('--etcd-servers=https://127.0.0.1:2379');
  }

  cniPronto(nome) {
    if (!this.cluster) return false;
    return this.cluster.listar('Pod').some((p) => p.spec.nodeName === nome && ehPodDeCni(p) && p.status?.phase === 'Running' && p.status.conditions?.some((x) => x.type === 'Ready' && x.status === 'True'));
  }

  /** O node é uma VM Ubuntu com o containerd do Ubuntu (o simulador nasce imitando o kind). */
  vestirNode(node) {
    Object.assign(node.status.nodeInfo, { osImage: 'Ubuntu 24.04.3 LTS', kernelVersion: '6.8.0-90-generic', containerRuntimeVersion: 'containerd://1.7.28' });
    node.spec.providerID = undefined;
    delete node.spec.providerID;
  }

  marcarPronto(node, pronto) {
    const c = this.cluster;
    const atual = node.status.conditions.find((x) => x.type === 'Ready');
    const temTaint = (node.spec.taints ?? []).some((x) => x.key === NAO_PRONTO);
    if ((atual.status === 'True') === pronto && temTaint === !pronto && atual.status !== 'Unknown') return;
    const ts = new Date(c.agora).toISOString().replace(/\.\d+Z$/, 'Z');
    node.status.conditions = node.status.conditions.map((x) => (x.type !== 'Ready' ? { ...x, status: x.status === 'Unknown' ? 'False' : x.status }
      : pronto ? { ...x, status: 'True', reason: 'KubeletReady', message: 'kubelet is posting ready status', lastTransitionTime: ts, lastHeartbeatTime: ts }
        : { ...x, status: 'False', reason: 'KubeletNotReady', message: MSG_SEM_CNI, lastTransitionTime: ts, lastHeartbeatTime: ts }));
    const outros = (node.spec.taints ?? []).filter((x) => x.key !== NAO_PRONTO && x.key !== NAO_RESPONDE);
    const taints = pronto ? outros : [...outros, { effect: 'NoSchedule', key: NAO_PRONTO }];
    if (taints.length) node.spec.taints = taints;
    else delete node.spec.taints;
    c.salvar(node);
    if (pronto && atual.status !== 'True') c.evento(node, 'Normal', 'NodeReady', `Node ${node.metadata.name} status is now: NodeReady`, { componente: 'kubelet', host: node.metadata.name });
  }

  /** Depois de cada comando e de cada tique: o cluster acompanha as máquinas (kubelets, rede, pods estáticos, etcd). */
  vigiar() {
    const c = this.cluster;
    if (!c) return;
    const antes = c.rv;
    this.sincronizar();
    if (this.cluster === c && c.rv !== antes && this.apiNoAr()) c.reconciliar();
  }

  sincronizar() {
    const c = this.cluster;
    const cp = this.maquinas.cp1;
    // O Flannel sem o --pod-network-cidr no init cai na subida (os nodes não têm podCIDR).
    const flannel = IMAGENS['docker.io/flannel/flannel']?.tags?.['v0.27.4'];
    if (flannel) {
      if (this.init?.podCidr) delete flannel.quebraApos;
      else Object.assign(flannel, { servidor: { portas: [] }, quebraApos: 0, codigo: 1, log: [`I1016 12:00:01.000000       1 main.go:211] CLI flags config: {etcdEndpoints:http://127.0.0.1:4001,http://127.0.0.1:2379 etcdPrefix:/coreos.com/network kubeSubnetMgr:true iface:[] ipMasq:true}`, `E1016 12:00:02.000000       1 main.go:359] Error registering network: failed to acquire lease: node "${'cp1'}" pod cidr not assigned`, 'I1016 12:00:02.000000       1 main.go:503] Stopping shutdownHandler...'] });
    }
    this.lerComponentes();
    // O etcd apontado para outra pasta: o cluster passa a ser o que está nela (o restore do backup volta no tempo).
    if (this.componentes.etcd.ok) {
      const dir = dirDoEtcd(this.componentes.etcd.pod);
      if (dir && dir !== this.etcdDir) {
        const dados = cp.arquivos.get(`${dir}/member/snap/db`)?.texto;
        if (dados?.startsWith('etcd-data:')) {
          this.clustersPorDir.set(this.etcdDir, this.cluster);
          this.etcdDir = dir;
          const guardado = this.clustersPorDir.get(dir);
          const indice = Number(dados.split(':')[1]);
          this.cluster = guardado ?? (Number.isFinite(indice) ? this.clusterDoBackup(indice) : this.cluster);
          this.cluster.agora = Math.max(this.cluster.agora, c.agora);
          return this.sincronizar();
        }
      }
    }
    const noAr = this.apiNoAr();
    c.schedulerParado = !this.componentes['kube-scheduler'].ok;
    if (!noAr) return;
    // Os pods espelho dos pods estáticos seguem os manifestos.
    for (const comp of COMPONENTES) {
      const nome = `${comp}-cp1`;
      const pod = c.obter('Pod', 'kube-system', nome);
      const estado = this.componentes[comp];
      const imagem = estado.pod?.spec?.containers?.[0]?.image;
      if (estado.motivo === 'sumiu' || estado.motivo === 'yaml' || estado.motivo === 'invalido') {
        if (pod && !pod.metadata.deletionTimestamp) c.remover(pod, { graca: 0 });
        continue;
      }
      if (pod && pod.spec.containers[0].image === imagem) continue;
      if (pod) c.finalizarRemocao(pod);
      if (!this.espelhos[comp]) continue;
      const novo = structuredClone(this.espelhos[comp]);
      novo.spec.containers[0].image = imagem;
      novo.metadata.ownerReferences = [{ apiVersion: 'v1', controller: true, kind: 'Node', name: 'cp1', uid: c.obter('Node', null, 'cp1')?.metadata.uid }];
      c.criar(novo);
    }
    for (const m of Object.values(this.maquinas)) {
      if (!m.kube.papel || m.kube.clusterId !== this.clusterId) continue;
      const kubelet = estadoKubelet(this, m);
      let node = c.obter('Node', null, m.nome);
      if (!node && kubelet.ok) {
        this.registrarNode(m);
        node = c.obter('Node', null, m.nome);
      }
      if (!node) continue;
      if (!kubelet.ok) {
        if (!c.nodesCaidos.has(m.nome)) c.derrubarNode(m.nome);
        continue;
      }
      if (c.nodesCaidos.has(m.nome)) c.nodesCaidos.delete(m.nome);
      const versao = L.servico(m, 'kubelet').versaoRodando;
      if (versao && node.status.nodeInfo.kubeletVersion !== versao) {
        node.status.nodeInfo.kubeletVersion = versao;
        c.salvar(node);
      }
      this.marcarPronto(node, this.cniPronto(m.nome));
    }
  }

  /** O cluster como estava no momento do backup: refaz o registro até ali (o etcd guarda isso; aqui, o registro). */
  clusterDoBackup(indice) {
    const outro = new Lab({ registro: this.registro.slice(0, indice) });
    return outro.cluster;
  }

  /** Os defeitos que as missões de troubleshooting colocam no lab. */
  aplicarFalha(id) {
    this.fatos.add(`falha:${id}`);
    if (id === 'swap-worker2') {
      const w = this.maquinas.worker2;
      L.gravar(w, '/etc/fstab', `${w.arquivos.get('/etc/fstab')?.texto ?? ''}/swap.img\tnone\tswap\tsw\t0\t0\n`, { root: true });
      L.reiniciar(w, this.agora);
      while (this.pilha.length > 1 && this.pilha.some((s) => s.maquina === 'worker2')) this.pilha.pop();
    } else if (id === 'scheduler-imagem') {
      const arq = this.maquinas.cp1.arquivos.get('/etc/kubernetes/manifests/kube-scheduler.yaml');
      if (arq) arq.texto = arq.texto.replace(/image: registry\.k8s\.io\/kube-scheduler:(\S+)/, 'image: registry.k8s.io/kube-scheduler:$1-rc.0');
    } else if (id === 'apagar-web') {
      const dep = this.cluster?.obter('Deployment', 'default', 'web');
      if (dep) this.cluster.remover(dep);
    }
  }
}

const CONFIG_CONTAINERD = `disabled_plugins = []
imports = []
oom_score = 0
plugin_dir = ""
required_plugins = []
root = "/var/lib/containerd"
state = "/run/containerd"
temp = ""
version = 2

[grpc]
  address = "/run/containerd/containerd.sock"

[plugins]

  [plugins."io.containerd.grpc.v1.cri"]
    enable_selinux = false
    sandbox_image = "registry.k8s.io/pause:3.8"
    stream_server_address = "127.0.0.1"

    [plugins."io.containerd.grpc.v1.cri".cni]
      bin_dir = "/opt/cni/bin"
      conf_dir = "/etc/cni/net.d"

    [plugins."io.containerd.grpc.v1.cri".containerd]
      default_runtime_name = "runc"
      snapshotter = "overlayfs"

      [plugins."io.containerd.grpc.v1.cri".containerd.runtimes]

        [plugins."io.containerd.grpc.v1.cri".containerd.runtimes.runc]
          runtime_type = "io.containerd.runc.v2"

          [plugins."io.containerd.grpc.v1.cri".containerd.runtimes.runc.options]
            BinaryName = ""
            CriuImagePath = ""
            NoPivotRoot = false
            Root = ""
            SystemdCgroup = false
`;

export const instalarAoInstalar = true;
Lab.prototype.aoInstalar = function aoInstalar(m, pkg) {
  // O pacote do Ubuntu já habilita e sobe o serviço (o kubelet fica reiniciando até o kubeadm configurar).
  if (pkg === 'containerd') {
    const s = L.servico(m, 'containerd');
    Object.assign(s, { ativo: true, habilitado: true, desde: this.agora, cgroupLido: L.systemdCgroup(m) });
  }
  if (pkg === 'kubelet') {
    const s = L.servico(m, 'kubelet');
    if (!s.habilitado) Object.assign(s, { ativo: true, habilitado: true, desde: this.agora });
  }
};
