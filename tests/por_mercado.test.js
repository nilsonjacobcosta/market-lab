// Contas e cartões de "Um mercado por vez". Rodar: node --test tests/por_mercado.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const PASTA = path.join(__dirname, "..", "monitor/por-mercado");
const C = require(path.join(PASTA, "calculos.js")), K = require(path.join(PASTA, "cartoes.js"));
const CFG = JSON.parse(fs.readFileSync(path.join(PASTA, "paineis.json"), "utf8"));
const DIA = 864e5, t = C.tDe, iso = (x) => new Date(x).toISOString().slice(0, 10);
const legivel = (p) => p.map(([x, v]) => [iso(x), v]);

/* ---------- datas das barras semanais (casos vistos em mercados.json, dezembro de 2026) ---------- */
const barras = (...p) => p.map(([d, v]) => [t(d), v]);

test("índice datado no sábado: a barra vai para a sexta seguinte e a cotação do dia fica no lugar da semana em curso", () => {
  const p = barras(["2026-12-05", 1], ["2026-12-12", 2], ["2026-12-19", 3], ["2026-12-23", 4]);   // 19/12 e 23/12 são a mesma semana
  assert.deepEqual(legivel(C.semanas(p)), [["2026-12-11", 1], ["2026-12-18", 2], ["2026-12-23", 4]]);
  assert.equal(C.terminaEmSemanaInteira(p), false);
});

test("índice no fim de semana: sem cotação do dia, a última barra é a semana inteira", () => {
  const p = barras(["2026-12-05", 1], ["2026-12-12", 2]);
  assert.deepEqual(legivel(C.semanas(p)), [["2026-12-11", 1], ["2026-12-18", 2]]);
  assert.equal(C.terminaEmSemanaInteira(p), true);
});

test("câmbio e Bitcoin datados na segunda: a barra vai para o fim da própria semana, e o último ponto fica no dia real", () => {
  const cambio = barras(["2026-12-07", 1], ["2026-12-14", 2]), sabado = barras(["2026-12-07", 1], ["2026-12-19", 2]);
  assert.deepEqual(legivel(C.semanas(cambio)), [["2026-12-11", 1], ["2026-12-14", 2]]);
  assert.deepEqual(legivel(C.semanas(sabado)), [["2026-12-11", 1], ["2026-12-19", 2]]);
  assert.equal(C.terminaEmSemanaInteira(sabado), false, "sábado é dia de cotação para quem negocia todo dia");
  assert.deepEqual(legivel(C.semanas(barras(["2026-12-07", 1], ["2026-12-14", 2], ["2026-12-24", 3]), true)), [["2026-12-13", 1], ["2026-12-20", 2], ["2026-12-24", 3]]);
});

test("séries datadas de jeitos diferentes caem na mesma semana", () => {
  const indice = C.semanas(barras(["2026-12-05", 1], ["2026-12-12", 2], ["2026-12-21", 3])), btc = C.semanas(barras(["2026-12-07", 10], ["2026-12-14", 20], ["2026-12-22", 30]), true);
  assert.deepEqual(C.juntar(btc, indice).map((l) => l.slice(1)), [[10, 1], [20, 2], [30, 3]]);
});

/* ---------- juro ---------- */
test("juro em vigor no fim da semana: a mudança de quarta já vale no fechamento de sexta, e não antes", () => {
  const juro = C.mudancas(barras(["2026-12-06", 2.5], ["2026-12-13", 2.5], ["2026-12-20", 2.5], ["2026-12-24", 2.75]));
  assert.deepEqual(legivel(juro), [["2026-12-06", 2.5], ["2026-12-24", 2.75]]);
  assert.equal(C.vigente(juro, t("2026-12-23")), 2.75);   // o preço é de quarta e o juro da semana só aparece datado na quinta
  assert.equal(C.vigente(juro, t("2026-12-18")), 2.5);
  assert.equal(C.vigente(juro, t("2026-11-20")), null);
});

test("ciclos: mudanças na mesma direção formam um ciclo, e só a mudança de direção o encerra", () => {
  const juro = barras(["2020-01-03", 1], ["2020-02-07", 1.5], ["2020-03-06", 2], ["2020-06-05", 1], ["2020-07-03", 0.5], ["2020-09-04", 0.75]);
  assert.deepEqual(C.ciclosDeJuro(juro).map((c) => [c.s, iso(c.ini), iso(c.fim), c.de, c.para, c.encerrado]), [
    [1, "2020-02-07", "2020-03-06", 1, 2, true], [-1, "2020-06-05", "2020-07-03", 2, 0.5, true], [1, "2020-09-04", "2020-09-04", 0.5, 0.75, false]]);
});

test("variação no ciclo: do fechamento anterior à primeira mudança ao da semana da última; juro parado não estica o ciclo", () => {
  const p = barras(["2020-01-31", 100], ["2020-02-07", 90], ["2020-02-14", 95], ["2020-02-21", 120], ["2020-02-28", 60], ["2020-03-06", 30]);
  const c = {ini: t("2020-02-07"), fim: t("2020-02-21"), encerrado: false};
  assert.equal(C.variacaoNoCiclo(p, c).toFixed(6), "20.000000");
  assert.equal(C.variacaoNoCiclo(p, {...c, encerrado: true}).toFixed(6), "20.000000", "o número da alta não muda quando vem o primeiro corte");
  assert.equal(C.variacaoDesdeOInicio(p, c).toFixed(6), "-70.000000");
  assert.equal(C.variacaoNoCiclo(p, {...c, ini: t("2020-01-31")}), null, "ciclo que começou antes dos dados não tem número");
});

test("variação com o mesmo tempo: n semanas depois do ponto de partida; se a semana faltar, vale a anterior", () => {
  const p = barras(["2020-01-31", 100], ["2020-02-07", 90], ["2020-02-14", 95], ["2020-02-28", 60]), c = {ini: t("2020-02-05")};
  assert.deepEqual([1, 2, 3, 4].map((n) => Math.round(C.variacaoApos(p, c, n))), [-10, -5, -5, -40]);
  assert.equal(C.variacaoApos(p, {ini: t("2020-01-31")}, 1), null);
});

/* ---------- o normal ---------- */
test("normal: a mediana de todos os períodos com o mesmo número de semanas", () => {
  const p = [100, 110, 99, 99, 198].map((v, i) => [t("2020-01-03") + i * 7 * DIA, v]);
  assert.equal(C.normalDe(p, 1).toFixed(6), "5.000000", "variações de +10, −10, 0 e +100%: a mediana é a média das duas do meio");
  assert.equal(C.normalDe(p, 2).toFixed(6), "-1.000000", "variações de −1, −10 e +100%");
  assert.equal(C.normalDe(p, 5), null, "não cabe nenhum período");
  assert.deepEqual([C.mediana([3, 1, 2]), C.mediana([4, 1, 3, 2])], [2, 2.5]);
});

test("normal: semana que falta na fonte não encurta os outros períodos", () => {
  const p = Array.from({length: 30}, (_, i) => [t("2020-01-03") + i * 7 * DIA, 100 * 1.01 ** i]), esperado = (1.01 ** 4 - 1) * 100;
  assert.ok(Math.abs(C.normalDe(p, 4) - esperado) < 1e-9);
  assert.ok(Math.abs(C.normalDe(p.filter((_, i) => i !== 10 && i !== 11), 4) - esperado) < 1e-9);
});

/* ---------- períodos e contagens ---------- */
test("períodos: junta intervalos dentro da folga, separa os maiores e aplica o mínimo de pontos", () => {
  const l = [0, 7, 14, 28, 100, 107].map((d) => [t("2020-01-06") + d * DIA, 1]);
  assert.deepEqual(C.periodos(l, () => true, 14).map((e) => [(e.fim - e.ini) / DIA, e.n]), [[28, 4], [7, 2]]);
  assert.equal(C.periodos(l, () => true, 14, 3).length, 1);
  assert.equal(C.semanasNoPeriodo({ini: t("2026-11-30"), fim: t("2026-12-24")}), 4);
});

test("mesmo lado e contagem móvel", () => {
  const l = [[1, 10, 5], [2, 11, 6], [3, 10, 7], [4, 9, 6], [5, 9, 6]], lados = C.mesmoLado(l);
  assert.deepEqual(lados.map((x) => x[1]), [true, false, true, true]);
  assert.deepEqual(C.contagemMovel(lados, 2), [[3, 1], [4, 1], [5, 2]]);
});

test("um ano antes: a mesma semana, 52 semanas atrás", () => {
  const p = Array.from({length: 60}, (_, i) => [t("2025-11-07") + i * 7 * DIA, i]);
  assert.equal(C.umAnoAntes(p)[1], 7);
});

test("marcas dos eixos caem em números redondos e dentro da faixa", () => {
  assert.deepEqual(C.marcasLineares(-0.4, 6.7, 5), [0, 2, 4, 6]);
  assert.deepEqual(C.marcasLog(700, 8000, 6), [1000, 2000, 5000]);
  assert.ok(C.marcasLog(5300, 6100, 6).length >= 3, "faixa estreita usa marcas lineares");
});

/* ---------- a página inteira, com dados inventados ---------- */
// Tudo sobe 1% por semana nos anos pares e cai 1% nos ímpares; o juro sobe em 2010, 2015 e 2022 e desce nos anos seguintes.
function dadosInventados() {
  const sab = [], seg = [], custo = [], juro = [], mensal = [], fim = t("2026-12-23"), par = (x) => C.ano(x) % 2 === 0;
  let v = 1000;
  for (let x = t("2003-12-27"); x + 9 * DIA < fim; x += 7 * DIA) { v *= par(x) ? 1.01 : 0.99; sab.push([iso(x), v]); seg.push([iso(x + 2 * DIA), v / 100]); custo.push([iso(x + 8 * DIA), 10]); }
  [sab, seg, custo].forEach((p) => p.push(["2026-12-23", p[p.length - 1][1] * 1.01]));
  let j = 3;
  for (let x = t("2000-01-07"); x <= fim; x += 7 * DIA) {
    const y = C.ano(x), semana = Math.floor((x - Date.UTC(y, 0, 1)) / (7 * DIA));
    if (semana % 8 === 7) { if ([2010, 2015, 2022].includes(y)) j += 0.25; if ([2011, 2016, 2023].includes(y)) j -= 0.25; }
    juro.push([iso(x), j]);
  }
  for (let m = 2000 * 12; m <= 2026 * 12 + 10; m++) mensal.push([iso(Date.UTC(Math.floor(m / 12), m % 12, 1)), Math.floor(m / 12) === 2008 ? 5 : 2]);
  const bloco = (nome, pontos) => ({nome, fonte: "Fonte inventada (X)", url_fonte: "https://example.org/", status: "ok", pontos});
  const series = {cpi_eua: bloco("CPI", mensal)};
  for (const p of CFG.paineis) {
    if (!p.juro) { series[p.preco] = bloco("Bitcoin", seg.filter((q) => q[0] >= "2014-09-15")); series[p.custo] = bloco("Custo", custo.filter((q) => q[0] >= "2014-09-15")); series[p.bolsa_americana] = bloco("Nasdaq", sab); continue; }
    series[p.bolsa.serie] = bloco(p.bolsa.nome, sab); series[p.moeda.serie] = bloco(p.moeda.nome, seg); series[p.juro.serie] = bloco(p.juro.nome, juro); series[p.inflacao.serie] = bloco(p.inflacao.nome, mensal);
  }
  return {gerado_brt: "24/12/2026 00:12", gerado_utc: "2026-12-24T03:12+00:00", series};
}
const DADOS = dadosInventados(), PAGINA = K.montar(CFG, DADOS), painel = (pagina, id) => pagina.paineis.find((p) => p.id === id), doId = (pagina, id) => pagina.paineis.flatMap((p) => p.cartoes).find((c) => c.id === id), cartao = (id) => doId(PAGINA, id);
function textos(x, onde = "", out = []) {
  if (typeof x === "string") out.push([onde, x]);
  else if (Array.isArray(x)) x.forEach((y, i) => textos(y, `${onde}[${i}]`, out));
  else if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) if (!["painel", "serie", "faixas"].includes(k)) textos(y, `${onde}.${k}`, out);
  return out;
}

test("todos os cartões são montados e nenhum texto sai com valor quebrado", () => {
  assert.deepEqual(PAGINA.paineis.map((p) => [p.id, p.cartoes.filter((c) => c.grafico).length]), [["brasil", 3], ["eua", 3], ["europa", 3], ["japao", 3], ["china", 3], ["bitcoin", 3]]);
  assert.ok(PAGINA.paineis.every((p) => p.numeros.length === 4 && p.numeros.every((n) => n[1] !== "—")));
  for (const [onde, s] of textos(PAGINA)) assert.doesNotMatch(s, /undefined|NaN|Infinity|null|\[object/, onde);
});

test("contagem dos ciclos: três altas encerradas; subiu nos anos pares e caiu no ímpar", () => {
  const c = cartao("us1");
  assert.deepEqual([c.resumo.n, c.resumo.subiu, c.resumo.caiu, c.resumo.desde], [3, 2, 1, 2010]);
  assert.equal(c.quadro[0][1], "S&P 500 subiu em 2 e caiu em 1");
  assert.deepEqual([c.resumo.atual.s, c.resumo.atual.encerrado], [-1, false]);
  assert.equal(c.grafico.faixas.length, 3);
  assert.deepEqual(c.grafico.sub.serie.length, c.grafico.serie.length);
});

test("normal no cartão: contagem, rótulo e linha tracejada saem da mesma conta, refeita aqui semana a semana", () => {
  const c = cartao("us1"), s = DADOS.series.idx_sp500.pontos.map(([d, v], i, p) => [i === p.length - 1 ? "2026-12-21" : iso(t(d) + 2 * DIA), v]);   // cada barra na sua segunda-feira
  const seg = (x) => { const d = new Date(x); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return iso(+d); }, onde = (dia) => s.findIndex((q) => q[0] === dia);
  const juro = DADOS.series.juros_eua_fed.pontos, muda = juro.filter((q, i) => i && q[1] !== juro[i - 1][1]).map((q) => q[0]);
  const conta = ["2010", "2015", "2022"].map((a) => {
    const m = muda.filter((d) => d.startsWith(a)), i = onde(seg(t(m[0]))) - 1, j = onde(seg(t(m.at(-1)))), v = s.slice(0, s.length - (j - i)).map((q, k) => s[k + j - i][1] / q[1] - 1).sort((x, y) => x - y), n = v.length;
    return {variacao: s[j][1] / s[i][1] - 1, normal: n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2, partida: s[i][1]};
  });
  assert.equal(c.resumo.abaixo, conta.filter((x) => x.variacao < x.normal).length);
  conta.forEach((x, k) => {
    const f = c.grafico.faixas[k];
    const v = (y) => K.pct(100 * y, Math.abs(100 * y) < 0.95 ? 1 : 0);
    assert.equal(f.rotulo, `${v(x.variacao)} (normal ${v(x.normal)})`);
    assert.equal(f.curto, v(x.variacao), "em tela estreita, só a variação");
    assert.ok(Math.abs(f.normal[0][1] - x.partida) < 1e-9 && Math.abs(f.normal[1][1] - x.partida * (1 + x.normal)) < 1e-6);
  });
  assert.equal(c.quadro[1][1], `S&P 500 abaixo do normal em ${c.resumo.abaixo} de 3`);
  assert.match(c.regra, /O normal é a mediana/);
});

test("o normal só aparece nos cartões que o pedem", () => {
  assert.deepEqual(PAGINA.paineis.flatMap((p) => p.cartoes).filter((c) => c.grafico.nomeNormal).map((c) => c.id), ["br3", "br1", "us1", "eu1", "jp1", "cn1"]);
  const c = cartao("us3");
  assert.deepEqual([c.quadro.length, c.resumo.abaixo, c.grafico.faixas.every((f) => f.normal === null && !f.rotulo.includes("normal"))], [2, null, true]);
  assert.doesNotMatch(c.regra, /mediana/);
});

test("juro e inflação: conta os meses em que a inflação passou o juro", () => {
  const c = cartao("us2");   // inflação de 5% nos 12 meses de 2008 e de 2% no resto, com o juro entre 3% e 4,5%
  assert.deepEqual([c.resumo.acima, c.resumo.total], [12, 26 * 12 - 1]);
  assert.equal(c.grafico.faixas.length, 1);
  assert.equal(c.fontes[1].fonte, "cálculo do market-lab com o índice de Fonte inventada (X)");
});

test("moeda: quando a série é o preço do dólar, como no Brasil, no Japão e na China, a queda dela é ganho da moeda local", () => {
  const linha = PAGINA.comparar.linhas.find((l) => l.pergunta.includes("moeda local"));
  assert.deepEqual(linha.celulas.map((c) => c[0]), ["1 de 3", "2 de 3", "2 de 3", "1 de 3", "1 de 3"]);
});

// Os mesmos dados, cortados em uma data: é como a página estaria naquele dia.
function cortar(dados, dia) {
  const series = Object.fromEntries(Object.entries(dados.series).map(([k, s]) => [k, {...s, pontos: s.pontos.filter((p) => p[0] <= dia)}]));
  return {...dados, gerado_brt: dia.split("-").reverse().join("/") + " 23:10", series};
}

test("alta aberta: a faixa e o número param na última mudança, mesmo com o juro parado há meses", () => {
  const parado = K.montar(CFG, cortar(DADOS, "2015-12-31")), cortes = K.montar(CFG, cortar(DADOS, "2016-06-30"));
  const alta = (p) => { const {rotulo, normal, ...f} = doId(p, "us1").grafico.faixas[1]; return f; };   // o normal muda com os dados novos; o número da alta, não
  assert.deepEqual(alta(parado), alta(cortes), "o primeiro corte não muda o número da alta que passou");
  const c = doId(parado, "us1");
  assert.match(c.quadro[0][2], /Fora da conta: a iniciada em fev\/2015, que só se encerra no primeiro corte\./);
  assert.equal(c.quadro[2][0], "Do começo da última alta do juro, em fev/2015, até hoje");
  assert.equal(c.grafico.leitura(c.grafico.serie.at(-1)[0]).nota, "", "fora da faixa, o cursor não fala da alta");
});

test("mesmo tempo: só entram as altas anteriores que chegaram a durar isso", () => {
  const texto = (dia) => doId(K.montar(CFG, cortar(DADOS, dia)), "us1").quadro[2][2];   // as altas de 2010 e 2015 duraram 41 semanas
  assert.match(texto("2015-06-30"), /^Com o mesmo tempo, \d+ semanas, a alta anterior estava em \+\d+%\. /);
  assert.match(texto("2015-12-31"), /^A primeira alta foi há 46 semanas, mais do que durou qualquer alta anterior\. /);
  assert.match(texto("2022-06-30"), /^Com o mesmo tempo, \d+ semanas, as altas anteriores estavam em \+\d+% e −\d+%\. /);
  assert.doesNotMatch(cartao("us1").quadro[2][2], /mesmo tempo|primeira alta foi há/, "na queda do juro não há alta em andamento para comparar");
  // a alta de 2010 com duas mudanças em um mês: em 30/06/2022, só a de 2015 tinha durado tanto
  const curto = cortar(DADOS, "2022-06-30"), juro = curto.series.juros_eua_fed.pontos.map(([d, v]) => [d, d < "2010-02-19" || d >= "2012" ? v : d < "2010-03-19" ? 3.25 : d < "2011-02-18" ? 3.5 : 3]);
  const r = doId(K.montar(CFG, {...curto, series: {...curto.series, juros_eua_fed: {...curto.series.juros_eua_fed, pontos: juro}}}), "us1");
  assert.match(r.quadro[2][2], /^Com o mesmo tempo, \d+ semanas, a alta anterior que durou ao menos isso estava em −\d+%\. /);
});

test("BCE: a conta começa na semana da decisão, uma antes de o juro novo valer; antes de 2004, na mesma", () => {
  const inicio = (id) => cartao(id).grafico.faixas.map((f) => f.de), us = inicio("us1"), eu = inicio("eu1");   // o mesmo juro inventado nos dois
  assert.deepEqual(eu, us.map((x) => x - 7 * DIA));
  const j = CFG.paineis.find((p) => p.id === "europa").juro, d = K.abrirDados({series: {[j.serie]: {pontos: [["2003-03-02", 1.75], ["2003-03-09", 1.5], ["2003-06-08", 1], ["2005-12-11", 1.25], ["2026-12-24", 1.5]]}}});
  assert.deepEqual(d.decisoes(j).map((q) => iso(q[0])), ["2003-03-02", "2003-03-09", "2003-06-08", "2005-12-01", "2026-12-17"], "a decisão de 1º/12/2005 valeu a partir do dia 6");
  assert.deepEqual(d.juro(j.serie).map((q) => iso(q[0])).slice(-2), ["2005-12-11", "2026-12-24"], "o juro em vigor continua na data em que passou a valer");
  const c = K.abrirDados({series: {[j.serie]: {pontos: [["2008-07-13", 3.25], ["2008-11-16", 2.75], ["2008-12-14", 2]]}}});
  assert.deepEqual(c.decisoes(j).map((q) => iso(q[0])), ["2008-07-13", "2008-10-08", "2008-12-04"], "o primeiro corte de 2008 foi decidido em 8 de outubro");
});

test("tabela das altas: uma linha por alta, com os mesmos números do gráfico", () => {
  for (const id of ["br1", "br3", "us1", "us3", "eu1", "eu3", "jp1", "jp3", "cn1", "cn3"]) {
    const c = cartao(id), comNormal = !!c.grafico.nomeNormal;
    assert.deepEqual(c.tabela.linhas.map((l) => l[2] + (comNormal ? ` (normal ${l[3]})` : "")), c.grafico.faixas.map((f) => f.rotulo), id);
    assert.ok(c.tabela.linhas.every((l) => l.length === c.tabela.colunas.length), id);
  }
  const ultima = (dia) => doId(K.montar(CFG, cortar(DADOS, dia)), "us1").tabela.linhas.at(-1)[0];
  assert.deepEqual([ultima("2015-12-31"), ultima("2015-02-27")], ["fev/2015 a nov/2015 (aberta)", "fev/2015 (aberta)"]);
});

test("altas ao mesmo tempo contam como coincidentes, e encostar em um dia já basta", () => {
  assert.equal(C.quantosCoincidem([[0, 5], [5, 9], [10, 12]]), 2);
  assert.equal(C.quantosCoincidem([[0, 5], [6, 9]]), 0);
  assert.match(PAGINA.comparar.muda, /Dessas 15 altas, 15 coincidiram no tempo com a de outro mercado, e por isso valem como menos casos\.$/);
});

test("alta que começou nesta semana: uma semana, no singular", () => {
  const c = doId(K.montar(CFG, cortar(DADOS, "2015-02-20")), "us1");
  assert.match(c.quadro[2][2], /^Com o mesmo tempo, 1 semana, a alta anterior estava em \+1%\. /);
  assert.match(c.grafico.leitura(c.grafico.serie.at(-1)[0]).nota, /; o normal para 1 semana é [+−]1%\.$/);
});

test("moeda na alta aberta: se o dólar sobe 100%, o real perde 50%", () => {
  const dobro = (s) => ({...s, pontos: s.pontos.map(([d, v]) => [d, d < "2022-02-16" ? 5 : 10])});
  const d = cortar(DADOS, "2022-12-30"), p = K.montar(CFG, {...d, series: {...d.series, fx_usdbrl: dobro(d.series.fx_usdbrl)}});
  assert.match(p.comparar.linhas.find((l) => l.pergunta.includes("moeda local")).celulas[0][1], /na que começou em fev\/2022, −50% até a última mudança do juro$/);
});

test("Comparar: o que é igual em todos vai para o que se repete, e não para o que muda", () => {
  assert.match(PAGINA.comparar.repete, /^Nos cinco, o último movimento do juro foi de queda\. As cinco bolsas subiram em 12 meses\. Em nenhum dos cinco a moeda local /);
  assert.doesNotMatch(PAGINA.comparar.muda, /último movimento/);
  assert.deepEqual(PAGINA.comparar.colunas, ["Brasil", "EUA", "Zona do euro", "Japão", "China"]);
  const n = ["br1", "us1", "eu1", "jp1", "cn1"].map((id) => cartao(id).resumo);
  assert.ok(PAGINA.comparar.muda.includes(`Somando os cinco mercados, ficou abaixo do normal em ${n.reduce((s, x) => s + x.abaixo, 0)} de ${n.reduce((s, x) => s + x.n, 0)}. Normal é `));
});

test("Bitcoin: dias desde o halving, distância do topo e período abaixo do custo", () => {
  assert.match(cartao("bt1").quadro[0][0], /978 dias depois do halving de 2024/);
  assert.equal(cartao("bt1").grafico.marcos.length, 3, "o halving de 2012 fica fora: os dados começam em 2014");
  const c = cartao("bt2");
  assert.ok(c.grafico.faixas.every((f) => f.ate >= f.de));
  assert.equal(cartao("bt3").quadro[0][1], "52 de 52 para o mesmo lado", "a mesma série dos dois lados");
});

test("Bitcoin: na segunda-feira, o preço do dia é comparado com o último custo divulgado", () => {
  const troca = (id, pontos) => ({...DADOS.series[id], pontos: [...DADOS.series[id].pontos.filter((p) => p[0] < "2026-12-21"), ...pontos]});
  const p = K.montar(CFG, {...DADOS, gerado_brt: "28/12/2026 23:10", series: {...DADOS.series, btc_usd: troca("btc_usd", [["2026-12-21", 9], ["2026-12-28", 11]]), btc_realizado: troca("btc_realizado", [["2026-12-27", 10]])}});
  const hoje = painel(p, "bitcoin").cartoes[1].quadro[0];
  assert.equal(hoje[1], "no lucro");
  assert.match(hoje[2], /^Preço 10,0% acima do custo médio\. O período abaixo do custo iniciado em 21\/12\/2026 só se encerra depois de 13 semanas acima dele\.$/);
  const antes = (x) => painel(x, "bitcoin").cartoes[1].quadro[1][0];
  assert.equal(antes(p), antes(PAGINA), "um dia acima do custo não transforma o período aberto em vez anterior");
});

test("Bitcoin: ciclo que já passou do halving seguinte sai da comparação", () => {
  const antes = (dia) => painel(K.montar(CFG, {...DADOS, gerado_brt: dia + " 00:12"}), "bitcoin").cartoes[0].quadro.slice(1).map((q) => q[2]);
  assert.deepEqual(antes("20/02/2028"), ["Depois dos halvings de 2016 e 2020."]);
  assert.deepEqual(antes("15/03/2028"), ["Depois do halving de 2020."]);
  assert.deepEqual(antes("15/04/2028"), []);
});

test("Bitcoin: a comparação usa o fechamento da semana que contém o mesmo número de dias, em qualquer dia da semana", () => {
  const barras = DADOS.series.btc_usd.pontos.slice(0, -1);
  for (const dia of ["21/12/2026", "24/12/2026", "27/12/2026"]) {   // segunda, quinta e domingo
    const dias = Math.round((t(dia.split("/").reverse().join("-")) - t("2024-04-20")) / DIA), alvo = t("2016-07-09") + dias * DIA;
    const i = barras.findIndex((b) => t(b[0]) + 7 * DIA > alvo), topo = Math.max(...barras.slice(0, i + 1).map((b) => b[1]));
    const texto = painel(K.montar(CFG, {...DADOS, gerado_brt: dia + " 00:12"}), "bitcoin").cartoes[0].quadro[1][1];
    assert.ok(texto.startsWith(K.num(Math.abs((barras[i][1] / topo - 1) * 100)) + "%"), `${dia}: ${texto}`);
  }
});

test("a leitura do cursor funciona em todos os pontos de todos os gráficos", () => {
  for (const c of PAGINA.paineis.flatMap((p) => p.cartoes)) for (const [x] of c.grafico.serie) {
    const d = c.grafico.leitura(x);
    assert.ok(d.titulo && d.linhas.length >= 1, c.id);
    assert.doesNotMatch(JSON.stringify(d), /undefined|NaN|Infinity/, `${c.id} em ${iso(x)}`);
  }
});

test("Japão: a data da decisão sai do dia em que o juro novo passou a valer", () => {
  const j = CFG.paineis.find((p) => p.id === "japao").juro, muda = [["2001-02-28", 0.15], ["2001-03-19", 0], ["2024-03-21", 0.05], ["2024-08-01", 0.25], ["2025-01-27", 0.5], ["2026-06-17", 1], ["2026-09-24", 1.25], ["2026-12-21", 1.5]];
  const d = K.abrirDados({series: {[j.serie]: {pontos: muda}}}), datas = d.decisoes(j).map((q) => iso(q[0]));
  assert.equal(datas[1], "2001-03-19", "antes de 2024, o juro valia no próprio dia, mesmo na segunda");
  assert.deepEqual([datas[4], datas[7]], ["2025-01-24", "2026-12-18"], "o que passa a valer na segunda foi decidido na sexta anterior");
  assert.deepEqual([datas[2], datas[3], datas[5]], ["2024-03-21", "2024-08-01", "2026-06-17"], "no resto da semana, a decisão é da mesma semana");
  assert.equal(datas[6], "2026-09-18", "com feriado no meio, vale a data escrita em decisao_de");
  assert.equal(iso(d.juro(j.serie).at(-1)[0]), "2026-12-21", "o juro em vigor continua na data em que passou a valer");
});

const comJuroNoJapao = (nivel, dolar) => K.montar(CFG, {...DADOS, series: {...DADOS.series, juros_jp_boj: {...DADOS.series.juros_jp_boj, pontos: DADOS.series.juros_jp_boj.pontos.map(([d]) => [d, nivel(d)])},
  ...(dolar && {fx_usdjpy: {...DADOS.series.fx_usdjpy, pontos: DADOS.series.fx_usdjpy.pontos.map(([d]) => [d, dolar(d)])}})}});

test("Comparar: o que não tem a mesma régua é dito na própria resposta, e só nela", () => {
  const {linhas, muda} = PAGINA.comparar, notas = linhas.map((l) => l.celulas.map((c) => (c[1].match(/; (é juro de empréstimo, não de um dia|câmbio administrado)$/) || [])[1] || ""));
  const juro = ["", "", "", "", "é juro de empréstimo, não de um dia"], nada = ["", "", "", "", ""];
  assert.deepEqual(notas, [juro, juro, juro, ["", "", "", "", "câmbio administrado"], nada, nada]);
  assert.match(cartao("cn2").comoLer, /^A linha laranja é o juro dos empréstimos e .* Não é o juro de um dia/);
  assert.match(cartao("jp2").comoLer, /^A linha laranja é o juro básico e /);
  assert.match(muda, /Na China, a conta usa um juro de empréstimo, que costuma ser mais alto que o de um dia\./);
});

test("alta encerrada de uma decisão só: aparece no gráfico, sem número e fora da conta", () => {
  const p = comJuroNoJapao((d) => d < "2010-02-19" ? 0 : d < "2011-02-18" ? 0.25 : d < "2014-02-21" ? 0 : d < "2014-05-23" ? 0.25 : d < "2015-02-20" ? 0.5 : 0.25), c = doId(p, "jp1"), f = c.grafico.faixas;
  assert.deepEqual(c.tabela.linhas.map((l) => l.slice(0, 2)), [["fev/2010", "—"], ["fev/2014 a mai/2014", "14"]]);
  assert.deepEqual(c.tabela.linhas[0].slice(2), ["uma decisão só", "—"]);
  assert.deepEqual([f[0].rotulo, f[0].curto, f[0].normal], ["uma decisão só", "—", null]);
  assert.match(c.grafico.leitura(t("2010-02-19")).nota, /Teve uma decisão só e fica fora da conta\.$/);
  // com uma alta na conta, o resumo diz quando ela foi e quanto deu, sem "extremos"
  assert.equal(c.quadro[0][0], "1 alta de juro encerrada, de fev/2014 a mai/2014");
  assert.equal(c.quadro[0][1], `Nikkei 225 ${f[1].curto}`);
  assert.equal(c.quadro[0][2], "Fora da conta: a de fev/2010, que teve uma decisão só.");
  const [variou, normal] = c.tabela.linhas[1].slice(2).map((x) => parseFloat(x.replace("−", "-").replace(",", "."))), lado = variou < normal ? "abaixo" : "acima";
  assert.notEqual(variou, normal);
  assert.equal(c.quadro[1][1], `Nikkei 225 ${lado} do normal`);
  assert.match(c.quadro[1][2], /Na última alta encerrada, /);
  assert.deepEqual([c.resumo.n, c.resumo.desde], [1, 2014]);
  assert.match(p.comparar.linhas[4].celulas[3].join(" "), new RegExp(`^[01] de 1 desde 2014; ${lado} do normal`));
});

test("variação menor que 1% sai com uma casa, para não dizer que caiu 0%", () => {
  const c = doId(comJuroNoJapao((d) => d < "2010-02-19" ? 0 : d < "2010-05-21" ? 0.25 : d < "2011-02-18" ? 0.5 : 0, (d) => d < "2010-05-17" ? 100 : 99.9), "jp3");
  assert.deepEqual(c.tabela.linhas, [["fev/2010 a mai/2010", "14", "−0,1%"]]);
  assert.equal(c.quadro[0][1], "Dólar −0,1%");
});

test("eixo do juro: casas próprias só onde o juro anda perto de zero", () => {
  assert.deepEqual([0, 0.5, 1.5].map(cartao("jp1").grafico.sub.rotulo), ["0,0", "0,5", "1,5"]);
  assert.deepEqual([0, 5, 10].map(cartao("us1").grafico.sub.rotulo), ["0", "5", "10"]);
});

test("juro de um ano atrás: o que valia no fim daquela semana, mesmo com a mudança datada dias depois", () => {
  const s = DADOS.series.juros_jp_boj, juro = s.pontos.map(([d]) => [d, d < "2025-12-26" ? 0.5 : 0.75]), ver = (dia) => painel(K.montar(CFG, {...DADOS, gerado_brt: dia + " 00:12", series: {...DADOS.series, juros_jp_boj: {...s, pontos: juro}}}), "japao").numeros[1][2];
  assert.match(ver("24/12/2026"), /há um ano: 0,75%$/);   // a mudança valeu em 22/12/2025, e o ponto dela é o de sexta, 26/12
  assert.match(ver("19/12/2026"), /há um ano: 0,50%$/);
});

test("série que não veio: só o cartão dela vira aviso, e a comparação espera", () => {
  const {juros_eua_fed, btc_realizado, ...series} = DADOS.series, p = K.montar(CFG, {...DADOS, series});
  const falta = p.paineis.flatMap((x) => x.cartoes).filter((c) => c.falta).map((c) => c.id);
  assert.deepEqual(falta, ["us2", "us3", "us1", "bt2"]);
  assert.equal(painel(p, "eua").numeros[1][1], "—");
  assert.equal(painel(p, "eua").cartoes[0].falta, "falta a série “Juro do Fed”", "o aviso usa o nome, e não o código");
  assert.equal(p.comparar, null);
  assert.equal(K.montar(CFG, {}).paineis.flatMap((x) => x.cartoes).filter((c) => c.falta).length, 18, "sem dado nenhum a página ainda abre");
});

test("dado inesperado derruba só o próprio cartão", (t0) => {
  t0.mock.method(console, "error", () => {});
  const curta = {...DADOS.series.juros_ea_bce, pontos: DADOS.series.juros_ea_bce.pontos.slice(-3)};   // sem ciclo nem mês para contar
  const p = K.montar(CFG, {...DADOS, series: {...DADOS.series, juros_ea_bce: curta}}), falta = p.paineis.flatMap((x) => x.cartoes).filter((c) => c.falta);
  assert.deepEqual(falta.map((c) => c.id), ["eu2", "eu3", "eu1"]);
  assert.match(falta[0].falta, /diferentes do esperado/);
  assert.equal(p.comparar, null);
});

test("série de uma coleta anterior é avisada no número, no cartão e na comparação", () => {
  const p = K.montar(CFG, {...DADOS, series: {...DADOS.series, juros_eua_fed: {...DADOS.series.juros_eua_fed, status: "anterior"}}});
  assert.match(painel(p, "eua").numeros[1][2], /^desde [a-z]{3}\/2023 \(dado de 18\/12\/2026, de uma coleta anterior\); há um ano: /);
  const b = K.montar(CFG, {...DADOS, series: {...DADOS.series, btc_usd: {...DADOS.series.btc_usd, status: "anterior"}}});
  assert.match(painel(b, "bitcoin").numeros[2][2], /\(dado de 23\/12\/2026, de uma coleta anterior\)$/, "a distância do topo também vem do preço");
  const aviso = ["Juro do Fed: último dado em 18/12/2026 (de uma coleta anterior)."];
  assert.deepEqual([painel(p, "eua").cartoes[0].avisos, p.comparar.avisos, painel(p, "brasil").cartoes[0].avisos], [aviso, aviso, []]);
  assert.doesNotMatch(painel(p, "eua").numeros[3][2], /anterior/);
});

test("semana já encerrada é dita como semana, e não como dia", () => {
  const s = DADOS.series.idx_sp500, p = K.montar(CFG, {...DADOS, series: {...DADOS.series, idx_sp500: {...s, pontos: s.pontos.slice(0, -1)}}});
  assert.match(painel(p, "eua").numeros[3][2], /^na semana até \d\d\/\d\d; há um ano: /);
  assert.match(painel(PAGINA, "eua").numeros[3][2], /^em 23\/12; há um ano: /);
});

test("números por extenso: menos tipográfico, zero sem sinal e arredondamento", () => {
  assert.deepEqual([K.pct(-3.64), K.pct(0.2), K.pct(-0.2), K.comSinal(8.93, 1), K.taxa(13.75), K.taxa(-0.5), K.lista(["a", "b", "c"])], ["−4%", "0%", "0%", "+8,9", "13,75%", "−0,50%", "a, b e c"]);
});

/* ---------- palavras vetadas no site, também nos textos que o código escreve ---------- */
const VETADAS = /(^|[^\p{L}])(vai|vão|deve|devem|sinal|sinais|oportunidade\p{L}*|barat[oa]s?|alvos?|alertas?|cenários?|previs\p{L}*|fortes?|projeç\p{L}*|objetivos?|melhores|top|destaque\p{L}*|descontos?|metas?|compre|venda|recomend\p{L}*)(?=[^\p{L}]|$)/iu;
test("nenhum texto dos painéis usa as palavras vetadas no site", () => {
  for (const [onde, s] of textos(PAGINA)) assert.ok(!VETADAS.test(s), `${onde}: ${s}`);
  assert.ok(VETADAS.test("o preço deve subir") && VETADAS.test("Oportunidade única") && !VETADAS.test("não descontam a inflação"));
});
