variable "aws_region" {
  description = "Región de AWS para desplegar la infraestructura"
  type        = string
  default     = "us-east-2"
}

variable "project_name" {
  description = "Prefijo de nombres y etiquetas del proyecto"
  type        = string
  default     = "esumer-opshub"
}

variable "environment" {
  description = "Nombre del entorno de despliegue"
  type        = string
  default     = "production"
}

variable "instance_type" {
  description = "Tipo de instancia EC2"
  type        = string
  default     = "t3.micro"
}

variable "vpc_cidr" {
  description = "Bloque CIDR de la VPC dedicada"
  type        = string
  default     = "10.20.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "Bloques CIDR de las dos subredes públicas en AZs distintas"
  type        = list(string)
  default     = ["10.20.1.0/24", "10.20.2.0/24"]

  validation {
    condition     = length(var.public_subnet_cidrs) == 2
    error_message = "Se requieren exactamente 2 subredes en 2 Availability Zones distintas."
  }
}

variable "app_port" {
  description = "Puerto TCP interno en el que escucha el contenedor de la aplicación"
  type        = number
  default     = 8000
}

variable "allowed_ssh_cidr" {
  description = "IPv4 pública administrativa autorizada para SSH (/32). Nunca usar 0.0.0.0/0."
  type        = string

  validation {
    condition     = can(cidrhost(var.allowed_ssh_cidr, 0)) && var.allowed_ssh_cidr != "0.0.0.0/0"
    error_message = "allowed_ssh_cidr debe ser un CIDR IPv4 válido y nunca 0.0.0.0/0."
  }
}

variable "private_key_path" {
  description = "Ruta local donde guardar la llave privada SSH generada (fuera de Git)"
  type        = string
  default     = ""
}
