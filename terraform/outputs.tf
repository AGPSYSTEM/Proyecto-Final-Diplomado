output "alb_url" {
  description = "URL pública del Application Load Balancer para acceder a la aplicación"
  value       = "http://${aws_lb.app.dns_name}"
}

output "alb_dns_name" {
  description = "Nombre DNS del Application Load Balancer"
  value       = aws_lb.app.dns_name
}

output "target_group_arn" {
  description = "ARN del Target Group del ALB"
  value       = aws_lb_target_group.app.arn
}

output "vpc_id" {
  description = "ID de la VPC creada"
  value       = aws_vpc.main.id
}

output "subnet_ids" {
  description = "IDs y Availability Zones de las subredes"
  value = [
    for s in aws_subnet.public : {
      id = s.id
      az = s.availability_zone
    }
  ]
}

output "security_group_ids" {
  description = "IDs de los Security Groups creados"
  value = {
    alb = aws_security_group.alb.id
    ec2 = aws_security_group.ec2.id
  }
}

output "iam_role_arn" {
  description = "ARN del rol IAM de mínimo privilegio asignado a las instancias EC2"
  value       = aws_iam_role.ec2.arn
}

output "web_instances" {
  description = "Detalle de las dos instancias EC2 en Availability Zones distintas"
  value = {
    for idx, inst in aws_instance.web :
    "web${idx + 1}" => {
      instance_id       = inst.id
      availability_zone = inst.availability_zone
      public_ip         = inst.public_ip
      private_ip        = inst.private_ip
    }
  }
}
