# TJFA — TamoJunto Futebol & Amizade

Site estático (HTML/CSS/JS puro, sem build) com duas ferramentas para organizar o jogo do TJFA:

1. **Sorteador de Times** — cola a lista de presença (copiada do WhatsApp), separa jogadores confirmados por posição e sorteia dois times equilibrados.
2. **Gerador de Súmula** — cola o texto da súmula (gols, cartões, placar) e gera uma imagem PNG pronta pra postar no grupo.

Acesse `index.html` para o menu inicial, que leva para `sorteador.html` e `sumula.html`.

---

## Estrutura de arquivos

| Arquivo | Função |
|---|---|
| `index.html` | Tela de abertura (logo, menu com os dois atalhos) |
| `sorteador.html` | Tela do sorteio de times |
| `sumula.html` | Tela de geração da súmula |
| `app.js` | Lógica do sorteador: parse da lista, separação por posição, sorteio, troca manual de jogadores, geração da imagem da escalação, histórico e link compartilhável do sorteio |
| `players.js` | Dicionário de jogadores fixos (nome + posição → ID estável) usado para encurtar o link compartilhável do sorteio |
| `sumula.js` | Lógica da súmula: parse de gols/cartões/placar, carrega os times salvos pelo sorteador, gera a imagem da súmula |
| `theme.js` | Módulo compartilhado (`window.TJFA`): paleta de cores dos times, chave do `localStorage`, helpers de desenho no `<canvas>` |
| `styles.css` | Estilos da tela do sorteador |
| `sumula.css` | Estilos da tela da súmula |
| `logo.png` | Logo do TJFA, usado nas telas e nas imagens geradas |
| `deploy.sh` | Publica o site num bucket S3 e invalida o cache do CloudFront |
| `commit-push.sh` | Atalho local para `git add` + `commit` + `push` (não é enviado ao S3, só existe no repositório) |

Não há dependências externas nem processo de build — é só abrir os `.html` num navegador ou publicar os arquivos estáticos direto.

---

## 1) Sorteador de Times (`sorteador.html` + `app.js`)

### Passo 0 — Cores dos times
Antes ou depois de colar a lista, dá pra escolher a identidade visual de cada lado (Vermelho, Preto, Branco, Amarelo, Azul e Amarelo) no seletor no topo. Essa cor é reaproveitada na imagem da escalação e depois na súmula.

### Passo 1 — Cole a lista
Um `<textarea>` recebe o texto de presença, no formato que normalmente sai do WhatsApp, dividido em seções por posição:

```
Goleiro
✅ João
❌ Pedro

Defensor
✅ Carlos
🔴 Marcos
...
```

`detectSection()` reconhece a seção atual por palavras-chave no cabeçalho da linha (case-insensitive):
- contém **"GOLEIRO"** → Goleiro (GK)
- contém **"DEFENSOR"** → Defensor (DEF)
- contém **"MEIO"** → Meio-campista (MID)
- contém **"ATAC"** → Atacante (ATT)

Cada linha depois de um cabeçalho de seção é candidata a jogador daquela posição, até aparecer outro cabeçalho — mas antes de virar jogador, ela passa por um pré-filtro (`isProbablyPlayerLine` / `isLegendLine`): linhas terminadas em `:`, linhas vazias, ou linhas de "legenda" (que começam com `(` seguido de um texto curto ou de palavras como PRESENTE/AUSENTE/MACHUC/PENDUR/SUSPENS) são descartadas antes mesmo de chegar nas regras de elegibilidade abaixo.

### Regras de elegibilidade (`parsePlayerLine`)
Um jogador só entra no sorteio se:
- a linha contiver **✅** ou **"1/2"** (confirmado), **e**
- a linha **não** contiver nenhum destes: **❌, 🚑, ⁉️, 🟥** (fora do jogo — lesionado, cartão vermelho, dúvida, etc.)

Importante: **🟨🟨 (dois amarelos) não exclui** o jogador — se ele estiver confirmado (✅ ou 1/2), continua elegível.

Depois de aplicado tudo isso, jogadores duplicados (mesma posição + mesmo nome, comparado sem diferenciar maiúsculas/minúsculas) são removidos automaticamente — só a primeira ocorrência é mantida.

### Time travado
Se a linha tiver **🔴** (e não tiver ⚫️), o jogador é travado no time Vermelho. Se tiver **⚫️/⚫** (e não tiver 🔴), é travado no time Preto. Jogadores travados não entram no sorteio aleatório — já nascem fixos naquele lado.

### Limpeza do nome
Depois de aplicar as regras acima, o texto restante da linha passa por uma sanitização pesada para extrair só o nome:
- normalização Unicode (NFD → NFC) pra lidar com acentuação quebrada vinda do WhatsApp;
- correção de "c" + acento virando "ç" (ex.: bug comum de "Beiço" virar "Beico");
- remoção de emojis de status, bullets, "(G)", "1/2";
- remoção de qualquer caractere que não seja letra/número/espaço/parênteses/hífen/apóstrofo/ponto/underscore;
- descarte de linhas que, depois de limpas, são só "PRESENTE", "AUSENTE", ou contêm "MACHUC", "PENDUR", "SUSPENS" (sobras de legenda, não são jogadores de fato).

### Passo 2 — Elegíveis por posição
Lista, em acordeões por posição, todos os jogadores que passaram nas regras acima, com contador.

### Passo 3 — Sorteio e ajuste manual
- **Sortear** (`assignTeams`): para cada posição (GK/DEF/MID/ATT), calcula um alvo balanceado de jogadores por time (metade para cada lado; se o total for ímpar, o time com menos travados — ou, em empate, menos jogadores no total — fica com o extra; em empate total, sorteia). Os jogadores travados (🔴/⚫️) já contam pra esse alvo; os livres são embaralhados (`shuffle`, Fisher-Yates) e distribuídos até bater o alvo de cada time. Caso especial: se houver 2+ goleiros elegíveis, o algoritmo garante que cada time fique com pelo menos 1 goleiro (movendo um goleiro livre, se necessário).
- **Trocar**: seleciona 1 ou 2 jogadores **livres** (não travados), de qualquer time, e cada um deles simplesmente inverte de lado — não precisa ser exatamente um jogador de cada time; ao selecionar 2 do mesmo time, os dois migram juntos para o outro lado.
- **Desmarcar**: limpa a seleção de troca.
- **Gerar imagem (WhatsApp)**: desenha a escalação final num `<canvas>` oculto (`#shareCanvas`) usando as cores de tema escolhidas, e baixa como PNG (`downloadCanvasPNG`, via `theme.js`).
- **Limpar**: apaga o estado salvo no `localStorage`.

### Persistência
Tudo (`rawText`, `players`, `teamColors`) é salvo em `localStorage` sob a chave `tjfa.sortedor.v1` (constante `STORAGE_KEY` em `theme.js`). É esse mesmo storage que a tela de Súmula lê para saber quem está em cada time.

### Histórico de sorteios
Cada sorteio (`doSort`) também salva uma cópia em `localStorage` sob a chave `tjfa.sortedor.history.v1`, mantendo os últimos 5. A seção "4) Histórico de sorteios" lista essas cópias com data/hora e um botão "Restaurar" para voltar a qualquer uma delas.

### Link compartilhável do sorteio
O botão "🔗 Copiar link do sorteio" (`copyShareLink`) serializa `state.players`/`state.teamColors` num parâmetro de URL (`?s=...`), sem depender de nenhum backend/banco de dados:

- **Dicionário de jogadores** (`players.js`): cada jogador fixo do grupo tem um ID estável (a posição dele no array `ROSTER`, indexado por nome + posição). Ao gerar o link, jogadores encontrados no dicionário viram só um número; quem não está no dicionário (visitante, jogador novo) continua indo com o nome por extenso. **Regra importante:** o array só pode crescer — nunca reordenar ou remover uma entrada existente, senão um link já compartilhado passa a apontar pro jogador errado.
- **Compressão gzip** (`CompressionStream`/`DecompressionStream`, nativos do navegador): comprime o JSON antes de codificar em base64url. Se o navegador não suportar, cai automaticamente para o formato sem compressão — nunca quebra a geração do link.
- **Compatibilidade**: o parâmetro tem um prefixo (`1.` = comprimido, `0.` = não comprimido); links gerados antes dessa mudança (sem prefixo) ainda são lidos por um caminho de compatibilidade (`legacyDecodeToJson`).
- **Feature flags** (`FEATURES` em `app.js`): `shareLink` liga/desliga o botão e a geração do link; `useRosterIds` liga/desliga só o uso do dicionário (sem desligar o link em si). As duas são só sobre a URL — nunca alteram `parsePlayerLine`/`assignTeams` nem o resultado do sorteio.

Quem abre um link compartilhado (`?s=...`) tem o sorteio carregado automaticamente no `boot()`, salvo no `localStorage` local e adicionado ao próprio histórico.

---

## 2) Gerador de Súmula (`sumula.html` + `sumula.js`)

### Carregar times
Ao abrir (ou clicar em "Recarregar times do sorteio"), lê `tjfa.sortedor.v1` do `localStorage` e agrupa os jogadores por time/posição, ordenados alfabeticamente (pt-BR). Se não houver sorteio salvo, mostra um aviso pedindo pra rodar o sorteador primeiro.

### Texto da súmula
Um `<textarea>` recebe o texto da súmula (também no padrão colado do grupo), e o parser extrai três blocos:

**Modelo:** o botão "📄 Inserir modelo" preenche o texto com um esqueleto já no formato certo, usando os emojis dos times selecionados. Basta trocar os nomes — é a forma mais segura de evitar erro de formato.

**Cabeçalho** (`parseHeader`) — título (1ª linha com "súmula"; "FUTEBOL" vira "TJFA"), linhas de metadados (liga/data) até a primeira seção `GOLS:`/`CARTÕES:`, linhas `JOGO nn: 🔵2x2🟡` e a linha `🔵🏆CAMPEÃO` (vira "🏆 CAMPEÃO: <nome do time>"; pode vir na mesma linha da data). O placar vem do **último** jogo do texto e cada número é associado ao time pelo emoji, então a ordem na linha pode estar invertida. A linha não precisa começar com `JOGO 01:` — qualquer linha com `🟡1x1🔵` (ou só `1x1`) serve, inclusive depois de `GOLS:`. Com emojis de time nos dois lados, o separador também pode ser `-`, `:` ou `🆚`. O "x" pode ser maiúsculo, `×` ou até o `х` cirílico (parecido com o X) que alguns teclados de celular inserem.

**Gols** (`parseGoalsAndCards`) — dentro da seção `GOLS:`, uma linha só com o emoji do time define de quem são os gols seguintes; linhas com ⚽ são gols, no formato `⚽Nome(🅰️Assistente)` ou `⚽Nome Contra`.

**Cartões** — dentro da seção `CARTÕES:`, só linhas que **começam** com 🟨 ou 🟥 contam, seguidas do emoji do time e dos nomes. Linhas com 🚫 sem nome (= nenhum cartão) são ignoradas e linhas repetidas são deduplicadas.

**Avisos:** linhas que o parser não entende (ou placar ausente) aparecem como "⚠️ …" abaixo dos botões, em vez de sumirem em silêncio. Cabeçalhos `GOLS:`/`CARTÕES:` colados em outra linha são separados automaticamente.

Importante: o emoji de time usado no cabeçalho/gols/cartões **não é fixo em 🔴/⚫** — o parser usa o emoji real da cor escolhida para cada lado no sorteador (🔴 Vermelho, ⚫ Preto, ⚪ Branco, 🟡 Amarelo, 🔵 Azul e Amarelo), com 🔴/⚫ como fallback caso o time não tenha sido identificado.

### Preview e imagem
O resultado é renderizado ao vivo num card de preview (`#preview`) com a mesma identidade visual (cores) escolhida no sorteador, e o botão "Gerar imagem (WhatsApp)" desenha esse card num `<canvas>` e baixa como PNG. A altura do bloco GOLS/CARTÕES é calculada antes de desenhar (com quebra de linha em nomes longos), então a imagem cresce o necessário e nenhum gol/cartão é cortado.

---

## `theme.js` — módulo compartilhado

Exposto em `window.TJFA`, é importado (via `<script>`, não módulo ES) tanto por `app.js` quanto por `sumula.js`. Contém:
- `STORAGE_KEY` / `LOGO_PATH` / `POSTER_BG`: constantes compartilhadas;
- `TEAM_THEMES`: paleta de cada cor de time (preto, vermelho, branco, amarelo, azul-e-amarelo listrado), com cor primária/secundária, cor de texto, cor de destaque e o emoji que representa o time (usado pela súmula para reconhecer placar/gols/cartões na cor certa);
- `getThemeForSide`, `themeCss`, `drawThemeBlock`: resolvem o tema de cada lado e sabem desenhá-lo tanto em CSS (`background`) quanto em `<canvas>` (inclusive o padrão listrado do "Azul e Amarelo");
- `fitText`, `roundRect`, `downloadCanvasPNG`: helpers genéricos de desenho/exportação de canvas.

---

## Deploy

### `deploy.sh` — publica em produção (AWS)
```bash
./deploy.sh            # sobe pra valer
./deploy.sh --dry-run  # simula o sync, sem alterar nada
```
Faz `aws s3 sync` da pasta do projeto para o bucket `tjfa-separador-times` (com `--delete`, ou seja, remove do bucket o que não existe mais localmente), excluindo `.git/`, `.github/`, `.claude/`, qualquer `*.md` (README, CHANGELOG, REGRAS_SORTEIO etc.), `deploy.sh` e `commit-push.sh` — no bucket só vai o que é funcional pro site (HTML/CSS/JS/imagens). Depois cria uma invalidação no CloudFront (`E1J2ZQSTRGIFYP`) para `/*` e aguarda a propagação terminar. Requer AWS CLI configurado com permissão nesse bucket/distribuição.

**Ao subir de versão**, troque o `?v=` dos `<script>`/`<link>` em `sumula.html` e `sorteador.html` junto com o número exibido (`v1.x`): é isso que força o navegador a baixar o JS/CSS novo em vez de usar o cache.

### `commit-push.sh` — publica no GitHub
```bash
./commit-push.sh "mensagem do commit"
```
Faz `git add -A`, `git commit -m "..."` e `git push origin main`. É só um atalho local — não faz parte do site e é excluído do sync com o S3.

---

## Rodando localmente

Não precisa de servidor nem build: basta abrir `index.html` direto no navegador, ou servir a pasta com qualquer servidor estático (ex.: `python3 -m http.server`), já que os scripts usam apenas `fetch`/DOM/`localStorage`/`canvas` — tudo client-side.
