# Déploiement Kubernetes — Guichet Unique

Manifestes Kubernetes pour déployer le Guichet Unique sur un cluster
(minikube, docker-desktop, ou un cluster de production).

> ⚠️ Le prototype tourne au quotidien sur **Docker Compose** (`docker-compose.yml`).
> Ces manifestes montrent comment l'industrialiser sur **Kubernetes** : haute
> disponibilité (plusieurs réplicas), montée en charge, déploiement sans coupure.

## Arborescence

```
k8s/
├── namespace.yaml                 # namespace "guichet-unique"
├── configmaps/
│   └── guichet-config.yaml        # variables NON sensibles
├── secrets/
│   └── guichet-secrets.yaml       # mots de passe, clés (dev only)
├── deployments/
│   ├── postgres.yaml              # StatefulSet + Service headless + PVC
│   ├── redis.yaml                 # StatefulSet + Service headless
│   ├── auth-service.yaml          # Deployment (2 réplicas)
│   ├── demandes-service.yaml      # Deployment (2 réplicas)
│   ├── notification-service.yaml  # Deployment (1 réplica)
│   └── api-gateway.yaml           # Deployment (2 réplicas)
├── services/
│   └── microservices.yaml         # Services ClusterIP + NodePort (gateway)
├── ingress.yaml                   # accès via nom de domaine (optionnel)
└── README.md
```

## Correspondance avec docker-compose.yml

| Docker Compose | Kubernetes |
|----------------|------------|
| `service:` | `Deployment` (sans état) ou `StatefulSet` (BDD) |
| `environment:` | `ConfigMap` (non sensible) + `Secret` (sensible) |
| `ports:` | `Service` (ClusterIP interne, NodePort/Ingress externe) |
| `volumes:` | `PersistentVolumeClaim` (via `volumeClaimTemplates`) |
| `healthcheck:` | `readinessProbe` + `livenessProbe` |
| `depends_on:` | probes + résilience applicative (retry) |
| nom de conteneur | nom de `Service` (DNS interne du cluster) |

---

## Déploiement pas à pas (minikube)

### 1. Démarrer le cluster
```bash
minikube start
kubectl config use-context minikube
```

### 2. Construire les images dans le démon Docker de minikube
Les Deployments utilisent `imagePullPolicy: IfNotPresent` avec des images locales.
Il faut donc les construire **dans** minikube :

```bash
eval $(minikube docker-env)        # pointe Docker vers minikube

docker build -t guichet/auth-service:1.0         services/auth-service
docker build -t guichet/demandes-service:1.0     services/demandes-service
docker build -t guichet/notification-service:1.0 services/notification-service
docker build -t guichet/api-gateway:1.0          services/api-gateway
```

### 3. Créer le namespace, la config et les secrets
```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmaps/guichet-config.yaml
kubectl apply -f k8s/secrets/guichet-secrets.yaml
```

### 4. Charger les migrations SQL dans une ConfigMap
(PostgreSQL les exécute automatiquement au premier démarrage)
```bash
kubectl create configmap db-migrations \
  --from-file=database/migrations/ \
  -n guichet-unique
```

### 5. Déployer les bases puis les services
```bash
kubectl apply -f k8s/deployments/postgres.yaml
kubectl apply -f k8s/deployments/redis.yaml
# attendre que postgres et redis soient prêts :
kubectl wait --for=condition=ready pod -l app=postgres -n guichet-unique --timeout=120s

kubectl apply -f k8s/deployments/        # tous les microservices
kubectl apply -f k8s/services/           # tous les Services
```

### 6. Vérifier
```bash
kubectl get pods    -n guichet-unique
kubectl get svc     -n guichet-unique
kubectl logs -l app=auth-service -n guichet-unique
```

### 7. Accéder à l'application
```bash
minikube service api-gateway -n guichet-unique --url
# → renvoie une URL type http://192.168.49.2:30000
```

---

## Commandes utiles pour la démonstration (soutenance)

```bash
# Montrer la haute disponibilité : tuer un pod, il est recréé automatiquement
kubectl delete pod -l app=auth-service -n guichet-unique
kubectl get pods -n guichet-unique -w

# Montée en charge manuelle
kubectl scale deployment auth-service --replicas=4 -n guichet-unique

# Montée en charge automatique (HPA) selon le CPU
kubectl autoscale deployment auth-service --cpu-percent=70 --min=2 --max=6 -n guichet-unique

# Mise à jour sans coupure (rolling update)
kubectl set image deployment/auth-service auth-service=guichet/auth-service:1.1 -n guichet-unique
kubectl rollout status deployment/auth-service -n guichet-unique
```

---

## Alternative production : Helm (charts officiels)

Tu as ajouté les dépôts Helm `bitnami` et `mosip`. En production réelle, on
remplacerait certains éléments par des charts éprouvés :

```bash
# Base de données et cache via Bitnami (au lieu des StatefulSets ci-dessus)
helm install postgres bitnami/postgresql -n guichet-unique
helm install redis    bitnami/redis      -n guichet-unique

# La VRAIE plateforme MOSIP via son chart officiel
# → il suffirait alors de passer NODE_ENV=production dans la ConfigMap
#   pour que l'auth-service appelle le vrai MOSIP au lieu du mock.
helm install mosip mosip/mosip-... -n mosip
```

C'est exactement le scénario « mock → vrai MOSIP » : le code applicatif ne
change pas, seule la configuration (`NODE_ENV`, `MOSIP_BASE_URL`) évolue.
