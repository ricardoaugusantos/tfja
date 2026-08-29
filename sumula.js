(() => {
  // ======== CONFIG ========
  const { STORAGE_KEY: SORT_STORAGE_KEY, LOGO_PATH: DEFAULT_LOGO, POSTER_BG, DEFAULT_TEAM_COLORS, themeCss, drawThemeBlock, fitText, downloadCanvasPNG } = window.TJFA;
  let teamColors = { ...DEFAULT_TEAM_COLORS };
  const getThemeForSide = side => window.TJFA.getThemeForSide(teamColors, side);

  // ======== DOM ========
  const hint = document.getElementById("hint");
  const sumulaText = document.getElementById("sumulaText");
  const btnLoadTeams = document.getElementById("btnLoadTeams");
  const btnGenerate = document.getElementById("btnGenerate");
  const btnShareSumula = document.getElementById("btnShareSumula");
  const pvLogo = document.getElementById("pvLogo");
  const pvRedTitle = document.getElementById("pvRedTitle");
  const pvBlackTitle = document.getElementById("pvBlackTitle");
  const pvGoalsRedTitle = document.getElementById("pvGoalsRedTitle");
  const pvGoalsBlackTitle = document.getElementById("pvGoalsBlackTitle");

  const pvTitle = document.getElementById("pvTitle");
  const pvMeta = document.getElementById("pvMeta");

  const lists = {
    red: {
      GK: document.getElementById("pvRedGK"),
      DEF: document.getElementById("pvRedDEF"),
      MID: document.getElementById("pvRedMID"),
      ATT: document.getElementById("pvRedATT"),
    },
    black: {
      GK: document.getElementById("pvBlackGK"),
      DEF: document.getElementById("pvBlackDEF"),
      MID: document.getElementById("pvBlackMID"),
      ATT: document.getElementById("pvBlackATT"),
    },
    goalsRed: document.getElementById("pvGoalsRed"),
    goalsBlack: document.getElementById("pvGoalsBlack"),
    yellows: document.getElementById("pvYellows"),
    reds: document.getElementById("pvReds"),
  };

  const canvas = document.getElementById("canvas");

  // ======== STATE ========
  let teams = {
    red: { GK: [], DEF: [], MID: [], ATT: [] },
    black: { GK: [], DEF: [], MID: [], ATT: [] },
    confirmedCount: 0,
  };

  // ======== HELPERS ========
  function setHint(msg){
    hint.textContent = msg || "";
  }

  function li(text){
    const el = document.createElement("li");
    el.textContent = text;
    return el;
  }

  function clearList(ul){
    while (ul.firstChild) ul.removeChild(ul.firstChild);
  }

  function normalizeText(s){
    if (!s) return "";
    try { s = s.normalize("NFC"); } catch {}
    s = s.replace(/[️‍​‌‎‏]/g, "");
    return s;
  }

  function loadTeamsFromLocalStorage(){
    let raw = null;
    try {
      raw = localStorage.getItem(SORT_STORAGE_KEY);
    } catch {
      // Safari/iOS pode bloquear localStorage (modo privado, "Bloquear Todos os Cookies")
    }
    if (!raw){
      teams = { red:{GK:[],DEF:[],MID:[],ATT:[]}, black:{GK:[],DEF:[],MID:[],ATT:[]}, confirmedCount:0 };
      setHint("Nenhum sorteio encontrado no localStorage. Abra o sorteador, faça o sorteio e volte aqui.");
      renderTeams();
      return false;
    }
    try{
      const parsed = JSON.parse(raw);
      teamColors = { ...DEFAULT_TEAM_COLORS, ...(parsed.teamColors || {}) };
      const players = Array.isArray(parsed.players) ? parsed.players : [];
      const grouped = {
        red:{GK:[],DEF:[],MID:[],ATT:[]},
        black:{GK:[],DEF:[],MID:[],ATT:[]},
        confirmedCount: players.length
      };
      for (const p of players){
        if (!p || !p.team || !p.pos) continue;
        const t = p.team === "black" ? "black" : "red";
        const pos = ["GK","DEF","MID","ATT"].includes(p.pos) ? p.pos : "MID";
        grouped[t][pos].push(normalizeText(p.name || ""));
      }
      // ordena por nome (bonitinho)
      for (const t of ["red","black"]){
        for (const pos of ["GK","DEF","MID","ATT"]){
          grouped[t][pos] = grouped[t][pos].filter(Boolean).sort((a,b)=>a.localeCompare(b,"pt-BR"));
        }
      }
      teams = grouped;
      // setHint("Times carregados do localStorage com sucesso.");
      renderTeams();
      return true;
    }catch(e){
      setHint("Erro lendo localStorage do sorteio. " + e.message);
      return false;
    }
  }

  function renderTeams(){
    for (const t of ["red","black"]){
      for (const pos of ["GK","DEF","MID","ATT"]){
        const ul = lists[t][pos];
        clearList(ul);
        const arr = teams[t][pos];
        if (!arr.length){
          ul.appendChild(li("-"));
        } else {
          arr.forEach(n => ul.appendChild(li(n)));
        }
      }
    }
    const leftTheme = getThemeForSide("red");
    const rightTheme = getThemeForSide("black");
    const redBox = document.querySelector(".box.red");
    const blackBox = document.querySelector(".box.black");
    if (redBox) { redBox.style.background = themeCss(leftTheme); redBox.style.color = leftTheme.text; }
    if (blackBox) { blackBox.style.background = themeCss(rightTheme); blackBox.style.color = rightTheme.text; }
    if (pvRedTitle) pvRedTitle.textContent = `TIME ${leftTheme.label.toUpperCase()}`;
    if (pvBlackTitle) pvBlackTitle.textContent = `TIME ${rightTheme.label.toUpperCase()}`;
    if (pvGoalsRedTitle) pvGoalsRedTitle.textContent = leftTheme.label;
    if (pvGoalsBlackTitle) pvGoalsBlackTitle.textContent = rightTheme.label;
  }

  function parseHeader(text){
    // exemplos:
    // "*Súmula Futebol - Jogo 07*"
    // "01ª COPA TJFA - 21/02/2026"
    // "JOGO 01: 🔴2x2⚫️"
    const lines = text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);

    let title = "SÚMULA";
    let meta1 = "";
    let meta2 = "";

    if (lines[0] && lines[0].toLowerCase().includes("súmula")){
      title = lines[0].replaceAll("*","").trim();
      // padroniza: "SÚMULA FUTEBOL" → "SÚMULA TJFA"
      title = title.replace(/FUTEBOL/gi, "TJFA");
    }
    if (lines[1]) meta1 = lines[1].replaceAll("*","").trim();
    if (lines[2]) meta2 = lines[2].replaceAll("*","").trim();

    // extrai placar — robusto contra variações de formato
    let score = null;
    // normaliza o texto inteiro: remove variation selectors e invisíveis
    const fullText = lines.join(" ")
      .replace(/[️‍​‌‎‏]/g, "");

    // tenta várias variações, usando o emoji real de cada time selecionado
    // (🔴/⚫ por padrão, mas também 🟡/🔵/⚪ conforme a cor escolhida no sorteio)
    const leftEmoji = getThemeForSide("red").emoji;
    const rightEmoji = getThemeForSide("black").emoji;
    const scorePatterns = [
      new RegExp(`${leftEmoji}\\s*(\\d+)\\s*[xX]\\s*(\\d+)\\s*${rightEmoji}`),
      /🔴\s*(\d+)\s*[xX]\s*(\d+)\s*⚫/,     // fallback: emojis padrão vermelho/preto
      /(\d+)\s*[xX]\s*(\d+)/,                // fallback: só números (ex: "JOGO 01: 2x0")
    ];

    for (const pat of scorePatterns) {
      const m = fullText.match(pat);
      if (m) {
        score = { red: parseInt(m[1], 10), black: parseInt(m[2], 10) };
        break;
      }
    }

    return { title, meta1, meta2, score };
  }

  function parseGoalsAndCards(text){
    const lines = text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);

    // emoji real de cada time (conforme a cor escolhida no sorteio), com fallback pro padrão vermelho/preto
    const leftEmoji = getThemeForSide("red").emoji || "🔴";
    const rightEmoji = getThemeForSide("black").emoji || "⚫";
    const knownEmojis = ["🔴","⚫","🟡","🔵","⚪"];

    // contexto: seção atual
    let inGoals = false;
    let inCards = false;
    let currentTeam = null; // "red"|"black"

    const goals = { red: [], black: [] }; // strings prontas
    const cards = { yellows: [], reds: [] }; // strings prontas

    for (const line0 of lines){
      const line = normalizeText(line0);

      if (/^GOLS?:/i.test(line)) { inGoals = true; inCards = false; currentTeam = null; continue; }
      if (/^CART(Õ|O)ES?:/i.test(line)) { inCards = true; inGoals = false; currentTeam = null; continue; }

      if (inGoals){
        if (line.includes(leftEmoji)) { currentTeam = "red"; continue; }
        if (line.includes(rightEmoji)) { currentTeam = "black"; continue; }

        if (line.includes("⚽")){
          // ex:
          // ⚽️Santos(🅰️Fabiano)
          // ⚽️Andre (A) Contra
          let s = line.replaceAll("⚽️","").replaceAll("⚽","").trim();

          // pega assistência (🅰️Nome)
          const am = s.match(/🅰️\s*([^)]+)\)?/);
          let assist = am ? am[1].trim() : null;

          // remove a parte da assistência do texto base
          s = s.replace(/\(🅰️[^)]+\)/g, "").trim();

          // contra?
          const own = /contra/i.test(s);
          s = s.replace(/contra/ig, "").trim();

          // normaliza espaços
          s = s.replace(/\s+/g, " ").trim();

          // monta string final
          let out = s;
          if (assist) out += ` (A: ${assist})`;
          if (own) out += " (Contra)";

          if (currentTeam === "red" || currentTeam === "black"){
            goals[currentTeam].push(out);
          }
        }
      }

      if (inCards){
        // exemplos:
        // 🟨🔴Darlan
        // 🟥⚫️🚫  (ignorar se não tiver nome)
        const isYellow = line.includes("🟨");
        const isRed = line.includes("🟥");
        if (!isYellow && !isRed) continue;

        const team = line.includes(leftEmoji) ? leftEmoji : (line.includes(rightEmoji) ? rightEmoji : "");
        // remove emojis e deixa nome
        let name = line
          .replaceAll("🟨","")
          .replaceAll("🟥","")
          .replaceAll("🚫","");
        for (const em of knownEmojis) name = name.replaceAll(em, "");
        name = name.trim();

        // se ficou vazio, ignora
        if (!name) continue;

        const out = `${team} ${name}`.trim();
        if (isYellow) cards.yellows.push(out);
        if (isRed) cards.reds.push(out);
      }
    }

    // fallback se vazio
    if (!goals.red.length) goals.red.push("-");
    if (!goals.black.length) goals.black.push("-");
    if (!cards.yellows.length) cards.yellows.push("-");
    if (!cards.reds.length) cards.reds.push("-");

    return { goals, cards };
  }

  function renderMatch(text){
    const header = parseHeader(text);
    const parsed = parseGoalsAndCards(text);

    pvTitle.textContent = header.title || "SÚMULA";
    const metaParts = [];
    if (header.meta1) metaParts.push(header.meta1);
    if (header.meta2) metaParts.push(header.meta2);
    pvMeta.textContent = metaParts.join(" • ") || "TJFA";

    // Gols
    clearList(lists.goalsRed);
    clearList(lists.goalsBlack);
    parsed.goals.red.forEach(x => lists.goalsRed.appendChild(li("⚽️ " + x)));
    parsed.goals.black.forEach(x => lists.goalsBlack.appendChild(li("⚽️ " + x)));

    // Cartões
    clearList(lists.yellows);
    clearList(lists.reds);
    parsed.cards.yellows.forEach(x => lists.yellows.appendChild(li(x)));
    parsed.cards.reds.forEach(x => lists.reds.appendChild(li(x)));
  }

  // ======== IMAGE (Canvas) ========
  // Fonte/linha do bloco de escalação (compartilhado entre o cálculo de altura e o desenho em si)
  const TEAM_TEXT_BASE = { labelSize: 19, labelAdv: 26, nameSize: 22, lineH: 27, gap: 4 };
  const TEAM_POS_ORDER = ["GK","DEF","MID","ATT"];

  function requiredTeamTextHeight(teamKey){
    const posList = TEAM_POS_ORDER.filter((pos) => teams[teamKey][pos] && teams[teamKey][pos].length);
    const totalPlayers = posList.reduce((n, pos) => n + teams[teamKey][pos].length, 0);
    return posList.length * (TEAM_TEXT_BASE.labelAdv + TEAM_TEXT_BASE.gap) + totalPlayers * TEAM_TEXT_BASE.lineH;
  }

  function generateImage(){
    // O bloco dos times cresce (e a imagem toda junto) o quanto for preciso pra
    // caber todos os nomes sem encolher demais nem truncar — nunca deixa jogador de fora.
    const TEAMS_HEADER_PAD = 84; // nome do time + separador (ver drawTeamText)
    const TEAMS_BOTTOM_PAD = 24;
    const TEAMS_MIN_H = 606;     // altura "padrão" (mantém o card no tamanho de sempre p/ listas pequenas)
    const requiredMax = Math.max(requiredTeamTextHeight("red"), requiredTeamTextHeight("black"));
    const TEAMS_H = Math.max(TEAMS_MIN_H, TEAMS_HEADER_PAD + requiredMax + TEAMS_BOTTOM_PAD);

    // Replica as constantes fixas da seção "── times/detalhes/rodapé" abaixo — se mudar lá, muda aqui também.
    const CARD_PAD_X2 = 48 * 2;               // = CP*2
    const FIXED_ABOVE_TEAMS = 4 + 160 + 1 + 110 + 1; // = TEAMS_Y - CY (header + placar)
    const DETAILS_H = 320;                    // = BTM_H
    const FOOTER_H = 52;                      // = FTR_H

    const W = 1080;
    const H = CARD_PAD_X2 + FIXED_ABOVE_TEAMS + TEAMS_H + DETAILS_H + FOOTER_H; // com TEAMS_H no mínimo (606), dá 1350 (o de sempre)
    canvas.width  = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // ── paleta ────────────────────────────────────────────
    const GOLD      = "#f5c518";
    const GOLD_DARK = "#c9970a";
    const INK       = "#111111";
    const INK_MUTED = "rgba(0,0,0,0.50)";
    const RED       = "#9b1818";
    const BLACK_T   = "#111111";
    const WHITE     = "#ffffff";
    const leftTheme = getThemeForSide("red");
    const rightTheme = getThemeForSide("black");

    // ── card ──────────────────────────────────────────────
    const CP = 48, CR = 26;
    const CX = CP, CY = CP;
    const CW = W - CP * 2;
    const CH = H - CP * 2;

    // fundo amarelo
    ctx.fillStyle = POSTER_BG;
    ctx.fillRect(0, 0, W, H);

    // helper roundRect
    function rr(x, y, w, h, r){
      const rv = Math.min(r, w/2, h/2);
      ctx.beginPath();
      ctx.moveTo(x+rv, y);
      ctx.arcTo(x+w, y,   x+w, y+h, rv);
      ctx.arcTo(x+w, y+h, x,   y+h, rv);
      ctx.arcTo(x,   y+h, x,   y,   rv);
      ctx.arcTo(x,   y,   x+w, y,   rv);
      ctx.closePath();
    }

    // card branco translúcido
    rr(CX, CY, CW, CH, CR);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fill();
    rr(CX, CY, CW, CH, CR);
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // faixa preta topo
    ctx.save();
    rr(CX, CY, CW, CH, CR);
    ctx.clip();
    ctx.fillStyle = INK;
    ctx.fillRect(CX, CY, CW, 4);
    ctx.restore();

    // ── header ────────────────────────────────────────────
    const HDR_H = 160;
    const HDR_Y = CY + 4;

    ctx.save();
    rr(CX, CY, CW, CH, CR);
    ctx.clip();
    ctx.fillStyle = "rgba(0,0,0,0.06)";
    ctx.fillRect(CX, HDR_Y, CW, HDR_H);
    ctx.restore();

    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.fillRect(CX, HDR_Y + HDR_H, CW, 1);

    // título
    const titleRaw  = pvTitle.textContent || "SUMULA";
    const metaRaw   = pvMeta.textContent  || "TJFA";
    const titleX    = CX + 52;
    const maxTitleW = CW - 280;
    const titleSize = fitText(ctx, titleRaw.toUpperCase(), maxTitleW, 60, "900");
    ctx.fillStyle = INK;
    ctx.font = `900 ${titleSize}px Arial`;
    ctx.fillText(titleRaw.toUpperCase(), titleX, HDR_Y + 72);

    ctx.fillStyle = INK_MUTED;
    ctx.font = "700 26px Arial";
    ctx.fillText(metaRaw, titleX, HDR_Y + 120);

    // ── placar ────────────────────────────────────────────
    const SCORE_H = 110;
    const SCORE_Y = HDR_Y + HDR_H + 1;
    const MID_X   = CX + CW / 2;

    ctx.save();
    rr(CX, CY, CW, CH, CR);
    ctx.clip();

    // lados com as cores selecionadas (sem listras aqui — não há lista de jogadores neste bloco)
    drawThemeBlock(ctx, CX, SCORE_Y, CW / 2, SCORE_H, leftTheme, SCORE_H);
    drawThemeBlock(ctx, MID_X, SCORE_Y, CW / 2, SCORE_H, rightTheme, SCORE_H);
    // separador dourado central
    ctx.fillStyle = GOLD_DARK;
    ctx.fillRect(MID_X - 2, SCORE_Y, 4, SCORE_H);

    ctx.restore();

    // texto placar
    const header  = parseHeader(sumulaText.value || "");
    const scoreRed   = header.score ? String(header.score.red)   : "-";
    const scoreBlack = header.score ? String(header.score.black) : "-";

    // label time vermelho (cor de contraste do próprio tema, com leve transparência p/ hierarquia)
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = leftTheme.text;
    ctx.font = "700 22px Arial";
    ctx.textAlign = "center";
    ctx.fillText(leftTheme.label.toUpperCase(), CX + CW / 4, SCORE_Y + 30);
    ctx.globalAlpha = 1;

    // número vermelho
    ctx.fillStyle = leftTheme.text;
    ctx.font = "900 62px Arial";
    ctx.fillText(scoreRed, CX + CW / 4, SCORE_Y + 88);

    // label time preto
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = rightTheme.text;
    ctx.font = "700 22px Arial";
    ctx.fillText(rightTheme.label.toUpperCase(), CX + CW * 3 / 4, SCORE_Y + 30);
    ctx.globalAlpha = 1;

    // número preto
    ctx.fillStyle = rightTheme.text;
    ctx.font = "900 62px Arial";
    ctx.fillText(scoreBlack, CX + CW * 3 / 4, SCORE_Y + 88);

    // × central — selo de fundo neutro garante contraste com qualquer combinação de cores
    const xBadgeR = 26;
    const xBadgeCY = SCORE_Y + 58;
    ctx.beginPath();
    ctx.arc(MID_X, xBadgeCY, xBadgeR, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.strokeStyle = GOLD_DARK;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = WHITE;
    ctx.font = "900 30px Arial";
    ctx.fillText("×", MID_X, xBadgeCY + 10);
    ctx.textAlign = "left";

    // ── times ─────────────────────────────────────────────
    const TEAMS_Y = SCORE_Y + SCORE_H + 1;
    const BTM_H   = 320;   // altura da seção de detalhes
    const FTR_H   = 52;
    // TEAMS_H já foi calculado no topo de generateImage() (define o H do canvas)
    const TEAMS_B = TEAMS_Y + TEAMS_H;

    ctx.save();
    rr(CX, CY, CW, CH, CR);
    ctx.clip();

    // altura do cabeçalho (nome do time) sem listras — listras ficam só atrás da lista de jogadores
    const TEAM_HEADER_H = 84;
    drawThemeBlock(ctx, CX, TEAMS_Y, CW / 2, TEAMS_H, leftTheme, TEAM_HEADER_H);
    drawThemeBlock(ctx, MID_X, TEAMS_Y, CW / 2, TEAMS_H, rightTheme, TEAM_HEADER_H);
    // linha divisória
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(MID_X - 1, TEAMS_Y, 2, TEAMS_H);

    ctx.restore();

    // texto dos times
    const IN    = 40;
    const order = ["GK","DEF","MID","ATT"];
    const posLabels = { GK:"GOLEIRO", DEF:"DEFENSORES", MID:"MEIO-CAMPO", ATT:"ATACANTES" };

    function drawTeamText(teamKey, x){
      let cy = TEAMS_Y + 54;
      const maxY = TEAMS_B - 24;

      ctx.save();
      rr(CX, CY, CW, CH, CR);
      ctx.clip();

      // nome do time
      const theme = teamKey === "red" ? leftTheme : rightTheme;
      ctx.fillStyle = theme.striped ? theme.accent : theme.text;
      ctx.font = "900 34px Arial";
      ctx.fillText(theme.label.toUpperCase(), x, cy);
      cy += 8;

      // linha separadora
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fillRect(x, cy, CW / 2 - IN * 2, 2);
      cy += 22;

      const startY = cy;
      const posList = order.filter((pos) => teams[teamKey][pos] && teams[teamKey][pos].length);
      const totalPlayers = posList.reduce((n, pos) => n + teams[teamKey][pos].length, 0);

      // o canvas já nasce alto o suficiente pra caber tudo em BASE (scale=1); isto aqui
      // é só uma rede de segurança contra arredondamento de pixel entre os dois times.
      const BASE = TEAM_TEXT_BASE;
      const required = posList.length * (BASE.labelAdv + BASE.gap) + totalPlayers * BASE.lineH;
      const available = maxY - startY;
      const scale = Math.max(0.92, Math.min(1, available / Math.max(required, 1)));
      const labelSize = Math.round(BASE.labelSize * scale);
      const labelAdv = Math.round(BASE.labelAdv * scale);
      const nameSize = Math.round(BASE.nameSize * scale);
      const lineH = Math.round(BASE.lineH * scale);
      const gap = Math.round(BASE.gap * scale);

      let drawn = 0;
      let truncated = false;

      outer:
      for (const pos of posList){
        const arr = teams[teamKey][pos];
        if (cy > maxY) { truncated = true; break; }

        // label posição
        ctx.fillStyle = theme.accent;
        ctx.font = `900 ${labelSize}px Arial`;
        ctx.fillText(posLabels[pos], x, cy);
        cy += labelAdv;

        // nomes
        ctx.fillStyle = theme.text;
        ctx.font = `900 ${nameSize}px Arial`;
        for (const name of arr){
          if (cy > maxY) { truncated = true; break outer; }
          ctx.fillText("• " + name, x, cy);
          cy += lineH;
          drawn++;
        }
        cy += gap;
      }

      if (truncated) {
        const remaining = totalPlayers - drawn;
        ctx.fillStyle = theme.text;
        ctx.font = "700 17px Arial";
        ctx.fillText(`+ ${remaining} jogador${remaining === 1 ? "" : "es"}`, x, Math.min(cy, maxY + 16));
      }

      ctx.restore();
    }

    drawTeamText("red",   CX + IN);
    drawTeamText("black", MID_X + IN);

    // ── detalhes (gols e cartões) ─────────────────────────
    const BTM_Y = TEAMS_B;

    ctx.save();
    rr(CX, CY, CW, CH, CR);
    ctx.clip();

    // fundo branco para destaque
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillRect(CX, BTM_Y, CW, BTM_H);

    // separador topo
    ctx.fillStyle = "rgba(0,0,0,0.10)";
    ctx.fillRect(CX, BTM_Y, CW, 2);

    // linha divisória vertical central
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.fillRect(MID_X, BTM_Y, 1, BTM_H);

    ctx.restore();

    // pegar dados do preview
    const goalsRed   = Array.from(lists.goalsRed.querySelectorAll("li")).map(el=>el.textContent.replace(/^⚽️?\s*/,"").trim());
    const goalsBlack = Array.from(lists.goalsBlack.querySelectorAll("li")).map(el=>el.textContent.replace(/^⚽️?\s*/,"").trim());
    const yellows    = Array.from(lists.yellows.querySelectorAll("li")).map(el=>el.textContent.trim());
    const reds       = Array.from(lists.reds.querySelectorAll("li")).map(el=>el.textContent.trim());

    function drawDetailBox(x, boxTitle, groupA, labelA, dotColorA, groupB, labelB, dotColorB){
      const inner = 36;
      let cy = BTM_Y + 44;
      const maxY = BTM_Y + BTM_H - 16;

      // título da caixa
      ctx.fillStyle = INK;
      ctx.font = "900 36px Arial";
      ctx.fillText(boxTitle, x + inner, cy);
      cy += 8;

      // underline título
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.fillRect(x + inner, cy, CW / 2 - inner * 2, 2);
      cy += 24;

      function drawGroup(label, items, dotColor){
        if (cy > maxY) return;

        // ponto colorido + label
        ctx.fillStyle = dotColor;
        ctx.beginPath();
        ctx.arc(x + inner + 6, cy - 7, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(0,0,0,0.60)";
        ctx.font = "900 19px Arial";
        ctx.fillText(label, x + inner + 18, cy);
        cy += 26;

        ctx.fillStyle = INK;
        ctx.font = "700 22px Arial";
        for (const s of items){
          if (cy > maxY) break;
          if (s === "-") {
            ctx.fillStyle = "rgba(0,0,0,0.35)";
            ctx.font = "600 20px Arial";
            ctx.fillText("— nenhum", x + inner + 8, cy);
            ctx.fillStyle = INK;
            ctx.font = "700 22px Arial";
          } else if (boxTitle === "GOLS") {
            // bola de futebol desenhada: círculo branco com miolo preto
            const bx = x + inner + 14;
            const by = cy - 8;
            ctx.save();
            ctx.beginPath();
            ctx.arc(bx, by, 8, 0, Math.PI * 2);
            ctx.fillStyle = WHITE;
            ctx.fill();
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.5;
            ctx.stroke();
            // miolo pentágono simulado — 3 pontos pretos
            ctx.fillStyle = INK;
            ctx.beginPath(); ctx.arc(bx, by, 3, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            ctx.fillStyle = INK;
            ctx.font = "700 22px Arial";
            ctx.fillText(s, x + inner + 28, cy);
          } else {
            ctx.fillText("• " + s, x + inner + 8, cy);
          }
          cy += 28;
        }
        cy += 8;
      }

      drawGroup(labelA, groupA, dotColorA);
      drawGroup(labelB, groupB, dotColorB);
    }

    ctx.save();
    rr(CX, CY, CW, CH, CR);
    ctx.clip();
    drawDetailBox(CX,     "GOLS",    goalsRed, leftTheme.label, leftTheme.primary, goalsBlack, rightTheme.label, rightTheme.primary);
    drawDetailBox(MID_X,  "CARTOES", yellows,  "Amarelos", GOLD_DARK, reds,      "Vermelhos", RED);
    ctx.restore();

    // ── rodapé ────────────────────────────────────────────
    const FTR_Y = BTM_Y + BTM_H;

    ctx.save();
    rr(CX, CY, CW, CH, CR);
    ctx.clip();
    ctx.fillStyle = "rgba(0,0,0,0.05)";
    ctx.fillRect(CX, FTR_Y, CW, FTR_H);
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.fillRect(CX, FTR_Y, CW, 1);

    // resultado por extenso
    const resultText = header.score
      ? `${leftTheme.label.toUpperCase()} ${header.score.red} x ${header.score.black} ${rightTheme.label.toUpperCase()}`
      : "TJFA  •  TamoJunto Futebol & Amizade";
    ctx.fillStyle = INK_MUTED;
    ctx.font = "700 22px Arial";
    ctx.textAlign = "center";
    ctx.fillText(resultText, CX + CW / 2, FTR_Y + 34);
    ctx.textAlign = "left";
    ctx.restore();

    // ── logo ──────────────────────────────────────────────
    const logoImg = new Image();
    logoImg.crossOrigin = "anonymous";

    const drawFinal = () => {
      downloadCanvasPNG(canvas, "sumula-tjfa.png");
      if (btnShareSumula && navigator.share) btnShareSumula.style.display = "";
    };

    logoImg.onload = () => {
      const maxSize = 130;
      const ratio   = logoImg.width / logoImg.height;
      const dw      = ratio >= 1 ? maxSize : maxSize * ratio;
      const dh      = ratio >= 1 ? maxSize / ratio : maxSize;
      const lx      = CX + CW - dw - 30;
      const ly      = HDR_Y + (HDR_H - dh) / 2;

      // círculo atrás do logo
      ctx.save();
      ctx.beginPath();
      ctx.arc(lx + dw / 2, ly + dh / 2, dh / 2 + 6, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.15)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      ctx.drawImage(logoImg, lx, ly, dw, dh);
      drawFinal();
    };
    logoImg.onerror = () => drawFinal();
    logoImg.src = DEFAULT_LOGO;
  }

  // ======== EVENTS ========
  sumulaText.addEventListener("input", () => {
    renderMatch(sumulaText.value || "");
  });

  btnLoadTeams.addEventListener("click", () => {
    loadTeamsFromLocalStorage();
  });

  btnGenerate.addEventListener("click", () => {
    // garante que preview está atualizado
    renderMatch(sumulaText.value || "");
    generateImage();
  });

  if (btnShareSumula) {
    btnShareSumula.addEventListener("click", () => {
      if (!navigator.share) return;
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], "sumula-tjfa.png", { type: "image/png" });
        if (navigator.canShare && !navigator.canShare({ files: [file] })) {
          setHint("Compartilhamento de imagem não suportado neste navegador.");
          return;
        }
        try {
          await navigator.share({ files: [file], title: "Súmula TJFA", text: "Confira a súmula do jogo!" });
        } catch {
          // usuário cancelou o share
        }
      }, "image/png");
    });
  }

  // ======== BOOT ========
  function boot(){
    loadTeamsFromLocalStorage();

    // ✅ logo fixo
    pvLogo.src = DEFAULT_LOGO;

    sumulaText.value = "";
    renderMatch("");

    // setHint("Dica: faça o sorteio no index.html, depois abra sumula.html e clique em 'Recarregar times'.");
  }

  boot();
})();
