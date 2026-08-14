#!/bin/bash

BUCKET="tjfa-separador-times"
DISTRIBUTION_ID="E1J2ZQSTRGIFYP"

DRY_RUN_FLAG=""
if [ "$1" = "--dry-run" ]; then
  DRY_RUN_FLAG="--dryrun"
  echo "------------------------------------"
  echo "MODO DRY-RUN: nenhuma alteracao sera enviada"
  echo "------------------------------------"
fi

echo "------------------------------------"
echo "Deploy TJFA iniciado"
echo "------------------------------------"

echo "Subindo arquivos para S3..."
aws s3 sync . s3://$BUCKET --delete $DRY_RUN_FLAG \
--exclude ".git/*" \
--exclude ".github/*" \
--exclude ".claude/*" \
--exclude "README.md" \
--exclude "deploy.sh" \
--exclude "commit-push.sh"

echo "Arquivos enviados."

if [ -n "$DRY_RUN_FLAG" ]; then
  echo "------------------------------------"
  echo "Dry-run concluido. Nenhuma invalidacao de CloudFront foi criada."
  echo "Rode sem --dry-run para aplicar de verdade."
  echo "------------------------------------"
  exit 0
fi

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
