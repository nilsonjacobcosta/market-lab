// Contas e textos de "Antes e depois da alta do juro". Rodar: node --test tests/alta_do_juro.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const MONITOR = path.join(__dirname, "..", "monitor"), ler = (f) => JSON.parse(fs.readFileSync(path.join(MONITOR, f), "utf8"));
const P = require(path.join(MONITOR, "alta-do-juro/passos.js")), K = require(path.join(MONITOR, "por-mercado/cartoes.js")), C = require(path.join(MONITOR, "por-mercado/calculos.js"));
const TEXTOS = ler("alta-do-juro/textos.json"), BASE = ler("por-mercado/paineis.json"), DIA = 864e5, t = C.tDe, iso = (x) => new Date(x).toISOString().slice(0, 10);
const PAISES = BASE.paineis.filter((p) => TEXTOS.expectativa[p.id]), ESPERA = PAISES.map((p) => TEXTOS.expectativa[p.id].serie);

/* ---------- dados inventados ----------
   Nos três mercados o juro cai em 2005, sobe em 2010, cai em 2012, sobe em 2020, cai em 2022 e volta a subir em 2026, sempre na
   primeira sexta de março (de junho, em 2026). A expectativa anda 1 ponto nas 26 semanas antes de cada virada, na direção
   dela; na Europa, antes do corte de 2012, anda na contrária. A inflação é de 3%, sobe 0,2 ponto por mês até o mês 9 de cada alta
   e depois cai 0,4 por mês até voltar a 2%. A bolsa e a moeda sobem 0,2% por semana, e caem 0,2% nas semanas de juro em alta. */
const VIRADAS = [["2005-03-04", -1], ["2010-03-05", 1], ["2012-03-02", -1], ["2020-03-06", 1], ["2022-03-04", -1], ["2026-06-05", 1]].map(([d, s]) => ({t: t(d), s}));
const FIM = t("2026-12-18"), SEMANA = 7 * DIA;
const sextas = (de) => { const l = []; for (let x = t(de); x <= FIM; x += SEMANA) l.push(x); return l; };
const juroEm = (x) => 5 + VIRADAS.reduce((s, v) => s + (x < v.t ? 0 : v.s * 0.25 * Math.min(4, Math.floor((x - v.t) / (8 * SEMANA)) + 1)), 0);
const subindo = (x) => VIRADAS.some((v) => v.s > 0 && x >= v.t && x <= v.t + 24 * SEMANA);   // da primeira à última das quatro altas
const esperaEm = (contraria) => (x) => 5 + VIRADAS.reduce((s, v) => s + (contraria && iso(v.t) === "2012-03-02" ? -v.s : v.s) * Math.min(1, Math.max(0, (x - (v.t - 27 * SEMANA)) / (26 * SEMANA))), 0);
const mesDe = (x) => new Date(x).getUTCFullYear() * 12 + new Date(x).getUTCMonth();
function inflacaoEm(m) {
  const v = [...VIRADAS].reverse().find((y) => y.s > 0 && mesDe(y.t) <= m), k = v ? m - mesDe(v.t) : null;
  return k == null ? 3 : Math.max(2, 3 + 0.2 * Math.min(k, 9) - 0.4 * Math.max(0, k - 9));
}
function dados({semMes, ate} = {}) {
  const bloco = (nome, pontos) => ({nome, fonte: "Fonte inventada (X)", url_fonte: "https://example.org/", status: "ok", pontos: pontos.filter((p) => !ate || p[0] <= ate)}), series = {};
  const semanal = (de, f) => sextas(de).map((x) => [iso(x), f(x)]);
  let v = 100;
  const preco = sextas("2004-01-02").map((x, i) => { if (i) v *= subindo(x) ? 0.998 : 1.002; return [iso(x), v]; });
  const mensal = []; for (let m = 2000 * 12; m <= 2026 * 12 + 10; m++) if (m !== semMes) mensal.push([iso(Date.UTC(Math.floor(m / 12), m % 12, 1)), inflacaoEm(m)]);
  for (const p of PAISES) {
    series[p.juro.serie] = bloco(p.juro.nome, semanal("2000-01-07", juroEm)); series[p.bolsa.serie] = bloco(p.bolsa.nome, preco); series[p.moeda.serie] = bloco(p.moeda.nome, preco.filter((q) => q[0] >= "2006-03-24")); series[p.inflacao.serie] = bloco(p.inflacao.nome, mensal);
  }
  for (const id of ESPERA) series[id] = bloco(id, semanal("2003-01-03", esperaEm(id === "juros_ea_2a")));
  return {gerado_brt: "24/12/2026 00:12", gerado_utc: "2026-12-24T03:12+00:00", series};
}
const montar = (d) => P.montar(TEXTOS, BASE, d), R = montar(dados()), [ANTES, DURANTE, DEPOIS] = R.passos;
function textos(x, onde = "", out = []) {
  if (typeof x === "string") out.push([onde, x]);
  else if (Array.isArray(x)) x.forEach((y, i) => textos(y, `${onde}[${i}]`, out));
  else if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) if (!["serie", "linha"].includes(k)) textos(y, `${onde}.${k}`, out);
  return out;
}

test("os três passos e o resumo são montados, e nenhum texto sai com valor quebrado", () => {
  assert.deepEqual(R.passos.map((p) => [p.id, p.falta]), [["antes", undefined], ["durante", undefined], ["depois", undefined]]);
  for (const [onde, s] of textos(R)) assert.doesNotMatch(s, /undefined|NaN|Infinity|null|\[object/, onde);
});

/* ---------- antes ---------- */
const doMercado = (passo, id) => passo.mercados.find((m) => m.id === id);
test("antes: conta as viradas em que a expectativa já ia na mesma direção, e diz as exceções", () => {
  assert.equal(ANTES.resposta, "Em 17 das 18 viradas, ela já andava na mesma direção.");
  assert.equal(ANTES.detalhes[0], "No Brasil, 6 de 6; nos EUA, 6 de 6; na zona do euro, 5 de 6.");
  assert.match(doMercado(ANTES, "europa").texto, / Essa linha não andava na direção da virada antes do corte de fev\/2012\.$/, "o BCE decide uma semana antes de o juro novo valer");
  assert.equal(doMercado(ANTES, "eua").texto, TEXTOS.expectativa.eua.o_que_e);
  assert.equal(ANTES.palpite.opcoes[ANTES.palpite.certa], "Já andava na mesma direção");
  assert.equal(ANTES.viradas.filter((v) => v[3] === "não").length, 1);
});

// Sem movimento antes do primeiro passo do banco central nos dados. Na Europa, a expectativa sobe antes do corte de 2012; depois
// dele, essa subida fica contra o último passo, e a alta seguinte só vem em 2020.
test("antes: movimento de meio ponto que não acaba em virada é contado e dito", () => {
  const todos = [[2009, true], [2011, true], [2019, true], [2021, true], [2026, true]], comErro = [[2009, true], [2012, false], [2019, true], [2021, true], [2026, true]];
  assert.deepEqual(ANTES.mercados.map((m) => m.movimentos.map((x) => [new Date(x.ini).getUTCFullYear(), x.virou])), [todos, todos, comErro]);
  assert.equal(ANTES.detalhes[1], "Mas nem todo movimento acaba em virada: em 1 das 15 vezes em que a expectativa andou pelo menos meio ponto contra o último passo do banco central, a virada não veio nos seis meses seguintes.");
  const antes = montar(dados({ate: "2012-04-30"})).passos[0];
  assert.equal(doMercado(antes, "europa").movimentos.length, 1, "o movimento de 2012 ainda não completou seis meses, e não entra na conta");
  assert.equal(antes.detalhes.some((d) => d.includes("nem todo movimento")), false);
});

test("antes: a véspera é o último dado antes da semana da decisão", () => {
  const de = (id) => doMercado(ANTES, id).viradas.find((v) => iso(v.ini).startsWith("2010")).janela.map(iso);
  assert.deepEqual(de("eua"), ["2009-08-28", "2010-02-26"]);
  assert.deepEqual(de("europa"), ["2009-08-21", "2010-02-19"]);
});

test("antes: virada sem meio ano de dados antes dela fica de fora", () => {
  const d = dados(); d.series.juros_eua_2a.pontos = d.series.juros_eua_2a.pontos.filter((p) => p[0] >= "2004-12-01");
  assert.deepEqual(montar(d).passos[0].mercados.map((m) => m.viradas.length), [6, 5, 6]);
});

// Como na coleta: a Selic datada no domingo e a pesquisa, na sexta. O salto da sexta da semana da decisão é reação a ela, e não aviso.
test("antes: o que a expectativa faz na semana da decisão já conta como depois dela", () => {
  const d = dados(), salto = t("2010-03-05"); d.series.juros_br_selic.pontos = d.series.juros_br_selic.pontos.map(([x, v]) => [iso(t(x) + 2 * DIA), v]);
  d.series.juros_br_focus.pontos = sextas("2003-01-03").map((x) => [iso(x), x < salto ? 5 : 6]);
  const m = doMercado(montar(d).passos[0], "brasil");
  assert.deepEqual(m.movimentos.filter((x) => x.ini < t("2011-01-01")), []);
  assert.deepEqual(m.viradas.filter((v) => iso(v.ini).startsWith("2010")).map((v) => [v.de, v.para, v.lado]), [[5, 5, 0]]);
});

test("antes: virada com o último dado velho demais fica de fora", () => {
  const d = dados(), ate = (dia) => { d.series.juros_br_focus.pontos = d.series.juros_br_focus.pontos.filter((p) => p[0] <= dia); return doMercado(montar(d).passos[0], "brasil").viradas.length; };
  assert.deepEqual([ate("2026-05-15"), ate("2026-05-08")], [6, 5], "a virada é na semana de 1º de junho");
});

// A pesquisa inventada diz sempre meio ponto a mais do que a Selic de 52 semanas depois.
test("antes: no Brasil, diz quanto a pesquisa errou em um ano e quanto teria errado quem supusesse juro parado", () => {
  const d = dados(), ANO = 52 * SEMANA, sel = d.series.juros_br_focus;
  sel.pontos = sextas("2003-01-03").map((x) => [iso(x), juroEm(x + ANO) + 0.5]);
  const quem = sextas("2003-01-03").filter((x) => x + ANO + DIA <= FIM), parado = quem.reduce((s, x) => s + Math.abs(juroEm(x) - juroEm(x + ANO)), 0) / quem.length;
  const [brasil, eua, europa] = montar(d).passos[0].mercados;
  assert.ok(Math.abs(brasil.erro[0] - 0.5) < 1e-9 && Math.abs(brasil.erro[1] - parado) < 1e-9, `${brasil.erro} e não 0.5, ${parado}`);
  assert.equal(brasil.acertou, `E a pesquisa acertou? Compare a linha verde com a laranja um ano à direita: em média, a Selic estava a 0,5 pontos percentuais do esperado. Quem supusesse que ela não mudaria teria errado por ${K.num(parado, 1)}.`);
  assert.deepEqual([eua.acertou, europa.acertou], ["", ""], "o juro de 2 anos não diz um valor para uma data");
  sel.pontos = sel.pontos.filter((p) => p[0] >= "2026-01-01");   // menos de um ano de pesquisa: ainda não há o que conferir
  assert.equal(doMercado(montar(d).passos[0], "brasil").acertou, "");
});

test("antes: se o mercado não se antecipa, a resposta do palpite muda", () => {
  const d = dados(); for (const k of ESPERA) d.series[k].pontos = d.series[k].pontos.map(([x, v]) => [x, 10 - v]);
  const p = montar(d).passos[0];
  assert.equal(p.palpite.opcoes[p.palpite.certa], "Andava na direção contrária");
  assert.match(doMercado(p, "eua").texto, / Essa linha não andava na direção da virada antes das altas de mar\/2010, mar\/2020 e jun\/2026 nem dos cortes de mar\/2005, mar\/2012 e mar\/2022\.$/);
});

test("antes: mudança de menos de um décimo de ponto conta como quase parado", () => {
  const d = dados(); for (const k of ESPERA) d.series[k].pontos = d.series[k].pontos.map(([x, v]) => [x, 5 + (v - 5) * 0.09]);
  const p = montar(d).passos[0];
  assert.equal(p.palpite.opcoes[p.palpite.certa], "Quase não saía do lugar");
  assert.equal(p.resposta, "Em 0 das 18 viradas, ela já andava na mesma direção.");
});

/* ---------- durante ---------- */
test("durante: as mesmas contas de Um mercado por vez", () => {
  const d = dados(), cartoes = K.montar(BASE, d).paineis.flatMap((p) => p.cartoes), [bolsa] = DURANTE.vistas;
  PAISES.forEach((p, i) => {
    const faixas = cartoes.find((c) => c.id === p.cartoes.find((x) => x.tema === "bolsa").id).grafico.faixas.slice(0, 2);
    assert.deepEqual(bolsa.grupos[i].altas.map((a) => `${K.pct(a.variacao)} (normal ${K.pct(a.normal)})`), faixas.map((f) => f.rotulo));
  });
  assert.deepEqual(bolsa.grupos[0].altas.map((a) => a.quando), ["2010", "2020"]);
  assert.equal(DURANTE.resposta, "Em 6 das 6 altas encerradas, a bolsa ficou abaixo do normal.");
  assert.match(DURANTE.detalhes[0], / Das 6 altas, 6 coincidiram no tempo com a de outro mercado, e por isso valem como menos casos\.$/);
  assert.equal(DURANTE.palpite.opcoes[DURANTE.palpite.certa], "Em todas");
  assert.ok(bolsa.escala[0] <= Math.min(...bolsa.grupos.flatMap((g) => g.altas.flatMap((a) => [a.variacao, a.normal]))) && bolsa.escala[1] >= 0);
});

test("durante: no Brasil a moeda é o real, que ganha quando o preço do dólar cai", () => {
  const moeda = DURANTE.vistas[1], [real, dolar, euro] = moeda.grupos;
  assert.deepEqual([real.titulo, dolar.titulo, euro.titulo], ["Brasil: real", "EUA: dólar", "Europa: euro"]);
  real.altas.forEach((a, i) => assert.ok(Math.abs((1 + a.variacao / 100) * (1 + dolar.altas[i].variacao / 100) - 1) < 1e-9));
  assert.equal(moeda.resposta, "A moeda local ganhou valor em 2 das 6 altas encerradas.");
  assert.match(moeda.detalhe, /^Ela ficou acima do normal em 2\. /);
});

/* ---------- depois ---------- */
test("depois: o mês zero é o da primeira alta; seis e doze meses, ponto mais alto e volta saem da mesma série", () => {
  const altas = DEPOIS.mercados[0].altas;
  assert.deepEqual(altas.map((a) => [a.ano, a.encerrada]), [[2010, true], [2020, true], [2026, false]]);
  const a = altas[0];   // 3% no mês 0, +0,2 por mês até 4,8% no mês 9 e −0,4 por mês até 2%
  assert.deepEqual([a.v0, a.em6, a.em12, a.vPico].map((x) => +x.toFixed(6)), [3, 4.2, 3.6, 4.8]);
  assert.deepEqual([a.pico, a.volta, a.linha[0], a.linha.at(-1)[0]], [9, 14, [0, 0], 36]);
  assert.equal(a.leitura, "Alta que começou em mar/2010: a inflação era de 3,0%. Seis meses depois, 4,2%; um ano depois, 3,6%. O ponto mais alto da linha foi 4,8%, no mês 9. No mês 14, ela já estava abaixo do ponto de partida.");
  assert.equal(DEPOIS.resposta, "Seis meses depois da primeira alta, a inflação estava maior em 6 de 6 casos.");
  const base = (k) => { let n = 0, sim = 0; for (let m = 2000 * 12; m + k <= 2026 * 12 + 10; m++) { n++; sim += inflacaoEm(m + k) > inflacaoEm(m); } return Math.round(100 * sim / n); };
  assert.deepEqual(DEPOIS.detalhes, [`Em um mês qualquer dos mesmos dados, ela está maior seis meses depois em ${base(6)}% das vezes.`,
    `Um ano depois da primeira alta, estava maior em 6 de 6; em um mês qualquer, em ${base(12)}% das vezes.`, "O ponto mais alto veio de 9 a 10 meses depois da primeira alta."]);
  assert.equal(DEPOIS.palpite.opcoes[DEPOIS.palpite.certa], "Maior, na maioria das vezes");
});

test("depois: a linha para quando começa outra sequência de altas", () => {
  const d = dados(), s = d.series.juros_eua_fed;   // a alta de 2020 passa a ter outra 20 meses depois
  s.pontos = s.pontos.map(([x, v]) => [x, x < "2005-03-04" ? 6 : x < "2020-03-06" ? 5 : x < "2020-09-04" ? 6 : x < "2021-11-05" ? 5 : 6]);
  const a = montar(d).passos[2].mercados[1].altas.filter((x) => x.ano >= 2020);
  assert.deepEqual(a.map((x) => [x.ano, x.linha.at(-1)[0]]), [[2020, 19], [2021, 36]]);
});

test("depois: sequência que pode ter começado antes dos dados e alta sem inflação publicada ficam de fora", () => {
  const d = dados(); d.series.juros_br_selic.pontos = d.series.juros_br_selic.pontos.filter((p) => p[0] >= "2009-01-01");
  assert.deepEqual(montar(d).passos[2].mercados[0].altas.map((a) => a.ano), [2020, 2026], "a primeira mudança destes dados é a alta de 2010");
  const semJunho = montar(dados({ate: "2026-05-31"})), r = montar(dados({semMes: 2026 * 12 + 5}));
  assert.deepEqual(semJunho.passos[2].mercados[0].altas.map((a) => a.ano), [2010, 2020]);
  assert.deepEqual(r.passos[2].mercados[0].altas.map((a) => a.ano), [2010, 2020]);
  assert.match(r.agora.itens[0][2], /Falta nos dados a inflação do mês da primeira alta\.$/, "os meses seguintes já saíram");
});

// A mesma coleta, com a inflação publicada só até o mês `ate` (as outras séries seguem até o fim).
const comInflacaoAte = (ate, d = dados()) => { for (const p of PAISES) { const s = d.series[p.inflacao.serie]; s.pontos = s.pontos.filter((q) => q[0] <= ate); } return montar(d); };
test("agora: logo depois da primeira alta, diz o que ainda não saiu em vez de comparar o mês zero com ele mesmo", () => {
  assert.match(comInflacaoAte("2026-05-01").agora.itens[1][2], /A inflação do mês da primeira alta ainda não saiu\.$/);
  const junho = comInflacaoAte("2026-06-01");
  assert.match(junho.agora.itens[1][2], /A inflação era de 3,0% no mês da primeira alta; a dos meses seguintes ainda não saiu\.$/);
  assert.equal(junho.passos[2].mercados[1].altas.at(-1).leitura, "Alta em andamento, desde jun/2026: a inflação era de 3,0% naquele mês; a dos meses seguintes ainda não saiu.");
  assert.match(comInflacaoAte("2026-07-01").agora.itens[1][2], /A inflação era de 3,0% na primeira alta e, no mês 1, está em 3,2%\. /);
});

test("depois: alta que acaba antes de sair a inflação do sexto mês não derruba o passo", () => {
  const d = dados(), s = d.series.juros_eua_fed; s.pontos = s.pontos.map(([x, v]) => [x, x >= "2026-09-04" ? 4.25 : v]);   // o Fed corta em set/2026
  const r = comInflacaoAte("2026-08-01", d), a = r.passos[2].mercados[1].altas.at(-1);
  assert.deepEqual([r.passos[2].falta, r.agora.falta, a.encerrada], [undefined, undefined, true]);
  assert.equal(a.leitura, "Alta que começou em jun/2026: a inflação era de 3,0%. O ponto mais alto da linha foi 3,4%, no mês 2.");
  assert.deepEqual(r.passos[2].tabela.find((l) => l[0] === "jun/2026, nos EUA").slice(2, 4), ["sem dado", "sem dado"]);
});

test("depois: mês sem inflação publicada fica sem ponto, e a conta usa os outros", () => {
  const a = montar(dados({semMes: 2020 * 12 + 8})).passos[2].mercados[0].altas[1];   // falta o mês 6 da alta de 2020
  assert.equal(a.em6, undefined);
  assert.equal(a.linha.some((q) => q[0] === 6), false);
  assert.match(a.leitura, /: a inflação era de 3,0%\. Um ano depois, 3,6%\. /);
});

/* ---------- agora ---------- */
test("agora: diz a direção do juro e, na alta em andamento, onde as anteriores estavam no mesmo mês", () => {
  assert.equal(R.agora.itens[1][1], "Juro em alta desde jun/2026");
  assert.match(R.agora.itens[1][2], /A inflação era de 3,0% na primeira alta e, no mês 5, está em 4,0%\. Nesse mesmo mês das altas anteriores, ela estava maior que no começo em 2 de 2\.$/);
  const queda = montar(dados({ate: "2024-12-31"})).agora.itens[0];
  assert.deepEqual(queda.slice(0, 2), ["Brasil", "Juro em queda desde mar/2022"]);
  assert.doesNotMatch(queda[2], /inflação/);
});

test("série de expectativa que não veio: o passo 1 segue com os outros mercados e avisa", () => {
  const d = dados(); delete d.series.juros_br_focus;
  const [antes, durante] = montar(d).passos;
  assert.deepEqual([antes.falta, antes.resposta, durante.avisos], [undefined, "Em 11 das 12 viradas, ela já andava na mesma direção.", []]);
  assert.deepEqual(antes.avisos, ["Brasil fica fora deste passo nesta coleta: falta a série “Selic esperada para um ano depois”."]);
  assert.deepEqual(antes.mercados.map((m) => m.id), ["eua", "europa"]);
  for (const k of ESPERA) delete d.series[k];
  assert.equal(montar(d).passos[0].falta, "falta a série “Selic esperada para um ano depois”");
});

test("série que não veio: só o passo que depende dela vira aviso", () => {
  const sem = (k) => { const d = dados(); delete d.series[k]; return montar(d).passos.map((p) => p.falta); };
  assert.deepEqual(sem("idx_sp500"), [undefined, "falta a série “S&P 500”", undefined]);
  assert.deepEqual(sem("infl_br_12m"), [undefined, undefined, "falta a série “IPCA”"]);
  assert.equal(P.montar(TEXTOS, BASE, {}).passos.every((p) => p.falta), true, "sem dado nenhum a página ainda abre");
});

test("série de uma coleta anterior é avisada no passo que a usa", () => {
  const d = dados(); d.series.juros_eua_2a.status = "anterior";
  assert.deepEqual(montar(d).passos.map((p) => p.avisos.length), [1, 0, 0]);
});

const VETADAS = /(^|[^\p{L}])(vai|vão|deve|devem|sinal|sinais|oportunidade\p{L}*|barat[oa]s?|alvos?|alertas?|cenários?|previs\p{L}*|fortes?|projeç\p{L}*|objetivos?|melhores|top|destaque\p{L}*|descontos?|metas?|compre|venda|recomend\p{L}*)(?=[^\p{L}]|$)/iu;
test("nenhum texto dos passos usa as palavras vetadas no site", () => {
  for (const [onde, s] of textos(R)) assert.ok(!VETADAS.test(s.replace("meta-análise", "")), `${onde}: ${s}`);   // nome do nível de evidência
});
