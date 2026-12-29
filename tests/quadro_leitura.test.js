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
  const ctx = {legenda: LEG, anoRef: ANO, modo, naGrade, lugar: c.lugar, classes: c.classes.map(t => POR.get(t)), revisaoSituacoes: PAINEL.metodo.situacoes_especiais_versao, dataPreco: REF,
    calor: Q.nivelCalor(p.margem_robusta), motivo: c.lugar === "sem_teto" ? Q.motivoSemTeto(p) : null, anos: Q.anosComProvento(p, ANO), limLiq: PAINEL.metodo.liquidez_minima_mil, controleEm: "2026-11-02"};
  const alertas = R.alertas(p, ctx); ctx.quantos = alertas.length;
  const dy = R.dyMedio(p, ctx), f = FUND[c.codigo] || null;
  return {p, ctx, alertas, dy, nivel: R.nivelAlerta(p, alertas.length, LEG), resumo: R.resumo(c, p, ctx), barras: R.barras(p, ANO, naGrade),
    criterios: R.criterios(p, Q.selos(p, f, ctx.limLiq), f, ctx), controle: R.controle(p, Q.CONTROLES[p.controle] || "?", ctx)};
}
const frases = (x) => [...x.resumo, x.nivel, ...x.alertas.map(a => a.texto), x.dy.texto, ...x.dy.ressalvas, ...x.criterios.flatMap(c => [c.nome, c.valor]), x.controle];
const TODAS = MODOS.flatMap(modo => POS.celulas.map(c => ({c, modo, x: ficha(c, modo)})));
/* Empresa de exemplo escolhida pela situação, não pelo código: os dados mudam toda semana. */
const NA_GRADE = POS.celulas.find(c => ["mais30", "10a30", "ate10"].includes(c.lugar)) || POS.celulas.find(c => c.lugar === "acima");
const noPainel = new Set(POS.celulas.flatMap(c => POR.get(c.codigo).alertas || []));
const texto = (codigo, alerta, modo = "iniciante") => { const x = ficha(POS.celulas.find(c => c.codigo === codigo), modo).alertas.find(a => a.codigo === alerta); return x && x.texto; };

/* ---------- dados brutos: preço médio e provento por ação de cada ano, como a fonte entregou ---------- */
const media = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
function bruto(t) {
  const [preco, data, pm, dy, d12, , vol] = BRUTOS[t], anos = Object.keys(pm).filter(a => Number(a) >= ANO - 5 && Number(a) < ANO && pm[a] > 0).sort();
  return {preco, data, pm, d12, vol, anos, dpa: (a) => dy[a] || 0, dyAno: (a) => (dy[a] || 0) / pm[a] * 100};
}
const COM_BRUTO = PS.filter(p => BRUTOS[p.ticker] && BRUTOS[p.ticker][0] === p.preco && BRUTOS[p.ticker][1] === p.data);
const mediana = (xs) => { const o = xs.slice().sort((a, b) => a - b), k = o.length >> 1; return o.length % 2 ? o[k] : (o[k - 1] + o[k]) / 2; };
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
  assert.ok(n >= 20, n);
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
    /* A legenda escrita diz os mesmos anos que o desenho. */
    const t = R.explicaBarras(x.p, x.ctx), anosDe = (re) => ((re.exec(t.nota) || [])[1] || "").match(/\d{4}/g) || [], dentro = x.barras.filter(k => k.entra).map(k => k.ano);
    assert.deepEqual(anosDe(/entram na conta: ([^.]+)\./), dentro, c.codigo); assert.equal(/preço-teto/.test(t.nota), naGrade || c.lugar === "sem_teto", c.codigo);
    if (naGrade) { assert.deepEqual(anosDe(/Ficam fora: ([^.]+)\./).sort(), x.barras.filter(k => !k.entra).map(k => k.ano), c.codigo); assert.ok(t.nota.includes(`${conta.maior} (o maior) e ${conta.menor} (o menor`), c.codigo); }
    for (const a of dentro) assert.equal(t.nota.includes(`${a} (zero na fonte)`), x.barras.find(k => k.ano === a).valor === 0, `${c.codigo} ${a}: ano zerado não tem barra para ver`);
    assert.equal(t.um_so, naGrade && dentro.length === 1 ? `Aqui, um único ano (${dentro[0]}) decide o preço-teto inteiro.` : null, c.codigo);
  }
});

test("DY médio: o número confere com os dados brutos, e a ficha não afirma o que o painel não permite calcular", () => {
  /* O painel não traz o preço médio de cada ano. Um ano de provento alto com preço alto pode até baixar o DY médio: daí "pode puxar". */
  for (const [t, onde] of [[LEG.dy.cima, "dy.cima"], [LEG.dy.estreia, "dy.estreia"], ...MODOS.concat("reserva").map(m => [LEG.alertas.extraordinario[m], "extraordinario " + m])]) assert.match(t, /pode (puxar|puxá-lo)/, onde);
  for (const p of COM_BRUTO) {
    if (typeof p.dy_medio !== "number") continue;
    const b = bruto(p.ticker), a = R.anos(p, ANO), m = media(b.anos.map(b.dyAno)), r = R.dyMedio(p, {legenda: LEG, anoRef: ANO}).ressalvas;
    assert.deepEqual(a.precos, b.anos, p.ticker + ": anos do DY médio"); perto(m, p.dy_medio, 0.02, p.ticker); if (!p.dy_medio) continue;
    for (const [xs, marca] of [[a.extras, "fora do comum"], [a.lacunas, "quase zero"], [a.estreia ? [a.estreia] : [], "primeiro ano"]]) {
      const t = r.find(x => x.includes(marca)); assert.equal(!!t, xs.length > 0, p.ticker + " " + marca); if (t) assert.ok(xs.every(x => t.includes(x)), p.ticker);
      if (t && marca === "quase zero") assert.ok(media(b.anos.filter(x => !xs.includes(x)).map(b.dyAno)) > m, p.ticker + ": sem o ano zerado, a média teria de subir");
    }
  }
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
  assert.ok(abaixo + acima >= 10, `${abaixo} abaixo, ${acima} acima`);
});

test("sem cotação recente: a ficha diz as causas possíveis e não tranquiliza", () => {
  /* Desde 29/12/2026 a data é a do último negócio: a causa mais comum é ninguém ter negociado a ação, e o texto tem de dizer isso. */
  const causas = [/ninguém tenha negociado a ação/, /negociação esteja suspensa/, /saído da bolsa/, /fonte tenha falhado/];
  for (const r of causas) assert.match(LEG.bloco.texto, r); assert.doesNotMatch(LEG.bloco.texto, /não quer dizer/);
  /* Uma empresa qualquer, montada nos dois motivos: o caso existe mesmo quando o painel do dia não tem nenhuma. */
  for (const [motivo, inicio] of [["cotacao_atrasada", /^Na fonte, o último negócio com esta ação foi há mais de 5 pregões; /], ["sem_cotacao", /^A fonte não mostra nenhum negócio com esta ação; /]]) for (const modo of MODOS) {
    const t = ficha({...NA_GRADE, lugar: "sem_cotacao", motivo}, modo).resumo.join(" ");
    assert.match(t, inicio); for (const r of [...causas, /site da CVM/]) assert.match(t, r); assert.doesNotMatch(t, /não quer dizer/);
  }
  assert.equal(O.ATRASO_MAX_PREGOES, 5, "o número escrito no texto");
  for (const {c, x} of TODAS) if (c.lugar === "sem_cotacao" && !x.p.situacao_especial) for (const r of causas) assert.match(x.resumo.join(" "), r, c.codigo);
});

test("sem proventos em 12 meses: o prazo termina na data do painel, não no último negócio da ação", () => {
  /* A conta do Monitor olha os 12 meses até a coleta. Se a ação está parada desde janeiro, "12 meses até janeiro" seria outra conta. */
  const br = (s) => s.split("-").reverse().join("/"), alvo = (p) => Object.assign(p, {alertas: ["sem_proventos_12m"], dy_medio: 3, data: `${ANO}-01-15`});
  const c = POS.celulas.find(k => Object.values(POR.get(k.codigo).proventos_ano || {}).some(v => v > 0));
  assert.ok(ficha(c, "completo", alvo).alertas[0].texto.startsWith(`A fonte não registra proventos nos 12 meses até ${br(REF)}; `));
  for (const {c: k, modo, x} of TODAS) for (const a of x.alertas) if (a.codigo === "sem_proventos_12m" && modo === "completo") assert.ok(a.texto.includes(`12 meses até ${br(REF)};`), `${k.codigo}: ${a.texto}`);
});

test("resumo: DY médio com ano fora do comum leva a ressalva na mesma frase", () => {
  for (const {c, x} of TODAS) {
    const t = x.resumo.join(" "), e = R.anos(x.p, ANO).extras, dy = /com DY médio de/.test(t);
    assert.equal(/que inclui pagamento fora do comum em/.test(t), dy && e.length > 0, c.codigo); if (dy && e.length) assert.ok(e.every(a => t.includes(a)), c.codigo);
  }
});

test("a ficha repete os números que o Monitor escreve no alerta (mesmo arredondamento)", () => {
  assert.deepEqual([4.25, 8.05, 3.75, -206.25, 0.35, 2.675].map(R.pct), ["4,2%", "8,1%", "3,8%", "−206,2%", "0,3%", "2,7%"], "empate exato vai para o par, como no Python"); assert.equal(R.reais(2.675), "2,67"); assert.equal(R.reais(1.125), "1,12");
  for (const {c, modo, x} of TODAS) for (const a of x.alertas) {
    if (!(a.codigo === "dy12m_baixo" || (a.codigo === "tendencia_queda" && modo === "completo")) || a.texto === LEG.alertas[a.codigo].reserva) continue;
    for (const n of x.p.alertas_texto[x.p.alertas.indexOf(a.codigo)].match(/\d+,\d+%/g) || []) assert.ok(a.texto.includes(n), `${c.codigo} ${modo} ${a.codigo}: falta ${n} em ${a.texto}`);
  }
});

test("alertas: os números escritos conferem com os dados brutos", () => {
  const visto = new Set(), n = (s) => Number(s.replace(/\./g, "").replace(",", ".")), sel = (t, re, msg) => { const m = re.exec(t); assert.ok(m, `${msg}: ${t}`); return m[1]; };
  for (const c of POS.celulas) {
    const p = POR.get(c.codigo); if (!COM_BRUTO.includes(p)) continue;
    const b = bruto(c.codigo), ult = String(ANO - 1), conta = R.contaDoTeto(p, ANO), rob = conta && conta.media;
    for (const modo of MODOS) for (const a of ficha(c, modo).alertas) {
      const t = a.texto, onde = `${c.codigo} ${a.codigo} ${modo}`, reserva = LEG.alertas[a.codigo].reserva;
      /* O alerta pode vir da média simples com a margem robusta dentro do limite: aí o texto tem de dizer isso, ou contradiz a própria ficha. */
      if (a.codigo === "margem_negativa_extrema" && !Q.BLOCOS.includes(c.lugar)) assert.equal(/Pela média simples/.test(t), p.margem_robusta >= -100, onde + ": " + t);
      if (t === reserva) continue;
      visto.add(a.codigo + " " + modo);
      if (a.codigo === "tendencia_queda") {
        const q = 100 - 100 * b.dpa(ult) / media(b.anos.map(b.dpa));
        perto(n(sel(t, /([\d.,]+)% (?:menos|abaixo|em relação)/, onde)), q, modo === "completo" ? 0.06 : 0.56 /* o painel já vem com 1 casa */, onde); assert.ok(q >= 25, onde); assert.ok(t.includes(ult), onde);
        assert.equal(/não registra nenhum provento/.test(t), b.dpa(ult) === 0, onde + ": sem pagamento não é 'pagou 100% menos'"); assert.equal(/pagou/.test(t), b.dpa(ult) > 0, onde);
        const e = R.anos(p, ANO).extras; assert.equal(/Essa média inclui/.test(t), e.length > 0 && b.dpa(ult) > 0, onde + ": média puxada por ano fora do comum"); if (/Essa média inclui/.test(t)) assert.ok(e.every(x => t.includes(x)), onde);
        const naConta = conta && conta.usados.includes(ult), diz = /já entra na conta/.test(t), naoDiz = /a queda não aparece nela/.test(t);
        if (!Q.BLOCOS.includes(c.lugar)) { assert.equal(diz, naConta, onde); assert.equal(naoDiz, !naConta && conta.menor === ult, onde); } else assert.ok(!diz && !naoDiz, onde);
      }
      if (a.codigo === "dy12m_baixo") {
        const m = media(b.anos.map(b.dyAno)), d = b.d12 / b.preco * 100; assert.ok(d < m / 2, onde);
        perto(n(sel(t, /renderam ([\d.,]+)%/, onde)), d, 0.06, onde); perto(n(sel(t, /DY médio \(([\d.,]+)%/, onde)), m, 0.06, onde);
        perto(n(sel(t, /Cada ação recebeu (?:menos de|cerca de) ([\d.,]+)% d[ao]/, onde)), 100 * b.d12 / rob, 1.01, onde);
      }
      if (a.codigo === "dy12m_atipico") {
        const v = b.d12 / rob, dito = sel(t, /cada ação recebeu (?:cerca de )?(mais de 10|[\d.,]+) vezes/, onde); assert.ok(v > 1.75, onde);
        assert.doesNotMatch(t, /não se repete/, onde + ": a fonte só dá a soma do ano; não dá para saber se foi um pagamento só");
        if (dito === "mais de 10") assert.ok(v > 10, onde); else perto(n(dito), v, Math.max(0.06, v * 0.01), onde);
      }
      if (a.codigo === "margem_negativa_extrema") {
        /* Pequena é a média usada na conta (menos de 3% da cotação). Os proventos de 12 meses podem não ser: em 23/12/2026, passavam de 6% em 4 empresas. */
        const simples = media(b.anos.map(b.dpa)), pelaSimples = /Pela média simples/.test(t), g = R.anos(p, ANO).lacunas;
        assert.doesNotMatch(t, /(?:^|\. )Os proventos são pequenos/, onde); assert.ok((pelaSimples ? simples : Math.min(rob, simples)) / b.preco < 0.0301, onde + ": a média não é pequena");
        if (pelaSimples) { assert.ok(!Q.BLOCOS.includes(c.lugar) && b.preco / (rob / 0.06) <= 2.001, onde); assert.equal(/falha da fonte/.test(t), g.length > 0, onde); assert.ok(g.every(x => t.includes(x)), onde); }
        else if (!Q.BLOCOS.includes(c.lugar)) perto(n(sel(t, /cotação é ([\d.,]+) vezes/, onde)), b.preco / (rob / 0.06), b.preco / (rob / 0.06) * 0.01 + 0.06, onde);
      }
      if (a.codigo === "margem_extrema") perto(n(sel(t, /preço-teto de ([\d.,]+) vezes/, onde)), rob / 0.06 / b.preco, 0.06 + rob / 0.06 / b.preco * 0.01, onde);
      if (a.codigo === "historico_curto") { const k = b.anos.length - (p.ano_parcial_excluido ? 1 : 0); assert.ok(k < 5, onde); assert.match(t, k === 0 ? /^Nenhum ano completo de cotação/ : k === 1 ? /^Só 1 ano completo de cotação/ : new RegExp(`^Só ${k} anos completos de cotação`), onde);
        assert.equal(/um único pagamento pesa muito/.test(t), b.anos.some(x => x !== String(p.ano_parcial_excluido) && b.dpa(x) > 0), onde + ": sem pagamento, não há o que pesar"); }
      if (a.codigo === "proventos_esporadicos") { const k = b.anos.filter(x => x !== String(p.ano_parcial_excluido)); assert.ok(t.includes(`só ${k.filter(x => b.dpa(x) > 0).length} de ${k.length} anos`), onde); }
      if (a.codigo === "sem_proventos_12m") { assert.equal(b.d12, 0, onde); const pg = Object.keys(BRUTOS[c.codigo][3]).filter(x => BRUTOS[c.codigo][3][x] > 0 && Number(x) >= ANO - 5).sort(); assert.ok(t.includes(`são de ${pg[pg.length - 1]}`), onde); }
      if (a.codigo === "extraordinario") {
        const e = R.anos(p, ANO).extras, g = R.anos(p, ANO).lacunas, k = b.anos.filter(x => x !== String(p.ano_parcial_excluido) && !g.includes(x)); assert.ok(e.length && e.every(x => t.includes(x)), onde);
        for (const x of e) assert.ok(b.dpa(x) > 2 * mediana(k.filter(y => y !== x).map(b.dpa)) - 0.001, `${onde} ${x}: a frase compara com os outros anos`); assert.match(t, /outros anos/, onde);
      }
      if (a.codigo === "lacuna_proventos") { const g = R.anos(p, ANO).lacunas, outros = b.anos.filter(x => !g.includes(x) && b.dpa(x) > 0).map(b.dpa); assert.ok(g.length && g.every(x => t.includes(x) && b.dpa(x) < media(outros) * 0.2), onde); if (/de fora/.test(t)) assert.ok(g.every(x => !conta.usados.includes(x)), onde); }
      if (a.codigo === "preco_desabou") assert.ok(b.preco < b.pm[ult] / 2, onde);
      if (a.codigo === "baixa_liquidez") assert.ok(b.vol < 500, onde);
    }
  }
  /* Sem isto, um texto que caísse sempre no reserva passaria em silêncio. Só vale para alerta que existe no painel de hoje. */
  for (const k of ["tendencia_queda", "dy12m_baixo", "dy12m_atipico", "margem_negativa_extrema", "historico_curto", "extraordinario", "lacuna_proventos", "sem_proventos_12m"]) if (noPainel.has(k)) for (const m of MODOS) assert.ok(visto.has(`${k} ${m}`), `${k} ${m}: nenhum papel com número`);
});

test("limites citados nos textos são os do Monitor", () => {
  const k = (nome) => { const m = new RegExp(`^${nome} = (-?[\\d.]+)`, "m").exec(MONITOR); assert.ok(m, nome); return Number(m[1]); }, A = LEG.alertas, met = PAINEL.metodo;
  assert.equal(R.TAXA / 100, k("TAXA_BAZIN")); assert.equal(met.taxa_bazin, k("TAXA_BAZIN")); assert.ok(LEG.ficha.seis.includes(`${R.TAXA}%`)); assert.ok(LEG.glossario.teto.definicao.includes("dividida por 6%"));
  assert.equal(k("ANOS"), 5); assert.ok(A.historico_curto.iniciante.includes("o Monitor olha até 5")); assert.equal(met.anos, 5);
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
  assert.ok(n > 0, n);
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
  const novo = ficha(NA_GRADE, "iniciante", p => Object.assign(p, {alertas: ["alerta_que_nao_existe", "constructor"]}));
  assert.deepEqual(novo.alertas.map(a => a.texto), [LEG.niveis_alerta.sem_texto]);
});

test("ficha inteira: sem lacuna, sem valor em reais no Iniciante e sem conselho, nas 82 empresas e nos 2 modos", () => {
  assert.equal(TODAS.length, POS.celulas.length * 2);
  for (const {c, modo, x} of TODAS) for (const t of frases(x)) {
    const onde = `${c.codigo} ${modo}: ${t}`;
    assert.ok(typeof t === "string" && t.length, onde); assert.doesNotMatch(t, /[{}]|undefined|\bnull\b|NaN|\[object|Infinity| {2}|\.\.|,\./, onde);
    if (modo === "iniciante") assert.doesNotMatch(t, /R\$/, onde);
    assert.doesNotMatch(t, /tende a |passa a seguir|não devem|\b(?:vai|deve) (?:subir|cair|pagar|render|seguir)/i, onde + " (previsão)");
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

test("situação especial: o fato vem do Monitor, sem o efeito que ele prevê nem o que esta página não mostra", () => {
  const casos = POS.celulas.filter(c => POR.get(c.codigo).situacao_especial); assert.ok(casos.length >= 1);
  for (const c of casos) {
    const p = POR.get(c.codigo), t = texto(c.codigo, "situacao_especial"), d = p.situacao_especial.data, [fato, efeito] = p.alertas_texto[p.alertas.indexOf("situacao_especial")].replace(/^Situação especial: /, "").replace(/\.$/, "").split(" — ");
    assert.doesNotMatch(t, /—|cotação exibida|preço mostrado|não se aplica/i, c.codigo); assert.ok(t.toLowerCase().startsWith(fato.toLowerCase() + "."), t); if (efeito) assert.ok(!t.includes(efeito), t);
    if (d) assert.ok(t.includes(`Data registrada pelo Monitor: ${R.dataBR(d)}`), t); assert.match(t, /O Monitor revisou esta lista em \d{2}\/\d{2}\/\d{4}\.$/);
    /* O fato grave abre a ficha, mesmo quando também falta cotação. */
    for (const modo of MODOS) { const x = ficha(c, modo); assert.match(x.resumo[0], /está em situação especial/, c.codigo); assert.equal(x.alertas[0].codigo, "situacao_especial", c.codigo + ": o resumo aponta para o primeiro alerta"); }
  }
  const c = casos[0], ruim = ficha(c, "iniciante", p => Object.assign(p, {alertas: ["situacao_especial"], alertas_texto: ["Situação especial: o preço mostrado não vale."], situacao_especial: {tipo: "falencia"}}));
  assert.match(ruim.alertas[0].texto, /^Falência\./);
  const so = (x) => ficha(c, "iniciante", p => Object.assign(p, {alertas: ["situacao_especial"], alertas_texto: ["Situação especial: " + x], situacao_especial: {tipo: "falencia"}})).alertas[0].texto.replace(/ O Monitor revisou .*$/, "");
  assert.equal(so("fato — o preço tende a seguir a oferta."), "Fato."); assert.equal(so("fato — preço-teto não se aplica."), "Fato."); assert.equal(so("europa em foco"), "Europa em foco.", "não explica OPA dentro de outra palavra");
  assert.match(so("negociação só em leilão — x"), /^Negociação só em leilão\. Leilão: as ordens/); assert.match(so("a controladora anunciou oferta"), /oferta\. Controladora é a sócia[^.]*\.$/); assert.match(so("o controlador anunciou oferta"), /oferta\. Controlador é o sócio[^.]*\.$/);
  /* OPA vem explicada, e a queda da cotação não aparece como "motivo desconhecido" quando o fato já está escrito acima. */
  const sit = (tipo, textoMonitor) => ficha(NA_GRADE, "iniciante", p => Object.assign(p, {alertas: ["preco_desabou", "situacao_especial"], alertas_texto: ["x", textoMonitor], situacao_especial: {tipo}})).alertas.map(a => a.texto);
  const [fato, queda] = sit("opa_pendente", "Situação especial: OPA registrada."); assert.match(fato, /OPA registrada\. OPA é uma oferta pública/); assert.match(queda, /Veja primeiro o fato registrado acima\.$/); assert.doesNotMatch(queda, /costuma ter um motivo/);
  assert.match(ficha(NA_GRADE, "iniciante", p => Object.assign(p, {alertas: ["preco_desabou"], alertas_texto: ["x"], situacao_especial: null})).alertas[0].texto, /costuma ter um motivo que a conta de proventos não vê\.$/);
});

test("divergência entre classes: os anos citados divergem nos dados brutos, e os não citados, não", () => {
  const cita = (t, a) => { const m = /de (\d{4}) a (\d{4})/.exec(t); return m ? a >= m[1] && a <= m[2] : t.includes(a); };
  for (const c of POS.celulas) {
    const p = POR.get(c.codigo), t = texto(c.codigo, "divergencia_classes", "iniciante"); if (!t || !COM_BRUTO.includes(p)) continue;
    const todas = t.slice(0, t.indexOf(", da mesma empresa")).match(/[A-Z]{4}\d{1,2}/g), outras = todas.slice(1); assert.equal(todas[0], c.codigo); assert.ok(outras.length, t); assert.equal((t.slice(0, t.indexOf(", da")).match(/ e /g) || []).length, 1, t);
    for (const a of bruto(c.codigo).anos) {
      const difere = outras.some(o => { const x = bruto(c.codigo).dpa(a), y = bruto(o).dpa(a), hi = Math.max(x, y), lo = Math.min(x, y); return hi > 0 && (lo === 0 || hi / lo > 1.3); });
      assert.equal(cita(t, a), difere, `${c.codigo} ${a}: ${t}`);
    }
  }
  /* Caso montado: uma classe paga e a outra tem zero na fonte, em três anos seguidos e num ano solto. */
  const par = (y) => { const A = {ticker: "XXXX4", alertas: ["divergencia_classes"], alertas_texto: ["Proventos diferentes (XXXX3); confira."], proventos_ano: {[ANO - 4]: 1, [ANO - 3]: 1, [ANO - 2]: 1, [ANO - 1]: 1}}, B = {ticker: "XXXX3", proventos_ano: y};
    return R.alertas(A, {legenda: LEG, anoRef: ANO, modo: "iniciante", naGrade: true, classes: [A, B]})[0].texto; };
  assert.ok(par({[ANO - 4]: 0, [ANO - 3]: 0, [ANO - 2]: 0, [ANO - 1]: 1}).startsWith(`XXXX4 e XXXX3, da mesma empresa, têm proventos por ação bem diferentes na fonte de ${ANO - 4} a ${ANO - 2}.`));
  assert.ok(par({[ANO - 4]: 1, [ANO - 3]: 0, [ANO - 2]: 1, [ANO - 1]: 1}).includes(`na fonte em ${ANO - 3}.`));
});

test("pagamento fora do comum: a ficha diz quais anos a conta deixa de fora e quais ainda inclui", () => {
  const conferir = (t, p, onde) => {
    const k = R.contaDoTeto(p, ANO), e = R.anos(p, ANO).extras, dentro = e.filter(a => k.usados.includes(a)), m = /deixa ([^.]+?) de fora/.exec(t), i = /(?:ainda inclui|preço-teto inclui) ([^.]+)\./.exec(t);
    assert.deepEqual(m ? m[1].match(/\d{4}/g) : [], e.filter(a => !dentro.includes(a)), onde + ": " + t); assert.deepEqual(i ? i[1].match(/\d{4}/g) : [], dentro, onde + ": " + t); assert.doesNotMatch(t, /só o maior/, onde);
  };
  for (const {c, modo, x} of TODAS) for (const a of x.alertas) if (a.codigo === "extraordinario" && x.ctx.naGrade && a.texto !== LEG.alertas.extraordinario.reserva) conferir(a.texto, x.p, c.codigo + " " + modo);
  const y = {[ANO - 5]: 0.4, [ANO - 4]: 0.6, [ANO - 3]: 1.7, [ANO - 2]: 1.1, [ANO - 1]: 2.5}, dois = {ticker: "XXXX3", alertas: ["extraordinario"], proventos_ano: y, alertas_detalhe: {anos_extraordinarios: [String(ANO - 3), String(ANO - 1)]}};
  const t = R.alertas(dois, {legenda: LEG, anoRef: ANO, modo: "iniciante", naGrade: true, classes: [dois]})[0].texto; conferir(t, dois, "dois anos"); assert.ok(t.endsWith(`deixa ${ANO - 1} de fora, mas ainda inclui ${ANO - 3}.`), t);
});

test("controle: avisa que falta documento quando o Monitor marca a nota como pendente ou escreve \"verificar\"", () => {
  const pend = POS.celulas.filter(c => { const p = POR.get(c.codigo); return /PENDENTE/.test(p.controle_nota || "") || /^verificar/i.test(p.controlador || ""); }), um = (o) => R.controle({controle_nota: "", ...o}, o.letra || "P", {legenda: LEG, controleEm: "2026-11-02"});
  assert.match(um({controlador: "Fulano", controle_nota: "PENDENTE: x"}), /Falta confirmar em documento oficial\.$/); assert.doesNotMatch(um({controlador: "Fulano"}), /Falta confirmar/);
  /* "Corporation" no nome próprio da controladora (State Grid Corporation, Arab Banking Corporation) não é empresa sem dono. */
  for (const p of PAINEL.papeis) { const t = R.controle(p, "P", {legenda: LEG, controleEm: "2026-11-02"}); if (/sem dono único/.test(t)) assert.match(p.controlador, /^Sem controlador \(corporation\)/, p.ticker + ": " + t); }
  assert.equal(um({controlador: "verificar: Fulano era o acionista de referência"}), "Privada (P) · controlador: a conferir. Pesquisa própria, conferida em 02/11/2026. Falta confirmar em documento oficial.", "não explica termo que a ficha não mostra");
  assert.doesNotMatch(um({letra: "X", controlador: "State Grid Corporation of China (China)"}), /sem dono/);
  /* sem dono, o rótulo não diz "controlador: sem controlador"; termo de mercado vem explicado */
  assert.equal(um({controlador: "Sem controlador (corporation)"}), "Privada (P) · sem controlador (corporation). Corporation: empresa sem dono único. Pesquisa própria, conferida em 02/11/2026.");
  assert.match(um({letra: "R", controlador: "Estado com 18% e golden share"}), /^Participação estatal relevante \(R\) · principais acionistas: Estado com 18% e golden share\. Golden share: ação especial/);
  for (const {c, x} of TODAS) assert.equal(/Falta confirmar em documento oficial/.test(x.controle), pend.includes(c), c.codigo);
  assert.match(R.controle(POR.get(NA_GRADE.codigo), "F", {legenda: LEG, controleEm: null}), /A data da pesquisa não carregou\.$/);
});

test("critérios: quatro, separados, sem soma; número da nota só no Completo; falha do arquivo é dita", () => {
  for (const {c, modo, x} of TODAS) {
    assert.equal(x.criterios.length, 4, c.codigo); const q = x.criterios[3].valor;
    assert.equal(/nota \d de 3/.test(q), modo === "completo" && FUND[c.codigo] && Number.isInteger(FUND[c.codigo].nota), c.codigo);
    if (c.lugar === "sem_teto") assert.equal(x.criterios[0].valor, "não se aplica", c.codigo);
    if (["mais30", "10a30", "ate10"].includes(c.lugar)) assert.equal(x.criterios[0].valor, "sim", c.codigo);
    if (c.lugar === "acima") assert.equal(x.criterios[0].valor, "não", c.codigo);
  }
  const p = POR.get(NA_GRADE.codigo), ctx = {legenda: LEG, modo: "completo", lugar: "mais30", quantos: 1, limLiq: 500};
  assert.equal(R.criterios(p, Q.selos(p, null, 500), null, {...ctx, falhaNota: true})[3].valor, "a nota não carregou");
  assert.match(R.criterios(p, Q.selos(p, null, 500), null, ctx)[3].valor, /^sem nota no Monitor/);
});

test("formatos: datas, vírgula, sinal de menos e lista por extenso", () => {
  assert.equal(R.dataBR("2026-10-02"), "02/10/2026"); assert.equal(R.dataBR("2025-11"), "11/2025"); assert.equal(R.dataBR("ontem"), null); assert.equal(R.dataBR(null), null);
  assert.equal(R.pct(-599.4), "−599,4%"); assert.equal(R.pct(NaN), null); assert.equal(R.reais(0.057), "0,057"); assert.equal(R.reais(0.0772), "0,0772"); assert.equal(R.reais(0.00414), "0,00414"); assert.equal(R.reais(0), "0,00"); assert.equal(R.reais(1.135), "1,14");
  assert.equal(R.juntar(["2021", "2023", "2025"]), "2021, 2023 e 2025"); assert.equal(R.liquidez(0.4), "menos de R$ 1 mil"); assert.equal(R.liquidez(2600), "R$ 2,6 mi"); assert.equal(R.liquidez(1020080), "R$ 1,0 bi"); assert.equal(R.liquidez(null), null);
  assert.equal(R.preencher("a {x}", {}), null); assert.equal(R.preencher("a {x}", {x: "$&"}), "a $&");
});
