// Nível 0: contêineres, antes do Kubernetes. Abre com um pod subindo de verdade (a vitória do primeiro minuto); depois,
// lições e quizzes intercalados, cada lição seguida dos quizzes dela, e uma prática no cluster a cada poucos itens
// (tests/nivel0.test.js confere que nunca passam de 6 itens seguidos sem cluster).
import { licao, problema, quiz, yaml } from './util.js';

/** A vitrine com uma tag que o nginx nunca publicou: o cluster de partida e o arquivo inicial da missão. */
const vitrine = (tag) => yaml`
  apiVersion: v1
  kind: Pod
  metadata:
    name: vitrine
  spec:
    containers:
    - name: vitrine
      image: nginx:${tag}     # nome:tag
`;
export const PARTIDA0 = { vitrine: vitrine('1.99') };

/**
 * O dia em que as duas práticas foram publicadas (o `desde` delas): quem fechou o nível 0 até esse dia mantém o lacre
 * (conquistasMigradas). Na dúvida, uma data depois da publicação: errar para depois só dá um lacre de graça; para antes,
 * tira o lacre de quem já tinha.
 */
export const PUBLICADO = '2026-10-28';

const copia = (n) => yaml`
  apiVersion: v1
  kind: Pod
  metadata:
    name: copia-${n}
  spec:
    containers:
    - name: web
      image: nginx:1.27
`;

export const NIVEL0 = [
  licao({
    id: 'n0-primeiro-pod',
    titulo: 'Seu primeiro pod, em um minuto',
    contaComoMissao: true,
    desde: '2026-12-03', // passou a contar no desbloqueio nesta data
    vidaReal: 'Você entrega a planta do apartamento na portaria do condomínio e, segundos depois, o morador já está lá dentro: você não assentou um tijolo.',
    limite: 'Um apartamento de verdade leva meses de obra e fica de pé sozinho. O pod fica pronto em segundos, mas um pod solto, se sumir, não volta: quem refaz é o Deployment, no nível 2.',
    conteudo: `
      <p>Você vai iniciar um servidor nginx. O YAML no editor já descreve o <b>Pod</b> que vai executar o contêiner.</p>
      <ol>
        <li>Toque em <b>Aplicar</b> para enviar o YAML ao cluster.</li>
        <li>No <b>Terminal</b>, digite <code>kubectl get pods</code> e pressione Enter.</li>
        <li>Se aparecer <code>ContainerCreating</code>, toque em <b>+30s</b> na barra de ações e consulte de novo.</li>
        <li>Quando <code>primeiro-pod</code> mostrar <code>1/1</code> em READY e <code>Running</code> em STATUS, toque em <b>Entregar</b>.</li>
      </ol>
      <p>O YAML descreve o que deve rodar. O Kubernetes escolhe um node, baixa a imagem e inicia o contêiner.</p>`,
    dicaErro: 'Clique em Aplicar para criar o Pod. Se ele ainda estiver iniciando, use +30s e confira kubectl get pods de novo.',
    explicacao: 'Seu primeiro Pod está pronto. O Kubernetes iniciou o contêiner no node escolhido.',
    inicial: {
      'primeiro-pod.yaml': yaml`
        apiVersion: v1
        kind: Pod                 # o recurso que vai executar o contêiner
        metadata:
          name: primeiro-pod      # o nome que aparece no kubectl get pods
        spec:
          containers:
          - name: web
            image: nginx:1.27     # a imagem: o servidor web nginx, versão 1.27
      `,
    },
    testes: [
      { descricao: 'kubectl apply -f .', regras: [{ semErros: true }] },
      {
        descricao: 'O Pod está pronto no cluster do terminal',
        oculto: true,
        noClusterDoAluno: true,
        regras: [{ pods: '', nome: 'primeiro-pod', prontos: 1, msg: 'O Pod primeiro-pod está pronto (1/1 Running)' }],
      },
    ],
  }),

  licao({
    id: 'n0-funciona-na-minha-maquina',
    titulo: '"Funciona na minha máquina"',
    vidaReal: 'Uma casa construída tijolo por tijolo no terreno de cada cliente: cada obra sai um pouco diferente, porque o terreno, o pedreiro e o material mudam.',
    limite: 'Um programa não "desmorona" aos poucos como uma casa: ou ele acha o que precisa, ou para de funcionar de uma vez.',
    conteudo: `
      <p>Todo programa depende de coisas ao redor: uma versão da linguagem (Node 22, Python 3.12), bibliotecas, arquivos de
         configuração, variáveis de ambiente. No computador de quem escreveu, tudo isso está lá. No servidor, pode faltar
         uma peça, ou ter outra versão dela. Aí nasce a frase mais famosa da computação: <b>"na minha máquina funciona"</b>.</p>
      <p>Uma <b>imagem</b> empacota o programa com suas dependências. Ao iniciar um <b>contêiner</b> dessa imagem, você
         usa os mesmos arquivos e versões em máquinas compatíveis. Isso reduz as diferenças entre ambientes.</p>
      <h2>O que vai dentro</h2>
      <ul>
        <li>o programa (o seu código, já compilado ou pronto para rodar);</li>
        <li>o que ele usa: a linguagem, as bibliotecas e os arquivos;</li>
        <li>o comando que inicia tudo.</li>
      </ul>
      <p>O contêiner usa o núcleo (kernel) da máquina onde roda. Por isso, costuma iniciar mais rápido do que uma
         máquina virtual, que inicializa o próprio sistema operacional.</p>`,
  }),

  quiz({
    id: 'n0-quiz-vm',
    titulo: 'Quiz: contêiner ou máquina virtual?',
    vidaReal: 'Um apartamento divide a estrutura do prédio (fundação, água, luz); uma casa tem tudo próprio.',
    limite: 'O isolamento do contêiner é menor que o de uma máquina virtual: um bug grave no kernel afeta todos.',
    pergunta: '<p>Por que um contêiner costuma iniciar mais rápido que uma máquina virtual?</p>',
    alternativas: [
      { texto: 'Porque usa o kernel da máquina onde roda, em vez de ligar outro sistema operacional.', certa: true, explicacao: 'A máquina virtual inicializa um sistema operacional. O contêiner inicia o programa como processo isolado e usa o kernel que já está rodando.' },
      { texto: 'Porque o contêiner não tem arquivos: usa direto os do disco da máquina.', explicacao: 'O contêiner usa os arquivos empacotados na imagem. O que ele compartilha com a máquina é o kernel, que já está rodando.' },
      { texto: 'Porque o contêiner só roda programas pequenos, e a máquina virtual, sistemas inteiros.', explicacao: 'Um contêiner pode rodar um banco de dados ou outro programa grande. A diferença é que ele usa o kernel existente. A máquina virtual inicializa o próprio sistema.' },
    ],
  }),

  licao({
    id: 'n0-imagem-e-conteiner',
    titulo: 'Imagem e contêiner',
    vidaReal: 'A imagem é o módulo pré-fabricado que sai da fábrica sempre igual; o contêiner é esse módulo instalado e funcionando na obra.',
    limite: 'De um módulo de verdade sai uma casa só; de uma imagem saem quantos contêineres você quiser, ao mesmo tempo.',
    conteudo: `
      <p>No primeiro Pod, você usou <code>nginx:1.27</code>. Esse endereço identifica a <b>imagem</b>. Quando o nginx
         começa a rodar, você tem um <b>contêiner</b> criado a partir dela.</p>
      <ul>
        <li><b>Imagem</b> é o pacote com o programa e os arquivos de que ele precisa. Você pode armazená-la num registry.</li>
        <li><b>Contêiner</b> é uma instância em execução a partir dessa imagem. Cada contêiner tem seu próprio processo e ciclo de vida.</li>
      </ul>
      <p>Na próxima prática você vai criar três Pods a partir de <code>nginx:1.27</code>. Antes de aplicar, preveja
         quantos nomes diferentes vão aparecer em <code>kubectl get pods</code>.</p>
      <h2>Camadas</h2>
      <p>Uma imagem pode incluir camadas para o sistema básico, as bibliotecas e o código da aplicação. A máquina pode
         reaproveitar camadas que já baixou.</p>
      <h2>O Dockerfile</h2>
      <p>O <b>Dockerfile</b> descreve como montar uma imagem. <code>COPY</code> e <code>RUN</code> preparam os arquivos.
         <code>CMD</code> define o comando padrão para quando um contêiner iniciar.</p>
      <pre><code>FROM node:22-alpine        # a base: Linux mínimo com Node 22
WORKDIR /app
COPY package*.json ./
RUN npm ci                 # instala as dependências
COPY . .                   # o seu código
CMD ["node", "server.js"]  # o comando que roda quando o contêiner sobe</code></pre>`,
  }),

  problema({
    id: 'n0-tres-conteineres',
    desde: PUBLICADO,
    titulo: 'Três contêineres, uma imagem',
    dificuldade: 'facil',
    vidaReal: 'Três módulos iguais, saídos da mesma fôrma da fábrica, instalados lado a lado na obra.',
    limite: 'Na obra, cada módulo gasta material novo. No node, os contêineres da mesma imagem dividem as camadas, baixadas uma vez só (cada node baixa a sua cópia).',
    enunciado: `
      <p>Da mesma imagem saem quantos contêineres você quiser. Prove: rode <b>3 pods</b> da imagem <code>nginx:1.27</code>.</p>
      <ol>
        <li>O <code>copias.yaml</code> já tem o primeiro pod, o <code>copia-1</code>. A linha <code>---</code> separa uma planta
            da outra no mesmo arquivo: embaixo de cada <code>---</code>, copie o bloco do <code>copia-1</code> e troque só o
            nome, para <code>copia-2</code> e <code>copia-3</code>.</li>
        <li>Clique em <b>▶ Aplicar</b> e rode <code>kubectl get pods -o wide</code>. Se algum pod estiver iniciando,
            use <b>+30s</b> e consulte de novo. Confira o nome e o IP de cada pod.</li>
        <li>Agora <code>kubectl describe pod copia-2</code>: a linha <code>Image:</code> é a mesma do <code>copia-1</code>.</li>
        <li>Para concluir, clique em <b>⬆ Entregar</b>.</li>
      </ol>`,
    comoSaber: '<code>kubectl get pods</code> mostra os três pods em <code>Running</code>.',
    dica: 'Três blocos iguais, separados por ---, cada um com um metadata.name diferente: copia-1, copia-2 e copia-3.',
    inicial: {
      'copias.yaml': `${copia(1).trimEnd()}\n---\n# o copia-2: copie o bloco de cima e troque só o nome\n---\n# o copia-3\n`,
    },
    solucao: { 'copias.yaml': [1, 2, 3].map(copia).join('---\n') },
    testes: [
      { descricao: 'kubectl apply -f .', regras: [
        { semErros: true },
        { pods: '', quantidade: 3, prontos: 3, imagem: 'nginx:1.27', msg: '3 pods prontos, todos da imagem nginx:1.27' },
      ] },
    ],
  }),

  quiz({
    id: 'n0-quiz-imagem-conteiner',
    titulo: 'Quiz: imagem ou contêiner?',
    vidaReal: 'O módulo pré-fabricado (imagem) e o módulo instalado e funcionando (contêiner).',
    limite: 'Da mesma imagem saem vários contêineres ao mesmo tempo.',
    pergunta: '<p>Você iniciou três cópias do nginx a partir de <code>nginx:1.27</code>. Como a imagem e os contêineres se relacionam?</p>',
    alternativas: [
      { texto: 'Cada cópia em execução é um contêiner criado da mesma imagem.', certa: true, explicacao: 'A imagem fornece os mesmos arquivos para as três cópias. Cada contêiner tem seu próprio processo e pode parar separadamente.' },
      { texto: 'A imagem é o que sobra do contêiner depois que ele para.', explicacao: 'A imagem já existia quando você iniciou as cópias. Ela continua disponível para iniciar outras, mesmo depois de um contêiner parar.' },
      { texto: 'Cada imagem só pode ter um contêiner de cada vez.', explicacao: 'Vários contêineres podem começar da mesma imagem e rodar ao mesmo tempo. Cada um tem seu próprio processo.' },
      { texto: 'Para mudar o programa, você edita a imagem que já existe.', explicacao: 'Você constrói uma nova imagem com o programa atualizado e pode apontar uma tag para ela. Os contêineres novos usam a imagem que você especificar.' },
    ],
  }),

  quiz({
    id: 'n0-quiz-quantos',
    titulo: 'Quiz: quantos contêineres?',
    vidaReal: 'De um mesmo projeto de módulo, a fábrica entrega quantos você pedir.',
    limite: 'Na fábrica cada módulo custa material; contêineres da mesma imagem dividem as camadas no disco.',
    pergunta: '<p>Você baixou a imagem <code>nginx:1.27</code> uma vez. Quantos contêineres dá para rodar com ela?</p>',
    alternativas: [
      { texto: 'Um: para rodar outro, é preciso baixar a imagem de novo.', explicacao: 'Na mesma máquina, as camadas da imagem que já estão no disco podem ser usadas para as próximas cópias.' },
      { texto: 'Quantos a máquina aguentar, todos da mesma imagem.', certa: true, explicacao: 'As cópias usam a mesma imagem. Cada contêiner em execução precisa dos seus próprios recursos, como CPU e memória.' },
      { texto: 'Dois: um principal e um de reserva, que assume se o primeiro cair.', explicacao: 'Você escolhe quantas cópias criar. A quantidade e a função de cada réplica fazem parte da configuração da aplicação.' },
    ],
  }),

  quiz({
    id: 'n0-quiz-dockerfile',
    titulo: 'Quiz: leia o Dockerfile',
    vidaReal: 'A receita da fábrica: cada passo é uma camada do módulo.',
    limite: 'Rodar a receita (build) é com o Docker; o Kubernetes só usa a imagem pronta.',
    pergunta: `
      <pre><code>FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["python", "app.py"]</code></pre>
      <p>Quando um contêiner dessa imagem sobe, qual comando ele roda?</p>`,
    alternativas: [
      { texto: '<code>pip install -r requirements.txt</code>', explicacao: 'O RUN roda na hora de <b>construir</b> a imagem, não a cada contêiner.' },
      { texto: '<code>python app.py</code>', certa: true, explicacao: 'Isso: o CMD é o comando padrão do contêiner. No Kubernetes, dá para trocá-lo com <code>command</code> e <code>args</code>.' },
      { texto: '<code>COPY . .</code>', explicacao: 'O COPY põe arquivos dentro da imagem durante o build.' },
    ],
  }),

  licao({
    id: 'n0-registry-e-tags',
    titulo: 'Registry e tags: o endereço da imagem',
    vidaReal: 'O registry é o depósito de pré-moldados; a tag é o rótulo do modelo ou lote que você pede.',
    limite: 'No registry, a tag latest pode passar a apontar para outra imagem a qualquer hora.',
    conteudo: `
      <p>Toda imagem tem um endereço completo, no formato <code>registry/repositório:tag</code>:</p>
      <pre><code>ghcr.io/minha-empresa/api:2.3.1
└──┬──┘ └──────┬──────┘ └─┬─┘
registry   repositório    tag</code></pre>
      <ul>
        <li><b>Registry</b>: o servidor que guarda as imagens (Docker Hub, <code>ghcr.io</code>, <code>registry.k8s.io</code>...).
            Se você não escreve o registry, vale o Docker Hub (<code>docker.io</code>).</li>
        <li><b>Repositório</b>: o nome da imagem. No Docker Hub, as imagens oficiais ficam em <code>library/</code>:
            <code>nginx</code> é, por extenso, <code>docker.io/library/nginx</code>.</li>
        <li><b>Tag</b>: a versão. Sem tag, vale <code>latest</code>.</li>
      </ul>
      <h2>O perigo do <code>latest</code></h2>
      <p><code>latest</code> não quer dizer "a mais nova": é só uma tag como outra qualquer, que o dono da imagem pode
         apontar para outra versão quando quiser. Hoje <code>nginx:latest</code> é uma versão; amanhã, outra. Em produção,
         use sempre uma tag fixa (<code>nginx:1.27</code>), para saber exatamente o que está rodando.</p>`,
  }),

  problema({
    id: 'n0-tag-que-nao-existe',
    desde: PUBLICADO,
    titulo: 'A tag que não existe',
    dificuldade: 'facil',
    cluster: 'tag-que-nao-existe',
    vidaReal: 'O pedido saiu para a fábrica com um modelo que ela nunca fabricou: o caminhão volta vazio, e o encarregado manda de novo, esperando cada vez mais entre uma tentativa e outra.',
    limite: 'A fábrica de verdade ligaria para avisar do engano. O Kubernetes só anota nos eventos e continua tentando: corrigir o pedido é com você.',
    enunciado: `
      <p>Alguém subiu a <code>vitrine</code> com a imagem <code>nginx:1.99</code>, uma versão que o nginx nunca publicou. O
         pod já está no seu cluster, e não sai do lugar.</p>
      <ol>
        <li>No terminal, rode <code>kubectl get pods</code>. O STATUS é <code>ErrImagePull</code> ou
            <code>ImagePullBackOff</code>: o Kubernetes tentou baixar a imagem, o registry não tinha essa tag, e ele espera
            cada vez mais para tentar de novo. O <code>kubectl describe pod vitrine</code> mostra o motivo nas Events, no fim.</li>
        <li>No editor, troque a tag do <code>vitrine.yaml</code> por uma versão fixa que exista (a das outras lições serve)
            e clique em <b>▶ Aplicar</b>.</li>
        <li>Rode <code>kubectl get pods</code> até ver <code>Running</code>. Com a tag nova, o kubelet tenta
            baixar na hora, e o download leva alguns segundos: o botão <b>+30s</b> adianta o relógio.</li>
        <li>Para concluir, clique em <b>⬆ Entregar</b>.</li>
      </ol>`,
    comoSaber: '<code>kubectl get pod vitrine</code> mostra <code>1/1 Running</code>.',
    dica: 'A versão que você usou até aqui, nginx:1.27, existe. Trocar a tag e aplicar basta: o pod é o mesmo, só a imagem muda.',
    inicial: { 'vitrine.yaml': PARTIDA0.vitrine },
    solucao: { 'vitrine.yaml': vitrine('1.27') },
    // a solução de referência também vai para o cluster do aluno (é ele que o teste oculto confere)
    solucaoTerminal: ['kubectl apply -f .'],
    testes: [
      { descricao: 'kubectl apply -f .', regras: [
        { semErros: true },
        { objeto: 'pod/vitrine', campo: 'spec.containers[0].image', regex: '^(docker\\.io/(library/)?)?nginx:(?!1\\.99\\b)\\d+\\.\\d+', msg: 'o vitrine.yaml pede uma versão fixa que existe, como nginx:1.27: o seu cluster pode estar certo, mas a entrega aplica o arquivo do editor' },
        { objeto: 'pod/vitrine', campo: 'status.phase', igual: 'Running', msg: 'a vitrine fica Running' },
      ] },
      { oculto: true, noClusterDoAluno: true, descricao: 'a vitrine do seu cluster foi consertada, não apagada', regras: [
        { objeto: 'pod/vitrine', msg: 'a vitrine continua no seu cluster: apagar o pod tira a vitrine do ar, não conserta a tag' },
        { objeto: 'pod/vitrine', campo: 'spec.containers[0].image', regex: '^(docker\\.io/(library/)?)?nginx:(?!1\\.99\\b)\\d+\\.\\d+', msg: 'a imagem do pod no seu cluster tem uma versão fixa que existe, como nginx:1.27: o 1.99 nunca foi publicado, e latest (ou stable) muda de versão sem avisar' },
      ] },
    ],
    armadilhas: [
      { descricao: 'consertar o arquivo, mas apagar o pod do cluster', historico: ['kubectl delete pod vitrine'] },
      { descricao: 'trocar para nginx:latest', mudar: () => ({ 'vitrine.yaml': vitrine('latest') }) },
      { descricao: 'consertar só o arquivo, sem aplicar', historico: [] },
    ],
  }),

  quiz({
    id: 'n0-quiz-referencia',
    titulo: 'Quiz: escreva a referência',
    vidaReal: 'O pedido à fábrica precisa dizer qual fábrica, qual módulo e qual modelo.',
    limite: 'Se você esquece o modelo (a tag), o registry entende latest, e não avisa.',
    pergunta: '<p>Escreva a referência da imagem do <b>nginx</b>, versão <b>1.27</b>, do Docker Hub, do jeito mais curto que funciona.</p>',
    resposta: /^(docker\.io\/(library\/)?)?nginx:1\.27$/,
    explicacao: '<code>nginx:1.27</code>. Por extenso seria <code>docker.io/library/nginx:1.27</code>, mas o registry e o <code>library/</code> podem ficar de fora.',
    dicaErro: 'O formato é nome:tag (o registry Docker Hub pode ficar de fora).',
    exemplos: ['nginx:1.27', 'docker.io/library/nginx:1.27', ' NGINX:1.27 '],
  }),

  quiz({
    id: 'n0-quiz-partes',
    titulo: 'Quiz: as partes do endereço',
    vidaReal: 'Fábrica (registry), módulo (repositório) e modelo (tag).',
    limite: 'Um endereço sem registry vai para o Docker Hub, mesmo que você quisesse outro.',
    pergunta: '<p>Em <code>ghcr.io/minha-empresa/api:2.3.1</code>, qual é o <b>registry</b>?</p>',
    alternativas: [
      { texto: '<code>ghcr.io</code>', certa: true, explicacao: 'Isso: o registry é o servidor (aqui, o do GitHub). <code>minha-empresa/api</code> é o repositório e <code>2.3.1</code> a tag.' },
      { texto: '<code>minha-empresa</code>', explicacao: 'Essa é a "pasta" (organização) dentro do registry: faz parte do repositório.' },
      { texto: '<code>api</code>', explicacao: 'Esse é o nome da imagem, a última parte do repositório.' },
      { texto: '<code>2.3.1</code>', explicacao: 'Essa é a tag (a versão).' },
    ],
  }),

  quiz({
    id: 'n0-quiz-latest',
    titulo: 'Quiz: o que é latest?',
    vidaReal: 'Pedir "o modelo do lote atual" e receber, a cada entrega, um modelo diferente.',
    limite: 'Algumas empresas configuram o registry para tags imutáveis; aí latest não muda. Mas não conte com isso.',
    pergunta: '<p>Sobre a tag <code>latest</code>, o que é verdade?</p>',
    alternativas: [
      { texto: 'É sempre a versão mais nova publicada: o registry a atualiza sozinho.', explicacao: 'Esse é o erro clássico: o registry não mexe nela sozinho. Ela aponta para o que o dono quiser, e pode ficar parada numa versão velha.' },
      { texto: 'É uma tag comum: pode passar a apontar para outra versão.', certa: true, explicacao: 'Isso: o dono a move quando quiser. Por isso, em produção, use tags fixas, como <code>nginx:1.27</code>.' },
      { texto: 'O Kubernetes não aceita imagens com latest: recusa o pod.', explicacao: 'Aceita, sim (e até baixa de novo a cada vez). Só não é uma boa ideia.' },
    ],
  }),

  licao({
    id: 'n0-por-que-orquestrar',
    titulo: 'Por que orquestrar?',
    vidaReal: 'Uma casinha você mesmo cuida. Um condomínio com 500 apartamentos precisa de uma administração: alguém para alocar, consertar, contar e trocar.',
    limite: 'A administração de um condomínio tem gente; a do Kubernetes são programas que agem sozinhos, em segundos, sem pedir licença.',
    conteudo: `
      <p>Rodar um contêiner é fácil. Rodar centenas, em várias máquinas, o tempo todo, é outra história:</p>
      <ul>
        <li><b>Onde</b> roda cada um? Em qual máquina cabe?</li>
        <li><b>Caiu</b> às 3 da manhã: quem sobe outro?</li>
        <li>Chegou a <b>versão nova</b>: como trocar sem tirar o site do ar?</li>
        <li>A <b>Black Friday</b> chegou: como passar de 3 para 30 cópias?</li>
        <li>Como um contêiner <b>acha o outro</b>, se eles mudam de endereço toda hora?</li>
      </ul>
      <p>Um <b>orquestrador</b> responde tudo isso. Você descreve o que quer ("3 cópias desta imagem, acessíveis por este
         nome") e ele faz acontecer, e continua fazendo: se algo foge do combinado, ele corrige.</p>
      <p>O orquestrador que venceu é o <b>Kubernetes</b>. Ele não cria imagens (isso é com o Docker, o Buildah...) e não
         escreve seu código: ele <b>administra</b> contêineres que já existem.</p>`,
  }),

  quiz({
    id: 'n0-quiz-papel-k8s',
    titulo: 'Quiz: o que o Kubernetes faz?',
    vidaReal: 'A administração do condomínio aloca, conserta e conta; ela não fabrica os módulos.',
    limite: 'Alguns serviços de nuvem juntam build e Kubernetes num pacote só, mas são ferramentas diferentes.',
    pergunta: '<p>Qual destas tarefas <b>não</b> é do Kubernetes?</p>',
    alternativas: [
      { texto: 'Recriar um contêiner que caiu.', explicacao: 'Essa é dele: manter o estado desejado.' },
      { texto: 'Distribuir os contêineres entre as máquinas.', explicacao: 'Essa é dele (o scheduler).' },
      { texto: 'Construir a imagem a partir do Dockerfile.', certa: true, explicacao: 'Isso: build de imagem é com Docker, Buildah, Kaniko... O Kubernetes usa a imagem pronta.' },
      { texto: 'Trocar a versão sem tirar o site do ar.', explicacao: 'Essa é dele (o rolling update do Deployment).' },
    ],
  }),

  licao({
    id: 'n0-kubernetes-timoneiro',
    titulo: 'Kubernetes, o timoneiro',
    vidaReal: 'O timoneiro não rema nem constrói o navio: ele mantém o rumo combinado, corrigindo o leme o tempo todo.',
    limite: 'Um timoneiro decide para onde ir; no Kubernetes quem decide o rumo é você (no YAML). Ele só mantém.',
    conteudo: `
      <p><b>Kubernetes</b> vem do grego κυβερνήτης: <i>timoneiro</i>, quem segura o leme. Por isso o logo é um leme de navio
         e os contêineres viraram a metáfora de carga. Muita gente escreve <b>K8s</b>: um K, 8 letras no meio, um s.</p>
      <p>Ele nasceu no Google, inspirado num sistema interno chamado Borg, e virou projeto aberto em 2014. Hoje é cuidado
         pela CNCF (Cloud Native Computing Foundation) e roda em praticamente toda nuvem.</p>
      <h2>A ideia central: estado desejado</h2>
      <p>Você não manda o Kubernetes "subir um contêiner". Você <b>declara</b>: "quero 3 cópias da loja na versão 1.1". O
         Kubernetes compara o que você quer com o que existe e age para os dois ficarem iguais. E fica comparando para sempre.
         Essa ideia (desejado × real, corrige a diferença) aparece em <b>todo</b> o resto da trilha.</p>
      <p>No próximo nível você conhece o condomínio por dentro: a administração, os prédios e os apartamentos.</p>`,
  }),
];
