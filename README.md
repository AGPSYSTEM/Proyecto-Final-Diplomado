# Proyecto Final · AeroPulse Autonomous Logistics (De código a infraestructura en producción)

Despliegue completo en **AWS** de **AeroPulse**, una plataforma profesional full-stack de **Logística y Envíos con Drones Autónomos** (diseño dual **Modo Claro / Modo Oscuro** en **React 19 + Vite**, mapa aéreo interactivo en tiempo real a 60 FPS, cotizador dinámico en COP, generación de **Guías Aéreas Digitales con código QR escaneable**, backend API REST en **Flask + SQLite 3 WAL + Gunicorn**), empaquetada con **Docker multi-stage**, provisionada con **Terraform** en arquitectura **Multi-AZ** detrás de un **Application Load Balancer (ALB)** y endurecida de forma idempotente con **Ansible**.

---

## 1. Descripción de la aplicación

- **Nombre:** **AeroPulse Autonomous Logistics** (`v4.0.0`) — Plataforma Inteligente de Logística y Envíos Urbanos con Drones Autónomos para el Valle de Aburrá.
- **Origen:** **aplicación nueva** desarrollada específicamente para este proyecto final del diplomado.
- **Propósito y arquitectura de software desacoplada:**
  - **Frontend:** **React 19 + Vite + Lucide Icons + QRCode** con sistema de diseño dual **Modo Claro / Modo Oscuro** (`src/styles/tokens.css`, `base.css`, `airspace.css`), cliente REST centralizado (`src/services/api.js`) y vistas modulares (`Navbar`, `AirspaceMapView`, `ShipmentWizardView`, `AirwayBillModal`, `TrackingView`, `FleetView`, `CloudMonitorView`).
  - **Backend:** **Flask + Gunicorn + SQLite 3 (WAL mode)** exponiendo la API REST (`/health`, `/api/info`, `/api/hubs`, `/api/drones`, `/api/quote`, `/api/shipments`) y sirviendo los artefactos estáticos compilados del SPA.
  - **Empaquetado Docker multi-stage:** la etapa 1 (`node:22-alpine`) compila React/Vite y la etapa 2 (`python:3.12-slim`, usuario no-root `appuser` UID `10001`) empaqueta únicamente el runtime final sin Node.js ni `node_modules`.
- **Funcionalidades principales:**
  - **Mapa Aéreo Autónomo en Vivo (`Mapa Aéreo`):** radar vectorial interactivo del Valle de Aburrá con 5 vertipuertos (`El Poblado`, `Laureles`, `Ruta N`, `Envigado`, `Bello Norte`), zona restringida (`NFZ · Olaya Herrera`), vuelos animados en tiempo real con orientación dinámica, simulador de condiciones climáticas (*Despejado*, *Viento 28 km/h*, *Lluvia Ligera*), control de velocidad (`1x`/`3x`/`Pausa`), telemetría de cada dron y botón de **Simular Despacho Rápido**.
  - **Cotizador Inteligente y Despacho (`Cotizar y Enviar`):** cálculo de distancia, ETA, ahorro de CO₂ y tarifa desglosada en COP en tiempo real (`POST /api/quote`), selección de tipo de carga (incluyendo *Cadena de Frío 2°C–8°C*), peso (`0.2–12 kg`), prioridad, aeronave compatible y extras opcionales.
  - **Guía Aérea Digital con QR Real Escaneable:** al confirmar o consultar cualquier envío se genera un **código QR real** que apunta a `/?track=<GUIA>` (al escanearlo con el celular abre el rastreo directo en AWS), junto con **PIN de liberación de carga** y vista optimizada para impresión.
  - **Rastreo de Envíos y Operaciones (`Rastreo y Guías`):** buscador de guías, línea de progreso de 5 fases (*Guía Creada → Cargando Dron → En Vuelo → Aproximación → Entregado*), avance de estados, cancelación y auditoría del historial persistido en SQLite.
  - **Flota de Drones y Vertipuertos (`Flota y Hubs`):** gestión de aeronaves (`Falcon-X`, `MedCryo-2`, `CargoMax-HD`, `SwiftMini-S`), recarga rápida de batería, modo mantenimiento y registro de nuevos drones.
  - **Observabilidad Cloud AWS (`Cloud AWS`):** identidad del nodo EC2 y Availability Zone (`us-east-2a` / `us-east-2b`), **probador interactivo de 10 peticiones Round-Robin al ALB** con distribución porcentual en vivo y resumen de controles de hardening.

### Variables de configuración (sin credenciales reales)

Documentadas en [app/.env.example](app/.env.example) y renderizadas por nodo mediante Ansible ([ansible/templates/app.env.j2](ansible/templates/app.env.j2)):

| Variable | Ejemplo | Descripción |
|---|---|---|
| `APP_NAME` | `AeroPulse Autonomous Logistics` | Nombre visible de la plataforma |
| `APP_ENV` | `production` | Entorno de ejecución |
| `APP_VERSION` | `4.0.0` | Versión publicada y etiqueta de la imagen Docker |
| `APP_PORT` | `8000` | Puerto TCP interno de Gunicorn |
| `NODE_NAME` | `ec2-web-1` | Identificador del nodo EC2 inyectado por Ansible |
| `NODE_AZ` | `us-east-2a` | Availability Zone del nodo |
| `DB_PATH` | `/data/aeropulse.db` | Ruta de la base de datos SQLite 3 (modo WAL) en el volumen montado |

---

## 2. Diagramas de arquitectura, red y flujo DevOps

### Arquitectura de red y alta disponibilidad en AWS (Multi-AZ)

![Diagrama de arquitectura de red y alta disponibilidad en AWS](evidencias/diagrama-arquitectura-aws.png)

### Flujo de despliegue DevOps (Terraform + Ansible) y prueba de failover

![Diagrama de flujo DevOps y continuidad ante fallos](evidencias/diagrama-flujo-devops-failover.png)

### Separación de responsabilidades

- **Terraform (`terraform/`):** crea el 100 % de la infraestructura de AWS (VPC, subredes en 2 AZ, IGW, tabla de rutas, Security Groups, rol IAM de mínimo privilegio, ALB, Target Group, Listener, par de llaves SSH y 2 EC2). No instala Docker ni despliega la aplicación.
- **Ansible (`ansible/`):** configura el sistema operativo, instala Docker y Buildx, crea la cuenta de servicio y directorios, aplica el hardening Linux (OpenSSH, UFW y Fail2ban), sincroniza el código fuente, construye la imagen Docker multi-stage y lanza el contenedor con política de reinicio automático.

---

## 3. Estructura del repositorio

```text
.
├── .gitignore
├── README.md
├── app/
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile                     # Multi-stage: Node 22 (React/Vite) -> Python 3.12 (Flask/SQLite/Gunicorn)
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
│           │   ├── AirspaceMapView.jsx
│           │   ├── AirwayBillModal.jsx
│           │   ├── CloudMonitorView.jsx
│           │   ├── FleetView.jsx
│           │   ├── Navbar.jsx
│           │   ├── ShipmentWizardView.jsx
│           │   └── TrackingView.jsx
│           ├── services/
│           │   └── api.js
│           ├── styles/
│           │   ├── airspace.css
│           │   ├── base.css
│           │   └── tokens.css
│           └── utils/
│               └── format.js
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
    ├── aeropulse-guia-qr.png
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

# 1.ª ejecución: hardening Linux + Docker + build multi-stage + despliegue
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

| Mapa Aéreo en Vivo (Modo Claro) | Observabilidad Cloud AWS Multi-AZ (Modo Oscuro · 50% / 50%) |
|---|---|
| ![AeroPulse Mapa Aéreo en Modo Claro](evidencias/portal-alb-az-a.png) | ![AeroPulse Cloud AWS en Modo Oscuro](evidencias/portal-alb-az-b.png) |

| Guía Aérea Digital con Código QR Real Escaneable |
|---|
| ![Guía Aérea Digital con QR real](evidencias/aeropulse-guia-qr.png) |

---

## 6. Seguridad, decisiones técnicas y limitaciones

### Controles implementados

1. **Aislamiento de red en AWS (Security Groups encadenados):**
   - El ALB (`esumer-opshub-alb-sg`) acepta tráfico público únicamente en `80/tcp` y reenvía exclusivamente al puerto `8000/tcp` del Security Group de las EC2.
   - Las EC2 (`esumer-opshub-ec2-sg`) aceptan `8000/tcp` **únicamente desde el Security Group del ALB** (el acceso directo `http://<IP_EC2>:8000` desde Internet es bloqueado) y `22/tcp` **únicamente desde la IP administrativa `/32`** (validado además por regla en `variables.tf` que impide `0.0.0.0/0`).
   - El ALB tiene activado `drop_invalid_header_fields = true`.
2. **Hardening de Linux automatizado con Ansible (3 controles + cuentas de mínimo privilegio):**
   - **OpenSSH:** `/etc/ssh/sshd_config.d/01-esumer-hardening.conf` desactiva `PermitRootLogin`, `PasswordAuthentication`, `KbdInteractiveAuthentication` y `X11Forwarding`, fija `MaxAuthTries 3` y limita acceso a `AllowUsers ubuntu`. Un handler ejecuta `sshd -t` antes de reiniciar el servicio para no romper sesiones válidas.
   - **UFW:** política entrante `deny` por defecto, permitiendo `22/tcp` únicamente desde `admin_ssh_cidr` (`/32`) y `8000/tcp` únicamente desde el CIDR de la VPC (`10.20.0.0/16`).
   - **Fail2ban:** jail `sshd` habilitada con `backend = systemd`, `maxretry = 3`, `findtime = 10m`, `bantime = 15m` e `ignoreip` para la IP administrativa.
   - **Usuarios y directorios:** cuenta de servicio `appops` con `/usr/sbin/nologin` y sin `sudo`; directorios `/opt/esumer-app` (`0750`) y `.env` (`0640`) pertenecientes al grupo `deployers`.
3. **Hardening de contenedores Docker:**
   - Imagen oficial mínima `python:3.12-slim` producida con build multi-stage.
   - Ejecución con usuario no-root `appuser` (UID/GID `10001`).
   - `--cap-drop=ALL`, `--security-opt=no-new-privileges:true`, límites de recursos (`256m` RAM, `0.5` CPU), `HEALTHCHECK` nativo y política `restart_policy: unless-stopped` + servicio `docker` habilitado al arranque.
4. **IAM y metadatos EC2:**
   - Rol IAM de mínimo privilegio (`esumer-opshub-ec2-role`) con `AmazonSSMManagedInstanceCore` y solo lectura `ec2:DescribeTags`.
   - **IMDSv2 obligatorio** (`http_tokens = "required"`) y volúmenes raíz EBS GP3 **cifrados**.
   - Ningún archivo `.pem`, `.tfstate`, `terraform.tfvars` ni `inventory.ini` real se sube al repositorio.

### Limitaciones actuales y mejoras para producción real

- **Tráfico HTTP en el ALB:** la demostración usa el DNS nativo del ALB sobre HTTP (`:80`) al no contar con dominio propio. En producción se registraría un dominio en **Route 53**, se emitiría un certificado TLS gratuito en **AWS Certificate Manager (ACM)** y se habilitaría listener HTTPS (`:443`) con redirección `80 → 443`.
- **Subredes públicas sin NAT Gateway:** se optó por subredes públicas con SG restrictivos + UFW para evitar el costo por hora del NAT Gateway en laboratorio. En producción las EC2 vivirían en **subredes privadas** sin IP pública, administradas exclusivamente por **AWS SSM Session Manager**.
- **Base de datos SQLite local por nodo:** los envíos se persisten en `/data/aeropulse.db` (SQLite 3 WAL) en cada EC2; en producción colaborativa Multi-AZ se migraría el almacenamiento a **Amazon RDS PostgreSQL Multi-AZ** o **Amazon Aurora** en subredes privadas para compartir el 100 % del estado entre ambos nodos.
- **Auto Scaling, registro de imágenes y observabilidad:** en una fase siguiente se incorporarían un **Auto Scaling Group**, imágenes versionadas en **Amazon ECR**, pipeline CI/CD en **GitHub Actions** y métricas/alarmas en **Amazon CloudWatch**.

---

## 7. Uso de Inteligencia Artificial

Durante el desarrollo de este proyecto se utilizó un asistente de inteligencia artificial (**Antigravity**) como herramienta de apoyo técnico para:
- Diseñar y desarrollar la plataforma full-stack **AeroPulse Autonomous Logistics** (React 19 + Flask + SQLite WAL + QR) y su `Dockerfile` multi-stage no-root.
- Redactar y modularizar los archivos de infraestructura en Terraform y el playbook idempotente de Ansible siguiendo buenas prácticas de seguridad de las Clases 9 y 10.
- Apoyar en la verificación automatizada, pruebas de balanceo Multi-AZ y failover sobre AWS, y en la redacción de la documentación técnica.

Todas las decisiones arquitectónicas, pruebas de red/hardening y demostraciones fueron ejecutadas y verificadas directamente sobre AWS.
