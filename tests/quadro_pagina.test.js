// Executa a página Quadro do BESST em jsdom, com fetch simulado.
// Rodar: npm i --no-save jsdom@26.1.0 && node --test tests/quadro_pagina.test.js
// No CI (variável CI definida), a falta do jsdom é ERRO, não pulo silencioso.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
let JSDOM;
try { ({JSDOM} = require("jsdom")); } catch (e) {
  if (process.env.CI) { console.error("jsdom ausente no CI: instale antes de rodar"); process.exit(1); }
  console.log("jsdom ausente: teste ignorado (fora do CI)"); process.exit(0);
}
const R = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(R, "carteiras/besst-quadro/index.html"), "utf8");
const ordemJs = fs.readFileSync(path.join(R, "carteiras/besst-cotacoes/ordem.js"), "utf8");
const quadroJs = fs.readFileSync(path.join(R, "carteiras/besst-quadro/quadro.js"), "utf8");
const leg0 = JSON.parse(fs.readFileSync(path.join(R, "carteiras/besst-quadro/legenda.json"), "utf8"));
const painel0 = JSON.parse(fs.readFileSync(path.join(R, "dados/besst/painel.json"), "utf8"));
const estatais0 = {atualizado: "2026-11-02", empresas: []};
const fund0 = JSON.parse(fs.readFileSync(path.join(R, "dados/besst/fundamentos.json"), "utf8"));
const clone = (x) => JSON.parse(JSON.stringify(x));
const empresas = new Set(painel0.papeis.map(p => (p.empresa || p.ticker).trim())).size;

async function abrir({painel = painel0, estatais = estatais0, fund = fund0, query = "?vista=quadro&modo=iniciante", agora, semModal = false, falhaEstatais = false, falhaFund = false, preparar} = {}) {
  const erros = [];
  const dom = new JSDOM(html, {url: "https://x.test/carteiras/besst-quadro/" + query, runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(w) {
      w.fetch = (u) => {
        if ((u.includes("estatais.json") && falhaEstatais) || (u.includes("fundamentos.json") && falhaFund)) return Promise.resolve({ok: false, status: 404, json: () => Promise.reject(new Error("404"))});
        const corpo = u.includes("painel.json") ? painel : u.includes("estatais.json") ? estatais : u.includes("fundamentos.json") ? fund : leg0;
        return Promise.resolve({ok: true, json: () => Promise.resolve(clone(corpo))});
      };
      w.matchMedia = () => ({matches: false});
      if (preparar) preparar(w);
      const D = w.HTMLDialogElement && w.HTMLDialogElement.prototype;
      if (D && !semModal) {
        D.showModal = function () { this.setAttribute("open", ""); };
        D.close = function () { this.removeAttribute("open"); setTimeout(() => this.dispatchEvent(new w.Event("close")), 0); };
      } else if (D) { delete D.showModal; delete D.close; delete w.Object.hasOwn; /* navegador antigo: sem dialog nem Object.hasOwn */ }
      w.eval(ordemJs); w.eval(quadroJs);
      if (agora) { const Dt = w.Date; w.Date = class extends Dt { constructor(...a) { super(...(a.length ? a : [agora])); } static now() { return agora; } }; }
      w.addEventListener("error", (e) => erros.push(e.message));
      w.console.error = (...a) => erros.push(a.join(" "));
    }});
  // As tags <script src> não carregam em jsdom sem recursos; os módulos foram injetados acima.
  await new Promise(r => setTimeout(r, 200));
  return {w: dom.window, d: dom.window.document, erros, fechar: () => dom.window.close()};
}
const botoes = (d) => [...d.querySelectorAll("#area button.el")];
const d0 = (o) => o.d;

test("vista Quadro: blocos de setor encostados (tabela periódica), sem faixa de títulos; uma célula por empresa", async () => {
  const {d, erros, fechar} = await abrir();
  assert.deepEqual(erros, []);
  const b = botoes(d); assert.equal(b.length, empresas);
  assert.equal(new Set(b.map(x => x.dataset.codigo)).size, b.length);
  assert.equal(d.querySelectorAll("#area table, #area thead").length, 0, "sem tabela com cabeçalho fixo de setores");
  assert.equal(d.querySelectorAll(".periodica").length, 2, "grade e bloco à parte");
  const grade = d.querySelectorAll(".periodica")[0], blocos = [...grade.querySelectorAll("section.bloco-setor")];
  assert.ok(blocos.length >= 1 && blocos.length <= 5);
  for (const bl of blocos) {
    assert.match(bl.getAttribute("aria-label"), /^(Bancos|Energia|Seguros|Saneamento|Telecomunicações), \d+ empresas?$/);
    assert.match(bl.getAttribute("style"), /--cols:\d+/);
    assert.ok(bl.querySelector(".bloco-nome").textContent.length > 0, "nome do setor na borda do bloco");
  }
  const ordem = blocos.map(bl => bl.getAttribute("aria-label").split(",")[0]);
  const BESST = ["Bancos", "Energia", "Seguros", "Saneamento", "Telecomunicações"];
  assert.deepEqual(ordem, BESST.filter(x => ordem.includes(x)), "blocos na ordem B-E-S-S-T");
  assert.equal(d.querySelectorAll(".legenda-setores li").length, 5, "legenda de cores com os 5 setores");
  fechar();
});

test("vista Um setor por vez: mesmas células, uma tabela por setor", async () => {
  const {d, erros, fechar} = await abrir({query: "?vista=setores"});
  assert.deepEqual(erros, []);
  assert.equal(botoes(d).length, empresas); assert.equal(d.querySelectorAll("table.s").length, 5);
  fechar();
});

test("Iniciante: nenhum valor em R$; Completo traz teto robusto, margem e liquidez só na ficha", async () => {
  const {d, fechar} = await abrir();
  botoes(d).find(x => x.dataset.codigo === "BBAS3").click();
  const visivel = d.querySelector(".wrap").textContent + d.getElementById("ficha").textContent;
  assert.ok(!visivel.includes("R$"), "Iniciante não mostra R$");
  fechar();
  const c = await abrir({query: "?vista=quadro&modo=completo"});
  assert.ok(!c.d.getElementById("area").textContent.includes("R$"), "o quadro nunca mostra R$");
  botoes(c.d).find(x => x.dataset.codigo === "BBAS3").click();
  const fc = c.d.getElementById("ficha-corpo").textContent;
  const bb = painel0.papeis.find(p => p.ticker === "BBAS3");
  if (typeof bb.preco_teto_robusto === "number") assert.ok(fc.includes(bb.preco_teto_robusto.toLocaleString("pt-BR", {minimumFractionDigits: 2, maximumFractionDigits: 2})), "teto robusto igual ao painel");
  assert.match(fc, /liquidez média 3 meses: R\$/); assert.match(fc, /Preço-teto robusto: R\$ [\d.,]+; margem robusta: -?[\d.,]+%/);
  assert.match(fc, /nota \d de 3/);
  c.fechar();
});

for (const semModal of [false, true]) {
  test(`ficha ${semModal ? "sem" : "com"} showModal: abre, foco no Fechar, Esc fecha e devolve o foco`, async () => {
    const {w, d, erros, fechar} = await abrir({semModal});
    const b = botoes(d)[3]; b.focus(); b.click();
    const dlg = d.getElementById("ficha");
    assert.ok(dlg.hasAttribute("open")); assert.equal(d.activeElement.id, "ficha-fechar");
    assert.match(d.getElementById("ficha-titulo").textContent, new RegExp(b.dataset.codigo));
    d.dispatchEvent(new w.KeyboardEvent("keydown", {key: "Escape", bubbles: true}));
    await new Promise(r => setTimeout(r, 10));
    assert.ok(!dlg.hasAttribute("open")); assert.equal(d.activeElement.dataset.codigo, b.dataset.codigo);
    b.click(); d.getElementById("ficha-fechar").click();
    await new Promise(r => setTimeout(r, 10));
    assert.ok(!dlg.hasAttribute("open")); assert.equal(d.activeElement.dataset.codigo, b.dataset.codigo);
    // célula com alerta e situação especial (usa os textos da legenda)
    const esp = botoes(d).find(x => x.dataset.codigo === "BSLI3"); esp.click();
    assert.match(d.getElementById("ficha-corpo").textContent, /Situação especial/); d.getElementById("ficha-fechar").click();
    assert.deepEqual(erros, []); fechar();
  });
}

test("XSS: dados com HTML não viram elementos", async () => {
  const p = clone(painel0), x = '<img src=x onerror="window.__pwn=1">';
  p.papeis.forEach(a => { a.empresa = x + a.ticker; a.alertas_texto = [x]; a.controlador = x; if (a.situacao_especial) a.situacao_especial.descricao = x; });
  p.gerado_em = x; p.fase = x;
  const {w, d, erros, fechar} = await abrir({painel: p, query: "?vista=quadro&modo=completo"});
  botoes(d).forEach(b => { b.click(); d.getElementById("ficha-fechar").click(); });
  assert.equal(d.querySelectorAll("img").length, 0); assert.equal(w.__pwn, undefined); assert.deepEqual(erros, []);
  fechar();
});

test("painel malformado e controle indisponível não quebram a página", async () => {
  for (const painel of [{}, {papeis: "x"}, {papeis: []}, null]) {
    const {d, erros, fechar} = await abrir({painel});
    assert.match(d.getElementById("area").textContent, /formato inesperado|Não foi possível/); assert.deepEqual(erros, []); fechar();
  }
  const {d, erros, fechar} = await abrir({falhaEstatais: true});
  assert.equal(botoes(d).length, empresas); assert.match(d.getElementById("status").textContent, /controle conferido em —/); assert.deepEqual(erros, []);
  fechar();
});

test("dados atrasados geram aviso em texto", async () => {
  // relativo ao pregão de referência do painel (que os coletores atualizam), para o teste não envelhecer
  const agora = Date.parse(painel0.pregao_referencia + "T15:00:00Z") + 10 * 864e5;
  const {d, fechar} = await abrir({agora});
  const st = d.getElementById("status");
  assert.ok(st.classList.contains("alerta")); assert.match(st.textContent, /faltam \d+ pregão/);
  fechar();
});

test("textos obrigatórios aparecem antes do quadro; localStorage só com prefixo besst-quadro-", async () => {
  const {w, d, fechar} = await abrir();
  const quadro = d.getElementById("quadro"), antes = (el) => !!(el.compareDocumentPosition(quadro) & w.Node.DOCUMENT_POSITION_FOLLOWING);
  for (const [id, t] of [["aviso", "Res. CVM 20/2021"], ["aviso", "Material educativo"], ["naodiz", "O que este quadro não diz"], ["status", "Dados do Monitor BESST"], ["status", "controle conferido em 02/11/2026"]]) {
    const el = d.getElementById(id); assert.ok(el.textContent.includes(t), t); assert.ok(antes(el), id + " antes do quadro");
  }
  d.querySelector("[data-modo=completo]").click(); d.querySelector("[data-vista=setores]").click();
  for (let i = 0; i < w.localStorage.length; i++) assert.match(w.localStorage.key(i), /^besst-quadro-/);
  assert.match(w.location.search, /modo=completo/); assert.match(w.location.search, /vista=setores/);
  fechar();
});

test("Completo: nenhuma ficha cita nome de método, juízo sobre o preço ou 'preço mostrado'; controlador 'verificar' vira 'a conferir'", async () => {
  const {d, erros, fechar} = await abrir({query: "?vista=quadro&modo=completo"});
  for (const b of botoes(d)) {
    b.click(); const t = d.getElementById("ficha-corpo").textContent;
    const RE = /baz[i]n|pechincha|pre[çc]o mostrado|cota[çc][ãa]o exibida|comprar ou vender/i;
    assert.ok(!RE.test(t), b.dataset.codigo + ": " + (t.match(new RegExp(".{0,40}(" + RE.source + ").{0,20}", "i")) || [""])[0]);
    assert.ok(!/controlador: verificar/i.test(t), b.dataset.codigo);
    assert.ok(!/(\d) de (\d)/.test(t) || (([, n, m]) => +n <= +m)(t.match(/(\d) de (\d)/)), b.dataset.codigo + ": anos impossíveis");
    d.getElementById("ficha-fechar").click();
  }
  assert.deepEqual(erros, []); fechar();
});

test("células nunca mostram contagem impossível de anos", async () => {
  const {d, fechar} = await abrir();
  for (const b of botoes(d)) { const m = b.querySelector(".anos").textContent.match(/^(\d) de (\d)$/); if (m) assert.ok(+m[1] <= +m[2], b.dataset.codigo); }
  fechar();
});

test("célula: letra de controle, margem e DY médio (sem selos); sem fundamentos a página segue", async () => {
  const {d, erros, fechar} = await abrir();
  const b = botoes(d).find(x => x.dataset.codigo === "BBDC4");
  assert.equal(b.querySelector(".selos"), null, "sem selos T A L Q na célula");
  const bbd = painel0.papeis.find(p => p.ticker === "BBDC4");
  assert.equal(b.querySelector(".dy").textContent, "DY " + bbd.dy_medio.toLocaleString("pt-BR", {minimumFractionDigits: 1, maximumFractionDigits: 1}) + "%");
  assert.match(b.querySelector(".marca").textContent, /^[PFEXR?]( ※)?$/);
  // margem robusta na célula, igual ao painel, com o sinal do Monitor (+ abaixo do teto)
  const bb = painel0.papeis.find(p => p.ticker === "BBAS3"), cel = botoes(d).find(x => x.dataset.codigo === "BBAS3");
  const esperado = (bb.margem_robusta > 0 ? "+" : "−") + Math.abs(bb.margem_robusta).toLocaleString("pt-BR", {minimumFractionDigits: 1, maximumFractionDigits: 1}) + "%";
  assert.equal(cel.querySelector(".margem").textContent, esperado); assert.match(cel.getAttribute("aria-label"), /margem robusta/);
  // margem negativa vira barrinha de calor (sem número); positiva continua número
  const Qw = d.defaultView.QuadroBESST;
  let negativas = 0;
  for (const x of botoes(d)) {
    const p = painel0.papeis.find(q => q.ticker === x.dataset.codigo), mg = x.querySelector(".margem"), n = Qw.nivelCalor(p.margem_robusta);
    if (x.closest(".periodica") !== d.querySelectorAll(".periodica")[0]) continue; // bloco à parte mostra o motivo
    if (n > 0) {
      negativas++;
      assert.equal(mg.querySelector(".calor").className, "calor n" + n, x.dataset.codigo);
      assert.equal(mg.querySelectorAll(".calor i.on").length, n, x.dataset.codigo);
      assert.ok(!/−|-\d/.test(mg.textContent), x.dataset.codigo + ": sem número negativo");
      assert.match(x.getAttribute("aria-label"), new RegExp("barra de calor " + n + " de 5"));
    } else assert.equal(mg.querySelector(".calor"), null, x.dataset.codigo);
  }
  assert.ok(negativas > 0, "há células acima do teto no painel");
  const sb = botoes(d).find(x => x.dataset.codigo === "SBSP3");
  assert.ok(sb, "SBSP3 na grade"); assert.equal(sb.querySelectorAll(".margem .calor i.on").length, 5, "SBSP3 −601,6% → nível 5");
  assert.equal(d.querySelectorAll(".chave-calor .item").length, 5, "legenda da barrinha com 5 níveis");
  assert.match(b.getAttribute("aria-label"), /DY médio \(até 5 anos\): /);
  for (const x of botoes(d)) assert.ok(!/background/.test(x.getAttribute("style") || ""), "nenhuma célula com fundo próprio");
  fechar();
  const s = await abrir({falhaFund: true});
  assert.equal(botoes(s.d).length, empresas, "sem fundamentos a página segue");
  // Cemig tem classes em faixas diferentes: a célula marca "+" e o aria-label explica
  const cm = botoes(d0(s)).find(x => x.dataset.codigo === "CMIG4");
  if (cm) { assert.match(cm.querySelector(".sim").textContent, /\+$/); assert.match(cm.getAttribute("aria-label"), /outra faixa/); }
  assert.deepEqual(s.erros, []); s.fechar();
});

test("vista Um setor por vez também mostra a legenda da barrinha de calor", async () => {
  const {d, fechar} = await abrir({query: "?vista=setores"});
  assert.equal(d.querySelectorAll(".chave-calor .item").length, 5); fechar();
});

test("ordem de leitura em cada setor: faixas em ordem e, dentro da faixa, maior liquidez primeiro", async () => {
  const {w, d, fechar} = await abrir({query: "?vista=setores"});
  const Q = w.QuadroBESST, O = w.OrdemBESST, ps = O.validar(clone(painel0)).papeis, ref = O.dataPredominante(ps);
  // Array.from: compara no mesmo "realm" do node (arrays criados na janela do jsdom têm outro protótipo)
  const r = Q.posicionar(ps, {atraso: (x) => Q.contarPregoes(x, ref, O.pregaoAnterior), limiteAtraso: O.ATRASO_MAX_PREGOES});
  const tabelas = [...d.querySelectorAll("table.s")];
  r.setores.forEach((s, i) => {
    const naTela = [...tabelas[i].querySelectorAll("tbody")[0].querySelectorAll("button.el")].map(b => b.dataset.codigo);
    assert.deepEqual(naTela, Array.from(Q.sequencia(r, s), c => c.codigo), s);
  });
  fechar();
});

/* Correções de 25/12/2026: a ficha não pode contradizer o Monitor nem a célula. */
test("teto que não se aplica: a ficha diz o motivo e não mostra barrinha, teto nem margem (nos dois modos)", async () => {
  for (const modo of ["iniciante", "completo"]) {
    const {w, d, erros, fechar} = await abrir({query: "?vista=quadro&modo=" + modo});
    const Q = w.QuadroBESST; let sem = 0, comBarra = 0;
    for (const b of botoes(d)) {
      const p = painel0.papeis.find(q => q.ticker === b.dataset.codigo), noBloco = b.closest(".periodica") !== d.querySelectorAll(".periodica")[0];
      b.click(); const t = d.getElementById("ficha-corpo").querySelector("dd").textContent; d.getElementById("ficha-fechar").click();
      if (noBloco) {
        assert.doesNotMatch(t, /Barrinha de calor|Preço-teto robusto: R\$|margem robusta:/, `${modo} ${b.dataset.codigo}: ${t.slice(0, 160)}`);
        assert.doesNotMatch(t, /não calcula/, `${b.dataset.codigo}: o Monitor calcula, mas não aplica`);
        if (/Teto não se aplica/.test(t)) { sem++; assert.ok(t.includes(leg0.sem_teto_motivos[Q.motivoSemTeto(p)]), `${b.dataset.codigo}: falta o motivo`); }
      } else {
        const n = Q.nivelCalor(p.margem_robusta);
        if (n) { comBarra++; assert.ok(t.includes(`Barrinha de calor: ${n} de 5`), `${b.dataset.codigo}: nível igual ao da célula`); }
        else assert.doesNotMatch(t, /Barrinha de calor/, b.dataset.codigo);
      }
    }
    assert.ok(sem > 0 && comBarra > 0, "o painel tem os dois casos"); assert.deepEqual(erros, []); fechar();
  }
});

test("nota de qualidade em número só no Completo, como a página promete", async () => {
  const conta = async (modo) => {
    const {d, fechar} = await abrir({query: "?vista=quadro&modo=" + modo}); let n = 0;
    for (const b of botoes(d)) { b.click(); if (/nota \d de 3/.test(d.getElementById("ficha-corpo").textContent)) n++; d.getElementById("ficha-fechar").click(); }
    fechar(); return n;
  };
  assert.equal(await conta("iniciante"), 0); assert.ok(await conta("completo") > 0);
});

test("ficha sem as letras e os textos dos selos retirados da célula em 12/12/2026", async () => {
  const {d, fechar} = await abrir();
  for (const cod of ["BBAS3", "FIQE3"]) {
    botoes(d).find(x => x.dataset.codigo === cod).click(); const c = d.getElementById("ficha-corpo");
    for (const li of c.querySelectorAll("li")) assert.doesNotMatch(li.textContent, /^[✓·?] [TALQ], /, li.textContent);
    assert.doesNotMatch(c.textContent, /\bselos?\b|\* = nota/i, cod); d.getElementById("ficha-fechar").click();
  }
  fechar();
});

test("link direto: #quadro continua no endereço e a página vai até o quadro depois de montada", async () => {
  const vistos = [];
  const preparar = (w) => { w.Element.prototype.scrollIntoView = function () { vistos.push([this.id, w.document.querySelectorAll("#area button.el").length]); }; };
  const a = await abrir({query: "?vista=quadro&modo=iniciante#quadro", preparar});
  assert.equal(a.w.location.hash, "#quadro"); assert.deepEqual(vistos, [["quadro", empresas]], "rola uma vez, com as células já desenhadas");
  a.d.querySelector("[data-modo=completo]").click();
  assert.equal(a.w.location.hash, "#quadro", "trocar o modo não apaga a âncora"); assert.match(a.w.location.search, /modo=completo/); assert.equal(vistos.length, 1, "trocar o modo não rola a página");
  a.fechar(); vistos.length = 0;
  const b = await abrir({preparar}); assert.deepEqual(vistos, [], "sem âncora a página não se mexe"); b.fechar();
  const c = await abrir({query: "?vista=quadro#%E0%A4%A", preparar}); assert.deepEqual(c.erros, [], "âncora malformada não quebra a página"); assert.equal(botoes(c.d).length, empresas); c.fechar();
});
