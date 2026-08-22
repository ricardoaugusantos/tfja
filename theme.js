(() => {
  const STORAGE_KEY = "tjfa.sortedor.v1";
  const LOGO_PATH = "./logo.png";
  const POSTER_BG = "#F3E8C8";

  const DEFAULT_TEAM_COLORS = { red: "red", black: "black" };

  const TEAM_THEMES = {
    black: { key: "black", label: "Preto", primary: "#0E0E10", secondary: null, text: "#FFFFFF", accent: "#F5C518", dot: "#D7D7D7", striped: false, emoji: "⚫" },
    red: { key: "red", label: "Vermelho", primary: "#B31317", secondary: null, text: "#FFFFFF", accent: "#F5C518", dot: "#FF4D4D", striped: false, emoji: "🔴" },
    white: { key: "white", label: "Branco", primary: "#F4F1E8", secondary: null, text: "#111111", accent: "#C9970A", dot: "#FFFFFF", striped: false, emoji: "⚪" },
    yellow: { key: "yellow", label: "Amarelo", primary: "#F5C518", secondary: null, text: "#111111", accent: "#111111", dot: "#F5C518", striped: false, emoji: "🟡" },
    blueYellow: { key: "blueYellow", label: "Azul e Amarelo", primary: "#123E91", secondary: "#F5C518", text: "#FFFFFF", accent: "#F5C518", dot: "#123E91", striped: true, emoji: "🔵" },
  };

  function getThemeByKey(key) {
    return TEAM_THEMES[key] || TEAM_THEMES.red;
  }

  function getThemeForSide(teamColors, side) {
    const key = teamColors?.[side] || DEFAULT_TEAM_COLORS[side];
    return getThemeByKey(key);
  }

  function themeCss(theme) {
    if (!theme.striped) return theme.primary;
    return `linear-gradient(90deg, ${theme.primary} 0%, ${theme.primary} 62%, ${theme.secondary} 62%, ${theme.secondary} 70%, ${theme.primary} 70%, ${theme.primary} 78%, ${theme.secondary} 78%, ${theme.secondary} 86%, ${theme.primary} 86%, ${theme.primary} 100%)`;
  }

  function drawThemeBlock(ctx, x, y, w, h, theme, headerH = 0) {
    ctx.fillStyle = theme.primary;
    ctx.fillRect(x, y, w, h);
    if (!theme.striped || !theme.secondary) return;
    const stripeY = y + Math.min(headerH, h);
    const stripeH = h - Math.min(headerH, h);
    if (stripeH <= 0) return;
    const start = x + w * 0.62;
    const stripe = w * 0.075;
    const gap = w * 0.045;
    let cur = start;
    while (cur < x + w) {
      ctx.fillStyle = theme.secondary;
      ctx.fillRect(cur, stripeY, Math.min(stripe, x + w - cur), stripeH);
      cur += stripe;
      ctx.fillStyle = theme.primary;
      ctx.fillRect(cur, stripeY, Math.min(gap, x + w - cur), stripeH);
      cur += gap;
    }
  }

  function fitText(ctx, text, maxWidth, startSize, weight) {
    let size = startSize;
    while (size > 10) {
      ctx.font = `${weight} ${size}px Arial`;
      if (ctx.measureText(text).width <= maxWidth) return size;
      size -= 1;
    }
    return size;
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function downloadCanvasPNG(canvas, filename) {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  window.TJFA = {
    STORAGE_KEY,
    LOGO_PATH,
    POSTER_BG,
    DEFAULT_TEAM_COLORS,
    TEAM_THEMES,
    getThemeByKey,
    getThemeForSide,
    themeCss,
    drawThemeBlock,
    fitText,
    roundRect,
    downloadCanvasPNG,
  };
})();
