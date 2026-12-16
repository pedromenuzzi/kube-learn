// O roteiro do Home Lab: do Linux vazio ao cluster que você opera como na prova CKA. Cada passo diz O QUE fazer e POR
// QUE, nunca o comando: as dicas vêm em três degraus (a ideia, onde procurar, o comando) e o lab confere o estado das
// máquinas, não o que você digitou. Cada módulo fecha com a fixação (perguntas de "por quê"), e o simulado no fim
// pede para refazer tudo sem dica, contra o relógio. O inglês está em src/i18n/en/conteudo/homelab.json.
import { swapNoFstab, modulosDoBoot, sysctlDoBoot, repoK8s, systemdCgroup, containerdRodando, servico } from '../homelab/linux.js';
import { estadoKubelet, lerManifesto, dirDoEtcd } from '../homelab/kube.js';

const VMS = ['cp1', 'worker1', 'worker2'];
const WORKERS = ['worker1', 'worker2'];
const porVm = (lab, c, teste, vms = VMS) => vms.map((m) => ({ c, m, ok: !!teste(lab.maquinas[m], lab) }));
const node = (lab, nome) => lab.cluster?.obter('Node', null, nome);
const pronto = (lab, nome) => !!node(lab, nome)?.status.conditions.some((x) => x.type === 'Ready' && x.status === 'True') && lab.apiNoAr();
const DOCS = {
  kubeadm: { titulo: 'Installing kubeadm', url: 'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/install-kubeadm/' },
  runtimes: { titulo: 'Container Runtimes', url: 'https://kubernetes.io/docs/setup/production-environment/container-runtimes/' },
  criar: { titulo: 'Creating a cluster with kubeadm', url: 'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/' },
  addons: { titulo: 'Installing Addons', url: 'https://kubernetes.io/docs/concepts/cluster-administration/addons/' },
  etcd: { titulo: 'Operating etcd clusters for Kubernetes', url: 'https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/' },
  upgrade: { titulo: 'Upgrading kubeadm clusters', url: 'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/' },
  estaticos: { titulo: 'Create static Pods', url: 'https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/' },
  nodes: { titulo: 'Troubleshooting Clusters', url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/' },
  servico: { titulo: 'Service (type NodePort)', url: 'https://kubernetes.io/docs/concepts/services-networking/service/#type-nodeport' },
  kubectl: { titulo: 'kubectl Quick Reference', url: 'https://kubernetes.io/docs/reference/kubectl/quick-reference/' },
};

export const MODULOS_HOMELAB = [
  {
    id: 'hl-m0',
    titulo: 'Conheça o seu lab',
    resumo: 'Três VMs Ubuntu recém-instaladas e o seu notebook. Nada de Kubernetes ainda.',
    passos: [
      {
        id: 'hl-ssh',
        titulo: 'Visite as três máquinas',
        objetivo: '<p>Você está no seu notebook. Na mesma rede há três VMs vazias: <code>cp1</code> (vai ser o control plane), <code>worker1</code> e <code>worker2</code>. Entre em cada uma, descubra o IP dela e veja quanta memória e quanta swap ela tem. Depois volte ao notebook.</p>',
        porque: '<p>Na prova CKA cada questão começa num node diferente: entrar pelo ssh, virar root quando precisa e sair do jeito certo vira reflexo. E olhar a máquina antes de mexer é o primeiro hábito de quem administra cluster.</p>',
        cka: '<p>Na prova, o enunciado diz em que node trabalhar (<code>ssh cka-node01</code>). Esquecer de entrar no node certo é um dos erros mais comuns.</p>',
        docs: [],
        dicas: [
          'Para entrar numa máquina remota pela rede, o Linux tem um comando de duas letras e mais uma.',
          'Dentro da VM, o comando <code>hostname</code> tem uma opção que mostra os IPs; a memória e a swap aparecem num comando de 4 letras (com -h fica legível). Para voltar: o mesmo comando que fecha um terminal.',
          '<code>ssh cp1</code>, depois <code>hostname -I</code> e <code>free -h</code>, depois <code>exit</code>. Repita para worker1 e worker2.',
        ],
        criterios: { visitou: 'Entrou na {m}' },
        verificar: (lab) => porVm(lab, 'visitou', (m) => lab.fatos.has(`ssh:${m.nome}`)),
      },
    ],
    fixacao: [
      { pergunta: 'Você está no notebook e precisa editar um arquivo em /etc da worker1. Qual é o caminho?', opcoes: [['ssh worker1, e lá use sudo (ou sudo -i) para editar', 'Isso: o arquivo está na worker1, e /etc pertence ao root. No exame é o mesmo: ssh no node e depois sudo.'], ['sudo vim /etc/... no notebook', 'O /etc do notebook é outro: cada máquina tem os próprios arquivos.'], ['kubectl edit node worker1', 'O kubectl edit muda o objeto Node na API, não os arquivos da máquina.']] },
    ],
  },
  {
    id: 'hl-m1',
    titulo: 'Preparar as máquinas',
    resumo: 'Os pré-requisitos que o kubeadm confere: swap, módulos do kernel e encaminhamento de IP. E que eles sobrevivam a um reboot.',
    passos: [
      {
        id: 'hl-swap',
        titulo: 'Desligue a swap, agora e para sempre',
        objetivo: '<p>Nas três VMs: desligue a swap agora <b>e</b> garanta que ela não volta quando a máquina reiniciar.</p>',
        porque: '<p>O kubelet calcula o que cabe em cada node pela memória de verdade. Com swap, um pod que passou do limite não morre: fica lento e esconde o problema. Por isso o kubelet, por padrão, se recusa a subir com swap ligada (<code>--fail-swap-on</code>). Desligar só agora não basta: a swap está no <code>/etc/fstab</code> e volta no próximo boot.</p>',
        cka: '<p>"O node não volta depois do reboot" é clássico de troubleshooting. A primeira coisa a olhar no <code>journalctl -u kubelet</code> é a swap.</p>',
        docs: [DOCS.kubeadm],
        dicas: [
          'São duas coisas diferentes: o estado de agora (um comando) e o que sobe no boot (um arquivo de configuração dos discos).',
          'O comando é o contrário de <code>swapon</code>, com a opção de "todas". O arquivo é o <code>/etc/fstab</code>: comente a linha da swap (um <code>#</code> na frente), com vim ou com sed.',
          '<code>sudo swapoff -a</code> e <code>sudo sed -i \'/\\sswap\\s/ s/^/#/\' /etc/fstab</code> (confira com <code>free -h</code> e <code>cat /etc/fstab</code>).',
        ],
        criterios: { agora: 'Swap desligada agora na {m}', fstab: 'Swap fora do /etc/fstab na {m}' },
        verificar: (lab) => [...porVm(lab, 'agora', (m) => !m.swap), ...porVm(lab, 'fstab', (m) => !swapNoFstab(m))],
      },
      {
        id: 'hl-modulos',
        titulo: 'Carregue os módulos do kernel',
        objetivo: '<p>Nas três VMs: carregue os módulos <code>overlay</code> e <code>br_netfilter</code> e faça com que eles subam sozinhos no boot.</p>',
        porque: '<p><code>overlay</code> é o sistema de arquivos em camadas das imagens de contêiner. <code>br_netfilter</code> faz o tráfego que passa pela ponte (bridge) dos pods passar também pelo iptables: sem ele, as regras do kube-proxy não enxergam o tráfego entre pods do mesmo node e os Services falham de um jeito difícil de entender.</p>',
        cka: '<p>Saber onde ficam as configurações de boot do Linux (<code>/etc/modules-load.d/</code>, <code>/etc/sysctl.d/</code>, <code>/etc/fstab</code>) economiza tempo em qualquer questão de node.</p>',
        docs: [DOCS.runtimes],
        dicas: [
          'Um comando carrega um módulo agora; um arquivo numa pasta de configuração lista os que sobem no boot.',
          'O comando é <code>modprobe</code>. A pasta é <code>/etc/modules-load.d/</code>: um arquivo <code>.conf</code> com um módulo por linha. Confira com <code>lsmod | grep br_netfilter</code>.',
          '<code>sudo modprobe overlay && sudo modprobe br_netfilter</code> e <code>printf \'overlay\\nbr_netfilter\\n\' | sudo tee /etc/modules-load.d/k8s.conf</code>.',
        ],
        criterios: { agora: 'overlay e br_netfilter carregados na {m}', boot: 'Os dois listados em /etc/modules-load.d na {m}' },
        verificar: (lab) => [
          ...porVm(lab, 'agora', (m) => m.modulos.has('overlay') && m.modulos.has('br_netfilter')),
          ...porVm(lab, 'boot', (m) => modulosDoBoot(m).has('overlay') && modulosDoBoot(m).has('br_netfilter')),
        ],
      },
      {
        id: 'hl-sysctl',
        titulo: 'Ligue o encaminhamento de IP',
        objetivo: '<p>Nas três VMs: <code>net.ipv4.ip_forward</code> precisa valer <code>1</code> agora e depois de qualquer reboot.</p>',
        porque: '<p>O node vira um roteador: pacotes chegam para um pod e precisam ser encaminhados de uma interface para outra. Com <code>ip_forward=0</code> o Linux descarta esses pacotes, e o kubeadm nem começa (é uma checagem fatal do preflight).</p>',
        cka: '<p>A mensagem <code>[ERROR FileContent--proc-sys-net-ipv4-ip_forward]</code> aparece direto no <code>kubeadm init</code>/<code>join</code>. Reconhecer na hora vale minutos.</p>',
        docs: [DOCS.runtimes],
        dicas: [
          'Parâmetros do kernel em tempo de execução são lidos e escritos com <code>sysctl</code>. Para persistir, há uma pasta de arquivos <code>.conf</code>.',
          'Escreva <code>net.ipv4.ip_forward = 1</code> num arquivo em <code>/etc/sysctl.d/</code> e mande o sysctl reler todas as configurações do sistema.',
          '<code>printf \'net.ipv4.ip_forward = 1\\n\' | sudo tee /etc/sysctl.d/k8s.conf</code> e <code>sudo sysctl --system</code>. Confira com <code>sysctl net.ipv4.ip_forward</code>.',
        ],
        criterios: { agora: 'ip_forward = 1 agora na {m}', boot: 'ip_forward = 1 em /etc/sysctl.d na {m}' },
        verificar: (lab) => [
          ...porVm(lab, 'agora', (m) => m.sysctl['net.ipv4.ip_forward'] === '1'),
          ...porVm(lab, 'boot', (m) => sysctlDoBoot(m).filter((x) => x.chave === 'net.ipv4.ip_forward').at(-1)?.valor === '1'),
        ],
      },
      {
        id: 'hl-reboot',
        titulo: 'Prova de fogo: reinicie tudo',
        objetivo: '<p>Reinicie as três VMs. Quando voltarem, a swap tem de continuar desligada, os dois módulos carregados e o <code>ip_forward</code> em 1. Se algo não voltou, você descobriu agora (e não às 3 da manhã).</p>',
        porque: '<p>Configuração que só existe na memória some no primeiro reboot: atualização do kernel, queda de energia, manutenção. Testar o reboot de propósito é a diferença entre "funcionou" e "funciona".</p>',
        cka: '<p>Questões de node na prova costumam terminar com "e garanta que continue assim depois de reiniciar". Persistência vale ponto.</p>',
        docs: [],
        dicas: [
          'Reiniciar uma máquina exige root. O ssh cai quando ela reinicia: é só entrar de novo.',
          'Depois de voltar, confira os três itens com os mesmos comandos dos passos anteriores.',
          '<code>sudo reboot</code> em cada VM; depois <code>ssh</code> de novo, <code>free -h</code>, <code>lsmod | grep -E \'overlay|br_netfilter\'</code> e <code>sysctl net.ipv4.ip_forward</code>.',
        ],
        criterios: { reiniciou: 'A {m} reiniciou', voltou: 'A {m} voltou com tudo no lugar' },
        verificar: (lab) => [
          ...porVm(lab, 'reiniciou', (m) => m.boots > 1),
          ...porVm(lab, 'voltou', (m) => m.boots > 1 && !m.swap && m.modulos.has('overlay') && m.modulos.has('br_netfilter') && m.sysctl['net.ipv4.ip_forward'] === '1'),
        ],
      },
    ],
    fixacao: [
      { pergunta: 'Você rodou swapoff -a, mas a node voltou NotReady depois de um reboot. O que faltou?', opcoes: [['Tirar a swap do /etc/fstab', 'Isso: o swapoff vale até o próximo boot; o fstab religa a swap e o kubelet não sobe.'], ['Rodar swapoff -a duas vezes', 'O swapoff não acumula: o boot lê o fstab de novo.'], ['Reinstalar o kubelet', 'O kubelet está certo em recusar a swap; reinstalar não muda o fstab.']] },
      { pergunta: 'Para que serve o br_netfilter num node Kubernetes?', opcoes: [['Fazer o tráfego da bridge dos pods passar pelo iptables (as regras do kube-proxy)', 'Isso: sem ele, o tráfego entre pods na mesma bridge escapa das regras dos Services.'], ['Dar IP aos pods', 'Quem dá IP aos pods é o plugin de rede (CNI).'], ['Montar as camadas das imagens', 'Esse é o overlay.']] },
      { pergunta: 'Onde você deixa net.ipv4.ip_forward = 1 para valer depois de reiniciar?', opcoes: [['Num arquivo .conf em /etc/sysctl.d/', 'Isso: o boot (e o sysctl --system) lê essa pasta.'], ['No /etc/fstab', 'O fstab é dos discos e da swap.'], ['No ~/.bashrc', 'O .bashrc só roda quando alguém abre um shell, e como usuário comum.']] },
    ],
  },
  {
    id: 'hl-m2',
    titulo: 'O container runtime',
    resumo: 'O kubelet não roda contêiner: ele pede ao containerd, pela CRI.',
    passos: [
      {
        id: 'hl-containerd',
        titulo: 'Instale o containerd',
        objetivo: '<p>Nas três VMs: instale o <code>containerd</code> pelo apt e deixe o serviço rodando e habilitado no boot.</p>',
        porque: '<p>O Kubernetes não executa contêineres: o kubelet conversa com um runtime pela CRI (Container Runtime Interface). O containerd é o runtime mais usado (o Docker usa ele por baixo). Sem runtime, o kubelet não tem com quem falar.</p>',
        cka: '<p>Na prova o runtime já vem instalado, mas o <code>crictl</code> (que conversa com ele) é ferramenta de troubleshooting: <code>crictl ps</code> mostra os contêineres mesmo quando a API está fora do ar.</p>',
        docs: [DOCS.runtimes],
        dicas: [
          'Num Ubuntu recém-instalado, o apt ainda não sabe que pacotes existem: atualize a lista antes de instalar.',
          '<code>apt-get update</code> e depois <code>apt-get install -y containerd</code>, com sudo. O pacote já habilita o serviço; confira com <code>systemctl status containerd</code>.',
          '<code>sudo apt-get update && sudo apt-get install -y containerd</code> e <code>systemctl is-enabled containerd</code>.',
        ],
        criterios: { rodando: 'containerd rodando na {m}', habilitado: 'containerd habilitado no boot na {m}' },
        verificar: (lab) => [...porVm(lab, 'rodando', (m) => containerdRodando(m)), ...porVm(lab, 'habilitado', (m) => servico(m, 'containerd').habilitado)],
      },
      {
        id: 'hl-cgroup',
        titulo: 'Combine o driver de cgroup',
        objetivo: '<p>Nas três VMs: gere a configuração padrão do containerd em <code>/etc/containerd/config.toml</code>, ligue o <code>SystemdCgroup</code> do runc e faça o containerd ler a configuração nova.</p>',
        porque: '<p>Cgroups são o que limita CPU e memória de cada contêiner. O kubelet (instalado pelo kubeadm) usa o driver <code>systemd</code>; se o containerd usar <code>cgroupfs</code>, há dois gerentes brigando pelos mesmos recursos e o control plane fica instável. Os dois precisam do mesmo driver.</p>',
        cka: '<p>Editar um arquivo de configuração e <b>reiniciar o serviço</b> é um padrão que se repete (containerd, kubelet). Editar e esquecer de reiniciar é erro clássico.</p>',
        docs: [DOCS.runtimes],
        dicas: [
          'O próprio containerd imprime a configuração padrão; você só precisa gravar isso no arquivo (a pasta pode não existir) e trocar um <code>false</code> por <code>true</code>.',
          '<code>containerd config default</code> imprime o arquivo. Cuidado: <code>sudo cmd > /etc/arquivo</code> falha, porque quem grava é o seu shell, sem sudo; use <code>| sudo tee</code>. Depois troque <code>SystemdCgroup = false</code> (sed ou vim) e reinicie o serviço.',
          '<code>sudo mkdir -p /etc/containerd</code>, <code>containerd config default | sudo tee /etc/containerd/config.toml</code>, <code>sudo sed -i \'s/SystemdCgroup = false/SystemdCgroup = true/\' /etc/containerd/config.toml</code> e <code>sudo systemctl restart containerd</code>.',
        ],
        criterios: { arquivo: 'SystemdCgroup = true no config.toml da {m}', leu: 'containerd reiniciado com a configuração nova na {m}' },
        verificar: (lab) => [...porVm(lab, 'arquivo', (m) => systemdCgroup(m)), ...porVm(lab, 'leu', (m) => containerdRodando(m) && servico(m, 'containerd').cgroupLido === true)],
      },
    ],
    fixacao: [
      { pergunta: 'Por que "sudo containerd config default > /etc/containerd/config.toml" dá Permission denied?', opcoes: [['O redirecionamento é feito pelo seu shell, que não é root; o sudo vale só para o comando', 'Isso: por isso a receita usa | sudo tee arquivo.'], ['O containerd não pode escrever em /etc', 'Quem tenta escrever é o seu shell, não o containerd.'], ['Falta o -y', 'O -y é do apt.']] },
      { pergunta: 'Você mudou o config.toml do containerd, mas nada mudou. O que faltou?', opcoes: [['Reiniciar o containerd (systemctl restart containerd)', 'Isso: o serviço só lê o arquivo quando sobe.'], ['Rodar sysctl --system', 'O sysctl é dos parâmetros do kernel.'], ['Reiniciar o kubelet', 'O arquivo é do containerd: é ele que precisa reler.']] },
      { pergunta: 'Quem cria os contêineres de um pod num node?', opcoes: [['O container runtime (containerd), a pedido do kubelet pela CRI', 'Isso: o kubelet decide, o runtime executa.'], ['O kube-scheduler', 'O scheduler só escolhe o node.'], ['O kube-apiserver', 'O apiserver guarda o pedido; quem executa fica no node.']] },
    ],
  },
  {
    id: 'hl-m3',
    titulo: 'kubeadm, kubelet e kubectl',
    resumo: 'Os três pacotes do Kubernetes, do repositório oficial, na versão certa e travados.',
    passos: [
      {
        id: 'hl-repo',
        titulo: 'Cadastre o repositório do Kubernetes',
        objetivo: '<p>Nas três VMs: cadastre o repositório <code>pkgs.k8s.io</code> da versão <b>v1.36</b> (vamos treinar o upgrade para a v1.37 depois), com a chave de assinatura dele, e atualize a lista do apt.</p>',
        porque: '<p>O Ubuntu não traz o kubeadm. O repositório oficial tem um endereço <b>por versão menor</b> (v1.36, v1.37...): é assim que o projeto evita que um <code>apt upgrade</code> pule de versão sem você querer. A chave GPG garante que o pacote veio do projeto mesmo.</p>',
        cka: '<p>No upgrade da prova, trocar o repositório para a versão nova é o passo que todo mundo esquece: o apt diz que a versão "não foi encontrada".</p>',
        docs: [DOCS.kubeadm],
        dicas: [
          'São três peças: a chave (baixada e convertida para o formato do apt), a linha do repositório num arquivo de sources e o <code>apt-get update</code>.',
          'A chave fica em <code>/etc/apt/keyrings/</code> (o <code>curl</code> baixa o <code>Release.key</code> e o <code>gpg --dearmor</code> converte). A linha do repositório cita essa chave em <code>signed-by</code>. Tudo está na página "Installing kubeadm".',
          '<code>curl -fsSL https://pkgs.k8s.io/core:/stable:/v1.36/deb/Release.key | sudo gpg --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg</code>, depois <code>echo \'deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.36/deb/ /\' | sudo tee /etc/apt/sources.list.d/kubernetes.list</code> e <code>sudo apt-get update</code>.',
        ],
        criterios: { repo: 'Repositório v1.36 com chave na {m}', lido: 'apt-get update leu o repositório na {m}' },
        verificar: (lab) => [...porVm(lab, 'repo', (m) => repoK8s(m)?.minor === '1.36' || !!m.pacotes.get('kubeadm')), ...porVm(lab, 'lido', (m) => m.listasApt?.k8s === '1.36' || !!m.pacotes.get('kubeadm'))],
      },
      {
        id: 'hl-pacotes',
        titulo: 'Instale e trave os pacotes',
        objetivo: '<p>Nas três VMs: instale <code>kubelet</code>, <code>kubeadm</code> e <code>kubectl</code> e <b>trave</b> os três para que nenhuma atualização do sistema mude a versão deles.</p>',
        porque: '<p>Num cluster, a versão do kubelet não pode passar a do apiserver, e o upgrade tem ordem (control plane primeiro). Um <code>apt upgrade</code> distraído quebraria isso. Travando (hold), só você decide quando atualizar, no upgrade planejado.</p>',
        cka: '<p>No upgrade da prova você vai destravar, instalar a versão exata (<code>kubeadm=1.37.1-1.1</code>) e travar de novo.</p>',
        docs: [DOCS.kubeadm],
        dicas: [
          'Um comando instala os três; outro, da família do apt, marca pacotes para não serem atualizados.',
          '<code>apt-get install -y</code> com os três nomes; depois <code>apt-mark</code> com a ação de segurar (hold).',
          '<code>sudo apt-get install -y kubelet kubeadm kubectl</code> e <code>sudo apt-mark hold kubelet kubeadm kubectl</code>.',
        ],
        criterios: { instalados: 'kubelet, kubeadm e kubectl instalados na {m}', travados: 'Os três travados (hold) na {m}' },
        verificar: (lab) => [
          ...porVm(lab, 'instalados', (m) => ['kubelet', 'kubeadm', 'kubectl'].every((p) => m.pacotes.has(p))),
          ...porVm(lab, 'travados', (m) => ['kubelet', 'kubeadm', 'kubectl'].every((p) => m.hold.has(p))),
        ],
      },
      {
        id: 'hl-loop',
        titulo: 'O kubelet que não para de reiniciar',
        objetivo: '<p>Olhe o estado do kubelet numa das VMs (status do serviço e o diário dele) e responda.</p>',
        porque: '<p>Ler o <code>systemctl status</code> e o <code>journalctl -u kubelet</code> é o primeiro passo de quase todo problema de node. Aqui o "erro" é esperado, e entender por que evita perder tempo.</p>',
        cka: '<p>Em troubleshooting de node: <code>systemctl status kubelet</code>, depois <code>journalctl -u kubelet</code>. A causa quase sempre está escrita lá.</p>',
        docs: [DOCS.kubeadm],
        dicas: ['O systemd tem um comando para o estado e outro para o diário de cada serviço.', '<code>systemctl status kubelet</code> e <code>journalctl -u kubelet</code>.', 'Procure no diário o arquivo que o kubelet não encontrou.'],
        pergunta: {
          enunciado: 'O kubelet aparece como "activating (auto-restart)". Por quê?',
          opcoes: [
            ['Ele ainda não tem configuração: o /var/lib/kubelet/config.yaml só nasce no kubeadm init (ou join)', 'Isso: até o kubeadm escrever a configuração, o kubelet sobe, não acha o arquivo e cai. É esperado.'],
            ['O containerd está parado', 'O containerd está rodando; o diário fala de um arquivo que não existe.'],
            ['Faltou habilitar o serviço', 'Ele está habilitado: é por isso que o systemd tenta de novo sem parar.'],
          ],
        },
      },
    ],
    fixacao: [
      { pergunta: 'Para que serve o apt-mark hold nos pacotes do Kubernetes?', opcoes: [['Impedir que um apt upgrade mude a versão fora do upgrade planejado', 'Isso: a versão muda só quando você destrava, de propósito.'], ['Acelerar o apt', 'Não muda a velocidade.'], ['Instalar as dependências', 'Quem instala dependências é o apt-get install.']] },
      { pergunta: 'O apt diz "Version 1.37.1-1.1 for kubeadm was not found", mas a versão existe. Qual é a causa mais provável?', opcoes: [['O repositório cadastrado ainda é o da v1.36: cada versão menor tem o seu', 'Isso: troque v1.36 por v1.37 no kubernetes.list e rode apt-get update.'], ['Faltou o sudo', 'Sem sudo o erro é de permissão no lock do dpkg.'], ['O kubeadm não pode ser atualizado', 'Pode, e o upgrade começa justamente por ele.']] },
    ],
  },
  {
    id: 'hl-m4',
    titulo: 'Nasce o control plane',
    resumo: 'O kubeadm init sobe etcd, apiserver, scheduler e controller-manager como pods estáticos.',
    passos: [
      {
        id: 'hl-init',
        titulo: 'kubeadm init na cp1',
        objetivo: '<p>Na <code>cp1</code>, crie o control plane com o <code>kubeadm init</code>. Antes, decida a faixa de IPs dos pods: neste lab vamos usar o Flannel, que espera <code>10.244.0.0/16</code>. Se o preflight reclamar, leia a mensagem: ela diz o que falta.</p>',
        porque: '<p>O <code>kubeadm init</code> gera a autoridade certificadora e os certificados, escreve os kubeconfigs e os manifestos do control plane, sobe o kubelet e espera. A faixa dos pods (<code>--pod-network-cidr</code>) vira o <code>podCIDR</code> de cada node; sem ela, plugins como o Flannel não têm de onde tirar IP.</p>',
        cka: '<p>Guarde a saída do init: ela traz os comandos do kubeconfig e o <code>kubeadm join</code>. Se perder, dá para gerar outro join com <code>kubeadm token create --print-join-command</code>.</p>',
        docs: [DOCS.criar],
        dicas: [
          'O kubeadm precisa de root, e a faixa dos pods é uma opção do init.',
          'A opção é <code>--pod-network-cidr</code>. Se der errado no meio, desfaça com <code>kubeadm reset -f</code> antes de tentar de novo.',
          '<code>sudo kubeadm init --pod-network-cidr=10.244.0.0/16</code>',
        ],
        criterios: { nasceu: 'O control plane subiu na cp1', cidr: 'A faixa dos pods foi definida no init' },
        verificar: (lab) => [{ c: 'nasceu', ok: !!lab.cluster }, { c: 'cidr', ok: !!lab.init?.podCidr }],
      },
      {
        id: 'hl-kubeconfig',
        titulo: 'O kubectl do seu usuário',
        objetivo: '<p>Na <code>cp1</code>, faça o <code>kubectl get nodes</code> funcionar como o usuário <code>aluno</code>, <b>sem sudo</b>.</p>',
        porque: '<p>O kubectl lê as credenciais de um kubeconfig (por padrão <code>~/.kube/config</code>). O <code>admin.conf</code> que o kubeadm gerou é do root e dá poder total no cluster: você copia para a sua casa e passa a ser o dono da cópia. Rodar tudo com sudo é mau hábito.</p>',
        cka: '<p>Na prova cada questão começa com <code>kubectl config use-context ...</code>: o kubeconfig é o que diz com qual cluster e com qual usuário você fala.</p>',
        docs: [DOCS.criar],
        dicas: [
          'A própria saída do kubeadm init diz o que fazer "as a regular user".',
          'Três passos: criar a pasta <code>~/.kube</code>, copiar o <code>/etc/kubernetes/admin.conf</code> para <code>~/.kube/config</code> (precisa de sudo para ler) e mudar o dono da cópia para você.',
          '<code>mkdir -p $HOME/.kube</code>, <code>sudo cp -i /etc/kubernetes/admin.conf $HOME/.kube/config</code> e <code>sudo chown $(id -u):$(id -g) $HOME/.kube/config</code>.',
        ],
        criterios: { dono: 'O ~/.kube/config da cp1 é do aluno', funciona: 'kubectl funcionou como aluno, sem sudo' },
        verificar: (lab) => [
          { c: 'dono', ok: lab.maquinas.cp1.arquivos.get('/home/aluno/.kube/config')?.dono === 'aluno' },
          { c: 'funciona', ok: lab.fatos.has('kubectl:cp1:aluno') },
        ],
      },
      {
        id: 'hl-estaticos',
        titulo: 'Quem subiu o control plane?',
        objetivo: '<p>Liste os pods do <code>kube-system</code> e procure, na <code>cp1</code>, de onde vêm o <code>etcd-cp1</code>, o <code>kube-apiserver-cp1</code> e os outros dois. Depois responda.</p>',
        porque: '<p>O apiserver não pode ser criado pela API (ela ainda não existe!). O kubelet resolve isso lendo manifestos de uma pasta e subindo os pods sozinho: são os <b>pods estáticos</b>. O que aparece na API é só um espelho.</p>',
        cka: '<p>Pod estático é tema certo da prova: criar um (é só pôr o YAML na pasta), achar a pasta (<code>staticPodPath</code> no <code>/var/lib/kubelet/config.yaml</code>) e consertar um manifesto quebrado.</p>',
        docs: [DOCS.estaticos],
        dicas: ['Os nomes terminam com o nome do node: isso é uma pista.', 'Olhe a configuração do kubelet em <code>/var/lib/kubelet/config.yaml</code>.', '<code>sudo ls /etc/kubernetes/manifests</code>'],
        pergunta: {
          enunciado: 'Quem cria os pods do control plane e de onde?',
          opcoes: [
            ['O kubelet da cp1, a partir dos YAMLs em /etc/kubernetes/manifests (pods estáticos)', 'Isso: apague um arquivo de lá e o pod some; edite e o kubelet recria.'],
            ['Um Deployment no kube-system', 'Não há Deployment do apiserver: ele precisaria da API para existir.'],
            ['O kube-scheduler', 'O scheduler nem estava de pé quando eles nasceram.'],
          ],
        },
      },
      {
        id: 'hl-notready',
        titulo: 'Por que NotReady?',
        objetivo: '<p>Olhe os nodes e os pods de todos os namespaces. Descreva o node <code>cp1</code> e responda.</p>',
        porque: '<p>O kubeadm não instala a rede dos pods de propósito: há vários plugins (Flannel, Calico, Cilium...) e a escolha é sua. Enquanto não houver um, o kubelet avisa que a rede não está pronta.</p>',
        cka: '<p><code>kubectl describe node</code> mostra as Conditions com a mensagem do kubelet: é o primeiro lugar para olhar um node NotReady.</p>',
        docs: [DOCS.addons],
        dicas: ['O describe do node tem uma seção de condições.', 'Procure a condição Ready e a mensagem dela.', '<code>kubectl describe node cp1</code> e <code>kubectl get pods -A</code> (os do CoreDNS estão Pending).'],
        pergunta: {
          enunciado: 'Por que a cp1 está NotReady e o CoreDNS está Pending?',
          opcoes: [
            ['Ainda não há plugin de rede (CNI): o kubelet diz "cni plugin not initialized" e o node ganha o taint not-ready', 'Isso: com o CNI instalado, o node fica Ready e o CoreDNS sobe.'],
            ['O CoreDNS está quebrado', 'Ele está esperando um node pronto, não quebrado.'],
            ['Faltam os workers', 'Um cluster de um node só também fica Ready com rede.'],
          ],
        },
      },
    ],
    fixacao: [
      { pergunta: 'Você apagou /etc/kubernetes/manifests/kube-scheduler.yaml. O que acontece?', opcoes: [['O kubelet derruba o kube-scheduler; pods novos ficam Pending sem node', 'Isso: pod estático vive do arquivo. Devolveu o arquivo, volta.'], ['Nada: o Deployment recria', 'Não existe Deployment do scheduler.'], ['O apiserver para', 'O apiserver tem o próprio manifesto.']] },
      { pergunta: 'Você perdeu a saída do kubeadm init. Como colocar um worker no cluster?', opcoes: [['Na cp1: kubeadm token create --print-join-command', 'Isso: gera um token novo e imprime o join completo.'], ['Rodar kubeadm init de novo', 'Isso criaria outro cluster (e nem passa do preflight com o primeiro de pé).'], ['Copiar o admin.conf para o worker', 'O admin.conf é para o kubectl; o kubelet do worker entra pelo join.']] },
      { pergunta: 'Por que copiar o admin.conf para ~/.kube/config em vez de usar sudo kubectl?', opcoes: [['Para não rodar o dia a dia como root; o kubectl lê ~/.kube/config por padrão', 'Isso: e o sudo kubectl nem acharia o seu arquivo (o HOME vira /root).'], ['Porque o admin.conf não funciona', 'Funciona: é a mesma credencial.'], ['Porque o kubectl só roda em /home', 'O kubectl roda em qualquer pasta.']] },
    ],
  },
  {
    id: 'hl-m5',
    titulo: 'A rede dos pods (CNI)',
    resumo: 'Um plugin de rede dá IP aos pods e liga os nodes entre si.',
    passos: [
      {
        id: 'hl-cni',
        titulo: 'Instale o Flannel',
        objetivo: '<p>Instale o plugin de rede Flannel no cluster. O node tem de ficar <code>Ready</code> e o CoreDNS <code>Running</code>. (Quer NetworkPolicy funcionando? O Calico também está disponível no lab.)</p>',
        porque: '<p>O CNI é quem dá um IP a cada pod e faz pod de um node falar com pod de outro. O Flannel cria uma rede sobreposta (VXLAN) simples; o Calico também aplica NetworkPolicy. O Flannel lê a faixa de cada node do <code>podCIDR</code>, que veio do <code>--pod-network-cidr</code>.</p>',
        cka: '<p>Se os pods do CNI estão em CrashLoopBackOff, leia o log deles (<code>kubectl logs -n kube-flannel ...</code>): a causa costuma ser a faixa de IPs.</p>',
        docs: [DOCS.addons],
        dicas: [
          'Um CNI é instalado como qualquer aplicação: um manifesto aplicado com o kubectl.',
          'O manifesto do Flannel está nas releases do projeto (kube-flannel.yml) e o kubectl aplica direto de uma URL.',
          '<code>kubectl apply -f https://github.com/flannel-io/flannel/releases/latest/download/kube-flannel.yml</code> e depois <code>kubectl get nodes -w</code>.',
        ],
        criterios: { pronto: 'A cp1 está Ready', dns: 'O CoreDNS está rodando' },
        verificar: (lab) => [
          { c: 'pronto', ok: pronto(lab, 'cp1') },
          { c: 'dns', ok: !!lab.cluster && lab.apiNoAr() && lab.cluster.listar('Pod', 'kube-system').filter((p) => p.metadata.labels?.['k8s-app'] === 'kube-dns').some((p) => p.status?.phase === 'Running') },
        ],
      },
    ],
    fixacao: [
      { pergunta: 'Os pods do Flannel estão em CrashLoopBackOff com "pod cidr not assigned". O que aconteceu?', opcoes: [['O kubeadm init rodou sem --pod-network-cidr, então os nodes não têm podCIDR', 'Isso: refaça o init (kubeadm reset -f) com a faixa, ou use um CNI com IPAM próprio, como o Calico.'], ['Falta o br_netfilter', 'Isso quebraria os Services, não o registro da rede.'], ['O CoreDNS está Pending', 'O CoreDNS espera a rede; não é a causa.']] },
      { pergunta: 'Você precisa que NetworkPolicy funcione. Qual CNI escolher entre os dois do lab?', opcoes: [['Calico', 'Isso: o Calico aplica NetworkPolicy; o Flannel sozinho só faz a rede.'], ['Flannel', 'O Flannel aceita o objeto, mas não aplica a regra: o tráfego passa.'], ['Tanto faz', 'Não: com um CNI que não aplica, a NetworkPolicy existe e não faz nada.']] },
    ],
  },
  {
    id: 'hl-m6',
    titulo: 'Os workers entram',
    resumo: 'Um token de bootstrap e o hash da CA: o join com segurança.',
    passos: [
      {
        id: 'hl-join',
        titulo: 'Coloque os dois workers no cluster',
        objetivo: '<p>Faça <code>worker1</code> e <code>worker2</code> entrarem no cluster. Os três nodes têm de aparecer <code>Ready</code>.</p>',
        porque: '<p>O <code>kubeadm join</code> usa um token (que vence em 24 h) para se apresentar e o hash da CA para ter certeza de que está falando com o cluster certo, e não com um impostor. Depois disso, o kubelet do worker ganha um certificado próprio.</p>',
        cka: '<p>"Adicione o node ao cluster" pode cair na prova: token novo na control plane, join no node.</p>',
        docs: [DOCS.criar],
        dicas: [
          'O comando de entrada foi impresso no fim do init. Se perdeu ou venceu, a cp1 gera outro.',
          'Na cp1: <code>kubeadm token create</code> com a opção que imprime o comando de join inteiro. No worker, rode esse comando como root.',
          'Na cp1: <code>sudo kubeadm token create --print-join-command</code>. Em cada worker: <code>sudo kubeadm join 172.18.0.2:6443 --token ... --discovery-token-ca-cert-hash sha256:...</code>.',
        ],
        criterios: { pronto: 'A {m} está no cluster e Ready' },
        verificar: (lab) => VMS.map((m) => ({ c: 'pronto', m, ok: pronto(lab, m) })),
      },
      {
        id: 'hl-papeis',
        titulo: 'Dê um papel aos workers',
        objetivo: '<p>Na coluna ROLES do <code>kubectl get nodes</code>, os workers aparecem como <code>&lt;none&gt;</code>. Faça aparecer <code>worker</code>.</p>',
        porque: '<p>A coluna ROLES não é configuração: ela só lê os labels <code>node-role.kubernetes.io/&lt;papel&gt;</code>. Entender que muita coisa no Kubernetes é label (e que labels guiam o scheduler) é central.</p>',
        cka: '<p>Pôr label em node (<code>kubectl label node</code>) é a base de nodeSelector e afinidade, temas da prova.</p>',
        docs: [DOCS.kubectl],
        dicas: ['O papel é um label no node.', 'O label é <code>node-role.kubernetes.io/worker</code>, com valor vazio.', '<code>kubectl label node worker1 node-role.kubernetes.io/worker=</code> (e o mesmo para a worker2).'],
        criterios: { papel: 'A {m} tem o papel worker' },
        verificar: (lab) => WORKERS.map((m) => ({ c: 'papel', m, ok: node(lab, m)?.metadata.labels?.['node-role.kubernetes.io/worker'] !== undefined })),
      },
    ],
    fixacao: [
      { pergunta: 'Para que serve o --discovery-token-ca-cert-hash no kubeadm join?', opcoes: [['Garantir que o worker está falando com o cluster certo (a CA esperada)', 'Isso: sem ele, alguém no meio do caminho poderia se passar pelo apiserver.'], ['Criptografar o token', 'O token vai como está; o hash confere a outra ponta.'], ['Escolher a versão do kubelet', 'A versão vem do pacote instalado.']] },
      { pergunta: 'O join falha com "could not find a JWS signature ... for token ID". Qual é a causa?', opcoes: [['O token não existe mais (venceu, ou foi digitado errado)', 'Isso: gere outro na cp1 com kubeadm token create --print-join-command.'], ['O swap está ligado', 'O swap aparece como aviso do preflight e depois no kubelet.'], ['O worker já está no cluster', 'Aí o erro é kubelet.conf already exists.']] },
    ],
  },
  {
    id: 'hl-m7',
    titulo: 'A primeira aplicação no seu cluster',
    resumo: 'Deployment, Service NodePort e o acesso de fora: o seu cluster servindo algo.',
    passos: [
      {
        id: 'hl-web',
        titulo: 'Suba o web',
        objetivo: '<p>Crie o Deployment <code>web</code> no namespace <code>default</code>, com a imagem <code>nginx</code> e 3 réplicas, todas prontas.</p>',
        porque: '<p>Agora o cluster é seu: scheduler, kubelets e rede trabalhando juntos. Olhe em que nodes os pods caíram.</p>',
        cka: '<p>Na prova, criar com comando imperativo (<code>kubectl create deployment</code>) é muito mais rápido que escrever o YAML. Para ajustar, gere o YAML com <code>--dry-run=client -o yaml</code>.</p>',
        docs: [DOCS.kubectl],
        dicas: ['Um comando do kubectl cria um Deployment direto, com imagem e réplicas.', '<code>kubectl create deployment</code> tem <code>--image</code> e <code>--replicas</code>.', '<code>kubectl create deployment web --image=nginx --replicas=3</code> e <code>kubectl get pods -o wide</code>.'],
        criterios: { pronto: 'Deployment web com 3 réplicas prontas' },
        verificar: (lab) => {
          const d = lab.apiNoAr() && lab.cluster.obter('Deployment', 'default', 'web');
          return [{ c: 'pronto', ok: !!d && d.spec.replicas === 3 && d.status?.readyReplicas === 3 && /nginx/.test(d.spec.template.spec.containers[0].image) }];
        },
      },
      {
        id: 'hl-nodeport',
        titulo: 'Acesse o web do seu notebook',
        objetivo: '<p>Exponha o <code>web</code> com um Service do tipo <code>NodePort</code> e acesse a página do nginx <b>a partir do notebook</b>, pelo IP de um node.</p>',
        porque: '<p>O NodePort abre a mesma porta (30000-32767) em <b>todos</b> os nodes; o kube-proxy encaminha para os pods, estejam onde estiverem. É o jeito mais simples de alcançar o cluster de fora sem um load balancer.</p>',
        cka: '<p><code>kubectl expose</code> é o caminho rápido. Confira sempre os Endpoints do Service: sem eles, o seletor não pegou os pods.</p>',
        docs: [DOCS.servico],
        dicas: ['Um comando do kubectl cria o Service a partir do Deployment.', '<code>kubectl expose</code> com <code>--type</code> e <code>--port</code>; a porta sorteada aparece no <code>kubectl get svc</code>.', '<code>kubectl expose deployment web --type=NodePort --port=80</code>, <code>kubectl get svc web</code>, e no notebook <code>curl http://172.18.0.3:&lt;nodePort&gt;</code>.'],
        criterios: { servico: 'Service NodePort apontando para o web', acesso: 'A página respondeu no notebook' },
        verificar: (lab) => {
          const s = lab.apiNoAr() && lab.cluster.listar('Service', 'default').find((x) => x.spec.type === 'NodePort' && x.spec.selector?.app === 'web');
          return [{ c: 'servico', ok: !!s }, { c: 'acesso', ok: lab.fatos.has('curl:notebook') }];
        },
      },
      {
        id: 'hl-onde',
        titulo: 'Onde os pods caíram?',
        objetivo: '<p>Veja em que nodes estão os pods do <code>web</code> e responda.</p>',
        porque: '<p>O scheduler respeita os taints dos nodes. Entender por que um pod <b>não</b> vai para um node é metade do troubleshooting de Pending.</p>',
        cka: '<p>Para pôr um pod no control plane, ele precisa de uma toleration para <code>node-role.kubernetes.io/control-plane:NoSchedule</code>.</p>',
        docs: [DOCS.kubectl],
        dicas: ['Uma opção do get mostra a coluna NODE.', 'Compare os taints dos nodes no describe.', '<code>kubectl get pods -o wide</code> e <code>kubectl describe node cp1 | grep -i taint</code>.'],
        pergunta: {
          enunciado: 'Por que nenhum pod do web foi para a cp1?',
          opcoes: [
            ['A cp1 tem o taint node-role.kubernetes.io/control-plane:NoSchedule e o web não tem toleration para ele', 'Isso: o kubeadm protege o control plane das cargas comuns.'],
            ['A cp1 não tem rede', 'Ela tem: está Ready e roda o CoreDNS.'],
            ['O scheduler sorteou e deu azar', 'Com três réplicas e espalhamento, a cp1 receberia alguma se pudesse.'],
          ],
        },
      },
    ],
    fixacao: [
      { pergunta: 'O Service existe, mas o curl não responde. Qual é a primeira coisa a conferir?', opcoes: [['Os Endpoints do Service (o seletor pegou os pods prontos?)', 'Isso: kubectl get endpoints web (ou endpointslices). Vazio = seletor errado ou pods não prontos.'], ['Reiniciar o kube-proxy', 'Antes de mexer no kube-proxy, confira se há para onde encaminhar.'], ['Apagar o Service', 'Recriar igual dá o mesmo resultado.']] },
      { pergunta: 'Qual comando gera o YAML de um Deployment sem criar nada?', opcoes: [['kubectl create deployment web --image=nginx --dry-run=client -o yaml', 'Isso: o atalho mais usado na prova para começar um manifesto.'], ['kubectl get deployment web -o yaml', 'Esse lê um que já existe.'], ['kubectl explain deployment', 'O explain mostra a documentação dos campos.']] },
    ],
  },
  {
    id: 'hl-m8',
    titulo: 'Backup e restore do etcd',
    resumo: 'Todo o estado do cluster mora no etcd. Backup é seguro de vida; restore é questão certa na CKA.',
    passos: [
      {
        id: 'hl-backup',
        titulo: 'Tire um snapshot do etcd',
        objetivo: '<p>Com o <code>web</code> rodando, salve um snapshot do etcd em <code>/opt/etcd-backup.db</code> na <code>cp1</code>.</p>',
        porque: '<p>O etcd guarda todos os objetos do cluster. Perder o etcd é perder o cluster inteiro (as máquinas sobrevivem, o cluster não). O etcd só aceita cliente com certificado: você precisa apontar a CA, o certificado e a chave certos.</p>',
        cka: '<p>Os caminhos dos certificados estão no manifesto do etcd (<code>/etc/kubernetes/manifests/etcd.yaml</code>): <code>--trusted-ca-file</code>, <code>--cert-file</code>, <code>--key-file</code>. Copie de lá em vez de decorar.</p>',
        docs: [DOCS.etcd],
        dicas: [
          'O cliente do etcd é o <code>etcdctl</code> (pacote <code>etcd-client</code>). Ele fala com o etcd em https://127.0.0.1:2379 e precisa de três arquivos de certificado.',
          'O subcomando é <code>snapshot save</code>; as opções são <code>--endpoints</code>, <code>--cacert</code>, <code>--cert</code> e <code>--key</code>. Os caminhos estão no etcd.yaml. Precisa de root para ler a chave.',
          '<code>sudo ETCDCTL_API=3 etcdctl snapshot save /opt/etcd-backup.db --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key</code>',
        ],
        criterios: { arquivo: 'Snapshot válido em /opt/etcd-backup.db', comWeb: 'O snapshot foi tirado com o web no cluster' },
        verificar: (lab) => [
          { c: 'arquivo', ok: !!lab.maquinas.cp1.arquivos.get('/opt/etcd-backup.db')?.texto.startsWith('etcd-snapshot:') },
          { c: 'comWeb', ok: lab.fatos.has('backup-com-web') },
        ],
      },
      {
        id: 'hl-restore',
        titulo: 'Desastre: o web sumiu',
        falha: 'apagar-web',
        objetivo: '<p>Alguém apagou o Deployment <code>web</code>. Restaure o etcd a partir do <code>/opt/etcd-backup.db</code> numa pasta nova e faça o etcd da <code>cp1</code> usar essa pasta. O <code>web</code> tem de voltar.</p>',
        porque: '<p>O restore não mexe no etcd que está rodando: ele cria uma pasta de dados nova a partir do snapshot. Depois você aponta o pod estático do etcd para ela, e o kubelet recria o etcd com os dados antigos. Tudo que mudou depois do backup se perde: por isso backup é rotina, não evento.</p>',
        cka: '<p>Na prova: <code>etcdutl snapshot restore</code> com <code>--data-dir</code> e depois o <code>hostPath</code> do volume <code>etcd-data</code> no etcd.yaml. Espere a API voltar (pode levar um minuto).</p>',
        docs: [DOCS.etcd],
        dicas: [
          'São dois passos: restaurar o arquivo para uma pasta de dados nova, e trocar a pasta que o etcd monta.',
          'O restore é <code>etcdutl snapshot restore</code> com <code>--data-dir</code> (uma pasta que ainda não existe). A pasta montada é o <code>hostPath.path</code> do volume <code>etcd-data</code> no <code>/etc/kubernetes/manifests/etcd.yaml</code>.',
          '<code>sudo etcdutl snapshot restore /opt/etcd-backup.db --data-dir /var/lib/etcd-from-backup</code> e <code>sudo sed -i \'s#path: /var/lib/etcd$#path: /var/lib/etcd-from-backup#\' /etc/kubernetes/manifests/etcd.yaml</code> (ou edite com vim).',
        ],
        criterios: { pasta: 'O etcd usa a pasta restaurada', web: 'O web voltou' },
        verificar: (lab) => [
          { c: 'pasta', ok: !!lab.cluster && lab.etcdDir !== '/var/lib/etcd' },
          { c: 'web', ok: lab.apiNoAr() && !!lab.cluster.obter('Deployment', 'default', 'web') },
        ],
      },
    ],
    fixacao: [
      { pergunta: 'O etcdctl snapshot save travou e deu "context deadline exceeded". O que conferir primeiro?', opcoes: [['Os certificados e o endpoint https (--cacert, --cert, --key, --endpoints)', 'Isso: sem eles o handshake TLS falha e o etcdctl fica tentando até o prazo.'], ['O espaço em disco', 'Disco cheio daria erro de escrita, não de prazo na conexão.'], ['A versão do kubectl', 'O kubectl não participa do backup.']] },
      { pergunta: 'Depois do snapshot restore, o que faz o cluster passar a usar os dados restaurados?', opcoes: [['Apontar o hostPath do volume etcd-data no manifesto estático do etcd para a pasta nova', 'Isso: o kubelet vê o manifesto mudar e recria o etcd montando a pasta nova.'], ['kubectl apply -f /opt/etcd-backup.db', 'O snapshot não é um manifesto.'], ['Reiniciar o containerd', 'O manifesto continua apontando para a pasta antiga.']] },
    ],
  },
  {
    id: 'hl-m9',
    titulo: 'Upgrade do cluster',
    resumo: 'Da v1.36 para a v1.37: control plane primeiro, um node de cada vez, sem derrubar o web.',
    passos: [
      {
        id: 'hl-upgrade-cp',
        titulo: 'Atualize o control plane',
        objetivo: '<p>Atualize a <code>cp1</code> para a <b>v1.37.1</b>: o kubeadm, o control plane e, depois, o kubelet e o kubectl. No fim, a cp1 tem de estar Ready na v1.37.1, aceitando pods de novo, e os pacotes travados.</p>',
        porque: '<p>A ordem existe porque o apiserver tem de ser a versão mais nova do cluster: kubelets podem ficar para trás, nunca à frente. O <code>kubeadm upgrade apply</code> troca os manifestos dos pods estáticos; o kubelet é atualizado à parte, com o node esvaziado (drain).</p>',
        cka: '<p>É uma das questões mais longas da prova. Sequência: repositório novo → destravar e instalar o kubeadm → <code>upgrade plan</code> → <code>upgrade apply</code> → drain → kubelet e kubectl → <code>daemon-reload</code> e restart → uncordon → travar.</p>',
        docs: [DOCS.upgrade],
        dicas: [
          'Primeiro o apt precisa enxergar a v1.37 (outro repositório). Depois o kubeadm novo atualiza o control plane, e só então o kubelet.',
          'Troque v1.36 por v1.37 no <code>/etc/apt/sources.list.d/kubernetes.list</code> e rode <code>apt-get update</code>. Destrave com <code>apt-mark unhold</code>, instale <code>kubeadm=1.37.1-1.1</code>, rode <code>kubeadm upgrade apply v1.37.1</code>, depois <code>kubectl drain cp1 --ignore-daemonsets</code>, o kubelet e o kubectl da mesma versão, <code>systemctl daemon-reload && systemctl restart kubelet</code> e <code>kubectl uncordon cp1</code>.',
          '<code>sudo sed -i \'s/v1.36/v1.37/\' /etc/apt/sources.list.d/kubernetes.list && sudo apt-get update</code>; <code>sudo apt-mark unhold kubeadm kubelet kubectl</code>; <code>sudo apt-get install -y kubeadm=1.37.1-1.1</code>; <code>sudo kubeadm upgrade apply v1.37.1</code>; <code>kubectl drain cp1 --ignore-daemonsets</code>; <code>sudo apt-get install -y kubelet=1.37.1-1.1 kubectl=1.37.1-1.1</code>; <code>sudo systemctl daemon-reload && sudo systemctl restart kubelet</code>; <code>kubectl uncordon cp1</code>; <code>sudo apt-mark hold kubeadm kubelet kubectl</code>.',
        ],
        criterios: { cp: 'Control plane na v1.37.1', kubelet: 'Kubelet da cp1 na v1.37.1', uncordon: 'A cp1 aceita pods de novo (uncordon)', hold: 'Pacotes da cp1 travados de novo' },
        verificar: (lab) => {
          const n = node(lab, 'cp1');
          return [
            { c: 'cp', ok: lab.cluster?.versao === 'v1.37.1' },
            { c: 'kubelet', ok: n?.status.nodeInfo.kubeletVersion === 'v1.37.1' && pronto(lab, 'cp1') },
            { c: 'uncordon', ok: !!n && !n.spec.unschedulable && lab.cluster?.versao === 'v1.37.1' },
            { c: 'hold', ok: ['kubeadm', 'kubelet', 'kubectl'].every((p) => lab.maquinas.cp1.hold.has(p) && lab.maquinas.cp1.pacotes.get(p)?.startsWith('1.37')) },
          ];
        },
      },
      {
        id: 'hl-upgrade-workers',
        titulo: 'Atualize os workers, um de cada vez',
        objetivo: '<p>Leve <code>worker1</code> e <code>worker2</code> para a v1.37.1, <b>um de cada vez</b>, com o node esvaziado durante a troca. No fim, os três nodes Ready na v1.37.1 e aceitando pods.</p>',
        porque: '<p>Esvaziar (drain) um node por vez mantém o <code>web</code> no ar: os pods vão para os outros nodes enquanto este é atualizado. Nos workers não há control plane: o <code>kubeadm upgrade node</code> só atualiza a configuração do kubelet.</p>',
        cka: '<p>Lembre: o <code>drain</code> e o <code>uncordon</code> rodam onde há kubeconfig (na cp1), e a atualização dos pacotes roda no próprio worker.</p>',
        docs: [DOCS.upgrade],
        dicas: [
          'Mesma receita da cp1, mas no worker o kubeadm faz <code>upgrade node</code> (não <code>apply</code>). O drain e o uncordon são na cp1.',
          'Por worker: na cp1 <code>kubectl drain &lt;worker&gt; --ignore-daemonsets</code>; no worker repositório v1.37, unhold, kubeadm novo, <code>kubeadm upgrade node</code>, kubelet novo, restart; na cp1 <code>kubectl uncordon</code>.',
          'Na worker1: <code>sudo sed -i \'s/v1.36/v1.37/\' /etc/apt/sources.list.d/kubernetes.list && sudo apt-get update && sudo apt-mark unhold kubeadm kubelet kubectl && sudo apt-get install -y kubeadm=1.37.1-1.1 && sudo kubeadm upgrade node && sudo apt-get install -y kubelet=1.37.1-1.1 kubectl=1.37.1-1.1 && sudo systemctl daemon-reload && sudo systemctl restart kubelet && sudo apt-mark hold kubeadm kubelet kubectl</code> (com o drain e o uncordon na cp1, antes e depois).',
        ],
        criterios: { versao: 'Kubelet da {m} na v1.37.1', drenou: 'A {m} foi esvaziada durante a troca e voltou (uncordon)' },
        verificar: (lab) => WORKERS.flatMap((m) => {
          const n = node(lab, m);
          return [
            { c: 'versao', m, ok: n?.status.nodeInfo.kubeletVersion === 'v1.37.1' && pronto(lab, m) },
            { c: 'drenou', m, ok: !!n && !n.spec.unschedulable && lab.maquinas[m].kube.upgradeNode === 'v1.37.1' && n.status.nodeInfo.kubeletVersion === 'v1.37.1' },
          ];
        }),
      },
    ],
    fixacao: [
      { pergunta: 'Em que ordem se atualiza um cluster kubeadm?', opcoes: [['Control plane primeiro (kubeadm, upgrade apply, kubelet), depois os workers um a um', 'Isso: o apiserver nunca pode ficar mais velho que os kubelets.'], ['Workers primeiro, para testar', 'Kubelet mais novo que o apiserver não é suportado.'], ['Todos de uma vez', 'Derruba tudo ao mesmo tempo, sem para onde mover os pods.']] },
      { pergunta: 'Você instalou o kubelet novo, mas o node continua mostrando a versão antiga. O que faltou?', opcoes: [['systemctl daemon-reload e systemctl restart kubelet', 'Isso: o processo antigo continua rodando até ser reiniciado.'], ['kubeadm upgrade apply de novo', 'O apply é do control plane; o kubelet é um serviço local.'], ['kubectl uncordon', 'O uncordon libera o node para pods, não troca a versão.']] },
      { pergunta: 'Para que o --ignore-daemonsets no kubectl drain?', opcoes: [['Os pods de DaemonSet (kube-proxy, CNI) não saem do node: sem a opção o drain se recusa a continuar', 'Isso: eles são por node, recriá-los em outro lugar não faz sentido.'], ['Para apagar os DaemonSets', 'Nada é apagado: eles só são ignorados.'], ['Para o drain ser mais rápido', 'Sem a opção, o drain nem começa quando há DaemonSets.']] },
    ],
  },
  {
    id: 'hl-m10',
    titulo: 'Troubleshooting de node e de control plane',
    resumo: 'Dois defeitos plantados no seu cluster. Ache a causa antes de mexer.',
    passos: [
      {
        id: 'hl-ts-worker2',
        titulo: 'A worker2 não voltou',
        falha: 'swap-worker2',
        objetivo: '<p>A <code>worker2</code> reiniciou durante a madrugada e ficou <code>NotReady</code>. Descubra o motivo, conserte e garanta que não aconteça no próximo reboot.</p>',
        porque: '<p>Node NotReady quase sempre é o kubelet. O caminho é sempre o mesmo: <code>kubectl describe node</code> (o que a API sabe) e, no próprio node, <code>systemctl status kubelet</code> e <code>journalctl -u kubelet</code> (o que o kubelet diz).</p>',
        cka: '<p>Questão típica: "o node X está NotReady, conserte e torne a correção permanente". Os 25% de troubleshooting da prova são exatamente isso.</p>',
        docs: [DOCS.nodes],
        dicas: ['Comece pelo que o node diz de si mesmo: entre nele e olhe o kubelet.', 'O diário do kubelet diz a causa em uma linha. Lembre do módulo 1: o que volta no reboot?', 'A swap voltou: <code>sudo swapoff -a</code>, comente a linha da swap no <code>/etc/fstab</code> e <code>sudo systemctl restart kubelet</code>.'],
        criterios: { pronto: 'A worker2 está Ready', fstab: 'A swap não volta no próximo boot da worker2' },
        verificar: (lab) => [{ c: 'pronto', ok: pronto(lab, 'worker2') }, { c: 'fstab', ok: !swapNoFstab(lab.maquinas.worker2) }],
      },
      {
        id: 'hl-ts-scheduler',
        titulo: 'Os pods novos não saem de Pending',
        falha: 'scheduler-imagem',
        objetivo: '<p>Desde a última manutenção, todo pod novo fica <code>Pending</code> e nem aparece um node na coluna NODE. Crie um pod de teste para ver, ache a causa e conserte.</p>',
        porque: '<p>Pending sem node e sem evento de FailedScheduling quer dizer que ninguém está escolhendo node: o scheduler está fora. Ele é um pod estático, então o conserto é no manifesto dele.</p>',
        cka: '<p>Componente do control plane fora do ar: <code>kubectl get pods -n kube-system</code>, depois o manifesto em <code>/etc/kubernetes/manifests/</code>. Se a API também caiu, use <code>crictl ps -a</code> na control plane.</p>',
        docs: [DOCS.estaticos, DOCS.nodes],
        dicas: ['Quem decide o node de um pod? Veja se ele está rodando no kube-system.', 'O pod dele está com erro de imagem. O manifesto está na cp1, na pasta dos pods estáticos.', 'Na cp1: <code>sudo vim /etc/kubernetes/manifests/kube-scheduler.yaml</code> e corrija a tag da imagem para a versão do cluster (sem o <code>-rc.0</code>).'],
        criterios: { manifesto: 'O manifesto do kube-scheduler está certo', rodando: 'O kube-scheduler está rodando' },
        verificar: (lab) => {
          const m = lerManifesto(lab.maquinas.cp1.arquivos.get('/etc/kubernetes/manifests/kube-scheduler.yaml')?.texto);
          const pod = lab.apiNoAr() && lab.cluster.obter('Pod', 'kube-system', 'kube-scheduler-cp1');
          return [{ c: 'manifesto', ok: m.ok }, { c: 'rodando', ok: !!pod && pod.status?.phase === 'Running' && m.ok }];
        },
      },
    ],
    fixacao: [
      { pergunta: 'Um node está NotReady. Qual é a sequência que você segue?', opcoes: [['kubectl describe node; no node, systemctl status kubelet e journalctl -u kubelet', 'Isso: primeiro o que a API sabe, depois o que o kubelet diz.'], ['Apagar o node e fazer join de novo', 'Isso esconde a causa e ela volta.'], ['Reiniciar a cp1', 'O problema está no node que não responde.']] },
      { pergunta: 'Pods ficam Pending sem nenhum evento de FailedScheduling. O que isso sugere?', opcoes: [['O kube-scheduler não está rodando', 'Isso: se ele rodasse e não achasse node, deixaria um evento dizendo por quê.'], ['Falta CPU nos nodes', 'Aí haveria um FailedScheduling com "Insufficient cpu".'], ['A imagem do pod não existe', 'Erro de imagem só aparece depois do pod ir para um node.']] },
    ],
  },
];

/** O simulado: um lab novo, sem dicas, contra o relógio. O ponto de chegada é um cluster de verdade, com uma aplicação. */
export const SIMULADO = {
  id: 'hl-simulado',
  titulo: 'Simulado: do zero ao cluster, sem dicas',
  objetivo: '<p>Três VMs vazias de novo. Sem dicas e contra o relógio, monte o cluster v1.36 (cp1 + dois workers, todos Ready, com Flannel) e deixe o Deployment <code>web</code> com 2 réplicas prontas. A documentação oficial pode (como na prova).</p>',
  criterios: { nodes: 'A {m} está Ready', web: 'Deployment web com 2 réplicas prontas' },
  verificar: (lab) => [
    ...VMS.map((m) => ({ c: 'nodes', m, ok: pronto(lab, m) })),
    { c: 'web', ok: lab.apiNoAr() && lab.cluster.obter('Deployment', 'default', 'web')?.status?.readyReplicas === 2 },
  ],
};

export const PASSOS_HOMELAB = MODULOS_HOMELAB.flatMap((m) => m.passos.map((p) => ({ ...p, modulo: m.id })));
export { estadoKubelet, dirDoEtcd };
