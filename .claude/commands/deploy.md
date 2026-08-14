Faça o deploy do site TJFA (projeto novosorteador) seguindo este runbook:

1. Rode `git status` e `git diff` para ver o que mudou desde o último commit/deploy.
2. Analise as mudanças:
   - Se houver arquivos **removidos ou renomeados**, avise explicitamente: `deploy.sh` faz `aws s3 sync --delete`, então esses arquivos vão sumir do bucket S3 no próximo deploy.
   - Se houver arquivos **novos**, confirme que devem mesmo ir para produção (não são temporários/rascunho).
   - Note que `.git/`, `.github/`, `README.md`, `deploy.sh` e `commit-push.sh` já são excluídos do sync automaticamente.
3. Se houver mudanças não commitadas e o usuário quiser, ofereça rodar `./commit-push.sh "mensagem"` para commitar e dar push antes do deploy (pergunte a mensagem se não foi passada em `$ARGUMENTS`).
4. Rode `./deploy.sh --dry-run` e mostre o resultado ao usuário (o que seria sincronizado/removido no S3).
5. **Nunca rode `./deploy.sh` sem `--dry-run` sem confirmação explícita do usuário** — é uma ação que publica em produção (bucket `tjfa-separador-times` + invalidação CloudFront `E1J2ZQSTRGIFYP`).
6. Após confirmação, rode `./deploy.sh` de verdade e reporte o resultado (sucesso da sync + propagação da invalidação).

Argumentos opcionais: $ARGUMENTS (pode ser a mensagem de commit, se o usuário quiser commitar antes do deploy).
