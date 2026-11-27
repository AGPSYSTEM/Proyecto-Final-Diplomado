# Proyecto Final · ESUMER OpsHub (De código a infraestructura en producción)

Despliegue completo en **AWS** de una aplicación web y API REST contenerizada con **Docker**, provisionada con **Terraform** en arquitectura de **alta disponibilidad Multi-AZ** detrás de un **Application Load Balancer (ALB)**, configurada y endurecida de forma idempotente con **Ansible**.

---

## 1. Descripción de la aplicación

- **Nombre:** **ESUMER OpsHub** — Monitor de Alta Disponibilidad y Gestor de Incidentes DevOps (`v2.0.0`).
- **Origen:** aplicación nueva desarrollada específicamente para este proyecto final con **arquitectura desacoplada**:
  - **Frontend:** **React 19 + Vite** con separación estricta entre estructura (componentes JSX), lógica/API (`src/services/api.js`) y estilos (`src/styles/variables.css`, `global.css`, `components.css`).
  - **Backend:** **Flask + Gunicorn** exponiendo la API REST (`/health`, `/api/info`, `/api/incidents`) y sirviendo los artefactos estáticos compilados del SPA.
  - **Empaquetado Docker multi-stage:** la etapa 1 (`node:22-alpine`) compila el frontend React/Vite y la etapa 2 (`python:3.12-slim`, usuario no-root `appuser`) empaqueta únicamente el runtime final sin Node.js ni `node_modules`.
- **Propósito y funcionalidad real:**
  - Interfaz web React (`GET /`) que identifica visualmente (color e insignia diferenciados) **qué instancia EC2 y qué Availability Zone** respondieron detrás del ALB (`us-east-2a` en azul índigo vs. `us-east-2b` en verde esmeralda).
  - Probador interactivo de balanceo ALB (6 peticiones consecutivas a `/api/info` con resumen por AZ en vivo).
  - **API REST CRUD** funcional (`/api/incidents`: listar `GET`, crear `POST`, filtrar por estado en React, actualizar estado `PATCH`, eliminar `DELETE`) y metadatos de nodo (`GET /api/info`).
  - **Endpoint de salud** (`GET /health`) que responde `HTTP 200` con estado, nodo, AZ, ID de contenedor y *uptime*, consumido directamente por los *health checks* del Target Group del ALB.

### Variables de configuración (sin credenciales reales)

Documentadas en [app/.env.example](app/.env.example) y renderizadas por nodo mediante Ansible ([ansible/templates/app.env.j2](ansible/templates/app.env.j2)):

| Variable | Ejemplo | Descripción |
|---|---|---|
| `APP_NAME` | `ESUMER OpsHub` | Nombre visible de la aplicación |
| `APP_ENV` | `production` | Entorno de ejecución |
| `APP_VERSION` | `2.0.0` | Versión publicada y etiqueta de la imagen Docker |
| `APP_PORT` | `8000` | Puerto TCP interno de Gunicorn |
| `NODE_NAME` | `ec2-web-1` | Identificador del nodo EC2 inyectado por Ansible |
| `NODE_AZ` | `us-east-2a` | Availability Zone del nodo |
| `DATA_FILE` | `/data/incidents.json` | Ruta del archivo JSON en el volumen montado |

---

## 2. Diagrama de arquitectura

```mermaid
flowchart TB
    USER["Usuario / Navegador<br/>(HTTP :80)"] -->|Puerto 80 TCP| ALB_SG
    ADMIN["Estación Administrativa<br/>(IP autorizada /32 · SSH :22)"] -->|SSH + Ansible| EC2_SG_A & EC2_SG_B

    subgraph AWS["AWS Region: us-east-2 · VPC 10.20.0.0/16 (esumer-opshub-vpc)"]
        IGW["Internet Gateway<br/>(0.0.0.0/0)"]

        subgraph ALB_LAYER["Capa de Balanceo Público (Multi-AZ)"]
            ALB_SG["SG ALB: in 80/tcp 0.0.0.0/0 · out 8000/tcp -> SG EC2"]
            ALB["Application Load Balancer<br/>esumer-opshub-alb · HTTP :80"]
            TG["Target Group (HTTP :8000)<br/>Health Check: GET /health (200 OK)"]
            ALB_SG --> ALB --> TG
        end

        subgraph AZ_A["Availability Zone: us-east-2a · Subnet 10.20.1.0/24"]
            EC2_SG_A["SG EC2: in 8000 SOLO desde SG ALB · in 22 SOLO desde /32"]
            EC2_A["EC2 ec2-web-1 (Ubuntu 24.04 LTS)<br/>IMDSv2 · EBS cifrado · IAM Role SSM+ReadTags<br/>Hardening: SSH + UFW + Fail2ban"]
            DOCKER_A["Docker Container: esumer-opshub:2.0.0<br/>React+Vite + Flask · USER appuser · cap_drop ALL<br/>restart: unless-stopped · :8000"]
            EC2_SG_A --> EC2_A --> DOCKER_A
        end

        subgraph AZ_B["Availability Zone: us-east-2b · Subnet 10.20.2.0/24"]
            EC2_SG_B["SG EC2: in 8000 SOLO desde SG ALB · in 22 SOLO desde /32"]
            EC2_B["EC2 ec2-web-2 (Ubuntu 24.04 LTS)<br/>IMDSv2 · EBS cifrado · IAM Role SSM+ReadTags<br/>Hardening: SSH + UFW + Fail2ban"]
            DOCKER_B["Docker Container: esumer-opshub:2.0.0<br/>React+Vite + Flask · USER appuser · cap_drop ALL<br/>restart: unless-stopped · :8000"]
            EC2_SG_B --> EC2_B --> DOCKER_B
        end

        TG -->|HTTP :8000| EC2_SG_A
        TG -->|HTTP :8000| EC2_SG_B
    end
```

### Separación de responsabilidades

- **Terraform (`terraform/`):** crea el 100 % de la infraestructura de AWS (VPC, subredes en 2 AZ, IGW, tabla de rutas, Security Groups, rol IAM de mínimo privilegio, ALB, Target Group, Listener, par de llaves SSH y 2 EC2). No instala Docker ni despliega la aplicación.
- **Ansible (`ansible/`):** configura el sistema operativo, instala Docker y Buildx, crea la cuenta de servicio y directorios, aplica el hardening Linux (OpenSSH, UFW y Fail2ban), sincroniza el código fuente, construye la imagen Docker y lanza el contenedor con política de reinicio automático.

---

## 3. Estructura del repositorio

```text
.
├── .gitignore
├── README.md
├── app/
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile                     # Multi-stage: Node 22 (React/Vite) -> Python 3.12 (Flask/Gunicorn)
│   ├── backend/
│   │   ├── app.py
│   │   └── requirements.txt
│   └── frontend/
│       ├── index.html
│       ├── package.json
│       ├── package-lock.json
│       ├── vite.config.js
│       └── src/
│           ├── App.jsx
│           ├── main.jsx
│           ├── components/
│           │   ├── HeroBanner.jsx
│           │   ├── IncidentForm.jsx
│           │   ├── IncidentList.jsx
│           │   ├── LoadBalancerTester.jsx
│           │   └── NodeMetrics.jsx
│           ├── services/
│           │   └── api.js
│           └── styles/
│               ├── components.css
│               ├── global.css
│               └── variables.css
├── terraform/
│   ├── alb.tf
│   ├── compute.tf
│   ├── iam.tf
│   ├── network.tf
│   ├── outputs.tf
│   ├── security.tf
│   ├── terraform.tfvars.example
│   ├── variables.tf
│   └── versions.tf
├── ansible/
│   ├── ansible.cfg
│   ├── inventory.ini.example
│   ├── site.yml
│   └── templates/
│       ├── 01-esumer-ssh-hardening.conf.j2
│       ├── app.env.j2
│       └── jail-sshd.local.j2
└── evidencias/
    ├── EVIDENCIAS.md
    ├── portal-alb-az-a.png
    └── portal-alb-az-b.png
```

---

## 4. Cómo reproducir el despliegue paso a paso

### Requisitos previos

- AWS CLI v2 autenticado (`aws login --profile esumer-lab --region us-east-2`).
- Terraform `>= 1.5.0`.
- Ansible (`ansible-core` + colecciones `community.docker` y `community.general`).

### Paso 1 · Provisionar la infraestructura AWS con Terraform

```bash
cd terraform
export AWS_PROFILE=esumer-lab

# Crear terraform.tfvars (excluido en .gitignore) con tu IP pública real /32
cp terraform.tfvars.example terraform.tfvars
curl -4 https://checkip.amazonaws.com
# Edita allowed_ssh_cidr = "<TU_IP_PUBLICA>/32" en terraform.tfvars

terraform init
terraform fmt -check
terraform validate
terraform plan -out=tfplan
terraform apply tfplan
terraform output
```

> **Gestión y protección de `terraform.tfstate`:** en este laboratorio el estado de Terraform se almacena localmente en `terraform/terraform.tfstate`, excluido del repositorio mediante `.gitignore` (junto con `terraform.tfvars` y archivos `*.pem`). En un entorno productivo colaborativo se migraría a un **backend remoto en S3 con cifrado KMS, versionado y bloqueo de estado (state locking)**.

### Paso 2 · Configurar servidores, aplicar hardening y desplegar con Ansible

```bash
cd ../ansible

# Crear inventario real (excluido en .gitignore) con las IP y AZ de `terraform output web_instances`
cp inventory.ini.example inventory.ini

# Validar conectividad y sintaxis
ansible-inventory -i inventory.ini --graph
ansible web_nodes -i inventory.ini -m ping
ansible-playbook -i inventory.ini site.yml --syntax-check

# 1.ª ejecución: hardening Linux + Docker + build + despliegue
ansible-playbook -i inventory.ini site.yml

# 2.ª ejecución: prueba de idempotencia (changed=0)
ansible-playbook -i inventory.ini site.yml
```

### Paso 3 · Verificar alta disponibilidad y prueba controlada de fallo

```bash
ALB_URL=$(cd ../terraform && terraform output -raw alb_url)
TG_ARN=$(cd ../terraform && terraform output -raw target_group_arn)

# Comprobar destinos saludables (2/2 healthy)
aws elbv2 describe-target-health --region us-east-2 --target-group-arn "$TG_ARN"

# Probar balanceo Multi-AZ detrás del ALB
for i in $(seq 1 6); do curl -sS "$ALB_URL/health"; echo; done

# Simular fallo en ec2-web-1 y comprobar continuidad en ec2-web-2
ansible ec2-web-1 -i inventory.ini -b -m command -a 'docker stop esumer-opshub'
# (Esperar ~30 s hasta que el Target Group marque ec2-web-1 como unhealthy)
for i in $(seq 1 4); do curl -sS "$ALB_URL/health"; echo; done

# Recuperar ec2-web-1 y confirmar retorno a 2/2 healthy
ansible ec2-web-1 -i inventory.ini -b -m command -a 'docker start esumer-opshub'
```

### Paso 4 · Limpieza de recursos en AWS

```bash
cd terraform
export AWS_PROFILE=esumer-lab
terraform plan -destroy
terraform destroy
```

---

## 5. Evidencias de funcionamiento

Todas las salidas reales de Terraform, AWS CLI, Ansible (1.ª y 2.ª ejecución idempotente), Docker, hardening, balanceo Multi-AZ y prueba controlada de failover + recuperación están documentadas en **[evidencias/EVIDENCIAS.md](evidencias/EVIDENCIAS.md)**.

Capturas reales obtenidas accediendo directamente a la URL pública del ALB:

| Nodo en `us-east-2a` (`ec2-web-1`) | Nodo en `us-east-2b` (`ec2-web-2`) |
|---|---|
| ![Portal servido desde us-east-2a](evidencias/portal-alb-az-a.png) | ![Portal servido desde us-east-2b](evidencias/portal-alb-az-b.png) |

---

## 6. Seguridad, decisiones técnicas y limitaciones

### Controles implementados

1. **Aislamiento de red en AWS (Security Groups encadenados):**
   - El ALB (`esumer-opshub-alb-sg`) acepta tráfico público únicamente en `80/tcp` y reenvía exclusivamente al puerto `8000/tcp` del Security Group de las EC2.
   - Las EC2 (`esumer-opshub-ec2-sg`) aceptan `8000/tcp` **únicamente desde el Security Group del ALB** (el acceso directo `http://<IP_EC2>:8000` desde Internet es bloqueado) y `22/tcp` **únicamente desde la IP administrativa `/32`** (validado además por regla en `variables.tf` que impide `0.0.0.0/0`).
   - El ALB tiene activado `drop_invalid_header_fields = true`.
2. **Hardening de Linux automatizado con Ansible (3 controles + cuentas de mínimo privilegio):**
   - **OpenSSH:** `/etc/ssh/sshd_config.d/01-esumer-hardening.conf` desactiva `PermitRootLogin`, `PasswordAuthentication`, `KbdInteractiveAuthentication` y `X11Forwarding`, fija `MaxAuthTries 3` y limita acceso a `AllowUsers ubuntu`. Un handler ejecuta `sshd -t` antes de reiniciar el servicio para no romper sesiones válidas.
   - **UFW:** política entrante `deny` por defecto, permitiendo `22/tcp` únicamente desde `admin_ssh_cidr` (`/32`) y `8000/tcp` únicamente desde el CIDR de la VPC (`10.20.0.0/16`). *(Nota técnica: Docker manipula cadenas NAT de `iptables` para puertos publicados; la protección perimetral del Security Group de AWS bloquea antes el tráfico directo desde Internet, logrando defensa en profundidad).*
   - **Fail2ban:** jail `sshd` habilitada con `backend = systemd`, `maxretry = 3`, `findtime = 10m`, `bantime = 15m` e `ignoreip` para la IP administrativa.
   - **Usuarios y directorios:** cuenta de servicio `appops` con `/usr/sbin/nologin` y sin `sudo`; directorios `/opt/esumer-app` (`0750`) y `.env` (`0640`) pertenecientes al grupo `deployers`.
3. **Hardening de contenedores Docker:**
   - Imagen oficial mínima `python:3.12-slim`.
   - Ejecución con usuario no-root `appuser` (UID/GID `10001`).
   - `--cap-drop=ALL`, `--security-opt=no-new-privileges:true`, límites de recursos (`256m` RAM, `0.5` CPU), `HEALTHCHECK` nativo y política `restart_policy: unless-stopped` + servicio `docker` habilitado al arranque.
4. **IAM y metadatos EC2:**
   - Rol IAM de mínimo privilegio (`esumer-opshub-ec2-role`) con `AmazonSSMManagedInstanceCore` (habilita acceso por AWS Systems Manager Session Manager) y solo lectura `ec2:DescribeTags`.
   - **IMDSv2 obligatorio** (`http_tokens = "required"`) y volúmenes raíz EBS GP3 **cifrados**.
   - Ningún archivo `.pem`, `.tfstate`, `terraform.tfvars` ni `inventory.ini` real se sube al repositorio.

### Limitaciones actuales y mejoras para producción real

- **Tráfico HTTP en el ALB:** la demostración usa el DNS nativo del ALB sobre HTTP (`:80`) al no contar con dominio propio. Para producción se registraría un dominio en **Route 53**, se emitiría un certificado TLS gratuito en **AWS Certificate Manager (ACM)** y se configuraría listener HTTPS (`:443`) con redirección obligatoria `80 → 443`.
- **Subredes públicas sin NAT Gateway:** se optó por subredes públicas con SG restrictivos + UFW para evitar el costo por hora del NAT Gateway en laboratorio. En producción las EC2 vivirían en **subredes privadas** sin IP pública, administradas exclusivamente por **AWS SSM Session Manager** (cerrando el puerto 22) y saliendo por NAT Gateway o VPC Endpoints.
- **Persistencia local por nodo:** los incidentes se guardan en `/data/incidents.json` en cada EC2; por tanto, un incidente creado en `ec2-web-1` no se replica automáticamente en `ec2-web-2`. En producción se usaría **Amazon RDS Multi-AZ** o **Amazon DynamoDB** en subredes privadas.
- **Auto Scaling, registro de imágenes y observabilidad:** en una fase siguiente se incorporarían un **Auto Scaling Group**, imágenes versionadas en **Amazon ECR**, pipeline CI/CD en **GitHub Actions** y métricas/alarmas centralizadas en **Amazon CloudWatch**.

---

## 7. Uso de Inteligencia Artificial

Durante el desarrollo de este proyecto se utilizó un asistente de inteligencia artificial (**Antigravity**) como herramienta de apoyo técnico para:
- Diseñar y estructurar la aplicación web/API **ESUMER OpsHub** y su `Dockerfile` no-root.
- Redactar y modularizar los archivos de infraestructura en Terraform y el playbook idempotente de Ansible siguiendo buenas prácticas de seguridad de las Clases 9 y 10.
- Apoyar en la verificación automatizada, pruebas de balanceo y failover sobre AWS, y en la redacción de la documentación técnica.

Todas las decisiones arquitectónicas, pruebas de red/hardening y demostraciones fueron ejecutadas y verificadas directamente sobre AWS.
