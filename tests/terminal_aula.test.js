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
  const x = {ibit: -5, ibit2: 0, faixa: 99000, viz: -90000, mais: 15000, rec: 1700000, bin: 15, chi: 0, saldo: -20000, antes: -5000, taxa: 6, tant: 5, esp: 62, oco: 92, emp: 1000, preco: .8, ...o};
  const a = sem(200, (i, n) => i < n - 3 ? 100000 : 100000 * (1 + x.bin / 100)), c = sem(200, (i, n) => i < n - 3 ? 80000 : 80000 * (1 + x.chi / 100)), e = sem(200, (i, n) => i < n - 1 ? 52 : x.esp);
  return {gerado_brt: "31/12/2026 17:11", ultimo_dia: dia(1), preco: 50000, diario: {de: dia(-364), passo: 1, valores: {preco: Array.from({length: 366}, (_, i) => 60000 * (1 + .01 * Math.sin(i * i)) * (i > 345 ? x.preco : 1))}},
    compra: {de: "2012-01-01", total: 20e6, faixas: {ate_1: f(1e6, 0), de_1_a_10: f(2e6, 0), de_10_a_100: f(4e6, 0), de_100_a_1mil: f(5e6, x.viz), de_1mil_a_10mil: f(4e6, x.faixa), mais_de_10mil: f(3e6, x.mais)}, enderecos: {mais_de_mil: 2000}, recentes: f(5e6, x.rec),
      documentos: {conferido_em: dia(0), empresa: {nome: "Strategy", em: dia(-2), bitcoins: 672500 + x.emp, custo_medio: 75340, custo_total: 1, url: "u", fins_de_ano: [["2025-12-31", 672500]], url_fins_de_ano: "u", preco_contra_custo: -34, prazo: 120}, fundos: {de: "2025-12-31", ate: "2026-09-30", prazo: 230, itens: [{nome: "I", antes: 770000, agora: 800000, url: "u"}]}, vencidos: [], vencendo: []},
      fundo: {nome: "I", em: dia(0), bitcoins: 1000 * (100 + x.ibit) * 7.4, mes_antes: [dia(-32), 740000], serie: [[dia(-32), 740000], [dia(-13), 1000 * (100 + x.ibit) * 7.4 * (1 - x.ibit2 / 100)], [dia(0), 1000 * (100 + x.ibit) * 7.4]], prazo: 10, fonte: "x", url: "u"}},
    derivativos: {parte_das_moedas: 1, licencas: {}, cme: {em: dia(0), dias: c.dias, abertos: c.v, saldo: {alavancados: c.v.map((_, i) => i < 197 ? x.antes : x.saldo)}, lados: {}, prazo: 21, opcoes: 0}, abertos: {em: dia(0), valor: a.v.at(-1), posicao: 90, menor: 1, maior: 2, dias: a.dias, serie: a.v, prazo: 21},
      taxa: {em: "2026-11-01", valor: x.taxa, posicao: 50, menor: -6, maior: 90, dias: ["2026-10-01", "2026-11-01"], serie: [x.tant, x.taxa], prazo: 75}, esperada: {em: dia(0), valor: x.esp, posicao: 50, menor: 1, maior: 2, dias: e.dias, serie: e.v, ocorrida: e.v.map(() => x.oco), prazo: 21, semanas: 100, acima: 50}}};
}
const aulas = (o, mexe = () => {}) => { const d = dados(o); mexe(d); return G.aulas(w, d); }, texto = (a) => [A.html(a, "x").replace(/<[^>]+>/g, " "), A.paraArquivo(a, "x"), A.paraIA(a, "x"), A.paraIA(a, "x", true)].join(" ").replace(/\s+/g, " ");

test("Quem compra: a leitura segue o lado das pistas e nunca escolhe uma", () => {
  const a = aulas().compra, t = a.frases.join(" "); assert.equal(a.pistas.length, 4); assert.match(a.frases[0], /não contam uma história única: o fundo diminuiu, e os endereços com mais de mil bitcoins passaram a somar mais moedas/); assert.equal(a.historia.certa, 1); assert.match(a.frases[1], /só endereço que passou de mil bitcoins/, "a troca de faixa vem antes de falar em donos"); assert.match(t, /a queda veio antes de 16\/12\/2026/);
  const b = aulas({ibit: 5, ibit2: 3}).compra; assert.match(b.frases[0], /mesmo lado: o fundo e os endereços grandes ficaram com mais moedas/); assert.equal(b.historia.certa, 0); assert.doesNotMatch(b.frases.join(" "), /veio antes de/);
  const c = aulas({ibit: .5, faixa: 1000, viz: -900, mais: 0, rec: 1700000}).compra; assert.match(c.frases[0], /Nenhuma das duas pistas que indicam direção/, "a moeda recente pode ter mudado muito"); assert.equal(c.historia.certa, 2); assert.match(texto(c), /a leitura certa é não concluir nada/);
});
test("Quem compra: fim de operação casada é conferido com o saldo de Chicago, e a empresa usa o fim de ano anterior", () => {
  assert.match(aulas({saldo: -20000, antes: -5000}).compra.pistas[0].separa, /15\.000 bitcoins a mais vendidos em Chicago, e isso não combina com o fim delas/); assert.match(aulas({saldo: -5000, antes: -20000}).compra.pistas[0].separa, /isso combina com o fim delas/); assert.match(aulas({ibit: 5}).compra.pistas[0].separa, /isso combina com o começo delas/);
  const v = aulas({}, (d) => { d.compra.documentos.empresa.fins_de_ano.push(["2026-12-31", 900000]); }).compra.pistas.at(-1); assert.match(v.numero, /1\.000 a mais que em 31\/12\/2025/);
});
test("Derivativos: bolsas, saldo, oscilação e taxa mudam a leitura", () => {
  const a = aulas().derivativos, s = (antes, saldo) => aulas({antes, saldo}).derivativos.pistas.find((p) => p.fez); assert.equal(a.historia.certa, 1); assert.match(a.frases[0], /Na Binance, os contratos abertos cresceram; em Chicago, a mudança é pequena demais/); assert.match(a.pistas[0].numero, /Em dólares, o total foi 8% menor, porque o preço do bitcoin caiu/); assert.doesNotMatch(texto(a), /mesmo dinheiro|segunda combina mais/, "preço menor não cria contrato");
  assert.equal(aulas({chi: 15}).derivativos.historia.certa, 0); assert.equal(aulas({chi: -15}).derivativos.historia.certa, 2); assert.equal(aulas({bin: 1}).derivativos.historia.certa, 3); assert.match(aulas({}, (d) => { d.derivativos.abertos = null; }).derivativos.frases[0], /pelo menos uma das bolsas/);
  assert.equal(s(25000, 5000).fez, "ficaram menos comprados"); assert.equal(s(-9000, 9000).fez, "passaram de vendidos a comprados"); assert.equal(s(9000, -9000).fez, "passaram de comprados a vendidos"); assert.equal(s(-25000, -5000).fez, "ficaram menos vendidos"); assert.equal(s(1000, 20000).fez, "ficaram mais comprados");
  assert.match(texto(aulas({taxa: 40, tant: 39}).derivativos), /Pode ser pressa de quem aposta na alta durante o mês todo/, "nível alto é lido mesmo sem mudança"); assert.match(texto(aulas({taxa: -6}).derivativos), /quem apostou na queda pagou uma taxa de 6,0% ao ano/); assert.match(texto(a), /preço do contrato ficou abaixo do preço do bitcoin/);
  assert.match(aulas({esp: 30}).derivativos.frases.join(" "), /embutem menos oscilação do que quatro semanas antes\. A oscilação/, "sem falar de pico quando cai");
});
test("o menor nível em Chicago olha a série inteira, e comparação sem quatro semanas some", () => {
  const n = (d) => G.aulas(w, d).derivativos.pistas.find((p) => /Chicago/.test(p.nome) && /Havia/.test(p.numero)), x = dados(); x.derivativos.cme.abertos = x.derivativos.cme.abertos.map((v, i) => i === 20 ? 70000 : i === 199 ? 75000 : v); assert.match(n(x).numero, /menor nível desde julho de 2023/);
  const y = dados(); y.derivativos.abertos.dias.splice(-6, 5); y.derivativos.abertos.serie.splice(-6, 5); assert.equal(G.aulas(w, y).derivativos.pistas.some((p) => /Binance/.test(p.nome) && /Havia/.test(p.numero)), false);
});
test("um susto no período de comparação: a aula diz que depende do dia, e não que subiu ou caiu", () => {
  const susto = (v) => aulas({esp: 61, oco: 61}, (d) => { d.derivativos.esperada.serie[196] = v; }).derivativos, p = (a) => a.pistas.find((x) => /oscilação/.test(x.nome)), a = susto(77);
  assert.equal(p(a).t, 0); assert.match(p(a).dep, /Contra 24\/11\/2026 \(52%\), subiu; contra 08\/12\/2026 \(77%\), caiu/); assert.match(p(a).numero, /variou de 52% a 77%/); assert.match(a.frases.join(" "), /depende do dia de comparação/); assert.doesNotMatch(a.frases.join(" "), /embutem (mais|menos) oscilação/); assert.match(texto(a), /\*\*Tamanho:\*\* depende do dia de comparação\./);
  assert.ok(!p(susto(53)).dep); assert.match(susto(53).frases.join(" "), /embutem mais oscilação/);
  const b = aulas({}, (d) => { const s = d.derivativos.abertos.serie; s[194] = 90000; s[196] = 130000; }).derivativos; assert.notEqual(b.historia.certa, 0); assert.match(b.frases[0], /Em nenhuma das duas bolsas/); assert.match(b.pistas[0].numero, /variou de 90\.000 a 130\.000/);
  const c = aulas({ibit: 0}, (d) => { const f = d.compra.fundo; f.serie = [[dia(-35), 700000], [dia(-32), 740000], [dia(-28), 780000], [dia(0), 740000]]; }).compra; assert.equal(c.pistas[0].lado, 0); assert.match(c.pistas[0].dep, /Contra 24\/11\/2026/);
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
  for (const a of Object.values(aulas())) for (const pod of [false, true]) { const t = A.paraIA(a, "31/12/2026", pod); for (const p of a.pistas) assert.ok(t.includes(p.numero)); for (const x of ["Não é recomendação de investimento", "Não invente número", "pequena demais para ler", "Palavras difíceis", "Leitura ruim", "Antes de entregar, confira", `/leitura-${A.ARQUIVO[a.id]}.md`]) assert.ok(t.includes(x), x); assert.equal(/Duas vozes/.test(t), pod); assert.equal(/ninguém a responde/.test(t), pod); assert.equal(/400 palavras/.test(t), !pod); }
});
test("as notícias só entram quando pedidas, em um bloco com fonte, data e sem causa", () => {
  for (const a of Object.values(aulas())) { const t = A.paraIA(a, "31/12/2026", "noticias"); for (const x of ["Duas vozes", "Só neste bloco use a internet", "Mesma época não é causa", "diga o veículo, o dia em que o fato aconteceu", "Não é recomendação de investimento", ...a.pistas.map((p) => p.numero)]) assert.ok(t.includes(x), x); for (const f of [false, true]) assert.doesNotMatch(A.paraIA(a, "31/12/2026", f), /internet|notícia/i); }
});
test("o podcast de Quem compra deixa a operação casada para Derivativos, sem esconder que ela existe", () => {
  const a = aulas(); assert.match(A.paraIA(a.compra, "x", true), /terceira explicação possível, ligada a contratos/); assert.doesNotMatch(A.paraIA(a.derivativos, "x", true), /fica para o episódio de Derivativos/); assert.doesNotMatch(A.paraIA(a.compra, "x", false), /fica para o episódio/);
  for (const x of Object.values(a)) assert.match(A.paraIA(x, "x", true), /O aluno melhora de verdade[\s\S]*Falas curtas[\s\S]*Siga esta ordem/);
});
test("os roteiros do repositório são os que o código gera, e a coleta grava a leitura", () => {
  for (const [id, n] of Object.entries(A.ARQUIVO)) assert.equal(fs.readFileSync(path.join(__dirname, `../roteiros/${n}.md`), "utf8"), A.roteiroFixo(id, A.ROTEIRO[id]), `rode: node scripts/terminal/gerar_leitura.js --roteiros (${n})`);
  const p = fs.mkdtempSync(path.join(os.tmpdir(), "aula-")), agora = dados(), j = JSON.stringify(agora).replaceAll("2026-", `${new Date().getUTCFullYear() + 1}-`); fs.writeFileSync(path.join(p, "t.json"), j);
  execFileSync("node", [path.join(__dirname, "../scripts/terminal/gerar_leitura.js"), path.join(p, "t.json"), p]); for (const n of Object.values(A.ARQUIVO)) assert.match(fs.readFileSync(path.join(p, `leitura-${n}.md`), "utf8"), /## O que não dá para saber/);
});
