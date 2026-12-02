// Os 12 níveis da trilha. Cada item resolvido embarca um contêiner no navio, com a cor do nível; com os 12
// lacrados, o navio está carregado. Nível sem itens ainda aparece "em breve" e não segura o desbloqueio do seguinte.
import { NIVEL0 } from './nivel0.js';
import { NIVEL1 } from './nivel1.js';
import { NIVEL2 } from './nivel2.js';
import { NIVEL3 } from './nivel3.js';
import { NIVEL4 } from './nivel4.js';
import { NIVEL5 } from './nivel5.js';
import { NIVEL6 } from './nivel6.js';
import { NIVEL7 } from './nivel7.js';
import { NIVEL8 } from './nivel8.js';
import { NIVEL9 } from './nivel9.js';
import { NIVEL10 } from './nivel10.js';
import { NIVEL11 } from './nivel11.js';
import { QUIZZES } from './quizzes.js';

const nivel = (numero, icone, titulo, descricao, itens = []) => ({ id: `nivel-${numero}`, numero, icone, titulo, descricao, itens });

export const NIVEIS = [
  nivel(0, '📦', 'Contêineres', 'Rode seu primeiro Pod e pratique imagem, contêiner, registry e tags.', NIVEL0),
  nivel(1, '🏛️', 'Cluster, kubectl e Pods', 'Entenda os componentes do cluster, leia manifestos YAML e investigue Pods com kubectl.', NIVEL1),
  nivel(2, '👷', 'ReplicaSet e Deployment', 'Manter réplicas rodando e trocar de versão sem derrubar ninguém.', NIVEL2),
  nivel(3, '📞', 'Services e rede', 'Conecte clientes a Pods com Services, DNS, Ingress e Gateway API.', NIVEL3),
  nivel(4, '📋', 'Configuração e armazenamento', 'ConfigMap, Secret, volumes e StatefulSet.', NIVEL4),
  nivel(5, '🧹', 'Jobs, CronJobs e DaemonSets', 'Execute tarefas pontuais, agende rotinas e rode um agente em cada node.', NIVEL5),
  nivel(6, '🩺', 'Saúde e recursos', 'Probes, requests e limits, OOMKilled, autoscaling e cotas.', NIVEL6),
  nivel(7, '🧭', 'Scheduling e manutenção', 'Escolha onde os Pods rodam e prepare nodes para manutenção com cordon, drain e PDB.', NIVEL7),
  nivel(8, '🔐', 'Segurança', 'Controle permissões com RBAC, tráfego com NetworkPolicy e a execução dos Pods com políticas de segurança.', NIVEL8),
  nivel(9, '🚒', 'Troubleshooting', 'Investigue sintomas e corrija falhas em clusters que chegam com problemas.', NIVEL9),
  nivel(10, '📐', 'Helm, Kustomize e GitOps', 'Empacote aplicações, adapte manifestos e sincronize a configuração do cluster com Git.', NIVEL10),
  nivel(11, '⚓', 'Projetos finais', 'Tudo junto, em etapas: cada etapa parte do que você fez na anterior.', NIVEL11),
];

// Os quizzes (quizzes.js) entram logo depois do item que eles revisam.
for (const q of QUIZZES) {
  const nivel = NIVEIS.find((n) => n.itens.some((i) => i.id === q.depois));
  if (!nivel) throw new Error(`quiz ${q.id}: o item ${q.depois} não existe`);
  nivel.itens.splice(nivel.itens.findIndex((i) => i.id === q.depois) + 1, 0, q);
}

for (const n of NIVEIS) for (const i of n.itens) i.nivel = n.numero;
