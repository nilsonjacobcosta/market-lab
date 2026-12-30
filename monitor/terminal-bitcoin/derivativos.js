/* Sala Derivativos: taxa dos contratos perpétuos, contratos abertos e oscilação esperada na Binance (só médias) e posições na bolsa de Chicago (CFTC).
   As contas vêm prontas de scripts/terminal/derivativos.py. Dado vencido não aparece, mesmo com a coleta parada. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado, {DIA, tDe} = raiz.ContasPorMercado, {num, dataBR} = raiz.CartoesPorMercado, {criar} = raiz.LinhasDoTerminal;
  const FOLGA = 3, MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], mes = (x) => `${MESES[new Date(x).getUTCMonth()]} de ${new Date(x).getUTCFullYear()}`;
  const com = (x, casas) => num(Math.abs(x), casas), sinal = (x, casas = 0) => `${/^[0,]+$/.test(com(x, casas)) ? "" : x < 0 ? "−" : ""}${com(x, casas)}`, emDia = (x) => x && Date.now() - tDe(x.em) <= (x.prazo + FOLGA) * DIA ? x : null;

  function montar(t, base, d) {
    if (!d.derivativos) return null;
    const m = d.derivativos, pts = (x, y) => x.dias.map((q, i) => [tDe(q), y[i]]).filter((q) => q[1] != null), taxa = emDia(m.taxa), abertos = emDia(m.abertos), cme = emDia(m.cme), esperada = emDia(m.esperada);
    if (!taxa && !abertos && !cme && !esperada) return null;
    return {sala: "derivativos", T: t.derivativos, base, refs: t.refs, fichas: {}, taxa, abertos, cme, esperada, pEsp: esperada && pts(esperada, esperada.serie), pOco: esperada && pts(esperada, esperada.ocorrida), parte: abertos && cme ? m.parte_das_moedas : null, fim: tDe(d.ultimo_dia),
      pTaxa: taxa && pts(taxa, taxa.serie), pAbertos: abertos && pts(abertos, abertos.serie), pCme: cme && pts(cme, cme.abertos), saldos: cme && Object.fromEntries(Object.entries(cme.saldo).map(([g, v]) => [g, pts(cme, v)]))};
  }
  const lugar = (p) => p <= 25 ? "no quarto mais baixo" : p >= 75 ? "no quarto mais alto" : "na metade do meio";
  function fraseTaxa(x) {
    const quem = Math.abs(x.valor) < 0.05 ? "os pagamentos dos dois lados quase se anularam" : x.valor > 0 ? `quem apostava na alta pagou ${num(x.valor, 1)}% ao ano a quem apostava na queda` : `quem apostava na queda pagou ${com(x.valor, 1)}% ao ano a quem apostava na alta`;
    return `Em ${mes(tDe(x.em))}, ${quem}.`.replace(/ (pagou) /, " pagou, em média, ");
  }
  function resumo(m) {
    const x = emDia(m.taxa), c = emDia(m.cme);
    return x ? fraseTaxa(x) : c ? `Na bolsa de Chicago, havia ${num(c.abertos.at(-1))} bitcoins em contratos abertos em ${dataBR(tDe(c.em))}.` : "Sem dado recente nesta coleta.";
  }
  function html(k) {
    const {T, taxa, abertos, cme, esperada} = k, oco = esperada && esperada.ocorrida.at(esperada.dias.indexOf(esperada.em)), estudo = (id) => { const x = k.refs[id]; return `${esc(x.texto)}, <a href="${esc(x.url)}" rel="noopener">página do texto</a>`; };
    const cab = (id, titulo, amplia) => `<div class="tit"><h2 id="${id}">${titulo}</h2>${amplia ? '<button type="button" class="ampliar">Ampliar</button>' : ""}</div>`, falta = `<p>${esc(T.vencido)}</p>`;
    const grupos = cme && Object.keys(T.grupos).filter((g) => cme.lados[g]);
    return `<header class="cab-sala"><h2>${esc(T.pergunta)}</h2><p>${esc(T.apresenta)}</p></header><div class="grade-volta">
      <section class="parte d-taxa" aria-labelledby="h-dtaxa">${cab("h-dtaxa", "O custo de apostar na alta", !!taxa)}${taxa ? `<p class="grande"><strong>${sinal(taxa.valor, 1)}%</strong> ao ano</p><p>${esc(fraseTaxa(taxa))} O valor está ${lugar(taxa.posicao)} do histórico mensal, que ficou entre ${sinal(taxa.menor, 0)}% e ${sinal(taxa.maior, 0)}%.</p><div data-g="taxa"></div><p class="nota">${esc(T.taxa)}</p>` : falta}</section>
      <section class="parte d-abertos" aria-labelledby="h-dabertos">${cab("h-dabertos", "Contratos abertos", !!(abertos || cme))}${abertos || cme ? `<dl class="tres">${abertos ? `<div><dt>Binance</dt><dd>${num(abertos.valor)}</dd><small>bitcoins, em ${dataBR(tDe(abertos.em))}</small></div>` : ""}${cme ? `<div><dt>Bolsa de Chicago (CME)</dt><dd>${num(cme.abertos.at(-1))}</dd><small>bitcoins, em ${dataBR(tDe(cme.em))}</small></div>` : ""}</dl>
        ${k.parte == null ? "" : `<p>Somados, equivalem a ${num(k.parte, 1)}% de todos os bitcoins que existem.</p>`}${cme && cme.opcoes > 0 ? `<p class="so-av2">As opções de Chicago equivalem a mais ${num(cme.opcoes)} bitcoins em contratos futuros. A CFTC converte cada opção pelo quanto ela acompanha o preço.</p>` : ""}<div data-g="abertos"></div><p class="nota">${esc(T.abertos)}</p>` : falta}</section>
      <section class="parte d-lados" aria-labelledby="h-dlados">${cab("h-dlados", "Quem está de cada lado em Chicago", false)}${cme ? `<div class="rol" tabindex="0" role="region" aria-label="Posições por grupo">${raiz.ComumPorMercado.tabela(["Grupo", "Comprado", "Vendido", "Saldo"], grupos.map((g) => { const x = cme.lados[g]; return [T.grupos[g][0], num(x.comprado), num(x.vendido), `${x.comprado > x.vendido ? "+" : ""}${sinal(x.comprado - x.vendido)}`]; }))}</div>
        <p>${esc(T.lados)}</p><p class="nota">Em bitcoins, em ${dataBR(tDe(cme.em))}. ${esc(T.cftc)} <a href="https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm" rel="noopener">CFTC</a>.</p>` : falta}</section>
      <section class="parte d-saldo" aria-labelledby="h-dsaldo">${cab("h-dsaldo", "O saldo de cada grupo no tempo", !!cme)}${cme ? `<div class="controles"><div class="seg" role="group" aria-label="Grupo" data-grupo>${grupos.map((g, i) => `<button type="button" data-v="${g}"${i > 2 ? ' class="so-av2"' : ""}>${esc(T.grupos[g][1])}</button>`).join("")}</div></div><p data-o="grupo" aria-live="polite"></p><div data-g="saldo"></div><p class="nota">Comprado menos vendido, em bitcoins. Acima de zero, o grupo está mais comprado; abaixo, mais vendido.</p>` : falta}</section>
      <section class="parte d-esperada" aria-labelledby="h-desperada">${cab("h-desperada", "A oscilação que as opções esperam", !!esperada)}${esperada ? `<dl class="tres"><div><dt>Esperada pelas opções</dt><dd>${num(esperada.valor, 0)}%</dd><small>ao ano, em ${dataBR(tDe(esperada.em))}</small></div>${oco == null ? "" : `<div><dt>Ocorrida em 30 dias</dt><dd>${num(oco, 0)}%</dd><small>ao ano, até o mesmo dia</small></div>`}</dl>
        <p>Com essa oscilação, o preço mudaria menos de ${num(esperada.valor / Math.sqrt(365), 1)}% na maioria dos dias, para cima ou para baixo. O valor está ${lugar(esperada.posicao)} do histórico desde 2023.</p><div data-g="esperada"></div>${esperada.semanas > 25 ? `<p class="so-av2">Em ${num(esperada.acima)} de ${num(esperada.semanas)} semanas, os 30 dias seguintes oscilaram menos do que as opções esperavam. Os 30 dias são escolha nossa: a Binance não informa o prazo do índice. As semanas se sobrepõem, então são menos casos do que parecem.</p>` : ""}<p class="nota">${esc(T.esperada)}</p>` : falta}</section>
      <section class="parte d-pesq" aria-labelledby="h-dpesq">${cab("h-dpesq", "O que a pesquisa diz", false)}<div class="pesquisa">${T.pesquisa.map((q) => `<p>${esc(`Nível ${q.nivel} (${k.base.niveis[q.nivel]})`)}: ${esc(q.texto)}</p><p class="nota">${q.refs.map(estudo).join("; ")}.</p>`).join("")}</div></section>
      <section class="parte d-fora" aria-labelledby="h-dfora">${cab("h-dfora", "O que ficou de fora, e por quê", false)}<ul class="lista-fora">${T.fora.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <p class="nota">Taxa, contratos abertos e oscilação esperada da Binance: dados do <a href="https://data.binance.vision/" rel="noopener">Binance Vision</a>, resumidos aqui em médias, sob <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br" rel="noopener">CC BY-NC-SA 4.0</a>. As médias desta sala seguem a mesma licença. A Binance não patrocina nem aprova esta página.</p></section></div>`;
  }
  function ligar(host, k) {
    const e = {grupo: "alavancados"}, g = (n) => host.querySelector(`[data-g="${n}"]`), ano = (x) => String(new Date(x).getUTCFullYear()), desenhos = {};
    const anos = (a, b, w) => { const p = [1, 2, 3, 5].find((n) => (b - a) / (365.25 * DIA) / n <= w / 56) || 5, l = []; for (let y = new Date(a).getUTCFullYear() + 1; Date.UTC(y, 0, 1) <= b; y++) if (y % p === 0 || p === 1) l.push(Date.UTC(y, 0, 1)); return l; };
    const redondas = (a, b) => { const bruto = (b - a) / 4, p0 = 10 ** Math.floor(Math.log10(bruto)), p = [1, 2, 2.5, 5, 10].map((x) => x * p0).find((x) => x >= bruto), l = []; for (let v = Math.ceil(a / p) * p; v <= b; v += p) l.push(v === 0 ? 0 : v); return l; };
    const mil = (v) => Math.abs(v) >= 1000 ? `${sinal(v / 1000, v % 1000 ? 1 : 0)} mil` : sinal(v), zero = (pts) => ({id: "zero", nome: "", curto: "", cor: "--eixo", traco: "4 4", largura: 1, pts: [[pts[0][0], 0], [pts.at(-1)[0], 0]]});
    const criarEm = (n, op, fala) => { if (!g(n)) return; g(n).classList.add("graf-mina"); desenhos[n] = criar(g(n), op, fala); };
    const eixo = (de) => ({de, ate: k.fim, marcas: anos, fmt: ano});
    criarEm("taxa", () => ({x: eixo(k.pTaxa[0][0]), y: {log: false, fmt: (v) => `${sinal(v)}%`, marcas: redondas}, guia: k.pTaxa, linhas: [zero(k.pTaxa), {id: "t", nome: "Taxa ao ano", curto: "Taxa", cor: "--marca", corTexto: "--l1", largura: 2.2, pts: k.pTaxa}],
      ler: (x, l) => ({titulo: mes(x), linhas: l.filter(([q]) => q.id === "t").map(([, v]) => ["Taxa ao ano", `${sinal(v, 1)}%`])})}), () => "Média mensal da taxa dos contratos perpétuos de bitcoin na Binance, em % ao ano, desde 2020. Use as setas para ler.");
    criarEm("abertos", () => { const l = [k.pAbertos && {id: "b", nome: "Binance", curto: "Binance", cor: "--marca", corTexto: "--l1", largura: 2.4, pts: k.pAbertos}, k.pCme && {id: "c", nome: "Chicago", curto: "CME", cor: "--l2", largura: 2, traco: "7 4", pts: k.pCme}].filter(Boolean);
      return {x: eixo(Math.min(...l.map((q) => q.pts[0][0]))), y: {log: false, min: 0, fmt: mil, marcas: redondas}, guia: l.find((q) => q.id === "c") ? k.pCme : k.pAbertos, linhas: l, ler: (x, q) => ({titulo: `Semana de ${dataBR(x)}`, linhas: q.map(([n, v]) => [n.nome, `${num(v)} bitcoins`])})}; }, () => "Contratos abertos de bitcoin, em bitcoins, na Binance e na bolsa de Chicago, por semana. Use as setas para ler.");
    criarEm("saldo", () => { const p = k.saldos[e.grupo], n = k.T.grupos[e.grupo]; return {x: eixo(p[0][0]), y: {log: false, fmt: mil, marcas: redondas}, guia: p, linhas: [zero(p), {id: "s", nome: n[1], curto: n[1], cor: "--marca", corTexto: "--l1", largura: 2.2, pts: p}],
      ler: (x, l) => ({titulo: dataBR(x), linhas: l.filter(([q]) => q.id === "s").map(([, v]) => ["Saldo", `${sinal(v)} bitcoins`])})}; }, () => `Saldo de ${k.T.grupos[e.grupo][0]} na bolsa de Chicago, em bitcoins, por semana, desde 2018. Use as setas para ler.`);
    criarEm("esperada", () => ({x: eixo(k.pEsp[0][0]), y: {log: false, min: 0, fmt: (v) => `${num(v)}%`, marcas: redondas}, guia: k.pEsp, linhas: [{id: "e", nome: "Esperada", curto: "Esperada", cor: "--marca", corTexto: "--l1", largura: 2.4, pts: k.pEsp}, {id: "o", nome: "Ocorrida", curto: "Ocorrida", cor: "--l2", largura: 1.8, traco: "7 4", pts: k.pOco}],
      ler: (x, l) => ({titulo: dataBR(x), linhas: l.map(([q, v]) => [q.nome, `${num(v, 0)}% ao ano`])})}), () => "Oscilação esperada pelas opções da Binance e a ocorrida nos 30 dias anteriores, em % ao ano, por semana, desde 2023. Use as setas para ler.");
    const escrever = () => { if (!k.cme) return; const v = k.saldos[e.grupo].at(-1)[1], n = k.T.grupos[e.grupo];
      host.querySelectorAll("[data-grupo] button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === e.grupo)));
      host.querySelector('[data-o="grupo"]').textContent = `${n[0]}: ${n[2]} O saldo é de ${sinal(v)} bitcoins${v ? `, mais ${v > 0 ? "comprado" : "vendido"}` : ""}.`; };
    const pintar = () => Object.values(desenhos).forEach((f) => f());
    escrever(); pintar();
    host.addEventListener("click", (ev) => { const b = ev.target.closest("[data-grupo] button"); if (b) { e.grupo = b.dataset.v; escrever(); desenhos.saldo(); } });
    return (modo) => { const b = k.cme && host.querySelector(`[data-grupo] [data-v="${e.grupo}"]`); if (modo === "iniciante" && b && b.classList.contains("so-av2")) { e.grupo = "alavancados"; escrever(); } pintar(); };
  }
  raiz.SalaDeDerivativos = {montar, html, ligar, ficha: () => null, resumo, fraseTaxa};
})(this);
