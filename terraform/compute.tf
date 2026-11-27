# Imagen oficial más reciente de Ubuntu 24.04 LTS (Canonical)
data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"]

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }

  filter {
    name   = "root-device-type"
    values = ["ebs"]
  }
}

# Llave SSH ED25519 generada localmente para Ansible (excluida de Git)
resource "tls_private_key" "web" {
  algorithm = "ED25519"
}

resource "aws_key_pair" "web" {
  key_name   = "${var.project_name}-key"
  public_key = tls_private_key.web.public_key_openssh
}

resource "local_sensitive_file" "web_private_key" {
  content         = tls_private_key.web.private_key_openssh
  filename        = var.private_key_path != "" ? var.private_key_path : "${path.module}/${var.project_name}-key.pem"
  file_permission = "0600"
}

# Dos instancias EC2 distribuidas en 2 Availability Zones distintas.
# Terraform provisiona únicamente infraestructura; Ansible realiza configuración,
# hardening, instalación de Docker y despliegue de la aplicación.
resource "aws_instance" "web" {
  count = 2

  ami                         = data.aws_ami.ubuntu.id
  instance_type               = var.instance_type
  key_name                    = aws_key_pair.web.key_name
  subnet_id                   = aws_subnet.public[count.index].id
  associate_public_ip_address = true
  vpc_security_group_ids      = [aws_security_group.ec2.id]
  iam_instance_profile        = aws_iam_instance_profile.ec2.name

  # Obligar IMDSv2 para prevenir SSRF contra metadatos EC2
  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  root_block_device {
    volume_size = 16
    volume_type = "gp3"
    encrypted   = true
  }

  depends_on = [
    aws_route.public_internet,
    aws_route_table_association.public
  ]

  tags = {
    Name = "${var.project_name}-web-${count.index + 1}"
    Role = "web"
  }
}
