// O pacote do inglês: baixado só quando alguém escolhe inglês (src/i18n.js). O português continua sendo a fonte;
// o conteúdo traduzido segue o formato de scripts/textos.mjs, e tests/i18n.test.js confere que está completo.
import nivel0 from './conteudo/nivel0.json';
import nivel1 from './conteudo/nivel1.json';
import nivel2 from './conteudo/nivel2.json';
import nivel3 from './conteudo/nivel3.json';
import nivel4 from './conteudo/nivel4.json';
import nivel5 from './conteudo/nivel5.json';
import nivel6 from './conteudo/nivel6.json';
import nivel7 from './conteudo/nivel7.json';
import nivel8 from './conteudo/nivel8.json';
import nivel9 from './conteudo/nivel9.json';
import nivel10 from './conteudo/nivel10.json';
import nivel11 from './conteudo/nivel11.json';
import troubleshooting from './conteudo/troubleshooting.json';
import quizzes from './conteudo/quizzes.json';
import oficina from './conteudo/oficina.json';
import glossario from './conteudo/glossario.json';
import { REGRAS, STATUS } from './explicacoes.js';
import uiExercicio from './ui-exercicio.js';
import uiPaginas from './ui-paginas.js';
import uiEngajamento from './ui-engajamento.js';
import uiHomelab from './ui-homelab.js';

export const itens = {
  ...nivel0, ...nivel1, ...nivel2, ...nivel3, ...nivel4, ...nivel5, ...nivel6, ...nivel7, ...nivel8, ...nivel9, ...nivel10, ...nivel11, ...troubleshooting, ...quizzes, ...oficina,
  livre: { titulo: 'Free playground', enunciado: '<p>A cluster all to yourself, with 1 control plane and 2 workers. Write YAML, apply it and explore with <code>kubectl</code>. Nothing here is graded.</p>' },
};
// As descrições do kubectl explain (esquema.json, de scripts/explain-ingles.mjs) não entram aqui: são baixadas à parte,
// só na tela do exercício (carregarEsquemaIngles, em src/k8s/esquema.js).
export { glossario };
export const explicacoes = { REGRAS, STATUS };
export const ui = { ...uiExercicio, ...uiPaginas, ...uiEngajamento, ...uiHomelab };

export const niveis = {
  0: { titulo: 'Containers', descricao: 'Run your first Pod and practice using images, containers, registries, and tags.' },
  1: { titulo: 'Cluster, kubectl and Pods', descricao: 'Learn the cluster components, read YAML manifests, and inspect Pods with kubectl.' },
  2: { titulo: 'ReplicaSet and Deployment', descricao: 'Keeping replicas running and switching versions without taking anyone down.' },
  3: { titulo: 'Services and networking', descricao: 'Connect clients to Pods with Services, DNS, Ingress, and Gateway API.' },
  4: { titulo: 'Configuration and storage', descricao: 'ConfigMap, Secret, volumes and StatefulSet.' },
  5: { titulo: 'Jobs, CronJobs and DaemonSets', descricao: 'Run one-off tasks, schedule routines, and run an agent on each node.' },
  6: { titulo: 'Health and resources', descricao: 'Probes, requests and limits, OOMKilled, autoscaling and quotas.' },
  7: { titulo: 'Scheduling and maintenance', descricao: 'Choose where Pods run and prepare nodes for maintenance with cordon, drain, and PDBs.' },
  8: { titulo: 'Security', descricao: 'Manage permissions with RBAC, traffic with NetworkPolicy, and how Pods run with security policies.' },
  9: { titulo: 'Troubleshooting', descricao: 'Investigate symptoms and fix problems in clusters with existing faults.' },
  10: { titulo: 'Helm, Kustomize and GitOps', descricao: 'Package applications, customize manifests, and sync cluster configuration with Git.' },
  11: { titulo: 'Final projects', descricao: 'Everything together, in stages: each stage starts from what you did in the one before.' },
};
