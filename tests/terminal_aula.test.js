// A aula das salas Quem compra e Derivativos: o texto muda com o dado, some quando ele vence e nunca usa palavra vetada.
// Rodar: node --test tests/terminal_aula.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path"), vm = require("vm");
const PASTA = path.join(__dirname, "../monitor/terminal-bitcoin"), html = fs.readFileSync(path.join(PASTA, "index.html"), "utf8");
const lidos = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((s) => /calculos|cartoes|grafico|perguntas|aula/.test(s));
const w = {console, URL, URLSearchParams, setTimeout, clearTimeout, addEventListener() {}, matchMedia: () => ({matches: false, addEventListener() {}}), document: {addEventListener() {}, documentElement: {}, querySelector: () => null}}; w.window = w; vm.createContext(w);
lidos.forEach((s) => vm.runInContext(fs.readFileSync(path.join(PASTA, s), "utf8"), w));
const A = w.AulaDasSalas, T = JSON.parse(fs.readFileSync(path.join(PASTA, "textos.json"), "utf8"));
const VETADAS = new RegExp(fs.readFileSync(path.join(__dirname, "test_por_mercado.py"), "utf8").match(/VETADAS = re\.compile\(r"([^"]+)"\s+r"([^"]+)"/).slice(1).join("").replace(/\\b\(/, "(?<![\\p{L}])(").replace(/\\b$/, "(?![\\p{L}])"), "iu");
const D = 864e5, f = (moedas, d) => ({moedas, parte: 20, mudou: {30: d, 365: d}, serie: [1]});
const compra = (o = {}) => ({T: T.compra, m: {total: 20e6, faixas: {de_100_a_1mil: f(5e6, -9000), de_1mil_a_10mil: f(4e6, 8000), mais_de_10mil: f(3e6, 1000)}, recentes: f(5e6, 1e5)},
  empresa: {nome: "Emp", em: "2026-12-27", bitcoins: 1200, custo_medio: 100, preco_contra_custo: -30, fins_de_ano: [["2025-12-31", 1000]]},
  fundo: {nome: "F", em: "2026-12-29", bitcoins: 900, mes_antes: ["2026-11-27", 1000]}, fundos: {de: "2025-12-31", itens: [{nome: "F", antes: 950}]}, ...o});
const deriv = (o = {}) => ({taxa: {em: "2026-11-01", valor: 6, posicao: 45, dias: ["2020-01-01"]}, abertos: {em: "2026-12-29", valor: 118000, posicao: 96, dias: ["2020-09-01"]}, cme: {em: "2026-12-28", abertos: [83000]}, parte: 1,
  esperada: {em: "2026-12-29", valor: 62, posicao: 86, dias: ["2023-06-20", "2026-12-29"], ocorrida: [40, 92]}, saldos: {alavancados: [[0, -1], [D, -1], [2 * D, -1], [3 * D, -1], [4 * D, -24000]].map(([d, v]) => [Date.UTC(2026, 11, 1) + d, v])}, ...o});
const texto = (a) => A.html(a).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("a conclusão de Quem compra segue o lado das pistas", () => {
  const a = A.compra(compra()); assert.equal(a.passos.length, 5); assert.match(a.junta, /não concordam\. Aumentaram: Emp e Endereços com mais de mil\. Diminuíram: Maior fundo/); assert.equal(a.perguntas.length, 3);
  const b = A.compra(compra({fundo: {...compra().fundo, bitcoins: 1100}})); assert.match(b.junta, /As 3 pistas apontam para o mesmo lado: aumento/); assert.equal(b.perguntas.length, 2);
  assert.match(texto(a), /100 bitcoins a menos \(10,0%\)\. Desde 31\/12\/2025, são 50 a menos/); assert.match(texto(b), /100 bitcoins a mais \(10,0%\)\. Desde 31\/12\/2025, são 150 a mais/);
  assert.match(texto(A.compra(compra({empresa: {...compra().empresa, custo_medio: 1e6, bitcoins: 1e5, preco_contra_custo: 20}}))), /20% acima disso\. No papel, a diferença é de uns US\$.20 bilhões de ganho/);
});
test("a conclusão de Derivativos segue o tamanho e o custo", () => {
  const j = (a, t) => A.derivativos(deriv({abertos: {...deriv().abertos, posicao: a}, taxa: {...deriv().taxa, posicao: t}})).junta;
  assert.match(j(96, 45), /mesa está grande, mas o custo de apostar está no meio do histórico/); assert.match(j(96, 10), /mas o custo de apostar está baixo/); assert.match(j(96, 90), /também está alto/); assert.match(j(50, 90), /Há pressa de um lado/); assert.match(j(50, 50), /retrato mais calmo/);
  const t = texto(A.derivativos(deriv())); assert.match(t, /US\$.1\.000 na alta durante aquele mês pagou perto de US\$.5 ao/); assert.match(t, /62% ao ano são cerca de 3,2% em um dia, ou 18% em 30 dias/); assert.match(t, /24\.000 bitcoins a mais vendidos do que comprados/);
  const n = texto(A.derivativos(deriv({taxa: {...deriv().taxa, valor: -6}}))); assert.match(n, /−6,0% ao ano/); assert.match(n, /1\.000 na queda durante/);
});
test("dado vencido tira o passo e a pista, sem erro", () => {
  assert.deepEqual([A.compra(compra({fundo: null, fundos: null, empresa: null})).passos.length, A.derivativos(deriv({taxa: null})).passos.length], [3, 3]);
  assert.match(A.derivativos(deriv({taxa: null, abertos: null, parte: null})).junta, /Sobrou pouca informação/);
  assert.equal(A.derivativos(deriv({taxa: null, abertos: null, cme: null, esperada: null, saldos: null, parte: null})).passos.length, 0);
});
test("nenhuma variação traz palavra vetada, vazio ou número quebrado", () => {
  const casos = [compra(), compra({fundo: null}), compra({empresa: null, fundos: null})].map(A.compra).concat([deriv(), deriv({esperada: null})].map(A.derivativos));
  for (const p of [10, 50, 90]) for (const q of [10, 50, 90]) for (const v of [-9, 0, 9]) for (const s of [-1, 0, 1]) { const b = deriv();
    casos.push(A.derivativos(deriv({taxa: {...b.taxa, posicao: p, valor: v}, abertos: {...b.abertos, posicao: q}, esperada: {...b.esperada, posicao: p, valor: 62 + 30 * s}, saldos: {alavancados: b.saldos.alavancados.map(([d], i) => [d, i > 3 ? s * 500 : 900])}}))); }
  for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) for (const g of [-1, 0, 1]) { const b = compra();
    casos.push(A.compra(compra({fundo: {...b.fundo, bitcoins: 1000 + a}, empresa: {...b.empresa, bitcoins: 1000 + c, preco_contra_custo: 40 * c}, m: {...b.m, faixas: {...b.m.faixas, mais_de_10mil: f(1, -8000 + g)}, recentes: f(5e6, g * 1e5)}}))); }
  for (const a of casos) { const t = texto(a); assert.doesNotMatch(t, VETADAS); assert.doesNotMatch(t, /undefined|NaN|null|Infinity|Aumentaram: \.|\(\)|\.\./);
    for (const q of a.perguntas) assert.ok(q.certa < q.opcoes.length && q.explica); }
  assert.match("isso vai subir", VETADAS);
});
