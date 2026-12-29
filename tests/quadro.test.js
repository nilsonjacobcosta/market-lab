// Testes da posição do Quadro do BESST (função pura). Rodar: node --test tests/quadro.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const R = path.join(__dirname, "..");
const Q = require(path.join(R, "carteiras/besst-quadro/quadro.js"));
const O = require(path.join(R, "carteiras/besst-cotacoes/ordem.js"));
const LEG = JSON.parse(fs.readFileSync(path.join(R, "carteiras/besst-quadro/legenda.json"), "utf8"));
const PAINEL = JSON.parse(fs.readFileSync(path.join(R, "dados/besst/painel.json"), "utf8"));
const clone = (x) => JSON.parse(JSON.stringify(x));
const papeis = () => O.validar(clone(PAINEL)).papeis;
const opcoes = (ps) => { const ref = O.dataPredominante(ps); return {atraso: (d) => Q.contarPregoes(d, ref, O.pregaoAnterior), limiteAtraso: O.ATRASO_MAX_PREGOES}; };
const posicionar = (ps) => Q.posicionar(ps, opcoes(ps));
const naGrade = (r) => r.setores.flatMap(s => r.linhas.flatMap(l => r.grade[s][l]));
const noBloco = (r) => r.setores.flatMap(s => r.blocos.flatMap(b => r.blocoAParte[s][b]));
/* Assinatura só da POSIÇÃO: coluna, linha ou bloco, ordem e código exibido. */
function assinatura(r) {
  const g = r.setores.map(s => r.linhas.map(l => `${s}|${l}|${r.grade[s][l].map(c => c.codigo).join(",")}`).join(";")).join("\n");
  const b = r.setores.map(s => r.blocos.map(k => `${s}|${k}|${r.blocoAParte[s][k].map(c => c.codigo + ":" + c.motivo).join(",")}`).join(";")).join("\n");
  return g + "\n" + b;
}
function sorteado(arr, semente) { let x = semente; const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { x = (x * 1103515245 + 12345) % 2147483648; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

test("contrato com ordem.js da página irmã (dependência declarada)", () => {
  for (const f of ["validar", "dataPredominante", "situacao", "pregaoAnterior", "faixa"]) assert.equal(typeof O[f], "function", f);
  assert.ok(Number.isInteger(O.ATRASO_MAX_PREGOES));
  assert.equal(O.validar({papeis: [{ticker: "A", setor: "Bancos"}]}).ok, true);
  assert.equal(O.validar(null).ok, false);
});

test("painel real: cada empresa exatamente uma vez; classes somam todos os papéis", () => {
  const ps = papeis(), r = posicionar(ps);
  const empresas = new Set(ps.map(p => (p.empresa || p.ticker).trim()));
  assert.equal(r.celulas.length, empresas.size);
  assert.equal(new Set(r.celulas.map(c => c.empresa)).size, r.celulas.length);
  assert.equal(naGrade(r).length + noBloco(r).length, r.celulas.length);
  const classes = r.celulas.flatMap(c => c.classes);
  assert.equal(classes.length + r.foraDoQuadro.length, ps.length);
  assert.equal(new Set(classes).size, classes.length);
  for (const c of r.celulas) assert.ok(c.classes.includes(c.codigo));
});

test("painel real: valores de referência de 11/12/2026 (82 empresas: 37 na grade, 26 sem teto, 19 sem cotação recente)", (t) => {
  if (PAINEL.pregao_referencia !== "2026-12-11") return t.skip("painel de outra data: contagens mudam");
  const r = posicionar(papeis());
  assert.equal(r.celulas.length, 82); assert.equal(naGrade(r).length, 37);
  assert.equal(r.setores.reduce((a, s) => a + r.blocoAParte[s].sem_teto.length, 0), 26);
  assert.equal(r.setores.reduce((a, s) => a + r.blocoAParte[s].sem_cotacao.length, 0), 19);
  const oi = r.celulas.find(c => c.empresa === "Oi"); assert.equal(oi.motivo, "cotacao_atrasada");
});

test("embaralhar a entrada não muda a posição (20 sementes)", () => {
  const ps = papeis(), base = assinatura(posicionar(ps));
  for (let s = 1; s <= 20; s++) assert.equal(assinatura(posicionar(sorteado(ps, s))), base, "semente " + s);
});

test("linhas em ordem fixa (mais abaixo do teto em cima); dentro da casa, maior liquidez primeiro", () => {
  assert.deepEqual(Q.LINHAS, ["mais30", "10a30", "ate10", "acima", "conferir"]);
  assert.deepEqual(Q.SETORES.map(s => s.letra).join(""), "BESST");
  const r = posicionar(papeis()), liq = (c) => (c.liquidez === null ? -1 : c.liquidez);
  for (const s of r.setores) for (const casa of [...r.linhas.map(l => r.grade[s][l]), ...r.blocos.map(b => r.blocoAParte[s][b])])
    for (let i = 1; i < casa.length; i++) assert.ok(liq(casa[i - 1]) > liq(casa[i]) || (liq(casa[i - 1]) === liq(casa[i]) && casa[i - 1].codigo < casa[i].codigo), casa.map(c => c.codigo).join());
});

test("faixas: mesmos cortes de Cotações do BESST para quem está abaixo do teto", () => {
  const f = (m, s = "abaixo_teto") => Q.faixaDe({status_robusto: s, margem_robusta: m, preco_teto_robusto: 10});
  assert.equal(f(30), "mais30"); assert.equal(f(29.99), "10a30"); assert.equal(f(10), "10a30"); assert.equal(f(9.99), "ate10"); assert.equal(f(0), "ate10");
  assert.equal(f(-5, "acima_teto"), "acima"); assert.equal(f(12, "abaixo_teto_conferir"), "conferir");
  for (const s of ["nao_se_aplica", "sem_proventos", "historico_curto", null]) assert.equal(f(40, s), "sem_teto", String(s));
  assert.equal(Q.faixaDe({status_robusto: "abaixo_teto", margem_robusta: null, preco_teto_robusto: 10}), "sem_teto");
  for (const p of papeis().filter(x => x.status_robusto === "abaixo_teto")) assert.equal(Q.faixaDe(p), O.faixa(p), p.ticker);
});

test("mutação: alerta, nota, DY, proventos, controle e situação especial não mudam a posição; a margem muda", () => {
  const ps = papeis(), base = assinatura(posicionar(ps));
  const m = clone(ps);
  m.forEach((p, i) => {
    for (const k of Object.keys(p)) if (!Q.CAMPOS_POSICAO.includes(k)) delete p[k];
    Object.assign(p, {nivel_alerta: i % 3 ? "grave" : "ok", alertas: ["sem_negociacao"], dy_medio: 50, dy_12m: 0, anos_com_provento: i % 6,
      controle: i % 2 ? "estatal_federal" : "privada", nota: 3, tendencia: -80, situacao_especial: i % 4 ? {tipo: "falencia"} : undefined,
      preco_teto: 1, margem: 99, status: "acima_teto"});
  });
  assert.equal(assinatura(posicionar(m)), base);
  const m2 = clone(ps); m2.forEach(p => { if (p.status_robusto === "abaixo_teto") p.margem_robusta = 50; });
  assert.notEqual(assinatura(posicionar(m2)), base, "controle positivo: a margem tem de mudar a posição");
});

test("o código da posição não lê campos fora da lista permitida", () => {
  /* Todo o arquivo, menos as funções de texto (critérios, anos, barrinha e motivo do teto), que não entram na posição. */
  let src = fs.readFileSync(path.join(R, "carteiras/besst-quadro/quadro.js"), "utf8");
  for (const f of [Q.selos, Q.anosComProvento, Q.nivelCalor, Q.motivoSemTeto]) { assert.ok(src.includes(f.toString())); src = src.replace(f.toString(), ""); }
  src = src.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const proibido of ["nivel_alerta", "nota", "dy_", "anos_com_provento", "alertas", "situacao_especial", ".controle", "document", "window", "Date", "localeCompare", "Math.random"]) {
    assert.ok(!src.includes(proibido), proibido);
  }
  for (const campo of ["margem\\b(?!_robusta)", "preco_teto\\b(?!_robusto)", "status\\b(?!_robusto)"]) assert.doesNotMatch(src, new RegExp("\\." + campo), campo);
});

test("classe exibida: maior liquidez (nunca a de margem mais favorável); empate pelo código; agrupa por empresa", () => {
  const base = {setor: "Energia", data: "2026-12-11", preco: 10, preco_teto_robusto: 10};
  const r = Q.posicionar([
    {...base, ticker: "ZZZZ4", empresa: "Alfa", liquidez_mil: 900, status_robusto: "acima_teto", margem_robusta: -5},
    {...base, ticker: "AAAA3", empresa: "Alfa", liquidez_mil: 100, status_robusto: "abaixo_teto", margem_robusta: 60},
    {...base, ticker: "CEED4", empresa: "Beta", liquidez_mil: 0}, {...base, ticker: "CEED3", empresa: "Beta", liquidez_mil: 0},
    {...base, ticker: "BRIT3", empresa: "Gama", liquidez_mil: 5}, {...base, ticker: "BRST3", empresa: "Gama", liquidez_mil: null},
  ]);
  const por = (e) => r.celulas.find(c => c.empresa === e);
  assert.equal(por("Alfa").codigo, "ZZZZ4"); assert.equal(por("Alfa").lugar, "acima");
  assert.equal(por("Beta").codigo, "CEED3"); assert.equal(por("Gama").codigo, "BRIT3");
  assert.deepEqual(por("Gama").classes, ["BRIT3", "BRST3"]);
});

test("bloco à parte: sem teto, sem cotação e cotação atrasada; atrasada perde para classe em dia", () => {
  const b = {setor: "Telecomunicações", liquidez_mil: 1};
  const atraso = (d) => (d === "2026-09-28" ? 50 : 0);
  const r = Q.posicionar([
    {...b, ticker: "SEMC3", empresa: "Sem"}, {...b, ticker: "VELH3", empresa: "Velha", preco: 1, data: "2026-09-28"},
    {...b, ticker: "MIST3", empresa: "Mista", preco: 1, data: "2026-09-28", liquidez_mil: 999},
    {...b, ticker: "MIST4", empresa: "Mista", preco: 1, data: "2026-12-11", status_robusto: "nao_se_aplica", margem_robusta: 20, preco_teto_robusto: 2},
  ], {atraso, limiteAtraso: 5});
  const por = (e) => r.celulas.find(c => c.empresa === e);
  assert.equal(por("Sem").motivo, "sem_cotacao"); assert.equal(por("Sem").lugar, "sem_cotacao");
  assert.equal(por("Velha").motivo, "cotacao_atrasada");
  assert.equal(por("Mista").codigo, "MIST4"); assert.equal(por("Mista").lugar, "sem_teto"); assert.equal(por("Mista").motivo, null);
});

test("preço sem data (a fonte não mostra nenhum dia com negócio): a empresa fica sem cotação recente, e a classe com data vale mais", () => {
  const b = {setor: "Saneamento", preco: 5.01, liquidez_mil: 0, status_robusto: "nao_se_aplica"};
  const lugar = (...ps) => { const c = Q.posicionar(ps.map((p, i) => ({...b, ticker: "XPTO" + (i + 3), empresa: "X", ...p})), {atraso: (d) => Q.contarPregoes(d, "2026-12-28", O.pregaoAnterior)}).celulas[0]; return [c.codigo, c.lugar, c.motivo]; };
  assert.deepEqual(lugar({data: null}), ["XPTO3", "sem_cotacao", "sem_cotacao"]);
  assert.deepEqual(lugar({data: null}, {data: "2026-12-28"}), ["XPTO4", "sem_teto", null]);
  assert.deepEqual(lugar({data: null}, {data: "2026-11-19"}), ["XPTO4", "sem_cotacao", "cotacao_atrasada"]);
});

test("setor desconhecido vai para fora do quadro; entradas inválidas são ignoradas", () => {
  const r = Q.posicionar([{ticker: "XPTO3", empresa: "X", setor: "Varejo"}, null, {ticker: "", setor: "Bancos"}, {ticker: "NOVA3", setor: "Bancos", preco: 1, data: "2026-12-11"}]);
  assert.deepEqual(r.foraDoQuadro.map(x => x.motivo), ["setor_desconhecido"]);
  assert.equal(r.celulas.length, 1); assert.equal(r.celulas[0].lugar, "sem_teto");
});

test("selos: um por critério, sem somar; limites do Monitor", () => {
  const p = {status_robusto: "abaixo_teto", nivel_alerta: "ok", liquidez_mil: 500};
  assert.deepEqual(Q.selos(p, {nota: 2}, 500), {T: "sim", A: "sim", L: "sim", Q: "sim", provisoria: false});
  const n = Q.selos({status_robusto: "acima_teto", nivel_alerta: "atencao", liquidez_mil: 499.9}, {nota: 1, nota_provisoria: true}, 500);
  assert.deepEqual(n, {T: "nao", A: "nao", L: "nao", Q: "nao", provisoria: true});
  const d = Q.selos({status_robusto: "abaixo_teto_conferir"}, null, 500);
  assert.deepEqual(d, {T: "sem_dado", A: "sem_dado", L: "sem_dado", Q: "sem_dado", provisoria: false});
  assert.equal(Q.selos(p, {nota: 3}, null).L, "sem_dado", "sem limite do método, L fica sem dado");
  assert.equal(PAINEL.metodo.liquidez_minima_mil, 500, "limite L lido do método do painel");
});

test("contarPregoes usa o calendário da B3", () => {
  assert.equal(Q.contarPregoes("2026-12-11", "2026-12-11", O.pregaoAnterior), 0);
  assert.equal(Q.contarPregoes("2026-12-10", "2026-12-11", O.pregaoAnterior), 1);
  assert.equal(Q.contarPregoes("2026-11-19", "2026-11-23", O.pregaoAnterior), 1, "20/11 é feriado e 21–22 fim de semana");
  assert.equal(Q.contarPregoes("x", "2026-12-11", O.pregaoAnterior), null);
});

test("anos com provento só nos anos completos (sem ano parcial nem ano corrente)", () => {
  const por = (t) => PAINEL.papeis.find(p => p.ticker === t);
  const ano = Number(O.dataPredominante(papeis()).slice(0, 4));
  /* conferidos à mão em 2026; uma empresa que sair do Monitor não derruba o teste */
  if (ano === 2026) for (const [t, quer] of [["AURE3", {n: 3, t: 3}], ["CXSE3", {n: 4, t: 4}], ["BRST3", null]]) if (por(t)) assert.deepEqual(Q.anosComProvento(por(t), ano), quer, t);
  for (const p of PAINEL.papeis) { const a = Q.anosComProvento(p, ano); if (a) { assert.ok(a.n <= a.t && a.t <= 5, p.ticker); assert.equal(a.t, p.anos_completos, p.ticker); } }
  const sint = {proventos_ano: {2020: 1, 2021: 0, 2022: 1, 2023: 1, 2024: 1, 2025: 1, 2026: 1}, anos_completos: 5};
  assert.deepEqual(Q.anosComProvento(sint, 2026), {n: 4, t: 5});
  assert.equal(Q.anosComProvento({...sint, anos_completos: 3}, 2026), null, "total diferente do painel vira sem dado");
  assert.equal(Q.anosComProvento({}, 2026), null); assert.equal(Q.anosComProvento(null, 2026), null);
});

test("legenda: toda linha, bloco, letra de controle, critério, motivo, alerta e situação do painel tem texto", () => {
  for (const s of Q.SETORES) assert.ok(LEG.setores[s.id], s.id);
  for (const l of Q.LINHAS) assert.ok(LEG.linhas[l], l);
  for (const b of Q.BLOCOS) assert.ok(LEG.blocos[b], b);
  for (const l of [...Object.values(Q.CONTROLES), "?"]) assert.ok(LEG.controles_letra[l], l);
  assert.equal(new Set(Object.values(Q.CONTROLES)).size, Object.keys(Q.CONTROLES).length, "letras de controle distintas");
  for (const k of ["T", "A", "L", "Q"]) assert.ok(LEG.criterios[k] && LEG.criterios[k].nome, k);
  for (const k of ["T", "L"]) for (const v of ["sim", "nao", "sem_dado"]) assert.ok(LEG.criterios[k][v], k + " " + v);
  for (const v of ["atencao", "grave", "ok", "sem_dado"]) { assert.ok(LEG.niveis_alerta[v], v); assert.ok(LEG.celula.alerta[v], v); }
  for (const m of ["sem_cotacao", "cotacao_atrasada"]) { assert.ok(LEG.bloco.motivos[m], m); assert.ok(LEG.bloco.curto[m], m); }
  for (const m of Object.keys(LEG.sem_teto_motivos)) assert.ok(LEG.bloco.curto[m], "motivo sem texto curto: " + m);
  for (const c of new Set(PAINEL.papeis.map(p => p.controle))) assert.ok(Object.hasOwn(Q.CONTROLES, c), "controle sem letra: " + c);
  for (const a of new Set(PAINEL.papeis.flatMap(p => p.alertas || []))) assert.ok(Object.hasOwn(LEG.alertas, a), "alerta sem texto: " + a);
  for (const t of new Set(PAINEL.papeis.filter(p => p.situacao_especial).map(p => p.situacao_especial.tipo))) assert.ok(Object.hasOwn(LEG.situacoes, t), "situação sem rótulo: " + t);
  for (const x of [LEG.chave.celula, ...LEG.treino.celulas]) assert.ok(!PAINEL.papeis.some(p => p.ticker === x.codigo), "o exemplo fictício coincide com um código real: " + x.codigo);
});

test("sequência de leitura: faixas na ordem de LINHAS e, dentro da faixa, a ordem de posicionar", () => {
  const r = posicionar(papeis());
  for (const s of r.setores) {
    const seq = Q.sequencia(r, s), pos = (c) => Q.LINHAS.indexOf(c.lugar);
    assert.equal(seq.length, r.linhas.reduce((a, l) => a + r.grade[s][l].length, 0));
    for (let i = 1; i < seq.length; i++) assert.ok(pos(seq[i - 1]) <= pos(seq[i]), s);
    assert.deepEqual(Q.sequenciaBloco(r, s).map(c => c.lugar), [...r.blocoAParte[s].sem_teto, ...r.blocoAParte[s].sem_cotacao].map(c => c.lugar));
  }
});

test("arranjo compacto: cabe na largura, comporta todas as células e é determinístico", () => {
  const r = posicionar(papeis()), ns = r.setores.map(s => Q.sequencia(r, s).length);
  for (const C of [1, 2, 3, 4, 6, 10, 14, 20, 40]) {
    const a = Q.arranjo(ns, C);
    a.colunas.forEach((c, i) => { assert.ok(c <= C, `C=${C}`); if (ns[i]) assert.ok(c >= 1 && Math.ceil(ns[i] / c) * c >= ns[i]); else assert.equal(c, 0); });
    assert.deepEqual(Q.arranjo(ns, C), a);
  }
  assert.deepEqual(Q.arranjo([12, 16, 4, 3, 2], 14).colunas, [4, 6, 2, 1, 1], "referência de 11/12/2026 numa tela de 14 células");
  assert.deepEqual(Q.arranjo([0, 0, 0, 0, 0], 5).colunas, [0, 0, 0, 0, 0]);
  assert.deepEqual(Q.arranjo([3], 0).colunas, [1], "largura inválida vira 1");
});

test("barrinha de calor: nível 1 a 5 só para margem negativa", () => {
  assert.equal(Q.nivelCalor(5), 0); assert.equal(Q.nivelCalor(0), 0); assert.equal(Q.nivelCalor(null), 0); assert.equal(Q.nivelCalor(NaN), 0);
  assert.equal(Q.nivelCalor(-0.1), 1); assert.equal(Q.nivelCalor(-9.99), 1); assert.equal(Q.nivelCalor(-10), 2); assert.equal(Q.nivelCalor(-29.9), 2);
  assert.equal(Q.nivelCalor(-30), 3); assert.equal(Q.nivelCalor(-60), 4); assert.equal(Q.nivelCalor(-99.9), 4); assert.equal(Q.nivelCalor(-100), 5); assert.equal(Q.nivelCalor(-601.6), 5);
  assert.deepEqual(Q.CORTES_CALOR, [10, 30, 60, 100]);
});

test("motivo do teto que não se aplica: mesma prioridade do Monitor, e todo motivo tem texto", () => {
  const m = (status_robusto, alertas) => Q.motivoSemTeto({status_robusto, alertas});
  assert.equal(m("nao_se_aplica", ["margem_extrema", "sem_negociacao", "situacao_especial"]), "situacao_especial");
  assert.equal(m("nao_se_aplica", ["margem_extrema", "sem_negociacao"]), "sem_negociacao");
  assert.equal(m("nao_se_aplica", ["extraordinario", "margem_extrema"]), "margem_extrema");
  assert.equal(m("nao_se_aplica", ["extraordinario"]), "outro"); assert.equal(m("nao_se_aplica"), "outro");
  assert.equal(m("sem_proventos", []), "sem_proventos"); assert.equal(m("historico_curto", []), "historico_curto");
  assert.equal(m("abaixo_teto", ["historico_curto"]), "historico_curto", "sem teto robusto por falta de anos completos"); assert.equal(Q.motivoSemTeto(null), "outro");
  const r = posicionar(papeis()), por = new Map(PAINEL.papeis.map(p => [p.ticker, p]));
  for (const s of r.setores) for (const c of r.blocoAParte[s].sem_teto) {
    const p = por.get(c.codigo), k = Q.motivoSemTeto(p);
    assert.notEqual(k, "outro", c.codigo + ": motivo não identificado"); assert.ok(LEG.sem_teto_motivos[k], k);
    /* O Monitor grava a frase dele em `motivo_sem_teto`: o motivo daqui tem de ser o mesmo. */
    /* Na margem extrema valem as duas formas da frase: a de antes e a de depois da PR #129, que tirou "implausivelmente". */
    const marca = {situacao_especial: /situação especial/, sem_negociacao: /quase não é negociado/, margem_extrema: /implausivelmente|longe demais/}[k];
    if (p.motivo_sem_teto) assert.match(p.motivo_sem_teto, marca, c.codigo); else assert.equal(marca, undefined, c.codigo);
  }
  assert.ok(LEG.sem_teto_motivos.outro);
});
