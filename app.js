(() => {
  const { STORAGE_KEY, POSTER_BG, DEFAULT_TEAM_COLORS, TEAM_THEMES, themeCss, drawThemeBlock, fitText, roundRect, downloadCanvasPNG } = window.TJFA;

  // ---------- DOM ----------
  const elRaw = document.getElementById("rawList");

  const elPos = {
    GK: document.getElementById("posGK"),
    DEF: document.getElementById("posDEF"),
    MID: document.getElementById("posMID"),
    ATT: document.getElementById("posATT"),
  };
  const elCount = {
    GK: document.getElementById("countGK"),
    DEF: document.getElementById("countDEF"),
    MID: document.getElementById("countMID"),
    ATT: document.getElementById("countATT"),
  };

  const elRedList = document.getElementById("redList");
  const elBlackList = document.getElementById("blackList");
  const elRedCount = document.getElementById("redCount");
  const elBlackCount = document.getElementById("blackCount");
  const elHint = document.getElementById("hintArea");

  const btnSortTop = document.getElementById("btnSortTop");
  const btnSortBottom = document.getElementById("btnSortBottom");
  const btnClearTop = document.getElementById("btnClearTop");
  const btnClearBottom = document.getElementById("btnClearBottom");
  const btnSwap = document.getElementById("btnSwap");
  const btnUncheck = document.getElementById("btnUncheck");
  const btnImage = document.getElementById("btnImage");
  const btnShare = document.getElementById("btnShare");
  const btnCopyLink = document.getElementById("btnCopyLink");
  const shareCanvas = document.getElementById("shareCanvas");

  const btnRules = document.getElementById("btnRules");
  const btnCloseRules = document.getElementById("btnCloseRules");
  const rulesModal = document.getElementById("rulesModal");

  const historyList = document.getElementById("historyList");

  const redThemeButton = document.getElementById("redThemeButton");
  const blackThemeButton = document.getElementById("blackThemeButton");
  const redThemeButtonLabel = document.getElementById("redThemeButtonLabel");
  const blackThemeButtonLabel = document.getElementById("blackThemeButtonLabel");
  const redThemeSwatch = document.getElementById("redThemeSwatch");
  const blackThemeSwatch = document.getElementById("blackThemeSwatch");
  const redThemeMenu = document.getElementById("redThemeMenu");
  const blackThemeMenu = document.getElementById("blackThemeMenu");
  const redTeamLabel = document.getElementById("redTeamLabel");
  const blackTeamLabel = document.getElementById("blackTeamLabel");
  const redDot = document.getElementById("redDot");
  const blackDot = document.getElementById("blackDot");
  const lockLegendPill = document.getElementById("lockLegendPill");
  const lockRuleText = document.getElementById("lockRuleText");

  // ---------- STATE ----------
  let state = {
    rawText: "",
    players: [],
    selectedIds: new Set(),
    teamColors: { ...DEFAULT_TEAM_COLORS },
  };

  // ---------- UTIL ----------
  const uid = () => `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function setHint(text, isError) {
    if (!elHint) return;
    elHint.textContent = text || "";
    elHint.classList.toggle("hint--error", !!isError);
  }

  // ---------- FEATURE FLAGS ----------
  // Liga/desliga só a geração e leitura do link compartilhável (URL) — nunca
  // encosta na lógica do sorteio em si (parseRawText/assignTeams continuam
  // rodando do mesmo jeito independente destas flags).
  const FEATURES = {
    shareLink: true, // exibe o botão "Copiar link do sorteio" e permite gerar o link
    useRosterIds: true, // ao gerar o link, troca nome por ID do dicionário (players.js) quando encontrado
  };

  // ---------- LINK COMPARTILHÁVEL ----------
  // Formato do parâmetro "?s=": "<flag>.<base64url>"
  // flag "1" = corpo comprimido com gzip (CompressionStream); "0" = sem compressão.
  // Links antigos (sem o ".") continuam sendo lidos pelo caminho legado abaixo.
  function bytesToBase64Url(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToBytes(str) {
    let s = str.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const binary = atob(s);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function legacyDecodeToJson(param) {
    const utf8 = String.fromCharCode(...base64UrlToBytes(param));
    return decodeURIComponent(escape(utf8));
  }

  async function gzipCompress(str) {
    if (typeof CompressionStream === "undefined") return null;
    const stream = new Blob([str]).stream().pipeThrough(new CompressionStream("gzip"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function gzipDecompress(bytes) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error("unsupported-compression");
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const buf = await new Response(stream).arrayBuffer();
    return new TextDecoder().decode(buf);
  }

  function findRosterId(name, pos) {
    if (!FEATURES.useRosterIds) return null;
    return window.TJFA_ROSTER ? window.TJFA_ROSTER.findPlayerId(name, pos) : null;
  }

  function rosterNameById(id) {
    const entry = window.TJFA_ROSTER ? window.TJFA_ROSTER.getPlayerById(id) : null;
    return entry ? entry.name : null;
  }

  async function encodeStateToParam(players, teamColors) {
    const payload = {
      p: players.map((p) => {
        const id = findRosterId(p.name, p.pos);
        return [id !== null && id !== undefined ? id : p.name, p.pos, p.team, p.lockedTeam || null];
      }),
      c: teamColors,
    };
    const json = JSON.stringify(payload);
    const compressed = await gzipCompress(json);
    if (compressed) return "1." + bytesToBase64Url(compressed);
    return "0." + bytesToBase64Url(new TextEncoder().encode(json));
  }

  async function decodeParamToState(param) {
    const dot = param.indexOf(".");
    let json;
    if (dot === 1 && (param[0] === "0" || param[0] === "1")) {
      const bytes = base64UrlToBytes(param.slice(dot + 1));
      json = param[0] === "1" ? await gzipDecompress(bytes) : new TextDecoder().decode(bytes);
    } else {
      json = legacyDecodeToJson(param);
    }
    const payload = JSON.parse(json);
    const players = (payload.p || []).map((arr) => {
      const raw = arr[0];
      const name = typeof raw === "number" ? rosterNameById(raw) || `Jogador #${raw}` : raw;
      return {
        id: uid(),
        name,
        pos: arr[1],
        team: arr[2],
        lockedTeam: arr[3] || null,
        locked: !!arr[3],
      };
    });
    const teamColors = { ...DEFAULT_TEAM_COLORS, ...(payload.c || {}) };
    return { players, teamColors };
  }

  async function copyShareLink() {
    if (!FEATURES.shareLink) return;
    if (!state.players.length) {
      setHint("Faça o sorteio antes de copiar o link.", true);
      return;
    }
    const param = await encodeStateToParam(state.players, state.teamColors);
    const url = `${location.origin}${location.pathname}?s=${param}`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(url)
        .then(() => setHint("Link do sorteio copiado! Cole no WhatsApp e envie."))
        .catch(() => window.prompt("Copie o link do sorteio:", url));
    } else {
      window.prompt("Copie o link do sorteio:", url);
    }
  }

  function saveState() {
    const toSave = {
      rawText: state.rawText,
      players: state.players,
      teamColors: state.teamColors || { ...DEFAULT_TEAM_COLORS },
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      // Safari/iOS pode bloquear localStorage (modo privado, "Bloquear Todos os Cookies").
      // Segue sem persistir para não travar o resto da UI (tema, sorteio, etc).
    }
  }

  function loadState() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.players)) return false;
      state.rawText = parsed.rawText || "";
      state.players = parsed.players || [];
      state.selectedIds = new Set();
      state.teamColors = { ...DEFAULT_TEAM_COLORS, ...(parsed.teamColors || {}) };
      return true;
    } catch {
      return false;
    }
  }

  function clearAll() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignora falha de armazenamento (ex.: modo privado no Safari/iOS)
    }
    state = { rawText: "", players: [], selectedIds: new Set(), teamColors: { ...(state.teamColors || DEFAULT_TEAM_COLORS) } };
    if (elRaw) elRaw.value = "";
    renderAll();
    setHint("Dados limpos (localStorage apagado).");
  }



  function getThemeForSide(side) {
    return window.TJFA.getThemeForSide(state.teamColors, side);
  }

  function updateThemePicker(side, theme) {
    const label = side === "red" ? redThemeButtonLabel : blackThemeButtonLabel;
    const swatch = side === "red" ? redThemeSwatch : blackThemeSwatch;
    if (label) label.textContent = theme.label;
    if (swatch) swatch.style.setProperty("--swatch-bg", themeCss(theme));
  }

  function buildThemeMenu(side) {
    const menu = side === "red" ? redThemeMenu : blackThemeMenu;
    if (!menu) return;
    menu.innerHTML = Object.values(TEAM_THEMES).map(theme => `
      <button class="theme-option" type="button" data-theme="${theme.key}" aria-selected="false">
        <span class="theme-option__swatch" style="--swatch-bg:${themeCss(theme)}"></span>
        <span class="theme-option__text">${theme.label}</span>
      </button>`).join("");
    menu.querySelectorAll(".theme-option").forEach(option => {
      option.addEventListener("click", () => {
        changeTheme(side, option.dataset.theme);
        closeThemeMenus();
      });
    });
  }

  function closeThemeMenus() {
    document.querySelectorAll(".theme-picker").forEach(p => p.classList.remove("is-open"));
    [redThemeMenu, blackThemeMenu].forEach(menu => { if (menu) menu.hidden = true; });
    [redThemeButton, blackThemeButton].forEach(btn => { if (btn) btn.setAttribute("aria-expanded", "false"); });
  }

  function toggleThemeMenu(side) {
    const button = side === "red" ? redThemeButton : blackThemeButton;
    const menu = side === "red" ? redThemeMenu : blackThemeMenu;
    if (!button || !menu) return;
    const picker = button.closest(".theme-picker");
    const shouldOpen = menu.hidden;
    closeThemeMenus();
    if (shouldOpen) {
      menu.hidden = false;
      picker?.classList.add("is-open");
      button.setAttribute("aria-expanded", "true");
      const current = state.teamColors?.[side];
      menu.querySelectorAll(".theme-option").forEach(opt => opt.setAttribute("aria-selected", String(opt.dataset.theme === current)));
    }
  }

  function applyThemeToPanel(side, panelId, labelEl, dotEl) {
    const theme = getThemeForSide(side);
    const panel = document.getElementById(panelId);
    if (!panel) return;
    panel.style.setProperty("--team-primary", theme.primary);
    panel.style.setProperty("--team-secondary", theme.secondary || theme.primary);
    panel.style.setProperty("--team-text", theme.text);
    panel.style.setProperty("--team-accent", theme.accent);
    panel.style.setProperty("--team-pattern", themeCss(theme));
    if (labelEl) labelEl.textContent = theme.label;
    if (dotEl) {
      dotEl.style.background = theme.dot;
      dotEl.style.boxShadow = theme.text === "#111111" ? "0 0 0 4px rgba(0,0,0,.12)" : "0 0 0 4px rgba(255,255,255,.12)";
    }
  }

  function applyTeamThemes() {
    const left = getThemeForSide("red");
    const right = getThemeForSide("black");
    updateThemePicker("red", left);
    updateThemePicker("black", right);
    applyThemeToPanel("red", "redTeamPanel", redTeamLabel, redDot);
    applyThemeToPanel("black", "blackTeamPanel", blackTeamLabel, blackDot);

    if (lockLegendPill) lockLegendPill.textContent = `${left.emoji}/${right.emoji} travado`;
    if (lockRuleText) {
      lockRuleText.innerHTML = `<b>${left.emoji}</b> trava no time ${left.label}, <b>${right.emoji}</b> trava no time ${right.label}.`;
    }
  }

  function changeTheme(side, value) {
    state.teamColors = { ...DEFAULT_TEAM_COLORS, ...(state.teamColors || {}) };
    const other = side === "red" ? "black" : "red";
    state.teamColors[side] = value;
    if (state.teamColors[other] === value) {
      state.teamColors[other] = Object.keys(TEAM_THEMES).find(k => k !== value) || DEFAULT_TEAM_COLORS[other];
    }
    saveState();
    applyTeamThemes();
  }

  // ---------- PARSER ----------
  function detectSection(line) {
    const t = line.toUpperCase();
    if (t.includes("GOLEIRO")) return "GK";
    if (t.includes("DEFENSOR")) return "DEF";
    if (t.includes("MEIO")) return "MID";
    if (t.includes("ATAC")) return "ATT";
    return null;
  }

  function isLegendLine(line) {
    const s = line.trim();
    if (!s.startsWith("(")) return false;
    const idx = s.indexOf(")");
    if (idx < 2 || idx > 10) return false;

    const tail = s.slice(idx + 1).toUpperCase();
    if (tail.includes("PRESENTE")) return true;
    if (tail.includes("AUSENTE")) return true;
    if (tail.includes("MACHUC")) return true;
    if (tail.includes("PENDUR")) return true;
    if (tail.includes("SUSPENS")) return true;

    if (tail.trim().length <= 20) return true;
    return false;
  }

  function isProbablyPlayerLine(line) {
    const s = line.trim();
    if (!s) return false;
    if (s.endsWith(":")) return false;
    if (isLegendLine(s)) return false;
    return /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(s);
  }

  function hasAny(s, arr) {
    return arr.some((x) => s.includes(x));
  }

  function parsePlayerLine(line, pos) {
    // Fora: ❌, 🚑, ⁉️, 🟥
    // Obs: 🟨🟨 NÃO exclui (se tiver ✅ ou 1/2, entra)
    const ICON_OUT = ["❌", "🚑", "⁉️", "🟥"];
    const confirmed = line.includes("✅") || line.includes("1/2");
    const isOut = hasAny(line, ICON_OUT);

    if (!confirmed) return null;
    if (isOut) return null;

    // Emoji de trava segue a cor escolhida pra cada lado (🔴/⚫/⚪/🟡/🔵), não fixo em vermelho/preto.
    const redEmoji = getThemeForSide("red").emoji || "🔴";
    const blackEmoji = getThemeForSide("black").emoji || "⚫";
    const hasRed = line.includes(redEmoji);
    const hasBlack = line.includes(blackEmoji);

    let lockedTeam = null;
    if (hasRed && !hasBlack) lockedTeam = "red";
    if (hasBlack && !hasRed) lockedTeam = "black";
    const locked = lockedTeam !== null;

    // -------- clean name (ROBUSTO WhatsApp) --------
    let name = line;

    // 1) Normaliza agressivo (decompõe)
    try {
      name = name.normalize("NFD");
    } catch {
      // ignore
    }

    // 2) Remove invisíveis comuns
    name = name.replace(/[\uFE0F\u200D\u200B\u200C\u200E\u200F]/g, "");

    // 3) Corrige "c" + combinantes (cedilha etc) + vogal => "ç" + vogal
    // cobre: Beiço, Gaúcho (não afeta), etc.
    name = name.replace(/([cC])[\u0300-\u036F]+([aeiouAEIOU])/g, (_, c, v) => {
      return (c === "C" ? "Ç" : "ç") + v;
    });

    // 4) Se algum caminho virou "c o" (espaço no meio), corrige também
    name = name.replace(/([cC])\s+([aeiouAEIOU])/g, (_, c, v) => {
      return (c === "C" ? "Ç" : "ç") + v;
    });

    // 5) Recompõe
    try {
      name = name.normalize("NFC");
    } catch {
      // ignore
    }

    // Remove bullets
    name = name.replace(/^[•\-\u2022]+\s*/g, "");

    // Remove status/icons (mantém só nome)
    name = name
      .replaceAll("✅", "")
      .replaceAll("❌", "")
      .replaceAll("🚑", "")
      .replaceAll("⁉️", "")
      .replaceAll("🟨", "")
      .replaceAll("🟥", "")
      .replaceAll("🔴", "")
      .replaceAll("⚫️", "")
      .replaceAll("⚫", "")
      .replaceAll("🧤", "")
      .replaceAll("(G)", "")
      .replaceAll("1/2", "");

    name = name.trim();

    // mantém letras + marcas combinantes + números + espaços e poucos símbolos
    // ($ fica preservado pra manter tags como "(A)" avulso e "($)" aluguel legíveis no nome)
    name = name.replace(/[^\p{L}\p{M}\p{N}\s\(\)'\-._$]/gu, " ");

// ✅ agora SIM: se o sanitize criou "c o", corrige pra "ço"
    name = name.replace(/([cC])\s+([aeiouAEIOU])/g, (_, c, v) => {
     return (c === "C" ? "Ç" : "ç") + v;
});

    // Remove parênteses que ficaram vazios (ex.: "($)" de goleiro alugado vira "( )" depois do sanitize acima)
    name = name.replace(/\(\s*\)/g, "");

    name = name.replace(/\s+/g, " ").trim();

    if (!name) return null;

    const upper = name.toUpperCase();
    if (
      upper === "PRESENTE" ||
      upper === "AUSENTE" ||
      upper.includes("MACHUC") ||
      upper.includes("PENDUR") ||
      upper.includes("SUSPENS")
    ) {
      return null;
    }

    return {
      id: uid(),
      name,
      pos,
      lockedTeam,
      locked,
      team: lockedTeam || "red",
    };
  }

  function parseRawText(rawText) {
    const lines = (rawText || "").split(/\r?\n/);
    let currentPos = null;
    const players = [];

    for (const line0 of lines) {
      const line = (line0 || "").trim();
      if (!line) continue;

      const sec = detectSection(line);
      if (sec) {
        currentPos = sec;
        continue;
      }
      if (!currentPos) continue;
      if (!isProbablyPlayerLine(line)) continue;

      const p = parsePlayerLine(line, currentPos);
      if (p) players.push(p);
    }

    const seen = new Set();
    const dedup = [];
    for (const p of players) {
      const key = `${p.pos}::${p.name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      dedup.push(p);
    }
    return dedup;
  }

  // ---------- ASSIGNMENT (SORT) ----------
  function countPosTeam(players, pos, team) {
    return players.filter((p) => p.pos === pos && p.team === team).length;
  }

  function decideExtraSide(totalCounts, lockedCounts) {
    if (lockedCounts.red > lockedCounts.black) return "black";
    if (lockedCounts.black > lockedCounts.red) return "red";
    if (totalCounts.red > totalCounts.black) return "black";
    if (totalCounts.black > totalCounts.red) return "red";
    return Math.random() < 0.5 ? "red" : "black";
  }

  function assignTeams(players) {
    for (const p of players) p.team = p.lockedTeam ? p.lockedTeam : null;

    const positions = ["GK", "DEF", "MID", "ATT"];

    let totals = {
      red: players.filter((p) => p.team === "red").length,
      black: players.filter((p) => p.team === "black").length,
    };

    for (const pos of positions) {
      const posPlayers = players.filter((p) => p.pos === pos);
      const totalPos = posPlayers.length;

      const lockedPos = posPlayers.filter((p) => p.locked);
      const lockedCounts = {
        red: lockedPos.filter((p) => p.team === "red").length,
        black: lockedPos.filter((p) => p.team === "black").length,
      };

      const base = Math.floor(totalPos / 2);
      const remainder = totalPos % 2;
      const extraSide = remainder === 1 ? decideExtraSide(totals, lockedCounts) : null;

      const target = {
        red: base + (remainder === 1 && extraSide === "red" ? 1 : 0),
        black: base + (remainder === 1 && extraSide === "black" ? 1 : 0),
      };

      if (pos === "GK" && totalPos >= 2) {
        if (target.red === 0) target.red = 1;
        if (target.black === 0) target.black = 1;
      }

      let free = shuffle(posPlayers.filter((p) => !p.locked));

      const need = {
        red: Math.max(0, target.red - lockedCounts.red),
        black: Math.max(0, target.black - lockedCounts.black),
      };

      for (const team of ["red", "black"]) {
        for (let i = 0; i < need[team]; i++) {
          const p = free.shift();
          if (!p) break;
          p.team = team;
          totals[team] += 1;
        }
      }

      while (free.length) {
        const p = free.shift();
        const redPosNow = countPosTeam(players, pos, "red");
        const blackPosNow = countPosTeam(players, pos, "black");

        let team = null;
        if (redPosNow < blackPosNow) team = "red";
        else if (blackPosNow < redPosNow) team = "black";
        else team = totals.red <= totals.black ? "red" : "black";

        p.team = team;
        totals[team] += 1;
      }
    }

    for (const p of players) {
      if (!p.team) {
        p.team = totals.red <= totals.black ? "red" : "black";
        totals[p.team] += 1;
      }
    }

    const gks = players.filter((p) => p.pos === "GK");
    if (gks.length >= 2) {
      const redGK = gks.filter((p) => p.team === "red").length;
      const blackGK = gks.filter((p) => p.team === "black").length;

      if (redGK === 0 || blackGK === 0) {
        const missing = redGK === 0 ? "red" : "black";
        const donor = missing === "red" ? "black" : "red";
        const movable = gks.find((p) => !p.locked && p.team === donor);
        if (movable) movable.team = missing;
      }
    }
  }

  // ---------- RENDER ----------
  function posLabel(pos) {
    if (pos === "GK") return "GOL";
    if (pos === "DEF") return "DEF";
    if (pos === "MID") return "MEI";
    return "ATA";
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function playerRowHTML(p) {
    const teamClass = p.team === "red" ? "team--red" : "team--black";
    const badgeClass =
      p.pos === "GK" ? "badge--gk" : p.pos === "DEF" ? "badge--def" : p.pos === "MID" ? "badge--mid" : "badge--att";

    const lockedBadge = p.locked ? `<span class="badge badge--lock">LOCK</span>` : "";
    const lockedSub = p.locked ? `Travado (${getThemeForSide(p.lockedTeam).emoji})` : "Livre (pode trocar)";
    const disabled = p.locked ? "disabled" : "";

    return `
      <label class="player ${teamClass} ${p.locked ? "is-locked" : ""}">
        <input type="checkbox" data-id="${p.id}" ${disabled} />
        <div class="player__main">
          <div class="player__title">
            ${escapeHtml(p.name)}
            <span class="badge ${badgeClass}">${posLabel(p.pos)}</span>
            ${lockedBadge}
          </div>
          <div class="player__sub">${lockedSub}</div>
        </div>
      </label>
    `;
  }

  function posItemHTML(p) {
    const tags = [];
    if (p.lockedTeam === "red") tags.push(`<span class="pill pill--red">${getThemeForSide("red").emoji}</span>`);
    if (p.lockedTeam === "black") tags.push(`<span class="pill pill--black">${getThemeForSide("black").emoji}</span>`);

    return `
      <div class="pos-item ${p.locked ? "is-locked" : ""}">
        <div class="pos-item__name">${escapeHtml(p.name)}</div>
        <div class="pos-item__tags">${tags.join("")}</div>
      </div>
    `;
  }

  function renderPositions(players) {
    const byPos = { GK: [], DEF: [], MID: [], ATT: [] };
    for (const p of players) byPos[p.pos].push(p);

    for (const k of ["GK", "DEF", "MID", "ATT"]) {
      if (elCount[k]) elCount[k].textContent = String(byPos[k].length);
      if (elPos[k]) elPos[k].innerHTML = byPos[k].map(posItemHTML).join("");
    }
  }

  function bindCheckboxes() {
    state.selectedIds = new Set();

    document.querySelectorAll('input[type="checkbox"][data-id]').forEach((cb) => {
      cb.addEventListener("change", () => {
        const id = cb.getAttribute("data-id");
        if (!id) return;

        if (cb.checked) state.selectedIds.add(id);
        else state.selectedIds.delete(id);

        updateSwapButtonState();
      });
    });
  }

  function updateSwapButtonState() {
    if (!btnSwap) return;
    const n = state.selectedIds.size;
    const ok = n === 1 || n === 2;
    btnSwap.disabled = !ok;
    btnSwap.classList.toggle("btn--disabled", !ok);
    btnSwap.classList.toggle("btn--primary", ok);
  }

  function renderTeams(players) {
    const red = players.filter((p) => p.team === "red");
    const black = players.filter((p) => p.team === "black");

    if (elRedCount) elRedCount.textContent = String(red.length);
    if (elBlackCount) elBlackCount.textContent = String(black.length);

    if (elRedList) elRedList.innerHTML = red.map(playerRowHTML).join("");
    if (elBlackList) elBlackList.innerHTML = black.map(playerRowHTML).join("");

    bindCheckboxes();
    updateSwapButtonState();
    applyTeamThemes();
  }

  function renderAll() {
    renderPositions(state.players);
    renderTeams(state.players);

    if (!state.players.length) {
      setHint("Cole a lista e clique em Sortear.");
      return;
    }

    const totals = {
      red: state.players.filter((p) => p.team === "red").length,
      black: state.players.filter((p) => p.team === "black").length,
    };
    const gk = {
      red: state.players.filter((p) => p.team === "red" && p.pos === "GK").length,
      black: state.players.filter((p) => p.team === "black" && p.pos === "GK").length,
    };

    setHint(
      `Elegíveis: ${state.players.length}\nTimes: ${getThemeForSide("red").emoji} ${totals.red} x ${totals.black} ${getThemeForSide("black").emoji}\nGoleiros: ${getThemeForSide("red").emoji} ${gk.red} x ${gk.black} ${getThemeForSide("black").emoji}`
    );
  }

  // ---------- ACTIONS ----------
  function uncheckAll() {
    document.querySelectorAll('input[type="checkbox"][data-id]').forEach((cb) => (cb.checked = false));
    state.selectedIds.clear();
    updateSwapButtonState();
  }

  function doToggleTeams() {
    const ids = Array.from(state.selectedIds);
    if (!(ids.length === 1 || ids.length === 2)) {
      setHint("Selecione 1 ou 2 jogadores livres para trocar de time.", true);
      return;
    }

    const setIds = new Set(ids);
    for (const p of state.players) {
      if (p.locked) continue;
      if (!setIds.has(p.id)) continue;
      p.team = p.team === "red" ? "black" : "red";
    }

    uncheckAll();
    saveState();
    renderAll();
  }

  function doSort() {
    const rawText = elRaw ? elRaw.value || "" : "";
    state.rawText = rawText;

    const players = parseRawText(rawText);
    if (!players.length) {
      state.players = [];
      saveState();
      renderAll();
      setHint("Não encontrei jogadores elegíveis. Verifique ✅ (ou 1/2) e as seções por posição.", true);
      return;
    }

    assignTeams(players);
    state.players = players;

    uncheckAll();
    saveState();
    saveToHistory();
    renderAll();
    renderHistory();
    if (btnShare) btnShare.style.display = "none";
  }

  // ---------- HISTÓRICO ----------
  const HISTORY_KEY = "tjfa.sortedor.history.v1";
  const HISTORY_MAX = 5;

  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function saveToHistory() {
    const history = loadHistory();
    history.unshift({
      players: state.players,
      teamColors: state.teamColors,
      savedAt: new Date().toISOString(),
    });
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, HISTORY_MAX)));
    } catch {
      // ignora falha de armazenamento (ex.: modo privado no Safari/iOS)
    }
  }

  function formatHistoryDate(iso) {
    try {
      return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    } catch {
      return iso;
    }
  }

  function renderHistory() {
    if (!historyList) return;
    const history = loadHistory();
    if (!history.length) {
      historyList.innerHTML = `<div class="historyEmpty">Nenhum sorteio anterior salvo ainda.</div>`;
      return;
    }
    historyList.innerHTML = history
      .map((entry, i) => {
        const total = (entry.players || []).length;
        const red = (entry.players || []).filter((p) => p.team === "red").length;
        const black = (entry.players || []).filter((p) => p.team === "black").length;
        const redEmoji = window.TJFA.getThemeForSide(entry.teamColors, "red").emoji;
        const blackEmoji = window.TJFA.getThemeForSide(entry.teamColors, "black").emoji;
        return `
          <div class="historyItem">
            <div class="historyItem__info">
              <b>${formatHistoryDate(entry.savedAt)}</b>
              ${total} jogadores • ${redEmoji} ${red} x ${black} ${blackEmoji}
            </div>
            <button type="button" data-restore="${i}">Restaurar</button>
          </div>
        `;
      })
      .join("");

    historyList.querySelectorAll("button[data-restore]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-restore"));
        restoreFromHistory(idx);
      });
    });
  }

  function restoreFromHistory(idx) {
    const history = loadHistory();
    const entry = history[idx];
    if (!entry) return;
    state.players = entry.players || [];
    state.teamColors = { ...DEFAULT_TEAM_COLORS, ...(entry.teamColors || {}) };
    state.rawText = elRaw ? elRaw.value : state.rawText;
    uncheckAll();
    saveState();
    renderAll();
    applyTeamThemes();
    setHint(`Sorteio de ${formatHistoryDate(entry.savedAt)} restaurado.`);
  }

  // ---------- IMAGE (WhatsApp) ----------
  function groupTeam(players, team) {
    const order = ["GK", "DEF", "MID", "ATT"];
    const labels = { GK: "GOLEIRO", DEF: "DEFENSORES", MID: "MEIO-CAMPISTAS", ATT: "ATACANTES" };
    const map = { GK: [], DEF: [], MID: [], ATT: [] };
    players.filter((p) => p.team === team).forEach((p) => map[p.pos].push(p.name));
    return order.map((pos) => ({ pos, title: labels[pos], names: map[pos] }));
  }

  function generateTeamsImage() {
    if (!state.players || state.players.length === 0) {
      setHint("Faça o sorteio antes de gerar a imagem.");
      return;
    }
    if (!shareCanvas) {
      setHint("Canvas não encontrado.");
      return;
    }

    // ── dimensões ──────────────────────────────────────────
    const W = 1080;
    const H = 1350;
    shareCanvas.width  = W;
    shareCanvas.height = H;
    const ctx = shareCanvas.getContext("2d");

    // ── paleta ─────────────────────────────────────────────
    const GOLD      = "#f5c518";
    const leftTheme = getThemeForSide("red");
    const rightTheme = getThemeForSide("black");
    const INK       = "#111111";
    const INK_MUTED = "rgba(0,0,0,0.50)";
    const RED       = "#9b1818";
    const BLACK_T   = "#111111";
    const WHITE     = "#ffffff";

    // ── card ───────────────────────────────────────────────
    const CP = 48;
    const CR = 26;
    const CX = CP, CY = CP;
    const CW = W - CP * 2;
    const CH = H - CP * 2;

    // fundo amarelo
    ctx.fillStyle = POSTER_BG;
    ctx.fillRect(0, 0, W, H);

    // card branco translúcido
    roundRect(ctx, CX, CY, CW, CH, CR);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fill();

    // borda do card
    roundRect(ctx, CX, CY, CW, CH, CR);
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // faixa preta no topo
    ctx.save();
    roundRect(ctx, CX, CY, CW, CH, CR);
    ctx.clip();
    ctx.fillStyle = INK;
    ctx.fillRect(CX, CY, CW, 4);
    ctx.restore();

    // ── header ─────────────────────────────────────────────
    const HDR_H = 170;
    const HDR_Y = CY + 4;

    ctx.save();
    roundRect(ctx, CX, CY, CW, CH, CR);
    ctx.clip();
    ctx.fillStyle = "rgba(0,0,0,0.06)";
    ctx.fillRect(CX, HDR_Y, CW, HDR_H);
    ctx.restore();

    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.fillRect(CX, HDR_Y + HDR_H, CW, 1);

    // título
    const titleX    = CX + 52;
    const maxTitleW = CW - 260;
    const titleSize = fitText(ctx, "TIMES CONFIRMADOS", maxTitleW, 68, "900");
    ctx.fillStyle = INK;
    ctx.font = `900 ${titleSize}px Arial`;
    ctx.fillText("TIMES CONFIRMADOS", titleX, HDR_Y + 82);

    // subtítulo
    ctx.fillStyle = INK_MUTED;
    ctx.font = "700 28px Arial";
    ctx.fillText(`${state.players.length} confirmados  •  Sorteio realizado`, titleX, HDR_Y + 130);

    // ── times (diagonal) ───────────────────────────────────
    const TEAMS_Y = HDR_Y + HDR_H + 1;
    const FTR_H   = 56;
    const TEAMS_H = CH - (HDR_Y - CY) - HDR_H - 1 - FTR_H;
    const TEAMS_B = TEAMS_Y + TEAMS_H;
    const MID_X   = CX + CW / 2;
    ctx.save();
    roundRect(ctx, CX, CY, CW, CH, CR);
    ctx.clip();

    // altura do cabeçalho (nome do time) sem listras — listras ficam só atrás da lista de jogadores
    const TEAM_HEADER_H = 96;

    // time vermelho — metade esquerda
    drawThemeBlock(ctx, CX, TEAMS_Y, CW / 2, TEAMS_H, leftTheme, TEAM_HEADER_H);

    // time da direita
    drawThemeBlock(ctx, MID_X, TEAMS_Y, CW / 2, TEAMS_H, rightTheme, TEAM_HEADER_H);

    // linha divisória
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(MID_X - 1, TEAMS_Y, 2, TEAMS_H);

    ctx.restore();

    // ── texto dos times ────────────────────────────────────
    const IN    = 44;
    const halfW = CW / 2 - IN;

    function drawTeamText(team, x) {
      let cy = TEAMS_Y + 62;

      const theme = team === "red" ? leftTheme : rightTheme;
      ctx.fillStyle = theme.striped ? theme.accent : theme.text;
      ctx.font = "900 40px Arial";
      ctx.fillText(theme.label.toUpperCase(), x, cy);
      cy += 10;

      ctx.fillStyle = theme.text === "#111111" ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.18)";
      ctx.fillRect(x, cy, halfW, 2);
      cy += 24;

      const startY = cy;
      const maxY = TEAMS_B - 30;
      const sections = groupTeam(state.players, team).filter((s) => s.names.length);
      const totalPlayers = sections.reduce((n, s) => n + s.names.length, 0);

      // fonte/linha encolhem automaticamente se a lista não couber no espaço disponível
      const BASE = { labelSize: 22, labelAdv: 30, nameSize: 26, lineH: 32, gap: 6 };
      const required = sections.length * (BASE.labelAdv + BASE.gap) + totalPlayers * BASE.lineH;
      const available = maxY - startY;
      const scale = Math.max(0.62, Math.min(1, available / Math.max(required, 1)));
      const labelSize = Math.round(BASE.labelSize * scale);
      const labelAdv = Math.round(BASE.labelAdv * scale);
      const nameSize = Math.round(BASE.nameSize * scale);
      const lineH = Math.round(BASE.lineH * scale);
      const gap = Math.round(BASE.gap * scale);

      let drawn = 0;
      let truncated = false;

      outer:
      for (const sec of sections) {
        if (cy > maxY) { truncated = true; break; }

        // label posição
        ctx.fillStyle = theme.accent;
        ctx.font = `900 ${labelSize}px Arial`;
        ctx.fillText(sec.title, x, cy);
        cy += labelAdv;

        // jogadores
        ctx.fillStyle = theme.text;
        ctx.font = `900 ${nameSize}px Arial`;
        for (const name of sec.names) {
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
        ctx.font = "700 20px Arial";
        ctx.fillText(`+ ${remaining} jogador${remaining === 1 ? "" : "es"}`, x, Math.min(cy, maxY + 20));
      }
    }

    ctx.save();
    roundRect(ctx, CX, CY, CW, CH, CR);
    ctx.clip();
    drawTeamText("red",   CX + IN);
    drawTeamText("black", MID_X + IN);
    ctx.restore();

    // ── rodapé ─────────────────────────────────────────────
    ctx.save();
    roundRect(ctx, CX, CY, CW, CH, CR);
    ctx.clip();
    ctx.fillStyle = "rgba(0,0,0,0.05)";
    ctx.fillRect(CX, TEAMS_B, CW, FTR_H);
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.fillRect(CX, TEAMS_B, CW, 1);
    ctx.fillStyle = INK_MUTED;
    ctx.font = "700 22px Arial";
    ctx.textAlign = "center";
    ctx.fillText("TJFA  •  TamoJunto Futebol & Amizade", CX + CW / 2, TEAMS_B + 36);
    ctx.textAlign = "left";
    ctx.restore();

    // ── logo ───────────────────────────────────────────────
    function drawMain() {
      downloadCanvasPNG(shareCanvas, "times-tjfa.png");
      if (btnShare && navigator.share) btnShare.style.display = "";
    }

    const logoImg = new Image();
    logoImg.onload = () => {
      const maxSize = 150;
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
      drawMain();
    };
    logoImg.onerror = () => drawMain();
    logoImg.src = "./logo.png";
  }

  function shareTeamsImage() {
    if (!shareCanvas || !navigator.share) return;
    shareCanvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], "times-tjfa.png", { type: "image/png" });
      if (navigator.canShare && !navigator.canShare({ files: [file] })) {
        setHint("Compartilhamento de imagem não suportado neste navegador.", true);
        return;
      }
      try {
        await navigator.share({ files: [file], title: "Times TJFA", text: "Confira os times sorteados!" });
      } catch {
        // usuário cancelou o share ou falhou silenciosamente
      }
    }, "image/png");
  }

  // ---------- INIT ----------
  function wireEvents() {
    if (btnSortTop) btnSortTop.addEventListener("click", doSort);
    if (btnSortBottom) btnSortBottom.addEventListener("click", doSort);

    if (btnClearTop) btnClearTop.addEventListener("click", clearAll);
    if (btnClearBottom) btnClearBottom.addEventListener("click", clearAll);

    if (btnUncheck) btnUncheck.addEventListener("click", uncheckAll);
    if (btnSwap) btnSwap.addEventListener("click", doToggleTeams);

    if (btnImage) btnImage.addEventListener("click", generateTeamsImage);
    if (btnShare) btnShare.addEventListener("click", shareTeamsImage);
    if (btnCopyLink) {
      if (FEATURES.shareLink) btnCopyLink.addEventListener("click", copyShareLink);
      else btnCopyLink.style.display = "none";
    }

    if (btnRules) btnRules.addEventListener("click", () => { if (rulesModal) rulesModal.hidden = false; });
    if (btnCloseRules) btnCloseRules.addEventListener("click", () => { if (rulesModal) rulesModal.hidden = true; });
    if (rulesModal) rulesModal.addEventListener("click", (e) => { if (e.target === rulesModal) rulesModal.hidden = true; });

    buildThemeMenu("red");
    buildThemeMenu("black");
    if (redThemeButton) redThemeButton.addEventListener("click", () => toggleThemeMenu("red"));
    if (blackThemeButton) blackThemeButton.addEventListener("click", () => toggleThemeMenu("black"));
    document.addEventListener("click", (event) => {
      if (!event.target.closest(".theme-picker")) closeThemeMenus();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeThemeMenus();
    });
  }

  function finishBoot(shareResult) {
    wireEvents();
    renderAll();
    applyTeamThemes();
    renderHistory();

    if (shareResult === "loaded") {
      setHint(`🔗 Sorteio carregado do link compartilhado!\nElegíveis: ${state.players.length}`);
    } else if (shareResult === "unsupported") {
      setHint("Este link foi comprimido por uma versão mais nova do navegador. Atualize o navegador para abri-lo.", true);
    } else if (shareResult === "error") {
      setHint("Link de sorteio inválido ou corrompido.", true);
    }
  }

  async function boot() {
    const restored = loadState();
    if (elRaw) {
      if (restored) elRaw.value = state.rawText || "";
      else elRaw.value = "";
    }

    const sharedParam = new URLSearchParams(location.search).get("s");
    if (!sharedParam) {
      finishBoot(null);
      return;
    }

    let shareResult;
    try {
      const shared = await decodeParamToState(sharedParam);
      state.players = shared.players;
      state.teamColors = shared.teamColors;
      state.rawText = "";
      if (elRaw) elRaw.value = "";
      saveState();
      saveToHistory();
      history.replaceState(null, "", location.pathname);
      shareResult = "loaded";
    } catch (err) {
      shareResult = err && err.message === "unsupported-compression" ? "unsupported" : "error";
    }
    finishBoot(shareResult);
  }

  boot();
})();