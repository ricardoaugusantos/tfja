#!/bin/bash

BUCKET="tjfa-separador-times"
DISTRIBUTION_ID="E1J2ZQSTRGIFYP"

echo "------------------------------------"
echo "Deploy TJFA iniciado"
echo "------------------------------------"

echo "Subindo arquivos para S3..."
aws s3 sync . s3://$BUCKET --delete \
--exclude ".git/*" \
--exclude ".github/*" \
--exclude "README.md" \
--exclude "deploy.sh"

echo "Arquivos enviados."

echo "Criando invalidacao do CloudFront..."

INVALIDATION_ID=$(aws cloudfront create-invalidation \
--distribution-id $DISTRIBUTION_ID \
--paths "/*" \
--query "Invalidation.Id" \
--output text)

echo "Invalidation ID: $INVALIDATION_ID"

echo "Aguardando CloudFront finalizar a propagacao..."

aws cloudfront wait invalidation-completed \
--distribution-id $DISTRIBUTION_ID \
--id $INVALIDATION_ID

echo "------------------------------------"
echo "Deploy concluido com sucesso"
echo "CloudFront ja esta atualizado"
echo "------------------------------------"
