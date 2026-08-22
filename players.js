(() => {
  // Dicionário de jogadores fixos do TJFA — usado para encurtar o link de
  // compartilhamento do sorteio (grava um ID em vez do nome inteiro).
  //
  // REGRA IMPORTANTE: este array só pode CRESCER.
  // - Jogador novo? Adicione uma linha no FINAL da lista.
  // - Nunca remova, nunca reordene, nunca troque a posição de uma entrada existente.
  //   O ID de cada jogador é o índice dele neste array — se a ordem mudar, um link
  //   de sorteio já compartilhado antes passa a apontar para o jogador errado.
  const ROSTER = [
    { name: "Anderson", pos: "GK" },
    { name: "Baxinho", pos: "GK" },
    { name: "Miguel", pos: "GK" },
    { name: "Ninho", pos: "GK" },
    // Luiz ($) é goleiro de aluguel (contratado pontualmente) — não entra no
    // dicionário de fixos, fica sempre como nome literal no link.

    { name: "Adilson", pos: "DEF" },
    { name: "Coelho", pos: "DEF" },
    { name: "Daniel", pos: "DEF" },
    { name: "Diego", pos: "DEF" },
    { name: "Fernando", pos: "DEF" },
    { name: "Henrique", pos: "DEF" },
    { name: "Léo Azevedo", pos: "DEF" },
    { name: "Luigi", pos: "DEF" },
    { name: "Pimenta", pos: "DEF" },
    { name: "Raimon", pos: "DEF" },
    { name: "Robson", pos: "DEF" },
    { name: "Tatu", pos: "DEF" },
    { name: "Tripa", pos: "DEF" },
    { name: "Vinicius", pos: "DEF" },
    { name: "Vitinho", pos: "DEF" },
    { name: "Wendell", pos: "DEF" },
    { name: "Alex", pos: "DEF" }, // avulso hoje, mas fica fixo a partir de setembro/2026

    { name: "Alex Bahia", pos: "MID" },
    { name: "Beiço", pos: "MID" },
    { name: "Bruxo", pos: "MID" },
    { name: "Diogo Novoa", pos: "MID" },
    { name: "Fabiano", pos: "MID" },
    { name: "Gabi", pos: "MID" },
    { name: "Gabriel Andrade", pos: "MID" },
    { name: "Gilmar", pos: "MID" },
    { name: "Islã", pos: "MID" },
    { name: "LeBron", pos: "MID" },
    { name: "Michael", pos: "MID" },
    { name: "Renato", pos: "MID" },
    { name: "Santos", pos: "MID" },
    { name: "Yuki", pos: "MID" },
    { name: "Wendel", pos: "MID" },
    { name: "Darlan", pos: "MID" },
    // Caio (A) e Murilo (A) são avulsos (não são fixos do time) — ficam de fora do dicionário.

    { name: "Anderson", pos: "ATT" },
    { name: "Bruninho", pos: "ATT" },
    { name: "Daniel Lima", pos: "ATT" },
    { name: "Joanilson", pos: "ATT" },
    { name: "Leandro", pos: "ATT" },
    { name: "Matheus", pos: "ATT" },
    { name: "Pablo", pos: "ATT" },
    { name: "Pé", pos: "ATT" },
    { name: "Shaqiri", pos: "ATT" },
    { name: "Bruno Kelvin", pos: "ATT" }, // avulso hoje, mas fica fixo a partir de setembro/2026
  ];

  function normalize(s) {
    return (s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, " ");
  }

  const byKey = new Map();
  ROSTER.forEach((p, id) => byKey.set(normalize(p.name) + "|" + p.pos, id));

  function findPlayerId(name, pos) {
    const key = normalize(name) + "|" + pos;
    return byKey.has(key) ? byKey.get(key) : null;
  }

  function getPlayerById(id) {
    return ROSTER[id] || null;
  }

  window.TJFA_ROSTER = { findPlayerId, getPlayerById };
})();
