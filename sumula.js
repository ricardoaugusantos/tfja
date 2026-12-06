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
  const btnTemplate = document.getElementById("btnTemplate");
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
    // "x" cirílico (х/Х, comum em teclado de celular) entre números vira "x" latino: 1х1 → 1x1
    s = s.replace(/(\d)\s*[хХ]\s*(\d)/g, "$1x$2");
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

  const KNOWN_TEAM_EMOJIS = ["🔴","⚫","🟡","🔵","⚪"];
  const RE_SECTION_GOALS = /^GOLS?\s*:?\s*$/i;
  const RE_SECTION_CARDS = /^CART(Õ|O)ES?\s*:?\s*$/i;

  const EMOJI_ALT = KNOWN_TEAM_EMOJIS.join("|");
  const RE_SCORE_EMOJI = new RegExp(`(${EMOJI_ALT})\\s*(\\d+)\\s*(?:[xX×:\\-–]|🆚)\\s*(\\d+)\\s*(${EMOJI_ALT})`);
  const RE_SCORE_NUM = /(\d+)\s*[xX×]\s*(\d+)/;

  // Quebra o texto em linhas já normalizadas. Cabeçalhos "GOLS:" / "CARTÕES:" que vieram
  // grudados em outra linha (ex.: "🟥🔵GOLS:") são separados em linha própria.
  function splitLines(text){
    return normalizeText(text || "")
      .replace(/(GOLS?\s*:|CART(?:Õ|O)ES?\s*:)/gi, "\n$1\n")
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean);
  }

  // lado ("red"|"black") do primeiro emoji de time encontrado na linha
  function sideOfEmoji(emoji){
    const leftEmoji = getThemeForSide("red").emoji || "🔴";
    const rightEmoji = getThemeForSide("black").emoji || "⚫";
    if (emoji === leftEmoji) return "red";
    if (emoji === rightEmoji) return "black";
    return null;
  }

  function parseHeader(text){
    // exemplos:
    // "*Súmula Futebol - Jogo 07*"
    // "01ª COPA TJFA - 21/02/2026"
    // "JOGO 01: 🔴2x2⚫️"
    // "🔵🏆CAMPEÃO"
    const lines = splitLines(text);

    let title = "SÚMULA";
    const metaParts = [];
    let champion = null; // "red" | "black"
    const gameLines = [];

    let start = 0;
    if (lines[0] && lines[0].toLowerCase().includes("súmula")){
      title = lines[0].replaceAll("*","").trim().replace(/FUTEBOL/gi, "TJFA");
      start = 1;
    }

    // cabeçalho = tudo antes da primeira seção (GOLS/CARTÕES)
    for (let i = start; i < lines.length; i++){
      const l = lines[i];
      if (RE_SECTION_GOALS.test(l) || RE_SECTION_CARDS.test(l)) break;
      if (/^\W*JOGO\b/i.test(l) || RE_SCORE_EMOJI.test(l) || RE_SCORE_NUM.test(l)) { gameLines.push(l); continue; }
      if (/CAMPE[ÃA]O/i.test(l)) {
        const em = KNOWN_TEAM_EMOJIS.find(e => l.includes(e));
        champion = em ? sideOfEmoji(em) : null;
        // se veio junto de outra info (ex.: "21/11/2026 - 🔵🏆CAMPEÃO"), preserva o resto como meta
        let rest = l.replace(/CAMPE[ÃA]O/ig, "").replace(/🏆/g, "");
        for (const e of KNOWN_TEAM_EMOJIS) rest = rest.replaceAll(e, "");
        rest = rest.replace(/^[\s\-–•:]+|[\s\-–•:]+$/g, "").replaceAll("*","").trim();
        if (rest) metaParts.push(rest);
        continue;
      }
      metaParts.push(l.replaceAll("*","").trim());
    }

    if (champion){
      metaParts.push(`🏆 CAMPEÃO: ${getThemeForSide(champion).label.toUpperCase()}`);
    }
    const meta = metaParts.join(" • ");

    // placar = ÚLTIMO jogo do texto. Cada número é associado ao time pelo emoji
    // (a ordem na linha pode estar invertida). Procura no texto inteiro, não só em "JOGO nn:",
    // para aceitar variações como "Placar: 🔵2x1🟡" ou o placar depois de GOLS:.
    const scoreFromEmojiLine = (l) => {
      const m = l.match(RE_SCORE_EMOJI);
      if (!m) return null;
      const s1 = sideOfEmoji(m[1]), s2 = sideOfEmoji(m[4]);
      return (s1 && s2 && s1 !== s2) ? { [s1]: parseInt(m[2], 10), [s2]: parseInt(m[3], 10) } : null;
    };
    const scoreFromNumLine = (l) => {
      const m = l.match(RE_SCORE_NUM); // fallback: só números ("JOGO 01: 2x0"), 1º = esquerda
      return m ? { red: parseInt(m[1], 10), black: parseInt(m[2], 10) } : null;
    };
    let score = null;
    for (let i = lines.length - 1; i >= 0 && !score; i--) score = scoreFromEmojiLine(lines[i]);
    for (const pool of [gameLines, lines]){
      for (let i = pool.length - 1; i >= 0 && !score; i--) score = scoreFromNumLine(pool[i]);
    }

    return { title, meta, score, hasGameLine: gameLines.length > 0 };
  }

  function parseGoalsAndCards(text){
    const lines = splitLines(text);

    let section = null;     // "goals" | "cards"
    let currentTeam = null; // "red"|"black"

    const goals = { red: [], black: [] }; // strings prontas
    const cards = { yellows: [], reds: [] }; // strings prontas
    const warnings = [];

    for (const line of lines){
      if (RE_SECTION_GOALS.test(line)) { section = "goals"; currentTeam = null; continue; }
      if (RE_SECTION_CARDS.test(line)) { section = "cards"; currentTeam = null; continue; }

      if (section === "goals"){
        if (line.includes("⚽")){
          // ex: ⚽️Santos(🅰️Fabiano)  |  ⚽️Andre (A) Contra
          let s = line.replaceAll("⚽","").trim();

          const am = s.match(/🅰\s*([^)]+)\)?/);
          const assist = am ? am[1].trim() : null;
          s = s.replace(/\(🅰[^)]*\)?/g, "").trim();

          const own = /contra/i.test(s);
          s = s.replace(/contra/ig, "").replace(/\s+/g, " ").trim();

          let out = s;
          if (assist) out += ` (A: ${assist})`;
          if (own) out += " (Contra)";

          if (currentTeam) goals[currentTeam].push(out);
          else warnings.push(`Gol sem time definido (falta a linha só com o emoji do time acima): "${line}"`);
          continue;
        }
        // linha sem ⚽: só vale como cabeçalho de time (ex.: "🔵")
        // cabeçalho de time = linha que só tem o emoji do time
        let rest = line;
        for (const e of KNOWN_TEAM_EMOJIS) rest = rest.replaceAll(e, "");
        const em = KNOWN_TEAM_EMOJIS.find(e => line.includes(e));
        const side = em ? sideOfEmoji(em) : null;
        if (side && !rest.trim()) { currentTeam = side; continue; }
        warnings.push(`Linha ignorada em GOLS: "${line}"`);
        continue;
      }

      if (section === "cards"){
        // só linhas que COMEÇAM com 🟨 ou 🟥 são cartões
        const isYellow = line.startsWith("🟨");
        const isRed = line.startsWith("🟥");
        if (!isYellow && !isRed) {
          warnings.push(`Linha ignorada em CARTÕES: "${line}"`);
          continue;
        }

        const em = KNOWN_TEAM_EMOJIS.find(e => line.includes(e));
        const side = em ? sideOfEmoji(em) : null;
        const team = side ? getThemeForSide(side).emoji : (em || "");

        let name = line.replaceAll("🟨","").replaceAll("🟥","").replaceAll("🚫","");
        for (const e of KNOWN_TEAM_EMOJIS) name = name.replaceAll(e, "");
        name = name.replace(/\s*,\s*/g, ", ").replace(/[\s,]+$/, "").trim();

        if (!name) continue; // ex.: "🟥🔵🚫" = nenhum cartão

        const out = `${team} ${name}`.trim();
        const target = isYellow ? cards.yellows : cards.reds;
        if (!target.includes(out)) target.push(out); // evita linha repetida
      }
    }

    // fallback se vazio
    if (!goals.red.length) goals.red.push("-");
    if (!goals.black.length) goals.black.push("-");
    if (!cards.yellows.length) cards.yellows.push("-");
    if (!cards.reds.length) cards.reds.push("-");

    return { goals, cards, warnings };
  }

  // Modelo de súmula com os emojis dos times atualmente selecionados
  function buildTemplate(){
    const a = getThemeForSide("red").emoji;
    const b = getThemeForSide("black").emoji;
    const d = new Date();
    const date = `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()}`;
    return [
      "Súmula Futebol - Jogo XX",
      "XXªLIGA TJFA",
      date,
      `JOGO 01: ${a}0x0${b}`,
      `${a}🏆CAMPEÃO`,
      "",
      "GOLS:",
      a,
      "⚽️Nome",
      "⚽️Nome(🅰️Assistente)",
      b,
      "⚽️Nome",
      "",
      "CARTÕES:",
      `🟨${a}Nome1, Nome2`,
      `🟨${b}Nome`,
      `🟥${a}🚫`,
      `🟥${b}🚫`,
    ].join("\n");
  }

  function renderMatch(text){
    const header = parseHeader(text);
    const parsed = parseGoalsAndCards(text);

    pvTitle.textContent = header.title || "SÚMULA";
    pvMeta.textContent = header.meta || "TJFA";

    // avisos de formato (não bloqueiam, só ajudam a achar erro de digitação)
    const warns = [...parsed.warnings];
    if (text.trim() && !header.score) warns.unshift("Placar não encontrado (esperado: JOGO 01: 🔵2x1🟡).");
    if (text.trim()) setHint(warns.length ? "⚠️ " + warns.join(" • ") : "");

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

  // ── bloco GOLS / CARTÕES: layout compartilhado entre medição (altura da imagem) e desenho ──
  const DETAIL = { inner: 36, startY: 44 + 8 + 24, labelH: 26, lineH: 28, groupGap: 8, bottomPad: 16, minH: 320 };

  // quebra o texto em linhas que caibam em maxW (por palavras; se uma palavra sozinha não cabe, quebra por caractere)
  function wrapText(ctx, text, maxW){
    const out = [];
    let cur = "";
    const pushWord = (w) => {
      const test = cur ? cur + " " + w : w;
      if (ctx.measureText(test).width <= maxW) { cur = test; return; }
      if (cur) { out.push(cur); cur = ""; }
      if (ctx.measureText(w).width <= maxW) { cur = w; return; }
      let chunk = "";
      for (const ch of Array.from(w)){
        if (ctx.measureText(chunk + ch).width > maxW && chunk) { out.push(chunk); chunk = ch; }
        else chunk += ch;
      }
      cur = chunk;
    };
    text.split(/\s+/).filter(Boolean).forEach(pushWord);
    if (cur) out.push(cur);
    return out.length ? out : [text];
  }

  // Calcula as linhas (já quebradas) de cada grupo e a altura necessária da caixa.
  function layoutDetailBox(ctx, boxW, items, isGoals){
    ctx.font = "700 22px Arial";
    const indent = isGoals ? 28 : 8 + ctx.measureText("• ").width;
    const maxW = boxW - DETAIL.inner * 2 - indent;
    let h = DETAIL.startY;
    const groups = items.map((list) => {
      const rows = list.map((s) => (s === "-" ? ["-"] : wrapText(ctx, s, maxW)));
      const lines = rows.reduce((n, r) => n + r.length, 0);
      h += DETAIL.labelH + lines * DETAIL.lineH + DETAIL.groupGap;
      return rows;
    });
    return { groups, height: h + DETAIL.bottomPad };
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
    const FOOTER_H = 52;                      // = FTR_H

    // dados do bloco GOLS / CARTÕES (vêm do preview) + altura que eles exigem
    const readList = (ul, strip) => Array.from(ul.querySelectorAll("li")).map(el => (strip ? el.textContent.replace(/^⚽️?\s*/,"") : el.textContent).trim());
    const goalsRed   = readList(lists.goalsRed, true);
    const goalsBlack = readList(lists.goalsBlack, true);
    const yellows    = readList(lists.yellows);
    const reds       = readList(lists.reds);
    const measureCtx = document.createElement("canvas").getContext("2d");
    const BOX_W = (1080 - 48 * 2) / 2;
    const goalsLayout = layoutDetailBox(measureCtx, BOX_W, [goalsRed, goalsBlack], true);
    const cardsLayout = layoutDetailBox(measureCtx, BOX_W, [yellows, reds], false);
    const DETAILS_H = Math.max(DETAIL.minH, goalsLayout.height, cardsLayout.height);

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
    const metaSize = fitText(ctx, metaRaw, maxTitleW, 26, "700");
    ctx.font = `700 ${metaSize}px Arial`;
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
    const BTM_H   = DETAILS_H; // altura da seção de detalhes (dinâmica, calculada no topo)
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

    function drawDetailBox(x, boxTitle, layout, labelA, dotColorA, labelB, dotColorB){
      const inner = DETAIL.inner;
      let cy = BTM_Y + 44;

      // título da caixa
      ctx.fillStyle = INK;
      ctx.font = "900 36px Arial";
      ctx.fillText(boxTitle, x + inner, cy);
      cy += 8;

      // underline título
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.fillRect(x + inner, cy, CW / 2 - inner * 2, 2);
      cy += 24;

      function drawGroup(label, rows, dotColor){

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
        for (const lines of rows){
          const s = lines[0];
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
            for (let i = 1; i < lines.length; i++){
              cy += DETAIL.lineH;
              ctx.fillText(lines[i], x + inner + 28, cy);
            }
          } else {
            const bullet = ctx.measureText("• ").width;
            ctx.fillText("• " + s, x + inner + 8, cy);
            for (let i = 1; i < lines.length; i++){
              cy += DETAIL.lineH;
              ctx.fillText(lines[i], x + inner + 8 + bullet, cy);
            }
          }
          cy += DETAIL.lineH;
        }
        cy += DETAIL.groupGap;
      }

      drawGroup(labelA, layout.groups[0], dotColorA);
      drawGroup(labelB, layout.groups[1], dotColorB);
    }

    ctx.save();
    rr(CX, CY, CW, CH, CR);
    ctx.clip();
    drawDetailBox(CX,     "GOLS",    goalsLayout, leftTheme.label, leftTheme.primary, rightTheme.label, rightTheme.primary);
    drawDetailBox(MID_X,  "CARTOES", cardsLayout, "Amarelos", GOLD_DARK, "Vermelhos", RED);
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

  if (btnTemplate) {
    btnTemplate.addEventListener("click", () => {
      if (sumulaText.value.trim() && !confirm("Substituir o texto atual pelo modelo de súmula?")) return;
      sumulaText.value = buildTemplate();
      renderMatch(sumulaText.value);
      sumulaText.focus();
    });
  }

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
