# Security Group del Application Load Balancer (punto de entrada público HTTP)
resource "aws_security_group" "alb" {
  name_prefix = "${var.project_name}-alb-"
  description = "Permite trafico HTTP publico hacia el ALB y reenvio exclusivo hacia EC2"
  vpc_id      = aws_vpc.main.id

  tags = {
    Name = "${var.project_name}-alb-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "alb_http_in" {
  security_group_id = aws_security_group.alb.id
  description       = "HTTP publico entrante al ALB"
  from_port         = 80
  to_port           = 80
  ip_protocol       = "tcp"
  cidr_ipv4         = "0.0.0.0/0"
}

resource "aws_vpc_security_group_egress_rule" "alb_to_ec2_app" {
  security_group_id            = aws_security_group.alb.id
  description                  = "Salida del ALB exclusivamente al puerto de la aplicacion en EC2"
  from_port                    = var.app_port
  to_port                      = var.app_port
  ip_protocol                  = "tcp"
  referenced_security_group_id = aws_security_group.ec2.id
}

# Security Group de las instancias EC2 (sin acceso directo a la app desde Internet)
resource "aws_security_group" "ec2" {
  name_prefix = "${var.project_name}-ec2-"
  description = "Recibe trafico de app solo desde el ALB y SSH solo desde IP administrativa /32"
  vpc_id      = aws_vpc.main.id

  tags = {
    Name = "${var.project_name}-ec2-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "ec2_app_from_alb" {
  security_group_id            = aws_security_group.ec2.id
  description                  = "Trafico de aplicacion y health checks SOLO desde el SG del ALB"
  from_port                    = var.app_port
  to_port                      = var.app_port
  ip_protocol                  = "tcp"
  referenced_security_group_id = aws_security_group.alb.id
}

resource "aws_vpc_security_group_ingress_rule" "ec2_ssh_from_admin" {
  security_group_id = aws_security_group.ec2.id
  description       = "SSH administrativo restringido a IP autorizada /32"
  from_port         = 22
  to_port           = 22
  ip_protocol       = "tcp"
  cidr_ipv4         = var.allowed_ssh_cidr
}

resource "aws_vpc_security_group_egress_rule" "ec2_all_out" {
  security_group_id = aws_security_group.ec2.id
  description       = "Salida a repositorios APT, Docker Hub y endpoints AWS SSM"
  ip_protocol       = "-1"
  cidr_ipv4         = "0.0.0.0/0"
}
