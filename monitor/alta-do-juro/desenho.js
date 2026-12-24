/* Desenhos de "Antes e depois da alta do juro" que não são o gráfico de linhas comum: a tabela que compara cada alta com o normal
   e as linhas da inflação contadas desde a primeira alta. As cores são variáveis CSS, e por isso o tema muda sem redesenhar. */
(function (raiz) {
  "use strict";
  const {marcasLineares} = raiz.ContasPorMercado, {pct, num, comSinal} = raiz.CartoesPorMercado, {esc} = raiz.GraficoPorMercado;

  /* ---------- cada alta e o normal ---------- */
  function altasComNormal(v) {
    const [a, b] = v.escala, em = (x) => (100 * (x - a) / (b - a)).toFixed(1) + "%";
    const linha = (x) => `<tr class="${x.variacao < x.normal ? "abaixo" : "acima"}"><th scope="row">${esc(x.quando)}</th>
      <td class="trilho" aria-hidden="true"><i class="zero" style="left:${em(0)}"></i><i class="fio" style="left:${em(Math.min(x.variacao, x.normal))};width:${(100 * Math.abs(x.variacao - x.normal) / (b - a)).toFixed(1)}%"></i><i class="normal" style="left:${em(x.normal)}"></i><i class="ponto" style="left:${em(x.variacao)}"></i></td>
      <td><b>${pct(x.variacao)}</b></td><td>${pct(x.normal)}</td></tr>`;
    return `<table class="dados altas"><thead><tr><th scope="col">Alta de juro</th><td class="trilho" aria-hidden="true">${[a, 0, b].map((x) => `<span style="left:${em(x)}">${pct(x)}</span>`).join("")}</td><th scope="col">Variou</th><th scope="col">Normal</th></tr></thead>
      ${v.grupos.map((g) => `<tbody><tr><th scope="rowgroup" colspan="4">${esc(g.titulo)}</th></tr>${g.altas.map(linha).join("")}</tbody>`).join("")}</table>`;
  }

  /* ---------- a inflação desde a primeira alta ---------- */
  // `escolhida` é a posição da alta em `altas`; ela fica cheia, e as outras, claras. A alta em andamento termina em um ponto.
  function linhasDaInflacao(host, altas, escolhida, meses) {
    const W = host.clientWidth, H = W < 520 ? 290 : 350, e = 44, d = 14, topo = 28, pe = 44, pw = W - e - d, ph = H - topo - pe;
    if (!W) return;
    const valores = altas.flatMap((x) => x.linha.map((q) => q[1])), min = Math.min(-1, ...valores), max = Math.max(1, ...valores), folga = (max - min) * 0.06, lo = min - folga, hi = max + folga;
    const X = (k) => e + k / meses * pw, Y = (v) => topo + (1 - (v - lo) / (hi - lo)) * ph, r = (x) => x.toFixed(1);
    const horizontais = marcasLineares(lo, hi, 8).map((v) => `<line x1="${e}" x2="${W - d}" y1="${r(Y(v))}" y2="${r(Y(v))}" stroke="var(${v ? "--grid" : "--eixo"})" ${v ? "" : 'stroke-width="1.6"'}/><text x="${e - 7}" y="${r(Y(v))}" text-anchor="end" dominant-baseline="middle">${comSinal(v, Number.isInteger(v) ? 0 : 1)}</text>`).join("");
    const verticais = Array.from({length: meses / 6 + 1}, (_, i) => i * 6).map((k) => `<line x1="${r(X(k))}" x2="${r(X(k))}" y1="${topo}" y2="${topo + ph}" stroke="var(--grid)" ${k === 6 || k === 12 ? 'stroke-dasharray="3 3" style="stroke:var(--eixo)"' : ""}/><text x="${r(X(k))}" y="${H - pe + 17}" text-anchor="middle">${num(k)}</text>`).join("");
    const caminho = (x, i) => {
      const forte = i === escolhida, cor = x.encerrada ? "--s3" : "--s2", [k, v] = x.linha[x.linha.length - 1];
      return `<path d="${x.linha.map((q, n) => `${n ? "L" : "M"}${r(X(q[0]))} ${r(Y(q[1]))}`).join("")}" fill="none" stroke="var(${cor})" stroke-width="${forte ? 3.2 : 1.5}" stroke-linejoin="round" opacity="${forte ? 1 : 0.38}"/>`
        + (x.encerrada ? "" : `<circle cx="${r(X(k))}" cy="${r(Y(v))}" r="5" fill="var(${cor})" stroke="var(--card)" stroke-width="1.5"/><text x="${r(X(k) + 9)}" y="${r(Y(v) - 9)}" class="hoje">hoje</text>`);
    };
    const ordem = altas.map((x, i) => [x, i]).sort((p, q) => (p[1] === escolhida) - (q[1] === escolhida));   // a escolhida por cima
    host.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><text x="0" y="14">Mudança na inflação, em pontos percentuais</text>${horizontais}${verticais}${ordem.map(([x, i]) => caminho(x, i)).join("")}<text x="${r(e + pw / 2)}" y="${H - 6}" text-anchor="middle">meses depois da primeira alta</text></svg>`;
  }

  raiz.DesenhosDaAlta = {altasComNormal, linhasDaInflacao};
})(this);
