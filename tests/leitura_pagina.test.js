// Executa a página Mapa de Leitura em jsdom, com fetch simulado.
// Rodar: npm i --no-save jsdom@26.1.0 && node --test tests/leitura_pagina.test.js
// No CI (variável CI definida), a falta do jsdom é ERRO, não pulo silencioso.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
let JSDOM, VirtualConsole;
try { ({JSDOM, VirtualConsole} = require("jsdom")); } catch (e) {
  if (process.env.CI) { console.error("jsdom ausente no CI: instale antes de rodar"); process.exit(1); }
  console.log("jsdom ausente: teste ignorado (fora do CI)"); process.exit(0);
}
const R = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(R, "monitor/leitura/index.html"), "utf8");
const calculos = fs.readFileSync(path.join(R, "monitor/mercados/calculos.js"), "utf8");
const AGORA = Date.parse("2026-12-14T15:00:00Z"), DIA = 864e5;
const dia = (k) => new Date(Date.parse("2026-12-13") - k * DIA).toISOString().slice(0, 10);

// 60 dias: fecha em 100, 101, … 159
const fechamentos = Array.from({length: 60}, (_, i) => [dia(59 - i), 100 + i, 5]);
const precos = (extra = {}) => ({ativos: {btcusd: {preco: 160, hora: "2026-12-14T14:00:00Z", situacao_dado: "ok", fechamentos, ...extra}}});
const indicadores = Object.fromEntries(["mm50", "mm200", "rsi14"].map(k => [k, fechamentos.map(() => 120)]));
const leitura = (m = {}) => ({gerado_em: "2026-12-14T01:00:00Z", ativos: [{id: "btcusd", estado: "Alta alinhada", texto: "t", tom: "alta",
  direcao: 1, prazos: {mes: "alta", semana: "alta", dia: "alta"}, nivel_anula: 144, tipo_nivel: "anula", oscilacao_pct: 2,
  data_candle: "2026-12-13", estado_desde: "2026-12-01", situacao_dado: "ok", ...m}]});
const mercados = (m = {}) => ({series: {
  btc_media_200s: {status: "ok", pontos: [[dia(7), 70], [dia(0), 80]]},
  btc_realizado: {status: "ok", pontos: [[dia(7), 90], [dia(0), 100]], mvrv_ultimo: 1.6, mvrv_data: dia(1),
    licenca: "CC BY-NC 4.0", licenca_url: "https://x.test/l", url_fonte: "https://x.test/f", ...m}}});

async function abrir({l = leitura(), p = precos(), m = mercados(), modo = "iniciante", semCalculos = false} = {}) {
  const erros = [], vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { if (!/getContext|Could not load/.test(e.message)) erros.push(e.message); });
  const dom = new JSDOM(html, {url: `https://x.test/monitor/leitura/?ativo=btcusd&modo=${modo}`, runScripts: "dangerously", virtualConsole: vc,
    beforeParse(w) {
      const Dt = w.Date; w.Date = class extends Dt { constructor(...a) { super(...(a.length ? a : [AGORA])); } static now() { return AGORA; } };
      w.fetch = (u) => {
        const corpo = u.includes("leitura.json") ? l : u.includes("precos.json") ? p : m;
        if (corpo === "erro") return Promise.reject(new Error("rede"));
        return Promise.resolve(corpo ? {ok: true, status: 200, json: () => Promise.resolve(JSON.parse(JSON.stringify(corpo)))} : {ok: false, status: 404});
      };
      w.matchMedia = () => ({matches: false});
      w.HTMLCanvasElement.prototype.getContext = () => null;
      if (!semCalculos) w.eval(calculos);
    }});
  await new Promise(r => setTimeout(r, 100));
  const d = dom.window.document;
  const texto = (id) => d.getElementById(id).textContent;
  return {w: dom.window, d, texto, erros};
}

test("cartão: estado, nível, distância, datas separadas e fechamento do Bitcoin", async () => {
  const {texto, erros} = await abrir();
  const c = texto("cartao");
  for (const t of ["leitura do fechamento de 13/12/2026", "Último preço coletado: 160, em 14/12", "00h UTC (21h de Brasília)",
    "“Alinhada”", "Prazo maior = mês e semana vistos juntos", "Nível da leitura: 144", "O nível está 10,0% abaixo do último preço coletado",
    "Oscilação típica: 2,00%", "da mínima à máxima"]) assert.ok(c.includes(t), t);
  assert.ok(!c.includes("Leitura antiga"));
  assert.deepEqual(erros, []);
});

test("cartão: referência, estado em teste, sem nível e leitura atrasada", async () => {
  let o = await abrir({l: leitura({estado: "Baixa em teste", direcao: -1, nivel_anula: 200, tipo_nivel: "referencia"})});
  assert.match(o.texto("cartao"), /já foi ultrapassado e este é o seguinte/);
  assert.match(o.texto("cartao"), /Não é o selo “Em teste” do painel/);
  assert.match(o.texto("cartao"), /25,0% acima do último preço coletado/);
  o = await abrir({l: leitura({nivel_anula: null, tipo_nivel: null, data_candle: "2026-12-11"})});
  assert.ok(o.texto("cartao").includes("Esta leitura não tem um nível a acompanhar. Isso não indica segurança nem risco."));
  assert.match(o.texto("cartao"), /Leitura antiga/);
});

test("quadro: cálculos dos preços e dados de prazo longo com atribuição", async () => {
  const {texto, d, erros} = await abrir();
  const q = texto("quadro");
  for (const t of ["não faz parte da leitura", "+23,3%", "159 (13/12/2026)", "100 (15/10/2026)", "no maior",
    "US$ 80", "US$ 100", "1,60", "Coin Metrics", "CC BY-NC 4.0"]) assert.ok(q.includes(t), t);
  assert.ok(d.querySelector('a[href="../mercados/?conjunto=bitcoin-ciclos"]'));
  assert.deepEqual(erros, []);
});

test("sem mercados.json, com erro de rede, sem calculos.js ou com dado velho, o cartão não muda", async () => {
  const base = (await abrir()).texto("cartao");
  for (const op of [{m: null}, {m: "erro"}, {m: {series: {btc_realizado: 7}}}, {semCalculos: true}]) {
    const o = await abrir(op);
    assert.equal(o.texto("cartao"), base);
    assert.match(o.texto("quadro"), /indisponíve/);
    assert.match(o.texto("quadro"), /Variação em 30 dias/);
    assert.deepEqual(o.erros, []);
  }
  const velho = await abrir({m: mercados({mvrv_data: dia(30)})});
  assert.match(velho.texto("quadro"), /indisponível ou desatualizado/);
  assert.ok(!velho.texto("quadro").includes("1,60"));
});

test("precos.json sem as séries novas: gráfico funciona e controles ficam desligados", async () => {
  const {d, texto, erros} = await abrir({modo: "avancado"});
  assert.equal(d.querySelectorAll("#grafico canvas").length, 1);
  assert.equal(d.querySelectorAll(".ind input:disabled").length, 3);
  assert.match(texto("grafico"), /próxima coleta/);
  assert.match(texto("grafico"), /Linhas cinza: só régua de preço/);
  assert.match(texto("grafico"), /não representa todo o mercado/);
  assert.deepEqual(erros, []);
});

test("indicadores: só no Avançado, desligados por padrão; setas mostram data e fechamento", async () => {
  assert.equal((await abrir({p: precos({indicadores})})).d.querySelector(".ind"), null);
  const {d, w, texto} = await abrir({p: precos({indicadores}), modo: "avancado"});
  const caixas = [...d.querySelectorAll(".ind input")];
  assert.deepEqual(caixas.map(c => [c.checked, c.disabled]), [[false, false], [false, false], [false, false]]);
  assert.match(texto("grafico"), /Não fazem parte da leitura/);
  caixas[0].click();
  assert.match(texto("grafico"), /média móvel de 50 dias/);
  const cv = d.querySelector("canvas"), tecla = (key) => cv.dispatchEvent(new w.KeyboardEvent("keydown", {key, bubbles: true}));
  tecla("ArrowLeft"); tecla("ArrowLeft");
  assert.match(texto("leitor"), /12\/12\/2026 · fechamento 158 · Média de 50 dias: 120/);
});

test("cartões recolhíveis: três abertos no Iniciante, nenhum no Avançado", async () => {
  const abertos = async (modo) => [...(await abrir({modo})).d.querySelectorAll(".cartoes details")].filter(x => x.open).map(x => x.id);
  assert.deepEqual(await abertos("iniciante"), ["c-ler", "c-nivel", "c-nao"]);
  assert.deepEqual(await abertos("avancado"), []);
});
