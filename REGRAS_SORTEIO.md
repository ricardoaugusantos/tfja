# Regras do Sorteio de Times — TJFA

Documentação das regras implementadas em `app.js` (função `parsePlayerLine` para elegibilidade/parse e `assignTeams` para o balanceamento).

## 1. Elegibilidade

Um jogador só entra no sorteio se:

- A linha contiver `✅` **ou** `1/2` (confirmado); **e**
- A linha **não** contiver nenhum destes: `❌`, `🚑`, `⁉️`, `🟥` (fora, machucado, dúvida, suspenso/vermelho).

`🟨🟨` (cartão amarelo) **não exclui** o jogador — se estiver confirmado, entra normalmente.

## 2. Travamento de time (lock)

- `🔴` na linha trava o jogador no time **vermelho**.
- `⚫️` ou `⚫` trava o jogador no time **preto**.
- Se a linha tiver os dois emojis ao mesmo tempo, não é considerada travada (precisa ser só um dos dois).
- Jogadores travados sempre ficam no time indicado, independente do sorteio.

## 3. Parse por posição

O texto colado é dividido em 4 grupos, conforme a seção:

- **GK** — Goleiro
- **DEF** — Defensor
- **MID** — Meio-campista
- **ATT** — Atacante

## 4. Balanceamento (por posição, não por habilidade)

O sorteio **não considera nível técnico/skill** — apenas posição e quantidade. Para cada posição, separadamente:

1. Divide o total da posição ao meio (`base = total ÷ 2`).
2. Se o total for ímpar, decide qual time recebe o jogador extra, nesta ordem de prioridade:
   1. Time com **menos jogadores travados** naquela posição.
   2. Empate → time com **menos jogadores no total** (somando todas as posições já atribuídas).
   3. Ainda empatado → sorteio aleatório 50/50.
3. **Regra especial de goleiro**: se houver 2 ou mais goleiros confirmados, cada time recebe pelo menos 1 goleiro (nunca deixa um time sem goleiro se houver goleiros suficientes para os dois lados).
4. Jogadores travados preenchem a cota do próprio time primeiro.
5. Os jogadores "livres" da posição (não travados) são embaralhados aleatoriamente e distribuídos até completar a meta de cada time.
6. Se sobrar alguém sem time definido ao final, vai para o time com menos jogadores no total.

## 5. Resultado

Times balanceados por posição (mesma quantidade de goleiros, defensores, meios e atacantes de cada lado, dentro do possível) são exibidos e exportados como imagem PNG da escalação.

---

**Limitação conhecida**: não há campo de nível/nota/habilidade por jogador. Dentro de uma mesma posição, todos os jogadores são tratados como equivalentes — o sorteio entre eles é puramente aleatório.
