// Testes do que a ficha do Quadro do BESST diz (leitura.js + legenda.json). Rodar: node --test tests/quadro_leitura.test.js
// As contas são refeitas aqui a partir de dados/besst/brutos/ultimo.json (o que a fonte entregou), sem usar leitura.js,
// e os limites citados nos textos são conferidos com scripts/besst_painel.py (o Monitor).
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const RAIZ = path.join(__dirname, "..");
const ler = (f) => fs.readFileSync(path.join(RAIZ, f), "utf8");
const R = require(path.join(RAIZ, "carteiras/besst-quadro/leitura.js"));
const Q = require(path.join(RAIZ, "carteiras/besst-quadro/quadro.js"));
const O = require(path.join(RAIZ, "carteiras/besst-cotacoes/ordem.js"));
const LEG = JSON.parse(ler("carteiras/besst-quadro/legenda.json")), PAINEL = JSON.parse(ler("dados/besst/painel.json"));
const BRUTOS = JSON.parse(ler("dados/besst/brutos/ultimo.json")), FUND = JSON.parse(ler("dados/besst/fundamentos.json")).papeis || {};
const MONITOR = ler("scripts/besst_painel.py");
const clone = (x) => JSON.parse(JSON.stringify(x));
const PS = O.validar(clone(PAINEL)).papeis, REF = O.dataPredominante(PS), ANO = Number(REF.slice(0, 4)), POR = new Map(PS.map(p => [p.ticker, p]));
const POS = Q.posicionar(PS, {atraso: (d) => Q.contarPregoes(d, REF, O.pregaoAnterior), limiteAtraso: O.ATRASO_MAX_PREGOES});
const MODOS = ["iniciante", "completo"];

/* Ficha inteira de uma célula, como a página monta. */
function ficha(c, modo, mudar) {
  const p = mudar ? mudar(clone(POR.get(c.codigo))) : POR.get(c.codigo), naGrade = !Q.BLOCOS.includes(c.lugar);
  const ctx = {legenda: LEG, anoRef: ANO, modo, naGrade, lugar: c.lugar, classes: c.classes.map(t => POR.get(t)), revisaoSituacoes: PAINEL.metodo.situacoes_especiais_versao,
    calor: Q.nivelCalor(p.margem_robusta), motivo: c.lugar === "sem_teto" ? Q.motivoSemTeto(p) : null, anos: Q.anosComProvento(p, ANO), limLiq: PAINEL.metodo.liquidez_minima_mil, controleEm: "2026-11-02"};
  const alertas = R.alertas(p, ctx); ctx.quantos = alertas.length;
  const dy = R.dyMedio(p, ctx), f = FUND[c.codigo] || null;
  return {p, ctx, alertas, dy, nivel: R.nivelAlerta(p, alertas.length, LEG), resumo: R.resumo(c, p, ctx), barras: R.barras(p, ANO, naGrade),
    criterios: R.criterios(p, Q.selos(p, f, ctx.limLiq), f, ctx), controle: R.controle(p, Q.CONTROLES[p.controle] || "?", ctx)};
}
const frases = (x) => [...x.resumo, x.nivel, ...x.alertas.map(a => a.texto), x.dy.texto, ...x.dy.ressalvas, ...x.criterios.flatMap(c => [c.nome, c.valor]), x.controle];
const TODAS = MODOS.flatMap(modo => POS.celulas.map(c => ({c, modo, x: ficha(c, modo)})));
const texto = (codigo, alerta, modo = "iniciante") => { const x = ficha(POS.celulas.find(c => c.codigo === codigo), modo).alertas.find(a => a.codigo === alerta); return x && x.texto; };

/* ---------- dados brutos: preço médio e provento por ação de cada ano, como a fonte entregou ---------- */
const media = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
function bruto(t) {
  const [preco, data, pm, dy, d12, , vol] = BRUTOS[t], anos = Object.keys(pm).filter(a => Number(a) >= ANO - 5 && Number(a) < ANO && pm[a] > 0).sort();
  return {preco, data, pm, d12, vol, anos, dpa: (a) => dy[a] || 0, dyAno: (a) => (dy[a] || 0) / pm[a] * 100};
}
const COM_BRUTO = PS.filter(p => BRUTOS[p.ticker] && BRUTOS[p.ticker][0] === p.preco && BRUTOS[p.ticker][1] === p.data);
const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} × ${b}`);

test("os dados brutos são os do painel (senão as contas abaixo não provam nada)", () => {
  const comPreco = PS.filter(p => typeof p.preco === "number");
  assert.ok(COM_BRUTO.length >= comPreco.length * 0.95, `${COM_BRUTO.length} de ${comPreco.length}`);
});

test("conta do teto: os anos que a ficha diz usar dão, nos dados brutos, o preço-teto robusto do Monitor", () => {
  let n = 0;
  for (const p of COM_BRUTO) {
    const c = R.contaDoTeto(p, ANO), b = bruto(p.ticker);
    if (typeof p.dpa_robusto !== "number") continue;
    assert.ok(c, p.ticker); n++;
    assert.ok(c.usados.length >= 1 && c.usados.every(a => b.anos.includes(a)), p.ticker);
    assert.ok(!c.usados.includes(c.maior) && !c.usados.includes(c.menor), p.ticker);
    perto(media(c.usados.map(b.dpa)), p.dpa_robusto, 0.0001, p.ticker + " provento anual");
    if (p.dpa_robusto > 0.05) { perto(p.preco_teto_robusto, p.dpa_robusto / (R.TAXA / 100), 0.011, p.ticker + " teto"); perto(c.media / 0.06, p.preco_teto_robusto, 0.011, p.ticker + " teto pela ficha"); }
  }
  assert.ok(n >= 40, n);
});

test("barras: cheias só os anos da conta; ano em curso, estreia e possível falha sempre fora", () => {
  for (const {c, modo, x} of TODAS) {
    if (modo !== "iniciante") continue;
    const naGrade = x.ctx.naGrade, conta = R.contaDoTeto(x.p, ANO), b = BRUTOS[c.codigo] ? bruto(c.codigo) : null;
    if (!x.barras.length) { assert.ok(Object.values(x.p.proventos_ano || {}).every(v => !v), c.codigo); continue; }
    assert.equal(Math.max(...x.barras.map(k => k.parte)), 1, c.codigo); assert.ok(x.barras.every(k => k.parte >= 0), c.codigo);
    assert.deepEqual(x.barras.filter(k => k.entra).map(k => k.ano), naGrade ? conta.usados : [], c.codigo);
    for (const k of x.barras) {
      if (b) perto(k.valor, b.dpa(k.ano), 0.00006, `${c.codigo} ${k.ano}`);
      if (Number(k.ano) >= ANO) assert.equal(k.marca, "curso", c.codigo);
      if (["curso", "estreia", "maior", "menor"].includes(k.marca)) assert.equal(k.entra, false, `${c.codigo} ${k.ano} ${k.marca}`);
      if (!k.entra && naGrade) assert.ok(k.marca, `${c.codigo} ${k.ano}: barra vazada sem explicação`);
    }
    assert.deepEqual(x.barras.map(k => k.ano), x.barras.map(k => k.ano).slice().sort(), c.codigo + ": ordem dos anos");
  }
});

test("DY médio: o número e o sentido de cada distorção conferem com os dados brutos", () => {
  let cima = 0, baixo = 0;
  for (const p of COM_BRUTO) {
    if (typeof p.dy_medio !== "number") continue;
    const b = bruto(p.ticker), a = R.anos(p, ANO), m = media(b.anos.map(b.dyAno));
    assert.deepEqual(a.precos, b.anos, p.ticker + ": anos do DY médio"); perto(m, p.dy_medio, 0.02, p.ticker);
    const d = R.dyMedio(p, {legenda: LEG, anoRef: ANO}), diz = (t) => d.ressalvas.filter(r => r.includes(t)), sem = (xs) => media(b.anos.filter(x => !xs.includes(x)).map(b.dyAno));
    for (const r of diz("para cima")) { cima++; assert.ok(a.extras.every(x => r.includes(x)), p.ticker); assert.ok(sem(a.extras) < m, p.ticker + ": sem o ano fora do comum, a média teria de cair"); }
    for (const [xs, marca] of [[a.lacunas, "quase zero"], [a.estreia ? [a.estreia] : [], "primeiro ano"]]) {
      const r = d.ressalvas.find(t => t.includes(marca)); if (!r) { assert.ok(!xs.length || p.dy_medio === 0, p.ticker + " " + marca); continue; }
      baixo++; assert.match(r, /para baixo/); assert.ok(sem(xs) > m, p.ticker + ": sem o ano incompleto, a média teria de subir");
    }
  }
  assert.ok(cima >= 5 && baixo >= 5, `${cima} para cima, ${baixo} para baixo`);
});

test("resumo: a distância até o teto e a contagem de anos conferem com os dados brutos", () => {
  const FAIXA = {"até 10%": [0, 10], "entre 10% e 30%": [10, 30], "entre 30% e 60%": [30, 60], "entre 60% e 100%": [60, 100], "mais de 100%": [100, Infinity]}; let abaixo = 0, acima = 0;
  for (const c of POS.celulas) {
    const p = POR.get(c.codigo); if (Q.BLOCOS.includes(c.lugar) || !COM_BRUTO.includes(p)) continue;
    const b = bruto(c.codigo), x = ficha(c, "iniciante"), t = x.resumo.join(" "), dist = 100 * (1 - b.preco / (R.contaDoTeto(p, ANO).media / 0.06)), k = b.anos.filter(a => a !== String(p.ano_parcial_excluido));
    if (dist >= 0) { abaixo++; perto(Number(/([\d,]+)% abaixo do preço-teto/.exec(t)[1].replace(",", ".")), dist, 0.11, c.codigo); assert.doesNotMatch(t, /acima do preço-teto/); }
    else { acima++; const f = FAIXA[/está (.+) acima do preço-teto/.exec(t)[1]]; assert.ok(f && -dist >= f[0] - 0.1 && -dist <= f[1] + 0.1, `${c.codigo}: ${dist} em ${t}`); }
    assert.ok(t.includes(`proventos em ${k.filter(a => b.dpa(a) > 0).length} de ${k.length} anos completos`), c.codigo + ": " + t);
    assert.equal(/a conferir/.test(t), c.lugar === "conferir", c.codigo);
  }
  assert.ok(abaixo >= 5 && acima >= 5);
});

test("alertas: os números escritos conferem com os dados brutos", () => {
  const visto = new Set(), n = (s) => Number(s.replace(/\./g, "").replace(",", ".")), sel = (t, re, msg) => { const m = re.exec(t); assert.ok(m, `${msg}: ${t}`); return m[1]; };
  for (const c of POS.celulas) {
    const p = POR.get(c.codigo); if (!COM_BRUTO.includes(p)) continue;
    const b = bruto(c.codigo), ult = String(ANO - 1), conta = R.contaDoTeto(p, ANO), rob = conta && conta.media;
    for (const modo of MODOS) for (const a of ficha(c, modo).alertas) {
      const t = a.texto, onde = `${c.codigo} ${a.codigo} ${modo}`, reserva = LEG.alertas[a.codigo].reserva;
      if (t === reserva) continue;
      visto.add(a.codigo + " " + modo);
      if (a.codigo === "tendencia_queda") {
        const q = 100 - 100 * b.dpa(ult) / media(b.anos.map(b.dpa));
        perto(n(sel(t, /([\d.,]+)% (?:menos|abaixo)/, onde)), q, modo === "completo" ? 0.06 : 0.51, onde); assert.ok(q >= 25, onde); assert.ok(t.includes(ult), onde);
        const naConta = conta && conta.usados.includes(ult), diz = /já entra na conta/.test(t), naoDiz = /a queda não aparece nela/.test(t);
        if (!Q.BLOCOS.includes(c.lugar)) { assert.equal(diz, naConta, onde); assert.equal(naoDiz, !naConta && conta.menor === ult, onde); } else assert.ok(!diz && !naoDiz, onde);
      }
      if (a.codigo === "dy12m_baixo") {
        const m = media(b.anos.map(b.dyAno)), d = b.d12 / b.preco * 100; assert.ok(d < m / 2, onde);
        perto(n(sel(t, /renderam ([\d.,]+)%/, onde)), d, 0.06, onde); perto(n(sel(t, /DY médio \(([\d.,]+)%/, onde)), m, 0.06, onde);
        perto(n(sel(t, /a empresa pagou ([\d.,]+)% d[ao]/, onde)), 100 * b.d12 / rob, 1.01, onde);
      }
      if (a.codigo === "dy12m_atipico") {
        const v = b.d12 / rob, dito = sel(t, /por ação (mais de 10|[\d.,]+) vezes/, onde); assert.ok(v > 1.75, onde);
        if (dito === "mais de 10") assert.ok(v > 10, onde); else perto(n(dito), v, Math.max(0.06, v * 0.01), onde);
      }
      if (a.codigo === "margem_negativa_extrema" && !Q.BLOCOS.includes(c.lugar)) perto(n(sel(t, /cotação é ([\d.,]+) vezes/, onde)), b.preco / (rob / 0.06), b.preco / (rob / 0.06) * 0.01 + 0.06, onde);
      if (a.codigo === "margem_extrema") perto(n(sel(t, /preço-teto de ([\d.,]+) vezes/, onde)), rob / 0.06 / b.preco, 0.06 + rob / 0.06 / b.preco * 0.01, onde);
      if (a.codigo === "historico_curto") { const k = b.anos.length - (p.ano_parcial_excluido ? 1 : 0); assert.ok(k < 5, onde); assert.match(t, k === 0 ? /^Nenhum ano completo/ : k === 1 ? /^Só 1 ano completo/ : new RegExp(`^Só ${k} anos completos`), onde); }
      if (a.codigo === "proventos_esporadicos") { const k = b.anos.filter(x => x !== String(p.ano_parcial_excluido)); assert.ok(t.includes(`só ${k.filter(x => b.dpa(x) > 0).length} de ${k.length} anos`), onde); }
      if (a.codigo === "sem_proventos_12m") { assert.equal(b.d12, 0, onde); const pg = Object.keys(BRUTOS[c.codigo][3]).filter(x => BRUTOS[c.codigo][3][x] > 0 && Number(x) >= ANO - 5).sort(); assert.ok(t.includes(`são de ${pg[pg.length - 1]}`), onde); }
      if (a.codigo === "extraordinario") { const e = R.anos(p, ANO).extras; assert.ok(e.length && e.every(x => t.includes(x)), onde); if (/deixa .* de fora/.test(t)) assert.ok(e.every(x => !conta.usados.includes(x)), onde); if (/ainda inclui/.test(t)) assert.ok(e.some(x => conta.usados.includes(x)), onde); }
      if (a.codigo === "lacuna_proventos") { const g = R.anos(p, ANO).lacunas, outros = b.anos.filter(x => !g.includes(x) && b.dpa(x) > 0).map(b.dpa); assert.ok(g.length && g.every(x => t.includes(x) && b.dpa(x) < media(outros) * 0.2), onde); if (/de fora/.test(t)) assert.ok(g.every(x => !conta.usados.includes(x)), onde); }
      if (a.codigo === "preco_desabou") assert.ok(b.preco < b.pm[ult] / 2, onde);
      if (a.codigo === "baixa_liquidez") assert.ok(b.vol < 500, onde);
    }
  }
  /* Sem isto, um texto que caísse sempre no reserva passaria em silêncio. */
  for (const k of ["tendencia_queda", "dy12m_baixo", "dy12m_atipico", "margem_negativa_extrema", "historico_curto", "extraordinario", "lacuna_proventos", "sem_proventos_12m"]) for (const m of MODOS) assert.ok(visto.has(`${k} ${m}`), `${k} ${m}: nenhum papel com número`);
});

test("limites citados nos textos são os do Monitor", () => {
  const k = (nome) => { const m = new RegExp(`^${nome} = (-?[\\d.]+)`, "m").exec(MONITOR); assert.ok(m, nome); return Number(m[1]); }, A = LEG.alertas, met = PAINEL.metodo;
  assert.equal(R.TAXA / 100, k("TAXA_BAZIN")); assert.equal(met.taxa_bazin, k("TAXA_BAZIN")); assert.ok(LEG.ficha.conta_legenda.includes(`${R.TAXA}%`)); assert.ok(LEG.glossario.teto.definicao.includes("dividida por 6%"));
  assert.equal(k("ANOS"), 5); assert.ok(A.historico_curto.iniciante.includes("a conta usa 5")); assert.equal(met.anos, 5);
  assert.equal(k("LIQ_MIN"), 500); assert.ok(A.baixa_liquidez.completo.includes("R$ 500 mil")); assert.equal(met.liquidez_minima_mil, 500);
  assert.equal(k("LIQ_SEM_NEGOCIO"), R.LIQ_SEM_NEGOCIO); assert.ok(A.sem_negociacao.completo.includes("abaixo de R$ 50 mil")); assert.equal(met.liquidez_sem_negociacao_mil, 50);
  assert.equal(k("FATOR_DY12M"), 1.75); assert.ok(A.dy12m_atipico.completo.includes("começa em 1,75"));
  assert.equal(k("FATOR_EXTRA"), 2); assert.ok(A.extraordinario.completo.includes("mais que o dobro da mediana"));
  assert.equal(k("FATOR_DY12M_BAIXO"), 0.5); assert.ok(A.dy12m_baixo.iniciante.includes("menos da metade do DY médio"));
  assert.equal(k("QUEDA_PRECO"), 0.5); assert.ok(A.preco_desabou.iniciante.includes("abaixo da metade"));
  assert.equal(k("TENDENCIA_QUEDA"), -25); assert.ok(A.tendencia_queda.completo.includes("começa em 25%"));
  assert.match(MONITOR, /^MARGEM_MAX, MARGEM_MIN = 60\.0, -100\.0$/m); assert.deepEqual([R.MARGEM_MIN, R.MARGEM_MAX], met.margem_plausivel);
  assert.ok(A.margem_negativa_extrema.completo.includes("começa em −100%")); assert.ok(A.margem_extrema.completo.includes("aceita até 60%")); assert.ok(A.margem_extrema.reserva.includes("mais de 2,5 vezes")); assert.equal(1 / (1 - 0.6), 2.5);
  assert.match(MONITOR, /^DIVERG_CLASSES = \(0\.8, 1\.25\)/m); assert.equal(k("DIVERG_ANO"), 1.3); assert.match(ler("carteiras/besst-quadro/leitura.js"), /> 1\.3\)/); assert.match(ler("carteiras/besst-quadro/leitura.js"), /r < 0\.8 \|\| r > 1\.25/);
  const g = /^GRAVES = \{([^}]+)\}/m.exec(MONITOR)[1].match(/\w+/g).sort(); assert.deepEqual(R.GRAVES.slice().sort(), g); assert.deepEqual(met.nivel_grave.slice().sort(), g);
});

test("fora da grade o preço-teto não vale: nenhum alerta o usa como medida (só o que explica por que ele não vale)", () => {
  let n = 0;
  for (const {c, modo, x} of TODAS) {
    if (!Q.BLOCOS.includes(c.lugar)) continue;
    for (const a of x.alertas) { n++; if (!["margem_extrema", "sem_negociacao"].includes(a.codigo)) assert.doesNotMatch(a.texto, /teto/, `${c.codigo} ${modo} ${a.codigo}`); }
    assert.doesNotMatch(x.resumo.join(" "), /(abaixo|acima) do preço-teto/, c.codigo); assert.equal(x.barras.filter(b => b.entra).length, 0, c.codigo);
  }
  assert.ok(n > 40, n);
  /* "média dos anos anteriores (sem o maior e o menor)" é a do Monitor: refaz com os dados brutos. */
  for (const c of POS.celulas.filter(k => Q.BLOCOS.includes(k.lugar))) {
    const p = POR.get(c.codigo), t = ficha(c, "completo").alertas.find(a => /^dy12m/.test(a.codigo)); if (!t || !COM_BRUTO.includes(p) || !/sem o maior e o menor/.test(t.texto)) continue;
    const b = bruto(c.codigo), k = b.anos.filter(a => a !== String(p.ano_parcial_excluido)).map(b.dpa).sort((x, y) => x - y); assert.ok(k.length >= 3, c.codigo);
    assert.ok(R.anos(p, ANO).lacunas.length === 0, c.codigo + ": com ano de possível falha, a frase teria de citar também esse ano"); perto(media(k.slice(1, -1)), p.dpa_robusto, 0.0001, c.codigo);
  }
});

test("todo alerta que o Monitor sabe dar tem texto nos dois modos e reserva; código novo cai no aviso genérico", () => {
  const doMonitor = [...new Set([...MONITOR.matchAll(/\badd\("(\w+)"/g)].map(m => m[1]))].sort();
  assert.ok(doMonitor.length >= 15, doMonitor.join()); assert.deepEqual(Object.keys(LEG.alertas).sort(), doMonitor);
  for (const [k, t] of Object.entries(LEG.alertas)) for (const m of [...MODOS, "reserva"]) { assert.ok(t[m] && t[m].length > 30, `${k} ${m}`); if (m === "reserva") assert.doesNotMatch(t[m], /\{/, k); if (m === "iniciante") assert.doesNotMatch(t[m], /R\$/, k); }
  const c = POS.celulas.find(x => x.codigo === "BBAS3"), novo = ficha(c, "iniciante", p => Object.assign(p, {alertas: ["alerta_que_nao_existe", "constructor"]}));
  assert.deepEqual(novo.alertas.map(a => a.texto), [LEG.niveis_alerta.sem_texto]);
});

test("ficha inteira: sem lacuna, sem valor em reais no Iniciante e sem conselho, nas 82 empresas e nos 2 modos", () => {
  assert.equal(TODAS.length, POS.celulas.length * 2);
  for (const {c, modo, x} of TODAS) for (const t of frases(x)) {
    const onde = `${c.codigo} ${modo}: ${t}`;
    assert.ok(typeof t === "string" && t.length, onde); assert.doesNotMatch(t, /[{}]|undefined|\bnull\b|NaN|\[object|Infinity| {2}|\.\.|,\./, onde);
    if (modo === "iniciante") assert.doesNotMatch(t, /R\$/, onde);
    assert.doesNotMatch(t, /baz[i]n|pechincha|preço mostrado|cotação exibida|comprar ou vender|oportunidade|\bbarat|\bcar[oa]s?\b|\bmelhor|recomend(?!ação)/i, onde);
  }
});

test("alertas graves vêm primeiro; o resto fica na ordem do Monitor; o total escrito é o de itens", () => {
  for (const {c, x} of TODAS) {
    const cod = x.alertas.map(a => a.codigo), ult = cod.map(k => R.GRAVES.includes(k)).lastIndexOf(true); assert.ok(cod.slice(0, ult + 1).every(k => R.GRAVES.includes(k)), c.codigo);
    const resto = cod.filter(k => !R.GRAVES.includes(k)); assert.deepEqual(resto, (x.p.alertas || []).filter(k => resto.includes(k)), c.codigo);
    assert.equal(cod.length, (x.p.alertas || []).length, c.codigo + ": alerta perdido");
    if (x.p.nivel_alerta === "atencao") assert.match(x.nivel, cod.length === 1 ? /há 1 ponto a conferir/ : new RegExp(`há ${cod.length} pontos`), c.codigo);
    if (x.p.nivel_alerta === "ok") { assert.equal(cod.length, 0, c.codigo); assert.match(x.nivel, /não quer dizer ação segura/); }
  }
});

test("campo ausente ou estragado: vale o texto reserva, sem número inventado", () => {
  const vazio = {ticker: "XXXX3", alertas: Object.keys(LEG.alertas), nivel_alerta: "grave"};
  for (const estrago of [vazio, {...vazio, proventos_ano: null, alertas_detalhe: [], alertas_texto: "x", situacao_especial: "x"}, {...vazio, proventos_ano: {2025: "1", abc: 2}, tendencia: "−30", dy_12m: NaN, margem_robusta: Infinity, liquidez_mil: "0"}])
    for (const modo of MODOS) {
      const ctx = {legenda: LEG, anoRef: ANO, modo, naGrade: true, classes: [estrago], revisaoSituacoes: null}, al = R.alertas(estrago, ctx);
      for (const a of al) if (a.codigo !== "situacao_especial") assert.equal(a.texto, LEG.alertas[a.codigo].reserva, `${a.codigo} ${modo}`);
      assert.equal(al.length, vazio.alertas.length);
      assert.deepEqual(R.barras(estrago, ANO, true), []); assert.equal(R.contaDoTeto(estrago, ANO), null); assert.equal(R.dyMedio(estrago, ctx).texto, LEG.dy.sem_dado);
    }
});

test("situação especial: o fato vem do Monitor sem a parte que fala da cotação; a data é a do fato", () => {
  const casos = POS.celulas.filter(c => POR.get(c.codigo).situacao_especial); assert.ok(casos.length >= 3);
  for (const c of casos) {
    const t = texto(c.codigo, "situacao_especial"), d = POR.get(c.codigo).situacao_especial.data;
    assert.doesNotMatch(t, /—|cotaç|preço/i, c.codigo); if (d) assert.ok(t.includes(`Data do fato: ${R.dataBR(d)}`), t); assert.match(t, /O Monitor revisou esta lista em \d{2}\/\d{2}\/\d{4}\.$/);
  }
  const c = casos[0], ruim = ficha(c, "iniciante", p => Object.assign(p, {alertas: ["situacao_especial"], alertas_texto: ["Situação especial: o preço mostrado não vale."], situacao_especial: {tipo: "falencia"}}));
  assert.match(ruim.alertas[0].texto, /^Falência\./);
});

test("divergência entre classes: os anos citados divergem nos dados brutos, e os não citados, não", () => {
  let n = 0;
  for (const c of POS.celulas) {
    const p = POR.get(c.codigo), t = texto(c.codigo, "divergencia_classes", "iniciante"); if (!t || !COM_BRUTO.includes(p)) continue;
    n++; assert.ok(t.startsWith(c.codigo + " e "), t); const outras = t.slice(0, t.indexOf(", da mesma empresa")).match(/[A-Z]{4}\d{1,2}/g).slice(1); assert.ok(outras.length, t);
    for (const a of bruto(c.codigo).anos) {
      const difere = outras.some(o => { const x = bruto(c.codigo).dpa(a), y = bruto(o).dpa(a); return Math.min(x, y) > 0 && Math.max(x, y) / Math.min(x, y) > 1.3; });
      assert.equal(t.includes(a), difere, `${c.codigo} ${a}: ${t}`);
    }
  }
  assert.ok(n >= 1, "nenhum caso para conferir");
});

test("controle: as empresas que o Monitor marcou como pendentes avisam que falta documento", () => {
  const pend = POS.celulas.filter(c => /PENDENTE/.test(POR.get(c.codigo).controle_nota || ""));
  assert.ok(pend.length, "sem pendentes: rever a frase da legenda");
  for (const {c, x} of TODAS) assert.equal(/Falta confirmar em documento oficial/.test(x.controle), pend.includes(c), c.codigo);
  assert.match(R.controle(POR.get("BBAS3"), "F", {legenda: LEG, controleEm: null}), /A data da pesquisa não carregou\.$/);
});

test("critérios: quatro, separados, sem soma; número da nota só no Completo; falha do arquivo é dita", () => {
  for (const {c, modo, x} of TODAS) {
    assert.equal(x.criterios.length, 4, c.codigo); const q = x.criterios[3].valor;
    assert.equal(/nota \d de 3/.test(q), modo === "completo" && FUND[c.codigo] && Number.isInteger(FUND[c.codigo].nota), c.codigo);
    if (c.lugar === "sem_teto") assert.equal(x.criterios[0].valor, "não se aplica", c.codigo);
    if (["mais30", "10a30", "ate10"].includes(c.lugar)) assert.equal(x.criterios[0].valor, "sim", c.codigo);
    if (c.lugar === "acima") assert.equal(x.criterios[0].valor, "não", c.codigo);
  }
  const p = POR.get("BBAS3"), ctx = {legenda: LEG, modo: "completo", lugar: "mais30", quantos: 1, limLiq: 500};
  assert.equal(R.criterios(p, Q.selos(p, null, 500), null, {...ctx, falhaNota: true})[3].valor, "a nota não carregou");
  assert.match(R.criterios(p, Q.selos(p, null, 500), null, ctx)[3].valor, /^sem nota no Monitor/);
});

test("formatos: datas, vírgula, sinal de menos e lista por extenso", () => {
  assert.equal(R.dataBR("2026-10-02"), "02/10/2026"); assert.equal(R.dataBR("2025-11"), "11/2025"); assert.equal(R.dataBR("ontem"), null); assert.equal(R.dataBR(null), null);
  assert.equal(R.pct(-599.4), "−599,4%"); assert.equal(R.pct(NaN), null); assert.equal(R.reais(0.057), "0,057"); assert.equal(R.reais(0.0772), "0,0772"); assert.equal(R.reais(0.00414), "0,00414"); assert.equal(R.reais(0), "0,00"); assert.equal(R.reais(1.125), "1,13");
  assert.equal(R.juntar(["2021", "2023", "2025"]), "2021, 2023 e 2025"); assert.equal(R.liquidez(0.4), "menos de R$ 1 mil"); assert.equal(R.liquidez(2600), "R$ 2,6 mi"); assert.equal(R.liquidez(1020080), "R$ 1,0 bi"); assert.equal(R.liquidez(null), null);
  assert.equal(R.preencher("a {x}", {}), null); assert.equal(R.preencher("a {x}", {x: "$&"}), "a $&");
});
