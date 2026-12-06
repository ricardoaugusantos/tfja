# Changelog — TJFA Sortedor/Súmula

Todas as mudanças notáveis do projeto ficam registradas aqui. O número de versão aparece no rodapé/topo de `index.html`, `sorteador.html` e `sumula.html`.

## [1.7.2] - 2026-12-05

### Corrigido
- Placar do Jogo 48 continuou como "-" mesmo depois do 1.7.1 ter sido publicado (a linha `🟡1X1🔵` ia para o subtítulo). Duas causas prováveis, ambas tratadas aqui. Depois da 1.7.2 o placar voltou a sair na imagem; não foi possível distinguir qual das duas era a causa real:
  - o "x" do placar ser a letra cirílica `х`/`Х` (idêntica ao X latino, comum em teclado de celular/autocorreção) — agora esse "x" é convertido para o latino entre números;
  - o navegador manter o `sumula.js`/`app.js` antigo em cache depois de um deploy — scripts e CSS agora carregam com `?v=<versão>` (ex.: `sumula.js?v=1.7.2`), que precisa ser trocado a cada versão (ver README, seção Deploy).

## [1.7.1] - 2026-12-05

### Corrigido
- Placar não aparecia quando a linha não começava com `JOGO 01:` (ex.: `🟡1x1🔵` direto abaixo da data, `Placar: …`, `JOGO ÚNICO: …`, ou placar depois de `GOLS:`). A v1.7 só aceitava linhas `JOGO <número>` antes de `GOLS:`; agora procura o último placar no texto inteiro (continua usando o último jogo e associando os números ao time pelo emoji) e essas linhas não aparecem mais no subtítulo.
- O placar também aceita `🔴 2 - 1 ⚫`, `🔴2:1⚫` e `🔴 2 🆚 1 ⚫` (hífen, dois-pontos e 🆚), desde que haja emoji de time nos dois lados — datas como `05-12-2026` não são confundidas com placar.

## [1.7] - 2026-11-22

### Adicionado
- Botão "📄 Inserir modelo" na súmula: preenche o texto no formato correto com os emojis dos times escolhidos.
- Avisos de formato ("⚠️ Linha ignorada em CARTÕES…", "Placar não encontrado…") em vez de descartar linhas em silêncio.

### Corrigido
- Gols/cartões cortados na imagem: o bloco GOLS/CARTÕES tinha altura fixa e descartava o que não coubesse; agora a altura é dinâmica.
- Linhas longas de cartões passavam da borda direita: agora quebram em várias linhas.
- Cartão amarelo duplicado e "GOLS:" aparecendo como cartão vermelho: só linhas que começam com 🟨/🟥 são cartões, cabeçalhos colados em outra linha são separados e linhas repetidas são deduplicadas.
- Placar usava o primeiro "JOGO" do texto; agora usa o último e associa os números ao time pelo emoji.
- "🔵🏆CAMPEÃO" aparece como "🏆 CAMPEÃO: <time>" (e não perde a data se vier na mesma linha); o subtítulo se ajusta ao espaço do logo.

## [1.6] - 2026-08-28

### Corrigido
- Travamento de time por cor só reconhecia 🔴/⚫ — agora usa o emoji real de cada lado (🔴/⚫/⚪/🟡/🔵), então travar com 🔵 ou 🟡 (ou qualquer combinação) funciona.
- Outros pontos que ainda mostravam 🔴/⚫ fixo mesmo com outra cor selecionada: card "Elegíveis/Times/Goleiros", histórico de sorteios (cada item agora usa a cor salva daquele sorteio específico), legenda "travado", modal de Regras e badges de jogador travado.
- Nome de jogador com tag entre parênteses cujo conteúdo era removido na limpeza (ex.: `($)`) sobrava com um parêntese vazio grudado (ex.: "Rodrigo( )") — corrigido.
- Tags `(A)` = avulso e `($)` = aluguel agora ficam preservadas no nome (antes eram apagadas ou geravam o bug acima), visíveis tanto na lista de elegíveis quanto na súmula, com legenda explicando o significado no sorteador (pills + modal de Regras) e na súmula.
- Súmula não trunca mais jogadores em listas grandes ("+N jogadores"): a imagem agora calcula a altura necessária antes de desenhar e cresce o quanto for preciso pra caber todo mundo, sem encolher a fonte além do necessário.

## [1.5] - 2026-08-22

### Adicionado
- Link de sorteio bem mais curto: dicionário de jogadores fixos (`players.js`, nome+posição → ID estável) substitui o nome por um número quando o jogador é conhecido, com fallback pro nome por extenso quando não é.
- Compressão gzip nativa do navegador (`CompressionStream`/`DecompressionStream`) na geração do link, com fallback automático para quem não suporta.
- Feature flags (`FEATURES.shareLink`, `FEATURES.useRosterIds` em `app.js`) para desligar rapidamente a geração de link ou o uso do dicionário, sem tocar na lógica do sorteio.
- Fonte adaptativa nas listas de jogadores da escalação e da súmula: encolhe automaticamente quando a lista é grande; se ainda assim não couber, mostra "+N jogadores" em vez de cortar sem avisar.

### Corrigido
- Nomes dos jogadores em negrito real (peso 900) na escalação, na súmula e no preview ao vivo da súmula — peso anterior (600/700) ficava fino demais, principalmente em fundo claro (Amarelo/Branco).
- Nome do time no placar da súmula usava uma cor branca fixa, quase ilegível em fundo Branco/Amarelo — agora usa a cor de contraste do próprio tema.
- "×" central do placar da súmula (`AMARELO 2 × 2 AZUL`) ficava imperceptível quando um dos times era Amarelo (mesma cor do fundo) — agora tem um selo de fundo escuro com borda dourada por trás, sempre legível.

## [1.4] - 2026-08-21

### Corrigido
- Súmula reconhece a cor real de cada time (🟡 Amarelo, 🔵 Azul e Amarelo, ⚪ Branco), não só 🔴/⚫ — antes o parser de placar/gols/cartões ignorava qualquer combinação de cor diferente de vermelho/preto.
- Nomes dos jogadores em negrito nas imagens geradas (primeira correção, peso 700 — depois refinado pra 900 na v1.5).

## [1.3] - 2026-08-15

### Corrigido
- Seletor de cor dos times travando no iPhone (Safari e Chrome): chamadas de `localStorage` sem tratamento quebravam a troca de cor silenciosamente quando o armazenamento estava bloqueado (modo privado, "Bloquear Todos os Cookies").
- Menu de seleção de cor aparecia minúsculo quando o navegador estava em "Site para computador" — o CSS agora detecta dispositivo touch (`pointer: coarse`) em vez de depender da largura da tela.
- Listras do tema "Azul e Amarelo" ficavam também atrás do nome do time — agora ficam restritas só à área da lista de jogadores.

## [1.2] - 2026-08-14

### Adicionado
- Identidade visual unificada com a home (paleta dourado/escuro, tipografia Bebas Neue + Barlow) em todas as telas.
- Histórico dos últimos 5 sorteios, com botão para restaurar qualquer um deles.
- Link compartilhável do sorteio (primeira versão, sem dicionário/compressão ainda).
- Compartilhamento nativo de imagem via Web Share API.
- Modal de regras do sorteio dentro do próprio app.

### Corrigido
- Nome e cor do time errados na Etapa 3 (bug de `id` ausente no HTML impedia a troca de cor de refletir na tela).
- Contraste dos nomes dos jogadores em times com tema claro (Branco/Amarelo) — texto quase invisível.
- `font-weight` normalizado para os pesos realmente carregados da fonte Barlow (400/600/700/900) em vez de valores como 800/850/950.
- Pasta `.claude/` excluída do deploy para o S3 (config local, não é conteúdo do site).

## [1.1] - 2026-08-13

Marco de versão anterior a este histórico detalhado — primeira numeração de versão exibida no app.

## [1.0] - 2026-03-06

Versão inicial: sorteador e súmula em telas separadas, com o design de imagens geradas usado como base para as versões seguintes.
