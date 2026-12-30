/* Sala Mercado em volta: o bitcoin ao lado de bolsa, ouro, dólar e juros. As correlações vêm prontas da coleta (scripts/terminal/volta.py);
   aqui se escreve, se desenha e se põe cada mercado no mesmo ponto de partida. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado, {DIA, tDe, marcasLog} = raiz.ContasPorMercado, {num, dataBR, mesAno, lista} = raiz.CartoesPorMercado, {criar} = raiz.LinhasDoTerminal;
  const SEMANA = 7 * DIA, NB = "\u00a0", INICIAIS = 4, sinal = (x, casas) => { const y = num(Math.abs(x), casas); return `${/^[0,]+$/.test(y) ? "" : x < 0 ? "−" : ""}${y}`; }, comMais = (x, casas) => (x > 0 && !/^[0,]+$/.test(num(x, casas)) ? "+" : "") + sinal(x, casas);
  const PRECO = "bitcoin", CORES = {bitcoin: ["--marca", "--l1", ""], nasdaq: ["--l2", "--l2", ""], ouro: ["--l3", "--l3", "7 4"], dolar: ["--txt-2", "--txt-2", "2 3"]};
  const JANELAS = {1: "12 meses", 5: "5 anos", 0: "Desde 2014"};

  // -1, 0 ou 1: em que direção, ou nenhuma que se separe do acaso
  const lado = (r, limiar) => r > limiar ? 1 : r < -limiar ? -1 : 0;
  // o tamanho vem antes da direção: 0,29 passa da faixa do acaso, mas é pouco
  const leitura = (r, limiar) => { const l = lado(r, limiar), a = Math.abs(r); return !l ? "Sem relação clara" : `Relação ${a < 0.5 ? "fraca" : a < 0.7 ? "média" : "estreita"}, ${l > 0 ? "mesma direção" : "direção contrária"}`; };

  function resumo(v, nomes) {
    const l = Object.entries(v.mercados).filter(([k]) => !nomes || nomes[k]), com = l.filter(([, x]) => lado(x.correlacao, v.limiar)), n = (k) => nomes ? nomes[k][0] : k;
    if (!l.length) return "Nenhum mercado veio nesta coleta.";
    const quando = `Nas últimas ${num(v.janela)} semanas`, passou = "da faixa do acaso na comparação com o bitcoin";
    if (l.length === 1) return `${quando}, ${n(l[0][0])} ${com.length ? "passou" : "não passou"} ${passou}.`;
    // com várias comparações, uma ou duas passarem por acaso é comum
    return com.length ? `${quando}, ${num(com.length)} de ${num(l.length)} mercados ${com.length === 1 ? "passou" : "passaram"} ${passou}: ${lista(com.map(([k, x]) => `${n(k)} (${leitura(x.correlacao, v.limiar).replace("Relação", "relação")})`))}.${com.length < 3 && l.length > 4 ? ` Em ${num(l.length)} comparações, ${com.length === 1 ? "uma passar" : "duas passarem"} por acaso não é raro.` : ""}` : `${quando}, nenhum dos ${num(l.length)} mercados passou ${passou}.`;
  }

  function montar(t, base, d) {
    if (!d.volta) return null;
    const v = d.volta, T = t.volta, de = tDe(v.de), ids = Object.keys(T.mercados).filter((k) => v.mercados[k]), com = (l) => l.map((x, i) => [de + i * SEMANA, x]).filter((q) => q[1] != null);
    if (!ids.length) return null;
    return {sala: "volta", v, T, base, refs: t.refs, fichas: {}, ids, faltam: Object.keys(T.mercados).filter((k) => !v.mercados[k]), fim: tDe(v.ate), de, correl: Object.fromEntries(ids.map((k) => [k, com(v.mercados[k].serie)])),
      precos: Object.fromEntries(Object.entries(v.precos).map(([k, l]) => [k, com(l)]))};
  }

  // todas as linhas em 100 na mesma sexta-feira: a primeira da janela em que todas têm valor
  function partida(precos, fim, anos) {
    const ids = Object.keys(precos), mapas = ids.map((k) => new Map(precos[k])), corte = anos ? fim - anos * 364 * DIA : -Infinity;
    const inicio = precos[PRECO].map((q) => q[0]).find((x) => x >= corte && mapas.every((m) => m.has(x)));
    return {inicio, linhas: Object.fromEntries(ids.map((k, i) => { const b = mapas[i].get(inicio), pts = precos[k].filter((q) => q[0] >= inicio).map(([x, y]) => [x, y / b * 100]); let topo = 0, queda = 0;
      pts.forEach(([, y]) => { topo = Math.max(topo, y); queda = Math.min(queda, y / topo - 1); }); return [k, {pts, ganho: pts.at(-1)[1] - 100, queda: queda * 100}]; }))};
  }

  const x100 = (r) => ((r + 1) * 50).toFixed(1);
  function mercado(k, id) {
    const x = k.v.mercados[id], [nome, , oque] = k.T.mercados[id], atrasado = tDe(x.em) < k.fim ? ` Último dado: ${dataBR(tDe(x.em))}.` : "";
    return `<li class="merc${k.ids.indexOf(id) >= INICIAIS ? " so-av2" : ""}"><div><b>${esc(nome)}</b><small>${esc(oque)}${atrasado}</small></div>
      <div class="diz-merc"><strong>${leitura(x.correlacao, k.v.limiar)}</strong><small>${num(x.juntas)} de ${num(x.semanas)} semanas para o mesmo lado</small></div>
      <div class="escala" role="img" aria-label="Correlação de ${sinal(x.correlacao, 2)}, de −1 a 1. Desde 2014, foi de ${sinal(x.menor, 2)} a ${sinal(x.maior, 2)}."><i class="faixa0" style="left:${x100(-k.v.limiar)}%;width:${(k.v.limiar * 100).toFixed(1)}%"></i><i class="passou" style="left:${x100(x.menor)}%;width:${((x.maior - x.menor) * 50).toFixed(1)}%"></i><i class="agora-m" style="left:${x100(x.correlacao)}%"></i></div><span class="num-merc">${sinal(x.correlacao, 2)}</span></li>`;
  }
  // o prazo é conferido também aqui: com a coleta parada, o número envelhece na página
  const FOLGA = 3, emDia = (x) => Date.now() - tDe(x.em) <= (x.prazo + FOLGA) * DIA;
  const UNIDADE = (v) => `${sinal(v, 2)}%`;
  function quadro(k) {
    const l = Object.keys(k.T.quadro).filter((q) => k.v.quadro[q] && emDia(k.v.quadro[q])), mensal = new Set(["inflacao_eua", "m2", "ipca"]);
    if (!l.length) return "<p>Estes números não vieram nesta coleta.</p>";
    return raiz.ComumPorMercado.tabela(["Número", "Agora", "Um ano antes", "Dado de"], l.map((q) => { const x = k.v.quadro[q]; return [k.T.quadro[q], UNIDADE(x.valor), x.ha_um_ano == null ? "–" : UNIDADE(x.ha_um_ano), mensal.has(q) ? mesAno(tDe(x.em)) : dataBR(tDe(x.em))]; }));
  }

  function html(k) {
    const {T, v} = k, estudo = (id) => { const x = k.refs[id]; return `${esc(x.texto)}, ${x.doi ? `<a href="https://doi.org/${esc(x.doi)}" rel="noopener">DOI ${esc(x.doi)}</a>` : `<a href="${esc(x.url)}" rel="noopener">página do texto</a>`}`; }, m = v.dinheiro, e = v.cripto.ether, p = v.cripto.parte && emDia(v.cripto.parte) ? v.cripto.parte : null;
    const cab = (id, titulo, amplia = true) => `<div class="tit"><h2 id="${id}">${titulo}</h2>${amplia ? '<button type="button" class="ampliar">Ampliar</button>' : ""}</div>`;
    const seg = (nome, rotulo, l, atual) => `<div class="seg" role="group" aria-label="${rotulo}" data-volta="${nome}">${l.map(([a, b, c]) => `<button type="button" data-v="${a}" aria-pressed="${String(a) === String(atual)}"${c ? ` class="${c}"` : ""}>${b}</button>`).join("")}</div>`;
    const forte = (r, lim) => Math.abs(r) > lim;
    return `<header class="cab-sala"><h2>${esc(T.pergunta)}</h2><p>${esc(T.apresenta)}</p><p>${esc(resumo(v, T.mercados))}${k.ids.length > INICIAIS ? `<span class="so-ini"> Neste modo aparecem ${INICIAIS} deles; no Avançado, todos.</span>` : ""}</p></header><div class="grade-volta">
      <section class="parte v-juntos" aria-labelledby="h-vjuntos">${cab("h-vjuntos", "Andam junto?")}<ul class="mercs">${k.ids.map((id) => mercado(k, id)).join("")}</ul>
        <p class="chave" aria-hidden="true"><span><i class="k-agora"></i>últimas ${num(v.janela)} semanas</span><span><i class="k-passou"></i>do menor ao maior desde 2014</span><span><i class="k-faixa"></i>não se separa do acaso</span></p>
        <p class="nota">${esc(T.como)} <span class="so-av2">${esc(T.limite)} A faixa do meio fica entre −${num(v.limiar, 2)} e ${num(v.limiar, 2)}; em uma comparação só, o acaso passa dela em cerca de uma de cada 20 vezes.</span>${k.faltam.length ? ` Não vieram nesta coleta: ${esc(lista(k.faltam.map((q) => T.mercados[q][0])))}.` : ""} Semanas fechadas na sexta-feira, até ${dataBR(k.fim)}.</p></section>
      <section class="parte v-tempo" aria-labelledby="h-vtempo">${cab("h-vtempo", "Como isso mudou")}<div class="controles">${seg("mercado", "Mercado", k.ids.map((id, i) => [id, esc(T.mercados[id][1]), i >= INICIAIS ? "so-av2" : ""]), k.ids[0])}</div><p data-o="tempo" aria-live="polite"></p><div data-g="tempo"></div><p class="nota">Correlação com o bitcoin nas ${num(v.janela)} semanas anteriores a cada data. Entre os tracejados, não se separa do acaso.</p></section>
      ${Object.keys(k.precos).length > 1 ? `<section class="parte v-partida" aria-labelledby="h-vpartida">${cab("h-vpartida", "Do mesmo ponto de partida")}<div class="controles">${seg("anos", "Período", [[1, JANELAS[1]], [5, JANELAS[5]], [0, JANELAS[0]]], 5)}</div><div data-g="partida"></div><div data-o="partida" aria-live="polite"></div><p class="nota">${esc(T.partida)} Em dólares, sem dividendos, custos nem inflação. Escala logarítmica.</p></section>` : ""}
      <section class="parte v-quadro" aria-labelledby="h-vquadro">${cab("h-vquadro", "Juro, inflação e dinheiro", false)}<div class="rol" tabindex="0" role="region" aria-label="Juro, inflação e dinheiro">${quadro(k)}</div><p class="nota">${esc(T.quadro_como)} Dado vencido não aparece.</p></section>
      ${m ? `<section class="parte v-m2" aria-labelledby="h-vm2">${cab("h-vm2", esc(T.dinheiro[0]), false)}<p>${esc(T.dinheiro[1])}</p><dl class="tres"><div><dt>Comparando os níveis</dt><dd>${sinal(m.niveis, 2)}</dd><small>o tamanho do M2 e o preço, mês a mês</small></div><div><dt>Comparando as mudanças</dt><dd>${sinal(m.mudancas, 2)}</dd><small>de um mês para o outro</small></div></dl>
        <p>${forte(m.mudancas, m.limiar) ? "Nas mudanças, a relação se separa do acaso, mas isso não diz qual dos dois move o outro." : `Nas mudanças, a relação não se separa do acaso${forte(m.niveis, m.limiar) ? ": a semelhança do gráfico vem quase toda de os dois terem crescido no mesmo período" : ""}.`}</p><p class="nota">${num(m.meses)} meses, até ${mesAno(tDe(m.ate))}. Só o M2 dos EUA, no mesmo mês; efeitos com atraso de alguns meses não foram testados aqui.</p></section>` : ""}
      ${e || p ? `<section class="parte v-cripto" aria-labelledby="h-vcripto">${cab("h-vcripto", "Dentro das criptomoedas", !!e)}${p ? `<p class="grande"><strong>${num(p.valor, 1)}%</strong> do valor de todas as criptomoedas era de bitcoins, em ${dataBR(tDe(p.em))}.</p>` : ""}${e ? `<p>Um ether valia ${num(e.valor, 4)} bitcoin em ${dataBR(tDe(e.em))}. O maior valor da série foi ${num(e.maior, 4)}, em ${dataBR(tDe(e.maior_em))}.</p><div data-g="ether"></div>` : ""}<p class="nota">${e ? esc(T.ether) : ""} ${p ? `A parte do bitcoin vem da CoinPaprika e só é guardada aqui desde ${dataBR(tDe(p.desde))}: cada site conta um conjunto de moedas, e os números diferem.` : ""}</p></section>` : ""}
      <section class="parte v-pesq" aria-labelledby="h-vpesq">${cab("h-vpesq", "O que a pesquisa diz", false)}<div class="pesquisa">${T.pesquisa.map((q) => `<p>${esc(q.nivel === "controverso" ? `Controverso (${k.base.niveis.controverso})` : `Nível ${q.nivel} (${k.base.niveis[q.nivel]})`)}: ${esc(q.texto)}</p><p class="nota">${q.refs.map(estudo).join("; ")}.</p>`).join("")}</div><p class="nota">Preços: Yahoo Finance, e Bitview para o bitcoin. Juros e dinheiro: Tesouro dos EUA, Federal Reserve, Fed de Nova York, BLS e Banco Central do Brasil, pela coleta de <a href="../mercados/">Mercados e ciclos</a>.</p></section></div>`;
  }

  function ligar(host, k) {
    const e = {mercado: k.ids[0], anos: 5}, g = (n) => host.querySelector(`[data-g="${n}"]`), o = (n) => host.querySelector(`[data-o="${n}"]`), {T, v} = k, desenhos = [];
    const ano = (x) => String(new Date(x).getUTCFullYear()), MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    const anos = (a, b, w) => { const p = [1, 2, 3, 5].find((n) => (b - a) / (365.25 * DIA) / n <= w / 56) || 5, l = []; for (let y = new Date(a).getUTCFullYear() + 1; Date.UTC(y, 0, 1) <= b; y++) if (y % p === 0 || p === 1) l.push(Date.UTC(y, 0, 1)); return l; };
    const meses = (a, b, w) => { const l = [], x = new Date(a); for (let i = x.getUTCMonth() + 1; ; i += w < 420 ? 4 : 2) { const q = Date.UTC(x.getUTCFullYear(), i, 1); if (q > b) return l; l.push(q); } };
    const criarEm = (n, op, d) => { const el = g(n); if (!el) return; el.classList.add("graf-mina"); desenhos.push([n, criar(el, op, d)]); };
    const reta = (y, id) => ({id, nome: "", curto: "", cor: "--eixo", traco: "4 4", largura: 1, pts: [[k.correl[e.mercado][0][0], y], [k.fim, y]]});
    criarEm("tempo", () => { const pts = k.correl[e.mercado]; return {x: {de: pts[0][0], ate: k.fim, marcas: anos, fmt: ano}, y: {log: false, min: -1, max: 1, fmt: (x) => sinal(x, 1), marcas: () => [-1, -0.5, 0, 0.5, 1]}, guia: pts,
      linhas: [reta(v.limiar, "a"), reta(-v.limiar, "b"), {id: "r", nome: T.mercados[e.mercado][1], curto: T.mercados[e.mercado][1], cor: "--marca", corTexto: "--l1", largura: 2.4, pts}],
      ler: (x, l) => ({titulo: `Um ano até ${dataBR(x)}`, linhas: l.filter(([q]) => q.id === "r").map(([, y]) => ["Correlação", sinal(y, 2)])})}; },
      () => `Correlação entre o bitcoin e ${T.mercados[e.mercado][0]} em 52 semanas, de −1 a 1, desde 2014. Agora, ${sinal(v.mercados[e.mercado].correlacao, 2)}. Use as setas para ler.`);
    let conta = null;
    const nome = (id, i) => id === PRECO ? "Bitcoin" : T.mercados[id][i];
    criarEm("partida", () => { const ids = Object.keys(conta.linhas), curto = e.anos === 1; return {x: {de: conta.inicio, ate: k.fim, marcas: curto ? meses : anos, fmt: curto ? (x) => MES[new Date(x).getUTCMonth()] : ano}, y: {log: true, fmt: (x) => num(x, x < 10 && x % 1 ? 1 : 0), marcas: (a, b) => { const m = marcasLog(a, b, 6); return m.length > 9 ? m.filter((x) => Math.abs(Math.log10(x) % 1) < 1e-9) : m; }}, guia: conta.linhas[PRECO].pts,
      linhas: ids.map((id) => ({id, nome: nome(id, 0), curto: nome(id, 1), cor: CORES[id][0], corTexto: CORES[id][1], traco: CORES[id][2], largura: id === PRECO ? 2.6 : 1.9, pts: conta.linhas[id].pts})),
      ler: (x, l) => ({titulo: dataBR(x), linhas: l.map(([q, y]) => [q.nome, num(y, 0)])})}; },
      () => `Bitcoin, ${lista(Object.keys(conta.linhas).filter((x) => x !== PRECO).map((x) => nome(x, 0)))}, todos em 100 em ${dataBR(conta.inicio)}. Use as setas para ler.`);
    const eth = v.cripto.ether && v.cripto.ether.serie.map(([a, b]) => [tDe(a), b]);
    criarEm("ether", () => ({x: {de: eth[0][0], ate: eth.at(-1)[0], marcas: anos, fmt: ano}, y: {log: false, min: 0, fmt: (x) => num(x, 2), marcas: (a, b) => [0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.14].filter((x) => x <= b)}, guia: eth, linhas: [{id: "eth", nome: "Ether", curto: "Ether", cor: "--marca", corTexto: "--l1", largura: 2.2, pts: eth}],
      ler: (x, l) => ({titulo: dataBR(x), linhas: l.map(([, y]) => ["1 ether", `${num(y, 4)}${NB}bitcoin`])})}), () => "Preço do ether em bitcoins, por semana. Use as setas para ler.");
    const escrever = () => {
      const m = v.mercados[e.mercado]; host.querySelectorAll("[data-volta]").forEach((s) => s.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(e[s.dataset.volta])))));
      o("tempo").textContent = `${T.mercados[e.mercado][0]}: desde 2014, a relação com o bitcoin passou da faixa do acaso, na mesma direção, em ${num(m.tempo_acima)}% das semanas e, na direção contrária, em ${num(m.tempo_abaixo)}%.`;
      if (g("partida")) { conta = partida(k.precos, k.fim, e.anos); o("partida").innerHTML = raiz.ComumPorMercado.tabela(["Mercado", "No período", "Maior queda, por semana"], Object.entries(conta.linhas).map(([id, x]) => [nome(id, 0), `${comMais(x.ganho, 0)}%`, `${sinal(x.queda, 0)}%`])); }
    };
    const pintar = (so) => desenhos.forEach(([n, f]) => { if (!so || n === so) f(); });
    escrever(); pintar();
    host.addEventListener("click", (ev) => { const b = ev.target.closest("button"), s = b && b.closest("[data-volta]"); if (!s) return; const n = s.dataset.volta; e[n] = n === "anos" ? +b.dataset.v : b.dataset.v; escrever(); pintar(n === "anos" ? "partida" : "tempo"); });
    return (modo) => { if (modo === "iniciante" && k.ids.indexOf(e.mercado) >= INICIAIS) { e.mercado = k.ids[0]; escrever(); } pintar(); };
  }
  raiz.SalaDeMercado = {montar, html, ligar, ficha: () => null, resumo, partida, lado, leitura};
})(this);
