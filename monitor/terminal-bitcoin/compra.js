/* Sala Quem compra: moedas por tamanho de endereço e por tempo parado (contas prontas em scripts/terminal/compra.py) e bitcoins em
   caixa segundo documentos da SEC, copiados à mão em documentos.json. Documento vencido não aparece, mesmo com a coleta parada. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado, {DIA, tDe} = raiz.ContasPorMercado, {num, dataBR} = raiz.CartoesPorMercado, {criar} = raiz.LinhasDoTerminal;
  const SEMANA = 7 * DIA, NB = "\u00a0", FOLGA = 3, com = (x) => num(Math.abs(x)), sinal = (x) => x == null ? "–" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${com(x)}`, emDia = (em, prazo) => Date.now() - tDe(em) <= (prazo + FOLGA) * DIA;

  // a faixa que mais ganhou e a que mais perdeu em 30 dias
  function extremos(m) {
    const l = Object.entries(m.faixas).filter(([, x]) => x.mudou[30] != null).sort((a, b) => b[1].mudou[30] - a[1].mudou[30]);
    return l.length > 1 && l[0][1].mudou[30] > 0 && l.at(-1)[1].mudou[30] < 0 ? [l[0], l.at(-1)] : null;
  }
  function resumo(m, t) {
    const x = extremos(m), n = (k) => t.faixas[k][1];
    return x ? `Em 30 dias, os endereços ${n(x[0][0])} passaram a somar ${com(x[0][1].mudou[30])} moedas a mais, e os ${n(x[1][0])}, ${com(x[1][1].mudou[30])} a menos. Parte disso pode ser só endereço que mudou de faixa.` : `Existem ${num(m.total)} bitcoins, guardados em endereços de todos os tamanhos.`;
  }
  function montar(t, base, d) {
    if (!d.compra) return null;
    const m = d.compra, T = t.compra, de = tDe(m.de), pts = (l) => l.map((y, i) => [de + i * SEMANA, y]).filter((q) => q[1] != null), ids = Object.keys(T.faixas).filter((k) => m.faixas[k]), D = m.documentos;
    return {sala: "compra", m, T, base, refs: t.refs, fichas: {}, ids, fim: tDe(d.ultimo_dia), preco: d.preco, partes: Object.fromEntries(ids.map((k) => [k, pts(m.faixas[k].serie)])), recentes: pts(m.recentes.serie),
      empresa: D.empresa && emDia(D.empresa.em, D.empresa.prazo) ? D.empresa : null, fundo: m.fundo && emDia(m.fundo.em, m.fundo.prazo) ? {...m.fundo, pts: m.fundo.serie.map(([dia, q]) => [tDe(dia), q])} : null, fundos: D.fundos && emDia(D.fundos.ate, D.fundos.prazo) ? D.fundos : null};
  }

  function faixas(k) {
    const teto = Math.max(...k.ids.map((id) => k.m.faixas[id].parte));
    return `<ul class="faixas">${k.ids.map((id) => { const x = k.m.faixas[id]; return `<li><b>${esc(k.T.faixas[id][0])}</b><span class="barra-f" aria-hidden="true"><i style="width:${(x.parte / teto * 100).toFixed(1)}%"></i></span><strong>${num(x.parte, 1)}%</strong>
      <span class="mud"><span>${sinal(x.mudou[30])}</span> <small>em 30 dias</small></span><span class="mud so-av2"><span>${sinal(x.mudou[365])}</span> <small>em 1 ano</small></span></li>`; }).join("")}</ul>`;
  }
  // abre o formulário no GitHub; a página não guarda chave nem dispara nada
  const botao = (rotina, oQue) => `<p><a class="atualiza" href="https://github.com/nilsonjacobcosta/market-lab/actions/workflows/${rotina}" target="_blank" rel="noopener" title="Abre o formulário no GitHub (só o administrador consegue rodar)">Atualizar ${oQue}<span class="sr"> (abre o formulário no GitHub; só o administrador consegue rodar)</span></a></p>`;
  function empresa(k) {
    const e = k.empresa, tabela = raiz.ComumPorMercado.tabela; if (!e) return `<p>${esc(k.T.vencido)}</p>${botao("sec-strategy.yml", "números da empresa")}`;
    const l = [...e.fins_de_ano, [e.em, e.bitcoins]].map(([dia, q], i, v) => [dataBR(tDe(dia)), num(q), i ? sinal(q - v[i - 1][1]) : "–"]).slice(1).reverse(), dif = e.preco_contra_custo, perto = Math.abs(dif) < 0.5;
    return `<p class="grande"><strong>${num(e.bitcoins)}</strong> bitcoins em ${dataBR(tDe(e.em))}, ou ${num(e.bitcoins / k.m.total * 100, 1)}% de todos os que existem.</p>
      <p>Ela pagou em média US$${NB}${num(e.custo_medio)} por bitcoin. O preço está ${perto ? "praticamente igual a isso" : `${num(Math.abs(dif), 0)}% ${dif < 0 ? "abaixo" : "acima"} disso`}.</p>${tabela(["Data", "Bitcoins", "Desde a anterior"], l)}
      <p class="nota">Documentos da empresa na SEC: <a href="${esc(e.url)}" rel="noopener">${dataBR(tDe(e.em))}</a> e <a href="${esc(e.url_fins_de_ano)}" rel="noopener">fins de ano</a>. ${esc(k.T.empresa)}</p>${botao("sec-strategy.yml", "números da empresa")}`;
  }
  // o fundo que tem número diário; a comparação com o fim do ano usa o documento da SEC
  function fundo(k) {
    const f = k.fundo; if (!f) return `<p>O número diário não veio ou passou do prazo nesta coleta.</p>`;
    const oficial = (k.fundos ? k.fundos.itens : []).find((x) => x.nome === f.nome), de = (rotulo, q) => `${rotulo}: ${f.bitcoins === q ? "a mesma quantidade" : `${com(f.bitcoins - q)} ${f.bitcoins < q ? "a menos" : "a mais"} (${num(Math.abs(f.bitcoins / q - 1) * 100, 1)}%)`}`, l = [];
    if (f.mes_antes) l.push(de(`Desde ${dataBR(tDe(f.mes_antes[0]))}`, f.mes_antes[1]));
    if (oficial) l.push(de(`Desde ${dataBR(tDe(k.fundos.de))}`, oficial.antes));
    return `<p class="grande"><strong>${num(f.bitcoins)}</strong> bitcoins em ${dataBR(tDe(f.em))}, ou ${num(f.bitcoins / k.m.total * 100, 1)}% de todos os que existem.</p>${l.map((x) => `<p>${x}.</p>`).join("")}
      <div data-g="fundo"></div><p class="nota">${esc(k.T.fundo)} Fonte: <a href="${esc(f.url)}" rel="noopener">CoinBucha</a>.</p>`;
  }
  function fundos(k) {
    const f = k.fundos; if (!f) return `<p>${esc(k.T.vencido)}</p>${botao("sec-fundos.yml", "números dos fundos")}`;
    return `<p class="retrato"><b>Retrato de ${dataBR(tDe(f.ate))}, há ${num(Math.floor((Date.now() - tDe(f.ate)) / DIA))} dias.</b> A situação de hoje pode ser outra.</p>
      <div class="rol" tabindex="0" role="region" aria-label="Bitcoins de cada fundo">${raiz.ComumPorMercado.tabela(["Fundo", dataBR(tDe(f.de)), dataBR(tDe(f.ate)), "Mudança"], f.itens.map((x) => [x.nome, num(x.antes), num(x.agora), sinal(x.agora - x.antes)]))}</div>
      <p class="nota">Relatórios trimestrais na SEC: ${f.itens.map((x) => `<a href="${esc(x.url)}" rel="noopener">${esc(x.nome.replace(/.*\((.+)\)$/, "$1"))}</a>`).join(", ")}. ${esc(k.T.fundos)}</p>${botao("sec-fundos.yml", "números dos fundos")}`;
  }
  function html(k) {
    const {T, m} = k, r = m.recentes, estudo = (id) => { const x = k.refs[id]; return `${esc(x.texto)}, <a href="https://doi.org/${esc(x.doi)}" rel="noopener">DOI ${esc(x.doi)}</a>`; };
    const cab = (id, titulo, amplia) => `<div class="tit"><h2 id="${id}">${titulo}</h2>${amplia ? '<button type="button" class="ampliar">Ampliar</button>' : ""}</div>`;
    return `<header class="cab-sala"><h2>${esc(T.pergunta)}</h2><p>${esc(T.apresenta)}</p><p>${esc(resumo(m, T))}</p></header><div class="grade-volta">
      <section class="parte c-faixas" aria-labelledby="h-cfaixas">${cab("h-cfaixas", "As moedas por tamanho do endereço", false)}${faixas(k)}
        <p class="nota">${esc(T.endereco)} <span class="so-av2">${num(m.enderecos.mais_de_mil)} endereços têm mais de mil bitcoins cada um. Total: ${num(m.total)} bitcoins, até ${dataBR(k.fim)}.</span></p></section>
      <section class="parte c-tempo" aria-labelledby="h-ctempo">${cab("h-ctempo", "Como cada faixa mudou", true)}<div class="controles"><div class="seg" role="group" aria-label="Faixa de saldo" data-compra>${k.ids.map((id) => `<button type="button" data-v="${id}">${esc(T.faixas[id][2])}</button>`).join("")}</div></div>
        <p data-o="faixa" aria-live="polite"></p><div data-g="faixa"></div><p class="nota">Parte de todos os bitcoins que existiam em cada semana, em endereços daquele tamanho.</p></section>
      <section class="parte c-empresa" aria-labelledby="h-cempresa">${cab("h-cempresa", k.empresa ? `Uma empresa: ${esc(k.empresa.nome)}` : "Uma empresa", false)}${empresa(k)}</section>
      <section class="parte c-fundo" aria-labelledby="h-cfundo">${cab("h-cfundo", "O maior fundo dos EUA, dia a dia: IBIT", !!k.fundo)}${fundo(k)}</section>
      <section class="parte c-fundos" aria-labelledby="h-cfundos">${cab("h-cfundos", "Quatro fundos: números oficiais do trimestre", false)}${fundos(k)}</section>
      <section class="parte c-recentes" aria-labelledby="h-crecentes">${cab("h-crecentes", "Moedas que mudaram de lugar há pouco", true)}<p class="grande"><strong>${num(r.parte, 0)}%</strong> das moedas se moveram nos últimos 150 dias.</p><p>${r.mudou[30] == null ? "" : `Em 30 dias, esse grupo ${r.mudou[30] === 0 ? "não mudou" : `${r.mudou[30] < 0 ? "encolheu" : "cresceu"} ${com(r.mudou[30])} moedas`}.`} ${esc(T.recentes)}</p><div data-g="recentes"></div></section>
      <section class="parte c-pesq" aria-labelledby="h-cpesq">${cab("h-cpesq", "O que a pesquisa diz, e o que ficou de fora", false)}<div class="pesquisa">${T.pesquisa.map((q) => `<p>${esc(`Nível ${q.nivel} (${k.base.niveis[q.nivel]})`)}: ${esc(q.texto)}</p><p class="nota">${q.refs.map(estudo).join("; ")}.</p>`).join("")}</div><p>${esc(T.fora)}</p></section></div>`;
  }
  function ligar(host, k) {
    const e = {faixa: k.ids.at(-2)}, g = (n) => host.querySelector(`[data-g="${n}"]`), ano = (x) => String(new Date(x).getUTCFullYear()), desenhos = {};
    const anos = (a, b, w) => { const p = [1, 2, 3, 5].find((n) => (b - a) / (365.25 * DIA) / n <= w / 56) || 5, l = []; for (let y = new Date(a).getUTCFullYear() + 1; Date.UTC(y, 0, 1) <= b; y++) if (y % p === 0) l.push(Date.UTC(y, 0, 1)); return l; };
    const redondas = (a, b) => { const bruto = (b - a) / 4, p0 = 10 ** Math.floor(Math.log10(bruto)), p = [1, 2, 2.5, 5, 10].map((x) => x * p0).find((x) => x >= bruto), l = []; for (let v = Math.ceil(a / p) * p; v <= b; v += p) l.push(v); return l; };
    const criarEm = (n, pts, nome, fala) => { g(n).classList.add("graf-mina"); desenhos[n] = criar(g(n), () => ({x: {de: pts()[0][0], ate: k.fim, marcas: anos, fmt: ano}, y: {log: false, fmt: (v) => `${num(v, v % 1 ? 1 : 0)}%`, marcas: redondas}, guia: pts(),
      linhas: [{id: n, nome: nome(), curto: nome(), cor: "--marca", corTexto: "--l1", largura: 2.4, pts: pts()}], ler: (x, l) => ({titulo: dataBR(x), linhas: l.map(([, v]) => ["Parte das moedas", `${num(v, 1)}%`])})}), fala); };
    criarEm("faixa", () => k.partes[e.faixa], () => k.T.faixas[e.faixa][2], () => `Parte dos bitcoins em endereços ${k.T.faixas[e.faixa][1]}, por semana, desde 2012. Use as setas para ler.`);
    criarEm("recentes", () => k.recentes, () => "Recentes", () => "Parte dos bitcoins que se moveram nos 150 dias anteriores, por semana, desde 2012. Use as setas para ler.");
    if (k.fundo && k.fundo.pts.length > 1) { const p = k.fundo.pts, curta = (x) => dataBR(x).slice(0, 5); g("fundo").classList.add("graf-mina");
      desenhos.fundo = criar(g("fundo"), () => ({x: {de: p[0][0], ate: p.at(-1)[0], marcas: (a, b, w) => { const n = Math.max(2, Math.floor(w / 90)); return Array.from({length: n}, (_, i) => a + (b - a) * (i + .5) / n); }, fmt: curta}, y: {log: false, fmt: (v) => `${num(v / 1000, v % 1000 ? 1 : 0)} mil`, marcas: redondas}, guia: p,
        linhas: [{id: "f", nome: "IBIT", curto: "IBIT", cor: "--marca", corTexto: "--l1", largura: 2.4, pts: p}], ler: (x, l) => ({titulo: dataBR(x), linhas: l.map(([, v]) => ["Bitcoins", num(v)])})}), () => `Bitcoins do fundo IBIT, de ${dataBR(p[0][0])} a ${dataBR(p.at(-1)[0])}. Use as setas para ler.`); }
    const escrever = () => { const x = k.m.faixas[e.faixa], p = [...k.partes[e.faixa].map((q) => q[1]), x.parte]; host.querySelectorAll("[data-compra] button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === e.faixa)));
      host.querySelector('[data-o="faixa"]').textContent = `Os endereços ${k.T.faixas[e.faixa][1]} guardam ${num(x.parte, 1)}% das moedas. Desde 2012, a parte foi de ${num(Math.min(...p), 1)}% a ${num(Math.max(...p), 1)}%.`; };
    const pintar = () => Object.values(desenhos).forEach((f) => f());
    escrever(); pintar();
    host.addEventListener("click", (ev) => { const b = ev.target.closest("[data-compra] button"); if (b) { e.faixa = b.dataset.v; escrever(); desenhos.faixa(); } });
    return pintar;
  }
  raiz.SalaDeCompra = {montar, html, ligar, ficha: () => null, resumo, extremos};
})(this);
