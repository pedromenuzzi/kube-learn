// Cartões por ID do glossário. A primeira opção é a certa; as demais têm uma explicação própria.
export default {
  "imagem": {
    pergunta: "Você vai iniciar o mesmo servidor em três máquinas. O que leva o programa e suas dependências empacotados?",
    opcoes: [
      ["A imagem do contêiner", "A imagem reúne os arquivos para iniciar uma cópia em cada máquina. Cada cópia em execução vira um contêiner."],
      ["Um contêiner em execução", "O contêiner é uma instância do programa que já está rodando. O pacote reutilizável é a imagem."],
      ["A tag da imagem", "A tag aponta para uma imagem. Os arquivos do programa ficam na imagem."],
    ],
  },
  "conteiner": {
    pergunta: "Três cópias do nginx foram iniciadas a partir de nginx:1.27. O que está rodando?",
    opcoes: [
      ["Três contêineres", "Cada execução é um contêiner. Os três podem começar a partir da mesma imagem e ter ciclos de vida separados."],
      ["Três imagens diferentes", "A mesma imagem pode dar origem a várias execuções. Cada cópia que roda é um contêiner."],
      ["Uma tag para cada execução", "A tag aponta para a imagem usada pelas três cópias. Ela pode ser a mesma para todas."],
    ],
  },
  "registry": {
    pergunta: "Um node ainda não tem a imagem ghcr.io/equipe/api:2. O que o endereço ghcr.io identifica?",
    opcoes: [
      ["O registry de onde a imagem pode ser baixada", "O registry armazena e distribui as imagens publicadas. Aqui, ghcr.io indica onde procurar equipe/api:2."],
      ["A ferramenta que construiu a imagem", "A ferramenta de build cria a imagem. O endereço informa onde ela foi publicada."],
      ["O contêiner que vai rodar", "O contêiner será iniciado depois. O endereço identifica a imagem que deve ser baixada."],
    ],
  },
  "tag": {
    pergunta: "Uma equipe aponta nginx:teste para uma nova imagem. O que muda para quem baixar nginx:teste depois?",
    opcoes: [
      ["A imagem que o rótulo teste identifica", "A tag é uma referência. Ao apontá-la para outra imagem, novos downloads podem trazer a nova versão."],
      ["O conteúdo da imagem que já tinha sido baixada", "Mover a tag muda a referência no registry. Os arquivos da imagem que já existia continuam os mesmos."],
      ["O nome do registry", "A tag é a parte depois dos dois pontos. O registry fica no início do endereço."],
    ],
  },
  "cluster": {
    pergunta: "Um ambiente tem um control plane e três nodes onde a aplicação roda. Como se chama o conjunto inteiro?",
    opcoes: [
      ["Cluster", "O cluster reúne o control plane e os nodes que ele gerencia. Juntos, eles executam as aplicações e mantêm o estado solicitado."],
      ["Pod", "O Pod roda em um único node e reúne contêineres. Ele faz parte de um cluster."],
      ["Control plane", "O control plane coordena o ambiente. A palavra cluster inclui também os nodes que executam os Pods."],
    ],
  },
  "control-plane": {
    pergunta: "Que parte do cluster oferece a API, guarda o estado e decide onde os Pods devem rodar?",
    opcoes: [
      ["Control plane", "API Server, etcd e scheduler trabalham no control plane. Cada componente assume uma parte da coordenação do cluster."],
      ["Os contêineres da aplicação", "Os contêineres executam a aplicação. A coordenação do cluster é responsabilidade do control plane."],
      ["O kubelet de cada node", "O kubelet cuida dos Pods já atribuídos ao seu node. A API e o agendamento são funções do control plane."],
    ],
  },
  "api-server": {
    pergunta: "Você executa kubectl get pods. Qual componente recebe e verifica a requisição?",
    opcoes: [
      ["API Server", "O kubectl usa a API do Kubernetes. O API Server verifica a permissão e devolve os dados solicitados."],
      ["etcd", "O etcd armazena os dados do cluster. O kubectl faz a consulta pelo API Server."],
      ["Scheduler", "O scheduler atribui Pods a nodes. Uma consulta do kubectl passa pelo API Server."],
    ],
  },
  "etcd": {
    pergunta: "O API Server aceitou um novo objeto. Qual componente guarda o registro persistente desse objeto?",
    opcoes: [
      ["etcd", "O etcd é o banco de dados que o API Server usa para guardar objetos e configurações do cluster."],
      ["kubectl", "O kubectl envia solicitações e mostra respostas. Quem guarda o estado do cluster é o etcd."],
      ["Scheduler", "O scheduler escolhe nodes para Pods. O registro persistente dos objetos fica no etcd."],
    ],
  },
  "scheduler": {
    pergunta: "Um Pod novo ainda está sem node. Qual componente verifica onde há CPU e memória disponíveis para ele?",
    opcoes: [
      ["Scheduler", "O scheduler filtra os nodes que atendem aos requisitos do Pod e escolhe um deles. Depois da escolha, o kubelet daquele node inicia os contêineres."],
      ["kubelet", "O kubelet trabalha no node que já foi escolhido. Ele inicia e monitora contêineres de Pods atribuídos a esse node."],
      ["etcd", "O etcd guarda o estado do cluster, inclusive o node atribuído. A decisão de onde o novo Pod cabe é do scheduler."],
    ],
  },
  "controller": {
    pergunta: "Um Deployment precisa de três Pods, mas só existem dois. Quem pede à API a criação do Pod que falta?",
    opcoes: [
      ["O controlador do ReplicaSet", "O controlador compara a quantidade de Pods existentes com a desejada e pede outro à API. O scheduler escolhe o node depois que o Pod existe."],
      ["O scheduler", "O scheduler atribui um node a um Pod que já existe. A reposição da réplica começa no controlador do ReplicaSet."],
      ["O etcd", "O etcd guarda os objetos. O controlador do ReplicaSet observa esses objetos pela API e toma a decisão."],
    ],
  },
  "kubelet": {
    pergunta: "O scheduler já atribuiu o Pod ao node-2. Quem pede ao runtime desse node para iniciar seus contêineres?",
    opcoes: [
      ["kubelet", "O kubelet do node-2 acompanha os Pods atribuídos a ele e usa o runtime para manter seus contêineres rodando."],
      ["Scheduler", "O scheduler termina sua parte ao escolher o node. O kubelet trabalha a partir dessa atribuição."],
      ["API Server", "O API Server recebe e registra alterações. O kubelet é o agente que aciona o runtime no node."],
    ],
  },
  "node": {
    pergunta: "O kubectl get pods -o wide mostra node-2 na coluna NODE. O que é node-2?",
    opcoes: [
      ["Uma máquina do cluster", "Um node é a máquina física ou virtual onde o Pod roda. A coluna NODE mostra onde ele foi colocado."],
      ["O namespace do Pod", "O namespace agrupa objetos e organiza seus nomes. A coluna NODE indica a máquina em que o Pod está."],
      ["Um contêiner dentro do Pod", "O contêiner é um processo empacotado dentro do Pod. node-2 é a máquina que executa esse Pod."],
    ],
  },
  "pod": {
    pergunta: "Um aplicativo e um auxiliar precisam se comunicar via localhost e rodar no mesmo node. Como o Kubernetes pode agrupá-los?",
    opcoes: [
      ["Em um mesmo Pod", "Os contêineres de um Pod compartilham a rede, incluindo localhost, e são colocados juntos no mesmo node."],
      ["No mesmo namespace, em Pods separados", "O namespace organiza objetos. Cada Pod tem sua própria rede e um localhost separado."],
      ["Com a mesma label, em Pods separados", "A label permite achar os dois Pods, mas eles continuam com redes separadas. Para compartilhar localhost, use o mesmo Pod."],
    ],
  },
  "kubectl": {
    pergunta: "Você quer listar os Pods de um namespace pelo terminal. Qual ferramenta envia a consulta para a API do cluster?",
    opcoes: [
      ["kubectl", "kubectl é o cliente de linha de comando. Com kubectl get pods -n vendas, ele consulta a API no namespace vendas."],
      ["kubelet", "O kubelet gerencia os contêineres de um node. Para consultar os objetos pelo terminal, você usa kubectl."],
      ["etcd", "O etcd é o banco do cluster. A consulta do aluno deve passar pela API por meio do kubectl."],
    ],
  },
  "manifesto": {
    pergunta: "Você quer guardar em um arquivo o nome e a imagem de um Pod e aplicá-lo depois. Como se chama esse arquivo?",
    opcoes: [
      ["Manifesto YAML", "O manifesto descreve o objeto. Kubernetes usa campos como apiVersion, kind, metadata e spec para saber o que criar ou atualizar."],
      ["Imagem de contêiner", "A imagem empacota o programa. O manifesto descreve o Pod e aponta para a imagem a executar."],
      ["Log do contêiner", "O log é a saída do programa durante a execução. O manifesto contém a configuração que você deseja aplicar."],
    ],
  },
  "declarativo": {
    pergunta: "Você salva replicas: 3 no YAML e aplica o arquivo. O que torna essa abordagem declarativa?",
    opcoes: [
      ["O arquivo descreve o estado final desejado", "Ao ler três réplicas como objetivo, os controladores decidem o que criar ou remover para atingir esse número."],
      ["O arquivo manda criar uma réplica por vez", "O manifesto guarda a quantidade final, não uma sequência de ações. Os controladores cuidam dos passos."],
      ["O arquivo faz as mudanças só no seu computador", "kubectl apply envia o estado desejado à API. O componente local lê o arquivo, mas o cluster faz a reconciliação."],
    ],
  },
  "namespace": {
    pergunta: "Duas equipes querem ter um Service chamado api no mesmo cluster. Como elas podem usar o mesmo nome?",
    opcoes: [
      ["Criando os Services em namespaces diferentes", "Os nomes de Services são únicos dentro de cada namespace. vendas/api e estoque/api podem coexistir."],
      ["Colocando os Services em nodes diferentes", "O nome de um Service é verificado no namespace. A máquina escolhida para os Pods não muda essa regra."],
      ["Dando labels diferentes aos Services", "Labels ajudam a filtrar recursos, mas dois Services com o mesmo nome ainda entram em conflito dentro de um namespace."],
    ],
  },
  "label": {
    pergunta: "Você roda kubectl get pods -l app=nginx. O que esse comando retorna?",
    opcoes: [
      ["Pods com a label app=nginx no namespace consultado", "O seletor lê a etiqueta do próprio Pod. Ele inclui qualquer Pod desse namespace com a chave app e o valor nginx."],
      ["Pods cujo nome contém nginx", "O comando usa uma etiqueta, não uma parte do nome. Um Pod chamado web pode aparecer se tiver a label pedida."],
      ["Pods criados por Deployments que têm a label app=nginx", "A label do Deployment pertence ao Deployment. Para aparecer nessa consulta, o próprio Pod precisa receber a etiqueta."],
    ],
  },
  "replicaset": {
    pergunta: "Você apagou um dos três Pods de um ReplicaSet. Quem pede um Pod para repor o que foi apagado?",
    opcoes: [
      ["O controlador do ReplicaSet", "Ele verifica quantos Pods do conjunto existem e cria o que falta. O novo Pod tem identidade própria."],
      ["O kubelet do node anterior", "O kubelet pode reiniciar um contêiner de um Pod que ainda existe. A reposição de um Pod apagado cabe ao ReplicaSet."],
      ["O Service", "O Service direciona conexões aos Pods disponíveis. Ele não ajusta o número de réplicas."],
    ],
  },
  "reconciliacao": {
    pergunta: "Um controlador observa duas réplicas quando o manifesto pede três e cria mais uma. Como se chama esse ciclo?",
    opcoes: [
      ["Reconciliação", "O controlador observa, compara com o estado desejado e age. Ele volta a verificar se a mudança resolveu a diferença."],
      ["Agendamento", "O agendamento escolhe o node de um Pod. Aqui o controlador está ajustando quantos Pods existem."],
      ["Rollback", "Rollback restaura uma versão anterior do template. Neste caso, o controlador está seguindo a configuração atual."],
    ],
  },
  "deployment": {
    pergunta: "Você muda a imagem da aplicação e quer substituir os Pods aos poucos. Qual recurso gerencia essa troca?",
    opcoes: [
      ["Deployment", "O Deployment cria um ReplicaSet para a versão nova e ajusta as réplicas dos dois conjuntos ao longo da atualização."],
      ["Service", "O Service mantém o ponto de acesso aos Pods. Ele não cria a nova versão nem controla quantas cópias sobem a cada etapa."],
      ["Um Pod avulso", "Um Pod avulso é uma única unidade. Ele não coordena a troca gradual de um conjunto de réplicas."],
    ],
  },
  "rolling-update": {
    pergunta: "Em um Deployment de quatro réplicas, você quer permitir um Pod a mais e manter as quatro disponíveis durante a troca. Quais valores usar?",
    opcoes: [
      ["maxSurge: 1 e maxUnavailable: 0", "maxSurge permite abrir espaço para uma réplica nova, e maxUnavailable: 0 impede que a troca planejada reduza o número desejado de disponíveis."],
      ["maxSurge: 0 e maxUnavailable: 1", "Isso permite perder uma réplica disponível antes de criar outra. A regra do enunciado pede quatro disponíveis durante a troca."],
      ["maxSurge: 0 e maxUnavailable: 0", "Essa combinação é inválida porque o rollout ficaria sem margem para criar uma cópia a mais ou retirar uma antiga."],
    ],
  },
  "recreate": {
    pergunta: "Duas versões da aplicação não podem rodar ao mesmo tempo. Qual estratégia para todas as cópias antigas antes de iniciar as novas?",
    opcoes: [
      ["Recreate", "O Deployment com Recreate remove os Pods antigos antes de subir os novos. Durante a troca, pode haver interrupção no atendimento."],
      ["RollingUpdate", "RollingUpdate mantém a versão antiga enquanto a nova começa a subir. Por isso pode haver sobreposição."],
      ["Rollback", "Rollback escolhe a versão anterior como destino. Ele não define a ordem de substituição dos Pods."],
    ],
  },
  "rollback": {
    pergunta: "A imagem nova falhou em produção. O que kubectl rollout undo deployment/web restaura?",
    opcoes: [
      ["O template de Pods de uma revisão anterior", "O Deployment retoma a configuração anterior do template, como imagem e variáveis. Os controladores ajustam os Pods conforme esse template."],
      ["Os dados já alterados no banco", "O rollback do Deployment troca a configuração dos Pods. Os dados do banco precisam de recuperação própria."],
      ["O número de réplicas anterior como única mudança", "O rollback atua sobre o template versionado. Escalar réplicas é uma operação separada."],
    ],
  },
  "service": {
    pergunta: "Os Pods da API mudam de IP a cada atualização. O que dá aos clientes um nome estável para alcançar o grupo?",
    opcoes: [
      ["Service", "O Service reúne os Pods selecionados e oferece um endereço estável. Os clientes continuam usando o mesmo nome quando os Pods mudam."],
      ["Deployment", "O Deployment troca os Pods e controla as réplicas. O ponto de acesso para os clientes é o Service."],
      ["Namespace", "O namespace ajuda a organizar nomes. Ele não cria um endereço para um grupo de Pods."],
    ],
  },
  "endpoints": {
    pergunta: "Um Service existe, mas você quer saber para quais IPs e portas o tráfego dele pode ir agora. O que consultar?",
    opcoes: [
      ["Os endpoints do Service", "Eles mostram os destinos do Service. Em clusters atuais, os EndpointSlices registram os endereços e o estado de prontidão."],
      ["O ClusterIP do Service", "O ClusterIP é o endereço estável de entrada. Ele não mostra a lista de destinos atuais."],
      ["As réplicas do Deployment", "A contagem de réplicas mostra quantidade. Ela não lista os endereços que o Service usa."],
    ],
  },
  "kube-proxy": {
    pergunta: "Em um cluster que usa kube-proxy, quem configura os encaminhamentos do IP de um Service nos nodes?",
    opcoes: [
      ["kube-proxy", "O kube-proxy acompanha Services e seus destinos e atualiza as regras locais que encaminham as conexões."],
      ["CoreDNS", "O CoreDNS resolve nomes. A conexão ao IP retornado depende das regras de rede, que aqui são configuradas pelo kube-proxy."],
      ["kubelet", "O kubelet gerencia contêineres no node. Neste cluster, o kube-proxy configura as regras dos Services."],
    ],
  },
  "nodeport": {
    pergunta: "Você precisa acessar um Service de fora por IP_DE_UM_NODE:30080. Qual tipo de Service fornece esse ponto de acesso?",
    opcoes: [
      ["NodePort", "O NodePort reserva a porta 30080 nos nodes para encaminhar ao Service. A rede externa precisa conseguir chegar ao node."],
      ["ClusterIP", "O ClusterIP é destinado a acesso interno. Ele, sozinho, não abre a porta 30080 nos nodes."],
      ["Service headless", "Um Service headless publica os destinos no DNS. Isso não cria uma porta externa no node."],
    ],
  },
  "loadbalancer": {
    pergunta: "Seu cluster na nuvem suporta balanceadores gerenciados. Qual tipo de Service pede um endereço externo ao provedor?",
    opcoes: [
      ["LoadBalancer", "O Service LoadBalancer solicita a integração de balanceamento da nuvem. O endereço aparece quando o provedor termina o provisionamento."],
      ["NodePort", "O NodePort expõe uma porta nos nodes. Criá-lo sozinho não pede um balanceador gerenciado."],
      ["ClusterIP", "O ClusterIP cria um endereço interno. Para solicitar um balanceador externo, use LoadBalancer."],
    ],
  },
  "port-forward": {
    pergunta: "Você quer abrir a aplicação apenas no localhost do seu computador durante um teste. Qual opção encaixa melhor?",
    opcoes: [
      ["kubectl port-forward", "O comando mantém um túnel temporário de uma porta local até um Pod. Ao encerrar o comando, o túnel fecha."],
      ["Criar um Service LoadBalancer", "O LoadBalancer expõe um endereço para outros clientes. Para um teste local e temporário, basta o port-forward."],
      ["Alterar o DNS do cluster", "Mudar o DNS cria ou altera nomes. Isso não conecta uma porta do seu computador até a aplicação."],
    ],
  },
  "headless": {
    pergunta: "Um cliente precisa receber os IPs dos Pods prontos via DNS, sem um IP virtual do Service. O que configurar?",
    opcoes: [
      ["Um Service com clusterIP: None", "O DNS do Service headless pode devolver os IPs dos Pods. É útil quando o cliente precisa descobrir instâncias individuais."],
      ["Um Service com ClusterIP comum", "O nome normalmente resolve para o IP virtual do Service. O cliente fica atrás desse ponto de entrada."],
      ["Um NodePort", "O NodePort abre uma porta no node. Ele não elimina o IP virtual para que o DNS liste os Pods."],
    ],
  },
  "dns": {
    pergunta: "Um Pod em outro namespace precisa encontrar o Service api de vendas pelo nome curto qualificado. Qual nome usar?",
    opcoes: [
      ["api.vendas", "Os dois primeiros trechos identificam o Service e seu namespace. O DNS do cluster completa o sufixo interno."],
      ["vendas.api", "No nome de Service, a ordem é primeiro o nome do Service, depois o namespace."],
      ["api sozinho", "Um nome isolado é procurado primeiro no namespace do Pod. Incluir vendas evita buscar o Service no namespace errado."],
    ],
  },
  "coredns": {
    pergunta: "Um Pod tenta resolver api.vendas.svc.cluster.local. Qual componente costuma responder a essa consulta de DNS?",
    opcoes: [
      ["CoreDNS", "O CoreDNS fornece resolução de nomes no cluster. Para um Service comum, a consulta devolve o ClusterIP associado ao nome."],
      ["kube-proxy", "O kube-proxy configura encaminhamento de conexões. A conversão do nome em endereço é trabalho do DNS."],
      ["Ingress", "O Ingress usa regras de host e caminho para HTTP. Ele não é o servidor DNS consultado por esse Pod."],
    ],
  },
  "ingress": {
    pergunta: "Você precisa encaminhar loja.exemplo/checkout a um Service e loja.exemplo/catalogo a outro. Qual recurso descreve essas regras HTTP?",
    opcoes: [
      ["Ingress, com um controlador de Ingress", "O Ingress associa hosts e caminhos a Services. O controlador implementa as regras e encaminha as requisições."],
      ["NodePort", "O NodePort recebe conexões em uma porta. Ele não decide o destino com base no caminho da URL."],
      ["Service headless", "Um Service headless ajuda o cliente a descobrir Pods por DNS. Ele não roteia caminhos HTTP."],
    ],
  },
  "gateway-api": {
    pergunta: "A equipe de plataforma configura a entrada HTTP e cada equipe de aplicação administra suas rotas. Quais recursos separam esses papéis?",
    opcoes: [
      ["Gateway e HTTPRoute", "O Gateway define os listeners da entrada. Uma HTTPRoute descreve como requisições que chegam ao Gateway vão para os Services."],
      ["Deployment e ReplicaSet", "Esses recursos mantêm cópias da aplicação rodando. Não dividem a configuração da entrada HTTP e das rotas."],
      ["Service e NodePort", "Um NodePort é um tipo de Service. Ele expõe uma porta, sem oferecer essa separação entre listener e regras HTTP."],
    ],
  },
  "configmap": {
    pergunta: "Você quer fornecer LOG_LEVEL=info a vários Pods como configuração sem segredo. Onde guardar o valor?",
    opcoes: [
      ["ConfigMap", "O ConfigMap separa a configuração da imagem e pode fornecer valores a um Pod como variáveis de ambiente ou arquivos."],
      ["Na tag da imagem", "A tag escolhe qual imagem baixar. Ela não distribui a configuração LOG_LEVEL para o programa."],
      ["Na label de um Service", "A label ajuda a selecionar e organizar objetos. Ela não vira uma variável de ambiente dos Pods."],
    ],
  },
  "secret": {
    pergunta: "Qual recurso é próprio para fornecer a senha de um banco aos Pods que precisam dela?",
    opcoes: [
      ["Secret", "O Secret é destinado a dados sensíveis e pode ser montado como arquivo ou variável. Controle quem pode lê-lo e configure proteção no armazenamento conforme o ambiente."],
      ["ConfigMap", "O ConfigMap serve para configuração comum. Para senhas, use um Secret e restrinja o acesso."],
      ["Label do Pod", "Labels são metadados de identificação e seleção. Senhas não devem ficar em um campo usado para buscas e agrupamento."],
    ],
  },
  "base64": {
    pergunta: "Uma senha no campo data de um Secret está em base64. Quem pode ler o valor consegue recuperar o original?",
    opcoes: [
      ["Sim, pode decodificar o valor", "Base64 representa dados em texto e é reversível. Para proteger a senha, limite quem pode ler o Secret e use criptografia em repouso quando aplicável."],
      ["Só quem tem uma chave de decodificação", "Base64 usa um formato público e dispensa chave. Qualquer pessoa com o valor pode revertê-lo."],
      ["Só quem roda o contêiner que usa a senha", "Montar o Secret no contêiner é apenas uma forma de acesso. Qualquer leitor autorizado do objeto também pode decodificar data."],
    ],
  },
  "volume": {
    pergunta: "Dois contêineres no mesmo Pod precisam trocar arquivos por uma pasta. O que deve ser montado nos dois?",
    opcoes: [
      ["O mesmo volume", "Cada contêiner monta o mesmo volume com volumeMounts. Os dois passam a ver o conteúdo compartilhado."],
      ["A mesma imagem", "A imagem fornece arquivos iniciais. Alterações no sistema de arquivos de um contêiner não aparecem automaticamente no outro."],
      ["O mesmo Service", "O Service encaminha conexões de rede. Ele não fornece uma pasta compartilhada."],
    ],
  },
  "emptydir": {
    pergunta: "Você precisa de uma pasta temporária para compartilhar arquivos entre contêineres do mesmo Pod. Ela pode sumir quando o Pod for excluído. Qual volume usar?",
    opcoes: [
      ["emptyDir", "emptyDir dura enquanto o Pod existir no node. Uma reinicialização de contêiner preserva os arquivos, e a remoção do Pod apaga o volume."],
      ["Um PVC", "Um PVC pede armazenamento com ciclo de vida independente do Pod. Para arquivos descartáveis, emptyDir é suficiente."],
      ["ConfigMap", "O ConfigMap fornece configuração já definida. Ele não funciona como pasta de escrita compartilhada pelos contêineres."],
    ],
  },
  "pv-pvc": {
    pergunta: "Um Pod precisa de 5 GiB de armazenamento persistente. Qual objeto expressa esse pedido, e qual representa o armazenamento disponível?",
    opcoes: [
      ["O PVC faz o pedido e o PV representa o armazenamento", "O PVC declara o tamanho e o modo de acesso. O Kubernetes vincula a solicitação a um PV que possa atendê-la."],
      ["O PV faz o pedido e o PVC representa o armazenamento", "Os papéis estão invertidos. PersistentVolumeClaim é o pedido, e PersistentVolume é o recurso de armazenamento."],
      ["A StorageClass é o pedido de 5 GiB", "A StorageClass descreve como provisionar. É o PVC que pede a capacidade e indica a classe desejada."],
    ],
  },
  "storageclass": {
    pergunta: "Um PVC deve usar discos SSD provisionados automaticamente. Onde ficam o provisionador e os parâmetros do tipo de disco?",
    opcoes: [
      ["Na StorageClass indicada pelo PVC", "A StorageClass agrupa o provisionador e seus parâmetros. Um PVC seleciona a classe e solicita a capacidade de que precisa."],
      ["Na label do namespace", "Uma label do namespace pode servir a políticas. O provisionamento de armazenamento usa a StorageClass selecionada."],
      ["No volumeMount do contêiner", "volumeMount define o caminho dentro do contêiner. A escolha do tipo de armazenamento acontece na StorageClass."],
    ],
  },
  "statefulset": {
    pergunta: "Você quer réplicas de um banco com nomes estáveis, como db-0 e db-1, e armazenamento separado por réplica. Qual controlador escolher?",
    opcoes: [
      ["StatefulSet com volumeClaimTemplates", "O StatefulSet mantém a identidade por ordinal e pode criar um PVC por Pod. Uma réplica recriada pode voltar a usar seu próprio volume."],
      ["Deployment", "O Deployment é voltado a réplicas intercambiáveis. Ele não oferece nomes por ordinal e PVC por réplica dessa forma."],
      ["DaemonSet", "O DaemonSet distribui um Pod nos nodes elegíveis. Ele não resolve identidade e disco por réplica de banco."],
    ],
  },
  "daemonset": {
    pergunta: "Você precisa de um agente de logs em cada node elegível, inclusive nos nodes adicionados depois. Qual recurso usar?",
    opcoes: [
      ["DaemonSet", "O DaemonSet acompanha a lista de nodes elegíveis. Quando um novo node entra, ele garante uma cópia do agente ali."],
      ["Deployment com três réplicas", "Um Deployment mantém a quantidade declarada. Três réplicas podem ficar em menos de três nodes e não acompanham automaticamente novas máquinas."],
      ["CronJob", "Um CronJob inicia tarefas em horários definidos. O requisito aqui é manter um agente por node."],
    ],
  },
  "job": {
    pergunta: "Uma importação deve executar até terminar com sucesso. Qual recurso registra que o trabalho foi concluído?",
    opcoes: [
      ["Job", "Um Job acompanha as conclusões dos Pods. Ele pode criar tentativas adicionais até atingir as conclusões pedidas ou desistir."],
      ["Deployment", "Um Deployment mantém réplicas rodando e costuma repor as que saem. Para uma tarefa com fim, o Job acompanha a conclusão."],
      ["CronJob", "Um CronJob agenda Jobs de forma recorrente. Uma única importação sem agenda pode ser executada com um Job."],
    ],
  },
  "cronjob": {
    pergunta: "Você quer começar um backup às 3h todos os dias. Qual recurso deve criar uma execução independente em cada horário?",
    opcoes: [
      ["CronJob", "O CronJob interpreta a agenda e cria um Job a cada horário previsto. O Job acompanha a conclusão daquele backup."],
      ["Um único Job", "O Job executa a tarefa até concluir. Ele não agenda uma nova execução para o dia seguinte."],
      ["DaemonSet", "O DaemonSet mantém um Pod em cada node elegível. Ele não agenda backups em horários definidos."],
    ],
  },
  "concurrencypolicy": {
    pergunta: "Um backup ainda está gravando quando chega o próximo horário. Você quer manter o backup atual e pular esse horário. Qual política atende ao caso?",
    opcoes: [
      ["concurrencyPolicy: Forbid", "Forbid mantém o Job ativo e evita iniciar outro do mesmo CronJob naquele horário."],
      ["concurrencyPolicy: Allow", "Allow é o padrão. O segundo Job começa no horário, então os dois podem gravar juntos."],
      ["concurrencyPolicy: Replace", "Replace interrompe o Job ativo para começar o novo. Aqui o backup atual precisa terminar."],
    ],
  },
  "timezone": {
    pergunta: "O controller manager usa UTC. O backup deve rodar às 3h de Brasília com schedule 0 3 * * *. Qual configuração usar?",
    opcoes: [
      ["timeZone: America/Sao_Paulo", "Com esse fuso, o CronJob interpreta 3h no horário de Brasília."],
      ["timeZone: Etc/UTC", "Nesse fuso, o agendamento inicia às 3h em UTC, o que corresponde à meia-noite em Brasília."],
      ["Omitir timeZone no manifesto", "Sem timeZone, o CronJob usa o fuso local do controller manager. Neste caso, continua usando UTC."],
    ],
  },
  "init-container": {
    pergunta: "Antes do aplicativo iniciar, o Pod precisa baixar um arquivo e terminar essa preparação com sucesso. Onde definir a etapa?",
    opcoes: [
      ["Em um init container comum", "O kubelet espera o init container concluir com sucesso antes de iniciar o aplicativo."],
      ["Em outro contêiner de containers", "Os contêineres principais não têm essa barreira de conclusão entre si. Um init container garante a ordem pedida."],
      ["Em um sidecar que fica rodando", "O sidecar foi feito para executar junto com a aplicação. A preparação do enunciado precisa terminar antes dela."],
    ],
  },
  "sidecar": {
    pergunta: "Um processo auxiliar precisa coletar logs enquanto a aplicação roda, no mesmo Pod. Qual é o papel desse contêiner?",
    opcoes: [
      ["Sidecar", "O sidecar roda ao lado do contêiner principal e dá suporte. Neste caso, os dois podem usar um volume para compartilhar logs."],
      ["Init container que termina antes da aplicação", "Esse init container resolve uma etapa inicial. Ao terminar, ele deixa de acompanhar os logs em tempo real."],
      ["Job separado", "O Job é voltado à conclusão de uma tarefa. Ele não funciona como auxiliar contínuo dentro do Pod da aplicação."],
    ],
  },
  "sidecar-nativo": {
    pergunta: "Qual configuração faz um auxiliar começar em initContainers e permanecer rodando ao lado do aplicativo?",
    opcoes: [
      ["restartPolicy: Always no item de initContainers", "Esse item inicia como sidecar nativo. Depois que ele inicia, a sequência de inicialização pode continuar com o aplicativo."],
      ["Um item comum em initContainers, sem Always", "O init container comum precisa terminar antes de o aplicativo começar. Ele não permanece rodando como auxiliar."],
      ["restartPolicy: Always só no spec do Pod", "A política do Pod não transforma um init container comum em sidecar nativo. O campo precisa estar no item de initContainers."],
    ],
  },
  "backofflimit": {
    pergunta: "Um Job falha repetidamente. Qual campo limita quantas falhas ele tolera antes de ser marcado como falho?",
    opcoes: [
      ["backoffLimit", "backoffLimit define o limite de falhas do Job. A espera crescente entre tentativas ajuda a evitar uma sequência imediata de falhas."],
      ["completions", "completions define quantas execuções bem-sucedidas são necessárias. O limite de falhas é controlado separadamente."],
      ["parallelism", "parallelism controla quantos Pods podem rodar ao mesmo tempo. Ele não define quando desistir das tentativas."],
    ],
  },
  "liveness": {
    pergunta: "O processo continua ativo, mas travou e só volta após reiniciar. Qual probe pode levar o kubelet a reiniciar o contêiner?",
    opcoes: [
      ["Liveness probe", "A liveness verifica se o processo ainda funciona. Falhas consecutivas até o limite configurado levam o kubelet a reiniciar o contêiner."],
      ["Readiness probe", "A readiness informa se o Pod pode receber tráfego. Falhar nela, por si só, não reinicia o contêiner."],
      ["Startup probe", "A startup serve à inicialização. Para travamentos depois de o aplicativo subir, configure liveness."],
    ],
  },
  "readiness": {
    pergunta: "Você quer tirar temporariamente um Pod do tráfego do Service enquanto ele não responde bem, mantendo o contêiner ligado. Qual probe usar?",
    opcoes: [
      ["Readiness probe", "A readiness controla se o Pod está pronto para receber tráfego do Service. Ele volta a ser elegível quando a probe passa."],
      ["Liveness probe", "A liveness pode reiniciar o contêiner quando ele falha repetidamente. Aqui o objetivo é pausar o tráfego sem reiniciar."],
      ["Startup probe", "A startup protege a fase de inicialização. Ela não controla a prontidão ao longo de toda a execução."],
    ],
  },
  "startup": {
    pergunta: "A aplicação leva dois minutos para iniciar. Como evitar que a liveness a reinicie durante esse tempo, mantendo a verificação depois?",
    opcoes: [
      ["Configurar uma startup probe com tempo suficiente", "Enquanto a startup probe não passar, o kubelet adia liveness e readiness. Depois que ela passa, as verificações normais assumem."],
      ["Aumentar o limite de memória", "O limite de memória controla consumo de memória. Ele não adia as probes durante a inicialização."],
      ["Configurar apenas readiness", "Readiness pode segurar o tráfego, mas não adia uma liveness que já esteja configurada."],
    ],
  },
  "requests": {
    pergunta: "O scheduler deve encontrar um node com espaço para 250 millicores de CPU e 128 MiB de memória. Quais valores ele usa para calcular o encaixe?",
    opcoes: [
      ["Os requests de CPU e memória", "O scheduler compara os requests com os recursos alocáveis ainda disponíveis no node. Isso acontece antes de iniciar os contêineres."],
      ["A leitura atual de kubectl top", "kubectl top mostra o uso medido. O encaixe do Pod é calculado pelos requests declarados, não apenas pelo uso daquele instante."],
      ["Os limits, sempre", "Limits delimitam o consumo. Se requests estiverem definidos, é com eles que o scheduler calcula o encaixe."],
    ],
  },
  "limits": {
    pergunta: "Um contêiner ultrapassa seu limite de CPU, e outro tenta passar do limite de memória. O que tende a acontecer?",
    opcoes: [
      ["CPU pode ser estrangulada e memória pode provocar OOMKilled", "O sistema limita o tempo de CPU disponível. Ao atingir o limite de memória, o kernel pode matar o processo."],
      ["Os dois contêineres ganham réplicas automaticamente", "Limits controlam uso por contêiner. Criar réplicas exige um mecanismo separado, como HPA com as métricas adequadas."],
      ["CPU causa OOMKilled e memória só fica mais lenta", "OOMKilled se refere a falta de memória. Para CPU, o comportamento típico ao atingir o limite é receber menos tempo de processamento."],
    ],
  },
  "hpa": {
    pergunta: "Ao longo do dia o uso de CPU muda. Você quer que o número de réplicas acompanhe uma meta configurada. Qual recurso usar?",
    opcoes: [
      ["HorizontalPodAutoscaler", "O HPA consulta as métricas e ajusta o número desejado de réplicas do alvo, respeitando os limites mínimo e máximo."],
      ["Limits de CPU", "O limit controla o uso de CPU de cada contêiner. A quantidade de réplicas continua a mesma sem um escalador."],
      ["ResourceQuota", "A quota limita o uso total do namespace. Ela não aumenta nem diminui réplicas de acordo com a carga."],
    ],
  },
  "oomkilled": {
    pergunta: "O status mostra OOMKilled como motivo da última saída. Qual investigação faz sentido começar primeiro?",
    opcoes: [
      ["Conferir uso e limite de memória do contêiner", "OOMKilled indica que o kernel matou o processo por falta de memória. Compare o limite e o uso, e investigue também a memória do node se necessário."],
      ["Conferir se a tag existe no registry", "Tag ausente costuma impedir o download da imagem. OOMKilled indica que um processo chegou a ser executado."],
      ["Alterar a porta do Service", "A porta influencia o tráfego, mas o motivo registrado aponta para memória. Comece pela configuração e pelo consumo de memória."],
    ],
  },
  "qos": {
    pergunta: "Um Pod declara requests e limits iguais de CPU e memória para todos os seus contêineres. Qual classe de QoS ele recebe?",
    opcoes: [
      ["Guaranteed", "Igualdade entre requests e limits dos dois recursos em todos os contêineres atende aos critérios de Guaranteed."],
      ["BestEffort", "BestEffort é para Pods cujos contêineres não declaram requests ou limits de CPU e memória."],
      ["Burstable", "Burstable cobre Pods com requests ou limits que não atendem aos requisitos de Guaranteed. Aqui todos os pares exigidos são iguais."],
    ],
  },
  "metrics-server": {
    pergunta: "kubectl top pods não encontra a API de métricas de CPU e memória. Em um cluster com essa configuração padrão, qual componente investigar?",
    opcoes: [
      ["metrics-server", "O metrics-server fornece métricas de recursos para kubectl top e para o HPA que usa essas métricas."],
      ["CoreDNS", "CoreDNS resolve nomes. Ele não fornece os números de CPU e memória que kubectl top consulta."],
      ["kube-proxy", "O kube-proxy configura o tráfego de Services. Ele não publica a API de métricas de recursos."],
    ],
  },
  "resourcequota": {
    pergunta: "Você quer limitar o total de Pods e de requests somados dentro de um namespace. Qual recurso aplicar?",
    opcoes: [
      ["ResourceQuota", "A ResourceQuota limita o consumo combinado do namespace. A API pode recusar novas criações que excederiam a quota."],
      ["LimitRange", "LimitRange aplica padrões ou limites a objetos individuais. Para controlar a soma do namespace, use ResourceQuota."],
      ["HorizontalPodAutoscaler", "O HPA ajusta as réplicas de um alvo. Ele não estabelece um teto compartilhado para todo o namespace."],
    ],
  },
  "limitrange": {
    pergunta: "Você quer preencher requests padrão nos novos contêineres de um namespace que não os declaram. Qual objeto configurar?",
    opcoes: [
      ["LimitRange", "Um LimitRange pode fornecer valores padrão durante a admissão de novos Pods. Também pode impor limites mínimos e máximos."],
      ["ResourceQuota", "ResourceQuota limita o total do namespace. Ela não preenche valores padrão em cada contêiner."],
      ["Resource requests em um Deployment específico", "Esse ajuste vale para os Pods daquele Deployment. Para aplicar padrões no namespace, use LimitRange."],
    ],
  },
  "taint": {
    pergunta: "O node-2 tem o taint dedicado=gpu:NoSchedule. Um Pod ganha a toleration correspondente. O que isso muda?",
    opcoes: [
      ["O node-2 passa a ser uma opção para o Pod", "A toleration faz o Pod passar pelo filtro desse taint. O scheduler ainda considera os outros critérios, e o Pod pode acabar em outro node."],
      ["O Pod é obrigado a rodar no node-2", "A toleration permite que o Pod seja considerado ali, mas não exige esse destino. Combine com nodeSelector ou afinidade obrigatória se precisar restringir."],
      ["Pods antigos saem do node-2", "NoSchedule restringe novos agendamentos. Esse efeito, sozinho, não despeja os Pods que já estão no node."],
    ],
  },
  "affinity": {
    pergunta: "Um Pod só pode rodar em nodes com disco=ssd e, se possível, deve preferir a zona A. Quais regras representam essas duas condições?",
    opcoes: [
      ["nodeSelector para disco=ssd e nodeAffinity preferred para a zona A", "nodeSelector exige a label do SSD. A afinidade preferred dá preferência à zona A, mas aceita outro node elegível."],
      ["Afinidade preferred para as duas condições", "Uma preferência pode ser ignorada se não houver opção ideal. O SSD do enunciado é obrigatório."],
      ["Uma toleration para disco=ssd", "A toleration permite passar por um taint. Ela não exige a label disco=ssd do node."],
    ],
  },
  "drain": {
    pergunta: "Um node vai entrar em manutenção. Qual ação impede novos agendamentos e tenta retirar os Pods elegíveis que já estão nele?",
    opcoes: [
      ["kubectl drain", "O drain marca o node como indisponível para novos agendamentos e tenta despejar os Pods elegíveis, respeitando regras como PDB."],
      ["kubectl cordon", "Cordon impede novos agendamentos, mas deixa os Pods existentes onde estão. Drain inclui a tentativa de removê-los."],
      ["kubectl uncordon", "Uncordon permite novos agendamentos outra vez. Use depois de concluir a manutenção."],
    ],
  },
  "pdb": {
    pergunta: "Uma aplicação tem três Pods prontos. Durante um drain, você quer que pelo menos dois permaneçam disponíveis. Qual regra aplicar?",
    opcoes: [
      ["PodDisruptionBudget com minAvailable: 2", "O PDB limita despejos voluntários. Se retirar outro Pod reduzir a disponibilidade abaixo de dois, o drain precisa esperar."],
      ["replicas: 2 no Deployment", "Isso reduz o estado desejado para duas cópias. Não protege duas réplicas durante os despejos do drain."],
      ["Liveness probe", "A probe verifica a saúde do contêiner e pode reiniciá-lo. Ela não limita despejos voluntários."],
    ],
  },
  "antiafinidade": {
    pergunta: "Você quer impedir que dois Pods com app=backup fiquem no mesmo node. Qual regra expressa isso?",
    opcoes: [
      ["podAntiAffinity obrigatória usando kubernetes.io/hostname", "A regra considera as labels dos outros Pods. Ao usar o hostname como domínio, o scheduler evita colocá-los no mesmo node."],
      ["nodeSelector com app=backup", "nodeSelector examina labels do node, não as labels dos outros Pods. Ele não impõe distância entre réplicas."],
      ["podAffinity obrigatória usando kubernetes.io/hostname", "A afinidade aproxima Pods que combinam com a regra. O enunciado pede que fiquem separados."],
    ],
  },
  "espalhamento": {
    pergunta: "Você quer distribuir cinco réplicas entre três zonas com diferença máxima de um Pod entre elas. Qual configuração expressa esse objetivo?",
    opcoes: [
      ["topologySpreadConstraints com maxSkew: 1 por zona e DoNotSchedule", "A restrição conta os Pods do grupo por zona e impede um novo agendamento que deixe a distribuição fora do limite."],
      ["Apenas replicas: 5", "A contagem define quantas cópias devem existir. Ela não exige que o scheduler as espalhe por zona."],
      ["podAntiAffinity obrigatória para ter no máximo um Pod por zona", "Com três zonas, essa regra permite apenas três Pods. O objetivo do enunciado deixa uma zona ter duas réplicas."],
    ],
  },
  "priorityclass": {
    pergunta: "Um Pod de prioridade alta não cabe em nenhum node, mas retirar Pods de prioridade menor liberaria espaço. O que pode acontecer?",
    opcoes: [
      ["O scheduler pode fazer preempção", "Se a classe permitir preempção e um node se tornar elegível com a remoção, o scheduler pode selecionar Pods de prioridade menor para sair."],
      ["O scheduler ignora qualquer taint para o Pod prioritário", "Prioridade ajuda a decidir quem cede recursos. Ela não substitui tolerations nem outras regras de agendamento."],
      ["O kubelet aumenta a CPU disponível no node", "A CPU do node não cresce por causa da prioridade. A preempção libera parte dos recursos já ocupados."],
    ],
  },
  "node-notready": {
    pergunta: "Um node ficou inacessível e aparece como NotReady. Qual é o efeito esperado para um Pod avulso e um Pod de Deployment?",
    opcoes: [
      ["O Deployment pode repor sua réplica em outro node. Um Pod avulso não tem controlador para repô-lo.", "Depois que o Pod do Deployment entra em remoção, seu controlador pode criar um substituto. O scheduler só posiciona o Pod novo."],
      ["O scheduler move os dois Pods existentes para outro node", "Um Pod permanece vinculado ao node atribuído. A recuperação em outro node exige um Pod novo."],
      ["O kubelet reinicia os dois Pods em outro node", "O kubelet atua no próprio node. Repor uma réplica em outro node depende de um controlador e de um novo agendamento."],
    ],
  },
  "rbac": {
    pergunta: "Um usuário deve listar Pods só no namespace vendas. O que concede essa permissão?",
    opcoes: [
      ["Uma Role com list em pods e um RoleBinding em vendas", "A Role descreve a operação permitida. O RoleBinding atribui a permissão ao usuário dentro daquele namespace."],
      ["Só uma Role com a regra list", "A Role define a regra, mas alguém precisa recebê-la por meio de um binding."],
      ["Uma NetworkPolicy permitindo tráfego", "A NetworkPolicy regula conexões de rede. Ela não autoriza operações na API do Kubernetes."],
    ],
  },
  "serviceaccount": {
    pergunta: "Um aplicativo em um Pod precisa se autenticar na API do Kubernetes. Qual identidade associar ao Pod?",
    opcoes: [
      ["Uma ServiceAccount", "O Pod pode usar a ServiceAccount como identidade. As permissões dessa identidade são concedidas separadamente por RBAC."],
      ["Uma Role", "A Role descreve permissões e pode ser atribuída à ServiceAccount. A identidade do Pod é a ServiceAccount."],
      ["O nome do namespace como usuário", "O namespace organiza objetos. Ele não é a identidade usada pelo Pod para fazer requisições."],
    ],
  },
  "networkpolicy": {
    pergunta: "O banco ainda não tem políticas de rede. Como permitir que só os Pods com app=frontend abram conexão com ele?",
    opcoes: [
      ["NetworkPolicy com seletor e regra de ingresso", "A política seleciona os Pods do banco e permite entrada a partir dos Pods frontend. O plugin de rede precisa dar suporte à aplicação da regra."],
      ["RoleBinding para a ServiceAccount do frontend", "RoleBinding concede permissões na API. Ele não filtra conexões de rede entre os Pods."],
      ["Secret com a senha do banco", "A senha protege a autenticação no banco. Ela não impede outros Pods de abrirem uma conexão de rede até ele."],
    ],
  },
  "clusterrole": {
    pergunta: "Você já tem uma ClusterRole de leitura e quer concedê-la a uma equipe apenas no namespace vendas. Qual vínculo usar?",
    opcoes: [
      ["Um RoleBinding em vendas que referencia a ClusterRole", "O RoleBinding aplica as permissões daquele papel aos recursos do namespace do vínculo. A ClusterRole pode ser reutilizada em outros namespaces com vínculos próprios."],
      ["Um ClusterRoleBinding", "Esse vínculo concede as permissões com alcance de cluster. A equipe só precisa dos recursos de vendas."],
      ["Apenas a ClusterRole", "Definir o papel não dá permissão a ninguém. A equipe precisa de um vínculo com o alcance adequado."],
    ],
  },
  "securitycontext": {
    pergunta: "O contêiner deve rodar com um usuário sem privilégios e sistema de arquivos raiz somente leitura. Onde declarar essas opções?",
    opcoes: [
      ["No securityContext do contêiner", "Ali você pode usar runAsNonRoot e readOnlyRootFilesystem. São configurações aplicadas à forma como o processo é executado."],
      ["Em uma NetworkPolicy", "A política regula conexões, sem definir o usuário do processo nem as permissões do sistema de arquivos."],
      ["Em um ServiceAccount", "A ServiceAccount representa a identidade do Pod perante a API. Ela não define o usuário Linux nem o modo do sistema de arquivos."],
    ],
  },
  "pod-security": {
    pergunta: "Você quer que o Kubernetes recuse novos Pods fora do perfil restricted em um namespace. Qual ajuste usar?",
    opcoes: [
      ["Pod Security Admission com enforce: restricted no namespace", "O modo enforce rejeita Pods que violam o perfil. O namespace seleciona o perfil com a label pod-security.kubernetes.io/enforce."],
      ["Pod Security Admission com warn: restricted", "Warn emite um aviso e permite a criação. Para recusar, use enforce."],
      ["Configurar uma probe de segurança nos contêineres", "Probes verificam processos que estão iniciando ou rodando. A política do enunciado é avaliada pela API antes de admitir o Pod."],
    ],
  },
  "events": {
    pergunta: "Um Pod está Pending e você quer saber por que o scheduler ainda não encontrou um node. Onde procurar a primeira pista?",
    opcoes: [
      ["Nos Events mostrados por kubectl describe pod", "Eventos como FailedScheduling registram a tentativa e o motivo da decisão. Isso pode existir antes de o contêiner sequer iniciar."],
      ["Nos logs do aplicativo", "Se o Pod está sem node, o aplicativo ainda não começou e pode não ter logs. O motivo vem dos Events do scheduler."],
      ["No IP do Service", "O IP do Service serve para conexões. Ele não registra por que o scheduler recusou os nodes."],
    ],
  },
  "logs": {
    pergunta: "Depois de um reinício, você quer ler o que o contêiner anterior escreveu antes de falhar. Qual comando usar?",
    opcoes: [
      ["kubectl logs POD --previous", "A opção --previous lê a saída da instância anterior do contêiner, quando disponível. Em Pods com vários contêineres, indique qual com -c."],
      ["kubectl logs POD sem opções", "Sem --previous, o comando normalmente mostra a instância atual. A mensagem antes da falha pode estar na anterior."],
      ["kubectl get events", "Events explicam o que os componentes do cluster observaram. A saída que a aplicação escreveu vem dos logs."],
    ],
  },
  "crashloopbackoff": {
    pergunta: "O contêiner inicia, sai e repete isso. Você vê CrashLoopBackOff. Qual é um bom primeiro passo?",
    opcoes: [
      ["Consultar kubectl logs POD --previous e o motivo da última saída", "O estado indica que o kubelet está espaçando as tentativas de reinício. A saída anterior e o motivo da parada ajudam a achar a causa."],
      ["Aumentar as réplicas primeiro", "Mais réplicas podem repetir a mesma falha. Descubra por que cada contêiner está saindo antes de escalar."],
      ["Trocar o endereço do Service", "O Service pode estar inacessível por causa das falhas. Alterar o endereço não resolve a saída do processo."],
    ],
  },
  "imagepullbackoff": {
    pergunta: "O Pod já tem node, mas o status mostra ImagePullBackOff. O que investigar primeiro?",
    opcoes: [
      ["A imagem, a tag e o acesso ao registry nos Events", "O kubelet não conseguiu baixar a imagem e aguarda para tentar de novo. Os Events ajudam a distinguir nome errado, conta sem acesso ou falha de rede."],
      ["Os logs do aplicativo com kubectl logs", "O contêiner ainda pode não ter iniciado, então talvez não tenha logs. Comece pelos Events do download."],
      ["O número de réplicas do Deployment", "Mais réplicas continuariam pedindo a mesma imagem. Resolva primeiro o erro que impede o download."],
    ],
  },
  "pending": {
    pergunta: "Um Pod está Pending. Qual pista distingue falta de node de um atraso depois do agendamento?",
    opcoes: [
      ["Conferir a coluna NODE e os Events do Pod", "Sem node, eventos de FailedScheduling podem explicar o bloqueio. Com node atribuído, procure problemas de volume, imagem ou inicialização."],
      ["Ver se o Pod já tem o mesmo nome do Service", "Os nomes do Pod e do Service são independentes. Para entender Pending, confira a atribuição de node e os eventos."],
      ["Ler só a quantidade de reinícios", "Pending pode acontecer antes de qualquer contêiner iniciar. A contagem de reinícios, sozinha, não mostra a causa."],
    ],
  },
  "createcontainerconfigerror": {
    pergunta: "Um Pod mostra CreateContainerConfigError e usa uma variável que vem de um Secret. Onde procurar a causa?",
    opcoes: [
      ["Nos Events, conferindo se o Secret e a chave referenciados existem", "O kubelet precisa resolver as referências antes de iniciar o contêiner. Um Secret ausente ou uma chave incorreta pode impedir a montagem da configuração."],
      ["Nos logs da instância anterior do aplicativo", "Pode não existir instância anterior. O erro acontece antes de iniciar o contêiner, e os Events mostram a configuração recusada."],
      ["Na regra de encaminhamento do Service", "O Service só direciona conexões. Ele não fornece as chaves que o kubelet precisa para montar a configuração."],
    ],
  },
  "helm": {
    pergunta: "Você tem um chart e quer instalá-lo no cluster com valores próprios de réplicas e imagem. Qual ferramenta faz isso e acompanha a instalação?",
    opcoes: [
      ["Helm", "O Helm renderiza os templates do chart com os valores e gerencia a instalação como uma release."],
      ["Kustomize", "Kustomize aplica ajustes a manifestos existentes. O fluxo do enunciado usa charts, valores e releases do Helm."],
      ["CoreDNS", "CoreDNS resolve nomes no cluster. Ele não instala conjuntos de manifestos."],
    ],
  },
  "release": {
    pergunta: "O mesmo chart foi instalado duas vezes com nomes e valores diferentes. O que representa cada instalação?",
    opcoes: [
      ["Uma release do Helm", "Cada release é uma instância instalada do chart e guarda seu próprio histórico de revisões."],
      ["Um chart diferente para cada instalação", "O chart é o pacote reutilizável. O Helm pode criar duas releases a partir do mesmo chart."],
      ["Um namespace novo obrigatório", "As instalações podem usar namespaces diferentes, mas isso não é o que define uma release. Ela é a instalação gerenciada pelo Helm."],
    ],
  },
  "kustomize": {
    pergunta: "Você tem manifestos YAML prontos e quer ajustar a imagem e a quantidade de réplicas sem converter os arquivos em templates. Qual ferramenta encaixa?",
    opcoes: [
      ["Kustomize", "O Kustomize aplica ajustes a manifestos existentes. Você pode usar kubectl kustomize para conferir o YAML resultante antes de aplicar."],
      ["Helm como gerenciador de releases", "O Helm combina charts com valores e acompanha releases. O enunciado pede ajustes sobre YAML já existente, sem templates."],
      ["Kubernetes Scheduler", "O scheduler escolhe nodes para Pods. Ele não gera variações de manifestos."],
    ],
  },
  "overlay": {
    pergunta: "Dev e produção compartilham um Deployment, mas usam imagens e réplicas diferentes. Como montar as duas versões no Kustomize sem duplicar o YAML comum?",
    opcoes: [
      ["Uma base comum e um overlay por ambiente", "A base contém os objetos compartilhados. Cada overlay referencia a base e declara seus ajustes, sem duplicar todo o Deployment."],
      ["Copiar todos os arquivos e manter duas bases independentes", "Isso funciona, mas duplica a configuração comum. Base e overlays facilitam aplicar a mesma correção aos dois ambientes."],
      ["Colocar todos os ajustes no namespace da base", "Uma configuração na base afeta os ambientes que a usam. Valores diferentes ficam nos overlays correspondentes."],
    ],
  },
  "gitops": {
    pergunta: "Uma ferramenta GitOps tem sincronização automática e autocorreção habilitadas. Alguém muda diretamente no cluster a imagem gerenciada. Onde fazer a mudança definitiva?",
    opcoes: [
      ["No repositório Git usado como fonte do estado desejado", "O reconciliador compara o cluster com o Git e corrige desvios quando a autocorreção está ativa. Uma mudança durável começa no manifesto versionado."],
      ["Somente com kubectl edit no cluster", "O ajuste pode aparecer por um momento, mas a autocorreção pode voltar para o valor declarado no Git."],
      ["No histórico de comandos da máquina que fez o deploy", "O histórico registra comandos locais. Ele não é a fonte que o reconciliador consulta."],
    ],
  },
  "crd-operator": {
    pergunta: "Você quer criar um recurso Backup na API e fazer com que ele dispare a criação de Jobs. Quais partes precisam existir?",
    opcoes: [
      ["Uma CRD para o tipo Backup e um Operator que observe os objetos", "A CRD permite cadastrar objetos Backup. O Operator acompanha esses objetos e implementa ações como criar ou acompanhar Jobs."],
      ["Apenas a CRD", "A API aceita o objeto, mas só guardar sua configuração não executa um backup. Um controlador precisa agir."],
      ["Apenas o Operator, sem registrar o tipo na API", "Um controlador pode observar tipos existentes. Para usar objetos Backup próprios, o tipo também precisa ser registrado."],
    ],
  },
};
