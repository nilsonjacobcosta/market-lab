// Teste Playwright (Chrome do sistema) das três páginas Price Action a 360×640.
// Rodar: npm i --no-save playwright-core@1.63.0 && node tests/linha_unica_360.mjs
// FALHA se o Chrome faltar (não vale "não executado"). Capturas opcionais: PA_SHOTS=/pasta node tests/linha_unica_360.mjs
import {chromium} from "playwright-core";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".css": "text/css"};
const PAG = {forex: "forex-price-action", besst: "besst-price-action", lisboa: "lisboa-price-action"};
const SHOTS = process.env.PA_SHOTS || "";
const clone = o => JSON.parse(JSON.stringify(o));
const amostra = (pg, n) => JSON.parse(fs.readFileSync(path.join(RAIZ, "monitor", PAG[pg], "_amostra", n), "utf8"));

const srv = http.createServer((q, r) => {   // servidor local simples, só em 127.0.0.1
  const u = decodeURIComponent(q.url.split("?")[0]);
  let f = path.normalize(path.join(RAIZ, u));
  if (!f.startsWith(RAIZ)) { r.writeHead(403); r.end(); return; }
  if (f.endsWith(path.sep)) f += "index.html";
  fs.readFile(f, (e, b) => {
    if (e) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, {"content-type": MIME[path.extname(f)] || "application/octet-stream"}); r.end(b);
  });
});
await new Promise(ok => srv.listen(0, "127.0.0.1", ok));
const porta = srv.address().port;

// mede o texto do canvas: envolve fillText e measureText
const INIT = () => {
  window.__txt = [];
  const ft = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, x, y, mw) {
    window.__txt.push({t: String(s), x, y, al: this.textAlign, w: this.measureText(String(s)).width});
    return ft.call(this, s, x, y, mw);
  };
};

const indiceGrande = (pg, n) => {
  const ix = amostra(pg, "indice.json"), base = Object.values(ix.ativos).find(a => a.status === "ok");
  const chaves = [];
  for (let i = 1; i <= n; i++) { const k = "T" + String(i).padStart(2, "0"); ix.ativos[k] = Object.assign(clone(base), {rotulo: k, setor: i % 2 ? "Energia" : "Bancos"}); chaves.push(k); }
  const c = ix.listas.find(l => l.id === "C");
  c.grupos = [{rotulo: "Energia", ativos: chaves.filter((_, i) => i % 2 === 0)}, {rotulo: "Bancos", ativos: chaves.filter((_, i) => i % 2)}];
  return ix;
};

const browser = await chromium.launch({channel: "chrome"});
let falhas = 0;
async function caso(nome, f) {
  try { await f(); console.log("ok   - " + nome); } catch (e) { falhas++; console.log("FALHA - " + nome + "\n  " + String(e && e.message || e).split("\n").join("\n  ")); }
}
async function abrir(pg, hash = "", rota) {
  const ctx = await browser.newContext({viewport: {width: 360, height: 640}, deviceScaleFactor: 1, hasTouch: true, isMobile: true});
  await ctx.addInitScript(INIT);
  const p = await ctx.newPage(), erros = [];
  p.on("pageerror", e => erros.push(e.message));
  if (rota) await p.route("**/_amostra/indice.json", r => r.fulfill({status: 200, contentType: "application/json", body: JSON.stringify(rota)}));
  await p.goto(`http://127.0.0.1:${porta}/monitor/${PAG[pg]}/${hash ? "#" + hash : ""}`);
  await p.waitForFunction(() => window.PA && window.PA.B && window.PA.A && document.getElementById("frase").textContent);
  await p.waitForTimeout(150);
  p._ctx = ctx; p._erros = erros;
  return p;
}
const ret = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return {top: r.top + scrollY, left: r.left, width: r.width, height: r.height, right: r.right}; }, sel);
const foto = async (p, nome) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, nome + ".png")}); } };
async function trocarLista(p, id) { await p.selectOption("#lst", id); await p.waitForTimeout(250); }

for (const pg of Object.keys(PAG)) {
  await caso(`${pg}: selects em linha única, metade da largura cada, 44 px, 16 px`, async () => {
    const p = await abrir(pg);
    const a = await ret(p, "#lst"), b = await ret(p, "#atv");
    assert.equal(Math.round(a.top), Math.round(b.top), "mesmo top (linha única)");
    assert.ok(Math.abs(a.width - b.width) <= 1, "mesma largura: " + a.width + " x " + b.width);
    const area = await ret(p, ".sel");
    assert.ok(Math.abs(a.width - (area.width - 6) / 2) <= 2, "metade da largura: " + a.width + " de " + area.width);
    assert.ok(a.height >= 44 && b.height >= 44, "altura mínima de 44 px");
    const fs16 = await p.evaluate(() => ["lst", "atv"].map(i => getComputedStyle(document.getElementById(i)).fontSize));
    assert.deepEqual(fs16, ["16px", "16px"]);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "sem rolagem horizontal");
    assert.deepEqual(p._erros, []);
    await foto(p, `${pg}-360-inicial`);
    await p._ctx.close();
  });
}

await caso("forex: altura e posição do gráfico iguais com lista curta e lista longa (47 itens, com Buscar)", async () => {
  const p = await abrir("forex", "", indiceGrande("forex", 47));
  const curta = await ret(p, "#g"), f0 = await ret(p, "#faixa");
  await trocarLista(p, "C");
  await p.waitForSelector("#bq:not([hidden])");
  const longa = await ret(p, "#g"), f1 = await ret(p, "#faixa");
  assert.equal(Math.round(curta.top), Math.round(longa.top), "canvas.top igual");
  assert.equal(Math.round(curta.height), Math.round(longa.height), "altura igual");
  assert.equal(f0.height, f1.height, "faixa não cresce");
  const sh = await p.evaluate(() => { const f = document.getElementById("faixa"); return [f.scrollHeight, f.clientHeight]; });
  assert.ok(sh[0] <= sh[1], "faixa.scrollHeight <= clientHeight: " + sh);
  const a = await ret(p, "#lst"), b = await ret(p, "#atv"), q = await ret(p, "#bq");
  assert.equal(Math.round(a.top), Math.round(b.top));
  assert.ok(q.height >= 44);
  await p.fill("#bq", "t4");
  const dep = await ret(p, "#g");
  assert.equal(Math.round(dep.top), Math.round(curta.top), "altura do gráfico não muda ao filtrar");
  await foto(p, "forex-360-lista-longa-buscar");
  assert.deepEqual(p._erros, []);
  await p._ctx.close();
});

await caso("besst: altura do gráfico igual sem e com 'Vistos há pouco' e com lista longa; faixa não cresce", async () => {
  const p = await abrir("besst", "", indiceGrande("besst", 47));
  await p.waitForSelector("#vistos", {state: "attached"});   // na BESST o seletor.js carrega sempre (lista A real tem 42 itens)
  const antes = await ret(p, "#g"), f0 = await ret(p, "#faixa");
  await p.selectOption("#atv", "ALUP11");
  await p.waitForSelector("#vistos:not([hidden]) button");
  const depois = await ret(p, "#g"), f1 = await ret(p, "#faixa");
  assert.equal(Math.round(antes.top), Math.round(depois.top), "canvas.top igual com Vistos");
  assert.equal(f0.height, f1.height);
  await trocarLista(p, "C");
  const lc = await ret(p, "#g");
  assert.equal(Math.round(antes.top), Math.round(lc.top), "canvas.top igual com lista longa");
  const info = await p.evaluate(() => { const f = document.getElementById("faixa"), v = document.getElementById("vistos"); return {sh: f.scrollHeight, ch: f.clientHeight, ov: getComputedStyle(v).overflowX, ws: getComputedStyle(v).whiteSpace, vh: v.getBoundingClientRect().height, bq: document.getElementById("bq").getBoundingClientRect().height}; });
  assert.ok(info.sh <= info.ch, "scrollHeight <= clientHeight: " + info.sh + " > " + info.ch);
  assert.equal(info.ov, "auto"); assert.equal(info.ws, "nowrap");
  // muitos Vistos: continua uma linha e a faixa não cresce
  for (const k of ["T03", "T04", "T05", "T06", "T07"]) { await p.selectOption("#atv", k); await p.waitForTimeout(120); }
  const n = await p.evaluate(() => document.querySelectorAll("#vistos button").length);
  assert.ok(n >= 1 && n <= 5, "até 5 vistos: " + n);
  const cheio = await ret(p, "#g"), f2 = await ret(p, "#faixa"), vl = await p.evaluate(() => document.getElementById("vistos").getBoundingClientRect().height);
  assert.equal(Math.round(cheio.top), Math.round(antes.top));
  assert.equal(f2.height, f0.height);
  assert.ok(vl <= 48, "Vistos em uma linha: " + vl);
  await foto(p, "besst-360-vistos-lista-longa");
  assert.deepEqual(p._erros, []);
  await p._ctx.close();
});

await caso("lisboa: altura do gráfico igual com a linha fixa da lista C e sem ela", async () => {
  const p = await abrir("lisboa", "ALTR");
  const a = await ret(p, "#g"), fa = await ret(p, "#faixa");
  await trocarLista(p, "C");
  await p.waitForSelector("#linha:not([hidden])");
  const c = await ret(p, "#g"), fc = await ret(p, "#faixa");
  assert.equal(Math.round(a.top), Math.round(c.top), "canvas.top igual com a linha fixa");
  assert.equal(fa.height, fc.height);
  const sh = await p.evaluate(() => { const f = document.getElementById("faixa"); return [f.scrollHeight, f.clientHeight, f.textContent]; });
  assert.ok(sh[0] <= sh[1], "linha fixa cabe na faixa: " + sh[0] + " > " + sh[1]);
  assert.ok(sh[2].includes("Principais pagadoras (critérios do painel)") && sh[2].includes("não é composição de índice"));
  await foto(p, "lisboa-360-lista-c-linha-fixa");
  await trocarLista(p, "A");
  const d = await ret(p, "#g");
  assert.equal(Math.round(a.top), Math.round(d.top));
  assert.deepEqual(p._erros, []);
  await p._ctx.close();
});

await caso("forex: rótulos do eixo, da mira e do último fechamento de USD/KRW (2 casas, milhar) dentro da margem direita", async () => {
  const p = await abrir("forex", "usdkrw");
  assert.ok((await p.textContent("#ult")).includes("1.452,30"));
  await p.locator("#g").scrollIntoViewIfNeeded();   // o gráfico pode ficar abaixo da primeira tela (fontes do runner mudam a altura)
  await p.evaluate(() => { window.__txt.length = 0; });
  await p.locator("#g").hover({position: {x: 120, y: 160}});
  await p.locator("#g").hover({position: {x: 130, y: 170}});
  await p.waitForTimeout(150);
  const W = await p.evaluate(() => document.getElementById("g").clientWidth);
  const txt = await p.evaluate(() => window.__txt);
  const preco = /^\d{1,3}(\.\d{3})*,\d{2}$/;
  const esq = txt.filter(r => r.al === "left" && preco.test(r.t)), cen = txt.filter(r => r.al === "center" && preco.test(r.t));
  assert.ok(esq.length >= 3, "rótulos do eixo: " + JSON.stringify(txt.map(r => r.t)));
  assert.ok(cen.length >= 2, "etiquetas do último fechamento e da mira");
  for (const r of esq) assert.ok(r.x + r.w <= W - 1, `eixo "${r.t}" passa da borda: ${r.x + r.w} > ${W}`);
  for (const r of cen) assert.ok(r.w + 4 <= 2 * (W - r.x), `etiqueta "${r.t}" maior que a caixa da margem: ${r.w} > ${2 * (W - r.x)}`);
  assert.ok(cen.some(r => r.t !== "1.452,30"), "etiqueta da mira diferente do último fechamento");
  assert.ok(cen.every(r => !Number.isInteger(parseFloat(r.t.replace(/\./g, "").replace(",", ".")))), "mira sem arredondar para inteiro");
  await foto(p, "forex-360-usdkrw-mira");
  assert.deepEqual(p._erros, []);
  await p._ctx.close();
});

await caso("forex: gaveta e tela cheia a 360 px sem rolagem horizontal; mensal com 3M e 6M desabilitados", async () => {
  const p = await abrir("forex", "usdbrl");
  await p.click("#b-fer");
  await p.waitForSelector("#c-regras");
  await p.click("#p-mensal");
  await p.waitForTimeout(150);
  const j = await p.evaluate(() => [...document.querySelectorAll("[data-j]")].map(c => c.disabled));
  assert.deepEqual(j, [true, true, false, false]);
  assert.ok(await p.evaluate(() => document.getElementById("gaveta").scrollWidth <= innerWidth + 1));
  await foto(p, "forex-360-gaveta-mensal");
  await p.click("#fechar");
  await p.click("#tela-cheia");
  await p.waitForTimeout(200);
  const g = await ret(p, "#g");
  assert.ok(g.height >= 200, "gráfico visível em tela cheia: " + g.height);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await foto(p, "forex-360-tela-cheia");
  await p._ctx.close();
});

// ---- saída REAL do coletor (PR 18) nas três páginas, a 360 px: sem erros, linha única, faixa fixa ----
const real = cl => { const d = path.join(RAIZ, "tests", "fixtures_coletor", cl); return {indice: JSON.parse(fs.readFileSync(path.join(d, "indice.json"), "utf8")), ativo: fs.readFileSync(path.join(d, "_ativo.json"), "utf8")}; };
async function abrirReal(pg, cl, hash = "", mod) {
  const r = real(cl), ix = mod ? mod(clone(r.indice)) : r.indice;
  const ctx = await browser.newContext({viewport: {width: 360, height: 640}, deviceScaleFactor: 1, hasTouch: true, isMobile: true});
  await ctx.addInitScript(INIT);
  const p = await ctx.newPage(), erros = [];
  p.on("pageerror", e => erros.push(e.message));
  await p.route("**/_amostra/*.json", rt => rt.fulfill({status: 200, contentType: "application/json", body: rt.request().url().endsWith("/indice.json") ? JSON.stringify(ix) : r.ativo}));
  await p.goto(`http://127.0.0.1:${porta}/monitor/${PAG[pg]}/${hash ? "#" + hash : ""}`);
  await p.waitForFunction(() => window.PA && window.PA.B && window.PA.A && document.getElementById("frase").textContent);
  await p.waitForTimeout(150);
  p._ctx = ctx; p._erros = erros;
  return p;
}
for (const [pg, cl, hash] of [["forex", "fx", "EURUSD"], ["besst", "besst", ""], ["lisboa", "pt", ""]]) {
  await caso(`${pg} com índice real do coletor: abre, sem erro, selects em uma linha, sem rolagem horizontal`, async () => {
    const p = await abrirReal(pg, cl, hash);
    const a = await ret(p, "#lst"), b = await ret(p, "#atv"), f = await ret(p, "#faixa");
    assert.ok(Math.abs(a.top - b.top) < 1 && a.right <= b.left + 1, "dois selects na mesma linha");
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(f.height, {forex: 66, besst: 96, lisboa: 80}[pg], "altura fixa da faixa");
    assert.deepEqual(p._erros, []);
    await foto(p, pg + "-360-indice-real");
    await p._ctx.close();
  });
}
await caso("besst real: faixa com Buscar e 141 itens não muda o gráfico; ativo sem arquivo fica desabilitado", async () => {
  const p = await abrirReal("besst", "besst");
  const antes = await ret(p, "#g");
  await trocarLista(p, "C");
  const depois = await ret(p, "#g"), f = await ret(p, "#faixa");
  assert.ok(Math.abs(antes.top - depois.top) < 1 && Math.abs(antes.height - depois.height) < 1, "gráfico na mesma posição e altura");
  assert.equal(f.height, 96);
  const off = await p.evaluate(() => [...document.querySelectorAll("#atv option")].filter(o => o.disabled).length);
  assert.ok(off >= 30, "ativos sem arquivo desabilitados: " + off);
  await foto(p, "besst-360-indice-real-lista-c");
  await p._ctx.close();
});
await caso("lisboa real: título de 42 caracteres + linha fixa cabem na faixa de 80 px sem estourar", async () => {
  const p = await abrirReal("lisboa", "pt");
  await trocarLista(p, "C");
  const info = await p.evaluate(() => { const f = document.getElementById("faixa"), l = document.getElementById("linha"); return {sh: f.scrollHeight, ch: f.clientHeight, t: l.textContent, lh: l.getBoundingClientRect().bottom - f.getBoundingClientRect().top}; });
  assert.ok(info.t.startsWith("Principais pagadoras (critérios do painel)") && info.t.length > 42);
  assert.ok(info.sh <= info.ch, `conteúdo da faixa cabe: ${info.sh} <= ${info.ch}`);
  await foto(p, "lisboa-360-indice-real-lista-c");
  await p._ctx.close();
});

await browser.close();
srv.close();
if (falhas) { console.log(`\n${falhas} caso(s) com falha`); process.exit(1); }
console.log("\ntodos os casos passaram");
