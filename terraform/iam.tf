# Rol IAM con mínimo privilegio para las instancias EC2
data "aws_iam_policy_document" "ec2_assume_role" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "ec2" {
  name               = "${var.project_name}-ec2-role"
  assume_role_policy = data.aws_iam_policy_document.ec2_assume_role.json
  description        = "Rol IAM de minimo privilegio para nodos web de ESUMER OpsHub"
}

# Habilita acceso administrativo seguro mediante AWS Systems Manager Session Manager
resource "aws_iam_role_policy_attachment" "ssm_core" {
  role       = aws_iam_role.ec2.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

# Política personalizada de solo lectura para consultar etiquetas EC2 (sin permisos de escritura)
data "aws_iam_policy_document" "ec2_read_tags" {
  statement {
    sid       = "ReadOnlyDescribeTags"
    effect    = "Allow"
    actions   = ["ec2:DescribeTags"]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "ec2_read_tags" {
  name   = "${var.project_name}-read-tags"
  role   = aws_iam_role.ec2.id
  policy = data.aws_iam_policy_document.ec2_read_tags.json
}

resource "aws_iam_instance_profile" "ec2" {
  name = "${var.project_name}-ec2-profile"
  role = aws_iam_role.ec2.name
}
