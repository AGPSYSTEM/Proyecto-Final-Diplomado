# Proyecto Final · EGG·OS Robotics Lab (De código a infraestructura en producción)

Despliegue completo en **AWS** de una plataforma futurista de **Robótica Virtual Holográfica 3D** con control gestual por cámara web (**React 19 + Vite + Three.js + MediaPipe Hand Tracking**), backend API REST (**Flask + Gunicorn**), empaquetado **Docker multi-stage**, provisionada con **Terraform** en arquitectura de **alta disponibilidad Multi-AZ** detrás de un **Application Load Balancer (ALB)**, y endurecida de forma idempotente con **Ansible**.

---

## 1. Descripción de la aplicación

- **Nombre:** **EGG·OS Robotics Lab** (`v3.0.0`) — Laboratorio Holográfico de Robótica Virtual 3D e Interfaz Gestual (inspirado en el laboratorio EGG Enterprises de *Yo Soy Franky*).
- **Origen:** aplicación nueva desarrollada específicamente para este proyecto final con **arquitectura desacoplada**:
  - **Frontend:** **React 19 + Vite + Three.js (WebGL 3D) + MediaPipe Tasks Vision (Hand Tracking)** con separación estricta entre componentes JSX, servicio API (`src/services/api.js`) y hojas de estilo (`src/styles/variables.css`, `global.css`, `hud.css`, `panels.css`).
  - **Backend:** **Flask + Gunicorn** exponiendo la API REST (`/health`, `/api/info`, `/api/robots`, `/api/robots/:id/modules/:key`, `/api/diagnostics`) y sirviendo los artefactos estáticos compilados del SPA.
  - **Empaquetado Docker multi-stage:** la etapa 1 (`node:22-alpine`) compila React + Three.js + MediaPipe y la etapa 2 (`python:3.12-slim`, usuario no-root `appuser`) empaqueta únicamente el runtime final sin Node.js ni `node_modules`.
- **Propósito y funcionalidad real:**
  - **Holograma 3D interactivo (`Holograma 3D`):** androide modular en Three.js con 6 subsistemas seleccionables en 3D (*Núcleo Neural AI*, *Matriz de Visión Óptica*, *Chasis Bio-Mecánico*, *Batería de Fusión*, *Actuadores Motrices*, *Enlace Cloud AWS*), vista explotada (*Exploded View*), modo malla 3D, onda de escaneo biométrico y calibración en vivo contra el backend.
  - **Control gestual real por cámara web (`EGG Vision`):** detección de los 21 puntos de la mano en tiempo real con esqueleto neón cian:
    - *Pellizco (pulgar + índice):* rotar el holograma 3D en el aire o hacer clic aéreo sobre botones/pestañas.
    - *Dos manos (separar/juntar):* controlar la vista explotada 3D y el zoom en el aire.
    - *Señalar con el índice:* proyectar el cursor holográfico aéreo.
    - *Palma abierta (5 dedos):* disparar la onda de escaneo biométrico.
    - *Fallback total con mouse/táctil* cuando no hay cámara o en conexiones HTTP sin flag local.
  - **Gestión CRUD de Prototipos (`Prototipos`):** crear, proyectar en 3D con frecuencia cromática propia, cambiar estado y eliminar prototipos robóticos (`/api/robots`).
  - **Bitácora de Telemetría y Diagnósticos (`Telemetría`):** CRUD filtrable por estado (`/api/diagnostics`).
  - **Monitor Cloud AWS Multi-AZ (`Cloud AWS · ALB`):** muestra en vivo el nodo EC2 y la Availability Zone que respondió (`us-east-2a` en azul vs. `us-east-2b` en esmeralda), incluye probador interactivo de 6 peticiones al ALB y verifica `/health` (`HTTP 200`).

### Variables de configuración (sin credenciales reales)

Documentadas en [app/.env.example](app/.env.example) y renderizadas por nodo mediante Ansible ([ansible/templates/app.env.j2](ansible/templates/app.env.j2)):

| Variable | Ejemplo | Descripción |
|---|---|---|
| `APP_NAME` | `EGG·OS Robotics Lab` | Nombre visible de la plataforma |
| `APP_ENV` | `production` | Entorno de ejecución |
| `APP_VERSION` | `3.0.0` | Versión publicada y etiqueta de la imagen Docker |
| `APP_PORT` | `8000` | Puerto TCP interno de Gunicorn |
| `NODE_NAME` | `ec2-web-1` | Identificador del nodo EC2 inyectado por Ansible |
| `NODE_AZ` | `us-east-2a` | Availability Zone del nodo |
| `DATA_FILE` | `/data/robotics_lab.json` | Ruta de persistencia JSON en el volumen montado |

---

## 2. Diagramas de arquitectura, red y flujo DevOps

### Arquitectura de red y alta disponibilidad en AWS (Multi-AZ)

![Diagrama de arquitectura de red y alta disponibilidad en AWS](evidencias/diagrama-arquitectura-aws.png)

### Flujo de despliegue DevOps (Terraform + Ansible) y prueba de failover

![Diagrama de flujo DevOps y continuidad ante fallos](evidencias/diagrama-flujo-devops-failover.png)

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
│           │   ├── CloudMonitorView.jsx
│           │   ├── DiagnosticsView.jsx
│           │   ├── HandGestureController.jsx
│           │   ├── HologramCanvas3D.jsx
│           │   ├── ModuleInspector.jsx
│           │   ├── PrototypesView.jsx
│           │   └── TopHud.jsx
│           ├── services/
│           │   └── api.js
│           └── styles/
│               ├── global.css
│               ├── hud.css
│               ├── panels.css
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
    ├── diagrama-arquitectura-aws.png
    ├── diagrama-flujo-devops-failover.png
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

- **Tráfico HTTP en el ALB y acceso a cámara web:** la demostración usa el DNS nativo del ALB sobre HTTP (`:80`) al no contar con dominio propio. Como los navegadores restringen `getUserMedia()` (cámara web) a contextos seguros (`https://` o `localhost`), en demostración local sobre HTTP se utiliza el flag temporal de Chrome `--unsafely-treat-insecure-origin-as-secure`. Para producción se registraría un dominio en **Route 53**, se emitiría un certificado TLS gratuito en **AWS Certificate Manager (ACM)** y se configuraría listener HTTPS (`:443`) con redirección obligatoria `80 → 443`, habilitando el control gestual nativamente en cualquier navegador.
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
