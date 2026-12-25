// Contas e textos do Terminal de estudo do Bitcoin. Rodar: node --test tests/terminal.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), os = require("os"), path = require("path"), {execFileSync} = require("child_process");
const RAIZ = path.join(__dirname, ".."), PASTA = path.join(RAIZ, "monitor/terminal-bitcoin"), ler = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const T = require(path.join(PASTA, "contas.js")), C = require(path.join(RAIZ, "monitor/por-mercado/calculos.js"));
const TEXTOS = ler(path.join(PASTA, "textos.json")), BASE = ler(path.join(RAIZ, "monitor/por-mercado/paineis.json")), DIA = 864e5, iso = (t) => new Date(t).toISOString().slice(0, 10);

// A amostra sintética passa pelas mesmas contas da coleta de verdade.
const arquivo = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "terminal-")), "terminal.json");
execFileSync("python3", [path.join(RAIZ, "scripts/terminal/gerar_amostra.py"), arquivo]);
const DADOS = ler(arquivo), copia = () => structuredClone(DADOS), R = T.montar(TEXTOS, BASE, DADOS), IDS = TEXTOS.familias.flatMap((f) => f.indicadores);

/* ---------- números e frases ---------- */
test("formatos: casas, porcentagem e sinal de menos tipográfico", () => {
  assert.deepEqual([["2", 0.99084], ["2", -0.00924], ["2", -0.001], ["0", 602.6], ["5", 0.00078154], ["%", 54.239], ["%", -60.977], ["%2", 0.0023581], ["3", 0.97875]].map(([f, v]) => T.formatar(f, v)),
    ["0,99", "−0,01", "0,00", "603", "0,00078", "54%", "−61%", "0,24%", "0,979"]);
  assert.deepEqual([["5", 0.002], ["2", 0.5], ["%", -40], ["%2", 0.0005], ["0", 20000]].map(([f, v]) => T.noEixo(f, v)), ["0,002", "0,5", "−40%", "0,05%", "20.000"]);
});

test("frase a que falta um fato não aparece", () => {
  assert.equal(T.preencher(["Que a queda acabou.", "Duraram de {menor} a {maior} dias."], {menor: 7, maior: 384}), "Que a queda acabou. Duraram de 7 a 384 dias.");
  assert.equal(T.preencher(["Que a queda acabou.", "Duraram de {menor} a {maior} dias."], {menor: 7}), "Que a queda acabou.");
});

test("lugar no histórico: do lado mais curto, e recorde dito como recorde", () => {
  const r = (posicao, resto) => T.lugar({posicao, desde: "2014-01-01", extremo: null, ...resto});
  assert.equal(r(13.23), "Mais baixo que em 87% dos dias desde 2014");
  assert.equal(r(0.42), "Mais baixo que em 99,6% dos dias desde 2014");
  assert.equal(r(68.66), "Mais alto que em 69% dos dias desde 2014");
  assert.equal(r(1.73, {desde: "2014-06-15"}), "Mais baixo que em 98% dos dias desde jun/2014");
  assert.equal(r(100, {extremo: "maior"}), "No maior nível desde 2014");
  assert.equal(r(0.02, {extremo: "menor"}), "No menor nível desde 2014");
  assert.match(T.vez({posicao: 13, ultima_vez: "2023-01-12"}), /tão baixo foi em 12\/01\/2023\.$/);
  assert.match(T.vez({posicao: 99, ultima_vez: null}), /nunca tinha sido tão alto\.$/);
});

/* ---------- escada ---------- */
test("escada: ordem de valor, lado de cada referência e soma das três partes", () => {
  const d = copia();
  d.preco = 100; d.conferencia.preco.em_95 = 1.5;
  d.niveis = {drawdown: {valor: 200, em: "2025-10-06"}, p200w: {valor: 101}, p200d: {valor: 98}, sth_mvrv: {valor: 125}, mvrv: {valor: 100.5}, lth_mvrv: {valor: 80}};
  const e = T.niveis(TEXTOS, d);
  assert.deepEqual(e.linhas.map((l) => l.id), ["drawdown", "sth_mvrv", "p200w", "mvrv", "preco", "p200d", "lth_mvrv"]);
  assert.deepEqual(e.linhas.map((l) => l.texto), ["50% abaixo", "20% abaixo", "quase igual", "quase igual", undefined, "2,0% acima", "25% acima"]);
  assert.match(e.frase, /Comparado com 6 referências, ele está abaixo de 2, acima de 2 e quase igual a 2\.$/);
  assert.match(e.nota, /diferença menor que 1,5%/);
  assert.equal(e.linhas[0].nome, "Maior preço já visto, em 06/10/2025");
});

test("escada sem a segunda fonte: não há margem, e ninguém é “quase igual”", () => {
  const d = copia(); d.conferencia = null; d.preco = 100; d.niveis.mvrv.valor = 100.01;
  const e = T.niveis(TEXTOS, d);
  assert.ok(!/quase igual/i.test(e.frase + e.nota));
  assert.equal(e.linhas.find((l) => l.id === "mvrv").lado, "abaixo");
});

/* ---------- mapa ---------- */
test("mapa: na ordem das famílias, simétrico, com os números que saem dos dados", () => {
  const m = R.mapa, c = DADOS.correlacao;
  assert.deepEqual(m.ordem, IDS);
  m.matriz.forEach((l, i) => l.forEach((x, j) => { assert.equal(x, m.matriz[j][i]); assert.equal(x, c.matriz[c.ordem.indexOf(IDS[i])][c.ordem.indexOf(IDS[j])]); }));
  assert.deepEqual(m.blocos, [{de: 0, n: 11}, {de: 11, n: 5}]);
  assert.equal(m.titulo, "20 indicadores não são 20 informações");
  assert.ok(m.quarto.texto.includes(`ver mais da metade deles ali (${DADOS.no_quarto_mais_baixo.muitos} ou mais)`));
  const g = m.matriz.slice(0, 11).flatMap((l, i) => l.slice(0, i).map(Math.abs)), media = g.reduce((s, x) => s + x, 0) / g.length / 100;
  assert.ok(m.texto.includes(`é de ${media.toFixed(2).replace(".", ",")}.`), m.texto);
  assert.equal(m.tabela.linhas.length, 20); assert.equal(m.tabela.linhas[0].length, 21);
  assert.deepEqual([0, 29, 30, -49, 50, 69, 70, -90, 100].map(T.faixa), [0, 0, 1, 1, 2, 2, 3, 4, 4]);
  assert.equal(T.par(m, 0, 1), "MVRV e NUPL: correlação de 1,00, quase a mesma história.");
  assert.equal(T.par(m, 3, 3), "LTH NUPL: comparado com ele mesmo.");
});

test("mapa: se o bloco grande se dividir na conta do dia, a página avisa", () => {
  const d = copia(), [a, ...resto] = TEXTOS.familias[0].indicadores;
  d.correlacao.grupos = [TEXTOS.familias[0].indicadores, IDS.slice(11)];
  assert.equal(T.mapa(TEXTOS, d).dividiu, "");
  d.correlacao.grupos = [resto, [a, ...IDS.slice(11)]];
  assert.equal(T.mapa(TEXTOS, d).dividiu, TEXTOS.mapa.dividiu);
});

/* ---------- conferência ---------- */
test("conferência: iguais, diferentes e ausente", () => {
  const d = copia();
  d.conferencia.semanas_abaixo = {bitview: [55, 19], outras: [55, 19], de: "2014-09-21"};
  assert.match(T.conferencia(TEXTOS, d).itens[1][1], /os mesmos períodos já encerrados desde set\/2014, com 55 e 19 semanas/);
  d.conferencia.semanas_abaixo.outras = [55, 18];
  assert.match(T.conferencia(TEXTOS, d).itens[1][1], /discordam.*duraram 55 e 19 semanas; pelas outras, 55 e 18\./);
  d.conferencia = null;
  const c = T.conferencia(TEXTOS, d);
  assert.deepEqual(c.itens, []); assert.match(c.falta, /^Nesta coleta, a segunda fonte não veio/);
});

/* ---------- fichas ---------- */
test("toda ficha fecha, sem lacuna nem número quebrado", () => {
  for (const id of IDS) {
    const f = R.ficha(id), {grafico, ...resto} = f, texto = JSON.stringify(resto);
    assert.ok(!/undefined|NaN|null|\{\w+\}|Infinity/.test(texto), `${id}: ${texto}`);
    assert.equal(f.valor, T.formatar(TEXTOS.indicadores[id].formato, DADOS.indicadores[id].valor));
    assert.equal(f.parentes.lista.length, 3); assert.ok(f.parentes.lista.every((x) => x.id !== id));
    assert.ok(f.tabelas.length >= 1 && f.tabelas.every((t) => t.linhas.length && t.linhas.every((l) => l.length === t.colunas.length)), id);
    for (const g of [grafico, grafico.janelas[0][2]]) {
      const t = g.serie.map((q) => q[0]);
      assert.ok(t.every((x, i) => !i || x > t[i - 1]), `${id}: datas em ordem`);
      assert.ok(g.serie.every((q) => Number.isFinite(q[1]) && (g.escala === "linear" || q[1] > 0)), id);
      assert.equal(iso(t.at(-1)), DADOS.ultimo_dia);
      const l = g.leitura(t.at(-1));
      assert.equal(l.linhas[0][1], f.valor); assert.match(l.linhas[1][1], /^US\$\u00a0[\d.,]+$/);
    }
  }
});

test("gráfico: um ponto por domingo, o último dia no fim e 12 meses dia a dia", () => {
  const s = T.semanal(DADOS, "mvrv"), dias = T.serie(DADOS.diario, "mvrv");
  assert.equal(iso(s[0][0]), "2012-01-01");
  assert.deepEqual([...new Set(s.slice(0, -1).map((q) => new Date(q[0]).getUTCDay()))], [0]);
  assert.deepEqual([iso(s.at(-2)[0]), iso(s.at(-1)[0])], ["2026-12-20", "2026-12-24"]);
  assert.equal(dias.length, 366); assert.equal(dias[1][0] - dias[0][0], DIA);
  const d = copia();   // quando o último dia é um domingo, ele não se repete
  d.diario.valores.mvrv = d.diario.valores.mvrv.slice(0, -4);
  assert.equal(iso(T.semanal(d, "mvrv").at(-1)[0]), "2026-12-20");
  assert.equal(T.semanal(d, "mvrv").length, s.length - 1);
});

test("períodos: contagem dos encerrados, o aberto e o em curso", () => {
  const d = copia();
  d.indicadores.mvrv.periodos = [["2011-08-06", "2012-04-28", 267], ["2014-10-04", "2015-10-22", 384], ["2020-03-12", "2020-03-18", 7], ["2026-12-04", "2026-12-21", 18]];
  d.indicadores.p200w.periodos = [["2015-01-14", "2015-01-14", 1], ["2022-06-14", "2023-10-15", 489], ["2026-06-05", "2026-12-24", 203]];
  const f = T.ficha(TEXTOS, BASE, d, "mvrv"), g = T.ficha(TEXTOS, BASE, d, "p200w");
  assert.match(f.naoDiz, /Desde 2012, os 3 períodos já encerrados abaixo do custo duraram de 7 a 384 dias\.$/);
  assert.deepEqual(f.tabelas[0].linhas.at(-1), ["04/12/2026", "21/12/2026, em aberto", "18"]);
  assert.match(g.naoDiz, /de jun\/2022 a out\/2023, durou 489 dias/);
  assert.deepEqual(f.tabelas[1].linhas.map((l) => l[0]), ["nov/2012 a jul/2016", "jul/2016 a mai/2020", "mai/2020 a abr/2024", "desde abr/2024"]);
  assert.deepEqual(g.tabelas[0].linhas.at(-1), ["05/06/2026", "em curso", "203"]);
  assert.deepEqual(f.grafico.faixas.map((x) => x.rotulo), ["267 dias", "384 dias", undefined, undefined], "só os longos levam rótulo");
  d.indicadores.mvrv.periodos = [["2026-12-04", "2026-12-21", 18]];
  assert.equal(T.ficha(TEXTOS, BASE, d, "mvrv").naoDiz, "Que a queda acabou.");
});

test("parentes: os três mais próximos, com sinal, e o aviso de quem não tem nenhum", () => {
  const d = copia(), o = d.correlacao.ordem, i = o.indexOf("puell"), por = (id, r) => { d.correlacao.matriz[i][o.indexOf(id)] = d.correlacao.matriz[o.indexOf(id)][i] = r; };
  o.forEach((id) => id !== "puell" && por(id, 10)); por("sopr", -79); por("mvrv", 60); por("thermo", 40);
  const p = () => T.ficha(TEXTOS, BASE, d, "puell").parentes;
  assert.deepEqual(p().lista.map((x) => [x.id, x.r]), [["sopr", "−0,79"], ["mvrv", "0,60"], ["thermo", "0,40"]]);
  assert.match(p().texto, /^Nenhum chega a 0,80/);
  por("sopr", -80); assert.match(p().texto, /^Quanto mais perto de 1/);
});

test("perto demais do empate: a ficha não diz de que lado o preço está", () => {
  const d = copia(); d.conferencia.preco.em_95 = 1.5;
  d.indicadores.mvrv.valor = 0.99084;
  assert.match(T.ficha(TEXTOS, BASE, d, "mvrv").ressalva, /a menos de 1,5% do custo médio/);
  assert.match(T.ficha(TEXTOS, BASE, d, "nupl").ressalva, /não dá para dizer com segurança/);
  assert.equal(T.ficha(TEXTOS, BASE, d, "sth_mvrv").ressalva, "");
  d.indicadores.mvrv.valor = 0.98;
  assert.equal(T.ficha(TEXTOS, BASE, d, "mvrv").ressalva, "");
});

test("nível de evidência sempre com o significado, na ficha e na lista", () => {
  for (const id of IDS) {
    const p = TEXTOS.indicadores[id].pesquisa, f = R.ficha(id).pesquisa, l = R.familias.flatMap((x) => x.linhas).find((x) => x.id === id).detalhes[1];
    if (p.nivel === null) { assert.equal(f.nivel, "Não se aplica"); assert.match(l, /^Nível não se aplica: /); continue; }
    assert.equal(f.nivel, `Nível ${p.nivel} (${BASE.niveis[p.nivel]})`);
    assert.match(l, new RegExp(`^Nível ${p.nivel} \\([^)]+\\): .+\\.$`));
    assert.ok(f.texto.length > 40 && f.refs.every((r) => r && r.texto), id);
  }
});

/* ---------- busca ---------- */
test("busca: palavras comuns, sem acento, sinônimos e termo técnico", () => {
  const primeiro = (q) => R.achar(q)[0];
  assert.deepEqual(["custo", "mineração", "MINERACAO", "caro", "barato", "moedas antigas", "quem comprou há pouco", "MVRV", "halving", "liveliness", "lucro", "dinheiro"].map(primeiro),
    ["mvrv", "puell", "puell", "mvrv", "mvrv", "liveliness", "sth_mvrv", "mvrv", "puell", "liveliness", "nupl", "rhodl"]);
  assert.deepEqual(new Set(R.achar("200")), new Set(["p200w", "p200d"]));
  assert.deepEqual(R.achar("xyz"), []); assert.deepEqual(R.achar("que é a"), []);
  assert.ok(R.achar("lucro").length <= 6);
  for (const id of IDS) assert.ok(R.achar(TEXTOS.indicadores[id].termo).includes(id), id);
});

/* ---------- falta de dado ---------- */
test("indicador ausente na coleta vira aviso, e não página quebrada", () => {
  const d = copia(); delete d.indicadores.puell; delete d.indicadores.sopr;
  assert.equal(T.montar(TEXTOS, BASE, d).falta, "sem dado de SOPR e Puell Multiple");
});

test("as datas usadas nos textos vêm em UTC", () => {
  assert.equal(R.dia, "24/12/2026"); assert.equal(C.tDe("2026-12-24"), Date.UTC(2026, 11, 24));
});
