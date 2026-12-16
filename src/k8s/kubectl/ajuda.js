// O --help do kubectl (e o `kubectl help X`, o `kubectl options`): o texto do kubectl v1.37 de verdade, encurtado.
// Cada ajuda tem a descrição, os exemplos mais úteis e o "Usage:" reais; a lista "Options:" sai da tabela de flags
// do simulador (index.js), cruzada com as flags que aquele (sub)comando tem no kubectl real: assim a ajuda nunca
// mostra uma flag que o simulador não entende. Os textos ficam em inglês, como no kubectl.

/** Descrição de cada flag: [valor padrão como o kubectl mostra, descrição]. Uma ajuda pode trocar a de uma flag (`op`). */
const OPCOES = {
  'all-namespaces': ['false', 'If present, list the requested object(s) across all namespaces. Namespace in current context is ignored even if specified with --namespace.'],
  'dry-run': ["'none'", 'Must be "none", "server", or "client". If client strategy, only print the object that would be sent, without sending it. If server strategy, submit server-side request without persisting the resource.'],
  output: ["''", 'Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file).'],
  selector: ["''", "Selector (label query) to filter on, supports '=', '==', '!=', 'in', 'notin'.(e.g. -l key1=value1,key2=value2,key3 in (value3)). Matching objects must satisfy all of the specified label constraints."],
  'field-selector': ["''", "Selector (field query) to filter on, supports '=', '==', and '!='.(e.g. --field-selector key1=value1,key2=value2). The server only supports a limited number of field queries per type."],
  filename: ['[]', 'Filename, directory, or URL to files to use to create the resource'],
  kustomize: ["''", "Process the kustomization directory. This flag can't be used together with -f or -R."],
  recursive: ['false', 'Process the directory used in -f, --filename recursively. Useful when you want to manage related manifests organized within the same directory.'],
  'save-config': ['false', 'If true, the configuration of current object will be saved in its annotation. Otherwise, the annotation will be unchanged. This flag is useful when you want to perform kubectl apply on this object in the future.'],
  validate: ["'strict'", 'Must be one of: strict (or true), warn, ignore (or false). "true" or "strict" will use a schema to validate the input and fail the request if invalid. "warn" will warn about unknown or duplicate fields without blocking the request. "false" or "ignore" will not perform any schema validation.'],
  watch: ['false', 'After listing/getting the requested object, watch for changes.'],
  'no-headers': ['false', "When using the default or custom-column output format, don't print headers (default print headers)."],
  'show-labels': ['false', 'When printing, show all labels as the last column (default hide labels column)'],
  'sort-by': ["''", "If non-empty, sort list types using this field specification.  The field specification is expressed as a JSONPath expression (e.g. '{.metadata.name}'). The field in the API resource specified by this JSONPath expression must be an integer or a string."],
  'label-columns': ['[]', 'Accepts a comma separated list of labels that are going to be presented as columns. Names are case-sensitive. You can also use multiple flag options like -L label1 -L label2...'],
  all: ['false', 'Select all resources, in the namespace of the specified resource types'],
  overwrite: ['false', 'If true, allow labels to be overwritten, otherwise reject label updates that overwrite existing labels.'],
  image: ["''", 'Image name to run.'],
  replicas: ['1', 'Number of replicas to create. Default is 1.'],
  port: ['-1', 'The containerPort that this deployment exposes.'],
  'from-literal': ['[]', 'Specify a key and literal value to insert in configmap (i.e. mykey=somevalue)'],
  'from-file': ['[]', 'Key file can be specified using its file path, in which case file basename will be used as configmap key, or optionally with a key and file path, in which case the given key will be used.  Specifying a directory will iterate each named file in the directory whose basename is a valid configmap key.'],
  tcp: ['[]', "Port pairs can be specified as '<port>:<targetPort>'."],
  clusterip: ["''", "Assign your own ClusterIP or set to 'None' for a 'headless' service (no loadbalancing)."],
  'node-port': ['0', 'Port used to expose the service on each node in a cluster.'],
  'external-name': ["''", 'External name of service'],
  schedule: ["''", 'A schedule in the Cron format the job should be run with.'],
  restart: ["''", "job's restart policy. supported values: OnFailure, Never"],
  from: ["''", 'The name of the resource to create a Job from (only cronjob is supported).'],
  verb: ['[]', 'Verb that applies to the resources contained in the rule'],
  resource: ['[]', 'Resource that the rule applies to'],
  'resource-name': ['[]', 'Resource in the white list that the rule applies to, repeat this flag for multiple items'],
  role: ["''", 'Role this RoleBinding should reference'],
  clusterrole: ["''", 'ClusterRole this RoleBinding should reference'],
  user: ['[]', 'Usernames to bind to the role. The flag can be repeated to add multiple users.'],
  group: ['[]', 'Groups to bind to the role. The flag can be repeated to add multiple groups.'],
  serviceaccount: ['[]', 'Service accounts to bind to the role, in the format <namespace>:<name>. The flag can be repeated to add multiple service accounts.'],
  rule: ['[]', "Rule in format host/path=service:port[,tls=secretname]. Paths containing the leading character '*' are considered pathType=Prefix. tls argument is optional."],
  'default-backend': ["''", 'Default service for backend, in format of svcname:port'],
  class: ["''", 'Ingress Class to be used'],
  annotation: ['[]', 'Annotation to insert in the ingress object, in the format annotation=value'],
  hard: ["''", 'A comma-delimited set of resource=quantity pairs that define a hard limit.'],
  scopes: ["''", 'A comma-delimited set of quota scopes that must all match each object tracked by the quota.'],
  'min-available': ["''", 'The minimum number or percentage of available pods this budget requires.'],
  'max-unavailable': ["''", 'The maximum number or percentage of unavailable pods this budget requires.'],
  type: ["''", 'The type of secret to create'],
  timeout: ['0s', 'The length of time to wait before ending watch, zero means never. Any other values should contain a corresponding time unit (e.g. 1s, 2m, 3h).'],
  force: ['false', 'If true, immediately remove resources from API and bypass graceful deletion. Note that immediate deletion of some resources may result in inconsistency or data loss and requires confirmation.'],
  'grace-period': ['-1', 'Period of time in seconds given to the resource to terminate gracefully. Ignored if negative. Set to 1 for immediate shutdown. Can only be set to 0 when --force is true (force deletion).'],
  name: ["''", 'The name for the newly created object.'],
};

const SAIDA_GET = ["''", 'Output format. One of: (json, yaml, kyaml, name, go-template, go-template-file, template, templatefile, jsonpath, jsonpath-as-json, jsonpath-file, custom-columns, custom-columns-file, wide). See custom columns [https://kubernetes.io/docs/reference/kubectl/#custom-columns], golang template [http://golang.org/pkg/text/template/#pkg-overview] and jsonpath template [https://kubernetes.io/docs/reference/kubectl/jsonpath/].'];
const CRIAR = ['dry-run', 'output', 'save-config', 'validate']; // as flags que todo `kubectl create X` tem

/**
 * As ajudas, pela linha do comando ('create deployment'). `longo`: a descrição (a primeira frase é o resumo da lista
 * "Available Commands"); `flags`: as flags reais daquele comando (sem ela, valem todas as da tabela); `subs`: os
 * subcomandos reais, [nome, resumo]; `op`: descrições próprias de alguma flag.
 */
const AJUDAS = {
  get: {
    longo: `Display one or many resources.

 Prints a table of the most important information about the specified resources. You can filter the list using a label selector and the --selector flag. If the desired resource type is namespaced you will only see results in the current namespace unless you pass --all-namespaces.

Use "kubectl api-resources" for a complete list of supported resources.`,
    exemplos: `  # List all pods in ps output format
  kubectl get pods

  # List all pods in ps output format with more information (such as node name)
  kubectl get pods -o wide

  # List a single replication controller with specified NAME in ps output format
  kubectl get replicationcontroller web

  # List deployments in JSON output format, in the "v1" version of the "apps" API group
  kubectl get deployments.v1.apps -o json

  # List a pod identified by type and name specified in "pod.yaml" in JSON output format
  kubectl get -f pod.yaml -o json

  # Return only the phase value of the specified pod
  kubectl get -o template pod/web-pod-13je7 --template={{.status.phase}}

  # List resource information in custom columns
  kubectl get pod test-pod -o custom-columns=CONTAINER:.spec.containers[0].name,IMAGE:.spec.containers[0].image

  # List all replication controllers and services together in ps output format
  kubectl get rc,services

  # List one or more resources by their type and names
  kubectl get rc/web service/frontend pods/web-pod-13je7`,
    uso: 'kubectl get [(-o|--output=)json|yaml|name|go-template|go-template-file|template|templatefile|jsonpath|jsonpath-as-json|jsonpath-file|custom-columns|custom-columns-file|wide] (TYPE[.VERSION][.GROUP] [NAME | -l label] | TYPE[.VERSION][.GROUP]/NAME ...) [flags] [options]',
    op: { output: SAIDA_GET, filename: ['[]', 'Filename, directory, or URL to files identifying the resource to get from a server.'] },
  },
  describe: {
    longo: `Show details of a specific resource or group of resources.

 Print a detailed description of the selected resources, including related resources such as events or controllers. You may select a single object by name, all objects of that type, provide a name prefix, or label selector.

Use "kubectl api-resources" for a complete list of supported resources.`,
    exemplos: `  # Describe a node
  kubectl describe nodes kubernetes-node-emt8.c.myproject.internal

  # Describe a pod
  kubectl describe pods/nginx

  # Describe a pod identified by type and name in "pod.json"
  kubectl describe -f pod.json

  # Describe all pods
  kubectl describe pods

  # Describe pods by label name=myLabel
  kubectl describe pods -l name=myLabel

  # Describe all pods managed by the 'frontend' replication controller
  kubectl describe pods frontend`,
    uso: 'kubectl describe (-f FILENAME | TYPE [NAME_PREFIX | -l label] | TYPE/NAME) [options]',
    op: { 'show-events': ['true', 'If true, display events related to the described object.'] },
  },
  apply: {
    longo: `Apply a configuration to a resource by file name or stdin. The resource name must be specified. This resource will be created if it doesn't exist yet. To use 'apply', always create the resource initially with either 'apply' or 'create --save-config'.

 JSON and YAML formats are accepted.`,
    exemplos: `  # Apply the configuration in pod.json to a pod
  kubectl apply -f ./pod.json

  # Apply resources from a directory containing kustomization.yaml - e.g. dir/kustomization.yaml
  kubectl apply -k dir/

  # Apply the JSON passed into stdin to a pod
  cat pod.json | kubectl apply -f -

  # Apply the configuration from all files that end with '.json'
  kubectl apply -f '*.json'`,
    uso: 'kubectl apply (-f FILENAME | -k DIRECTORY) [options]',
    op: { filename: ['[]', 'The files that contain the configurations to apply.'], 'server-side': ['false', 'If true, apply runs in the server instead of the client.'] },
  },
  create: {
    longo: `Create a resource from a file or from stdin.

 JSON and YAML formats are accepted.`,
    exemplos: `  # Create a pod using the data in pod.json
  kubectl create -f ./pod.json

  # Create a pod based on the JSON passed into stdin
  cat pod.json | kubectl create -f -

  # Edit the data in registry.yaml in JSON then create the resource using the edited data
  kubectl create -f registry.yaml --edit -o json`,
    uso: 'kubectl create -f FILENAME [options]',
    flags: ['filename', 'kustomize', 'recursive', 'selector', ...CRIAR],
    subs: [
      ['clusterrole', 'Create a cluster role'],
      ['clusterrolebinding', 'Create a cluster role binding for a particular cluster role'],
      ['configmap', 'Create a config map from a local file, directory or literal value'],
      ['cronjob', 'Create a cron job with the specified name'],
      ['deployment', 'Create a deployment with the specified name'],
      ['ingress', 'Create an ingress with the specified name'],
      ['job', 'Create a job with the specified name'],
      ['namespace', 'Create a namespace with the specified name'],
      ['poddisruptionbudget', 'Create a pod disruption budget with the specified name'],
      ['priorityclass', 'Create a priority class with the specified name'],
      ['quota', 'Create a quota with the specified name'],
      ['role', 'Create a role with single rule'],
      ['rolebinding', 'Create a role binding for a particular role or cluster role'],
      ['secret', 'Create a secret using a specified subcommand'],
      ['service', 'Create a service using a specified subcommand'],
      ['serviceaccount', 'Create a service account with the specified name'],
      ['token', 'Request a service account token'],
    ],
  },
  'create deployment': {
    longo: 'Create a deployment with the specified name.',
    exemplos: `  # Create a deployment named my-dep that runs the busybox image
  kubectl create deployment my-dep --image=busybox

  # Create a deployment with a command
  kubectl create deployment my-dep --image=busybox -- date

  # Create a deployment named my-dep that runs the nginx image with 3 replicas
  kubectl create deployment my-dep --image=nginx --replicas=3

  # Create a deployment named my-dep that runs the busybox image and expose port 5701
  kubectl create deployment my-dep --image=busybox --port=5701

  # Create a deployment named my-dep that runs multiple containers
  kubectl create deployment my-dep --image=busybox:latest --image=ubuntu:latest --image=nginx`,
    uso: 'kubectl create deployment NAME --image=image -- [COMMAND] [args...] [options]',
    flags: ['image', 'port', 'replicas', ...CRIAR],
    op: { image: ['[]', 'Image names to run. A deployment can have multiple images set for multi-container pod.'] },
  },
  'create service': {
    longo: 'Create a service using a specified subcommand.',
    uso: 'kubectl create service [flags] [options]',
    flags: [],
    subs: [
      ['clusterip', 'Create a ClusterIP service'],
      ['externalname', 'Create an ExternalName service'],
      ['loadbalancer', 'Create a LoadBalancer service'],
      ['nodeport', 'Create a NodePort service'],
    ],
  },
  'create service clusterip': {
    longo: 'Create a ClusterIP service with the specified name.',
    exemplos: `  # Create a new ClusterIP service named my-cs
  kubectl create service clusterip my-cs --tcp=5678:8080

  # Create a new ClusterIP service named my-cs (in headless mode)
  kubectl create service clusterip my-cs --clusterip="None"`,
    uso: 'kubectl create service clusterip NAME [--tcp=<port>:<targetPort>] [--dry-run=server|client|none] [options]',
    flags: ['clusterip', 'tcp', ...CRIAR],
  },
  'create service nodeport': {
    longo: 'Create a NodePort service with the specified name.',
    exemplos: `  # Create a new NodePort service named my-ns
  kubectl create service nodeport my-ns --tcp=5678:8080`,
    uso: 'kubectl create service nodeport NAME [--tcp=port:targetPort] [--dry-run=server|client|none] [options]',
    flags: ['node-port', 'tcp', ...CRIAR],
  },
  'create service loadbalancer': {
    longo: 'Create a LoadBalancer service with the specified name.',
    exemplos: `  # Create a new LoadBalancer service named my-lbs
  kubectl create service loadbalancer my-lbs --tcp=5678:8080`,
    uso: 'kubectl create service loadbalancer NAME [--tcp=port:targetPort] [--dry-run=server|client|none] [options]',
    flags: ['tcp', ...CRIAR],
  },
  'create service externalname': {
    longo: `Create an ExternalName service with the specified name.

 ExternalName service references to an external DNS address instead of only pods, which will allow application authors to reference services that exist off platform, on other clusters, or locally.`,
    exemplos: `  # Create a new ExternalName service named my-ns
  kubectl create service externalname my-ns --external-name bar.com`,
    uso: 'kubectl create service externalname NAME --external-name external.name [--dry-run=server|client|none] [options]',
    flags: ['external-name', 'tcp', ...CRIAR],
  },
  'create configmap': {
    longo: `Create a config map based on a file, directory, or specified literal value.

 A single config map may package one or more key/value pairs.

 When creating a config map based on a file, the key will default to the basename of the file, and the value will default to the file content.  If the basename is an invalid key, you may specify an alternate key.`,
    exemplos: `  # Create a new config map named my-config based on folder bar
  kubectl create configmap my-config --from-file=path/to/bar

  # Create a new config map named my-config with specified keys instead of file basenames on disk
  kubectl create configmap my-config --from-file=key1=/path/to/bar/file1.txt --from-file=key2=/path/to/bar/file2.txt

  # Create a new config map named my-config with key1=config1 and key2=config2
  kubectl create configmap my-config --from-literal=key1=config1 --from-literal=key2=config2`,
    uso: 'kubectl create configmap NAME [--from-file=[key=]source] [--from-literal=key1=value1] [--dry-run=server|client|none] [options]',
    flags: ['from-file', 'from-literal', ...CRIAR],
  },
  'create secret': {
    longo: `Create a secret with specified type.

 A docker-registry type secret is for accessing a container registry.

 A generic type secret indicate an Opaque secret type.

 A tls type secret holds TLS certificate and its associated key.`,
    uso: 'kubectl create secret (docker-registry | generic | tls) [options]',
    flags: [],
    subs: [
      ['docker-registry', 'Create a secret for use with a Docker registry'],
      ['generic', 'Create a secret from a local file, directory, or literal value'],
      ['tls', 'Create a TLS secret'],
    ],
  },
  'create secret generic': {
    longo: `Create a secret based on a file, directory, or specified literal value.

 A single secret may package one or more key/value pairs.

 When creating a secret based on a file, the key will default to the basename of the file, and the value will default to the file content. If the basename is an invalid key or you wish to chose your own, you may specify an alternate key.`,
    exemplos: `  # Create a new secret named my-secret with keys for each file in folder bar
  kubectl create secret generic my-secret --from-file=path/to/bar

  # Create a new secret named my-secret with specified keys instead of names on disk
  kubectl create secret generic my-secret --from-file=ssh-privatekey=path/to/id_rsa --from-file=ssh-publickey=path/to/id_rsa.pub

  # Create a new secret named my-secret with key1=supersecret and key2=topsecret
  kubectl create secret generic my-secret --from-literal=key1=supersecret --from-literal=key2=topsecret`,
    uso: 'kubectl create secret generic NAME [--type=string] [--from-file=[key=]source] [--from-literal=key1=value1] [--dry-run=server|client|none] [options]',
    flags: ['from-file', 'from-literal', 'type', ...CRIAR],
    op: { 'from-literal': ['[]', 'Specify a key and literal value to insert in secret (i.e. mykey=somevalue)'] },
  },
  'create namespace': {
    longo: 'Create a namespace with the specified name.',
    exemplos: `  # Create a new namespace named my-namespace
  kubectl create namespace my-namespace`,
    uso: 'kubectl create namespace NAME [--dry-run=server|client|none] [options]',
    flags: CRIAR,
  },
  'create job': {
    longo: 'Create a job with the specified name.',
    exemplos: `  # Create a job
  kubectl create job my-job --image=busybox

  # Create a job with a command
  kubectl create job my-job --image=busybox -- date

  # Create a job from a cron job named "a-cronjob"
  kubectl create job test-job --from=cronjob/a-cronjob`,
    uso: 'kubectl create job NAME --image=image [--from=cronjob/name] -- [COMMAND] [args...] [options]',
    flags: ['image', 'from', ...CRIAR],
  },
  'create cronjob': {
    longo: 'Create a cron job with the specified name.',
    exemplos: `  # Create a cron job
  kubectl create cronjob my-job --image=busybox --schedule="*/1 * * * *"

  # Create a cron job with a command
  kubectl create cronjob my-job --image=busybox --schedule="*/1 * * * *" -- date`,
    uso: 'kubectl create cronjob NAME --image=image --schedule=\'0/5 * * * ?\' -- [COMMAND] [args...] [flags] [options]',
    flags: ['image', 'schedule', 'restart', ...CRIAR],
  },
  'create role': {
    longo: 'Create a role with single rule.',
    exemplos: `  # Create a role named "pod-reader" that allows user to perform "get", "watch" and "list" on pods
  kubectl create role pod-reader --verb=get --verb=list --verb=watch --resource=pods

  # Create a role named "pod-reader" with ResourceName specified
  kubectl create role pod-reader --verb=get --resource=pods --resource-name=readablepod --resource-name=anotherpod

  # Create a role named "foo" with API Group specified
  kubectl create role foo --verb=get,list,watch --resource=rs.apps

  # Create a role named "foo" with SubResource specified
  kubectl create role foo --verb=get,list,watch --resource=pods,pods/status`,
    uso: 'kubectl create role NAME --verb=verb --resource=resource.group/subresource [--resource-name=resourcename] [--dry-run=server|client|none] [options]',
    flags: ['verb', 'resource', 'resource-name', ...CRIAR],
  },
  'create clusterrole': {
    longo: 'Create a cluster role.',
    exemplos: `  # Create a cluster role named "pod-reader" that allows user to perform "get", "watch" and "list" on pods
  kubectl create clusterrole pod-reader --verb=get,list,watch --resource=pods

  # Create a cluster role named "pod-reader" with ResourceName specified
  kubectl create clusterrole pod-reader --verb=get --resource=pods --resource-name=readablepod --resource-name=anotherpod

  # Create a cluster role named "foo" with API Group specified
  kubectl create clusterrole foo --verb=get,list,watch --resource=rs.apps`,
    uso: 'kubectl create clusterrole NAME --verb=verb --resource=resource.group [--resource-name=resourcename] [--dry-run=server|client|none] [options]',
    flags: ['verb', 'resource', 'resource-name', ...CRIAR],
  },
  'create rolebinding': {
    longo: 'Create a role binding for a particular role or cluster role.',
    exemplos: `  # Create a role binding for user1, user2, and group1 using the admin cluster role
  kubectl create rolebinding admin --clusterrole=admin --user=user1 --user=user2 --group=group1

  # Create a role binding for service account monitoring:sa-dev using the admin role
  kubectl create rolebinding admin-binding --role=admin --serviceaccount=monitoring:sa-dev`,
    uso: 'kubectl create rolebinding NAME --clusterrole=NAME|--role=NAME [--user=username] [--group=groupname] [--serviceaccount=namespace:serviceaccountname] [--dry-run=server|client|none] [options]',
    flags: ['role', 'clusterrole', 'user', 'group', 'serviceaccount', ...CRIAR],
  },
  'create clusterrolebinding': {
    longo: 'Create a cluster role binding for a particular cluster role.',
    exemplos: `  # Create a cluster role binding for user1, user2, and group1 using the cluster-admin cluster role
  kubectl create clusterrolebinding cluster-admin --clusterrole=cluster-admin --user=user1 --user=user2 --group=group1`,
    uso: 'kubectl create clusterrolebinding NAME --clusterrole=NAME [--user=username] [--group=groupname] [--serviceaccount=namespace:serviceaccountname] [--dry-run=server|client|none] [options]',
    flags: ['clusterrole', 'user', 'group', 'serviceaccount', ...CRIAR],
    op: {
      clusterrole: ["''", 'ClusterRole this ClusterRoleBinding should reference'],
      user: ['[]', 'Usernames to bind to the clusterrole. The flag can be repeated to add multiple users.'],
      group: ['[]', 'Groups to bind to the clusterrole. The flag can be repeated to add multiple groups.'],
      serviceaccount: ['[]', 'Service accounts to bind to the clusterrole, in the format <namespace>:<name>. The flag can be repeated to add multiple service accounts.'],
    },
  },
  'create serviceaccount': {
    longo: 'Create a service account with the specified name.',
    exemplos: `  # Create a new service account named my-service-account
  kubectl create serviceaccount my-service-account`,
    uso: 'kubectl create serviceaccount NAME [--dry-run=server|client|none] [options]',
    flags: CRIAR,
  },
  'create ingress': {
    longo: `Create an ingress with the specified name.`,
    exemplos: `  # Create a single ingress called 'simple' that directs requests to foo.com/bar to svc
  # svc1:8080 with a TLS secret "my-cert"
  kubectl create ingress simple --rule="foo.com/bar=svc1:8080,tls=my-cert"

  # Create a catch all ingress of "/path" pointing to service svc:port and Ingress Class as "otheringress"
  kubectl create ingress catch-all --class=otheringress --rule="/path=svc:port"

  # Create an ingress with two annotations: ingress.annotation1 and ingress.annotations2
  kubectl create ingress annotated --class=default --rule="foo.com/bar=svc:port" \\
  --annotation ingress.annotation1=foo \\
  --annotation ingress.annotation2=bla

  # Create an ingress with a default backend
  kubectl create ingress ingdefault --class=default \\
  --default-backend=defaultsvc:http \\
  --rule="foo.com/*=svc:8080,tls=secret1" --dry-run=client -o yaml`,
    uso: 'kubectl create ingress NAME --rule=host/path=service:port[,tls[=secret]]  [options]',
    flags: ['rule', 'default-backend', 'class', 'annotation', ...CRIAR],
  },
  'create quota': {
    longo: 'Create a resource quota with the specified name, hard limits, and optional scopes.',
    exemplos: `  # Create a new resource quota named my-quota
  kubectl create quota my-quota --hard=cpu=1,memory=1G,pods=2,services=3,replicationcontrollers=2,resourcequotas=1,secrets=5,persistentvolumeclaims=10

  # Create a new resource quota named best-effort
  kubectl create quota best-effort --hard=pods=100 --scopes=BestEffort`,
    uso: 'kubectl create quota NAME [--hard=key1=value1,key2=value2] [--scopes=Scope1,Scope2] [--dry-run=server|client|none] [options]',
    flags: ['hard', 'scopes', ...CRIAR],
  },
  'create poddisruptionbudget': {
    longo: `Create a pod disruption budget with the specified name, selector, and desired minimum available pods.`,
    exemplos: `  # Create a pod disruption budget named my-pdb that will select all pods with the app=rails label
  # and require at least one of them being available at any point in time
  kubectl create poddisruptionbudget my-pdb --selector=app=rails --min-available=1

  # Create a pod disruption budget named my-pdb that will select all pods with the app=nginx label
  # and require at least half of the pods selected to be available at any point in time
  kubectl create pdb my-pdb --selector=app=nginx --min-available=50%`,
    uso: 'kubectl create poddisruptionbudget NAME --selector=SELECTOR --min-available=N [--dry-run=server|client|none] [options]',
    flags: ['min-available', 'max-unavailable', 'selector', ...CRIAR],
    op: { selector: ["''", 'A label selector to use for this budget. Only equality-based selector requirements are supported.'] },
  },
  'create priorityclass': {
    longo: 'Create a priority class with the specified name, value, globalDefault and description.',
    exemplos: `  # Create a priority class named high-priority
  kubectl create priorityclass high-priority --value=1000 --description="high priority"`,
    uso: 'kubectl create priorityclass NAME --value=VALUE --global-default=BOOL [--dry-run=server|client|none] [options]',
    flags: CRIAR,
  },
  'create token': {
    longo: 'Request a service account token.',
    exemplos: `  # Request a token to authenticate to the kube-apiserver as the service account "myapp" in the current namespace
  kubectl create token myapp

  # Request a token for a service account in a custom namespace
  kubectl create token myapp --namespace myns`,
    uso: 'kubectl create token SERVICE_ACCOUNT_NAME [options]',
    flags: ['output'],
  },
  run: {
    longo: 'Create and run a particular image in a pod.',
    exemplos: `  # Start a nginx pod
  kubectl run nginx --image=nginx

  # Start a hazelcast pod and let the container expose port 5701
  kubectl run hazelcast --image=hazelcast/hazelcast --port=5701

  # Start a hazelcast pod and set environment variables "DNS_DOMAIN=cluster" and "POD_NAMESPACE=default" in the container
  kubectl run hazelcast --image=hazelcast/hazelcast --env="DNS_DOMAIN=cluster" --env="POD_NAMESPACE=default"

  # Start a hazelcast pod and set labels "app=hazelcast" and "env=prod" in the container
  kubectl run hazelcast --image=hazelcast/hazelcast --labels="app=hazelcast,env=prod"

  # Dry run; print the corresponding API objects without creating them
  kubectl run nginx --image=nginx --dry-run=client

  # Start a busybox pod and keep it in the foreground, don't restart it if it exits
  kubectl run -i -t busybox --image=busybox --restart=Never

  # Start the nginx pod using the default command, but use custom arguments (arg1 .. argN) for that command
  kubectl run nginx --image=nginx -- <arg1> <arg2> ... <argN>

  # Start the nginx pod using a different command and custom arguments
  kubectl run nginx --image=nginx --command -- <cmd> <arg1> ... <argN>`,
    uso: 'kubectl run NAME --image=image [--env="key=value"] [--port=port] [--dry-run=server|client] [--overrides=inline-json] [--command] -- [COMMAND] [args...] [options]',
    op: {
      image: ["''", 'The image for the container to run.'],
      port: ["''", 'The port that this container exposes.'],
      labels: ["''", 'Comma separated labels to apply to the pod. Will override previous values.'],
      env: ['[]', 'Environment variables to set in the container.'],
      restart: ["'Always'", 'The restart policy for this Pod.  Legal values [Always, OnFailure, Never].'],
      command: ['false', "If true and extra arguments are present, use them as the 'command' field in the container, rather than the 'args' field which is the default."],
      rm: ['false', "If true, delete the pod after it exits.  Only valid when attaching to the container, e.g. with '--attach' or with '-i/--stdin'."],
      stdin: ['false', 'Keep stdin open on the container in the pod, even if nothing is attached.'],
      tty: ['false', 'Allocate a TTY for the container in the pod.'],
      attach: ['false', "If true, wait for the Pod to start running, and then attach to the Pod as if 'kubectl attach ...' were called.  Default false, unless '-i/--stdin' is set, in which case the default is true. With '--restart=Never' the exit code of the container process is returned."],
      'image-pull-policy': ["''", 'The image pull policy for the container.  If left empty, this value will not be specified by the client and defaulted by the server.'],
      overrides: ["''", 'An inline JSON override for the generated object. If this is non-empty, it is used to override the generated object. Requires that the object supply a valid apiVersion field.'],
    },
  },
  delete: {
    longo: `Delete resources by file names, stdin, resources and names, or by resources and label selector.

 JSON and YAML formats are accepted. Only one type of argument may be specified: file names, resources and names, or resources and label selector.

 Note that the delete command does NOT do resource version checks, so if someone submits an update to a resource right when you submit a delete, their update will be lost along with the rest of the resource.`,
    exemplos: `  # Delete a pod using the type and name specified in pod.json
  kubectl delete -f ./pod.json

  # Delete resources from a directory containing kustomization.yaml - e.g. dir/kustomization.yaml
  kubectl delete -k dir

  # Delete pods and services with same names "baz" and "foo"
  kubectl delete pod,service baz foo

  # Delete pods and services with label name=myLabel
  kubectl delete pods,services -l name=myLabel

  # Delete a pod with minimal delay
  kubectl delete pod foo --now

  # Force delete a pod on a dead node
  kubectl delete pod foo --force

  # Delete all pods
  kubectl delete pods --all`,
    uso: 'kubectl delete ([-f FILENAME] | [-k DIRECTORY] | TYPE [(NAME | -l label | --all)]) [options]',
    op: {
      filename: ['[]', 'containing the resource to delete.'],
      all: ['false', 'Delete all resources, in the namespace of the specified resource types.'],
      wait: ['true', 'If true, wait for resources to be gone before returning. This waits for finalizers.'],
      cascade: ["'background'", 'Must be "background", "orphan", or "foreground". Selects the deletion cascading strategy for the dependents (e.g. Pods created by a ReplicationController). Defaults to background.'],
      now: ['false', 'If true, resources are signaled for immediate shutdown (same as --grace-period=1).'],
      'ignore-not-found': ['false', 'Treat "resource not found" as a successful delete. Defaults to "true" when --all is specified.'],
    },
  },
  logs: {
    longo: 'Print the logs for a container in a pod or specified resource. If the pod has only one container, the container name is optional.',
    exemplos: `  # Return snapshot logs from pod nginx with only one container
  kubectl logs nginx

  # Return snapshot logs from pod nginx, prefixing each line with the source pod and container name
  kubectl logs nginx --prefix

  # Return snapshot logs from pod nginx with multi containers
  kubectl logs nginx --all-containers=true

  # Return snapshot logs from all pods in the deployment nginx
  kubectl logs deployment/nginx --all-pods=true

  # Return snapshot logs from all containers in pods defined by label app=nginx
  kubectl logs -l app=nginx --all-containers=true

  # Return snapshot of previous terminated ruby container logs from pod web-1
  kubectl logs -p -c ruby web-1

  # Begin streaming the logs of the ruby container in pod web-1
  kubectl logs -f -c ruby web-1

  # Display only the most recent 20 lines of output in pod nginx
  kubectl logs --tail=20 nginx

  # Show all logs from pod nginx written in the last hour
  kubectl logs --since=1h nginx

  # Return snapshot logs from first container of a job named hello
  kubectl logs job/hello`,
    uso: 'kubectl logs [-f] [-p] (POD | TYPE/NAME) [-c CONTAINER] [options]',
    op: {
      container: ["''", 'Print the logs of this container'],
      previous: ['false', 'If true, print the logs for the previous instance of the container in a pod if it exists.'],
      follow: ['false', 'Specify if the logs should be streamed.'],
      tail: ['-1', 'Lines of recent log file to display. Defaults to -1 with no selector, showing all log lines otherwise 10, if a selector is provided.'],
      timestamps: ['false', 'Include timestamps on each line in the log output'],
      'all-containers': ['false', "Get all containers' logs in the pod(s)."],
      prefix: ['false', 'Prefix each log line with the log source (pod name and container name)'],
      since: ['0s', 'Only return logs newer than a relative duration like 5s, 2m, or 3h. Defaults to all logs. Only one of since-time / since may be used.'],
      'since-time': ["''", 'Only return logs after a specific date (RFC3339). Defaults to all logs. Only one of since-time / since may be used.'],
    },
  },
  exec: {
    longo: 'Execute a command in a container.',
    exemplos: `  # Get output from running the 'date' command from pod mypod, using the first container by default
  kubectl exec mypod -- date

  # Get output from running the 'date' command in ruby-container from pod mypod
  kubectl exec mypod -c ruby-container -- date

  # Switch to raw terminal mode; sends stdin to 'bash' in ruby-container from pod mypod
  # and sends stdout/stderr from 'bash' back to the client
  kubectl exec mypod -c ruby-container -i -t -- bash -il

  # Get output from running 'date' command from the first pod of the deployment mydeployment, using the first container by default
  kubectl exec deploy/mydeployment -- date

  # Get output from running 'date' command from the first pod of the service myservice, using the first container by default
  kubectl exec svc/myservice -- date`,
    uso: 'kubectl exec (POD | TYPE/NAME) [-c CONTAINER] [flags] -- COMMAND [args...] [options]',
    op: {
      container: ["''", 'Container name. If omitted, use the kubectl.kubernetes.io/default-container annotation for selecting the container to be attached or the first container in the pod will be chosen'],
      stdin: ['false', 'Pass stdin to the container'],
      tty: ['false', 'Stdin is a TTY'],
      quiet: ['false', 'Only print output from the remote session'],
    },
  },
  scale: {
    longo: `Set a new size for a deployment, replica set, replication controller, or stateful set.

 Scale also allows users to specify one or more preconditions for the scale action.

 If --current-replicas or --resource-version is specified, it is validated before the scale is attempted, and it is guaranteed that the precondition holds true when the scale is sent to the server.`,
    exemplos: `  # Scale a replica set named 'foo' to 3
  kubectl scale --replicas=3 rs/foo

  # Scale a resource identified by type and name specified in "foo.yaml" to 3
  kubectl scale --replicas=3 -f foo.yaml

  # If the deployment named mysql's current size is 2, scale mysql to 3
  kubectl scale --current-replicas=2 --replicas=3 deployment/mysql

  # Scale multiple replication controllers
  kubectl scale --replicas=5 rc/example1 rc/example2 rc/example3

  # Scale stateful set named 'web' to 3
  kubectl scale --replicas=3 statefulset/web`,
    uso: 'kubectl scale [--resource-version=version] [--current-replicas=count] --replicas=COUNT (-f FILENAME | TYPE NAME) [options]',
    op: {
      replicas: ['0', 'The new desired number of replicas. Required.'],
      'current-replicas': ['-1', 'Precondition for current size. Requires that the current size of the resource match this value in order to scale. -1 (default) for no condition.'],
    },
  },
  rollout: {
    longo: `Manage the rollout of one or many resources.

 Valid resource types include:

  *  deployments
  *  daemonsets
  *  statefulsets`,
    exemplos: `  # Rollback to the previous deployment
  kubectl rollout undo deployment/abc

  # Check the rollout status of a daemonset
  kubectl rollout status daemonset/foo

  # Restart a deployment
  kubectl rollout restart deployment/abc

  # Restart deployments with the 'app=nginx' label
  kubectl rollout restart deployment --selector=app=nginx`,
    uso: 'kubectl rollout SUBCOMMAND [options]',
    flags: [],
    subs: [
      ['history', 'View rollout history'],
      ['pause', 'Mark the provided resource as paused'],
      ['restart', 'Restart a resource'],
      ['resume', 'Resume a paused resource'],
      ['status', 'Show the status of the rollout'],
      ['undo', 'Undo a previous rollout'],
    ],
  },
  'rollout status': {
    longo: `Show the status of the rollout.

 By default 'rollout status' will watch the status of the latest rollout until it's done. If you don't want to wait for the rollout to finish then you can use --watch=false. Note that if a new rollout starts in-between, then 'rollout status' will continue watching the latest revision. If you want to pin to a specific revision and abort if it is rolled over by another revision, use --revision=N where N is the revision you need to watch for.`,
    exemplos: `  # Watch the rollout status of a deployment
  kubectl rollout status deployment/nginx`,
    uso: 'kubectl rollout status (TYPE NAME | TYPE/NAME) [flags] [options]',
    flags: ['revision', 'timeout', 'watch'],
    op: {
      revision: ['0', 'Pin to a specific revision for showing its status. Defaults to 0 (last revision).'],
      watch: ['true', "Watch the status of the rollout until it's done."],
    },
  },
  'rollout history': {
    longo: 'View previous rollout revisions and configurations.',
    exemplos: `  # View the rollout history of a deployment
  kubectl rollout history deployment/abc

  # View the details of daemonset revision 3
  kubectl rollout history daemonset/abc --revision=3`,
    uso: 'kubectl rollout history (TYPE NAME | TYPE/NAME) [flags] [options]',
    flags: ['revision'],
    op: { revision: ['0', 'See the details, including podTemplate of the revision specified'] },
  },
  'rollout undo': {
    longo: 'Roll back to a previous rollout.',
    exemplos: `  # Roll back to the previous deployment
  kubectl rollout undo deployment/abc

  # Roll back to daemonset revision 3
  kubectl rollout undo daemonset/abc --to-revision=3`,
    uso: 'kubectl rollout undo (TYPE NAME | TYPE/NAME) [flags] [options]',
    flags: ['to-revision'],
    op: { 'to-revision': ['0', 'The revision to rollback to. Default to 0 (last revision).'] },
  },
  'rollout restart': {
    longo: `Restart a resource.

        Resource rollout will be restarted.`,
    exemplos: `  # Restart all deployments in the test-namespace namespace
  kubectl rollout restart deployment -n test-namespace

  # Restart a deployment
  kubectl rollout restart deployment/nginx

  # Restart a daemon set
  kubectl rollout restart daemonset/abc`,
    uso: 'kubectl rollout restart RESOURCE [options]',
    flags: [],
  },
  'rollout pause': {
    longo: `Mark the provided resource as paused.

 Paused resources will not be reconciled by a controller. Use "kubectl rollout resume" to resume a paused resource. Currently only deployments support being paused.`,
    exemplos: `  # Mark the nginx deployment as paused
  # Any current state of the deployment will continue its function; new updates
  # to the deployment will not have an effect as long as the deployment is paused
  kubectl rollout pause deployment/nginx`,
    uso: 'kubectl rollout pause RESOURCE [options]',
    flags: [],
  },
  'rollout resume': {
    longo: `Resume a paused resource.

 Paused resources will not be reconciled by a controller. By resuming a resource, we allow it to be reconciled again. Currently only deployments support being resumed.`,
    exemplos: `  # Resume an already paused deployment
  kubectl rollout resume deployment/nginx`,
    uso: 'kubectl rollout resume RESOURCE [options]',
    flags: [],
  },
  set: {
    longo: `Configure application resources.

 These commands help you make changes to existing application resources.`,
    uso: 'kubectl set SUBCOMMAND [options]',
    flags: [],
    subs: [
      ['env', 'Update environment variables on a pod template'],
      ['image', 'Update the image of a pod template'],
      ['resources', 'Update resource requests/limits on objects with pod templates'],
      ['selector', 'Set the selector on a resource'],
      ['serviceaccount', 'Update the service account of a resource'],
      ['subject', 'Update the user, group, or service account in a role binding or cluster role binding'],
    ],
  },
  'set image': {
    longo: `Update existing container image(s) of resources.

 Possible resources include (case insensitive):

        pod (po), replicationcontroller (rc), deployment (deploy), daemonset (ds), statefulset (sts), cronjob (cj), replicaset (rs)`,
    exemplos: `  # Set a deployment's nginx container image to 'nginx:1.9.1', and its busybox container image to 'busybox'
  kubectl set image deployment/nginx busybox=busybox nginx=nginx:1.9.1

  # Update all deployments' and rc's nginx container's image to 'nginx:1.9.1'
  kubectl set image deployments,rc nginx=nginx:1.9.1 --all

  # Update image of all containers of daemonset abc to 'nginx:1.9.1'
  kubectl set image daemonset abc *=nginx:1.9.1

  # Print result (in yaml format) of updating nginx container image from local file, without hitting the server
  kubectl set image -f path/to/file.yaml nginx=nginx:1.9.1 --local -o yaml`,
    uso: 'kubectl set image (-f FILENAME | TYPE NAME) CONTAINER_NAME_1=CONTAINER_IMAGE_1 ... CONTAINER_NAME_N=CONTAINER_IMAGE_N [options]',
    flags: ['all', 'dry-run', 'output', 'selector'],
    op: { all: ['false', "Select all resources, in the namespace of the specified resource types"] },
  },
  'set env': {
    longo: `Update environment variables on a pod template.

 List environment variable definitions in one or more pods, pod templates. Add, update, or remove container environment variable definitions in one or more pod templates (within replication controllers or deployment configurations). View or modify the environment variable definitions on all containers in the specified pods or pod templates, or just those that match a wildcard.

 If "--env -" is passed, environment variables can be read from STDIN using the standard env syntax.`,
    exemplos: `  # Update deployment 'registry' with a new environment variable
  kubectl set env deployment/registry STORAGE_DIR=/local

  # List the environment variables defined on a deployments 'sample-build'
  kubectl set env deployment/sample-build --list

  # List the environment variables defined on all pods
  kubectl set env pods --all --list

  # Import environment from a secret
  kubectl set env --from=secret/mysecret deployment/myapp

  # Import environment from a config map with a prefix
  kubectl set env --from=configmap/myconfigmap --prefix=MYSQL_ deployment/myapp

  # Import specific keys from a config map
  kubectl set env --keys=my-example-key --from=configmap/myconfigmap deployment/myapp

  # Remove the environment variable ENV from container 'c1' in all deployment configs
  kubectl set env deployments --all --containers="c1" ENV-`,
    uso: 'kubectl set env RESOURCE/NAME KEY_1=VAL_1 ... KEY_N=VAL_N [options]',
    flags: ['all', 'containers', 'dry-run', 'env', 'from', 'keys', 'list', 'output', 'overwrite', 'prefix', 'resolve', 'selector'],
    op: {
      containers: ["'*'", 'The names of containers in the selected pod templates to change - may use wildcards'],
      env: ['[]', 'Specify a key-value pair for an environment variable to set into each container.'],
      from: ["''", 'The name of a resource from which to inject environment variables'],
      keys: ['[]', 'Comma-separated list of keys to import from specified resource'],
      list: ['false', 'If true, display the environment and any changes in the standard format. this flag will removed when we have kubectl view env.'],
      overwrite: ['true', 'If true, allow environment to be overwritten, otherwise reject updates that overwrite existing environment.'],
      prefix: ["''", 'Prefix to append to variable names'],
      resolve: ['false', 'If true, show secret or configmap references when listing variables'],
    },
  },
  'set resources': {
    longo: `Specify compute resource requirements (CPU, memory) for any resource that defines a pod template.  If a pod is successfully scheduled, it is guaranteed the amount of resource requested, but may burst up to its specified limits.

 For each compute resource, if a limit is specified and a request is omitted, the request will default to the limit.

 Possible resources include (case insensitive): Use "kubectl api-resources" for a complete list of supported resources..`,
    exemplos: `  # Set a deployments nginx container cpu limits to "200m" and memory to "512Mi"
  kubectl set resources deployment nginx -c=nginx --limits=cpu=200m,memory=512Mi

  # Set the resource request and limits for all containers in nginx
  kubectl set resources deployment nginx --limits=cpu=200m,memory=512Mi --requests=cpu=100m,memory=256Mi

  # Remove the resource requests for resources on containers in nginx
  kubectl set resources deployment nginx --limits=cpu=0,memory=0 --requests=cpu=0,memory=0`,
    uso: 'kubectl set resources (-f FILENAME | TYPE NAME)  ([--limits=LIMITS & --requests=REQUESTS] [options]',
    flags: ['all', 'containers', 'dry-run', 'limits', 'output', 'requests', 'selector'],
    op: {
      containers: ["'*'", 'The names of containers in the selected pod templates to change, all containers are selected by default - may use wildcards'],
      limits: ["''", "The resource requirement requests for this container.  For example, 'cpu=100m,memory=256Mi'.  Note that server side components may assign requests depending on the server configuration, such as limit ranges."],
      requests: ["''", "The resource requirement requests for this container.  For example, 'cpu=100m,memory=256Mi'.  Note that server side components may assign requests depending on the server configuration, such as limit ranges."],
    },
  },
  patch: {
    longo: `Update fields of a resource using strategic merge patch, a JSON merge patch, or a JSON patch.

 JSON and YAML formats are accepted.

 Note: Strategic merge patch is not supported for custom resources.`,
    exemplos: `  # Partially update a node using a strategic merge patch, specifying the patch as JSON
  kubectl patch node k8s-node-1 -p '{"spec":{"unschedulable":true}}'

  # Partially update a node using a strategic merge patch, specifying the patch as YAML
  kubectl patch node k8s-node-1 -p $'spec:\\n unschedulable: true'

  # Partially update a node identified by the type and name specified in "node.json" using strategic merge patch
  kubectl patch -f node.json -p '{"spec":{"unschedulable":true}}'

  # Update a container's image; spec.containers[*].name is required because it's a merge key
  kubectl patch pod valid-pod -p '{"spec":{"containers":[{"name":"kubernetes-serve-hostname","image":"new image"}]}}'

  # Update a container's image using a JSON patch with positional arrays
  kubectl patch pod valid-pod --type='json' -p='[{"op": "replace", "path": "/spec/containers/0/image", "value":"new image"}]'

  # Update a deployment's replicas through the 'scale' subresource using a merge patch
  kubectl patch deployment nginx-deployment --subresource='scale' --type='merge' -p '{"spec":{"replicas":2}}'`,
    uso: 'kubectl patch (-f FILENAME | TYPE NAME) [-p PATCH|--patch-file FILE] [options]',
    op: {
      patch: ["''", 'The patch to be applied to the resource JSON file.'],
      'patch-file': ["''", 'A file containing a patch to be applied to the resource.'],
      type: ["'strategic'", 'The type of patch being provided; one of [json merge strategic]'],
    },
  },
  expose: {
    longo: `Expose a resource as a new Kubernetes service.

 Looks up a deployment, service, replica set, replication controller or pod by name and uses the selector for that resource as the selector for a new service on the specified port. A deployment or replica set will be exposed as a service only if its selector is convertible to a selector that service supports, i.e. when the selector contains only the matchLabels component. Note that if no port is specified via --port and the exposed resource has multiple ports, all will be re-used by the new service. Also if no labels are specified, the new service will re-use the labels from the resource it exposes.

 Possible resources include (case insensitive):

 pod (po), service (svc), replicationcontroller (rc), deployment (deploy), replicaset (rs)`,
    exemplos: `  # Create a service for a replicated nginx, which serves on port 80 and connects to the containers on port 8000
  kubectl expose rc nginx --port=80 --target-port=8000

  # Create a service for a pod valid-pod, which serves on port 444 with the name "frontend"
  kubectl expose pod valid-pod --port=444 --name=frontend

  # Create a second service based on the above service, exposing the container port 8443 as port 443 with the name "nginx-https"
  kubectl expose service nginx --port=443 --target-port=8443 --name=nginx-https

  # Create a service for a replicated web server using replica set "my-ws", which serves on port 80 with the name "my-ws"
  kubectl expose rs my-ws --port=80 --name=my-ws

  # Create a service for an nginx deployment, which serves on port 80 and connects to the containers on port 8000
  kubectl expose deployment nginx --port=80 --target-port=8000`,
    uso: 'kubectl expose (-f FILENAME | TYPE NAME) [--port=port] [--protocol=TCP|UDP|SCTP] [--target-port=number-or-name] [--name=name] [--external-ip=external-ip-of-service] [--type=type] [options]',
    op: {
      port: ["''", 'The port that the service should serve on. Copied from the resource being exposed, if unspecified'],
      'target-port': ["''", 'Name or number for the port on the container that the service should direct traffic to. Optional.'],
      type: ["''", "Type for this service: ClusterIP, NodePort, LoadBalancer, or ExternalName. Default is 'ClusterIP'."],
      protocol: ["''", "The network protocol for the service to be created. Default is 'TCP'."],
    },
  },
  'port-forward': {
    longo: `Forward one or more local ports to a pod.

 Use resource type/name such as deployment/mydeployment to select a pod. Resource type defaults to 'pod' if omitted.

 If there are multiple pods matching the criteria, a pod will be selected automatically. The forwarding session ends when the selected pod terminates, and a rerun of the command is needed to resume forwarding.`,
    exemplos: `  # Listen on ports 5000 and 6000 locally, forwarding data to/from ports 5000 and 6000 in the pod
  kubectl port-forward pod/mypod 5000 6000

  # Listen on ports 5000 and 6000 locally, forwarding data to/from ports 5000 and 6000 in a pod selected by the deployment
  kubectl port-forward deployment/mydeployment 5000 6000

  # Listen on port 8443 locally, forwarding to the targetPort of the service's port named "https" in a pod selected by the service
  kubectl port-forward service/myservice 8443:https

  # Listen on port 8888 locally, forwarding to 5000 in the pod
  kubectl port-forward pod/mypod 8888:5000

  # Listen on port 8888 on all addresses, forwarding to 5000 in the pod
  kubectl port-forward --address 0.0.0.0 pod/mypod 8888:5000`,
    uso: 'kubectl port-forward TYPE/NAME [options] [LOCAL_PORT:]REMOTE_PORT [...[LOCAL_PORT_N:]REMOTE_PORT_N]',
    op: { address: ['[localhost]', 'Addresses to listen on (comma separated). Only accepts IP addresses or localhost as a value. When localhost is supplied, kubectl will try to bind on both 127.0.0.1 and ::1 and will fail if neither of these addresses are available to bind.'] },
  },
  wait: {
    longo: `Experimental: Wait for a specific condition on one or many resources.

 The command takes multiple resources and waits until the specified condition is seen in the Status field of every given resource.

 Alternatively, the command can wait for the given set of resources to be created or deleted by providing the "create" or "delete" keyword as the value to the --for flag.

 A successful message will be printed to stdout indicating when the specified condition has been met. You can use -o option to change to output destination.`,
    exemplos: `  # Wait for the pod "busybox1" to contain the status condition of type "Ready"
  kubectl wait --for=condition=Ready pod/busybox1

  # The default value of status condition is true; you can wait for other targets after an equal delimiter (compared after Unicode simple case folding, which is a more general form of case-insensitivity)
  kubectl wait --for=condition=Ready=false pod/busybox1

  # Wait for the pod "busybox1" to contain the status phase to be "Running"
  kubectl wait --for=jsonpath='{.status.phase}'=Running pod/busybox1

  # Wait for pod "busybox1" to be Ready
  kubectl wait --for='jsonpath={.status.conditions[?(@.type=="Ready")].status}=True' pod/busybox1

  # Wait for the pod "busybox1" to be deleted, with a timeout of 60s, after having issued the "delete" command
  kubectl delete pod/busybox1
  kubectl wait --for=delete pod/busybox1 --timeout=60s`,
    uso: 'kubectl wait ([-f FILENAME] | resource.group/resource.name | resource.group [(-l label | --all)]) [--for=create|--for=delete|--for condition=available|--for=jsonpath=\'{}\'[=value]] [options]',
    op: {
      for: ["''", "The condition to wait on: [create|delete|condition=condition-name[=condition-value]|jsonpath='{JSONPath expression}'=[JSONPath value]]. The default condition-value is true.  Condition values are compared after Unicode simple case folding, which is a more general form of case-insensitivity."],
      timeout: ['30s', "The length of time to wait before giving up.  Zero means check once and don't wait, negative means wait for a week."],
      all: ['false', 'Select all resources in the namespace of the specified resource types'],
    },
  },
  autoscale: {
    longo: `Creates an autoscaler that automatically chooses and sets the number of pods that run in a Kubernetes cluster. The command will attempt to use the autoscaling/v2 API first, in case of an error, it will fall back to autoscaling/v1 API.

 Looks up a deployment, replica set, stateful set, or replication controller by name and creates an autoscaler that uses the given resource as a reference. An autoscaler can automatically increase or decrease number of pods deployed within the system as needed.`,
    exemplos: `  # Auto scale a deployment "foo", with the number of pods between 2 and 10, no target CPU utilization specified so a default autoscaling policy will be used
  kubectl autoscale deployment foo --min=2 --max=10

  # Auto scale a replication controller "foo", with the number of pods between 1 and 5, target CPU utilization at 80%
  kubectl autoscale rc foo --max=5 --cpu=80%

  # Auto scale a deployment "bar", with the number of pods between 3 and 6, target average CPU of 500m and memory of 200Mi
  kubectl autoscale deployment bar --min=3 --max=6 --cpu=500m --memory=200Mi`,
    uso: 'kubectl autoscale (-f FILENAME | TYPE NAME | TYPE/NAME) [--min=MINPODS] --max=MAXPODS [--cpu=CPU] [--memory=MEMORY] [options]',
    op: {
      cpu: ["''", 'Target CPU utilization over all the pods. When specified as a percentage (e.g."70%" for 70% of requested CPU) it will target average utilization. When specified as quantity (e.g."500m" for 500 milliCPU) it will target average value. Value without units is treated as a quantity with miliCPU being the unit (e.g."500" is "500m").'],
      'cpu-percent': ['-1', "The target average CPU utilization (represented as a percent of requested CPU) over all the pods. If it's not specified or negative, a default autoscaling policy will be used. (Deprecated: use --cpu with percentage or resource quantity format instead)"],
      min: ['-1', "The lower limit for the number of pods that can be set by the autoscaler. If it's not specified or negative, the server will apply a default value."],
      max: ['-1', 'The upper limit for the number of pods that can be set by the autoscaler. Required.'],
      name: ["''", 'The name for the newly created object. If not specified, the name of the input resource will be used.'],
    },
  },
  label: {
    longo: `Update the labels on a resource.

  *  A label key and value must begin with a letter or number, and may contain letters, numbers, hyphens, dots, and underscores, up to 63 characters each.
  *  Optionally, the key can begin with a DNS subdomain prefix and a single '/', like example.com/my-app.
  *  If --overwrite is true, then existing labels can be overwritten, otherwise attempting to overwrite a label will result in an error.
  *  If --resource-version is specified, then updates will use this resource version, otherwise the existing resource-version will be used.`,
    exemplos: `  # Update pod 'foo' with the label 'unhealthy' and the value 'true'
  kubectl label pods foo unhealthy=true

  # Update pod 'foo' with the label 'status' and the value 'unhealthy', overwriting any existing value
  kubectl label --overwrite pods foo status=unhealthy

  # Update all pods in the namespace
  kubectl label pods --all status=unhealthy

  # Update pod 'foo' only if the resource is unchanged from version 1
  kubectl label pods foo status=unhealthy --resource-version=1

  # Update pod 'foo' by removing a label named 'bar' if it exists
  # Does not require the --overwrite flag
  kubectl label pods foo bar-`,
    uso: 'kubectl label [--overwrite] (-f FILENAME | TYPE NAME) KEY_1=VAL_1 ... KEY_N=VAL_N [--resource-version=version] [options]',
  },
  annotate: {
    longo: `Update the annotations on one or more resources.

 All Kubernetes objects support the ability to store additional data with the object as annotations. Annotations are key/value pairs that can be larger than labels and include arbitrary string values such as structured JSON. Tools and system extensions may use annotations to store their own data.

 Attempting to set an annotation that already exists will fail unless --overwrite is set. If --resource-version is specified and does not match the current resource version on the server the command will fail.

Use "kubectl api-resources" for a complete list of supported resources.`,
    exemplos: `  # Update pod 'foo' with the annotation 'description' and the value 'my frontend'
  # If the same annotation is set multiple times, only the last value will be applied
  kubectl annotate pods foo description='my frontend'

  # Update pod 'foo' with the annotation 'description' and the value 'my frontend running nginx', overwriting any existing value
  kubectl annotate --overwrite pods foo description='my frontend running nginx'

  # Update all pods in the namespace
  kubectl annotate pods --all description='my frontend running nginx'

  # Update pod 'foo' by removing an annotation named 'description' if it exists
  # Does not require the --overwrite flag
  kubectl annotate pods foo description-`,
    uso: 'kubectl annotate [--overwrite] (-f FILENAME | TYPE NAME) KEY_1=VAL_1 ... KEY_N=VAL_N [--resource-version=version] [options]',
    op: { overwrite: ['false', 'If true, allow annotations to be overwritten, otherwise reject annotation updates that overwrite existing annotations.'] },
  },
  config: {
    longo: `Modify kubeconfig files using subcommands like "kubectl config set current-context my-context".

 The loading order follows these rules:

  1.  If the --kubeconfig flag is set, then only that file is loaded. The flag may only be set once and no merging takes place.
  2.  If $KUBECONFIG environment variable is set, then it is used as a list of paths (normal path delimiting rules for your system). These paths are merged. When a value is modified, it is modified in the file that defines the stanza. When a value is created, it is created in the first file that exists. If no files in the chain exist, then it creates the last file in the list.
  3.  Otherwise, \${HOME}/.kube/config is used and no merging takes place.`,
    uso: 'kubectl config SUBCOMMAND [options]',
    flags: [],
    subs: [
      ['current-context', 'Display the current-context'],
      ['delete-cluster', 'Delete the specified cluster from the kubeconfig'],
      ['delete-context', 'Delete the specified context from the kubeconfig'],
      ['delete-user', 'Delete the specified user from the kubeconfig'],
      ['get-clusters', 'Display clusters defined in the kubeconfig'],
      ['get-contexts', 'Describe one or many contexts'],
      ['get-users', 'Display users defined in the kubeconfig'],
      ['rename-context', 'Rename a context from the kubeconfig file'],
      ['set', 'Set an individual value in a kubeconfig file'],
      ['set-cluster', 'Set a cluster entry in kubeconfig'],
      ['set-context', 'Set a context entry in kubeconfig'],
      ['set-credentials', 'Set a user entry in kubeconfig'],
      ['unset', 'Unset an individual value in a kubeconfig file'],
      ['use-context', 'Set the current-context in a kubeconfig file'],
      ['view', 'Display merged kubeconfig settings or a specified kubeconfig file'],
    ],
  },
  'config current-context': {
    longo: 'Display the current-context.',
    exemplos: `  # Display the current-context
  kubectl config current-context`,
    uso: 'kubectl config current-context [options]',
    flags: [],
  },
  'config get-contexts': {
    longo: 'Display one or many contexts from the kubeconfig file.',
    exemplos: `  # List all the contexts in your kubeconfig file
  kubectl config get-contexts

  # Describe one context in your kubeconfig file
  kubectl config get-contexts my-context`,
    uso: 'kubectl config get-contexts [(-o|--output=)name)] [options]',
    flags: [],
  },
  'config use-context': {
    longo: 'Set the current-context in a kubeconfig file.',
    exemplos: `  # Use the context for the minikube cluster
  kubectl config use-context minikube`,
    uso: 'kubectl config use-context CONTEXT_NAME [options]',
    flags: [],
  },
  'config set-context': {
    longo: `Set a context entry in kubeconfig.

 Specifying a name that already exists will merge new fields on top of existing values for those fields.`,
    exemplos: `  # Set the user field on the gce context entry without touching other values
  kubectl config set-context gce --user=cluster-admin

  # Set the namespace of the current context
  kubectl config set-context --current --namespace=dev`,
    uso: 'kubectl config set-context [NAME | --current] [--cluster=cluster_nickname] [--user=user_nickname] [--namespace=namespace] [options]',
    flags: ['current'],
    op: { current: ['false', 'Modify the current context'] },
  },
  'config view': {
    longo: `Display merged kubeconfig settings or a specified kubeconfig file.

 You can use --output jsonpath={...} to extract specific values using a jsonpath expression.`,
    exemplos: `  # Show merged kubeconfig settings
  kubectl config view

  # Show merged kubeconfig settings, raw certificate data, and exposed secrets
  kubectl config view --raw

  # Get the password for the e2e user
  kubectl config view -o jsonpath='{.users[?(@.name == "e2e")].user.password}'`,
    uso: 'kubectl config view [flags] [options]',
    flags: [],
  },
  'api-resources': {
    longo: 'Print the supported API resources on the server.',
    exemplos: `  # Print the supported API resources
  kubectl api-resources

  # Print the supported API resources with more information
  kubectl api-resources -o wide

  # Print the supported API resources sorted by a column
  kubectl api-resources --sort-by=name

  # Print the supported namespaced resources
  kubectl api-resources --namespaced=true

  # Print the supported non-namespaced resources
  kubectl api-resources --namespaced=false

  # Print the supported API resources with a specific APIGroup
  kubectl api-resources --api-group=rbac.authorization.k8s.io`,
    uso: 'kubectl api-resources [flags] [options]',
    op: {
      output: ["''", 'Output format. One of: (wide, name).'],
      namespaced: ['true', 'If false, non-namespaced resources will be returned, otherwise returning namespaced resources by default.'],
      'api-group': ["''", 'Limit to resources in the specified API group.'],
    },
  },
  explain: {
    longo: `Describe fields and structure of various resources.

 This command describes the fields associated with each supported API resource. Fields are identified via a simple JSONPath identifier:

        <type>.<fieldName>[.<fieldName>]

 Information about each field is retrieved from the server in OpenAPI format.

Use "kubectl api-resources" for a complete list of supported resources.`,
    exemplos: `  # Get the documentation of the resource and its fields
  kubectl explain pods

  # Get all the fields in the resource
  kubectl explain pods --recursive

  # Get the explanation for deployment in supported api versions
  kubectl explain deployments --api-version=apps/v1

  # Get the documentation of a specific field of a resource
  kubectl explain pods.spec.containers`,
    uso: 'kubectl explain TYPE [--recursive=FALSE|TRUE] [--api-version=api-version-group] [-o|--output=plaintext|plaintext-openapiv2] [options]',
    op: { recursive: ['false', 'When true, print the name of all the fields recursively. Otherwise, print the available fields with their description.'] },
  },
  version: {
    longo: 'Print the client and server version information for the current context.',
    exemplos: `  # Print the client and server versions for the current context
  kubectl version`,
    uso: 'kubectl version [flags] [options]',
    op: {
      client: ['false', 'If true, shows client version only (no server required).'],
      output: ["''", "One of 'yaml' or 'json'."],
    },
  },
  'cluster-info': {
    longo: `Display addresses of the control plane and services with label kubernetes.io/cluster-service=true. To further debug and diagnose cluster problems, use 'kubectl cluster-info dump'.`,
    exemplos: `  # Print the address of the control plane and cluster services
  kubectl cluster-info`,
    uso: 'kubectl cluster-info [flags] [options]',
    subs: [['dump', 'Dump relevant information for debugging and diagnosis']],
  },
  top: {
    longo: `Display resource (CPU/memory) usage.

 The top command allows you to see the resource consumption for nodes or pods.

 This command requires Metrics Server to be correctly configured and working on the server.`,
    uso: 'kubectl top [flags] [options]',
    flags: [],
    subs: [
      ['node', 'Display resource (CPU/memory) usage of nodes'],
      ['pod', 'Display resource (CPU/memory) usage of pods'],
    ],
  },
  'top pod': {
    longo: `Display resource (CPU/memory) usage of pods.

 The 'top pod' command allows you to see the resource consumption of pods.

 Due to the metrics pipeline delay, they may be unavailable for a few minutes since pod creation.`,
    exemplos: `  # Show metrics for all pods in the default namespace
  kubectl top pod

  # Show metrics for all pods in the given namespace
  kubectl top pod --namespace=NAMESPACE

  # Show metrics for a given pod and its containers
  kubectl top pod POD_NAME --containers

  # Show metrics for the pods defined by label name=myLabel
  kubectl top pod -l name=myLabel`,
    uso: 'kubectl top pod [NAME | -l label] [options]',
    flags: ['all-namespaces', 'containers', 'no-headers', 'selector', 'sort-by'],
    op: {
      containers: ['false', 'If present, print usage of containers within a pod.'],
      'no-headers': ['false', 'If present, print output without headers.'],
      'sort-by': ["''", "If non-empty, sort pods list using specified field. The field can be either 'cpu' or 'memory'."],
    },
  },
  'top node': {
    longo: `Display resource (CPU/memory) usage of nodes.

 The top-node command allows you to see the resource consumption of nodes.`,
    exemplos: `  # Show metrics for all nodes
  kubectl top node

  # Show metrics for a given node
  kubectl top node NODE_NAME`,
    uso: 'kubectl top node [NAME | -l label] [options]',
    flags: ['no-headers', 'selector', 'sort-by'],
    op: {
      'no-headers': ['false', 'If present, print output without headers'],
      'sort-by': ["''", "If non-empty, sort nodes list using specified field. The field can be either 'cpu' or 'memory'."],
    },
  },
  auth: {
    longo: 'Inspect authorization.',
    uso: 'kubectl auth [flags] [options]',
    flags: [],
    subs: [
      ['can-i', 'Check whether an action is allowed'],
      ['reconcile', 'Reconciles rules for RBAC role, role binding, cluster role, and cluster role binding objects'],
      ['whoami', 'Experimental: Check self subject attributes'],
    ],
  },
  'auth can-i': {
    longo: `Check whether an action is allowed.

 VERB is a logical Kubernetes API verb like 'get', 'list', 'watch', 'delete', etc. TYPE is a Kubernetes resource. Shortcuts and groups will be resolved. NONRESOURCEURL is a partial URL that starts with "/". NAME is the name of a particular Kubernetes resource. This command pairs nicely with impersonation. See --as global flag.`,
    exemplos: `  # Check to see if I can create pods in any namespace
  kubectl auth can-i create pods --all-namespaces

  # Check to see if I can list deployments in my current namespace
  kubectl auth can-i list deployments.apps

  # Check to see if service account "foo" of namespace "dev" can list pods in the namespace "prod"
  # You must be allowed to use impersonation for the global option "--as"
  kubectl auth can-i list pods --as=system:serviceaccount:dev:foo -n prod

  # Check to see if I can do everything in my current namespace ("*" means all)
  kubectl auth can-i '*' '*'

  # Check to see if I can get the job named "bar" in namespace "foo"
  kubectl auth can-i list jobs.batch/bar -n foo

  # Check to see if I can read pod logs
  kubectl auth can-i get pods --subresource=log

  # List all allowed actions in namespace "foo"
  kubectl auth can-i --list --namespace=foo`,
    uso: 'kubectl auth can-i VERB [TYPE | TYPE/NAME | NONRESOURCEURL] [options]',
    flags: ['all-namespaces', 'list', 'no-headers', 'subresource'],
    op: {
      'all-namespaces': ['false', 'If true, check the specified action in all namespaces.'],
      list: ['false', 'If true, prints all allowed actions.'],
      'no-headers': ['false', 'If true, prints allowed actions without headers'],
      subresource: ["''", 'SubResource such as pod/log or deployment/scale'],
    },
  },
  kustomize: {
    longo: `Build a set of KRM resources using a 'kustomization.yaml' file. The DIR argument must be a path to a directory containing 'kustomization.yaml', or a git repository URL with a path suffix specifying same with respect to the repository root. If DIR is omitted, '.' is assumed.`,
    exemplos: `  # Build the current working directory
  kubectl kustomize

  # Build some shared configuration directory
  kubectl kustomize /home/config/production

  # Build from github
  kubectl kustomize https://github.com/kubernetes-sigs/kustomize.git/examples/helloWorld?ref=v1.0.6`,
    uso: 'kubectl kustomize DIR [flags] [options]',
  },
  cordon: {
    longo: 'Mark node as unschedulable.',
    exemplos: `  # Mark node "foo" as unschedulable
  kubectl cordon foo`,
    uso: 'kubectl cordon NODE [options]',
  },
  uncordon: {
    longo: 'Mark node as schedulable.',
    exemplos: `  # Mark node "foo" as schedulable
  kubectl uncordon foo`,
    uso: 'kubectl uncordon NODE [options]',
  },
  taint: {
    longo: `Update the taints on one or more nodes.

  *  A taint consists of a key, value, and effect. As an argument here, it is expressed as key=value:effect.
  *  The key must begin with a letter or number, and may contain letters, numbers, hyphens, dots, and underscores, up to 253 characters.
  *  Optionally, the key can begin with a DNS subdomain prefix and a single '/', like example.com/my-app.
  *  The value is optional. If given, it must begin with a letter or number, and may contain letters, numbers, hyphens, dots, and underscores, up to 63 characters.
  *  The effect must be NoSchedule, PreferNoSchedule or NoExecute.
  *  Currently taint can only apply to node.`,
    exemplos: `  # Update node 'foo' with a taint with key 'dedicated' and value 'special-user' and effect 'NoSchedule'
  # If a taint with that key and effect already exists, its value is replaced as specified
  kubectl taint nodes foo dedicated=special-user:NoSchedule

  # Remove from node 'foo' the taint with key 'dedicated' and effect 'NoSchedule' if one exists
  kubectl taint nodes foo dedicated:NoSchedule-

  # Remove from node 'foo' all the taints with key 'dedicated'
  kubectl taint nodes foo dedicated-

  # Add a taint with key 'dedicated' on nodes having label myLabel=X
  kubectl taint node -l myLabel=X  dedicated=foo:PreferNoSchedule

  # Add to node 'foo' a taint with key 'bar' and no value
  kubectl taint nodes foo bar:NoSchedule`,
    uso: 'kubectl taint NODE NAME KEY_1=VAL_1:TAINT_EFFECT_1 ... KEY_N=VAL_N:TAINT_EFFECT_N [options]',
    op: { overwrite: ['false', 'If true, allow taints to be overwritten, otherwise reject taint updates that overwrite existing taints.'] },
  },
  drain: {
    longo: `Drain node in preparation for maintenance.

 The given node will be marked unschedulable to prevent new pods from arriving. 'drain' evicts the pods if the API server supports https://kubernetes.io/docs/concepts/workloads/pods/disruptions/ eviction https://kubernetes.io/docs/concepts/workloads/pods/disruptions/ . Otherwise, it will use normal DELETE to delete the pods. The 'drain' evicts or deletes all pods except mirror pods (which cannot be deleted through the API server).  If there are daemon set-managed pods, drain will not proceed without --ignore-daemonsets, and regardless it will not delete any daemon set-managed pods, because those pods would be immediately replaced by the daemon set controller, which ignores unschedulable markings.  If there are any pods that are neither mirror pods nor managed by a replication controller, replica set, daemon set, stateful set, or job, then drain will not delete any pods unless you use --force.  --force will also allow deletion to proceed if the managing resource of one or more pods is missing.

 'drain' waits for graceful termination. You should not operate on the machine until the command completes.

 When you are ready to put the node back into service, use kubectl uncordon, which will make the node schedulable again.`,
    exemplos: `  # Drain node "foo", even if there are pods not managed by a replication controller, replica set, job, daemon set, or stateful set on it
  kubectl drain foo --force

  # As above, but abort if there are pods not managed by a replication controller, replica set, job, daemon set, or stateful set, and use a grace period of 15 minutes
  kubectl drain foo --grace-period=900`,
    uso: 'kubectl drain NODE [options]',
    op: {
      'ignore-daemonsets': ['false', 'Ignore DaemonSet-managed pods.'],
      force: ['false', 'Continue even if there are pods that do not declare a controller.'],
      'delete-emptydir-data': ['false', 'Continue even if there are pods using emptyDir (local data that will be deleted when the node is drained).'],
      'pod-selector': ["''", 'Label selector to filter pods on the node'],
      timeout: ['0s', 'The length of time to wait before giving up, zero means infinite'],
      'grace-period': ['-1', 'Period of time in seconds given to each pod to terminate gracefully. If negative, the default value specified in the pod will be used.'],
    },
  },
  edit: {
    longo: `Edit a resource from the default editor.

 The edit command allows you to directly edit any API resource you can retrieve via the command-line tools. It will open the editor defined by your KUBE_EDITOR, or EDITOR environment variables, or fall back to 'vi' for Linux or 'notepad' for Windows. When attempting to open the editor, it will first attempt to use the shell that has been defined in the 'SHELL' environment variable. If this is not defined, the default shell will be used, which is '/bin/bash' for Linux or 'cmd' for Windows.

 You can edit multiple objects, although changes are applied one at a time. The command accepts file names as well as command-line arguments, although the files you point to must be previously saved versions of resources.

 Editing is done with the API version used to fetch the resource. To edit using a specific API version, fully-qualify the resource, version, and group.

 The default format is YAML. To edit in JSON, specify "-o json".

 In the event an error occurs while updating, a temporary file will be created on disk that contains your unapplied changes. The most common error when updating a resource is another editor changing the resource on the server. When this occurs, you will have to apply your changes to the newer version of the resource, or update your temporary saved copy to include the latest resource version.`,
    exemplos: `  # Edit the service named 'registry'
  kubectl edit svc/registry

  # Use an alternative editor
  KUBE_EDITOR="nano" kubectl edit svc/registry

  # Edit the job 'myjob' in JSON using the v1 API format
  kubectl edit job.v1.batch/myjob -o json

  # Edit the deployment 'mydeployment' in YAML and save the modified config in its annotation
  kubectl edit deployment/mydeployment -o yaml --save-config`,
    uso: 'kubectl edit (RESOURCE/NAME | -f FILENAME) [options]',
  },
  events: {
    longo: `Display events.

 Prints a table of the most important information about events. You can request events for a namespace, for all namespace, or filtered to only those pertaining to a specified resource.`,
    exemplos: `  # List recent events in the default namespace
  kubectl events

  # List recent events in all namespaces
  kubectl events --all-namespaces

  # List recent events for the specified pod, then wait for more events and list them as they arrive
  kubectl events --for pod/web-pod-13je7 --watch

  # List recent events in YAML format
  kubectl events -oyaml

  # List recent only events of type 'Warning' or 'Normal'
  kubectl events --types=Warning,Normal`,
    uso: 'kubectl events [(-o|--output=)json|yaml|name|go-template|go-template-file|template|templatefile|jsonpath|jsonpath-as-json|jsonpath-file] [--for TYPE/NAME] [--watch] [--types=Normal,Warning] [options]',
    op: {
      for: ["''", 'Filter events to only those pertaining to the specified resource.'],
      types: ['[]', 'Output only events of given types.'],
      'no-headers': ['false', "When using the default output format, don't print headers."],
      watch: ['false', 'After listing the requested events, watch for more events.'],
    },
  },
};

/** Os apelidos dos subcomandos (o cobra aceita os dois): create deploy = create deployment. */
const APELIDOS = {
  'create deploy': 'create deployment', 'create svc': 'create service', 'create cm': 'create configmap', 'create ns': 'create namespace',
  'create sa': 'create serviceaccount', 'create cj': 'create cronjob', 'create ing': 'create ingress', 'create resourcequota': 'create quota',
  'create pdb': 'create poddisruptionbudget', 'create pc': 'create priorityclass',
  'top pods': 'top pod', 'top po': 'top pod', 'top nodes': 'top node', 'top no': 'top node',
};

/** Os subcomandos que o simulador roda de verdade (o Tab só oferece estes). */
export const SUBCOMANDOS_SIMULADOS = {
  create: ['clusterrole', 'clusterrolebinding', 'configmap', 'cronjob', 'deployment', 'ingress', 'job', 'namespace', 'poddisruptionbudget', 'quota', 'role', 'rolebinding', 'secret', 'service', 'serviceaccount'],
  'create service': ['clusterip', 'externalname', 'loadbalancer', 'nodeport'],
  'create secret': ['generic'],
  rollout: ['history', 'pause', 'restart', 'resume', 'status', 'undo'],
  set: ['env', 'image', 'resources'],
  config: ['current-context', 'get-contexts', 'set-context', 'use-context', 'view'],
  top: ['node', 'pod'],
  auth: ['can-i'],
};

/** A linha do subcomando, resolvida com os apelidos: 'create deploy' → 'create deployment'; null se não for um. */
export function subcomando(caminho, palavra) {
  const chave = `${caminho} ${palavra}`;
  const final = APELIDOS[chave] ?? chave;
  return AJUDAS[final] ? final : null;
}

/**
 * O caminho do (sub)comando numa lista de palavras que começa no comando: ['create', 'deploy', 'web', '--image=x'] →
 * 'create deployment'. Pula as flags (e o valor das que levam valor, pela tabela `flags`).
 */
export function caminhoDoComando(palavras, flags = {}) {
  const [cmd, ...resto] = palavras;
  if (!AJUDAS[cmd]) return null;
  const curtos = Object.fromEntries(Object.entries(flags).filter(([, d]) => d.curto).map(([n, d]) => [d.curto, n]));
  let caminho = cmd;
  for (let i = 0; i < resto.length; i++) {
    const p = resto[i];
    if (p === '--') break;
    if (p.startsWith('-')) {
      const nome = p.startsWith('--') ? p.slice(2) : curtos[p.slice(1)];
      if (!p.includes('=') && (p.startsWith('--') || p.length === 2) && flags[nome] && flags[nome].tipo !== 'bool') i++;
      continue;
    }
    const proximo = subcomando(caminho, p);
    if (!proximo) break;
    caminho = proximo;
  }
  return caminho;
}

/** As flags que valem naquele (sub)comando: as da tabela do simulador que o kubectl real também tem ali. → [[nome, def]] */
export function flagsDoCaminho(caminho, tabela = {}) {
  const ajuda = AJUDAS[caminho];
  const nomes = ajuda?.flags ?? Object.keys(tabela);
  return nomes.filter((n) => tabela[n] && n !== 'help').sort().map((n) => [n, tabela[n]]);
}

const PADRAO_POR_TIPO = { bool: 'false', string: "''", int: '0', lista: '[]', duracao: '0s' };

function blocoDeOpcoes(caminho, tabela) {
  const ajuda = AJUDAS[caminho];
  return flagsDoCaminho(caminho, tabela).map(([nome, def]) => {
    const [padrao, descricao] = ajuda.op?.[nome] ?? OPCOES[nome] ?? [PADRAO_POR_TIPO[def.tipo] ?? "''", ''];
    return `    ${def.curto ? `-${def.curto}, ` : ''}--${nome}=${padrao}:\n\t${descricao}\n`;
  }).join('\n');
}

/** A ajuda de um (sub)comando ('rollout status'), como o `kubectl rollout status --help`. `tabela`: as flags do comando. */
export function textoDeAjuda(caminho, tabela = {}) {
  const a = AJUDAS[caminho];
  if (!a) return null;
  const partes = [`${a.longo}\n`];
  if (a.exemplos) partes.push(`Examples:\n${a.exemplos}\n`);
  if (a.subs) {
    const largura = Math.max(...a.subs.map(([n]) => n.length)) + 3;
    partes.push(`Available Commands:\n${a.subs.map(([n, d]) => `  ${n.padEnd(largura)}${d}`).join('\n')}\n`);
  }
  const opcoes = blocoDeOpcoes(caminho, tabela);
  if (opcoes) partes.push(`Options:\n${opcoes}`);
  partes.push(`Usage:\n  ${a.uso}\n`);
  const fim = [
    ...(a.subs ? [`Use "kubectl ${caminho} <command> --help" for more information about a given command.`] : []),
    'Use "kubectl options" for a list of global command-line options (applies to all commands).',
  ];
  return `${partes.join('\n')}\n${fim.join('\n')}\n`;
}

/** Os comandos de primeiro nível que têm ajuda (e que o simulador roda). */
export const COMANDOS_COM_AJUDA = Object.keys(AJUDAS).filter((k) => !k.includes(' '));

/** O `kubectl` sozinho (ou --help): os comandos que este simulador roda, nos grupos do kubectl real. */
export const AJUDA_GERAL = `kubectl controls the Kubernetes cluster manager.

 Find more information at: https://kubernetes.io/docs/reference/kubectl/

Basic Commands (Beginner):
  create          Create a resource from a file or from stdin
  expose          Take a replication controller, service, deployment or pod and expose it as a new Kubernetes service
  run             Run a particular image on the cluster
  set             Set specific features on objects

Basic Commands (Intermediate):
  explain         Get documentation for a resource
  get             Display one or many resources
  edit            Edit a resource on the server
  delete          Delete resources by file names, stdin, resources and names, or by resources and label selector

Deploy Commands:
  rollout         Manage the rollout of a resource
  scale           Set a new size for a deployment, replica set, or replication controller
  autoscale       Auto-scale a deployment, replica set, stateful set, or replication controller

Cluster Management Commands:
  cluster-info    Display cluster information
  top             Display resource (CPU/memory) usage
  cordon          Mark node as unschedulable
  uncordon        Mark node as schedulable
  drain           Drain node in preparation for maintenance
  taint           Update the taints on one or more nodes

Troubleshooting and Debugging Commands:
  describe        Show details of a specific resource or group of resources
  logs            Print the logs for a container in a pod
  exec            Execute a command in a container
  port-forward    Forward one or more local ports to a pod
  auth            Inspect authorization
  events          List events

Advanced Commands:
  apply           Apply a configuration to a resource by file name or stdin
  patch           Update fields of a resource
  wait            Experimental: Wait for a specific condition on one or many resources
  kustomize       Build a kustomization target from a directory or URL

Settings Commands:
  label           Update the labels on a resource
  annotate        Update the annotations on a resource

Other Commands:
  api-resources   Print the supported API resources on the server
  config          Modify kubeconfig files
  version         Print the client and server version information

Usage:
  kubectl [flags] [options]

Use "kubectl <command> --help" for more information about a given command.
Use "kubectl options" for a list of global command-line options (applies to all commands).
`;

const OPCOES_GLOBAIS = {
  as: ["''", 'Username to impersonate for the operation. User could be a regular user or a service account in a namespace.'],
  'as-group': ['[]', 'Group to impersonate for the operation, this flag can be repeated to specify multiple groups.'],
  context: ["''", 'The name of the kubeconfig context to use'],
  kubeconfig: ["''", 'Path to the kubeconfig file to use for CLI requests.'],
  namespace: ["''", 'If present, the namespace scope for this CLI request'],
  v: ['0', 'number for the log level verbosity'],
};

/** O `kubectl options`: as opções globais que o simulador entende. `globais`: a tabela GLOBAIS do index.js. */
export function textoDasOpcoes(globais = {}) {
  const linhas = Object.keys(OPCOES_GLOBAIS).filter((n) => globais[n]).sort().map((n) => {
    const d = globais[n];
    const [padrao, descricao] = OPCOES_GLOBAIS[n];
    return `    ${d.curto ? `-${d.curto}, ` : ''}--${n}=${padrao}:\n\t${descricao}\n`;
  });
  return `The following options can be passed to any command:\n\n${linhas.join('\n')}`;
}

// ---------- helm ----------
const HELM_GLOBAIS = `Global Flags:
      --kube-context string   name of the kubeconfig context to use
      --kubeconfig string     path to the kubeconfig file
  -n, --namespace string      namespace scope for this request`;

const AJUDAS_HELM = {
  '': `The Kubernetes package manager

Common actions for Helm:

- helm search:    search for charts
- helm install:   upload the chart to Kubernetes
- helm list:      list releases of charts

Usage:
  helm [command]

Available Commands:
  get         download extended information of a named release
  help        Help about any command
  history     fetch release history
  install     install a chart
  list        list releases
  repo        add, list, remove, update, and index chart repositories
  rollback    roll back a release to a previous revision
  search      search for a keyword in charts
  show        show information of a chart
  status      display the status of the named release
  template    locally render templates
  uninstall   uninstall a release
  upgrade     upgrade a release
  version     print the helm version information

Flags:
  -h, --help                  help for helm
      --kube-context string   name of the kubeconfig context to use
      --kubeconfig string     path to the kubeconfig file
  -n, --namespace string      namespace scope for this request

Use "helm [command] --help" for more information about a command.
`,
  install: `This command installs a chart archive.

The install argument must be a chart reference, a path to a packaged chart, a path to an unpacked chart directory or a URL.

To override values in a chart, use either the '--values' flag and pass in a file or use the '--set' flag and pass configuration from the command line, to force a string value use '--set-string'.

    $ helm install -f myvalues.yaml myredis ./redis

or

    $ helm install --set name=prod myredis ./redis

You can specify the '--values'/'-f' flag multiple times. The priority will be given to the last (right-most) file specified. You can specify the '--set' flag multiple times. The priority will be given to the last (right-most) set specified.

Usage:
  helm install [NAME] [CHART] [flags]

Flags:
      --create-namespace       create the release namespace if not present
      --description string     add a custom description
  -h, --help                   help for install
      --set stringArray        set values on the command line (can specify multiple or separate values with commas: key1=val1,key2=val2)
      --set-string stringArray set STRING values on the command line (can specify multiple or separate values with commas: key1=val1,key2=val2)
      --timeout duration       time to wait for any individual Kubernetes operation (like Jobs for hooks) (default 5m0s)
  -f, --values strings         specify values in a YAML file or a URL (can specify multiple)
      --version string         specify a version constraint for the chart version to use

`,
  upgrade: `This command upgrades a release to a new version of a chart.

The upgrade arguments must be a release and chart. The chart argument can be either: a chart reference('example/mariadb'), a path to a chart directory, a packaged chart, or a fully qualified URL.

To override values in a chart, use either the '--values' flag and pass in a file or use the '--set' flag and pass configuration from the command line, to force string values, use '--set-string'.

    $ helm upgrade --set foo=bar --set foo=newbar redis ./redis

Usage:
  helm upgrade [RELEASE] [CHART] [flags]

Flags:
      --create-namespace       if --install is set, create the release namespace if not present
  -h, --help                   help for upgrade
      --install                if a release by this name doesn't already exist, run an install
      --reset-values           when upgrading, reset the values to the ones built into the chart
      --reuse-values           when upgrading, reuse the last release's values and merge in any overrides from the command line via --set and -f. If '--reset-values' is specified, this is ignored
      --set stringArray        set values on the command line (can specify multiple or separate values with commas: key1=val1,key2=val2)
      --set-string stringArray set STRING values on the command line (can specify multiple or separate values with commas: key1=val1,key2=val2)
  -f, --values strings         specify values in a YAML file or a URL (can specify multiple)

`,
  rollback: `This command rolls back a release to a previous revision.

The first argument of the rollback command is the name of a release, and the second is a revision (version) number. If this argument is omitted or set to 0, it will roll back to the previous release.

To see revision numbers, run 'helm history RELEASE'.

Usage:
  helm rollback <RELEASE> [REVISION] [flags]

Flags:
  -h, --help   help for rollback

`,
  uninstall: `This command takes a release name and uninstalls the release.

It removes all of the resources associated with the last release of the chart as well as the release history, freeing it up for future use.

Usage:
  helm uninstall RELEASE_NAME [...] [flags]

Aliases:
  uninstall, del, delete, un

Flags:
  -h, --help   help for uninstall

`,
  list: `This command lists all of the releases for a specified namespace (uses current namespace context if namespace not specified).

By default, it lists all releases in any status. Individual status filters like '--deployed', '--failed', '--pending', '--uninstalled', '--superseded', and '--uninstalling' can be used to show only releases in specific states.

Usage:
  helm list [flags]

Aliases:
  list, ls

Flags:
  -A, --all-namespaces   list releases across all namespaces
  -h, --help             help for list

`,
  history: `History prints historical revisions for a given release.

A default maximum of 256 revisions will be returned. Setting '--max' configures the maximum length of the revision list returned.

    $ helm history angry-bird
    REVISION    UPDATED                     STATUS          CHART             APP VERSION     DESCRIPTION
    1           Mon Oct 3 10:15:13 2016     superseded      alpine-0.1.0      1.0             Initial install
    2           Mon Oct 3 10:15:13 2016     superseded      alpine-0.1.0      1.0             Upgraded successfully
    3           Mon Oct 3 10:15:13 2016     superseded      alpine-0.1.0      1.0             Rolled back to 2
    4           Mon Oct 3 10:15:13 2016     deployed        alpine-0.1.0      1.0             Upgraded successfully

Usage:
  helm history RELEASE_NAME [flags]

Aliases:
  history, hist

Flags:
  -h, --help   help for history

`,
  status: `This command shows the status of a named release.
The status consists of:
- last deployment time
- k8s namespace in which the release lives
- state of the release (can be: unknown, deployed, uninstalled, superseded, failed, uninstalling, pending-install, pending-upgrade or pending-rollback)
- revision of the release
- description of the release (can be completion message or error message)
- list of resources that this release consists of
- details on last test suite run, if applicable
- additional notes provided by the chart

Usage:
  helm status RELEASE_NAME [flags]

Flags:
  -h, --help   help for status

`,
  get: `This command consists of multiple subcommands which can be used to get extended information about the release, including:

- The values used to generate the release
- The generated manifest file
- The notes provided by the chart of the release

Usage:
  helm get [command]

Available Commands:
  manifest    download the manifest for a named release
  notes       download the notes for a named release
  values      download the values file for a named release

Flags:
  -h, --help   help for get

`,
  repo: `This command consists of multiple subcommands to interact with chart repositories.

It can be used to add, remove, list, and index chart repositories.

Usage:
  helm repo [command]

Available Commands:
  add         add a chart repository
  list        list chart repositories
  update      update information of available charts locally from chart repositories

Flags:
  -h, --help   help for repo

`,
  search: `Search provides the ability to search for Helm charts in the various places they can be stored including the Artifact Hub and repositories you have added. Use search subcommands to search different locations for charts.

Usage:
  helm search [command]

Available Commands:
  repo        search repositories for a keyword in charts

Flags:
  -h, --help   help for search

`,
  show: `This command consists of multiple subcommands to display information about a chart

Usage:
  helm show [command]

Aliases:
  show, inspect

Available Commands:
  chart       show the chart's definition
  values      show the chart's values

Flags:
  -h, --help   help for show

`,
  template: `Render chart templates locally and display the output.

Any values that would normally be looked up or retrieved in-cluster will be faked locally. Additionally, none of the server-side testing of chart validity (e.g. whether an API is supported) is done.

Usage:
  helm template [NAME] [CHART] [flags]

Flags:
  -h, --help                   help for template
      --set stringArray        set values on the command line (can specify multiple or separate values with commas: key1=val1,key2=val2)
      --set-string stringArray set STRING values on the command line (can specify multiple or separate values with commas: key1=val1,key2=val2)
  -f, --values strings         specify values in a YAML file or a URL (can specify multiple)

`,
  version: `Show the version for Helm.

This will print a representation the version of Helm.

Usage:
  helm version [flags]

Flags:
  -h, --help   help for version

`,
};
const HELM_APELIDOS = { ls: 'list', hist: 'history', delete: 'uninstall', del: 'uninstall', un: 'uninstall', inspect: 'show' };

/** O `helm --help` / `helm install --help` / `helm help install`. `sub` vazio: a ajuda geral. */
export function ajudaDoHelm(sub = '') {
  const chave = HELM_APELIDOS[sub] ?? sub;
  const texto = AJUDAS_HELM[chave];
  if (texto === undefined) return null;
  return chave ? `${texto}${HELM_GLOBAIS}\n` : texto;
}

/** Os subcomandos do helm que o simulador roda (para o Tab). */
export const SUBCOMANDOS_HELM = {
  '': ['get', 'help', 'history', 'install', 'list', 'repo', 'rollback', 'search', 'show', 'status', 'template', 'uninstall', 'upgrade', 'version'],
  repo: ['add', 'list', 'update'],
  search: ['repo'],
  show: ['chart', 'values'],
  get: ['manifest', 'notes', 'values'],
};

/** As flags do helm que o simulador lê, por subcomando (para o Tab). */
export const FLAGS_HELM = {
  install: ['--create-namespace', '--description', '--namespace', '--set', '--set-string', '--timeout', '--values', '--version', '--help'],
  upgrade: ['--create-namespace', '--install', '--namespace', '--reset-values', '--reuse-values', '--set', '--set-string', '--values', '--help'],
  template: ['--namespace', '--set', '--set-string', '--values', '--help'],
  list: ['--all-namespaces', '--namespace', '--help'],
  get: ['--all', '--namespace', '--help'],
};
