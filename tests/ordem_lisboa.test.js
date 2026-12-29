// Testes da ordem de leitura do Cotações Dividendos Lisboa.
// Rodar com: node --test tests/ordem_lisboa.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const O = require("../carteiras/cotacoes-dividendos-lisboa/ordem.js");

const RAIZ = path.join(__dirname, "..");
const painel = JSON.parse(fs.readFileSync(path.join(RAIZ, "dados/portugal/painel.json"), "utf8"));
const conj = JSON.parse(fs.readFileSync(path.join(RAIZ, "carteiras/cotacoes-dividendos-lisboa/conjuntos.json"), "utf8"));

const base = (over) => Object.assign({papel: "XXX", grupo: "nucleo", preco: 10, dgi: {selo: "CRESCIMENTO SÓLIDO"}, liquidez_mediana_12m_eur: 1e6, data_preco: "2026-11-20", alertas: []}, over);

test("painel real valida e tem 30 linhas, 16 no núcleo", () => {
  const v = O.validar(painel);
  assert.equal(v.ok, true);
  assert.equal(v.linhas.length, 30);
  assert.equal(v.linhas.filter(l => l.grupo === "nucleo").length, 16);
});

const selo = (nome) => ({dgi: {selo: nome}});

test("cada selo da Skill tem o seu grupo", () => {
  for (const [nome, chave] of Object.entries(O.SELOS)) assert.deepEqual(O.classificar(base(selo(nome))), {grupo: chave, motivo: null});
});

test("sem preço ou sem análise fica fora, com motivo", () => {
  assert.equal(O.classificar(base({preco: null})).motivo, "sem_cotacao");
  assert.equal(O.classificar(base({dgi: null})).motivo, "sem_analise");
});

test("ordem: por selo, depois por liquidez decrescente e ticker", () => {
  const linhas = [
    base({papel: "B", ...selo("RISCO DE CORTE"), liquidez_mediana_12m_eur: 5e6}),
    base({papel: "A", ...selo("ARISTOCRATA DE ELITE"), liquidez_mediana_12m_eur: 1e6}),
    base({papel: "C", liquidez_mediana_12m_eur: 3e6}),
    base({papel: "D", liquidez_mediana_12m_eur: 3e6}),
  ];
  const r = O.ordenar(linhas, "nucleo");
  assert.deepEqual(r.principal.map(i => i.l.papel), ["A", "C", "D", "B"]);
});

test("grupo: só o grupo pedido entra na lista principal", () => {
  const r = O.ordenar(O.validar(painel).linhas, "observacao");
  assert.ok(r.principal.concat(r.fora).every(i => i.l.grupo === "observacao"));
  assert.equal(r.principal.length + r.fora.length, 14);
});

test("alfabética ordena por papel sem depender da ordem de entrada", () => {
  const itens = [{l: {papel: "ZZZ"}}, {l: {papel: "AAA"}}];
  assert.deepEqual(O.alfabetica(itens).map(i => i.l.papel), ["AAA", "ZZZ"]);
});

test("modo Iniciante corta em 6 e páginas do Avançado têm até 8", () => {
  assert.equal(O.iniciante(new Array(16).fill(0), 6).length, 6);
  assert.deepEqual(O.paginas(new Array(17).fill(0), 8).map(p => p.length), [8, 8, 1]);
});

test("validar descarta linha sem papel ou grupo inválido", () => {
  const v = O.validar({linhas: [{papel: "", grupo: "nucleo"}, {papel: "X", grupo: "outro"}, {papel: "Y", grupo: "nucleo"}]});
  assert.equal(v.linhas.length, 1);
  assert.equal(O.validar({}).ok, false);
});

test("data predominante e defasados com o painel real", () => {
  // o painel real muda a cada coleta: a data esperada sai dele, não fica escrita no teste
  const contagem = {};
  for (const l of painel.linhas) if (l.data_preco) contagem[l.data_preco] = (contagem[l.data_preco] || 0) + 1;
  const d = O.dataPredominante(painel.linhas);
  assert.equal(contagem[d], Math.max(...Object.values(contagem)));
  assert.ok(d <= painel.fecho_esperado);
  assert.ok(O.defasados(painel.linhas, painel.fecho_esperado) >= 0);
  assert.equal(O.defasados([base({data_preco: "2026-11-18"})], "2026-11-20"), 1);
});

test("textos: grupos e motivos definidos na configuração", () => {
  assert.deepEqual(conj.grupos.map(g => g.id), ["nucleo", "observacao"]);
  for (const m of ["sem_cotacao", "sem_analise", "outro"]) assert.ok(conj.motivos_fora[m], m);
  assert.equal(conj.tradingview.prefixo, "EURONEXT:");
});

test("símbolos aprovados existem no painel", () => {
  const papeis = new Set(painel.linhas.map(l => l.papel));
  for (const s of conj.matriz_teste.simbolos_aprovados) assert.ok(papeis.has(s), s);
});
