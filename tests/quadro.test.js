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
/* Assinatura só da POSIÇÃO: coluna, linha ou bloco, ordem e código exibido. */
function assinatura(r) {
  const g = r.setores.map(s => r.linhas.map(l => `${s}|${l}|${r.grade[s][l].map(c => c.codigo).join(",")}`).join(";")).join("\n");
  const b = r.setores.map(s => `${s}|bloco|${r.blocoAParte[s].map(c => c.codigo + ":" + c.bloco).join(",")}`).join("\n");
  return g + "\n" + b;
}
function sorteado(arr, semente) { let x = semente; const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { x = (x * 1103515245 + 12345) % 2147483648; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

test("contrato com ordem.js da página irmã (dependência declarada)", () => {
  for (const f of ["validar", "dataPredominante", "situacao", "pregaoAnterior"]) assert.equal(typeof O[f], "function", f);
  assert.ok(Number.isInteger(O.ATRASO_MAX_PREGOES));
  assert.equal(O.validar({papeis: [{ticker: "A", setor: "Bancos"}]}).ok, true);
  assert.equal(O.validar(null).ok, false);
});

test("painel real: cada empresa exatamente uma vez; classes somam todos os papéis", () => {
  const ps = papeis(), r = posicionar(ps);
  const empresas = new Set(ps.map(p => (p.empresa || p.ticker).trim()));
  assert.equal(r.celulas.length, empresas.size);
  assert.equal(new Set(r.celulas.map(c => c.empresa)).size, r.celulas.length);
  const naGrade = r.setores.flatMap(s => r.linhas.flatMap(l => r.grade[s][l])), noBloco = r.setores.flatMap(s => r.blocoAParte[s]);
  assert.equal(naGrade.length + noBloco.length, r.celulas.length);
  const classes = r.celulas.flatMap(c => c.classes);
  assert.equal(classes.length + r.foraDoQuadro.length, ps.length);
  assert.equal(new Set(classes).size, classes.length);
  for (const c of r.celulas) assert.ok(c.classes.includes(c.codigo));
});

test("painel real: valores de referência de 11/12/2026 (82 empresas, 63 na grade, 19 no bloco)", (t) => {
  if (PAINEL.pregao_referencia !== "2026-12-11") return t.skip("painel de outra data: contagens mudam");
  const r = posicionar(papeis()), bloco = r.setores.flatMap(s => r.blocoAParte[s]);
  assert.equal(r.celulas.length, 82); assert.equal(bloco.length, 19);
  const oi = r.celulas.find(c => c.empresa === "Oi"); assert.equal(oi.bloco, "cotacao_atrasada"); assert.equal(oi.codigo, "OIBR3");
});

test("embaralhar a entrada não muda a posição (20 sementes)", () => {
  const ps = papeis(), base = assinatura(posicionar(ps));
  for (let s = 1; s <= 20; s++) assert.equal(assinatura(posicionar(sorteado(ps, s))), base, "semente " + s);
});

test("ordem alfabética dentro de cada casa e linhas em ordem alfabética do rótulo", () => {
  const r = posicionar(papeis());
  for (const s of r.setores) {
    for (const l of r.linhas) { const c = r.grade[s][l].map(x => x.codigo); assert.deepEqual(c, c.slice().sort()); }
    const b = r.blocoAParte[s].map(x => x.codigo); assert.deepEqual(b, b.slice().sort());
  }
  const rot = Q.CONTROLES.map(c => LEG.controles[c]);
  assert.deepEqual(rot, rot.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  assert.deepEqual(Q.SETORES.map(s => s.letra).join(""), "BESST");
});

test("mutação: teto, margem, status, DY, nível de alerta, proventos e nota não mudam a posição", () => {
  const ps = papeis(), base = assinatura(posicionar(ps));
  const m = clone(ps);
  m.forEach((p, i) => {
    for (const k of Object.keys(p)) if (!Q.CAMPOS_POSICAO.includes(k)) delete p[k];
    Object.assign(p, {status: "acima_teto", status_robusto: i % 2 ? "abaixo_teto" : "nao_se_aplica", margem: 99, margem_robusta: -99,
      preco_teto: 1, preco_teto_robusto: 1e6, dy_medio: 50, dy_12m: 0, nivel_alerta: i % 3 ? "grave" : "ok", anos_com_provento: i % 6,
      alertas: ["sem_negociacao"], nota: 3, tendencia: -80, situacao_especial: i % 4 ? {tipo: "falencia"} : undefined});
  });
  assert.equal(assinatura(posicionar(m)), base);
});

test("o código-fonte da posição não lê campos fora da lista permitida", () => {
  /* Todo o arquivo, menos a função de texto anosComProvento (que não entra na posição): pega também helpers novos. */
  const todo = fs.readFileSync(path.join(R, "carteiras/besst-quadro/quadro.js"), "utf8");
  const src = todo.replace(Q.anosComProvento.toString(), "").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const proibido of ["status", "margem", "preco_teto", "dy_", "nivel_alerta", "nota", "anos_com_provento", "alertas", "situacao_especial", "document", "window", "Date", "localeCompare", "Math.random"]) {
    assert.ok(!src.includes(proibido), proibido);
  }
});

test("classe exibida: maior liquidez; empate e liquidez zero pelo código; agrupa por empresa", () => {
  const base = {setor: "Energia", controle: "privada", data: "2026-12-11", preco: 10};
  const r = Q.posicionar([
    {...base, ticker: "ZZZZ4", empresa: "Alfa", liquidez_mil: 900}, {...base, ticker: "AAAA3", empresa: "Alfa", liquidez_mil: 100},
    {...base, ticker: "CEED4", empresa: "Beta", liquidez_mil: 0}, {...base, ticker: "CEED3", empresa: "Beta", liquidez_mil: 0},
    {...base, ticker: "BRIT3", empresa: "Gama", liquidez_mil: 5}, {...base, ticker: "BRST3", empresa: "Gama", liquidez_mil: null},
  ]);
  const por = (e) => r.celulas.find(c => c.empresa === e);
  assert.equal(por("Alfa").codigo, "ZZZZ4"); assert.equal(por("Beta").codigo, "CEED3"); assert.equal(por("Gama").codigo, "BRIT3");
  assert.deepEqual(por("Gama").classes, ["BRIT3", "BRST3"]);
});

test("bloco à parte: sem cotação e cotação atrasada; atrasada perde para classe em dia", () => {
  const b = {setor: "Telecomunicações", controle: "privada", liquidez_mil: 1};
  const atraso = (d) => (d === "2026-09-28" ? 50 : 0);
  const r = Q.posicionar([
    {...b, ticker: "SEMC3", empresa: "Sem"}, {...b, ticker: "VELH3", empresa: "Velha", preco: 1, data: "2026-09-28"},
    {...b, ticker: "MIST3", empresa: "Mista", preco: 1, data: "2026-09-28", liquidez_mil: 999}, {...b, ticker: "MIST4", empresa: "Mista", preco: 1, data: "2026-12-11"},
  ], {atraso, limiteAtraso: 5});
  const por = (e) => r.celulas.find(c => c.empresa === e);
  assert.equal(por("Sem").bloco, "sem_cotacao"); assert.equal(por("Velha").bloco, "cotacao_atrasada");
  assert.equal(por("Mista").bloco, null); assert.equal(por("Mista").codigo, "MIST4");
});

test("setor desconhecido vai para fora do quadro; controle desconhecido vira linha 'a conferir'", () => {
  const r = Q.posicionar([
    {ticker: "XPTO3", empresa: "X", setor: "Varejo", controle: "privada"},
    {ticker: "NOVA3", empresa: "Nova", setor: "Bancos", controle: "cooperativa", preco: 1, data: "2026-12-11"},
    null, {ticker: "", setor: "Bancos"},
  ]);
  assert.deepEqual(r.foraDoQuadro.map(x => x.motivo), ["setor_desconhecido"]);
  assert.ok(r.linhas.includes(Q.A_CONFERIR)); assert.equal(r.grade.bancos[Q.A_CONFERIR][0].codigo, "NOVA3");
  assert.ok(Object.hasOwn(LEG.controles, Q.A_CONFERIR));
});

test("contarPregoes usa o calendário da B3", () => {
  assert.equal(Q.contarPregoes("2026-12-11", "2026-12-11", O.pregaoAnterior), 0);
  assert.equal(Q.contarPregoes("2026-12-10", "2026-12-11", O.pregaoAnterior), 1);
  assert.equal(Q.contarPregoes("2026-11-19", "2026-11-23", O.pregaoAnterior), 1, "20/11 é feriado e 21–22 fim de semana");
  assert.equal(Q.contarPregoes("x", "2026-12-11", O.pregaoAnterior), null);
});

test("legenda: todo setor, controle, motivo de bloco e alerta do painel tem rótulo", () => {
  for (const s of Q.SETORES) assert.ok(LEG.setores[s.id], s.id);
  for (const c of Q.CONTROLES) assert.ok(LEG.controles[c], c);
  for (const m of ["sem_cotacao", "cotacao_atrasada"]) assert.ok(LEG.bloco.motivos[m], m);
  for (const a of new Set(PAINEL.papeis.flatMap(p => p.alertas || []))) assert.ok(Object.hasOwn(LEG.alertas_iniciante, a), "alerta sem texto: " + a);
  for (const t of new Set(PAINEL.papeis.filter(p => p.situacao_especial).map(p => p.situacao_especial.tipo))) assert.ok(Object.hasOwn(LEG.situacoes, t), "situação sem rótulo: " + t);
  assert.ok(!PAINEL.papeis.some(p => p.ticker === LEG.elemento_chave.codigo), "o exemplo fictício coincide com um código real");
});

test("anos com provento só nos anos completos (sem ano parcial nem ano corrente)", () => {
  const por = (t) => PAINEL.papeis.find(p => p.ticker === t);
  const ano = Number(O.dataPredominante(papeis()).slice(0, 4));
  if (ano === 2026) {
    assert.deepEqual(Q.anosComProvento(por("AURE3"), ano), {n: 3, t: 3});
    assert.deepEqual(Q.anosComProvento(por("CXSE3"), ano), {n: 4, t: 4});
    assert.equal(Q.anosComProvento(por("BRST3"), ano), null);
  }
  for (const p of PAINEL.papeis) { const a = Q.anosComProvento(p, ano); if (a) { assert.ok(a.n <= a.t && a.t <= 5, p.ticker); assert.equal(a.t, p.anos_completos, p.ticker); } }
  const sint = {proventos_ano: {2020: 1, 2021: 0, 2022: 1, 2023: 1, 2024: 1, 2025: 1, 2026: 1}, anos_completos: 5};
  assert.deepEqual(Q.anosComProvento(sint, 2026), {n: 4, t: 5});
  assert.equal(Q.anosComProvento({...sint, anos_completos: 3}, 2026), null, "total diferente do painel vira sem dado");
  assert.equal(Q.anosComProvento({}, 2026), null); assert.equal(Q.anosComProvento(null, 2026), null);
  assert.deepEqual(Q.anosComProvento({proventos_ano: {2022: 1, 2023: 1, 2024: 0, 2025: 1}, ano_parcial_excluido: 2022, anos_completos: 3}, 2026), {n: 2, t: 3});
});
