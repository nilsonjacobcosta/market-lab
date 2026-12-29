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

test("a legenda do gráfico e o resumo usam a mesma explicação", () => {
  assert.equal(html.match(/\$\{semAnos\(p\)/g).length, 3);
});

test("sem nota, a ficha não fala em nota provisória", () => {
  const nomes = ["QUAL", "esc", "fmt", "brl", "dbr", "SEM", "SEMP", "payTxt", "qPill", "NOTA_EMP"], txt = String;
  const qualBox = new Function(...nomes, html.match(/function qualBox\(p\)\{[\s\S]*?\n\}/)[0] + "\nreturn qualBox;")(true, txt, txt, txt, txt, {}, {}, txt, () => "NOTA", {});
  const ficha = (nota) => qualBox({ticker: "XXXX3", setor: "Seguros", _f: {nota, nota_provisoria: true, motivo_sem_nota: "faltam indicadores", flags: ["verificar:variacao_lucro=-195%"]}});
  assert.match(ficha(null), /Sem nota:<\/b> faltam indicadores\./); assert.match(ficha(null), /O lucro acumulado mudou -195%/); assert.doesNotMatch(ficha(null), /provisória/);
  assert.match(ficha(2), /não recorrente\. A nota é provisória\./); assert.doesNotMatch(ficha(2), /Sem nota/);
});
