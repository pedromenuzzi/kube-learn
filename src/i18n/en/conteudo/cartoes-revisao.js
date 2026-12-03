// Cartões por ID do glossário. A primeira opção é a certa; as demais têm uma explicação própria.
export default {
  "imagem": {
    pergunta: "You will start the same server on three machines. What packages the program and its dependencies?",
    opcoes: [
      ["The container image", "An image contains the files needed to start a copy on each machine. Each running copy becomes a container."],
      ["A running container", "A container is an instance that is already running. The reusable package is the image."],
      ["The image tag", "A tag points to an image. The program files are stored in the image."],
    ],
  },
  "conteiner": {
    pergunta: "Three copies of nginx were started from nginx:1.27. What is running?",
    opcoes: [
      ["Three containers", "Each running instance is a container. The three can start from the same image and have separate lifecycles."],
      ["Three different images", "One image can produce multiple running instances. Each instance is a container."],
      ["One tag for each running instance", "The tag points to the image used by all three copies. They can all use the same tag."],
    ],
  },
  "registry": {
    pergunta: "A node does not yet have ghcr.io/equipe/api:2. What does ghcr.io identify?",
    opcoes: [
      ["The registry that can serve the image", "A registry stores and distributes published images. Here ghcr.io is where the node looks for equipe/api:2."],
      ["The tool that built the image", "A build tool creates the image. The address tells you where it was published."],
      ["The container that will run", "The container starts later. This address identifies the image to download."],
    ],
  },
  "tag": {
    pergunta: "A team points nginx:teste to a new image. What changes for someone who pulls nginx:teste afterward?",
    opcoes: [
      ["The image the teste tag identifies", "A tag is a reference. Pointing it to a different image can make new pulls download the new version."],
      ["The contents of the image that was already downloaded", "Moving a tag changes the registry reference. The files in the image that already existed stay the same."],
      ["The registry name", "The tag is the part after the colon. The registry is at the start of the address."],
    ],
  },
  "cluster": {
    pergunta: "An environment has a control plane and three nodes that run the application. What is the whole environment called?",
    opcoes: [
      ["Cluster", "A cluster includes the control plane and the nodes it manages. Together they run applications and maintain the requested state."],
      ["Pod", "A Pod runs on one node and groups containers. It is part of a cluster."],
      ["Control plane", "The control plane coordinates the environment. A cluster also includes the nodes that run Pods."],
    ],
  },
  "control-plane": {
    pergunta: "Which part of a cluster provides the API, stores state, and decides where Pods should run?",
    opcoes: [
      ["Control plane", "The API Server, etcd, and scheduler work in the control plane. Each handles a part of coordinating the cluster."],
      ["The application containers", "The containers run the application. The control plane coordinates the cluster."],
      ["The kubelet on each node", "Each kubelet handles Pods already assigned to its node. The control plane provides the API and schedules Pods."],
    ],
  },
  "api-server": {
    pergunta: "You run kubectl get pods. Which component receives and checks the request?",
    opcoes: [
      ["API Server", "kubectl uses the Kubernetes API. The API Server checks permissions and returns the requested data."],
      ["etcd", "etcd stores cluster data. kubectl sends its request through the API Server."],
      ["Scheduler", "The scheduler assigns Pods to nodes. A kubectl query goes through the API Server."],
    ],
  },
  "etcd": {
    pergunta: "The API Server accepted a new object. Which component persists the object’s record?",
    opcoes: [
      ["etcd", "etcd is the database that the API Server uses to store cluster objects and configuration."],
      ["kubectl", "kubectl sends requests and displays responses. etcd stores the state of the cluster."],
      ["Scheduler", "The scheduler picks nodes for Pods. Persistent object records live in etcd."],
    ],
  },
  "scheduler": {
    pergunta: "A new Pod has no node yet. Which component checks where it can get enough CPU and memory?",
    opcoes: [
      ["Scheduler", "The scheduler filters nodes against the Pod’s requirements and picks one. The kubelet on that node then starts the containers."],
      ["kubelet", "The kubelet works on an assigned node. It starts and monitors containers for Pods already assigned there."],
      ["etcd", "etcd stores cluster state, including a Pod’s assigned node. The scheduler decides where a new Pod fits."],
    ],
  },
  "controller": {
    pergunta: "A Deployment needs three Pods, but only two exist. Who asks the API to create the missing Pod?",
    opcoes: [
      ["The ReplicaSet controller", "It compares the current Pod count with the requested count and asks the API for a replacement. The scheduler picks a node once the new Pod exists."],
      ["The scheduler", "The scheduler assigns a node to a Pod that already exists. Replacing the missing replica starts with the ReplicaSet controller."],
      ["etcd", "etcd stores the objects. The ReplicaSet controller observes them through the API and decides what to do."],
    ],
  },
  "kubelet": {
    pergunta: "The scheduler has assigned a Pod to node-2. Who asks the runtime on that node to start its containers?",
    opcoes: [
      ["kubelet", "The kubelet on node-2 watches assigned Pods and uses the runtime to keep their containers running."],
      ["Scheduler", "The scheduler’s job ends when it picks a node. The kubelet acts on that assignment."],
      ["API Server", "The API Server accepts and records changes. The kubelet is the agent that calls the runtime on the node."],
    ],
  },
  "node": {
    pergunta: "kubectl get pods -o wide shows node-2 in the NODE column. What is node-2?",
    opcoes: [
      ["A machine in the cluster", "A node is a physical or virtual machine that runs the Pod. The NODE column tells you where it was placed."],
      ["The Pod’s namespace", "A namespace groups objects and scopes their names. The NODE column shows the machine hosting the Pod."],
      ["A container inside the Pod", "A container is a packaged process inside the Pod. node-2 is the machine hosting that Pod."],
    ],
  },
  "pod": {
    pergunta: "An app and a helper must communicate over localhost and run on the same node. How can Kubernetes group them?",
    opcoes: [
      ["In the same Pod", "Containers in one Pod share its network, including localhost, and are placed together on the same node."],
      ["In separate Pods in the same namespace", "A namespace organizes objects. Each Pod still has its own network and localhost."],
      ["In separate Pods with the same label", "The label helps find both Pods, but they still have separate networks. Put them in the same Pod to share localhost."],
    ],
  },
  "kubectl": {
    pergunta: "You want to list Pods in a namespace from your terminal. Which tool sends the request to the cluster API?",
    opcoes: [
      ["kubectl", "kubectl is the command-line client. kubectl get pods -n vendas queries the API for Pods in the vendas namespace."],
      ["kubelet", "The kubelet manages containers on a node. Use kubectl to query cluster objects from a terminal."],
      ["etcd", "etcd is the cluster database. A user query goes through the API via kubectl."],
    ],
  },
  "manifesto": {
    pergunta: "You want to save a Pod’s name and image in a file and apply it later. What is the file called?",
    opcoes: [
      ["A YAML manifest", "A manifest describes the object. Kubernetes uses fields such as apiVersion, kind, metadata, and spec to determine what to create or update."],
      ["A container image", "An image packages the app. A manifest describes the Pod and points to the image to run."],
      ["A container log", "A log is output from the running program. A manifest contains the configuration you want to apply."],
    ],
  },
  "declarativo": {
    pergunta: "You save replicas: 3 in YAML and apply it. What makes this declarative?",
    opcoes: [
      ["The file describes the desired end state", "With three replicas as the goal, the controllers decide what to create or remove to reach that number."],
      ["The file issues one create command per replica", "The manifest holds the final count rather than a list of actions. The controllers handle the steps."],
      ["The file makes changes only on your computer", "kubectl apply sends the desired state to the API. The client reads the file, but the cluster reconciles the state."],
    ],
  },
  "namespace": {
    pergunta: "Two teams both want a Service named api in one cluster. How can they use the same name?",
    opcoes: [
      ["Create the Services in different namespaces", "Service names are unique within a namespace. vendas/api and estoque/api can coexist."],
      ["Place the Services on different nodes", "Service names are checked within the namespace. The machines that run the Pods do not change that rule."],
      ["Give the Services different labels", "Labels help filter resources, but two Services with the same name still conflict in a single namespace."],
    ],
  },
  "label": {
    pergunta: "You run kubectl get pods -l app=nginx. What does it return?",
    opcoes: [
      ["Pods labeled app=nginx in the queried namespace", "The selector checks the label on each Pod. It includes any Pod in that namespace with the app key and the nginx value."],
      ["Pods whose names contain nginx", "The command uses a label rather than a substring of the name. A Pod called web can match if it has the requested label."],
      ["Pods whose Deployments are labeled app=nginx", "The Deployment label belongs to the Deployment. The Pod itself needs the label to appear in this query."],
    ],
  },
  "replicaset": {
    pergunta: "You deleted one of three Pods in a ReplicaSet. Who requests a replacement Pod?",
    opcoes: [
      ["The ReplicaSet controller", "It checks how many Pods exist in the set and creates the missing one. The new Pod has its own identity."],
      ["The kubelet on the previous node", "A kubelet can restart a container within an existing Pod. The ReplicaSet replaces a deleted Pod."],
      ["The Service", "The Service sends connections to available Pods. It does not manage the replica count."],
    ],
  },
  "reconciliacao": {
    pergunta: "A controller sees two replicas where the manifest requests three and creates another. What is this cycle called?",
    opcoes: [
      ["Reconciliation", "The controller observes, compares with the desired state, and acts. Then it checks again to see whether the change closed the gap."],
      ["Scheduling", "Scheduling chooses a node for a Pod. Here, the controller is adjusting how many Pods exist."],
      ["Rollback", "Rollback restores an older template revision. Here, the controller is following the current configuration."],
    ],
  },
  "deployment": {
    pergunta: "You change the application image and want Pods replaced gradually. Which resource manages the transition?",
    opcoes: [
      ["Deployment", "A Deployment creates a ReplicaSet for the new version and adjusts replica counts across both sets during the update."],
      ["Service", "A Service maintains an access point for Pods. It does not create the new version or control how many copies start in each step."],
      ["A standalone Pod", "A standalone Pod is one unit. It does not coordinate replacement across multiple replicas."],
    ],
  },
  "rolling-update": {
    pergunta: "A four-replica Deployment may start one extra Pod, but four must remain available during the update. Which settings fit?",
    opcoes: [
      ["maxSurge: 1 and maxUnavailable: 0", "maxSurge makes room for one new replica. maxUnavailable: 0 keeps the planned rollout from reducing the desired number of available replicas."],
      ["maxSurge: 0 and maxUnavailable: 1", "These settings let one available replica go away before another starts. The update requires four to stay available."],
      ["maxSurge: 0 and maxUnavailable: 0", "This combination is invalid because the rollout can neither add a replica nor remove an old one."],
    ],
  },
  "recreate": {
    pergunta: "Two versions of an app cannot run together. Which strategy stops all old copies before starting new ones?",
    opcoes: [
      ["Recreate", "With Recreate, the Deployment removes the old Pods before starting the new ones. This can interrupt service during the update."],
      ["RollingUpdate", "RollingUpdate can keep the old version running while the new one starts. The versions may overlap."],
      ["Rollback", "Rollback chooses a previous version as the target. It does not define the order of Pod replacement."],
    ],
  },
  "rollback": {
    pergunta: "A new image failed in production. What does kubectl rollout undo deployment/web restore?",
    opcoes: [
      ["The Pod template from an earlier revision", "The Deployment restores the previous template settings, such as the image and environment variables. The controllers then adjust the Pods."],
      ["Data that was already changed in the database", "Rolling back a Deployment changes Pod configuration. Database recovery is a separate operation."],
      ["Only the previous replica count", "Rollback applies to the versioned template. Scaling replicas is a separate operation."],
    ],
  },
  "service": {
    pergunta: "The API Pods change IP addresses during every update. What gives clients a stable name for the group?",
    opcoes: [
      ["Service", "A Service groups matching Pods and offers a stable address. Clients keep using the same name when Pods change."],
      ["Deployment", "A Deployment replaces Pods and controls their count. The Service provides the client-facing access point."],
      ["Namespace", "A namespace helps organize names. It does not create an address for a group of Pods."],
    ],
  },
  "endpoints": {
    pergunta: "A Service exists, but you want to see which IPs and ports it can send traffic to right now. What do you check?",
    opcoes: [
      ["The Service’s endpoints", "They show the Service’s targets. In current clusters, EndpointSlices record the addresses and readiness condition."],
      ["The Service’s ClusterIP", "The ClusterIP is the stable entry address. It does not show the current targets."],
      ["The Deployment’s replica count", "The replica count shows a quantity. It does not list the addresses used by the Service."],
    ],
  },
  "kube-proxy": {
    pergunta: "In a cluster that uses kube-proxy, what configures forwarding for a Service’s IP on each node?",
    opcoes: [
      ["kube-proxy", "kube-proxy tracks Services and their targets, then updates local rules that forward connections."],
      ["CoreDNS", "CoreDNS resolves names. Connections to the resulting IP depend on networking rules, which kube-proxy configures here."],
      ["kubelet", "The kubelet manages containers on a node. In this cluster, kube-proxy configures Service forwarding rules."],
    ],
  },
  "nodeport": {
    pergunta: "You need to reach a Service from outside at NODE_IP:30080. Which Service type provides this access point?",
    opcoes: [
      ["NodePort", "NodePort reserves port 30080 on the nodes and forwards to the Service. The outside network must be able to reach the node."],
      ["ClusterIP", "ClusterIP is for internal access. By itself it does not open port 30080 on nodes."],
      ["Headless Service", "A headless Service publishes targets in DNS. That does not create an external port on a node."],
    ],
  },
  "loadbalancer": {
    pergunta: "Your cloud cluster supports managed load balancers. Which Service type asks the provider for an external address?",
    opcoes: [
      ["LoadBalancer", "A LoadBalancer Service requests the cloud load-balancing integration. The address appears after the provider provisions it."],
      ["NodePort", "NodePort exposes a port on the nodes. Creating one by itself does not request a managed load balancer."],
      ["ClusterIP", "ClusterIP creates an internal address. Use LoadBalancer to request an external load balancer."],
    ],
  },
  "port-forward": {
    pergunta: "You want to open the app only on localhost during a test. Which option fits best?",
    opcoes: [
      ["kubectl port-forward", "This command keeps a temporary tunnel from a local port to a Pod. The tunnel closes when the command ends."],
      ["Create a LoadBalancer Service", "A LoadBalancer exposes an address to other clients. A temporary local test only needs port-forward."],
      ["Change cluster DNS", "Changing DNS creates or changes names. It does not connect a port on your computer to the app."],
    ],
  },
  "headless": {
    pergunta: "A client needs DNS to return the IPs of ready Pods directly, without a virtual Service IP. What should you configure?",
    opcoes: [
      ["A Service with clusterIP: None", "DNS for a headless Service can return Pod IPs. This lets the client discover individual instances."],
      ["A regular ClusterIP Service", "The name normally resolves to the Service’s virtual IP. Clients use that single entry point."],
      ["A NodePort", "A NodePort opens a port on a node. It does not remove the virtual IP so that DNS lists Pods."],
    ],
  },
  "dns": {
    pergunta: "A Pod in another namespace needs to find the api Service in vendas by a short qualified name. Which name works?",
    opcoes: [
      ["api.vendas", "The first two parts identify the Service and its namespace. Cluster DNS fills in the internal suffix."],
      ["vendas.api", "A Service name comes first, followed by the namespace."],
      ["api by itself", "An unqualified name is looked up first in the Pod’s namespace. Including vendas avoids searching for the wrong Service."],
    ],
  },
  "coredns": {
    pergunta: "A Pod tries to resolve api.vendas.svc.cluster.local. What usually answers this DNS query?",
    opcoes: [
      ["CoreDNS", "CoreDNS provides name resolution inside the cluster. For a regular Service, the query returns the ClusterIP associated with the name."],
      ["kube-proxy", "kube-proxy configures connection forwarding. DNS translates the name into an address."],
      ["Ingress", "Ingress uses HTTP host and path rules. It is not the DNS server queried by the Pod."],
    ],
  },
  "ingress": {
    pergunta: "You need to send loja.example/checkout to one Service and loja.example/catalogo to another. Which resource describes these HTTP rules?",
    opcoes: [
      ["Ingress with an Ingress controller", "An Ingress maps hosts and paths to Services. The controller implements those rules and forwards requests."],
      ["NodePort", "NodePort accepts connections on a port. It does not choose a backend based on the URL path."],
      ["Headless Service", "A headless Service helps clients discover Pods via DNS. It does not route HTTP paths."],
    ],
  },
  "gateway-api": {
    pergunta: "A platform team configures HTTP entry points, and each app team manages its own routes. Which resources separate those roles?",
    opcoes: [
      ["Gateway and HTTPRoute", "A Gateway defines the entry listeners. An HTTPRoute maps requests arriving there to Services."],
      ["Deployment and ReplicaSet", "These resources keep copies of an app running. They do not separate HTTP entry and route configuration."],
      ["Service and NodePort", "NodePort is a Service type. It exposes a port without offering this separation between listeners and HTTP rules."],
    ],
  },
  "configmap": {
    pergunta: "You want several Pods to use LOG_LEVEL=info as ordinary configuration. Where should the value go?",
    opcoes: [
      ["ConfigMap", "A ConfigMap separates configuration from the image and can provide values to a Pod as environment variables or files."],
      ["In the image tag", "The tag chooses which image to pull. It does not supply LOG_LEVEL to the application."],
      ["In a Service label", "Labels help select and organize objects. They do not become environment variables in the Pods."],
    ],
  },
  "secret": {
    pergunta: "Which resource is intended to provide a database password to the Pods that need it?",
    opcoes: [
      ["Secret", "A Secret holds sensitive data and can provide it through files or environment variables. Restrict read access and configure storage protection as appropriate."],
      ["ConfigMap", "A ConfigMap is for ordinary configuration. Use a Secret for passwords and restrict access."],
      ["A Pod label", "Labels are metadata used for identification and selection. Passwords should not be stored in a field used for searches and grouping."],
    ],
  },
  "base64": {
    pergunta: "A password in a Secret’s data field is in base64. Can someone who reads the value recover the original?",
    opcoes: [
      ["Yes, they can decode it", "Base64 represents data as text and is reversible. Protect the password by limiting Secret access and using encryption at rest where appropriate."],
      ["Only if they have a decoding key", "Base64 is a public format and requires no key. Anyone with the value can reverse it."],
      ["Only from the container using it", "Mounting the Secret is one way to access it. Anyone authorized to read the object can also decode data."],
    ],
  },
  "volume": {
    pergunta: "Two containers in the same Pod need to pass files through a directory. What must they both mount?",
    opcoes: [
      ["The same volume", "Each container mounts the same volume with volumeMounts. Both can then see the shared contents."],
      ["The same image", "An image provides initial files. Changes to one container’s filesystem do not automatically appear in the other."],
      ["The same Service", "A Service forwards network connections. It does not provide a shared directory."],
    ],
  },
  "emptydir": {
    pergunta: "You need a temporary directory shared by containers in one Pod, and it can vanish when the Pod is deleted. Which volume fits?",
    opcoes: [
      ["emptyDir", "An emptyDir lasts while the Pod exists on its node. Container restarts keep its files, and deleting the Pod removes the volume."],
      ["A PVC", "A PVC requests storage with a lifecycle independent of the Pod. An emptyDir is enough for disposable files."],
      ["ConfigMap", "A ConfigMap supplies predefined configuration. It is not a shared writable directory for containers."],
    ],
  },
  "pv-pvc": {
    pergunta: "A Pod needs 5 GiB of persistent storage. Which object expresses the request, and which represents the storage?",
    opcoes: [
      ["A PVC requests it and a PV represents the storage", "A PVC declares the capacity and access mode. Kubernetes binds it to a PV that can satisfy the request."],
      ["A PV requests it and a PVC represents the storage", "The roles are reversed. A PersistentVolumeClaim is the request, and a PersistentVolume is the storage resource."],
      ["The StorageClass is the 5 GiB request", "A StorageClass describes how to provision storage. The PVC requests capacity and names the desired class."],
    ],
  },
  "storageclass": {
    pergunta: "A PVC should use automatically provisioned SSDs. Where do the provisioner and disk parameters go?",
    opcoes: [
      ["In the StorageClass named by the PVC", "The StorageClass groups the provisioner and its parameters. A PVC selects a class and requests the capacity it needs."],
      ["In a namespace label", "A namespace label can be used by policies. Storage provisioning uses the StorageClass selected by the claim."],
      ["In the container’s volumeMount", "volumeMount specifies the path inside the container. The StorageClass determines the kind of storage."],
    ],
  },
  "statefulset": {
    pergunta: "A database needs stable names like db-0 and db-1 and separate storage per replica. Which controller should you use?",
    opcoes: [
      ["StatefulSet with volumeClaimTemplates", "A StatefulSet keeps stable ordinal identities and can create a claim per Pod. A replacement replica can reuse its volume."],
      ["Deployment", "A Deployment manages interchangeable replicas. It does not provide ordinal names and a claim per replica this way."],
      ["DaemonSet", "A DaemonSet places a Pod on each eligible node. It does not solve stable identities and storage per database replica."],
    ],
  },
  "daemonset": {
    pergunta: "You need a log agent on every eligible node, including nodes added later. Which resource fits?",
    opcoes: [
      ["DaemonSet", "A DaemonSet tracks eligible nodes. When a new node joins, it ensures that a copy of the agent runs there."],
      ["A Deployment with three replicas", "A Deployment keeps its declared count. Three replicas can share fewer than three nodes and do not automatically follow new machines."],
      ["CronJob", "A CronJob starts tasks on a schedule. This requirement is to keep an agent running on each eligible node."],
    ],
  },
  "job": {
    pergunta: "An import should run until it succeeds. Which resource records that the work completed?",
    opcoes: [
      ["Job", "A Job tracks successful Pod completions. It can make further attempts until it reaches the requested count or gives up."],
      ["Deployment", "A Deployment keeps replicas running and can replace ones that exit. A Job tracks when a finite task is done."],
      ["CronJob", "A CronJob schedules Jobs repeatedly. A one-time import without a schedule can use a Job."],
    ],
  },
  "cronjob": {
    pergunta: "You want to start a backup at 3 a.m. every day. What should create a separate run at each scheduled time?",
    opcoes: [
      ["CronJob", "A CronJob reads the schedule and creates a Job at each scheduled time. The Job tracks that backup’s completion."],
      ["One Job", "A Job runs its task until completion. It does not schedule another run for the next day."],
      ["DaemonSet", "A DaemonSet keeps a Pod on each eligible node. It does not schedule backups for particular times."],
    ],
  },
  "concurrencypolicy": {
    pergunta: "A backup is still writing when the next scheduled run is due. You want the active backup to finish and skip that scheduled time. Which policy fits?",
    opcoes: [
      ["concurrencyPolicy: Forbid", "Forbid leaves the active Job running and prevents the same CronJob from starting another at that scheduled time."],
      ["concurrencyPolicy: Allow", "Allow is the default. The second Job starts on schedule, so both may write at the same time."],
      ["concurrencyPolicy: Replace", "Replace stops the active Job to start the new one. Here the active backup needs to finish."],
    ],
  },
  "timezone": {
    pergunta: "The controller manager uses UTC. The backup should run at 3 a.m. in Brasília with schedule 0 3 * * *. Which setting fits?",
    opcoes: [
      ["timeZone: America/Sao_Paulo", "With this time zone, the CronJob interprets 3 a.m. in Brasília time."],
      ["timeZone: Etc/UTC", "With this time zone, the scheduled Job starts at 3 a.m. UTC, which is midnight in Brasília."],
      ["Omit timeZone from the manifest", "Without timeZone, the CronJob uses the controller manager’s local time zone. Here that is still UTC."],
    ],
  },
  "init-container": {
    pergunta: "Before the app starts, the Pod must download a file and finish that preparation successfully. Where should the step go?",
    opcoes: [
      ["In a regular init container", "The kubelet waits for the init container to complete successfully before starting the app."],
      ["In another entry in containers", "The main containers do not have this completion barrier between them. A regular init container enforces the required order."],
      ["In a sidecar that keeps running", "A sidecar is meant to run alongside the application. This preparation must finish before the app starts."],
    ],
  },
  "sidecar": {
    pergunta: "A helper must collect logs while the app runs, inside the same Pod. What role does the helper have?",
    opcoes: [
      ["Sidecar", "A sidecar runs alongside the main container and supports it. The two containers can share a volume with the logs."],
      ["An init container that finishes before the app", "That init container handles a setup step. Once it exits, it can no longer collect new logs."],
      ["A separate Job", "A Job tracks a task to completion. It is not a continuously running helper inside the app’s Pod."],
    ],
  },
  "sidecar-nativo": {
    pergunta: "Which configuration starts a helper in initContainers and keeps it running alongside the app?",
    opcoes: [
      ["restartPolicy: Always on the initContainers entry", "That entry is a native sidecar. Once it starts, initialization can continue and the app can start."],
      ["A regular entry in initContainers without Always", "A regular init container must complete before the app starts. It does not stay running as a helper."],
      ["restartPolicy: Always only on the Pod spec", "The Pod policy does not turn a regular init container into a native sidecar. Set the field on the initContainers entry."],
    ],
  },
  "backofflimit": {
    pergunta: "A Job keeps failing. Which field limits how many failures it tolerates before it is marked failed?",
    opcoes: [
      ["backoffLimit", "backoffLimit sets the Job’s failure limit. A growing delay between attempts helps avoid immediate repeated failures."],
      ["completions", "completions sets how many successful runs are needed. The failure limit is configured separately."],
      ["parallelism", "parallelism limits how many Pods can run at once. It does not decide when the Job gives up."],
    ],
  },
  "liveness": {
    pergunta: "A process is still running but gets stuck and only recovers after a restart. Which probe can make the kubelet restart it?",
    opcoes: [
      ["Liveness probe", "A liveness probe checks whether the process still works. Consecutive failures up to the configured threshold cause a restart."],
      ["Readiness probe", "Readiness indicates whether a Pod can receive traffic. A readiness failure alone does not restart the container."],
      ["Startup probe", "Startup is for initialization. Use liveness to detect hangs after the app has started."],
    ],
  },
  "readiness": {
    pergunta: "A Pod should temporarily stop receiving Service traffic while it is unhealthy, with its container left running. Which probe fits?",
    opcoes: [
      ["Readiness probe", "Readiness controls whether a Pod is ready to receive Service traffic. The Pod becomes eligible again when the probe passes."],
      ["Liveness probe", "Repeated liveness failures can restart the container. Here the goal is to pause traffic while keeping it running."],
      ["Startup probe", "Startup protects the initialization phase. It does not track readiness throughout the app’s lifetime."],
    ],
  },
  "startup": {
    pergunta: "An app takes two minutes to initialize. How can you prevent liveness from restarting it during that time while keeping the later checks?",
    opcoes: [
      ["Configure a startup probe with enough time", "Until the startup probe passes, the kubelet delays liveness and readiness. Once it passes, the regular checks take over."],
      ["Raise the memory limit", "A memory limit controls memory consumption. It does not delay probes during startup."],
      ["Configure only readiness", "Readiness can hold back traffic, but does not delay a liveness probe that is already configured."],
    ],
  },
  "requests": {
    pergunta: "The scheduler needs to find room for 250 millicores and 128 MiB of memory. Which values does it use to decide whether the Pod fits?",
    opcoes: [
      ["CPU and memory requests", "The scheduler compares requests with remaining allocatable resources on the node. This happens before the containers start."],
      ["The current kubectl top readings", "kubectl top reports observed usage. Scheduling uses declared requests rather than only the usage at that instant."],
      ["The limits in every case", "Limits bound consumption. When requests are defined, the scheduler uses requests to decide what fits."],
    ],
  },
  "limits": {
    pergunta: "One container exceeds its CPU limit and another tries to exceed its memory limit. What typically happens?",
    opcoes: [
      ["CPU can be throttled and memory can cause OOMKilled", "The system restricts available CPU time. On reaching the memory limit, the kernel may kill the process."],
      ["Both containers automatically gain replicas", "Limits control resource use per container. Increasing replicas requires a separate mechanism, such as HPA with suitable metrics."],
      ["CPU triggers OOMKilled and memory just gets slower", "OOMKilled refers to memory exhaustion. CPU limits usually restrict the amount of processing time."],
    ],
  },
  "hpa": {
    pergunta: "CPU use changes throughout the day. You want the replica count to follow a configured target. Which resource fits?",
    opcoes: [
      ["HorizontalPodAutoscaler", "An HPA reads metrics and adjusts the target’s desired replica count within the configured minimum and maximum."],
      ["CPU limits", "A limit controls CPU use per container. The replica count stays the same without a scaling mechanism."],
      ["ResourceQuota", "A quota limits overall namespace consumption. It does not scale replicas in response to load."],
    ],
  },
  "oomkilled": {
    pergunta: "The status reports OOMKilled as the last exit reason. Where should you start investigating?",
    opcoes: [
      ["Check the container’s memory use and limit", "OOMKilled means the kernel killed the process due to memory exhaustion. Compare its use and limit, and check node memory if needed."],
      ["Check that the tag exists in the registry", "A missing tag typically prevents the image from downloading. OOMKilled indicates that a process had already started."],
      ["Change the Service port", "The port affects traffic, but the recorded reason points to memory. Start with memory settings and consumption."],
    ],
  },
  "qos": {
    pergunta: "A Pod sets equal CPU and memory requests and limits on all its containers. Which QoS class does it get?",
    opcoes: [
      ["Guaranteed", "Equal requests and limits for both resources across all containers meet the criteria for Guaranteed."],
      ["BestEffort", "BestEffort applies when none of the containers specify CPU or memory requests or limits."],
      ["Burstable", "Burstable includes Pods with resource settings that fail the Guaranteed criteria. Here all the required pairs are equal."],
    ],
  },
  "metrics-server": {
    pergunta: "kubectl top pods cannot find the CPU and memory metrics API. In a cluster using the standard setup, which component should you inspect?",
    opcoes: [
      ["metrics-server", "metrics-server supplies resource metrics to kubectl top and to HPAs that use those metrics."],
      ["CoreDNS", "CoreDNS resolves names. It does not provide the CPU and memory data queried by kubectl top."],
      ["kube-proxy", "kube-proxy configures Service traffic. It does not publish the resource metrics API."],
    ],
  },
  "resourcequota": {
    pergunta: "You want to cap the total Pods and summed requests within a namespace. Which resource fits?",
    opcoes: [
      ["ResourceQuota", "A ResourceQuota limits combined namespace consumption. The API can reject new objects that would exceed the quota."],
      ["LimitRange", "LimitRange applies defaults or limits to individual objects. Use ResourceQuota to cap the namespace’s total."],
      ["HorizontalPodAutoscaler", "An HPA adjusts a target’s replicas. It does not set a shared ceiling for the whole namespace."],
    ],
  },
  "limitrange": {
    pergunta: "New containers in a namespace should get default requests when they omit them. Which object should you configure?",
    opcoes: [
      ["LimitRange", "A LimitRange can supply defaults when new Pods are admitted. It can also enforce minimum and maximum values."],
      ["ResourceQuota", "ResourceQuota limits the namespace total. It does not fill in default values for each container."],
      ["Resource requests on one Deployment", "Those settings cover Pods from that Deployment. Use LimitRange to apply defaults across the namespace."],
    ],
  },
  "taint": {
    pergunta: "node-2 has the taint dedicado=gpu:NoSchedule. A Pod gets the matching toleration. What changes?",
    opcoes: [
      ["node-2 becomes an option for the Pod", "The toleration lets the Pod pass the filter for that taint. The scheduler still checks other requirements, and the Pod can land elsewhere."],
      ["The Pod must run on node-2", "The toleration allows the scheduler to consider that node; it does not require that destination. Add a nodeSelector or required affinity to restrict placement."],
      ["Existing Pods leave node-2", "NoSchedule restricts new scheduling. By itself it does not evict Pods already on the node."],
    ],
  },
  "affinity": {
    pergunta: "A Pod must run on nodes labeled disco=ssd and should prefer zone A if possible. Which rules express both?",
    opcoes: [
      ["nodeSelector for disco=ssd and preferred nodeAffinity for zone A", "The nodeSelector requires the SSD label. Preferred affinity gives zone A an advantage but allows another eligible node."],
      ["Preferred affinity for both conditions", "A preference can be bypassed when no ideal option exists. The SSD in this scenario is required."],
      ["A toleration for disco=ssd", "A toleration lets the Pod pass a taint. It does not require the node to have a particular label."],
    ],
  },
  "drain": {
    pergunta: "A node is going into maintenance. What blocks new scheduling and attempts to remove eligible Pods already there?",
    opcoes: [
      ["kubectl drain", "Drain marks the node unschedulable and attempts to evict eligible Pods, respecting rules such as PodDisruptionBudgets."],
      ["kubectl cordon", "Cordon blocks new scheduling, leaving existing Pods where they are. Drain also attempts to remove them."],
      ["kubectl uncordon", "Uncordon lets new Pods be scheduled again. Use it after maintenance is complete."],
    ],
  },
  "pdb": {
    pergunta: "An application has three ready Pods. During a drain, at least two must stay available. Which rule should you use?",
    opcoes: [
      ["A PodDisruptionBudget with minAvailable: 2", "A PDB limits voluntary evictions. If removing another Pod would leave fewer than two available, the drain has to wait."],
      ["replicas: 2 on the Deployment", "This lowers the desired count to two. It does not protect two replicas from drain evictions."],
      ["A liveness probe", "A liveness probe checks the container and can restart it. It does not limit voluntary evictions."],
    ],
  },
  "antiafinidade": {
    pergunta: "Two Pods labeled app=backup must not share a node. Which rule expresses that?",
    opcoes: [
      ["Required podAntiAffinity using kubernetes.io/hostname", "The rule checks the labels of other Pods. Using hostname as the domain keeps matching Pods off the same node."],
      ["nodeSelector with app=backup", "A nodeSelector checks node labels instead of other Pod labels. It does not separate replicas from one another."],
      ["Required podAffinity using kubernetes.io/hostname", "Pod affinity places matching Pods close together. This scenario calls for separation."],
    ],
  },
  "espalhamento": {
    pergunta: "Five replicas should span three zones with at most one Pod of difference between zones. What expresses this goal?",
    opcoes: [
      ["topologySpreadConstraints with maxSkew: 1 per zone and DoNotSchedule", "The constraint counts matching Pods by zone and blocks a new placement that would exceed the skew limit."],
      ["Only replicas: 5", "The count specifies how many replicas to run. It does not require the scheduler to distribute them across zones."],
      ["Required podAntiAffinity allowing at most one Pod per zone", "With three zones, this rule only fits three Pods. The requested distribution lets a zone have two replicas."],
    ],
  },
  "priorityclass": {
    pergunta: "A high-priority Pod cannot fit, but removing lower-priority Pods would free enough space. What can happen?",
    opcoes: [
      ["The scheduler may preempt lower-priority Pods", "If the class allows preemption and removing those Pods would make a node eligible, the scheduler may select lower-priority victims."],
      ["The scheduler ignores all taints for the high-priority Pod", "Priority helps decide which Pods give up resources. It does not replace tolerations or override placement requirements."],
      ["The kubelet increases the node’s CPU capacity", "A priority setting cannot increase the node’s CPU capacity. Preemption frees resources that were already occupied."],
    ],
  },
  "node-notready": {
    pergunta: "A node becomes unreachable and shows NotReady. What is expected for a standalone Pod and a Deployment Pod?",
    opcoes: [
      ["The Deployment can replace its replica elsewhere. A standalone Pod has no controller to replace it.", "Once the Deployment Pod is removed from the replica count, its controller can create a replacement. The scheduler only places the new Pod."],
      ["The scheduler moves both existing Pods to a different node", "A Pod stays bound to its assigned node. Recovery on a different node requires a new Pod."],
      ["The kubelet restarts both Pods on another node", "The kubelet acts on its own node. Replacing a replica elsewhere requires a controller and new scheduling."],
    ],
  },
  "rbac": {
    pergunta: "A user should be able to list Pods only in the vendas namespace. What grants that permission?",
    opcoes: [
      ["A Role with list on pods and a RoleBinding in vendas", "The Role defines the allowed operation. The RoleBinding grants it to the user within that namespace."],
      ["Only a Role with the list rule", "A Role defines the rule, but someone must receive it through a binding."],
      ["A NetworkPolicy allowing traffic", "NetworkPolicy controls connections. It does not authorize operations on the Kubernetes API."],
    ],
  },
  "serviceaccount": {
    pergunta: "An app in a Pod needs to authenticate to the Kubernetes API. What identity should you assign to the Pod?",
    opcoes: [
      ["A ServiceAccount", "A Pod can use a ServiceAccount as its identity. RBAC assigns permissions to that identity separately."],
      ["A Role", "A Role describes permissions and can be granted to a ServiceAccount. The Pod’s identity is the ServiceAccount."],
      ["The namespace name as a username", "A namespace organizes objects. It is not the identity a Pod uses to make requests."],
    ],
  },
  "networkpolicy": {
    pergunta: "There are no network policies for the database yet. How can you allow only Pods labeled app=frontend to connect?",
    opcoes: [
      ["A NetworkPolicy with a selector and an ingress rule", "The policy selects the database Pods and allows incoming connections from frontend Pods. The network plugin must support enforcing the policy."],
      ["A RoleBinding for the frontend ServiceAccount", "A RoleBinding grants API permissions. It does not filter connections between Pods."],
      ["A Secret with the database password", "The password protects database authentication. It does not stop other Pods from opening a network connection to the database."],
    ],
  },
  "clusterrole": {
    pergunta: "You have a read-only ClusterRole and want to grant it to a team only in the vendas namespace. What binding fits?",
    opcoes: [
      ["A RoleBinding in vendas that references the ClusterRole", "The RoleBinding applies the role’s permissions to resources in its namespace. The ClusterRole can be reused in other namespaces with their own bindings."],
      ["A ClusterRoleBinding", "That binding grants permissions across the cluster. The team only needs access in vendas."],
      ["Only the ClusterRole", "Defining the role does not grant it to anyone. The team needs a binding with the right scope."],
    ],
  },
  "securitycontext": {
    pergunta: "A container must run as a non-root user with a read-only root filesystem. Where should these settings go?",
    opcoes: [
      ["In the container securityContext", "This is where runAsNonRoot and readOnlyRootFilesystem are configured. They affect how the process runs."],
      ["In a NetworkPolicy", "A NetworkPolicy controls connections. It does not choose the process user or set filesystem permissions."],
      ["In a ServiceAccount", "A ServiceAccount is the Pod’s identity for API requests. It does not set the Linux user or filesystem mode."],
    ],
  },
  "pod-security": {
    pergunta: "New Pods that fail the restricted profile should be rejected in a namespace. What should you configure?",
    opcoes: [
      ["Pod Security Admission with enforce: restricted on the namespace", "Enforce rejects Pods that violate the profile. The namespace selects it using the pod-security.kubernetes.io/enforce label."],
      ["Pod Security Admission with warn: restricted", "Warn reports violations and allows creation. Use enforce to reject the Pod."],
      ["A container security probe", "Probes check processes that are starting or running. This policy is evaluated by the API before admitting the Pod."],
    ],
  },
  "events": {
    pergunta: "A Pod is Pending and you want to know why the scheduler has not found a node. Where should you look first?",
    opcoes: [
      ["Events shown by kubectl describe pod", "Events such as FailedScheduling record the attempt and its reason. They can exist before the container has even started."],
      ["The application logs", "Without a node, the application has not started and may not have logs. Look at the scheduler’s Events for the reason."],
      ["The Service IP", "The Service IP is for connections. It does not record why the scheduler rejected nodes."],
    ],
  },
  "logs": {
    pergunta: "After a restart, you want to see what the previous container wrote before it failed. Which command fits?",
    opcoes: [
      ["kubectl logs POD --previous", "The --previous option reads the previous instance’s output when available. Use -c to select the container in a multi-container Pod."],
      ["kubectl logs POD with no options", "Without --previous, the command normally shows the current instance. The failure message may be in the previous one."],
      ["kubectl get events", "Events tell you what cluster components observed. Output written by the app is in its logs."],
    ],
  },
  "crashloopbackoff": {
    pergunta: "A container starts and exits repeatedly. You see CrashLoopBackOff. What is a good first step?",
    opcoes: [
      ["Check kubectl logs POD --previous and the last exit reason", "The status means the kubelet is spacing out restart attempts. The previous output and exit reason help identify the cause."],
      ["Increase the replica count first", "More replicas can repeat the same failure. Find out why the container exits before scaling."],
      ["Change the Service address", "The Service may be unreachable because of the failures. Changing its address does not fix the process exit."],
    ],
  },
  "imagepullbackoff": {
    pergunta: "A Pod has a node, but its status is ImagePullBackOff. What should you check first?",
    opcoes: [
      ["The image, tag, and registry access in Events", "The kubelet could not pull the image and is waiting to retry. Events help distinguish a bad name, missing access, or a network problem."],
      ["The app logs with kubectl logs", "The container may not have started and may have no logs. Start with the image pull Events."],
      ["The Deployment replica count", "More replicas would still ask for the same image. First fix the problem that prevents the pull."],
    ],
  },
  "pending": {
    pergunta: "A Pod is Pending. Which clue distinguishes a missing node assignment from a delay after scheduling?",
    opcoes: [
      ["Check the NODE column and the Pod’s Events", "Without an assigned node, FailedScheduling can explain the delay. With a node assigned, look for volume, image, or startup problems."],
      ["Check whether the Pod and Service share a name", "Pod and Service names are independent. To understand Pending, inspect node assignment and Events."],
      ["Read only the restart count", "Pending can happen before any container starts. The restart count alone does not show the cause."],
    ],
  },
  "createcontainerconfigerror": {
    pergunta: "A Pod reports CreateContainerConfigError and uses an environment variable from a Secret. Where should you look?",
    opcoes: [
      ["In Events, checking whether the referenced Secret and key exist", "The kubelet must resolve references before starting the container. A missing Secret or wrong key can prevent it from assembling the configuration."],
      ["In the previous application instance’s logs", "There may be no previous instance. This error occurs before the container starts, and Events identify the rejected configuration."],
      ["In the Service forwarding rules", "A Service forwards connections. It does not supply the keys the kubelet uses to assemble container settings."],
    ],
  },
  "helm": {
    pergunta: "You have a chart and want to install it with custom image and replica values. Which tool also tracks the installation?",
    opcoes: [
      ["Helm", "Helm renders the chart templates with values and manages the installation as a release."],
      ["Kustomize", "Kustomize adjusts existing manifests. This scenario uses charts, values, and Helm releases."],
      ["CoreDNS", "CoreDNS resolves names in a cluster. It does not install groups of manifests."],
    ],
  },
  "release": {
    pergunta: "The same chart was installed twice with different names and values. What is each installation?",
    opcoes: [
      ["A Helm release", "Each release is an installed instance of the chart with its own revision history."],
      ["A different chart for each installation", "The chart is the reusable package. Helm can create two releases from the same chart."],
      ["A mandatory new namespace", "Installations may use different namespaces, but that does not define a release. The Helm-managed installation does."],
    ],
  },
  "kustomize": {
    pergunta: "You have existing YAML manifests and want to change image and replica settings without turning them into templates. Which tool fits?",
    opcoes: [
      ["Kustomize", "Kustomize applies adjustments to existing manifests. kubectl kustomize can show the resulting YAML before you apply it."],
      ["Helm as a release manager", "Helm combines charts with values and tracks releases. This scenario calls for changes to plain YAML without templates."],
      ["The Kubernetes scheduler", "The scheduler picks nodes for Pods. It does not generate variations of manifests."],
    ],
  },
  "overlay": {
    pergunta: "Dev and production share a Deployment but use different images and replica counts. How can Kustomize build both versions without duplicating the shared YAML?",
    opcoes: [
      ["A common base and one overlay per environment", "The base holds shared objects. Each overlay references the base and supplies its adjustments without copying the whole Deployment."],
      ["Copy all files and maintain two independent bases", "That works, but duplicates shared configuration. A base and overlays make common fixes easier to apply to both environments."],
      ["Put all adjustments in the base namespace", "Settings in the base affect the environments that use it. Different values belong in their respective overlays."],
    ],
  },
  "gitops": {
    pergunta: "A GitOps tool has automatic sync and self-healing enabled. Someone changes a managed image directly in the cluster. Where should the permanent change go?",
    opcoes: [
      ["In the Git repository that supplies the desired state", "The reconciler compares the cluster with Git and corrects drift when self-healing is on. A durable change starts in the versioned manifest."],
      ["Only through kubectl edit in the cluster", "The change might appear briefly, but self-healing can restore the value declared in Git."],
      ["In the deploy machine’s command history", "Command history records local commands. It is not the source the reconciler reads."],
    ],
  },
  "crd-operator": {
    pergunta: "You want a Backup resource in the API and want it to trigger Jobs. What pieces do you need?",
    opcoes: [
      ["A CRD for Backup and an Operator that watches Backup objects", "The CRD registers the new object type. The Operator observes those objects and implements actions such as creating or tracking Jobs."],
      ["Only the CRD", "The API can accept the object, but storing configuration does not run a backup. A controller needs to act on it."],
      ["Only the Operator, without registering the type in the API", "A controller can watch existing types. Custom Backup objects also need a registered type."],
    ],
  },
};
