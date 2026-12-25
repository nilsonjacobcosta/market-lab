// Contas e textos de "Crises no mundo". Rodar: node --test tests/crises.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const MONITOR = path.join(__dirname, "..", "monitor"), ler = (f) => JSON.parse(fs.readFileSync(path.join(MONITOR, f), "utf8"));
const P = require(path.join(MONITOR, "crises/contas.js")), C = require(path.join(MONITOR, "por-mercado/calculos.js"));
const TEXTOS = ler("crises/textos.json"), BASE = ler("por-mercado/paineis.json"), DIA = 864e5, iso = (x) => new Date(x).toISOString().slice(0, 10);
const BOLSAS = TEXTOS.regioes.flatMap((r) => r.bolsas), IDS = BOLSAS.map((b) => b[0]);

/* Dados inventados: toda bolsa vale 100 em toda sexta-feira, menos nos trechos {id: [[de, até, valor], ...]}. "*" vale para as que
   não têm trecho próprio; `param` diz em que data cada série para. */
function dados(trechos = {}, {ate = "2026-12-25", sem = [], anteriores = [], param = {}} = {}) {
  const series = {}, datas = []; for (let x = C.tDe("2000-01-07"); x <= C.tDe(ate); x += 7 * DIA) datas.push(iso(x));
  for (const id of IDS.filter((x) => !sem.includes(x))) {
    const l = trechos[id] || trechos["*"] || [];
    series[id] = {nome: id, fonte: "Fonte inventada", url_fonte: "https://example.org/", status: anteriores.includes(id) ? "anterior" : "ok", pontos: datas.filter((d) => d <= (param[id] || ate)).map((d) => [d, (l.find(([a, b]) => d >= a && d <= b) || [0, 0, 100])[2]])};
  }
  return {gerado_brt: "25/12/2026 20:10", gerado_utc: "2026-12-25T23:10+00:00", series};
}
const montar = (...x) => P.montar(TEXTOS, BASE, dados(...x)), periodo = (r, id) => r.periodos.find((p) => p.id === id), linha = (p, nome) => p.linhas.find((l) => l.nome === nome);
const pontos = (...l) => l.map(([d, v]) => [C.tDe(d), v]), M = (a, m) => a * 12 + m - 1;
function textos(x, onde = "", out = []) {
  if (typeof x === "string") out.push([onde, x]);
  else if (Array.isArray(x)) x.forEach((y, i) => textos(y, `${onde}[${i}]`, out));
  else if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) textos(y, `${onde}.${k}`, out);
  return out;
}

test("uma bolsa: pior de cada mês, topo, pior de todos e volta ao mesmo valor", () => {
  const r = P.noPeriodo(pontos(["2007-01-05", 100], ["2007-01-12", 120], ["2007-01-26", 90], ["2007-03-02", 60], ["2007-03-30", 84], ["2007-04-06", 96], ["2008-02-01", 119], ["2008-02-08", 120], ["2008-03-07", 130]), [M(2007, 1), M(2007, 4)]);
  assert.deepEqual(r.meses, [25, null, 50, 20], "fevereiro não tem fechamento");
  assert.deepEqual([r.pior, iso(r.topo), iso(r.quando), iso(r.volta)], [50, "2007-01-12", "2007-03-02", "2008-02-08"], "a volta pode vir depois do período, e 119 ainda não é 120");
  assert.ok(Math.abs(r.fim - 0.2) < 1e-9 && Math.abs(r.anos - 392 / 365.25) < 1e-9);
});

test("o topo é o do período, e não o de antes nem o de depois; sem dado, não há conta", () => {
  const p = pontos(["2006-12-29", 500], ["2007-01-05", 100], ["2007-02-02", 80], ["2007-12-28", 100], ["2008-01-04", 1000]);
  assert.deepEqual([P.noPeriodo(p, [M(2007, 1), M(2007, 12)]).pior, P.noPeriodo(p, [M(2006, 12), M(2007, 12)]).pior], [20, 84]);
  assert.equal(P.noPeriodo(p, [M(2010, 1), M(2010, 12)]), null);
  assert.equal(P.noPeriodo(p, [M(2007, 1), M(2007, 12)], C.tDe("2007-01-31")).pior, 0, "a data limite para a conta antes da queda");
});

test("a porcentagem é cortada, com folga só para o arredondamento da coleta; as cores seguem o número escrito", () => {
  assert.deepEqual([0.199, 0.1994, 0.1996, 0.2, 0.469996].map(P.corte), [19, 19, 20, 20, 47]);
  assert.deepEqual([0, 9, 10, 19, 20, 39, 40, 59, 60, 99].map(P.faixa), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.equal(TEXTOS.faixas.length, 5);
});

test("tempo por extenso: meses até perto de um ano, e depois anos", () => assert.deepEqual([0.01, 0.5, 0.95, 0.96, 1.04, 2.1, 7.36, 18].map(P.tempo), ["1 mês", "6 meses", "11 meses", "1 ano", "1 ano", "2,1 anos", "7,4 anos", "18 anos"]));

test("os três números: quantas caíram 20%, a queda e a volta da bolsa do meio, e quem não voltou", () => {
  // 12 bolsas caem 40% e voltam em 2009; 10 caem 10%; a da China cai 60% e não volta
  const t = {"*": [["2008-10-03", "2008-12-26", 90]], idx_xangai: [["2008-10-03", "2026-12-25", 40]]};
  IDS.filter((x) => x !== "idx_xangai").slice(0, 12).forEach((id) => { t[id] = [["2008-10-03", "2009-06-26", 60]]; });
  const p = periodo(montar(t), "financeira");
  assert.deepEqual(p.numeros, [["Caíram 20% ou mais", "13 de 23", "bolsas"], ["Metade caiu ao menos", "40%", "no pior momento"], ["Metade voltou ao topo em até", "9 meses", "China ainda não voltou"]]);
  assert.deepEqual([p.linhas[0].nome, p.linhas[0].celulas], ["China", ["China", "60%", "ainda não", "—", "set/2008", "out/2008"]], "a maior queda vem primeiro");
  t.idx_nikkei = t.idx_xangai; assert.equal(periodo(montar(t), "financeira").numeros[2][2], "Japão e China ainda não voltaram");
});

test("metade é a 12ª de 23, e quem caiu exatos 20% conta", () => {
  const cair = (n, v) => Object.fromEntries(IDS.slice(0, n).map((id) => [id, [["2008-10-03", "2009-06-26", v]]])), meio = (n, v) => periodo(montar(cair(n, v)), "financeira").numeros;
  assert.deepEqual([meio(11, 60)[1][1], meio(12, 60)[1][1]], ["0%", "40%"]);
  assert.deepEqual([meio(5, 80)[0][1], meio(5, 80.1)[0][1]], ["5 de 23", "0 de 23"]);
});

test("quando a maioria não voltou, a página diz quantas voltaram, e não um tempo", () => {
  const p = periodo(montar({"*": [["2022-03-04", "2026-12-25", 70]], idx_sp500: [["2022-03-04", "2022-12-30", 70]]}), "juros");
  assert.deepEqual([p.numeros[2], p.resumo[3]], [["Voltaram ao topo", "1 de 23", "até agora"], "menos da metade voltou"]);
});

test("frases das crises: véspera do Lehman, fim de março de 2020 e as maiores quedas", () => {
  const t = {"*": [["2008-09-12", "2008-12-26", 70], ["2020-03-20", "2020-06-26", 75]], idx_sp500: [["2008-09-12", "2008-12-26", 80], ["2020-03-20", "2020-06-26", 75], ["2011-08-05", "2011-12-30", 83]]};
  t.idx_tsx = [["2008-09-12", "2008-09-12", 85], ["2008-09-19", "2008-12-26", 50], ["2020-04-03", "2020-06-26", 60]];   // só passa a americana depois da véspera; em 2020, só em abril
  t.idx_xangai = [["2020-03-20", "2020-06-26", 89], ["2015-07-03", "2016-12-30", 55]];
  t.idx_ibex35 = [...t["*"], ["2011-08-05", "2011-12-30", 55]]; t.idx_ftsemib = [...t["*"], ["2011-08-05", "2011-12-30", 56]];
  t.idx_smi = [...t["*"], ["2001-09-21", "2001-10-26", 60]]; t["*"].push(["2002-10-04", "2003-06-27", 50]); t.idx_aex = [...t["*"].slice(0, 2), ["2003-03-07", "2003-06-27", 40], ["2003-07-04", "2011-01-07", 90]];
  const r = montar(t), f = (id) => periodo(r, id).frase;
  assert.equal(f("internet"), "O pior momento não foi o mesmo para todas: ficou entre jan/2000 e mar/2003. A bolsa da Holanda foi a que mais demorou a voltar ao topo: 7,9 anos.");
  assert.match(f("financeira"), /\(15\/9\/2008\), 20 das outras 22 bolsas já estavam mais abaixo do topo do que a americana\.$/, "China não caiu, e a do Canadá caiu menos");
  assert.match(f("pandemia"), /^No fim de março, 21 das 23 bolsas já tinham caído 20% ou mais\. No ano todo, a que menos caiu foi a da China: 11%\.$/);
  assert.match(f("euro"), /Entre estas 23, as maiores quedas foram as das bolsas da Espanha \(45%\) e da Itália \(44%\)\. A dos EUA caiu 17%\.$/);
  assert.equal(f("china"), "A bolsa da China chegou ao topo em jun/2015 e depois caiu 45%. A dos EUA caiu 0%.");
  assert.match(f("juros"), /23 das 23 bolsas não chegaram a cair 20%\.$/);
});

test("últimos 12 meses: a janela acompanha o dado mais recente e atravessa o ano", () => {
  const t = {idx_ibovespa: [["2026-01-02", "2026-01-30", 200], ["2027-01-08", "2027-01-15", 70]]}, p = periodo(montar(t, {ate: "2027-01-15"}), "agora");
  assert.deepEqual([p.meses[0], p.meses[11], p.anos, p.marcas.map(([m]) => m)], ["fev/2026", "jan/2027", "2026 e 2027", ["fev", "mai", "ago", "nov"]]);
  assert.equal(linha(p, "Brasil").pior, 30, "o topo de janeiro de 2026 já saiu da janela");
  assert.match(p.frase, /^Só uma das 23 bolsas está .*: a do Brasil\. Isso descreve o momento e não diz o que vem depois\.$/);
  assert.deepEqual(p.numeros[2], ["Ainda 20% abaixo", "1 de 23", "em 15/01/2027"]);
});

test("últimos 12 meses: nenhuma e várias; quem caiu e já se recuperou não conta como ainda abaixo", () => {
  assert.match(periodo(montar(), "agora").frase, /^Nenhuma das 23 bolsas está 20% ou mais abaixo do topo/);
  const p = periodo(montar({idx_kospi: [["2026-11-06", "2026-12-25", 55]], idx_taiex: [["2026-11-06", "2026-12-25", 75]], idx_nikkei: [["2026-11-06", "2026-11-27", 75]]}), "agora");
  assert.match(p.frase, /^2 das 23 bolsas estão .*: Coreia do Sul e Taiwan\./);
  assert.deepEqual([p.numeros[0][1], p.numeros[2][1], p.resumo[3], p.anos], ["3 de 23", "2 de 23", "—", "2026"]);
});

test("bolsa sem dado sai das contas com aviso, e a frase que depende dela não aparece", () => {
  const r = montar({}, {sem: ["idx_sp500", "idx_taiex"], anteriores: ["idx_kospi"]}), p = periodo(r, "euro");
  assert.deepEqual(r.avisos, ["Sem o histórico inteiro nesta coleta: EUA e Taiwan. As contas usam as outras 21.", "Com dado de uma coleta anterior: Coreia do Sul."]);
  assert.deepEqual([p.numeros[0][1], p.linhas.length, p.frase, r.fontes.series.length], ["0 de 21", 21, "", 21]);
  const cortada = dados({idx_dax: [["2008-10-03", "2009-06-26", 50]]}); cortada.series.idx_dax.pontos = cortada.series.idx_dax.pontos.filter(([d]) => d >= "2009-01-01");
  assert.match(P.montar(TEXTOS, BASE, cortada).avisos[0], /^Sem o histórico inteiro nesta coleta: Alemanha\./, "com o histórico cortado, a queda sairia menor do que foi");
  const parada = periodo(montar({}, {anteriores: ["idx_kospi"], param: {idx_kospi: "2026-10-30"}}), "agora");
  assert.deepEqual([parada.meses[11], linha(parada, "Coreia do Sul").meses.slice(-3)], ["dez/2026", [0, null, null]], "a janela segue a série mais nova, e o mês sem dado fica vazio");
  assert.match(montar({}, {sem: IDS.slice(0, 12)}).falta, /mais da metade/);
  assert.match(montar({}, {anteriores: IDS}).avisos[0], /^Com dado de uma coleta anterior: 23 bolsas\.$/);
  assert.ok(P.montar(TEXTOS, BASE, {}).falta);
});

test("pergunta rápida: a alta que devolve a queda da bolsa do meio na crise de 2007 a 2009", () => {
  assert.match(montar({"*": [["2008-10-03", "2009-06-26", 44]]}).rapida.explica, /caiu ao menos 56%, e voltar pedia uma alta de ao menos 127%\.$/);
  assert.equal(TEXTOS.rapida.opcoes[TEXTOS.rapida.certa], "100%");
});

test("eixo: janeiros nos períodos longos, trimestres e o ano ao lado nos curtos", () => {
  const r = montar(), f = periodo(r, "financeira"), p = periodo(r, "pandemia");
  assert.deepEqual([f.marcas, f.anos, f.meses.length], [[["2007", 0], ["2008", 12], ["2009", 24]], "", 36]);
  assert.deepEqual([p.marcas, p.anos, p.meses.length], [[["jan", 0], ["abr", 3], ["jul", 6], ["out", 9]], "2020", 12]);
});

test("segunda conta, feita de outro jeito, em preços sorteados", () => {
  let s = 7; const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647, d = dados();
  for (const id of IDS) { let v = 1000; d.series[id].pontos = d.series[id].pontos.map(([x]) => [x, v = Number((v * Math.exp((sorte() - 0.49) * 0.09)).toPrecision(4))]); }
  const r = P.montar(TEXTOS, BASE, d);
  let casos = 0;
  for (const p of r.periodos) for (const [id, nome] of BOLSAS) {
    const cfg = TEXTOS.periodos.find((x) => x.id === p.id), [a, b] = cfg.meses || ["2026-01", "2026-12"], todos = d.series[id].pontos, l = todos.filter(([x]) => x.slice(0, 7) >= a && x.slice(0, 7) <= b);
    const quedas = l.map(([x, v], i) => [x, 1 - v / Math.max(...l.slice(0, i + 1).map((q) => q[1]))]), pior = Math.max(...quedas.map((q) => q[1])), quando = quedas.find((q) => q[1] === pior)[0];
    const topo = Math.max(...l.filter(([x]) => x <= quando).map((q) => q[1])), volta = todos.find(([x, v]) => x > quando && v >= topo), porMes = {};
    quedas.forEach(([x, q]) => { porMes[x.slice(0, 7)] = Math.max(porMes[x.slice(0, 7)] || 0, q); });
    const minha = linha(p, nome), br = (x) => `${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][+x.slice(5, 7) - 1]}/${x.slice(0, 4)}`;
    assert.deepEqual([minha.pior, minha.meses, minha.celulas[2], minha.celulas[5]], [P.corte(pior), Object.keys(porMes).sort().map((m) => P.corte(porMes[m])), volta ? br(volta[0]) : "ainda não", br(quando)], `${p.id} ${nome}`);
    casos++;
  }
  assert.equal(casos, 161);
});

const VETADAS = /(^|[^\p{L}])(vai|vão|deve|devem|sinal|sinais|oportunidade\p{L}*|barat[oa]s?|alvos?|alertas?|cenários?|previs\p{L}*|fortes?|projeç\p{L}*|objetivos?|melhores|top|destaque\p{L}*|descontos?|metas?|compre|venda|recomend\p{L}*)(?=[^\p{L}]|$)/iu;
test("nenhum texto sai com valor quebrado, chave sem preencher ou palavra vetada no site", () => {
  for (const r of [montar(), montar({"*": [["2008-10-03", "2009-06-26", 44], ["2026-10-02", "2026-12-25", 70]]}), montar({}, {sem: ["idx_xangai"]})])
    for (const [onde, s] of textos({...r, texto: null})) { assert.doesNotMatch(s, /undefined|NaN|Infinity|null|\[object|[{}]/, onde); assert.ok(!VETADAS.test(s), `${onde}: ${s}`); }
});
