// Executa as três páginas Price Action em jsdom (sem layout e sem canvas real: canvas falso que registra fillText).
// Rodar: npm i --no-save jsdom@26.1.0 && node --test tests/paineis.jsdom.test.js
// jsdom ausente = FALHA (não "ignorado").
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const {JSDOM, VirtualConsole} = require("jsdom");
const R = path.join(__dirname, "..");
const PAG = {
  forex: {dir: "forex-price-action", padrao: "usdbrl"},
  besst: {dir: "besst-price-action", padrao: "ABCB4"},
  lisboa: {dir: "lisboa-price-action", padrao: "ALTR"},
};
const ler = (pg, n) => fs.readFileSync(path.join(R, "monitor", PAG[pg].dir, n), "utf8");
const amostra = pg => {
  const d = path.join(R, "monitor", PAG[pg].dir, "_amostra");
  return Object.fromEntries(fs.readdirSync(d).map(f => [f, JSON.parse(fs.readFileSync(path.join(d, f), "utf8"))]));
};
const clone = o => JSON.parse(JSON.stringify(o));
const esperar = (ms = 40) => new Promise(r => setTimeout(r, ms));
const num = t => parseFloat(t.replace(/\./g, "").replace(",", "."));
const iso = ms => new Date(ms).toISOString().slice(0, 10);
const dd = t => Date.parse(t + "T00:00:00Z");

function ctxFalso(reg) {
  const est = {textAlign: "left", font: ""};
  return new Proxy(est, {
    get(t, k) {
      if (k === "measureText") return s => ({width: String(s).length * 6});
      if (k === "fillText" || k === "strokeText") return (s, x, y) => reg.push({t: String(s), x, y, al: t.textAlign, k});
      if (k === "clearRect") return () => { reg.limpou = (reg.limpou || 0) + 1; };
      if (k in t) return t[k];
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}

const abertas = [];
async function abrir(pg, o = {}) {
  const html = ler(pg, "index.html");
  let files = Object.assign({}, amostra(pg), o.arquivos || {});
  if (o.real) { // saída REAL do coletor: indice.json + um arquivo de ativo real servido para qualquer ativo com `arquivo`
    const base = {"indice.json": o.real.indice, "_ativo": o.real.ativo};
    files = new Proxy(base, {get: (t, k) => (k in t ? t[k] : (o.arquivos && k in o.arquivos ? o.arquivos[k] : t._ativo))});
  }
  if (o.indice !== undefined) files["indice.json"] = o.indice;
  const erros = [], reg = [], buscas = [], vc = new VirtualConsole();
  vc.on("jsdomError", e => erros.push(String(e.message)));
  const dom = new JSDOM(html, {
    url: "http://127.0.0.1/monitor/" + PAG[pg].dir + "/" + (o.hash ? "#" + o.hash : ""),
    runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      const ctx = ctxFalso(reg);
      w.HTMLCanvasElement.prototype.getContext = function () { return ctx; };
      Object.defineProperty(w.HTMLElement.prototype, "clientWidth", {get() { return this.id === "g" ? (o.W || 328) : 0; }, configurable: true});
      Object.defineProperty(w.HTMLElement.prototype, "clientHeight", {get() { return this.id === "g" ? 300 : 0; }, configurable: true});
      if (o.storageBloqueado) Object.defineProperty(w, "localStorage", {get() { throw new Error("armazenamento bloqueado"); }, configurable: true});
      else if (o.storage) for (const [k, v] of Object.entries(o.storage)) w.localStorage.setItem(k, v);
      w.fetch = url => {
        const n = String(url).replace(/^.*\//, "");
        buscas.push(n);
        const v = files[n];
        return Promise.resolve(v).then(x => {
          if (x === "erro") throw new Error("falha de rede");
          if (x === undefined || x === null) return {ok: false, status: 404, json: async () => { throw new Error("404"); }};
          return {ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(x))};
        });
      };
      // jsdom não executa <script src> inserido pela página: carrega o arquivo à mão (ou simula a falha)
      w.HTMLHeadElement.prototype.append = function (...ns) {
        for (const s of ns) {
          if (s && s.tagName === "SCRIPT") {
            const n = s.getAttribute("src");
            setTimeout(() => {
              if (o["sem_" + n]) { if (s.onerror) s.onerror(new w.Event("error")); return; }
              try { w.eval(fs.readFileSync(path.join(R, "monitor", PAG[pg].dir, n), "utf8")); } catch (e) { erros.push(String(e && e.stack || e)); }
              if (s.onload) s.onload();
            }, 0);
          } else this.appendChild(s);
        }
      };
    },
  });
  const w = dom.window, d = w.document;
  abertas.push(w);
  const H = {w, d, reg, erros, buscas, $: id => d.getElementById(id), PA: () => w.PA, PAS: () => w.PAS};
  H.mudar = (el, v) => { el.value = v; el.dispatchEvent(new w.Event("change", {bubbles: true})); };
  H.ponteiro = (x, y) => { const ev = new w.Event("pointermove"); ev.clientX = x; ev.clientY = y; H.$("g").dispatchEvent(ev); };
  H.opcoes = () => [...H.$("atv").options];
  H.digitar = v => { const q = H.$("bq"); q.value = v; q.dispatchEvent(new w.Event("input", {bubbles: true})); };
  H.enter = () => H.$("bq").dispatchEvent(new w.KeyboardEvent("keydown", {key: "Enter", bubbles: true, cancelable: true}));
  H.espera = async (cond, ms = 2000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (cond()) return; await esperar(10); } throw new Error("tempo esgotado"); };
  H.pronto = () => H.espera(() => w.PA && w.PA.B && w.PA.A);
  if (!o.semEspera) await H.pronto().catch(() => {});
  await esperar(20);
  return H;
}
test.after(() => abertas.forEach(w => { try { w.close(); } catch (e) { /* já fechada */ } }));

// índice com muitos itens (a amostra tem poucos): clones apontam para arquivos reais da amostra
function indiceGrande(pg, n, desabilitados = []) {
  const ix = clone(amostra(pg)["indice.json"]), base = Object.values(ix.ativos).find(a => a.status === "ok" && a.arquivo);
  const chaves = [];
  for (let i = 1; i <= n; i++) {
    const k = "T" + String(i).padStart(2, "0");
    ix.ativos[k] = Object.assign(clone(base), {rotulo: k, setor: i % 2 ? "Energia" : "Bancos"});
    if (desabilitados.includes(k)) ix.ativos[k].status = "sem_dados";
    chaves.push(k);
  }
  const C = ix.listas.find(l => l.id === "C");
  C.grupos = [{rotulo: "Energia", ativos: chaves.filter((_, i) => i % 2 === 0)}, {rotulo: "Bancos", ativos: chaves.filter((_, i) => i % 2)}];
  return ix;
}

test("carrega as três páginas sem erro e com título, h1 e aria-label do ativo", async () => {
  for (const pg of Object.keys(PAG)) {
    const h = await abrir(pg);
    assert.deepEqual(h.erros, [], pg);
    const a = h.PA().A;
    assert.equal(h.d.title, "Price Action — " + a.rotulo + " · market-lab");
    assert.equal(h.$("tit").textContent, a.rotulo + " · price action");
    assert.match(h.$("g").getAttribute("aria-label"), new RegExp("^Gráfico de velas de " + a.rotulo.replace("/", "\\/") + ", prazo diário\\. O preço está em"));
    assert.equal(h.$("amostra").hidden, false);
    assert.equal(h.PAS().cur(), PAG[pg].padrao, pg);
    assert.doesNotMatch(h.d.body.textContent, /Bitcoin|US\$|\(UTC\)|em UTC/);
  }
});

test("fmt por casas no eixo, na mira e no último fechamento (4 e 2 casas)", async () => {
  const h4 = await abrir("forex", {hash: "usdbrl"});
  assert.match(h4.$("ult").textContent, /BRL 5,4321 · 18\/12\/2026$/);
  const eixo4 = h4.reg.filter(r => r.al === "left" && /^\d+,\d+$/.test(r.t));
  assert.ok(eixo4.length >= 3);
  assert.ok(eixo4.every(r => /^\d+,\d{4}$/.test(r.t)), JSON.stringify(eixo4.map(r => r.t)));
  h4.reg.length = 0; h4.ponteiro(120, 150);
  const mira4 = h4.reg.filter(r => r.al === "center" && /^\d+,\d+$/.test(r.t));
  assert.ok(mira4.length >= 2, "etiqueta do último fechamento e da mira");
  assert.ok(mira4.every(r => /^\d+,\d{4}$/.test(r.t)), "mira com 4 casas: " + JSON.stringify(mira4.map(r => r.t)));
  assert.ok(mira4.every(r => !Number.isInteger(num(r.t))), "mira sem Math.round (o preço do ponto não vira inteiro): " + JSON.stringify(mira4.map(r => r.t)));
  assert.ok(h4.reg.some(r => /^(ab\. |A )\d+,\d{4} · (máx\. |M )\d+,\d{4}/.test(r.t)), "linha OHLC com 4 casas");
  const h2 = await abrir("forex", {hash: "usdjpy"});
  assert.match(h2.$("ult").textContent, /JPY 148,35 · 18\/12\/2026$/);
  const eixo2 = h2.reg.filter(r => r.al === "left" && /^\d+,\d+$/.test(r.t));
  assert.ok(eixo2.every(r => /^\d{2,3},\d{2}$/.test(r.t)), JSON.stringify(eixo2.map(r => r.t)));
  h2.reg.length = 0; h2.ponteiro(120, 150);
  const mira2 = h2.reg.filter(r => r.al === "center" && /^\d+,\d+$/.test(r.t));
  assert.ok(mira2.every(r => /^\d{2,3},\d{2}$/.test(r.t)));
  assert.ok(mira2.every(r => !Number.isInteger(num(r.t))), "mira de 2 casas sem arredondar para inteiro: " + JSON.stringify(mira2.map(r => r.t)));
  assert.match(h2.$("frase").textContent, /^O preço está em JPY 148,35, /);
});

test("milhar com 2 casas (USD/KRW) cabe na margem direita", async () => {
  const h = await abrir("forex", {hash: "usdkrw"});
  assert.match(h.$("ult").textContent, /1\.452,30/);
  h.reg.length = 0; h.ponteiro(100, 100);
  const larg = 328, tag = h.reg.filter(r => r.al === "center" && /^\d{1,3}(\.\d{3})*,\d{2}$/.test(r.t));
  assert.ok(tag.length >= 2);
  for (const r of h.reg.filter(r => r.al === "left" && /^\d{1,3}(\.\d{3})*,\d{2}$/.test(r.t))) assert.ok(r.x + r.t.length * 6 <= larg, r.t);
  for (const r of tag) assert.ok(r.x + r.t.length * 3 <= larg && r.x - r.t.length * 3 >= 0, r.t);
});

test("janela 1A, 6M e 3M por DATA (calendário), não por número de barras", async () => {
  const h = await abrir("forex", {hash: "usdbrl"}), B = amostra("forex")["usdbrl.json"].prazos.d.barras, ult = B[B.length - 1][0];
  const n = dias => B.filter(b => b[0] >= iso(dd(ult) - dias * 864e5)).length;
  const vis = () => h.PA().geo.N - h.PA().geo.s0;
  assert.equal(h.PA().geo.N, 400);
  assert.equal(vis(), n(365));
  assert.notEqual(vis(), 365);
  for (const [j, dias] of [["90", 90], ["180", 180]]) {
    h.d.querySelector('[data-j="' + j + '"]').click();
    assert.equal(vis(), n(dias), "janela " + j);
  }
  // topo de 12 meses = máximo dos últimos 365 dias de calendário
  h.d.querySelector('[data-j="365"]').click();
  const top = Math.max(...B.filter(b => b[0] >= iso(dd(ult) - 365 * 864e5)).map(b => b[2])), p = B[B.length - 1][4];
  const dp = (1 - p / top) * 100, esperado = dp.toLocaleString("pt-BR", {maximumFractionDigits: dp < 10 ? 1 : 0});
  assert.ok(h.$("frase").textContent.includes("a " + esperado + "% abaixo do topo de 12 meses"), h.$("frase").textContent);
});

test("mensal: 3M e 6M desabilitados, sem mínimo de 12 barras, chip pressionado sempre habilitado", async () => {
  const h = await abrir("forex", {hash: "usdbrl"});
  h.d.querySelector('[data-j="90"]').click();
  assert.equal(h.PA().j, 90);
  h.$("p-mensal").click();
  const chips = [...h.d.querySelectorAll("[data-j]")];
  assert.deepEqual(chips.map(c => c.disabled), [true, true, false, false]);
  assert.equal(h.PA().j, 365, "3M desabilitado: volta para 1A");
  const press = chips.filter(c => c.getAttribute("aria-pressed") === "true");
  assert.equal(press.length, 1);
  assert.equal(press[0].disabled, false);
  const B = amostra("forex")["usdbrl.json"].prazos.m.barras, ult = B[B.length - 1][0];
  const n = B.filter(b => b[0] >= iso(dd(ult) - 365 * 864e5)).length;
  assert.equal(n, 13);
  assert.equal(h.PA().geo.N - h.PA().geo.s0, n, "13 meses (e não um mínimo fixo de 12)");
  h.d.querySelector('[data-j="0"]').click();
  assert.equal(h.PA().geo.N - h.PA().geo.s0, 120);
  // trocar de ativo mantém só chips habilitados pressionados
  h.$("p-diario").click();
  assert.equal(chips.filter(c => c.getAttribute("aria-pressed") === "true").every(c => !c.disabled), true);
});

test("histórico curto: frase sem '12 meses', 1A desabilitado e Tudo pressionado", async () => {
  const h = await abrir("besst", {hash: "AURE3"});
  assert.equal(h.PAS().cur(), "AURE3");
  const f = h.$("frase").textContent;
  assert.match(f, /do período disponível \(\d+ dias\)/);
  assert.doesNotMatch(f, /12 meses|Bitcoin|US\$/);
  const chips = [...h.d.querySelectorAll("[data-j]")];
  assert.equal(chips.find(c => c.dataset.j === "365").disabled, true);
  const p = chips.filter(c => c.getAttribute("aria-pressed") === "true");
  assert.deepEqual(p.map(c => c.dataset.j), ["0"]);
  assert.equal(h.PA().j, 0);
  assert.match(h.$("ult").textContent, /R\$ 9,87/);
});

test("fixtures de 30, 80, 150 e 400 barras carregam sem erro", async () => {
  for (const n of [30, 80, 150, 400]) {
    const arq = clone(amostra("forex")["usdbrl.json"]);
    arq.prazos.d.barras = arq.prazos.d.barras.slice(-n);
    const h = await abrir("forex", {hash: "usdbrl", arquivos: {"usdbrl.json": arq}});
    assert.deepEqual(h.erros, [], "n=" + n);
    assert.equal(h.PA().B.length, n);
    const curto = n < 150 ? true : false;
    const span = (dd(arq.prazos.d.barras[n - 1][0]) - dd(arq.prazos.d.barras[0][0])) / 864e5;
    assert.equal(h.d.querySelector('[data-j="365"]').disabled, span < 365, "n=" + n);
    assert.equal(/período disponível/.test(h.$("frase").textContent), span < 365, "n=" + n);
    h.ponteiro(80, 100);
    assert.deepEqual(h.erros, [], "mira n=" + n);
    void curto;
  }
});

test("cascata: troca de lista mantém o ativo se existir e estiver habilitado; senão, o 1º habilitado", async () => {
  const h = await abrir("forex", {hash: "usdbrl"});
  assert.equal(h.$("lst").value, "A");
  h.mudar(h.$("lst"), "B");
  await esperar();
  assert.equal(h.PAS().cur(), "eurusd", "USD/BRL não está em 7 majores: cai para o 1º habilitado");
  assert.equal(h.w.location.hash, "#eurusd");
  const antes = h.buscas.length;
  h.mudar(h.$("lst"), "C");
  await esperar();
  assert.equal(h.PAS().cur(), "eurusd", "EUR/USD existe e está habilitado em Cestas");
  assert.equal(h.buscas.length, antes, "manter o ativo não busca o JSON de novo");
  assert.equal(h.$("atv").value, "eurusd");
  assert.match(h.$("cont").textContent, /^Cestas: 5 itens$/);
  const b = await abrir("besst");
  h.mudar(b.$("lst"), "C");
  await esperar();
  assert.equal(b.PAS().cur(), "ABCB4");
  assert.equal(b.$("atv").value, "ABCB4");
});

test("hash inválido, desabilitado ou de papel que saiu da lista cai no ativo padrão; hash abre a lista que contém o ativo", async () => {
  const caso = async (pg, hash, chave, lista, mod) => {
    const o = {hash};
    if (mod) o.indice = mod(clone(amostra(pg)["indice.json"]));
    const h = await abrir(pg, o);
    assert.deepEqual(h.erros, [], pg + hash);
    assert.equal(h.PAS().cur(), chave, pg + " #" + hash);
    assert.equal(h.$("lst").value, lista, pg + " #" + hash + " lista");
    assert.equal(h.w.location.hash, "#" + chave);
  };
  await caso("forex", "NAOEXISTE", "usdbrl", "A");
  await caso("forex", "usdtry", "usdbrl", "A");            // sem_dados
  await caso("forex", "usdkrw", "usdkrw", "C");            // só na lista C
  await caso("forex", "eurusd", "eurusd", "A");            // em A, B e C: abre A
  await caso("forex", "EURUSD", "eurusd", "A");            // hash sem diferenciar maiúsculas (chaves do Forex são minúsculas)
  await caso("besst", "BRIV3", "ABCB4", "A");              // sem_dados
  await caso("besst", "OIBR3", "ABCB4", "A");              // listagem_cancelada
  await caso("besst", "BRSR6", "BRSR6", "C");
  await caso("besst", "AURE3", "AURE3", "C");              // historico_curto carrega
  await caso("lisboa", "EDPR", "EDPR", "A");
  await caso("lisboa", "ALTR", "ALTR", "A");
  await caso("lisboa", "EDP", "ALTR", "A", ix => { ix.listas.forEach(l => l.grupos.forEach(g => { g.ativos = g.ativos.filter(k => k !== "EDP"); })); return ix; });
});

test("item desabilitado fica no fim do grupo, com sufixo curto de motivo no texto", async () => {
  const f = await abrir("forex", {hash: "usdkrw"});
  const t = f.opcoes().find(o => o.value === "usdtry");
  assert.equal(t.textContent, "USD/TRY (sem dados)");
  assert.equal(t.disabled, true);
  const b = await abrir("besst", {hash: "ABCB4"});
  b.mudar(b.$("lst"), "C");
  await esperar();
  const ops = b.opcoes();
  assert.equal(ops.find(o => o.value === "BRIV3").textContent, "BRIV3 (sem dados)");
  assert.equal(ops.find(o => o.value === "OIBR3").textContent, "OIBR3 (listagem cancelada)");
  const bancos = [...b.$("atv").querySelectorAll('optgroup[label="Bancos"] option')].map(o => o.value);
  assert.deepEqual(bancos, ["ABCB4", "BRSR6", "BSLI3", "BRIV3"]);
  assert.equal(b.opcoes().filter(o => !o.disabled && /\(/.test(o.textContent)).length, 0);
});

test("Buscar: só com mais de 40 itens; resultado único não seleciona; só Enter escolhe; seleção visível fora do filtro", async () => {
  const ix = indiceGrande("forex", 47, ["T12"]);
  const h = await abrir("forex", {indice: ix});
  assert.equal(h.$("bq"), null, "lista A (3 itens): sem Buscar");
  h.mudar(h.$("lst"), "C");
  await h.espera(() => h.$("bq"));
  assert.equal(h.$("bq").hidden, false);
  assert.equal(h.$("faixa").contains(h.$("bq")), true);
  const cur = h.PAS().cur(), n0 = h.buscas.length;
  h.digitar("t4");
  assert.match(h.$("cont").textContent, /^8 resultados$/);   // T04, T40..T47
  assert.equal(h.PAS().cur(), cur, "digitar não troca de ativo");
  assert.ok(h.opcoes().some(o => o.value === cur), "a opção hoje selecionada permanece visível fora do filtro");
  h.digitar("t47");
  assert.match(h.$("cont").textContent, /^1 resultados$/);
  assert.equal(h.PAS().cur(), cur, "resultado único NÃO seleciona sozinho");
  assert.equal(h.buscas.length, n0);
  h.enter(); await esperar();
  assert.equal(h.PAS().cur(), "T47");
  assert.equal(h.w.location.hash, "#T47");
  assert.equal(h.$("bq").value, "");
  // zero resultados habilitados: só desabilitado, ou nenhum
  const c2 = h.PAS().cur(), n1 = h.buscas.length;
  h.digitar("t12");
  assert.equal(h.opcoes().filter(o => o.value === "T12").length, 1);
  h.enter(); await esperar();
  assert.equal(h.$("cont").textContent, "0 resultados habilitados");
  assert.equal(h.PAS().cur(), c2);
  h.digitar("zzz"); h.enter();
  assert.equal(h.$("cont").textContent, "0 resultados habilitados");
  assert.equal(h.buscas.length, n1);
  // A: ao voltar para a lista curta, o campo some
  h.mudar(h.$("lst"), "A");
  await esperar();
  assert.equal(h.$("bq").hidden, true);
});

test("Buscar casa ticker e o nome do setor (BESST)", async () => {
  const ix = indiceGrande("besst", 47);
  ix.listas.find(l => l.id === "C").grupos[0].ativos.push("ABCB4");
  const h = await abrir("besst", {indice: ix});
  h.mudar(h.$("lst"), "C");
  await h.espera(() => h.$("bq") && !h.$("bq").hidden);
  h.digitar("energia");
  const ops = h.opcoes().filter(o => !o.dataset.x);
  assert.ok(ops.length >= 20 && ops.every(o => /^T\d\d$/.test(o.value) || ["ALUP11", "AURE3"].includes(o.value)));
  h.digitar("ABCB");
  assert.deepEqual(h.opcoes().filter(o => !o.dataset.x).map(o => o.value), ["ABCB4"]);
});

test("Vistos há pouco (BESST): só após o primeiro uso, 5 itens, filtrados contra a lista atual", async () => {
  const h = await abrir("besst", {hash: "ABCB4"});
  await h.espera(() => h.$("vistos"));
  assert.equal(h.$("vistos").hidden, true, "vazio antes do primeiro uso");
  assert.equal(h.$("faixa").contains(h.$("vistos")), true);
  h.mudar(h.$("atv"), "ALUP11"); await esperar();
  assert.deepEqual(JSON.parse(h.w.localStorage.getItem("pa-vistos-besst")), ["ALUP11"]);
  assert.equal(h.$("vistos").hidden, false);
  h.mudar(h.$("lst"), "C"); await esperar();
  h.mudar(h.$("atv"), "BRSR6"); await esperar();
  assert.deepEqual([...h.$("vistos").querySelectorAll("button")].map(b => b.textContent), ["BRSR6", "ALUP11"]);
  assert.ok(![...h.$("atv").options].some(o => o.parentElement.id === "vistos"), "Vistos não são <option> duplicadas");
  h.mudar(h.$("lst"), "A"); await esperar();
  assert.deepEqual([...h.$("vistos").querySelectorAll("button")].map(b => b.textContent), ["ALUP11"], "BRSR6 não está na lista A");
  assert.match(h.$("cont").textContent, /^Lista do painel: 2 itens$/, "Vistos fora da contagem");
  const s = await abrir("besst", {hash: "BRSR6", storage: {"pa-vistos-besst": JSON.stringify(["ZZZ1", "OIBR3", "BRIV3", "ABCB4", "ALUP11", "BRSR6", "BSLI3", "DESK3", "AURE3"])}});
  await s.espera(() => s.$("vistos") && !s.$("vistos").hidden);
  assert.deepEqual([...s.$("vistos").querySelectorAll("button")].map(b => b.textContent), ["ABCB4", "ALUP11", "BRSR6", "BSLI3", "DESK3"]);
  s.$("vistos").querySelectorAll("button")[3].click(); await esperar();
  assert.equal(s.PAS().cur(), "BSLI3");
  assert.deepEqual(JSON.parse(s.w.localStorage.getItem("pa-vistos-besst")).slice(0, 2), ["BSLI3", "ZZZ1"]);
  assert.match(ler("besst", "index.html"), /#vistos\{display:flex;gap:6px;overflow-x:auto;white-space:nowrap/);
});

test("localStorage bloqueado e seletor.js indisponível não quebram os selects nativos", async () => {
  const h = await abrir("besst", {hash: "ABCB4", storageBloqueado: true});
  h.mudar(h.$("atv"), "ALUP11"); await esperar();
  assert.equal(h.PAS().cur(), "ALUP11");
  assert.deepEqual(h.erros, []);
  const f = await abrir("forex", {indice: indiceGrande("forex", 47), "sem_seletor.js": true});
  f.mudar(f.$("lst"), "C"); await esperar(80);
  assert.equal(f.$("bq"), null);
  const antes = f.PAS().cur(); f.mudar(f.$("atv"), "T05"); await esperar();
  assert.equal(f.PAS().cur(), "T05"); assert.notEqual(antes, "T05");
  assert.deepEqual(f.erros, []);
});

test("resposta antiga não sobrescreve a nova; título só muda depois de carregar", async () => {
  let solta; const lento = new Promise(r => { solta = r; });
  const h = await abrir("forex", {hash: "usdbrl", arquivos: {"eurusd.json": lento}});
  h.mudar(h.$("atv"), "eurusd"); await esperar();
  assert.equal(h.$("tit").textContent, "USD/BRL · price action", "título não muda antes do JSON");
  h.mudar(h.$("atv"), "usdjpy"); await esperar(80);
  assert.equal(h.$("tit").textContent, "USD/JPY · price action");
  solta(amostra("forex")["eurusd.json"]); await esperar(80);
  assert.equal(h.$("tit").textContent, "USD/JPY · price action");
  assert.equal(h.PA().A.rotulo, "USD/JPY");
  assert.match(h.$("ult").textContent, /148,35/);
});

test("índice 404 ou com erro: indice_indisponivel, selects desabilitados, sem gráfico", async () => {
  for (const ix of [null, "erro", {listas: [], ativos: {}}]) {
    const h = await abrir("lisboa", {indice: ix, semEspera: true}); await esperar(80);
    assert.equal(h.d.body.dataset.estado, "indice_indisponivel");
    assert.equal(h.$("lst").disabled && h.$("atv").disabled, true);
    assert.equal(h.$("ult").getAttribute("role"), "status");
    assert.match(h.$("ult").textContent, /indisponível/);
    assert.equal(h.reg.length, 0, "nada desenhado");
    assert.equal(h.PA().B, null);
  }
});

test("índice com mais de 5 dias úteis: 'índice de DD/MM; coleta pode estar parada'; amostra não avisa", async () => {
  const dias = k => { let t = Date.now(), n = 0; while (n < k) { t -= 864e5; const w = new Date(t).getUTCDay(); if (w && w < 6) n++; } return new Date(t).toISOString(); };
  const velho = clone(amostra("forex")["indice.json"]); velho.amostra = false; velho.gerado_em = dias(8);
  const h = await abrir("forex", {indice: velho});
  const dm = velho.gerado_em.slice(0, 10).split("-").reverse().join("/").slice(0, 5);
  assert.ok(h.$("ult").textContent.includes("índice de " + dm + "; coleta pode estar parada"), h.$("ult").textContent);
  assert.match(h.$("ult").textContent, /Último fechamento/, "mesmo com os ativos ok");
  const novo = clone(velho); novo.gerado_em = dias(3);
  assert.doesNotMatch((await abrir("forex", {indice: novo})).$("ult").textContent, /coleta pode estar parada/);
  const am = clone(velho); am.amostra = true;
  assert.doesNotMatch((await abrir("forex", {indice: am})).$("ult").textContent, /coleta pode estar parada/);
});

test("erro, 404, JSON sem dados e barras nulas: limpa o gráfico e mostra a data do último dado", async () => {
  const ruim = {prazos: {d: {barras: [], leitura: {}}}};
  for (const v of [null, "erro", ruim, {}]) {
    const h = await abrir("forex", {hash: "usdbrl", arquivos: {"eurusd.json": v}});
    await h.mudar(h.$("atv"), "eurusd"); await esperar(80);
    assert.match(h.$("ult").textContent, /^Sem dados deste ativo agora\. .* Dados até 18\/12\/2026\./, JSON.stringify(v));
    assert.equal(h.$("ult").getAttribute("role"), "status");
    assert.equal(h.PA().B, null); assert.equal(h.PA().L, null); assert.equal(h.PA().ext, null);
    assert.equal(h.$("frase").textContent, ""); assert.equal(h.$("avs").textContent, "");
    assert.ok(h.reg.limpou >= 1, "canvas limpo");
    assert.equal(h.PA().geo, null);
    h.mudar(h.$("atv"), "usdjpy"); await esperar(80);          // recupera
    assert.equal(h.PA().A.rotulo, "USD/JPY");
  }
  // gaveta já carregada: PA.ext volta depois do erro
  const g = await abrir("forex", {hash: "usdbrl", arquivos: {"eurusd.json": null}});
  g.$("b-fer").click(); await g.espera(() => g.PA().ext);
  g.mudar(g.$("atv"), "eurusd"); await esperar(80);
  assert.equal(g.PA().ext, null);
  g.mudar(g.$("atv"), "usdjpy"); await esperar(80);
  assert.ok(g.PA().ext && g.PA().ext.draw);
  // barras com campo nulo são descartadas, nunca preenchidas
  const arq = clone(amostra("forex")["eurusd.json"]), B = arq.prazos.d.barras;
  B[10][2] = null; B[20][1] = null; B[30][4] = null; B[40][3] = null;
  const n = await abrir("forex", {hash: "eurusd", arquivos: {"eurusd.json": arq}});
  assert.equal(n.PA().B.length, B.length - 4);
  assert.deepEqual(n.erros, []);
});

test("prazos: mensagens fixas conforme o conteúdo do arquivo", async () => {
  const k = await abrir("forex", {hash: "usdkrw"});
  assert.match(k.$("prz").textContent, /^Semanal e mensal: prazo não coletado para este ativo\.$/);
  assert.equal(k.$("p-semanal").disabled && k.$("p-mensal").disabled, true);
  const e = await abrir("forex", {hash: "eurusd"});
  assert.equal(e.$("prz").textContent, "Mensal: histórico insuficiente para este prazo.");
  assert.equal(e.$("p-semanal").disabled, false); assert.equal(e.$("p-mensal").disabled, true);
  const j = await abrir("forex", {hash: "usdjpy"});   // prazos_motivo do coletor: calendário ausente = não coletado
  assert.equal(j.$("prz").textContent, "Mensal: prazo não coletado para este ativo.");
  const b = await abrir("forex", {hash: "usdbrl"});
  assert.equal(b.$("prz").textContent, "");
  assert.equal(b.$("prz").getAttribute("role"), "status");
});

test("avisos: um de cada vez, na ordem de cada página", async () => {
  const com = (pg, chave, avisos, status) => {
    const ix = clone(amostra(pg)["indice.json"]); ix.ativos[chave].avisos = avisos; if (status) ix.ativos[chave].status = status;
    ix.textos = Object.assign({}, ix.textos, {salto: "texto salto", scrip: "texto scrip", quarentena: "texto quarentena", liquidez_baixa: "texto liquidez",
      negociacao_restrita: "texto restrita", situacao_especial: "texto especial"});
    return ix;
  };
  let h = await abrir("forex", {hash: "usdbrl", indice: com("forex", "usdbrl", ["salto", "scrip", "liquidez_baixa", "quarentena"])});
  assert.equal(h.$("avs").textContent, "texto quarentena");
  assert.equal(h.$("avs").getAttribute("role"), "status");
  assert.deepEqual(Array.from(h.PA().av.map(a => a[0])), ["quarentena", "liquidez_baixa", "scrip", "salto"]);
  h = await abrir("forex", {hash: "usdbrl", indice: com("forex", "usdbrl", ["salto", "quarentena"], "dado_vencido")});
  assert.match(h.$("avs").textContent, /^Dado desatualizado: a última barra é de 18\/12\/2026\.$/);
  h = await abrir("forex", {hash: "usdbrl"});
  assert.match(h.$("avs").textContent, /^Câmbio negociado 24 h; o fechamento diário vem do Yahoo; hora do corte não verificada\.$/);
  // BESST: negociacao_restrita antes de situacao_especial antes de liquidez_baixa
  h = await abrir("besst", {hash: "ABCB4", indice: com("besst", "ABCB4", ["liquidez_baixa", "situacao_especial", "negociacao_restrita"])});
  assert.equal(h.$("avs").textContent, "texto restrita");
  // AMBP3: liquidez + situacao_especial, sem restrição
  h = await abrir("besst", {hash: "ABCB4", indice: com("besst", "ABCB4", ["liquidez_baixa", "situacao_especial"])});
  assert.equal(h.$("avs").textContent, "texto especial");
  // BESST real da amostra: BSLI3 mostra a restrição, DESK3 a situação especial; texto genérico
  assert.equal((await abrir("besst", {hash: "BSLI3"})).$("avs").textContent, "Negociação restrita a leilão (informado pelo painel).");
  assert.match((await abrir("besst", {hash: "DESK3"})).$("avs").textContent, /^Situação especial informada pelo painel \(revisão de 03\/11\/2026, possivelmente desatualizada\)\.$/);
  assert.equal((await abrir("besst", {hash: "BRSR6"})).$("avs").textContent, "Poucos negócios neste papel: as zonas podem refletir poucas operações.");
  // Lisboa: texto de liquidez por causa, vindo do índice
  assert.equal((await abrir("lisboa", {hash: "ESON"})).$("avs").textContent, "62,6% dos dias sem negócio em 12 meses; liquidez baixa (faixa do painel)");   // texto da `nota` (objeto {aviso: texto}) do coletor
  assert.match((await abrir("lisboa", {hash: "EDPR"})).$("avs").textContent, /^Pagamento em ações \(scrip\)/);
});

test("trocar de ativo fecha a gaveta, reinicia prazo, camadas e figuras, e o foco fica no select", async () => {
  const h = await abrir("forex", {hash: "usdbrl"});
  h.$("b-fer").click(); await h.espera(() => h.PA().ext);
  assert.equal(h.$("gaveta").hidden, false);
  h.$("p-semanal").click(); h.$("f-mm").click(); h.$("f-fig").click();
  assert.equal(h.$("p-semanal").getAttribute("aria-pressed"), "true");
  h.mudar(h.$("atv"), "eurusd"); await esperar(80);
  assert.equal(h.$("gaveta").hidden, true);
  assert.notEqual(h.d.activeElement, h.$("b-fer"), "fechar a gaveta pela troca não rouba o foco do select");
  h.$("atv").focus();
  h.mudar(h.$("atv"), "usdjpy"); await esperar(80);
  assert.equal(h.d.activeElement, h.$("atv"), "foco continua no select");
  assert.equal(h.$("p-diario").getAttribute("aria-pressed"), "true");
  assert.equal(h.$("f-mm").getAttribute("aria-pressed"), "false");
  assert.equal(h.$("f-fig").getAttribute("aria-pressed"), "false");
  assert.equal(h.$("figlist").children.length, 0);
  assert.equal(h.PA().prazo, "diario");
});

test("gaveta: cartões, 'Sobre os dados e a lista' e frases de evidência por página", async () => {
  const f = await abrir("forex", {hash: "usdbrl"});
  f.$("b-fer").click(); await f.espera(() => f.PA().ext);
  assert.ok(f.$("c-regras"), "cartão criado pelo ferramentas.js do Forex");
  assert.match(f.$("c-mm").textContent, /os retornos das regras deixaram de aparecer no início dos anos 1990/);
  assert.match(f.$("c-zonas").textContent, /Esta página não cita estudo específico para esta figura\./);
  assert.match(f.$("sobre").textContent, /Ajuste a dividendos não se aplica a câmbio\./);
  assert.match(f.$("sobre").textContent, /Fuso das barras: Europe\/London\./);
  assert.equal(f.$("gmsg").hidden, true);
  const l = await abrir("lisboa", {hash: "ALTR"});
  l.mudar(l.$("lst"), "C"); await esperar();
  l.$("b-fer").click(); await l.espera(() => l.PA().ext);
  const s = l.$("sobre").textContent;
  assert.match(s, /Principais pagadoras \(critérios do painel\)/);
  assert.match(s, /Automático: recálculo a cada coleta pelos critérios\. Manual: papel novo no universo, cadastro de proventos e OPA\/saída de bolsa, revisados pelo dono\./);
  assert.match(s, /Pagamento em ações \(scrip\) e devolução de capital não contam; por isso papéis com esse perfil podem ficar fora\./);
  assert.match(s, /Último recálculo da lista: 21\/12\/2026\./);
  l.mudar(l.$("lst"), "A"); await esperar();
  l.mudar(l.$("atv"), "EDPR"); await esperar(80);
  assert.match(l.$("sobre").textContent, /EDPR: pagamento em ações \(scrip\); não é degrau de caixa simples\./);
  assert.ok(l.$("c-div") && l.$("c-liq"));
  const b = await abrir("besst", {hash: "ABCB4"});
  b.$("b-fer").click(); await b.espera(() => b.PA().ext);
  assert.match(b.$("sobre").textContent, /Mesma lista do modo avançado do painel Cotações do BESST\./);
  assert.match(b.$("c-mm").textContent, /amostra do Brasil de 2007 a 2016/);
});

test("linha fixa de Lisboa C só com a lista C selecionada, dentro da faixa reservada", async () => {
  const h = await abrir("lisboa", {hash: "ALTR"});
  assert.equal(h.$("linha"), null, "lista A: nada na faixa");
  assert.equal(h.$("faixa").textContent, "");
  h.mudar(h.$("lst"), "C"); await h.espera(() => h.$("linha") && !h.$("linha").hidden);
  assert.equal(h.$("faixa").contains(h.$("linha")), true);
  assert.equal(h.$("linha").textContent, "Principais pagadoras (critérios do painel)Esta lista segue critérios do painel; não é composição de índice.");
  assert.equal(h.$("lst").selectedOptions[0].textContent, "Principais pagadoras");
  assert.equal(h.$("bq").hidden, true, "3 itens: sem Buscar");
  h.mudar(h.$("lst"), "A"); await esperar();
  assert.equal(h.$("linha").hidden, true);
  // PSI nunca aparece
  assert.doesNotMatch(h.d.documentElement.outerHTML + ler("lisboa", "ferramentas.js"), /\bPSI\b/i);
});

test("o motor de datas do eixo mantém timeZone UTC e as barras ISO são lidas em UTC", async () => {
  assert.match(ler("forex", "index.html"), /timeZone:"UTC"/);
  const h = await abrir("forex", {hash: "usdbrl"});
  const datas = h.reg.filter(r => /^\w{3}\. de \d\d$/.test(r.t) || /^\d\d de \w{3}\.?$/.test(r.t));
  assert.ok(datas.length >= 2, JSON.stringify(h.reg.filter(r => r.y > 280).map(r => r.t)));
});

test("rótulo da mira e 'do último' seguem as casas e a linha OHLC encurta em tela estreita", async () => {
  const h = await abrir("forex", {hash: "eurusd", W: 328});
  h.reg.length = 0; h.ponteiro(60, 120);
  const ohlc = h.reg.find(r => /^(ab\.|A) /.test(r.t));
  assert.ok(ohlc, "linha com os valores da barra");
  assert.ok(ohlc.t.length * 6 <= 328 - 8 - 50 || /^A \d/.test(ohlc.t), "forma curta quando não cabe: " + ohlc.t);
  assert.ok(h.reg.some(r => /do último$/.test(r.t)));
});


// ---- integração com a saída REAL do coletor (PR 18): fixtures em tests/fixtures_coletor, geradas sem rede ----
const real = (cl) => {
  const d = path.join(R, "tests", "fixtures_coletor", {forex: "fx", lisboa: "pt"}[cl] || cl);
  return {indice: JSON.parse(fs.readFileSync(path.join(d, "indice.json"), "utf8")), ativo: JSON.parse(fs.readFileSync(path.join(d, "_ativo.json"), "utf8"))};
};
const REAL = {forex: "fx", besst: "besst", lisboa: "pt"};

test("coletor real: as três páginas abrem o índice real (ids em maiúsculas, chaves do Forex em minúsculas)", async () => {
  for (const pg of Object.keys(REAL)) {
    const r = real(REAL[pg]);
    const h = await abrir(pg, {real: r});
    assert.deepEqual(h.erros, [], pg);
    assert.ok(h.PA().B && h.PA().B.length > 100, pg + ": gráfico carregado do arquivo real");
    assert.equal(h.PAS().cur(), pg === "forex" ? "usdbrl" : r.indice.listas[0].grupos[0].ativos[0], pg);
    assert.deepEqual(h.d.getElementById("lst").options.length, r.indice.listas.length);
    assert.deepEqual(Array.from(h.d.getElementById("lst").options).map(o => o.value), r.indice.listas.map(l => l.id));
  }
});

test("coletor real: `arquivo` ausente (sem_dados / listagem_cancelada) vira item desabilitado e nunca é buscado", async () => {
  const r = real("besst"), semArq = Object.entries(r.indice.ativos).filter(([, a]) => !("arquivo" in a));
  assert.ok(semArq.length >= 30, "o índice real tem ativos sem arquivo");
  const h = await abrir("besst", {real: r});
  h.mudar(h.$("lst"), "C"); await esperar(60);
  const por = Object.fromEntries(h.opcoes().map(o => [o.value, o]));
  for (const [k, a] of semArq) { assert.equal(por[k].disabled, true, k); assert.match(por[k].textContent, a.status === "sem_dados" ? /\(sem dados\)$/ : /\(listagem cancelada\)$/); }
  assert.ok(!h.buscas.some(n => semArq.some(([k]) => n === k + ".json")), "nenhum arquivo inexistente foi pedido");
  // hash de um deles cai no padrão; ativo "ok" sem `arquivo` (índice malformado) mostra o aviso de falha, sem exceção
  const [chave] = semArq[0];
  const g = await abrir("besst", {real: r, hash: chave});
  assert.notEqual(g.PAS().cur(), chave);
  const mal = clone(r.indice); delete mal.ativos[Object.keys(mal.ativos).find(k => mal.ativos[k].status === "ok")].arquivo;
  const m = await abrir("besst", {real: {indice: mal, ativo: r.ativo}, semEspera: true}); await esperar(80);
  assert.deepEqual(m.erros, []);
  assert.match(m.$("ult").textContent, /^Sem dados deste ativo agora\./);
});

test("coletor real: `nota` é objeto {aviso: texto}; o aviso mostra o texto da nota e a gaveta não imprime [object Object]", async () => {
  const r = real("lisboa");
  const h = await abrir("lisboa", {real: r, hash: "ESON"});
  assert.equal(typeof r.indice.ativos.ESON.nota, "object");
  assert.equal(h.$("avs").textContent, "62,6% dos dias sem negócio em 12 meses; liquidez baixa (faixa do painel)");
  h.$("b-fer").click(); await esperar(150);
  const sobre = h.$("sobre").textContent;
  assert.ok(!/\[object Object\]/.test(sobre));
  assert.ok(sobre.includes("62,6% dos dias sem negócio"));
  const b = await abrir("besst", {real: real("besst"), hash: "AFLT3"});     // liquidez_baixa sem `nota`: texto fixo da página
  assert.equal(b.$("avs").textContent, "Poucos negócios neste papel: as zonas podem refletir poucas operações.");
});

test("coletor real: situacoes_revisao entra no texto de situação especial (BESST)", async () => {
  const r = real("besst"); assert.match(r.indice.situacoes_revisao, /^\d{4}-\d{2}-\d{2}$/);
  const ix = clone(r.indice), k = "AFLT3"; ix.ativos[k].avisos = ["situacao_especial"]; delete ix.ativos[k].nota;
  const h = await abrir("besst", {real: {indice: ix, ativo: r.ativo}, hash: k});
  const br = r.indice.situacoes_revisao.split("-").reverse().join("/");
  assert.equal(h.$("avs").textContent, "Situação especial informada pelo painel (revisão de " + br + ", possivelmente desatualizada).");
});

test("coletor real: prazos_motivo decide entre 'não coletado' e 'histórico insuficiente'", async () => {
  const r = real("forex"), um = (mod) => { const ix = clone(r.indice); mod(ix.ativos.usdbrl); return ix; };
  const sem = (prazos, motivo) => async () => {
    const ix = um(a => { a.prazos = ["d", "s", "m"]; if (motivo) a.prazos_motivo = motivo; });
    const ar = clone(r.ativo); prazos.forEach(p => delete ar.prazos[p]);
    return abrir("forex", {real: {indice: ix, ativo: ar}, hash: "usdbrl"});
  };
  assert.equal((await sem(["s", "m"], {s: "so_diario_por_tamanho", m: "so_diario_por_tamanho"})()).$("prz").textContent, "Semanal e mensal: prazo não coletado para este ativo.");
  assert.equal((await sem(["m"], {m: "historico_insuficiente"})()).$("prz").textContent, "Mensal: histórico insuficiente para este prazo.");
  assert.equal((await sem(["m"], {m: "calendario_ausente"})()).$("prz").textContent, "Mensal: prazo não coletado para este ativo.");
  assert.equal((await sem(["m"], {m: "motor_sem_zonas"})()).$("prz").textContent, "Mensal: prazo não coletado para este ativo.");
  assert.equal((await sem([], null)()).$("prz").textContent, "");
});

test("coletor real: título de Lisboa C com 42 caracteres, linha fixa na faixa e rótulo 'Principais pagadoras'", async () => {
  const r = real("lisboa"), C = r.indice.listas.find(l => l.id === "C");
  assert.equal(C.rotulo, "Principais pagadoras");
  assert.equal(C.titulo.length, 42); assert.equal(C.titulo, "Principais pagadoras (critérios do painel)");
  assert.ok(!("linha" in C) && !("texto" in C), "o coletor não publica linha nem texto: ficam na página");
  const h = await abrir("lisboa", {real: r});
  h.mudar(h.$("lst"), "C"); await h.espera(() => h.$("linha") && !h.$("linha").hidden);
  assert.equal(h.$("linha").textContent, C.titulo + "Esta lista segue critérios do painel; não é composição de índice.");
  assert.equal(h.$("faixa").contains(h.$("linha")), true);
  h.$("b-fer").click(); await esperar(150);
  assert.ok(h.$("sobre").textContent.includes(C.titulo));
  assert.ok(h.$("sobre").textContent.includes("Automático: recálculo a cada coleta"));
});

test("coletor real: BESST — Buscar nas listas grandes, grupos por setor e lista A de 42 itens sem rótulo de grupo", async () => {
  const r = real("besst"), h = await abrir("besst", {real: r});
  assert.equal(h.PAS().total(), 42);
  h.mudar(h.$("lst"), "C"); await h.espera(() => h.$("bq") && !h.$("bq").hidden);
  assert.equal(h.PAS().total(), 141);
  assert.ok(h.d.querySelectorAll("#atv optgroup").length >= 4);
  h.digitar("AFLT"); assert.ok(h.opcoes().some(o => o.value === "AFLT3"));
});

test("coletor real: Forex — chaves minúsculas, hash em maiúsculas funciona e 47 pares na lista C", async () => {
  const r = real("forex"), h = await abrir("forex", {real: r, hash: "EURUSD"});
  assert.equal(h.PAS().cur(), "eurusd"); assert.equal(h.w.location.hash, "#eurusd");
  h.mudar(h.$("lst"), "C"); await h.espera(() => h.PAS().total() === 47);
  assert.match(h.$("avs").textContent, /^Câmbio negociado 24 h/);
});
