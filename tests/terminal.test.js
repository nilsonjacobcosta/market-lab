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
  assert.equal(r(13.23), "Este indicador esteve mais alto em 87% dos dias desde 2014");
  assert.equal(r(0.42), "Este indicador esteve mais alto em 99,6% dos dias desde 2014");
  assert.equal(r(68.66), "Este indicador esteve mais baixo em 69% dos dias desde 2014");
  assert.equal(r(1.73, {desde: "2014-06-15"}), "Este indicador esteve mais alto em 98% dos dias desde jun/2014");
  for (const quase of [99.98, 0.02]) assert.match(r(quase), / em 99,9% dos dias /, "quase recorde não vira 100%");
  assert.equal(r(100, {extremo: "maior"}), "Este indicador está no maior nível desde 2014");
  assert.equal(r(0.02, {extremo: "menor"}), "Este indicador está no menor nível desde 2014");
  const fim = Date.UTC(2026, 11, 27), v = (posicao, desde, dias, antes) => T.vez({posicao, nivel: {desde, dias, antes}}, fim);
  assert.equal(v(13, "2026-12-04", 21, "2023-01-12"), "Está em um nível tão baixo desde 04/12/2026, com pausas. Antes, a última vez tinha sido em 12/01/2023.");
  assert.equal(v(13, "2026-12-25", 3, "2023-01-12"), "Está em um nível tão baixo desde 25/12/2026. Antes, a última vez tinha sido em 12/01/2023.");
  assert.equal(v(99, "2026-12-26", 2, null), "Está em um nível tão alto desde 26/12/2026. Antes, nunca tinha chegado a ele.");
  assert.equal(v(80, "2026-12-27", 1, "2025-03-04"), "A última vez em um nível tão alto tinha sido em 04/03/2025."); assert.equal(v(100, "2026-12-27", 1, null), "O nível nunca tinha sido tão alto.");
});

/* ---------- escada ---------- */
test("escada: ordem de valor, lado de cada referência e soma das três partes", () => {
  const d = copia();
  d.preco = 100; d.conferencia.preco.em_95 = 1.5;
  d.niveis = {drawdown: {valor: 200, em: "2025-10-06"}, p200w: {valor: 101}, p200d: {valor: 98}, sth_mvrv: {valor: 125}, mvrv: {valor: 100.5}, lth_mvrv: {valor: 80}};
  const e = T.niveis(TEXTOS, d);
  assert.deepEqual(e.linhas.map((l) => l.id), ["drawdown", "sth_mvrv", "p200w", "mvrv", "preco", "p200d", "lth_mvrv"]);
  assert.deepEqual(e.linhas.map((l) => l.texto), ["50% abaixo", "20% abaixo", "quase igual", "quase igual", undefined, "2,0% acima", "25% acima"]);
  assert.match(e.frase, /Das 6 referências da lista, 2 estão acima do preço, 2 estão abaixo e 2 têm quase o mesmo valor\.$/);
  assert.match(e.nota, /diferença menor que 1,5%; .* Estar perto de uma referência não garante/);
  Object.assign(d.niveis.mvrv, {valor: 105}); Object.assign(d.niveis.p200w, {valor: 105}); Object.assign(d.niveis.lth_mvrv, {valor: 100.2});
  assert.match(T.niveis(TEXTOS, d).frase, /4 estão acima do preço, 1 está abaixo e 1 tem quase o mesmo valor\.$/);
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
  assert.equal(m.titulo, "20 indicadores não são 20 informações"); assert.match(m.colunas, /, nos domingos desde jun\/2014\. As colunas seguem a ordem das linhas\.$/);
  const q = DADOS.no_quarto_mais_baixo;
  assert.ok(m.quarto.startsWith(`Hoje, ${q.hoje} dos 20 est`) && m.quarto.includes(`ver mais da metade ali (${q.muitos} ou mais)`), m.quarto);
  assert.equal(m.soma.numero, `Cerca de ${Math.round(c.independentes)}`);
  const encolheu = IDS.filter((id) => { const e = DADOS.indicadores[id].epocas.map((x) => x[2]); return e.slice(0, -1).every((x) => e.at(-1) < x); }).length;
  assert.ok(m.regra.at(-1).includes(`em ${encolheu} dos 20, o maior valor desta época, até agora, é menor`), m.regra.at(-1));
  const g = m.matriz.slice(0, 11).flatMap((l, i) => l.slice(0, i).map(Math.abs)), media = g.reduce((s, x) => s + x, 0) / g.length / 100;
  assert.ok(m.texto.includes(`é de ${media.toFixed(2).replace(".", ",")}.`), m.texto);
  assert.equal(m.tabela.linhas.length, 20); assert.equal(m.tabela.linhas[0].length, 21);
  assert.deepEqual([0, 29, 30, -49, 50, 69, 70, -90, 100].map(T.faixa), [0, 0, 1, 1, 2, 2, 3, 4, 4]);
  assert.equal(T.par(m, 0, 1), "MVRV e NUPL: correlação de 1,00, quase a mesma história.");
  assert.equal(T.par(m, 3, 3), "LTH NUPL: comparado com ele mesmo.");
});

test("mapa: só conta como pico menor o que é menor que o de todas as épocas anteriores", () => {
  const d = copia(); IDS.forEach((id) => { d.indicadores[id].epocas = [["2012-11-28", 0, 5], ["2016-07-09", 0, 2], ["2020-05-11", 0, 4], ["2024-04-20", 0, 3]]; });
  assert.match(T.mapa(TEXTOS, d).regra.at(-1), /em 0 dos 20, o maior valor/);
  d.indicadores.mvrv.epocas[3][2] = 1.9; assert.match(T.mapa(TEXTOS, d).regra.at(-1), /em 1 dos 20, o maior valor/);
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
  assert.match(T.conferencia(TEXTOS, d).itens[0][1], /semanas até 20\/12\/2026, metade/);
  assert.equal(T.conferencia(TEXTOS, d).parou, "", "quatro dias depois do último domingo ainda está em dia");
  d.conferencia.preco.ate = "2026-12-02"; assert.match(T.conferencia(TEXTOS, d).parou, /^ATENÇÃO: a segunda fonte parou em 02\/12\/2026/);
  d.conferencia.preco.ate = "2026-12-03"; assert.equal(T.conferencia(TEXTOS, d).parou, "");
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
      assert.equal(l.linhas[0][1], T.formatar(TEXTOS.indicadores[id].formato, g.serie.at(-1)[1])); assert.match(l.linhas[1][1], /^US\$\u00a0[\d.,]+$/);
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
  d.indicadores.mvrv.periodos = [["2011-08-06", "2012-04-28", 267, 152], ["2014-10-04", "2015-10-22", 384, 301], ["2020-03-12", "2020-03-18", 7, 6], ["2026-12-04", "2026-12-21", 18, 18]];
  d.indicadores.p200w.periodos = [["2015-01-14", "2015-01-14", 1, 1], ["2022-06-14", "2023-10-15", 489, 424], ["2026-06-05", "2026-12-24", 203, 203]];
  const f = T.ficha(TEXTOS, BASE, d, "mvrv"), g = T.ficha(TEXTOS, BASE, d, "p200w");
  assert.match(f.naoDiz, /Desde 2012, houve 3 períodos abaixo do custo já encerrados\. Duraram de 7 a 384 dias, contando as pausas; de fato abaixo, de 6 a 301 dias\.$/);
  assert.deepEqual(f.tabelas[0].linhas.at(-1), ["04/12/2026", "21/12/2026, em aberto", "18", "18"]);
  assert.match(g.naoDiz, /de jun\/2022 a out\/2023, durou 489 dias, contando as pausas; de fato abaixo, 424\./);
  assert.deepEqual(f.tabelas[1].linhas.map((l) => l[0]), ["nov/2012 a jul/2016", "jul/2016 a mai/2020", "mai/2020 a abr/2024", "desde abr/2024"]);
  assert.deepEqual(g.tabelas[0].linhas.at(-1), ["05/06/2026", "em curso", "203", "203"]);
  assert.deepEqual(f.grafico.faixas.map((x) => x.rotulo), ["267 dias", "384 dias", undefined, undefined], "só os longos levam rótulo");
  assert.match(f.notaGrafico, /^O número no alto é a duração dos períodos mais longos, em dias\. Halving é/); assert.match(R.ficha("puell").notaGrafico, /^Halving é/);
  d.indicadores.mvrv.periodos = [101, 160, 120, 140, 99, 110, 130].map((n, i) => [`20${14 + i}-01-01`, `20${14 + i}-06-01`, n, n]);
  assert.deepEqual(T.ficha(TEXTOS, BASE, d, "mvrv").grafico.faixas.map((x) => x.curto), [undefined, "160", "120", "140", undefined, "110", "130"], "só os cinco mais longos, com 100 dias ou mais");
  d.indicadores.mvrv.periodos = [["2026-12-04", "2026-12-21", 18, 18]];
  assert.equal(T.ficha(TEXTOS, BASE, d, "mvrv").naoDiz, "Que a queda acabou.");
});

test("parentes: os três mais próximos, com sinal, e o aviso de quem não tem nenhum", () => {
  const d = copia(), o = d.correlacao.ordem, i = o.indexOf("puell"), por = (id, r) => { d.correlacao.matriz[i][o.indexOf(id)] = d.correlacao.matriz[o.indexOf(id)][i] = r; };
  o.forEach((id) => id !== "puell" && por(id, 10)); por("sopr", -79); por("mvrv", 60); por("thermo", 40);
  const p = () => T.ficha(TEXTOS, BASE, d, "puell").parentes;
  assert.deepEqual(p().lista.map((x) => [x.id, x.r]), [["sopr", "−0,79"], ["mvrv", "0,60"], ["thermo", "0,40"]]);
  assert.equal(p().texto, "SOPR é o mais parecido: os dois repetem boa parte, mas não tudo.");
  por("sopr", -90); assert.match(p().texto, /quase a mesma história\.$/);
  por("sopr", 10); por("mvrv", 29); por("thermo", 20); assert.equal(p().texto, "MVRV é o mais parecido: os dois quase não têm nada em comum.");
});

test("resposta em palavras: o lado da linha, o tamanho e a posição", () => {
  const r = (id, valor, resto = {}) => { const d = copia(); d.conferencia.preco.em_95 = 1.5; Object.assign(d.indicadores[id], {valor}, resto); return T.resposta(TEXTOS, d, id); };
  assert.equal(r("mvrv", 0.9), "No prejuízo: o preço está 10% abaixo do custo médio."); assert.equal(r("mvrv", 1.0071), "Quase no empate com o custo médio.");
  assert.equal(r("sth_mvrv", 1.0735), "No lucro, na média: o preço está 7,4% acima do custo deles."); assert.equal(r("sth_mvrv", 1.0004), "No empate.", "0,0% não tem lado");
  assert.equal(r("sth_nupl", -0.1458), "Há prejuízo no papel, na média, de 15% do valor dessas moedas."); assert.equal(r("lth_sopr", 0.7012), "No prejuízo, na média: as moedas valiam 30% menos que o custo.");
  assert.equal(r("supply", 55.4), "De cada 100 moedas, 55 valem o que custaram ou mais."); assert.equal(r("drawdown", -60.34), "O preço está 60% abaixo do maior já visto.");
  assert.equal(r("puell", 0.62), "Recebem 38% menos que na média do último ano."); assert.equal(r("thermo", 10.36), "10,4 dólares de valor de mercado para cada dólar pago a eles.");
  assert.deepEqual([50, 50.1].map((posicao) => r("rhodl", 500, {posicao})), ["O dinheiro da semana pesa menos que na maioria dos dias.", "O dinheiro da semana pesa mais que na maioria dos dias."]);
  assert.deepEqual([24.9, 25, 75, 75.1].map((posicao) => r("sellside", 0.01, {posicao})), ["Pequenos, para o próprio histórico.", "No meio do próprio histórico.", "No meio do próprio histórico.", "Grandes, para o próprio histórico."]);
  const d = copia(), v = d.diario.valores.liveliness, com = (mes) => { v[v.length - 31] = mes; d.indicadores.liveliness.valor = 0.655; return T.resposta(TEXTOS, d, "liveliness"); };
  assert.match(com(0.652), /^Estão se mexendo/); assert.match(com(0.658), /^A maioria espera/); assert.match(com(0.6552), /^Quase sem mudança/);
  v[v.length - 31] = null; v[v.length - 32] = 0.65; assert.match(T.resposta(TEXTOS, d, "liveliness"), /^Estão se mexendo/, "dia sem valor: vale o anterior");
});

test("caminho das fichas: das seis perguntas, na ordem, até o mapa; dentro da família, a vizinha", () => {
  const passos = []; let id = IDS[0];
  while (id) { passos.push(id); id = R.ficha(id).seguinte.id; }
  assert.deepEqual(passos, TEXTOS.familias.map((f) => f.indicadores[0]));
  assert.match(R.ficha("mvrv").seguinte.texto, /^Próxima pergunta \(2 de 6\): Quem comprou há pouco está no lucro\?$/);
  assert.equal(R.ficha("nupl").seguinte.id, "lth_mvrv"); assert.equal(R.ficha("lth_sopr").seguinte.id, "sth_mvrv", "a última da família passa à pergunta seguinte");
});

test("lista: o que o resto da família repete, os 30 dias antes do mesmo lado e só o que tem pesquisa", () => {
  const d = copia(), o = d.correlacao.ordem, por = (a, b, r) => { d.correlacao.matriz[o.indexOf(a)][o.indexOf(b)] = d.correlacao.matriz[o.indexOf(b)][o.indexOf(a)] = r; };
  TEXTOS.familias[1].indicadores.slice(1).forEach((id) => por("sth_mvrv", id, 80)); TEXTOS.familias[0].indicadores.slice(1).forEach((id) => por("mvrv", id, 40));
  assert.deepEqual(T.familias(TEXTOS, d).map((f) => f.outras), ["Mais 10 nesta família", "Mais 4, que repetem boa parte deste", "", "", "", ""]);
  Object.assign(d.indicadores.p200w, {posicao: 2, posicao_30d: 60, extremo: null}); Object.assign(d.indicadores.puell, {posicao: 80, posicao_30d: 60, extremo: null});
  const l = Object.fromEntries(T.familias(TEXTOS, d).flatMap((f) => f.linhas).map((x) => [x.id, x]));
  assert.deepEqual(l.p200w.detalhes, ["Há 30 dias, eram 40%.", "Nível B (estudo revisado por pares): não antecipou o mês seguinte."]);
  assert.deepEqual(l.puell.detalhes, ["Há 30 dias, eram 60%."], "sem estudo, a frase geral do modo já diz");
  const m = T.modos(TEXTOS, d);
  assert.match(m.avancado, /^Os 20 indicadores\..* Em 12 deles não localizamos estudo que teste a medida: Nível C \(especialista, sem dados citados\)\./);
  assert.match(m.iniciante, /Comece por “Preço contra o custo médio”/); 
  d.indicadores.mvrv.epocas = [["2012-11-28", 0.57, 6.03], ["2016-07-09", 0.7, 4.7], ["2020-05-11", 0.5, 3], ["2024-04-20", 0.8, 2]]; assert.match(T.modos(TEXTOS, d).cuidado, /já foi de 0,50 a 6,03\.$/);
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
    const p = TEXTOS.indicadores[id].pesquisa, f = R.ficha(id).pesquisa, l = R.familias.flatMap((x) => x.linhas).find((x) => x.id === id).detalhes.find((x) => x.startsWith("Nível"));
    if (p.nivel === null) { assert.equal(f.nivel, "Não se aplica"); assert.match(l, /^Nível não se aplica: /); continue; }
    assert.equal(f.nivel, `Nível ${p.nivel} (${BASE.niveis[p.nivel]})`);
    if (p.nivel === "C") assert.equal(l, undefined); else assert.match(l, new RegExp(`^Nível ${p.nivel} \\([^)]+\\): .+\\.$`));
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
