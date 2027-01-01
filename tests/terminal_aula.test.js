// A aula das salas Quem compra e Derivativos: o texto muda com o dado, some quando ele vence e nunca usa palavra vetada.
// Rodar: node --test tests/terminal_aula.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), os = require("os"), path = require("path"), {execFileSync} = require("child_process");
const PASTA = path.join(__dirname, "../monitor/terminal-bitcoin"), G = require("../scripts/terminal/gerar_leitura.js"), w = G.carregar();
const A = w.AulaDasSalas;
const VETADAS = new RegExp(fs.readFileSync(path.join(__dirname, "test_por_mercado.py"), "utf8").match(/VETADAS = re\.compile\(r"([^"]+)"\s+r"([^"]+)"/).slice(1).join("").replace(/\\b\(/, "(?<![\\p{L}])(").replace(/\\b$/, "(?![\\p{L}])"), "iu");
const D = 864e5, dia = (n) => new Date(Date.UTC(2026, 11, 29) + n * D).toISOString().slice(0, 10), f = (moedas, d) => ({moedas, parte: 20, mudou: {30: d, 365: d}, serie: [1, 2, 3, 4, 5, 6]});
Date.now = () => Date.UTC(2026, 11, 31); w.Date = Date;   // os prazos de validade não dependem do dia em que o teste roda
const sem = (n, v) => ({dias: Array.from({length: n}, (_, i) => dia(-7 * (n - 1 - i))), v: Array.from({length: n}, (_, i) => v(i, n))});
function dados(o = {}) {
  const x = {ibit: -5, ibit2: 0, faixa: 99000, viz: -90000, mais: 15000, rec: 1700000, bin: 15, chi: 0, saldo: -20000, antes: -5000, taxa: 6, esp: 62, oco: 92, emp: 1000, preco: .8, ...o};
  const a = sem(200, (i, n) => i < n - 4 ? 100000 : 100000 * (1 + x.bin / 100)), c = sem(200, (i, n) => i < n - 4 ? 80000 : 80000 * (1 + x.chi / 100)), e = sem(200, (i, n) => i < n - 1 ? 52 : x.esp);
  return {gerado_brt: "31/12/2026 17:11", ultimo_dia: dia(1), preco: 50000, diario: {de: dia(-364), passo: 1, valores: {preco: Array.from({length: 366}, (_, i) => 60000 * (1 + .01 * Math.sin(i * i)) * (i > 345 ? x.preco : 1))}},
    compra: {de: "2012-01-01", total: 20e6, faixas: {ate_1: f(1e6, 0), de_1_a_10: f(2e6, 0), de_10_a_100: f(4e6, 0), de_100_a_1mil: f(5e6, x.viz), de_1mil_a_10mil: f(4e6, x.faixa), mais_de_10mil: f(3e6, x.mais)}, enderecos: {mais_de_mil: 2000}, recentes: f(5e6, x.rec),
      documentos: {conferido_em: dia(0), empresa: {nome: "Strategy", em: dia(-2), bitcoins: 672500 + x.emp, custo_medio: 75340, custo_total: 1, url: "u", fins_de_ano: [["2025-12-31", 672500]], url_fins_de_ano: "u", preco_contra_custo: -34, prazo: 120}, fundos: {de: "2025-12-31", ate: "2026-09-30", prazo: 230, itens: [{nome: "I", antes: 770000, agora: 800000, url: "u"}]}, vencidos: [], vencendo: []},
      fundo: {nome: "I", em: dia(0), bitcoins: 1000 * (100 + x.ibit) * 7.4, mes_antes: [dia(-32), 740000], serie: [[dia(-32), 740000], [dia(-13), 1000 * (100 + x.ibit) * 7.4 * (1 - x.ibit2 / 100)], [dia(0), 1000 * (100 + x.ibit) * 7.4]], prazo: 10, fonte: "x", url: "u"}},
    derivativos: {parte_das_moedas: 1, licencas: {}, cme: {em: dia(0), dias: c.dias, abertos: c.v, saldo: {alavancados: c.v.map((_, i) => i < 196 ? x.antes : x.saldo)}, lados: {}, prazo: 21, opcoes: 0}, abertos: {em: dia(0), valor: a.v.at(-1), posicao: 90, menor: 1, maior: 2, dias: a.dias, serie: a.v, prazo: 21},
      taxa: {em: "2026-11-01", valor: x.taxa, posicao: 50, menor: -6, maior: 90, dias: ["2026-10-01", "2026-11-01"], serie: [5, x.taxa], prazo: 75}, esperada: {em: dia(0), valor: x.esp, posicao: 50, menor: 1, maior: 2, dias: e.dias, serie: e.v, ocorrida: e.v.map(() => x.oco), prazo: 21, semanas: 100, acima: 50}}};
}
const aulas = (o, mexe = () => {}) => { const d = dados(o); mexe(d); return G.aulas(w, d); }, texto = (a) => [A.html(a, "x").replace(/<[^>]+>/g, " "), A.paraArquivo(a, "x"), A.paraIA(a, "x"), A.paraIA(a, "x", true)].join(" ").replace(/\s+/g, " ");

test("Quem compra: a leitura segue o lado das pistas e nunca escolhe uma", () => {
  const a = aulas().compra; assert.equal(a.pistas.length, 4); assert.match(a.frases[0], /não contam uma história única: o fundo diminuiu, e os endereços com mais de mil bitcoins aumentaram/); assert.equal(a.historia.certa, 1); assert.ok(a.frases.some((x) => /perdeu ritmo/.test(x))); assert.ok(a.frases.some((x) => /quase o que a vizinha perdeu/.test(x)));
  const b = aulas({ibit: 5, ibit2: 3}).compra; assert.match(b.frases[0], /mesmo lado: fundo e endereços grandes aumentaram/); assert.equal(b.historia.certa, 0); assert.ok(!b.frases.some((x) => /perdeu ritmo/.test(x)));
  const c = aulas({ibit: .5, faixa: 1000, viz: -900, mais: 0, rec: 1000}).compra; assert.match(c.frases[0], /Nenhuma pista do mês passou do mínimo/); assert.equal(c.historia.certa, 2); assert.ok(c.pistas.filter((p) => p.t === 0).length === 3); assert.match(texto(c), /a leitura certa é não concluir nada/);
});
test("Derivativos: bolsas, saldo, oscilação e taxa mudam a leitura", () => {
  const a = aulas().derivativos; assert.match(a.frases[0], /não andaram juntas: a Binance aumentou, e Chicago não teve mudança/); assert.match(a.pistas[0].numero, /Em dólares, foram 7% a menos/); assert.match(a.pistas[0].b, /quase o mesmo dinheiro/); assert.ok(a.frases.some((x) => /taxa é de novembro de 2026/.test(x)));
  assert.match(aulas({chi: 15}).derivativos.frases[0], /mesmo lado: mais contratos/); assert.match(aulas({bin: 1}).derivativos.frases[0], /pequena demais para ler/);
  assert.match(texto(aulas({saldo: 9000}).derivativos), /9\.000 bitcoins a mais comprados do que vendidos/); assert.match(texto(aulas({taxa: -6}).derivativos), /US\$ 1\.000 na queda durante novembro de 2026/); assert.match(texto(aulas({taxa: 40}).derivativos), /pressa de quem aposta na alta/);
});
test("dado vencido ou ausente tira a pista, sem erro; com menos de duas, não há aula", () => {
  assert.equal(aulas({}, (d) => { d.compra.fundo = null; }).compra.pistas.length, 3); assert.equal(aulas({}, (d) => { d.derivativos.taxa = null; }).derivativos.pistas.length, 4);
  const so = aulas({}, (d) => { d.derivativos.abertos = d.derivativos.cme = d.derivativos.esperada = null; }).derivativos; assert.equal(so.pistas.length, 1); assert.ok(texto(so));
});
test("nenhuma combinação traz palavra vetada, vazio ou número quebrado", () => {
  const casos = []; for (const ibit of [-12, -5, 0, 5]) for (const faixa of [-99000, 0, 99000]) for (const viz of [-90000, 0, 40000]) for (const rec of [-900000, 0, 1700000]) for (const emp of [-500, 0, 500]) casos.push(aulas({ibit, faixa, viz, rec, emp, ibit2: ibit ? 2 : 0}).compra);
  for (const bin of [-20, 0, 15]) for (const chi of [-10, 0, 20]) for (const saldo of [-30000, -5000, 0, 9000]) for (const taxa of [-6, 0, 6, 40]) for (const esp of [30, 52, 90]) casos.push(aulas({bin, chi, saldo, taxa, esp, preco: bin > 0 ? .8 : 1}).derivativos);
  for (const a of casos) { const t = texto(a); assert.doesNotMatch(t.replace(/Não é recomendação de investimento/g, ""), VETADAS); assert.doesNotMatch(t, /undefined|NaN|null|Infinity|\(\)|\.\.|, ,| {2}/); for (const q of a.palpites) assert.ok(q.certa < q.opcoes.length && q.explica && new Set(q.opcoes).size === q.opcoes.length, q.opcoes.join()); }
  assert.match("isso vai subir", VETADAS);
});
test("o texto para a IA leva os números, as regras e o aviso; o do podcast pede duas vozes", () => {
  for (const a of Object.values(aulas())) for (const pod of [false, true]) { const t = A.paraIA(a, "31/12/2026", pod); for (const p of a.pistas) assert.ok(t.includes(p.numero)); for (const x of ["Não é recomendação de investimento", "Não invente número", "pequena demais para ler", `/leitura-${A.ARQUIVO[a.id]}.md`]) assert.ok(t.includes(x), x); assert.equal(/Duas vozes/.test(t), pod); assert.equal(/350 palavras/.test(t), !pod); }
});
test("os roteiros do repositório são os que o código gera, e a coleta grava a leitura", () => {
  for (const [id, n] of Object.entries(A.ARQUIVO)) assert.equal(fs.readFileSync(path.join(__dirname, `../roteiros/${n}.md`), "utf8"), A.roteiroFixo(id, A.ROTEIRO[id]), `rode: node scripts/terminal/gerar_leitura.js --roteiros (${n})`);
  const p = fs.mkdtempSync(path.join(os.tmpdir(), "aula-")), agora = dados(), j = JSON.stringify(agora).replaceAll("2026-", `${new Date().getUTCFullYear() + 1}-`); fs.writeFileSync(path.join(p, "t.json"), j);
  execFileSync("node", [path.join(__dirname, "../scripts/terminal/gerar_leitura.js"), path.join(p, "t.json"), p]); for (const n of Object.values(A.ARQUIVO)) assert.match(fs.readFileSync(path.join(p, `leitura-${n}.md`), "utf8"), /## O que não dá para saber/);
});
