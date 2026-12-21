// Cálculos puros do painel Mercados e ciclos. Rodar: node --test tests/mercados_calculos.test.js
const test = require("node:test"), assert = require("node:assert/strict"), path = require("path");
const C = require(path.join(__dirname, "..", "monitor/mercados/calculos.js"));
const SEMANA = 7 * 864e5, T0 = Date.UTC(2026, 0, 5); // segunda-feira
const serie = (vals) => vals.map((v, i) => [T0 + i * SEMANA, v]);
const data = (t) => new Date(t).toISOString().slice(0, 10);

test("distância do maior fechamento até então usa só o passado", () => {
  const d = C.distanciaTopo(serie([100, 50, 200, 150])).map((q) => Math.round(q[1]));
  assert.deepEqual(d, [0, -50, 0, -25]);
  assert.equal(C.topoDe(serie([100, 50, 200, 150]))[1], 200);
});

test("RSI de Wilder: exemplo clássico de 14 períodos", () => {
  const p = serie([44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.00, 46.03]);
  const r = C.rsiWilder(p, 14);
  assert.equal(r.length, p.length - 14);
  assert.equal(r[0][0], p[14][0]);
  [70.46, 66.25, 66.48].forEach((v, i) => assert.ok(Math.abs(r[i][1] - v) < 0.05, `${i}: ${r[i][1]}`));
});

test("RSI: só altas = 100, só baixas = 0, parado = 50, série curta = vazio", () => {
  const n = [...Array(20).keys()];
  assert.equal(C.rsiWilder(serie(n.map((i) => i + 1)))[0][1], 100);
  assert.equal(C.rsiWilder(serie(n.map((i) => 100 - i)))[0][1], 0);
  assert.equal(C.rsiWilder(serie(n.map(() => 5)))[0][1], 50);
  assert.deepEqual(C.rsiWilder(serie([1, 2, 3])), []);
});

test("resumo da média: semanas abaixo, sequência mais longa e episódio em curso", () => {
  const media = serie(Array(8).fill(100));
  const r = C.resumoMedia(serie([120, 90, 80, 70, 110, 95, 120, 60]), media);
  assert.equal(r.total, 8); assert.equal(r.abaixo, 5);
  assert.equal(r.maior.semanas, 3); assert.equal(r.maior.minRazao, 0.7);
  assert.equal(data(r.maior.de), "2026-01-12"); assert.equal(data(r.maior.ate), "2026-01-26");
  assert.deepEqual([r.atual.abaixo, r.atual.semanas], [true, 1]);
  const t = C.textoMedia200(r, true, data);
  assert.match(t, /Antes de 2026-01-05 não há média/);
  assert.match(t, /a série tem 8 semanas, e em 5 delas/);
  assert.match(t, /ainda parcial/);
  assert.match(t, /3 semanas seguidas.*cerca de 30% abaixo/);
  assert.match(t, /o preço estava abaixo da média, em uma sequência de 1 semana iniciada em 2026-02-23, um episódio ainda em curso/);
});

test("resumo da média: acima no último dado, nunca abaixo, sem datas em comum", () => {
  const r = C.resumoMedia(serie([120, 130]), serie([100, 100]));
  assert.deepEqual([r.abaixo, r.maior, r.atual.abaixo, r.atual.semanas], [0, null, false, 2]);
  const t = C.textoMedia200(r, false, data);
  assert.doesNotMatch(t, /parcial|sequência mais longa|em curso/);
  assert.match(t, /na média ou acima dela/);
  assert.equal(C.resumoMedia(serie([1]), []), null);
});

test("alinhamento por semana ISO (segunda a domingo)", () => {
  const base = serie([1, 2]); // 05/01 e 12/01
  const outra = [[Date.UTC(2026, 0, 11), 10], [Date.UTC(2026, 0, 17), 20]]; // domingo da 1ª e sábado da 2ª
  assert.deepEqual(C.alinharPorSemana(base, outra), [[base[0][0], 10], [base[1][0], 20]]);
});

test("Coin Metrics só aparece se o bloco for atual e completo", () => {
  const agora = Date.UTC(2026, 11, 13);
  const s = {status: "ok", pontos: [["2026-12-01", 1], ["2026-12-12", 2]], mvrv_ultimo: 1.2, mvrv_data: "2026-12-12"};
  assert.equal(C.coinMetricsAtual(s, agora), true);
  for (const ruim of [undefined, {...s, status: "anterior"}, {...s, status: "sem dados"}, {...s, pontos: []},
    {...s, mvrv_ultimo: null}, {...s, mvrv_data: "2026-11-01"}, {...s, mvrv_data: undefined}, {...s, mvrv_data: "2027-01-01"}])
    assert.equal(C.coinMetricsAtual(ruim, agora), false);
});

test("converter multiplica pelo câmbio da mesma semana e descarta semana sem câmbio", () => {
  const C = require("../monitor/mercados/calculos.js"), d = (s) => Date.parse(s);
  const preco = [[d("2026-11-30"), 100], [d("2026-12-07"), 200], [d("2026-12-14"), 300]];
  const cambio = [[d("2026-12-04"), 5], [d("2026-12-13"), 6]];
  assert.deepStrictEqual(C.converter(preco, cambio), [[d("2026-11-30"), 500], [d("2026-12-07"), 1200]]);
});

test("leitura do cursor: variação, posição na data e dias desde o último halving", () => {
  const p = serie([100, 110, 99, 120]);
  assert.equal(Math.round(C.variacaoPct(p, 1, 1)), 10);
  assert.equal(Math.round(C.variacaoPct(p, 3, 3)), 20);
  assert.equal(C.variacaoPct(p, 2, 3), null, "sem o ponto de comparação");
  assert.equal(C.variacaoPct(serie([0, 5]), 1, 1), null, "base zero não gera variação");
  assert.equal(C.indiceNaData(p, T0 + 2 * SEMANA), 2);
  assert.equal(C.indiceNaData(p, T0 + 3), -1);
  const h = [{data: "2016-07-09", rotulo: "Halving 2016"}, {data: "2020-05-11", rotulo: "Halving 2020"}];
  assert.deepEqual(C.desdeHalving(h, Date.UTC(2020, 4, 21)), {data: "2020-05-11", rotulo: "Halving 2020", dias: 10});
  assert.equal(C.desdeHalving(h, Date.UTC(2020, 4, 11)).dias, 0, "no próprio dia");
  assert.equal(C.desdeHalving(h, Date.UTC(2014, 0, 1)), null, "antes do primeiro halving");
  assert.equal(C.desdeHalving(undefined, Date.UTC(2020, 0, 1)), null);
});
