/* O gráfico de "Um mercado por vez", em canvas e sem bibliotecas: uma linha principal, uma referência opcional, períodos
   coloridos, marcos e uma faixa menor embaixo. Quem monta o conteúdo é cartoes.js; aqui só se desenha e se lê o cursor.
   As cores vêm das variáveis CSS da página a cada desenho, e assim acompanham o tema claro ou escuro. */
(function (raiz) {
  "use strict";
  const {DIA, ano, ultimo, ate, desde, perto, marcasLineares, marcasLog} = raiz.ContasPorMercado;
  const JANELAS = [[5, "5 anos"], [10, "10 anos"], [0, "Tudo"]], ANO = 365.25 * DIA, TRACO_DA_REFERENCIA = [9, 3, 2, 3], TRACO_DO_NORMAL = [4, 3];
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const redesenhos = [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const cor = (variavel) => getComputedStyle(document.documentElement).getPropertyValue(variavel).trim();

  function legenda(g) {
    const linha = (c, tracejado) => `<svg width="28" height="10" aria-hidden="true"><line x1="1" y1="5" x2="27" y2="5" stroke="var(${c})" stroke-width="2.6"${tracejado ? ` stroke-dasharray="${TRACO_DA_REFERENCIA.join(" ")}"` : ""}/></svg>`;
    const itens = [linha(g.cor || "--s1") + esc(g.nome)];
    if (g.ref) itens.push(linha(g.ref.cor, true) + esc(g.ref.nome));
    if (g.nomeFaixa) itens.push(`<svg width="28" height="14" aria-hidden="true"><rect x="1" y="1" width="26" height="12" rx="2" fill="var(${g.corFaixa})" stroke="var(${g.corBorda || g.sub.cor})" stroke-opacity=".7"/></svg>${esc(g.nomeFaixa)}`);
    if (g.nomeNormal) itens.push(`<svg width="28" height="10" aria-hidden="true"><line x1="1" y1="5" x2="27" y2="5" stroke="var(--txt)" stroke-width="2" stroke-dasharray="${TRACO_DO_NORMAL.join(" ")}"/><circle cx="24" cy="5" r="3" fill="var(--card)" stroke="var(--txt)" stroke-width="1.6"/></svg>${esc(g.nomeNormal)}`);
    if (g.marcos) itens.push(`<svg width="12" height="14" aria-hidden="true"><line x1="6" y1="0" x2="6" y2="14" stroke="var(--eixo)" stroke-width="1.6" stroke-dasharray="2 3"/></svg>${esc(g.nomeMarcos)}`);
    return `<ul class="legenda">${itens.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  }

  // na faixa de baixo cabem poucas marcas: quando são muitas, ficam só as potências de 10
  const raras = (m) => m.length < 6 ? m : m.filter((v) => Math.abs(Math.log10(v) - Math.round(Math.log10(v))) < 1e-9);

  // no eixo principal cabem até 18; uma série que cresce milhões de vezes fica só com potências de 10, e pula se ainda forem muitas
  const legiveis = (m) => { if (m.length <= 18) return m; const p = raras(m); return p.length <= 9 ? p : p.filter((v, i) => (p.length - 1 - i) % 2 === 0); };

  function extremos(series) {
    let min = Infinity, max = -Infinity;
    series.forEach((p) => p.forEach(([, v]) => { if (v < min) min = v; if (v > max) max = v; }));
    return [min, max];
  }

  // `g.janelas`, se vier, troca as janelas padrão: [[anos, rótulo, outro g com os dados daquela janela], ...]; 0 é tudo.
  function criar(host, inteiro) {
    let g = inteiro, anos = 0, cursor = null, geo = null;
    const janelas = inteiro.janelas || JANELAS;
    host.innerHTML = `<div class="ferr">${legenda(g)}<div class="seg" role="group" aria-label="Janela de tempo">${janelas.map(([n, r]) => `<button type="button" data-anos="${n}" aria-pressed="${n === 0}">${r}</button>`).join("")}</div></div>
      <div class="plot" role="img" tabindex="0"><canvas aria-hidden="true"></canvas><div class="dica" aria-hidden="true" hidden></div></div><div class="sr" aria-live="polite"></div>`;
    const plot = host.querySelector(".plot"), canvas = host.querySelector("canvas"), ctx = canvas.getContext("2d"), dica = host.querySelector(".dica"), falado = host.querySelector(".sr");
    plot.setAttribute("aria-label", g.descricao + " Use as setas para ler ponto a ponto.");

    function desenhar() {
      const W = plot.clientWidth, H = plot.clientHeight;
      if (!W || !H) return;   // painel escondido: desenha quando aparecer
      const dpr = Math.max(1, devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const letra = cor("--f"), normal = `13px ${letra}`, negrito = `700 13px ${letra}`, cGrade = cor("--grid"), cEixo = cor("--eixo"), cTxt = cor("--txt"), cFundo = cor("--card");
      ctx.font = normal;

      // janela de tempo e escalas
      const comeco = g.serie[0][0], fim = ultimo(g.serie)[0], ini = anos ? Math.max(comeco, fim - anos * ANO) : comeco;
      const corta = (p) => p.filter((q) => q[0] >= ini && q[0] <= fim), principal = corta(g.serie), referencia = g.ref ? corta(g.ref.serie) : [], menor = corta(g.sub.serie);
      const normais = (g.faixas || []).map((x) => x.normal).filter((n) => n && n[0][0] >= ini);
      const [min, max] = extremos([principal, referencia, ...normais]), emLog = g.escala === "log", folga = emLog ? Math.pow(max / min, 0.05) : (max - min) * 0.06;
      const lo = emLog ? min / folga : min - folga, hi = emLog ? max * folga : max + folga, marcasY = emLog ? legiveis(marcasLog(lo, hi, 6)) : marcasLineares(lo, hi, 8);
      let [a, b] = g.sub.dominio || extremos([menor, [[0, g.sub.zero]]]);
      if (!g.sub.dominio && g.sub.log) { const f = Math.pow(b / a, 0.08); a /= f; b *= f; }
      else if (!g.sub.dominio) { const f = (b - a) * 0.08; a -= f; b += f; }
      const marcasS = g.sub.marcas || (g.sub.log ? raras(marcasLog(a, b, 4)) : marcasLineares(a, b, 5)), rotulosY = marcasY.map(g.rotulo), rotulosS = marcasS.map(g.sub.rotulo);
      const mE = Math.ceil(Math.max(...[...rotulosY, ...rotulosS].map((r) => ctx.measureText(r).width))) + 12, mD = 10, mB = 24, pw = W - mE - mD;
      const X = (t) => mE + (t - ini) / (fim - ini) * pw;

      // rótulos do alto (períodos e marcos), em até 3 alturas, sempre na mais baixa que tem espaço; se algum não couber, todos
      // passam para a forma seguinte, mais curta
      const formas = (x) => [W >= 640 && x.rotulo, x.curto || x.rotulo, x.minimo].filter(Boolean);
      const faixas = (g.faixas || []).filter((x) => x.ate >= ini && x.de <= fim).map((x) => {
        let x0 = Math.max(mE, X(x.de)), x1 = Math.min(mE + pw, X(x.ate));
        if (x1 - x0 < 4) { x0 = Math.max(mE, Math.min((x0 + x1) / 2 - 2, mE + pw - 4)); x1 = x0 + 4; }   // período curto continua visível
        return {formas: formas(x), x0, x1};
      });
      const marcos = (g.marcos || []).filter((x) => x.t >= ini && x.t <= fim).map((x) => ({formas: formas(x), x0: X(x.t), x1: X(x.t)}));
      ctx.font = negrito;
      const comRotulo = [...faixas, ...marcos].filter((x) => x.formas.length), maisCurta = Math.max(0, ...comRotulo.map((x) => x.formas.length - 1));
      const arrumar = (forma) => {
        const ocupado = [-Infinity, -Infinity, -Infinity]; let couberam = true;
        const l = comRotulo.map((x) => {
          const rotulo = x.formas[Math.min(forma, x.formas.length - 1)], w = ctx.measureText(rotulo).width, xx = Math.min(Math.max(mE + w / 2, (x.x0 + x.x1) / 2), mE + pw - w / 2);
          let altura = ocupado.findIndex((o) => xx - w / 2 - 6 > o);
          if (altura < 0) { altura = ocupado.indexOf(Math.min(...ocupado)); if (xx - w / 2 < ocupado[altura] + 2) couberam = false; }   // apertado ainda vale; encostado, não
          ocupado[altura] = xx + w / 2;
          return {rotulo, xx, altura};
        });
        return couberam || forma >= maisCurta ? l : arrumar(forma + 1);
      };
      const rotulos = arrumar(0);
      const mT = rotulos.length ? 22 + 16 * Math.max(...rotulos.map((r) => r.altura)) : 10;
      const sH = Math.min(104, H * 0.23), vao = 32, ph = H - mT - mB - sH - vao, sT = mT + ph + vao, base = sT + sH;
      const Y = emLog ? (v) => mT + (1 - Math.log(v / lo) / Math.log(hi / lo)) * ph : (v) => mT + (1 - (v - lo) / (hi - lo)) * ph;
      const YS = g.sub.log ? (v) => sT + (1 - Math.log(v / a) / Math.log(b / a)) * sH : (v) => sT + (1 - (v - a) / (b - a)) * sH;
      geo = {X, Y, mE, pw, ini, fim, mT, ph};
      const vertical = (x) => { ctx.beginPath(); ctx.moveTo(x, mT - 4); ctx.lineTo(x, mT + ph); ctx.moveTo(x, sT); ctx.lineTo(x, base); ctx.stroke(); };

      // períodos coloridos, do gráfico até a faixa de baixo
      if (faixas.length) {
        ctx.fillStyle = cor(g.corFaixa);
        faixas.forEach((x) => { ctx.fillRect(x.x0, mT - 4, x.x1 - x.x0, ph + 4); ctx.fillRect(x.x0, sT, x.x1 - x.x0, sH); });
        ctx.strokeStyle = cor(g.corBorda || g.sub.cor); ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
        faixas.forEach((x) => [x.x0, x.x1].forEach((v) => vertical(Math.round(v) + 0.5)));
        ctx.globalAlpha = 1;
      }

      // grade e rótulos dos eixos
      ctx.font = normal; ctx.lineWidth = 1; ctx.textBaseline = "middle"; ctx.textAlign = "right";
      const horizontal = (y, c) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(mE, Math.round(y) + 0.5); ctx.lineTo(mE + pw, Math.round(y) + 0.5); ctx.stroke(); };
      marcasY.forEach((v, i) => { horizontal(Y(v), cGrade); ctx.fillStyle = cEixo; ctx.fillText(rotulosY[i], mE - 7, Y(v)); });
      marcasS.forEach((v, i) => { horizontal(YS(v), v === g.sub.zero ? cEixo : cGrade); ctx.fillStyle = cEixo; ctx.fillText(rotulosS[i], mE - 7, YS(v)); });
      horizontal(mT + ph, cEixo);
      ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillStyle = cTxt; ctx.fillText(g.sub.nome, mE, sT - 7, W - mE - 2);   // em tela muito estreita, o texto se aperta em vez de ser cortado
      const totalDeAnos = (fim - ini) / ANO, passo = [1, 2, 5, 10].find((p) => totalDeAnos / p <= pw / 56) || 10;
      ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = cEixo;
      const marcaX = (x, rotulo) => { ctx.strokeStyle = cGrade; ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, base + 4); ctx.stroke(); ctx.fillText(rotulo, x, base + 7); };
      if (totalDeAnos < 2) {   // janela curta: meses, com o ano em janeiro e no primeiro
        const de = new Date(ini), meses = totalDeAnos * 12, cada = [1, 2, 3, 6].find((n) => meses / n <= pw / 52) || 6;
        for (let m = Math.ceil((de.getUTCMonth() + 1) / cada) * cada, primeiro = true; Date.UTC(de.getUTCFullYear(), m, 1) <= fim; m += cada) {
          const d = new Date(Date.UTC(de.getUTCFullYear(), m, 1)), x = X(d.getTime());
          if (x + 20 > W) continue;
          marcaX(x, MESES[d.getUTCMonth()] + (primeiro || !d.getUTCMonth() ? `/${String(d.getUTCFullYear()).slice(2)}` : ""));
          primeiro = false;
        }
      } else for (let y = Math.ceil((ano(ini) + 0.05) / passo) * passo; Date.UTC(y, 0, 1) <= fim; y += passo) {
        const x = X(Date.UTC(y, 0, 1));
        if (x < mE || x + 16 > W) continue;
        marcaX(x, String(y));
      }

      // marcos e linhas; numa janela curta, o degrau começa na borda com o valor que já vigorava
      ctx.strokeStyle = cEixo; ctx.lineWidth = 1.3; ctx.setLineDash([2, 4]); marcos.forEach((m) => vertical(m.x0)); ctx.setLineDash([]);
      const linha = (p, fy, c, largura, tracejado, degrau) => {
        ctx.strokeStyle = c; ctx.lineWidth = largura; ctx.setLineDash(tracejado || []); ctx.lineJoin = "round"; ctx.beginPath();
        p.forEach(([t, v], i) => { const x = X(t), y = fy(v); if (!i) ctx.moveTo(x, y); else { if (degrau) ctx.lineTo(x, fy(p[i - 1][1])); ctx.lineTo(x, y); } });
        ctx.stroke(); ctx.setLineDash([]);
      };
      const desdeABorda = (todos, visiveis, degrau) => { const q = degrau && ate(todos, ini); return q && q[0] < ini ? [[ini, q[1]], ...visiveis] : visiveis; };
      if (g.ref) linha(referencia, Y, cor(g.ref.cor), 1.9, TRACO_DA_REFERENCIA);
      linha(desdeABorda(g.serie, principal, g.degrau), Y, cor(g.cor || "--s1"), 1.9, null, g.degrau);
      // o normal vai por cima, com um contorno da cor do fundo, para não sumir atrás da linha; a bolinha marca onde ele termina
      normais.forEach((n) => {
        linha(n, Y, cFundo, 4); linha(n, Y, cTxt, 1.8, TRACO_DO_NORMAL);
        ctx.fillStyle = cFundo; ctx.strokeStyle = cTxt; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(X(n[1][0]), Y(n[1][1]), 3, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
      });
      linha(desdeABorda(g.sub.serie, menor, g.sub.degrau), YS, cor(g.sub.cor), 1.7, null, g.sub.degrau);
      ctx.font = negrito; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = cTxt;
      rotulos.forEach((r) => ctx.fillText(r.rotulo, r.xx, mT - 21 - 16 * r.altura));

      // cursor
      if (cursor == null) return;
      const perto32 = (p) => { const q = perto(p, cursor); return Math.abs(q[0] - cursor) < 32 * DIA ? q : null; };
      const bola = (q, fy, c) => { if (!q) return; ctx.fillStyle = c; ctx.strokeStyle = cFundo; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(cursor), fy(q[1]), 4, 0, 2 * Math.PI); ctx.fill(); ctx.stroke(); };
      ctx.strokeStyle = cTxt; ctx.lineWidth = 1; ctx.globalAlpha = 0.55; vertical(X(cursor)); ctx.globalAlpha = 1;
      if (g.ref) bola(perto32(g.ref.serie), Y, cor(g.ref.cor));
      bola(perto(g.serie, cursor), Y, cor(g.cor || "--s1"));
      bola(perto32(g.sub.serie), YS, cor(g.sub.cor));
    }

    function mostrarLeitura() {
      if (cursor == null) { dica.hidden = true; return; }
      const d = g.leitura(cursor);
      dica.innerHTML = `<b>${esc(d.titulo)}</b><dl>${d.linhas.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>${d.nota ? `<p>${esc(d.nota)}</p>` : ""}`;
      falado.textContent = `${d.titulo}. ${d.linhas.map((x) => x.join(": ")).join(". ")}. ${d.nota || ""}`;
      dica.hidden = false;
      const x = geo.X(cursor), W = plot.clientWidth, w = dica.offsetWidth, h = dica.offsetHeight, y = geo.Y(perto(g.serie, cursor)[1]);
      dica.style.left = Math.min(Math.max(4, x > W / 2 ? x - w - 14 : x + 14), W - w - 4) + "px";
      dica.style.top = (y < geo.mT + geo.ph / 2 ? geo.mT + geo.ph - h - 4 : geo.mT + 4) + "px";   // do lado oposto ao da linha
    }
    function levarCursor(t) {
      cursor = t == null || !geo ? null : perto(g.serie, Math.max(geo.ini, Math.min(geo.fim, t)))[0];
      if (cursor != null && cursor < geo.ini) cursor = desde(g.serie, geo.ini)[0];
      mostrarLeitura(); desenhar();
    }
    const seguir = (e) => { if (geo) levarCursor(geo.ini + (e.clientX - plot.getBoundingClientRect().left - geo.mE) / geo.pw * (geo.fim - geo.ini)); };
    plot.addEventListener("pointermove", seguir);
    plot.addEventListener("pointerdown", seguir);
    plot.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") levarCursor(null); });
    plot.addEventListener("blur", () => levarCursor(null));
    plot.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End", "Escape"].includes(e.key)) return;
      if (e.key === "Escape" && cursor == null) return;   // sem balão aberto, o Esc fica para quem está em volta (fechar a janela)
      e.preventDefault();
      if (e.key === "Escape") { levarCursor(null); return; }
      const p = g.serie, atual = cursor == null ? p.length : p.findIndex((q) => q[0] === cursor);
      const i = {ArrowLeft: atual - 1, ArrowRight: atual + 1, Home: p.findIndex((q) => q[0] >= geo.ini), End: p.length - 1}[e.key];
      levarCursor(p[Math.min(p.length - 1, Math.max(0, i))][0]);
    });
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-anos]");
      if (!b) return;
      anos = +b.dataset.anos;
      g = janelas.find((j) => j[0] === anos)[2] || inteiro;
      host.querySelectorAll("[data-anos]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      levarCursor(null);
    });
    new ResizeObserver(() => levarCursor(null)).observe(plot);
    redesenhos.push(desenhar);
    desenhar();
  }

  raiz.GraficoPorMercado = {criar, redesenhar: () => redesenhos.forEach((f) => f()), esc};
})(this);
