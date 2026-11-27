# Evidencias de funcionamiento · Proyecto Final AeroPulse Autonomous Logistics (AWS Multi-AZ)

Evidencias reales capturadas sobre **AWS (`us-east-2`)** tras provisionar con **Terraform**, configurar y endurecer con **Ansible** y verificar el balanceo y failover en vivo a través del **Application Load Balancer**.

> **Nota de seguridad:** las IP administrativas personales y el ID de cuenta AWS se enmascaran como `<ADMIN_IP>/32` y `<AWS_ACCOUNT_ID>` en estas evidencias públicas. Ningún archivo `.pem`, `.tfstate`, `terraform.tfvars` ni `inventory.ini` real se incluye en el repositorio.

---

## 1. Arquitectura de red e infraestructura AWS provisionada con Terraform

![Diagrama de arquitectura de red y alta disponibilidad en AWS](diagrama-arquitectura-aws.png)

### 1.1 `terraform plan` (29 recursos a crear)

```text
  # aws_iam_instance_profile.ec2 will be created
  # aws_iam_role.ec2 will be created
  # aws_iam_role_policy.ec2_read_tags will be created
  # aws_iam_role_policy_attachment.ssm_core will be created
  # aws_instance.web[0] will be created
  # aws_instance.web[1] will be created
  # aws_internet_gateway.main will be created
  # aws_key_pair.web will be created
  # aws_lb.app will be created
  # aws_lb_listener.http will be created
  # aws_lb_target_group.app will be created
  # aws_lb_target_group_attachment.web[0] will be created
  # aws_lb_target_group_attachment.web[1] will be created
  # aws_route.public_internet will be created
  # aws_route_table.public will be created
  # aws_route_table_association.public[0] will be created
  # aws_route_table_association.public[1] will be created
  # aws_security_group.alb will be created
  # aws_security_group.ec2 will be created
  # aws_subnet.public[0] will be created
  # aws_subnet.public[1] will be created
  # aws_vpc.main will be created
  # aws_vpc_security_group_egress_rule.alb_to_ec2_app will be created
  # aws_vpc_security_group_egress_rule.ec2_all_out will be created
  # aws_vpc_security_group_ingress_rule.alb_http_in will be created
  # aws_vpc_security_group_ingress_rule.ec2_app_from_alb will be created
  # aws_vpc_security_group_ingress_rule.ec2_ssh_from_admin will be created
  # local_sensitive_file.web_private_key will be created
  # tls_private_key.web will be created

Plan: 29 to add, 0 to change, 0 to destroy.
```

### 1.2 `terraform apply` y verificación de recursos AWS

```text
Apply complete! Resources: 29 added, 0 changed, 0 destroyed.

Outputs:
alb_dns_name = "esumer-opshub-alb-1769240424.us-east-2.elb.amazonaws.com"
alb_url      = "http://esumer-opshub-alb-1769240424.us-east-2.elb.amazonaws.com"
vpc_id       = "vpc-0b8cd26b25353abc4"
subnet_ids   = [
  { "az" = "us-east-2a", "id" = "subnet-07c4d769de79c1eb1" },
  { "az" = "us-east-2b", "id" = "subnet-0db6b5edfee894ceb" },
]
```

Instancias EC2 en dos Availability Zones distintas con **IMDSv2 obligatorio** (`HttpTokens = required`) y ALB activo en ambas AZ:

```text
$ aws ec2 describe-instances --region us-east-2 --filters "Name=tag:Project,Values=esumer-opshub"
-------------------------------------------------------------------------------------------------
|                                       DescribeInstances                                       |
+---------------------+----------------------+-------------+-----------+-----------+------------+
|  esumer-opshub-web-1|  i-069f4e69738482dff |  us-east-2a |  t3.micro |  running  |  required  |
|  esumer-opshub-web-2|  i-066f9d9bdcde76053 |  us-east-2b |  t3.micro |  running  |  required  |
+---------------------+----------------------+-------------+-----------+-----------+------------+

$ aws elbv2 describe-load-balancers --region us-east-2 --names esumer-opshub-alb
----------------------------------------------------------------------------------------------------------------------
|                                                DescribeLoadBalancers                                               |
+-------------------+---------+------------------------------------------------------------+-------------------------+
|  esumer-opshub-alb|  active |  esumer-opshub-alb-1769240424.us-east-2.elb.amazonaws.com  |  us-east-2a,us-east-2b  |
+-------------------+---------+------------------------------------------------------------+-------------------------+
```

---

## 2. Aprovisionamiento, hardening y despliegue con Ansible

### 2.1 Diagnóstico de inventario y conectividad

```text
$ ansible-inventory -i inventory.ini --graph
@all:
  |--@ungrouped:
  |--@web_nodes:
  |  |--ec2-web-1
  |  |--ec2-web-2

$ ansible web_nodes -i inventory.ini -m ping
ec2-web-2 | SUCCESS => { "changed": false, "ping": "pong" }
ec2-web-1 | SUCCESS => { "changed": false, "ping": "pong" }
```

### 2.2 Primera ejecución (`ansible-playbook -i inventory.ini site.yml`)

Instala Docker, Buildx, UFW y Fail2ban, crea `appops` y `/opt/esumer-app`, endurece OpenSSH (validado con `sshd -t`), configura UFW y Fail2ban, sincroniza el código, construye `esumer-opshub:1.0.0`, despliega el contenedor endurecido y valida `HTTP 200` en `/health`:

```text
TASK [Fase 1 | Mostrar información del nodo y Availability Zone] ***************
ok: [ec2-web-1] => {
    "msg": "Nodo: ec2-web-1 | AZ: us-east-2a | SO: Ubuntu 24.04 | IP privada: 10.20.1.28"
}
ok: [ec2-web-2] => {
    "msg": "Nodo: ec2-web-2 | AZ: us-east-2b | SO: Ubuntu 24.04 | IP privada: 10.20.2.174"
}
...
RUNNING HANDLER [Validar sintaxis SSH] *****************************************
ok: [ec2-web-2]
ok: [ec2-web-1]

RUNNING HANDLER [Reiniciar servicio SSH] ***************************************
changed: [ec2-web-1]
changed: [ec2-web-2]

RUNNING HANDLER [Reiniciar Fail2ban] *******************************************
changed: [ec2-web-2]
changed: [ec2-web-1]

TASK [Fase 5 | Validar identidad del nodo y estado saludable del contenedor] ***
ok: [ec2-web-1] => {
    "changed": false,
    "msg": "Contenedor saludable en ec2-web-1 (us-east-2a): HTTP 200 en /health."
}
ok: [ec2-web-2] => {
    "changed": false,
    "msg": "Contenedor saludable en ec2-web-2 (us-east-2b): HTTP 200 en /health."
}

PLAY RECAP *********************************************************************
ec2-web-1                  : ok=26   changed=17   unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
ec2-web-2                  : ok=26   changed=17   unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

### 2.3 Segunda ejecución — Prueba de idempotencia (`changed=0`)

```text
PLAY RECAP *********************************************************************
ec2-web-1                  : ok=23   changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
ec2-web-2                  : ok=23   changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

---

## 3. Evidencia de Docker multi-stage en ambas instancias EC2 (`v4.0.0` · AeroPulse Autonomous Logistics: React 19 + Flask + SQLite WAL)

Imagen multi-stage construida (`node:22-alpine` → `python:3.12-slim`, `esumer-opshub:4.0.0`, sin Node.js en runtime), contenedores en estado `(healthy)`, base de datos **SQLite 3 en modo WAL** en `/data/aeropulse.db`, usuario no-root `appuser`, `CapDrop=['ALL']`, `no-new-privileges:true` y política `unless-stopped` para reinicio automático tras reboot de la EC2:

```text
$ ansible-playbook site.yml (1.ª ejecución despliegue v4.0.0)
PLAY RECAP *********************************************************************
ec2-web-1                  : ok=25   changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
ec2-web-2                  : ok=25   changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0

$ ansible-playbook site.yml (2.ª ejecución — prueba de idempotencia v4.0.0)
PLAY RECAP *********************************************************************
ec2-web-1                  : ok=25   changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
ec2-web-2                  : ok=25   changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

Verificación en vivo de `/health` y `/api/quote` de **AeroPulse v4.0.0** detrás del Application Load Balancer (alternando `us-east-2a` y `us-east-2b`):

```text
{"app_name":"AeroPulse Autonomous Logistics","app_version":"4.0.0","availability_zone":"us-east-2b","db_engine":"sqlite-wal","environment":"production","node":"ec2-web-2","status":"healthy"}
{"app_name":"AeroPulse Autonomous Logistics","app_version":"4.0.0","availability_zone":"us-east-2a","db_engine":"sqlite-wal","environment":"production","node":"ec2-web-1","status":"healthy"}
{"app_name":"AeroPulse Autonomous Logistics","app_version":"4.0.0","availability_zone":"us-east-2b","db_engine":"sqlite-wal","environment":"production","node":"ec2-web-2","status":"healthy"}
{"app_name":"AeroPulse Autonomous Logistics","app_version":"4.0.0","availability_zone":"us-east-2a","db_engine":"sqlite-wal","environment":"production","node":"ec2-web-1","status":"healthy"}
```

---

## 4. Evidencia de ALB, balanceo Multi-AZ y funcionalidad real

### 4.1 Target Group con dos destinos saludables (`2/2 healthy`)

```text
$ aws elbv2 describe-target-health --region us-east-2 --target-group-arn "$TG_ARN"
----------------------------------------------------
|               DescribeTargetHealth               |
+----------------------+-------+----------+--------+
|  i-066f9d9bdcde76053 |  8000 |  healthy |  None  |
|  i-069f4e69738482dff |  8000 |  healthy |  None  |
+----------------------+-------+----------+--------+
```

### 4.2 Balanceo real a través del DNS del ALB (`http://esumer-opshub-alb-1769240424.us-east-2.elb.amazonaws.com/health`)

```text
Req #1 | HTTP 200 | {"availability_zone":"us-east-2b","container_id":"d81c4f67b30a","node":"ec2-web-2","status":"healthy","version":"1.0.0"}
Req #2 | HTTP 200 | {"availability_zone":"us-east-2a","container_id":"b9c6eb7b8aff","node":"ec2-web-1","status":"healthy","version":"1.0.0"}
Req #3 | HTTP 200 | {"availability_zone":"us-east-2a","container_id":"b9c6eb7b8aff","node":"ec2-web-1","status":"healthy","version":"1.0.0"}
Req #4 | HTTP 200 | {"availability_zone":"us-east-2b","container_id":"d81c4f67b30a","node":"ec2-web-2","status":"healthy","version":"1.0.0"}
Req #5 | HTTP 200 | {"availability_zone":"us-east-2a","container_id":"b9c6eb7b8aff","node":"ec2-web-1","status":"healthy","version":"1.0.0"}
Req #6 | HTTP 200 | {"availability_zone":"us-east-2b","container_id":"d81c4f67b30a","node":"ec2-web-2","status":"healthy","version":"1.0.0"}
Req #7 | HTTP 200 | {"availability_zone":"us-east-2a","container_id":"b9c6eb7b8aff","node":"ec2-web-1","status":"healthy","version":"1.0.0"}
Req #8 | HTTP 200 | {"availability_zone":"us-east-2b","container_id":"d81c4f67b30a","node":"ec2-web-2","status":"healthy","version":"1.0.0"}
```

### 4.3 Prueba de cabeceras de seguridad y API REST en el ALB

```text
HTTP/1.1 200 OK
Content-Type: application/json
Server: gunicorn
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: no-referrer
Cache-Control: no-store

POST /api/incidents -> HTTP 201 Created
{"incident":{"id":4,"service":"esumer-opshub","severity":"Media","status":"Abierto","title":"Prueba funcional POST tras ALB"},"served_by":{"availability_zone":"us-east-2b","node":"ec2-web-2"}}
```

### 4.4 Capturas reales del portal web **AeroPulse v4.0.0** accediendo a la dirección del ALB

- **Mapa Aéreo Autónomo en Vivo (Modo Claro):**

![AeroPulse Mapa Aéreo en Vivo](portal-alb-az-a.png)

- **Observabilidad Cloud AWS Multi-AZ (Modo Oscuro · 50% `us-east-2a` / 50% `us-east-2b`):**

![AeroPulse Cloud AWS Multi-AZ Modo Oscuro](portal-alb-az-b.png)

- **Guía Aérea Digital con Código QR Real Escaneable:**

![AeroPulse Guía Aérea Digital QR](aeropulse-guia-qr.png)

---

## 5. Prueba controlada de fallo (Failover) y recuperación

![Diagrama de flujo DevOps y continuidad ante fallos](diagrama-flujo-devops-failover.png)

### 5.1 Detención del contenedor en `ec2-web-1` (`us-east-2a`)

```text
$ ansible ec2-web-1 -i inventory.ini -b -m command -a 'docker stop esumer-opshub'
ec2-web-1 | CHANGED | rc=0 >>
esumer-opshub
```

El ALB detecta el fallo en `/health` y retira `i-069f4e69738482dff` de rotación (`Target.FailedHealthChecks`), manteniendo saludable `i-066f9d9bdcde76053` (`us-east-2b`):

```text
---------------------------------------------------------------------------
|                          DescribeTargetHealth                           |
+----------------------+-------+------------+-----------------------------+
|  i-066f9d9bdcde76053 |  8000 |  healthy   |  None                       |
|  i-069f4e69738482dff |  8000 |  unhealthy |  Target.FailedHealthChecks  |
+----------------------+-------+------------+-----------------------------+
```

### 5.2 Continuidad del servicio durante el fallo (6/6 `HTTP 200` sin caída)

```text
Failover Req #1 | HTTP 200 | {"availability_zone":"us-east-2b","container_id":"d81c4f67b30a","node":"ec2-web-2","status":"healthy"}
Failover Req #2 | HTTP 200 | {"availability_zone":"us-east-2b","container_id":"d81c4f67b30a","node":"ec2-web-2","status":"healthy"}
Failover Req #3 | HTTP 200 | {"availability_zone":"us-east-2b","container_id":"d81c4f67b30a","node":"ec2-web-2","status":"healthy"}
Failover Req #4 | HTTP 200 | {"availability_zone":"us-east-2b","container_id":"d81c4f67b30a","node":"ec2-web-2","status":"healthy"}
Failover Req #5 | HTTP 200 | {"availability_zone":"us-east-2b","container_id":"d81c4f67b30a","node":"ec2-web-2","status":"healthy"}
Failover Req #6 | HTTP 200 | {"availability_zone":"us-east-2b","container_id":"d81c4f67b30a","node":"ec2-web-2","status":"healthy"}
```

### 5.3 Recuperación automática de `ec2-web-1` y retorno a `2/2 healthy`

```text
$ ansible ec2-web-1 -i inventory.ini -b -m command -a 'docker start esumer-opshub'
----------------------------------------------------
|               DescribeTargetHealth               |
+----------------------+-------+----------+--------+
|  i-066f9d9bdcde76053 |  8000 |  healthy |  None  |
|  i-069f4e69738482dff |  8000 |  healthy |  None  |
+----------------------+-------+----------+--------+

Post-Recovery Req #1 | HTTP 200 | {"availability_zone":"us-east-2a","node":"ec2-web-1","status":"healthy"}
Post-Recovery Req #2 | HTTP 200 | {"availability_zone":"us-east-2b","node":"ec2-web-2","status":"healthy"}
```

---

## 6. Evidencia de controles de seguridad

### 6.1 Security Groups en AWS

```text
+----------------------+--------+------+-------+-------+------------------+-----------------------+--------------------------------------------------------------------+
| GroupId              | Egress | Prot | From  | To    | CidrIpv4         | ReferencedGroupId     | Description                                                        |
+----------------------+--------+------+-------+-------+------------------+-----------------------+--------------------------------------------------------------------+
| sg-0ad5e2cb5d027a827 | False  | tcp  | 80    | 80    | 0.0.0.0/0        | None                  | HTTP publico entrante al ALB                                       |
| sg-0ad5e2cb5d027a827 | True   | tcp  | 8000  | 8000  | None             | sg-0e65dbf9e8888d888  | Salida del ALB exclusivamente al puerto de la aplicacion en EC2    |
| sg-0e65dbf9e8888d888 | False  | tcp  | 8000  | 8000  | None             | sg-0ad5e2cb5d027a827  | Trafico de aplicacion y health checks SOLO desde el SG del ALB     |
| sg-0e65dbf9e8888d888 | False  | tcp  | 22    | 22    | <ADMIN_IP>/32    | None                  | SSH administrativo restringido a IP autorizada /32                 |
| sg-0e65dbf9e8888d888 | True   | -1   | -1    | -1    | 0.0.0.0/0        | None                  | Salida a repositorios APT, Docker Hub y endpoints AWS SSM          |
+----------------------+--------+------+-------+-------+------------------+-----------------------+--------------------------------------------------------------------+
```

Comprobación de bloqueo directo al puerto `8000` de la EC2 desde Internet (solo permitido desde el SG del ALB):

```text
$ curl -sS --max-time 4 http://<IP_EC2_WEB_1>:8000/health
curl: (28) Connection timed out after 4002 milliseconds
```

### 6.2 Hardening de OpenSSH (`sshd -T`) y rechazo de contraseñas

```text
maxauthtries 3
permitrootlogin no
pubkeyauthentication yes
passwordauthentication no
kbdinteractiveauthentication no
x11forwarding no
allowusers ubuntu

$ ssh -o PubkeyAuthentication=no -o PreferredAuthentications=password,keyboard-interactive ubuntu@<IP_EC2_WEB_1>
Permission denied (publickey).
```

### 6.3 Firewall UFW y Fail2ban activos en ambos nodos

```text
$ ufw status numbered
Status: active

     To                         Action      From
     --                         ------      ----
[ 1] 22/tcp                     ALLOW IN    <ADMIN_IP>                 # SSH administrativo autorizado
[ 2] 8000/tcp                   ALLOW IN    10.20.0.0/16               # Trafico HTTP y health checks del ALB

$ fail2ban-client status sshd
Status for the jail: sshd
|- Filter
|  |- Currently failed:	0
|  |- Total failed:	0
|  `- Journal matches:	_SYSTEMD_UNIT=sshd.service + _COMM=sshd
`- Actions
   |- Currently banned:	0
   |- Total banned:	0
   `- Banned IP list:
```

### 6.4 Cuenta de servicio `appops` y permisos de `/opt/esumer-app`

```text
$ id appops && getent passwd appops
uid=997(appops) gid=988(appops) groups=988(appops),1001(deployers)
appops:x:997:988:Cuenta de servicio operativa ESUMER OpsHub:/home/appops:/usr/sbin/nologin

$ ls -la /opt/esumer-app
drwxr-x--- 4 root  deployers 4096 Nov 27 03:50 .
-rw-r----- 1 root  deployers  238 Nov 27 03:50 .env
drwxr-x--- 2 10001     10001 4096 Nov 27 03:50 data
drwxr-x--- 3 root  deployers 4096 Nov 27 03:50 src
```
