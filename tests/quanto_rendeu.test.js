// Contas e textos de "Quanto rendeu de verdade?". Rodar: node --test tests/quanto_rendeu.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const MONITOR = path.join(__dirname, "..", "monitor"), ler = (f) => JSON.parse(fs.readFileSync(path.join(MONITOR, f), "utf8"));
const P = require(path.join(MONITOR, "quanto-rendeu/contas.js")), C = require(path.join(MONITOR, "por-mercado/calculos.js"));
const TEXTOS = ler("quanto-rendeu/textos.json"), BASE = ler("por-mercado/paineis.json"), DIA = 864e5, iso = (x) => new Date(x).toISOString().slice(0, 10), NBSP = "\u00a0";

/* Dados inventados: a bolsa sobe 10% na virada de cada ano e fica parada no resto; o IPCA em 12 meses é sempre 5%; o dólar vale
   2 reais até 2015 e 4 depois; a Selic é sempre 10%. */
function dados({ipcaAte = "2026-11-01", semIpca = [], bolsa = (a) => 1000 * 1.1 ** (a - 2000), ipca = 5} = {}) {
  const semanal = (de, f) => { const l = []; for (let x = C.tDe(de); x <= C.tDe("2027-02-05"); x += 7 * DIA) l.push([iso(x), f(C.ano(x))]); return l; }, mensal = [];
  for (let m = 2000 * 12; ; m++) { const d = iso(Date.UTC(Math.floor(m / 12), m % 12, 1)); if (d > ipcaAte) break; if (!semIpca.includes(d)) mensal.push([d, ipca]); }
  const bloco = (nome, pontos) => ({nome, fonte: "Fonte inventada (X)", url_fonte: "https://example.org/", status: "ok", pontos});
  return {gerado_brt: "24/12/2026 00:12", gerado_utc: "2026-12-24T03:12+00:00", series: {idx_ibovespa: bloco("Ibovespa", semanal("2000-01-07", bolsa)), fx_usdbrl: bloco("Dólar", semanal("2006-03-24", (a) => a < 2016 ? 2 : 4)),
    juros_br_selic: bloco("Selic", [["2000-01-02", 9], ["2000-01-09", 10], ["2026-12-24", 10]]), infl_br_12m: bloco("IPCA", mensal)}};
}
const montar = (d) => P.montar(TEXTOS, BASE, d), R = montar(dados()), perto = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} e ${b}`);
function textos(x, onde = "", out = []) {
  if (typeof x === "string") out.push([onde, x]);
  else if (Array.isArray(x)) x.forEach((y, i) => textos(y, `${onde}[${i}]`, out));
  else if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) textos(y, `${onde}.${k}`, out);
  return out;
}

test("as quatro réguas, de novembro de 2006 a novembro de 2026", () => {
  const c = R.comecos[0], dias = (Date.UTC(2026, 10, 30) - Date.UTC(2006, 10, 30)) / DIA;
  assert.deepEqual([R.comecos.length, c.desde, R.fim, c.linha.length], [20, "nov/2006", "nov/2026", 21]);
  perto(c.fim.reais, 100 * 1.1 ** 20); perto(c.fim.real, 100 * (1.1 / 1.05) ** 20); perto(c.fim.dolar, 100 * 1.1 ** 20 / 2); perto(c.fim.selic, 100 * 1.1 ** (dias / 365));
  P.REGUAS.forEach((r) => perto(c.linha[0][r], 100));
  perto(c.linha[5].real, 100 * (1.1 / 1.05) ** 5);
});

test("ganho por ano: a mesma taxa para prazos diferentes, e na Selic a diferença entre as duas", () => {
  for (const c of R.comecos) { perto(c.porAno.reais, 10); perto(c.porAno.real, (1.1 / 1.05 - 1) * 100); assert.ok(Math.abs(c.porAno.selic) < 0.03, "a bolsa e a Selic rendem quase o mesmo"); }
  assert.deepEqual([R.comecos[0].rotulos.reais, R.comecos[0].rotulos.real, R.comecos[0].rotulos.selic], ["+10,0% por ano", "+4,8% por ano", "quase o mesmo, por ano"]);
  assert.deepEqual(R.comecos.filter((c) => c.curto).map((c) => c.ano), [2022, 2023, 2024, 2025], "menos de 5 anos");
  perto(R.comecos.find((c) => c.ano === 2010).porAno.dolar, ((1.1 ** 16 / 2) ** (1 / 16) - 1) * 100);
});

test("textos de cada régua: ganho, perda e prazo de um ano", () => {
  const c = R.comecos[0];
  assert.equal(c.respostas.reais, `R$${NBSP}100 viraram R$${NBSP}673.`);
  assert.equal(c.detalhes.reais, "Ganho de 10,0% por ano, em 20 anos.");
  assert.equal(c.respostas.real, `Sem a inflação, esses R$${NBSP}673 valem R$${NBSP}254 em dinheiro de nov/2006.`);
  assert.equal(c.detalhes.real, "Os preços subiram 165% no período. Em poder de compra, ganho de 4,8% por ano.");
  assert.equal(c.detalhes.dolar, `Um dólar custava R$${NBSP}2,00 no começo e R$${NBSP}4,00 no fim. Em dólares, ganho de 6,3% por ano.`);
  assert.equal(R.comecos.at(-1).detalhes.reais, "Ganho de 10,0% por ano, em 1 ano.");
  const queda = montar(dados({bolsa: (a) => 1000 * 0.99 ** (a - 2000)})).comecos[0];
  assert.match(queda.detalhes.reais, /^Perda de 1,0% por ano/);
  assert.equal(queda.detalhes.selic, "Por ano, o Ibovespa rendeu −1,0% e a Selic, 10,0%: 11,0 pontos percentuais a menos.", "é diferença entre as taxas, e não razão");
  assert.equal(queda.rotulos.selic, "11,0 pontos percentuais a menos, por ano");
});

test("a contagem depende do mês final, e compara proporções: os primeiros meses do ano têm um começo a menos", () => {
  const igual = "Com o fim em qualquer um dos 12 últimos meses, a proporção seria a mesma.", faixa = (a, b) => `Essa conta depende do mês final: com o fim em cada um dos 12 últimos meses, ela foi de ${a} a ${b}.`;
  assert.deepEqual(R.reguas.slice(0, 2).map((g) => g.outroFim), [igual, igual], "20 de 20 e 19 de 19 são a mesma coisa");
  const queda = (quando) => { const d = dados(), s = d.series.idx_ibovespa; s.pontos = s.pontos.map(([x, v]) => [x, quando(x) ? v / 20 : v]); return montar(d).reguas[0]; };
  const fim = queda((x) => x >= "2026-10-15"), comeco = queda((x) => x >= "2026-01-15" && x < "2026-02-15");
  assert.deepEqual([fim.comecos, fim.outroFim], ["Em 0 dos 20 começos, o Ibovespa subiu em reais.", faixa("0 em 20", "20 em 20")]);
  assert.deepEqual([comeco.comecos, comeco.outroFim], ["Em 20 dos 20 começos, o Ibovespa subiu em reais.", faixa("0 em 19", "20 em 20")], "em janeiro de 2006 ainda não havia dado do dólar");
});

test("mês sem dado não entra na faixa do mês final como se fosse zero", () => {
  const r = montar(dados({semIpca: ["2026-05-01"]}));   // sem o IPCA de maio de 2026, nenhuma conta termina nesse mês
  assert.equal(r.reguas[0].outroFim, "Com o fim em qualquer um dos 12 últimos meses, a proporção seria a mesma.");
});

test("quantos começos ganharam, e os períodos de dez anos com um começo por mês", () => {
  assert.deepEqual(R.reguas.map((g) => g.comecos), ["Em 20 dos 20 começos, o Ibovespa subiu em reais.", "Em 20 dos 20 começos, o Ibovespa rendeu mais que a inflação.", "Em 20 dos 20 começos, houve ganho em dólares.", "Em 0 dos 20 começos, o Ibovespa rendeu mais que a Selic."]);
  assert.deepEqual(R.contagem, {n: 16 * 12 + 11, inflacao: 16 * 12 + 11, selic: 0});   // de jan/2000 a nov/2016
  assert.match(R.decadas, /^E se o prazo fosse sempre de 10 anos\? Cabem 203 períodos nos dados desde 2000: .* inflação em 100% deles e mais que a Selic em 0%\./);
});

test("o mês da conta é o do último IPCA; ano sem todas as séries nesse mês não entra", () => {
  const r = montar(dados({ipcaAte: "2027-01-01"}));
  assert.deepEqual([r.fim, r.comecos[0].desde, r.comecos.at(-1).desde], ["jan/2027", "jan/2007", "jan/2026"], "em janeiro de 2006 ainda não havia dado do dólar");
  const falha = montar(dados({semIpca: ["2010-11-01"]}));
  assert.equal(falha.comecos[0].ano, 2010, "sem o IPCA de nov/2010 a conta não atravessa esse mês");
});

test("série parada há mais de duas semanas não passa por dado do mês", () => {
  const d = dados(); d.series.fx_usdbrl.pontos = d.series.fx_usdbrl.pontos.filter((p) => p[0] < "2026-11-10" || p[0] > "2026-12-01");
  assert.match(montar(d).falta, /diferentes do esperado/);
});

test("palpite: três valores em ordem, com o certo no meio; sem inflação não há palpite", () => {
  assert.deepEqual([R.palpite.opcoes[R.palpite.certa], R.palpite.vale], [`R$${NBSP}254`, true]);
  assert.deepEqual(R.palpite.opcoes, [`R$${NBSP}152`, `R$${NBSP}254`, `R$${NBSP}463`]);
  assert.equal(montar(dados({ipca: 0})).palpite.vale, false);
});

test("série que não veio vira aviso, e série de uma coleta anterior é dita", () => {
  const d = dados(); delete d.series.infl_br_12m;
  assert.equal(montar(d).falta, "falta a série “IPCA”");
  assert.ok(P.montar(TEXTOS, BASE, {}).falta);
  const a = dados(); a.series.juros_br_selic.status = "anterior";
  assert.deepEqual(montar(a).avisos, ["Selic: último dado em 24/12/2026 (de uma coleta anterior)."]);
});

const VETADAS = /(^|[^\p{L}])(vai|vão|deve|devem|sinal|sinais|oportunidade\p{L}*|barat[oa]s?|alvos?|alertas?|cenários?|previs\p{L}*|fortes?|projeç\p{L}*|objetivos?|melhores|top|destaque\p{L}*|descontos?|metas?|compre|venda|recomend\p{L}*)(?=[^\p{L}]|$)/iu;
test("nenhum texto sai com valor quebrado ou com palavra vetada no site", () => {
  for (const [onde, s] of textos(R)) { assert.doesNotMatch(s, /undefined|NaN|Infinity|null|\[object/, onde); assert.ok(!VETADAS.test(s), `${onde}: ${s}`); }
});
