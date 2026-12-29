// A ficha do Monitor BESST explica de onde sai a média robusta. A explicação tem de refazer a conta em todos os papéis:
// tirando os anos citados e, do que resta, o maior e o menor, a média precisa dar o número que a página mostra.
// Rodar: node --test tests/monitor_ficha.test.js
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");

const raiz = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(raiz, "carteiras/monitor-besst/index.html"), "utf8");
const painel = JSON.parse(fs.readFileSync(path.join(raiz, "dados/besst/painel.json"), "utf8"));
const semAnos = new Function("esc", html.match(/function semAnos\(p\)\{[\s\S]*?\n\}/)[0] + "\nreturn semAnos;")(String);
const ref = Number(painel.pregao_referencia.slice(0, 4));

test("a explicação da média robusta refaz a média, papel a papel", () => {
  let conferidos = 0, comAnosCitados = 0;
  for (const p of painel.papeis.filter(p => p.dpa_robusto != null)) {
    const txt = semAnos(p), fora = txt.match(/20\d\d/g) || [];
    const resto = Object.entries(p.proventos_ano).filter(([a]) => a >= ref - 5 && a < ref && !fora.includes(a)).map(([, v]) => v).sort((a, b) => a - b);
    assert.ok(resto.length >= 3 && /o maior e o menor ano/.test(txt), `${p.ticker}: ${txt}`);
    const meio = resto.slice(1, -1), media = meio.reduce((s, v) => s + v, 0) / meio.length;
    assert.ok(Math.abs(media - p.dpa_robusto) < 0.0002, `${p.ticker}: "${txt}" dá ${media}, e a página mostra ${p.dpa_robusto}`);
    conferidos++; comAnosCitados += fora.length > 0;
  }
  assert.ok(conferidos > 60 && comAnosCitados > 5, `${conferidos} papéis, ${comAnosCitados} com anos citados`);
});

test("a data da cotação é a do último dia com negócio; sem nenhum, a ficha diz isso e não inventa data", () => {
  const dbr = html.match(/const dbr=.*/)[0], corpo = html.match(/function dataCotacao\(p\)\{[\s\S]*?\n\}/);
  assert.ok(corpo, "função dataCotacao na página"); assert.ok(html.includes("Data da cotação na fonte: ${dataCotacao(p)}."));
  const data = new Function(`${dbr}\n${corpo[0]}\nreturn dataCotacao;`)();
  assert.equal(data({preco: 1.89, data: "2026-11-19", status: "nao_se_aplica"}), "19/11/2026, último dia com negócio");
  assert.match(data({preco: 5.01, data: null, status: "nao_se_aplica"}), /^não há; .*nenhum dia com negócio$/);
  assert.equal(data({status: "sem_cotacao"}), "sem cotação");
  for (const p of painel.papeis) assert.doesNotMatch(data(p), /undefined|null|–|NaN/, p.ticker);
  /* A coleta não aceita mais o preço repetido com data nova: a explicação do preço não pode dizer que isso acontece. */
  const preco = html.match(/preco:\["Preço","([^"]+)"\]/)[1]; assert.doesNotMatch(preco, /data nova/); assert.match(preco, /último dia em que houve negócio/);
});

test("a legenda do gráfico e o resumo usam a mesma explicação", () => {
  assert.equal(html.match(/\$\{semAnos\(p\)/g).length, 3);
});
