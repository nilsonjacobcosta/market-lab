/* Gráfico de várias linhas em SVG, com o nome de cada uma na ponta. Sem rede e sem bibliotecas.
   op = {linhas:[{id,nome,curto,cor,pts,largura,traco}], x:{de,ate,marcas,fmt}, y:{log,fmt,marcas}, marcos:[{x,nome}], guia, ler(x)}
   A leitura só mostra pontos que existem: o cursor para no ponto mais próximo de `guia` (a linha principal), e cada linha mostra o
   ponto dela mais perto dali. Só uma reta de dois pontos é lida no meio. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado, NS = "http://www.w3.org/2000/svg";
  // valor da linha em x, entre os dois pontos vizinhos (em log quando a escala é log)
  function em(pts, x, log) {
    if (!pts.length || x < pts[0][0] || x > pts[pts.length - 1][0]) return null;
    let a = 0, b = pts.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (pts[m][0] <= x) a = m; else b = m; }
    const [x0, v0] = pts[a], [x1, v1] = pts[b];
    if (x1 === x0) return v1;
    const f = (x - x0) / (x1 - x0);
    return log ? Math.exp(Math.log(v0) + f * (Math.log(v1) - Math.log(v0))) : v0 + f * (v1 - v0);
  }
  function maisPerto(pts, x) {
    let a = 0, b = pts.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (pts[m][0] <= x) a = m; else b = m; }
    return x - pts[a][0] <= pts[b][0] - x ? pts[a] : pts[b];
  }
  function lido(pts, x, log) {
    if (pts.length < 3) return em(pts, x, log);
    const passo = (pts[pts.length - 1][0] - pts[0][0]) / (pts.length - 1), q = maisPerto(pts, x);
    return Math.abs(q[0] - x) > passo ? null : q[1];
  }
  function criar(host, montar, descricao) {
    host.innerHTML = `<div class="tela" tabindex="0" role="img"><svg aria-hidden="true"></svg><div class="dica" hidden></div></div><p class="sr" aria-live="polite"></p>`;
    const tela = host.querySelector(".tela"), svg = host.querySelector("svg"), dica = host.querySelector(".dica"), falado = host.querySelector(".sr");
    let geo = null, cursor = null;
    function desenhar() {
      const W = tela.clientWidth, H = tela.clientHeight;
      if (!W || !H) return;
      const op = montar(), {x, y} = op, estreito = W < 560, mE = 58, mD = estreito ? Math.round(Math.min(W * .36, Math.max(74, ...op.linhas.map((l) => (l.curto || "").length * 7.6 + 20)))) : 132, mT = 12, mB = 26, pw = W - mE - mD, ph = H - mT - mB;
      tela.setAttribute("aria-label", descricao(op));
      const linhas = op.linhas.map((l) => ({...l, vis: l.pts.filter((p) => p[0] >= x.de && p[0] <= x.ate)})).filter((l) => l.vis.length);
      let lo = Infinity, hi = -Infinity;
      linhas.forEach((l) => l.vis.forEach(([, v]) => { if (v < lo) lo = v; if (v > hi) hi = v; }));
      if (y.log) { const f = Math.pow(hi / lo, .04); lo /= f; hi *= f; } else { const f = (hi - lo) * .05; lo = y.min ?? lo - f; hi = y.max ?? hi + f; }
      const X = (v) => mE + (v - x.de) / (x.ate - x.de) * pw, Y = y.log ? (v) => mT + (1 - Math.log(v / lo) / Math.log(hi / lo)) * ph : (v) => mT + (1 - (v - lo) / (hi - lo)) * ph;
      geo = {X, Y, mE, pw, mT, ph, op, linhas, x, W};
      let s = "";
      y.marcas(lo, hi).forEach((v) => { s += `<line x1="${mE}" x2="${mE + pw}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${mE - 8}" y="${Y(v) + 4}" text-anchor="end">${esc(y.fmt(v))}</text>`; });
      x.marcas(x.de, x.ate, pw).forEach((v) => { s += `<text x="${X(v)}" y="${H - 7}" text-anchor="middle">${esc(x.fmt(v))}</text>`; });
      (op.marcos || []).filter((m) => m.x > x.de && m.x < x.ate).forEach((m) => { s += `<line x1="${X(m.x)}" x2="${X(m.x)}" y1="${mT}" y2="${mT + ph}" stroke="var(--eixo)" stroke-dasharray="2 4"/>${m.nome ? `<text x="${X(m.x) + 5}" y="${mT + 11}">${esc(m.nome)}</text>` : ""}`; });
      linhas.forEach((l) => { s += `<path d="${l.vis.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join("")}" fill="none" stroke="var(${l.cor})" stroke-width="${l.largura || 1.8}" stroke-linejoin="round"${l.traco ? ` stroke-dasharray="${l.traco}"` : ""}/>`; });
      // nomes na ponta: afastados uns dos outros, com um fio até a linha
      const longe = (l) => X(l.vis[l.vis.length - 1][0]) < mE + pw - 60;
      linhas.filter(longe).forEach((l) => { const p = l.vis[l.vis.length - 1]; s += `<text class="ponta" x="${X(p[0]) + 7}" y="${Y(p[1]) - 9}" fill="var(${l.corTexto || l.cor})">${esc(estreito ? l.curto : l.nome)}</text>`; });
      const pontas = linhas.filter((l) => l.nome && !longe(l)).map((l) => { const p = l.vis[l.vis.length - 1]; return {l, px: X(p[0]), py: Y(p[1])}; }).sort((a, b) => a.py - b.py), alto = Math.min(16, ph / Math.max(1, pontas.length));
      let ant = -Infinity;
      pontas.forEach((q) => { q.y = Math.max(q.py, ant + alto); ant = q.y; });
      let lim = mT + ph;
      [...pontas].reverse().forEach((q) => { q.y = Math.min(q.y, lim); lim = q.y - alto; });
      pontas.forEach((q) => { const lx = mE + pw + 14; s += `<path d="M${q.px.toFixed(1)} ${q.py.toFixed(1)}L${lx - 3} ${q.y.toFixed(1)}" stroke="var(${q.l.cor})" stroke-width="1" fill="none" opacity=".6"/><text class="ponta" x="${lx}" y="${(q.y + 4).toFixed(1)}" fill="var(${q.l.corTexto || q.l.cor})">${esc(estreito ? q.l.curto : q.l.nome)}</text>`; });
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.innerHTML = s + '<g class="cur"></g>';
      if (cursor != null) ler(cursor);
    }
    function ler(v) {
      const g = geo; if (!g) return;
      cursor = Math.min(g.x.ate, Math.max(g.x.de, v));
      if (g.op.guia) { const vis = g.op.guia.filter((p) => p[0] >= g.x.de && p[0] <= g.x.ate); if (vis.length > 1) cursor = maisPerto(vis, cursor)[0]; }
      const l = g.linhas.map((q) => ({q, v: lido(q.pts, cursor, g.op.y.log)})).filter((q) => q.v != null).sort((a, b) => b.v - a.v);
      svg.querySelector(".cur").innerHTML = `<line x1="${g.X(cursor)}" x2="${g.X(cursor)}" y1="${g.mT}" y2="${g.mT + g.ph}" stroke="var(--txt)" opacity=".5"/>` + l.map((q) => `<circle cx="${g.X(cursor)}" cy="${g.Y(q.v)}" r="3.5" fill="var(${q.q.cor})" stroke="var(--card)"/>`).join("");
      const t = g.op.ler(cursor, l.map((q) => [q.q, q.v]));
      dica.innerHTML = `<b>${esc(t.titulo)}</b><dl>${t.linhas.map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join("")}</dl>`;
      falado.textContent = `${t.titulo}. ${t.linhas.map((x) => x.join(": ")).join(". ")}.`;
      dica.hidden = false;
      const cx = g.X(cursor), w = dica.offsetWidth;
      dica.style.left = Math.min(Math.max(4, cx > g.W / 2 ? cx - w - 14 : cx + 14), g.W - w - 4) + "px";
      dica.style.top = g.mT + "px";
    }
    const sair = () => { cursor = null; dica.hidden = true; const c = svg.querySelector(".cur"); if (c) c.innerHTML = ""; };
    const seguir = (e) => { if (geo) ler(geo.x.de + (e.clientX - tela.getBoundingClientRect().left - geo.mE) / geo.pw * (geo.x.ate - geo.x.de)); };
    tela.addEventListener("pointermove", seguir); tela.addEventListener("pointerdown", seguir);
    tela.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") sair(); });
    tela.addEventListener("blur", sair);
    tela.addEventListener("keydown", (e) => {
      if (!geo || !["ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(e.key)) return;
      e.preventDefault(); const total = geo.x.ate - geo.x.de, longe = {PageUp: -total / 10, PageDown: total / 10}[e.key];
      if (longe) { ler((cursor ?? geo.x.ate) + longe); return; }
      // com uma linha principal, cada seta anda um ponto; sem ela, 1% da janela
      const vis = (geo.op.guia || []).filter((q) => q[0] >= geo.x.de && q[0] <= geo.x.ate), p = total / 100;
      if (vis.length > 1 && e.key.startsWith("Arrow")) { const i = cursor == null ? vis.length : vis.findIndex((q) => q[0] >= cursor), j = Math.min(vis.length - 1, Math.max(0, i + (e.key === "ArrowLeft" ? -1 : 1))); ler(vis[j][0]); return; }
      ler({ArrowLeft: (cursor ?? geo.x.ate) - p, ArrowRight: (cursor ?? geo.x.ate) + p, Home: geo.x.de, End: geo.x.ate}[e.key]);
    });
    const ro = new ResizeObserver(desenhar); ro.observe(tela);
    return desenhar;
  }
  raiz.LinhasDoTerminal = {criar, em, lido};
})(this);
