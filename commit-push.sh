#!/bin/bash
set -e

if [ -z "$1" ]; then
  echo "Uso: ./commit-push.sh \"mensagem do commit\""
  exit 1
fi

git add -A
git commit -m "$1"
git push origin main

echo "------------------------------------"
echo "Commit e push concluidos"
echo "------------------------------------"
