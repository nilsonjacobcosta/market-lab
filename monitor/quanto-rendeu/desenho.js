/* Desenhos de "Quanto rendeu de verdade?": as linhas do dinheiro, ano a ano, e as barras com o ganho por ano de cada começo.
   As cores são variáveis CSS, e por isso o tema muda sem redesenhar. */
(function (raiz) {
  "use strict";
  const {marcasLineares} = raiz.ContasPorMercado, {pct, num, comSinal} = raiz.CartoesPorMercado;
  const COR = {reais: "--s1", real: "--s3", dolar: "--s5", selic: "--s2"}, e = 48, d = 12, r = (x) => x.toFixed(1);
  const texto = (x, y, t, resto = "") => `<text x="${r(x)}" y="${r(y)}" ${resto}>${t}</text>`;
  const svg = (W, H, miolo) => `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${miolo}</svg>`;

  // c = {linha: [{ano, reais, real, dolar, selic}, ...]}. O ganho em reais aparece sempre; a régua escolhida vem por cima.
  function linhas(host, c, regua) {
    const W = host.clientWidth, H = W < 520 ? 270 : 330, topo = 16, pe = 28, ph = H - topo - pe, l = c.linha, anos = l.length - 1;
    if (!W) return;
    const series = regua === "reais" ? ["reais"] : ["reais", regua], max = Math.max(...l.flatMap((x) => series.map((s) => x[s]))) * 1.08;
    // o valor final fica à direita da ponta da linha; a margem acompanha o tamanho dele
    const nomes = series.map((s) => `${s === "dolar" ? "US$" : "R$"}\u00a0${num(l[anos][s])}`), direita = 14 + 8 * Math.max(...nomes.map((x) => x.length)), pw = W - e - direita;
    const X = (i) => e + i / anos * pw, Y = (v) => topo + (1 - v / max) * ph, passo = [1, 2, 5, 10].find((p) => anos / p <= pw / 52) || 10;
    const grade = marcasLineares(0, max, 5).map((v) => `<line x1="${e}" x2="${W - direita}" y1="${r(Y(v))}" y2="${r(Y(v))}" stroke="var(${v ? "--grid" : "--eixo"})"/>` + texto(e - 8, Y(v), num(v), 'text-anchor="end" dominant-baseline="middle"')).join("");
    const eixo = l.map((x, i) => [x.ano, i]).filter(([a, i]) => i % passo === 0).map(([a, i]) => texto(X(i), H - 8, a, 'text-anchor="middle"')).join("");
    const cem = `<line x1="${e}" x2="${W - direita}" y1="${r(Y(100))}" y2="${r(Y(100))}" stroke="var(--eixo)" stroke-dasharray="4 3"/>`;
    const traco = (s) => {
      const forte = s === regua || regua === "selic", pontos = l.map((x, i) => `${r(X(i))} ${r(Y(x[s]))}`);
      return `<path d="M${pontos.join("L")}" fill="none" stroke="var(${COR[s]})" stroke-width="${forte ? 2.8 : 1.6}" stroke-linejoin="round" opacity="${forte ? 1 : 0.5}"/>` + (forte ? l.map((x, i) => `<circle cx="${r(X(i))}" cy="${r(Y(x[s]))}" r="${i === anos ? 4.5 : 2.4}" fill="var(${COR[s]})"/>`).join("") : "");
    };
    // dois valores finais próximos se afastam o bastante para não encostar um no outro
    const y = series.map((s) => Y(l[anos][s])), falta = y.length > 1 ? Math.max(0, 18 - Math.abs(y[0] - y[1])) / 2 : 0;
    const rotulos = series.map((s, i) => texto(X(anos) + 10, y[i] + (falta && (y[i] < y[1 - i] || (y[i] === y[1 - i] && !i) ? -falta : falta)), nomes[i], `dominant-baseline="middle" class="valor" style="fill:var(${COR[s]})"`)).join("");
    host.innerHTML = svg(W, H, grade + cem + eixo + series.map(traco).join("") + rotulos);
  }

  // Uma barra por ano de começo, na régua escolhida; vazada quando o prazo é curto. Devolve a posição do primeiro e do último
  // centro, para alinhar o controle. O valor da barra escolhida fica no rótulo do controle, e não em cima das barras.
  function barras(host, comecos, regua, escolhido) {
    const W = host.clientWidth, H = 160, topo = 10, pe = 24, n = comecos.length, passo = (W - e - d) / n, v = comecos.map((c) => c.porAno[regua]);
    if (!W) return null;
    const max = Math.max(1, ...v), min = Math.min(-1, ...v), ph = H - topo - pe, Y = (x) => topo + (max - x) / (max - min) * ph, centro = (i) => e + (i + 0.5) * passo;
    const grade = marcasLineares(min, max, 5).map((x) => `<line x1="${e}" x2="${W - d}" y1="${r(Y(x))}" y2="${r(Y(x))}" stroke="var(${x ? "--grid" : "--eixo"})"/>` + texto(e - 8, Y(x), regua === "selic" ? comSinal(x) : pct(x), 'text-anchor="end" dominant-baseline="middle"')).join("");
    const cada = passo < 34 ? 5 : passo < 50 ? 2 : 1;
    const corpo = comecos.map((c, i) => {
      const y0 = Y(0), y1 = Y(v[i]), alto = Math.max(1.5, Math.abs(y1 - y0)), aqui = i === escolhido;
      const pintura = c.curto ? `fill="var(${COR[regua]})" fill-opacity="${aqui ? 0.35 : 0.08}" stroke="var(${COR[regua]})" stroke-width="${aqui ? 2.4 : 1.2}" stroke-dasharray="${aqui ? "none" : "3 2"}"` : `fill="var(${COR[regua]})" opacity="${aqui ? 1 : 0.4}"`;
      return `<rect x="${r(centro(i) - passo * 0.36)}" y="${r(Math.min(y0, y1))}" width="${r(passo * 0.72)}" height="${r(alto)}" rx="2" ${pintura}/>` + (c.ano % cada === 0 ? texto(centro(i), H - 6, c.ano, 'text-anchor="middle"') : "");
    }).join("");
    host.innerHTML = svg(W, H, grade + corpo);
    return {primeiro: centro(0), ultimo: centro(n - 1), qual: (x) => Math.min(n - 1, Math.max(0, Math.floor((x - e) / passo)))};
  }

  raiz.DesenhosDoRendimento = {linhas, barras, COR};
})(this);
