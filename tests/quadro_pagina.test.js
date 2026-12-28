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
const leituraJs = fs.readFileSync(path.join(R, "carteiras/besst-quadro/leitura.js"), "utf8");
const leg0 = JSON.parse(fs.readFileSync(path.join(R, "carteiras/besst-quadro/legenda.json"), "utf8"));
const painel0 = JSON.parse(fs.readFileSync(path.join(R, "dados/besst/painel.json"), "utf8"));
const estatais0 = {atualizado: "2026-11-02", empresas: []};
const fund0 = JSON.parse(fs.readFileSync(path.join(R, "dados/besst/fundamentos.json"), "utf8"));
const clone = (x) => JSON.parse(JSON.stringify(x));
const empresas = new Set(painel0.papeis.map(p => (p.empresa || p.ticker).trim())).size;

async function abrir({painel = painel0, estatais = estatais0, fund = fund0, query = "?vista=quadro&modo=iniciante", agora, semModal = false, falhaEstatais = false, falhaFund = false, falhaPainel = false, largura = null, preparar} = {}) {
  const erros = [];
  const dom = new JSDOM(html, {url: "https://x.test/carteiras/besst-quadro/" + query, runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(w) {
      w.fetch = (u) => {
        if ((u.includes("estatais.json") && falhaEstatais) || (u.includes("fundamentos.json") && falhaFund) || (u.includes("painel.json") && falhaPainel)) return Promise.resolve({ok: false, status: 404, json: () => Promise.reject(new Error("404"))});
        const corpo = u.includes("painel.json") ? painel : u.includes("estatais.json") ? estatais : u.includes("fundamentos.json") ? fund : leg0;
        return Promise.resolve({ok: true, json: () => Promise.resolve(clone(corpo))});
      };
      w.matchMedia = () => ({matches: false});
      if (largura) Object.defineProperty(w.HTMLElement.prototype, "clientWidth", {configurable: true, get() { return typeof largura === "function" ? largura() : largura; }});
      if (preparar) preparar(w);
      const D = w.HTMLDialogElement && w.HTMLDialogElement.prototype;
      if (D && !semModal) {
        D.showModal = function () { this.setAttribute("open", ""); };
        D.close = function () { this.removeAttribute("open"); setTimeout(() => this.dispatchEvent(new w.Event("close")), 0); };
      } else if (D) { delete D.showModal; delete D.close; delete w.Object.hasOwn; /* navegador antigo: sem dialog nem Object.hasOwn */ }
      w.eval(ordemJs); w.eval(quadroJs); w.eval(leituraJs);
      if (agora) { const Dt = w.Date; w.Date = class extends Dt { constructor(...a) { super(...(a.length ? a : [agora])); } static now() { return agora; } }; }
      w.addEventListener("error", (e) => erros.push(e.message));
      w.console.error = (...a) => erros.push(a.join(" "));
    }});
  // As tags <script src> não carregam em jsdom sem recursos; os módulos foram injetados acima.
  // Espera a página terminar de carregar (ou de falhar), em vez de um tempo fixo.
  for (let i = 0; i < 300 && /^Carregando/.test(dom.window.document.getElementById("status").textContent); i++) await new Promise(r => setTimeout(r, 10));
  await new Promise(r => setTimeout(r, 5));
  return {w: dom.window, d: dom.window.document, erros, fechar: () => dom.window.close()};
}
const botoes = (d) => [...d.querySelectorAll("#area button.el")];
const celulaDe = (d, cod) => botoes(d).find(x => x.dataset.codigo === cod);
/* Itens da ficha aberta: rótulo (dt) → texto (dd). */
const itens = (d) => Object.fromEntries([...d.querySelectorAll("#ficha-corpo dl > div")].map(x => [x.querySelector("dt").textContent, x.querySelector("dd").textContent]));
const naGrade = (d, b) => b.closest(".periodica") === d.querySelectorAll(".periodica")[0];
const br1 = (x) => Math.abs(x).toLocaleString("pt-BR", {minimumFractionDigits: 1, maximumFractionDigits: 1});
const d0 = (o) => o.d;

test("vista Quadro: blocos de setor encostados (tabela periódica), sem faixa de títulos; uma célula por empresa", async () => {
  const {d, erros, fechar} = await abrir();
  assert.deepEqual(erros, []);
  const b = botoes(d); assert.equal(b.length, empresas);
  assert.equal(new Set(b.map(x => x.dataset.codigo)).size, b.length);
  assert.equal(d.querySelectorAll("#area table, #area thead").length, 0, "sem tabela com cabeçalho fixo de setores");
  assert.equal(d.querySelectorAll(".periodica").length, 2, "grade e bloco à parte");
  const grade = d.querySelectorAll(".periodica")[0], blocos = [...grade.querySelectorAll(".bloco-setor")];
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

test("vista Um setor por vez: mesmas células, um painel por setor, em listas", async () => {
  const {d, erros, fechar} = await abrir({query: "?vista=setores"});
  assert.deepEqual(erros, []);
  assert.equal(botoes(d).length, empresas); assert.equal(d.querySelectorAll(".setor").length, 5); assert.equal(d.querySelectorAll("#area table").length, 0);
  assert.deepEqual([...d.querySelectorAll(".setor h3")].map(x => x.textContent.split(" · ")[0]), ["Bancos", "Energia", "Seguros", "Saneamento", "Telecomunicações"]);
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
  const cru = c.d.getElementById("ficha-corpo").textContent, fc = cru.replace(/\u00a0/g, " ");
  assert.doesNotMatch(cru, /R\$ \d/, "R$ não se separa do número na quebra de linha");
  const bb = painel0.papeis.find(p => p.ticker === "BBAS3");
  if (typeof bb.preco_teto_robusto === "number") assert.ok(fc.includes("Preço-teto robusto: R$ " + bb.preco_teto_robusto.toLocaleString("pt-BR", {minimumFractionDigits: 2, maximumFractionDigits: 2})), "teto robusto igual ao painel");
  assert.match(fc, /Negociação, média de 3 meses: [^(]+\(R\$ [\d.,]+ \w+ por dia; mínimo: R\$ 500 mil\)/); assert.match(fc, /margem robusta: [+−][\d.,]+%/);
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
    assert.match(itens(d)["Alertas do Monitor"], /Data do fato: \d{2}\/\d{2}\/\d{4}/); d.getElementById("ficha-fechar").click();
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
    assert.match(d.getElementById("area").textContent, /vieram com defeito|Não foi possível/); assert.deepEqual(erros, []);
    assert.ok([...d.querySelectorAll("#area button")].some(b => b.textContent === "Tentar de novo")); assert.ok(d.querySelector('#area a[href="../monitor-besst/"]'));
    assert.ok(d.getElementById("exibicao").hidden, "controle que não funciona sai da tela"); assert.equal(d.getElementById("status").textContent, "O quadro não carregou."); fechar();
  }
  const {d, erros, fechar} = await abrir({falhaEstatais: true});
  assert.equal(botoes(d).length, empresas); assert.match(d.getElementById("status").textContent, /a data da pesquisa de controle não carregou/); assert.deepEqual(erros, []);
  fechar();
});

test("dados atrasados geram aviso em texto: poucos pregões, muitos pregões e data ilegível", async () => {
  // relativo ao pregão de referência do painel (que os coletores atualizam), para o teste não envelhecer
  const O = require(path.join(R, "carteiras/besst-cotacoes/ordem.js")), ref = O.dataPredominante(painel0.papeis), em = (n) => Date.parse(ref + "T15:00:00Z") + n * 864e5;
  const primeiro = (estado) => { for (let n = 1; n < 60; n++) if (O.situacao(ref, em(n)).estado === estado) return n; };  // feriados e fins de semana mudam a conta
  const dias = async (n, painel) => { const o = await abrir({agora: em(n), painel}), st = o.d.getElementById("status"), x = [st.classList.contains("alerta"), st.textContent]; o.fechar(); return x; };
  let [a, t] = await dias(primeiro("atrasado")); assert.ok(a, t); assert.match(t, /atrasados em (1 pregão \(dia|[2-5] pregões \(dias) de bolsa aberta\)\. A distância até o teto pode ter mudado/);
  [a, t] = await dias(primeiro("muito_atrasado")); assert.ok(a, t); assert.match(t, /atrasados em \d+ pregões \(dias de bolsa aberta\)\. O quadro não mostra a situação de hoje/);
  const sem = clone(painel0); sem.papeis.forEach(p => { p.data = "ontem"; }); sem.pregao_referencia = "x";
  [a, t] = await dias(0, sem); assert.ok(a, t); assert.match(t, /a data dos preços não pôde ser lida/);
});

test("textos obrigatórios aparecem antes do quadro; localStorage só com prefixo besst-quadro-", async () => {
  const {w, d, fechar} = await abrir();
  const quadro = d.getElementById("quadro"), antes = (el) => !!(el.compareDocumentPosition(quadro) & w.Node.DOCUMENT_POSITION_FOLLOWING);
  for (const [id, t] of [["aviso", "Res. CVM 20/2021"], ["aviso", "Material educativo"], ["naodiz", "O que este quadro não diz"], ["status", "Dados do Monitor BESST"], ["status", "controle conferido em 02/11/2026"], ["naodiz", "Célula sem o triângulo de alerta não quer dizer ação segura"]]) {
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

test("célula: letra de controle, margem e DY médio, sem selos; sem fundamentos a página segue", async () => {
  const {d, erros, fechar} = await abrir();
  const b = celulaDe(d, "BBDC4"), bbd = painel0.papeis.find(p => p.ticker === "BBDC4");
  assert.equal(b.querySelector(".selos"), null, "sem selos T A L Q na célula");
  assert.equal(b.querySelector(".dy").textContent, "DY " + br1(bbd.dy_medio) + "%"); assert.match(b.getAttribute("aria-label"), /DY médio \(até 5 anos\): /);
  for (const x of botoes(d)) { assert.match(x.querySelector(".marca").textContent, /^[PFEXR?]$/); assert.ok(x.getAttribute("aria-label").startsWith(x.dataset.codigo + ", "), "o nome acessível começa pelo que se vê"); assert.match(x.getAttribute("aria-label"), /Abrir ficha\.$/); }
  // margem robusta na célula, igual ao painel, com o sinal do Monitor (+ abaixo do teto); acima do teto vira barrinha, sem número
  const Qw = d.defaultView.QuadroBESST; let negativas = 0, positivas = 0;
  for (const x of botoes(d).filter(y => naGrade(d, y))) {
    const p = painel0.papeis.find(q => q.ticker === x.dataset.codigo), mg = x.querySelector(".margem"), n = Qw.nivelCalor(p.margem_robusta);
    assert.match(x.getAttribute("aria-label"), new RegExp("margem robusta " + br1(p.margem_robusta).replace(".", "\\.") + "%"));
    if (n > 0) {
      negativas++;
      assert.equal(mg.querySelector(".calor").className, "calor n" + n, x.dataset.codigo); assert.equal(mg.querySelectorAll(".calor i.on").length, n, x.dataset.codigo);
      assert.equal(mg.textContent, "", x.dataset.codigo + ": sem número negativo"); assert.match(x.getAttribute("aria-label"), new RegExp("cotação acima do teto\\), barra de calor " + n + " de 5"));
    } else { positivas++; assert.equal(mg.querySelector(".calor"), null, x.dataset.codigo); assert.equal(mg.textContent.replace(" ?", ""), (p.margem_robusta > 0 ? "+" : "") + br1(p.margem_robusta) + "%", x.dataset.codigo); }
  }
  assert.ok(negativas > 0 && positivas > 0, "o painel tem os dois casos");
  assert.equal(d.querySelectorAll(".chave-calor .item").length, 5, "legenda da barrinha com 5 níveis");
  for (const x of botoes(d)) assert.ok(!/background/.test(x.getAttribute("style") || ""), "nenhuma célula com fundo próprio");
  fechar();
  const s = await abrir({falhaFund: true});
  assert.equal(botoes(s.d).length, empresas, "sem fundamentos a página segue"); celulaDe(s.d, "BBAS3").click();
  assert.match(itens(s.d)["Critérios do Monitor, um por um"], /a nota não carregou/, "falha do arquivo não vira 'sem nota'"); s.d.getElementById("ficha-fechar").click();
  // Cemig tem classes em faixas diferentes: a célula marca "+" e o aria-label explica
  const cm = celulaDe(s.d, "CMIG4");
  if (cm) { assert.match(cm.querySelector(".sim").textContent, /\+$/); assert.match(cm.getAttribute("aria-label"), /outra faixa/); }
  assert.deepEqual(s.erros, []); s.fechar();
});

test("triângulo da célula e da ficha: igual ao nível de alerta do Monitor, com texto para quem ouve a tela", async () => {
  const {d, fechar} = await abrir(); const visto = {};
  for (const x of botoes(d)) {
    const p = painel0.papeis.find(q => q.ticker === x.dataset.codigo), nivel = p.nivel_alerta || "sem_dado", al = [...x.querySelectorAll(".al")]; visto[nivel] = (visto[nivel] || 0) + 1;
    assert.deepEqual(al.map(s => s.getAttribute("class")), nivel === "grave" || nivel === "atencao" ? ["al " + nivel] : [], x.dataset.codigo);
    for (const s of al) assert.equal(s.getAttribute("aria-hidden"), "true"); assert.ok(x.getAttribute("aria-label").includes(leg0.celula.alerta[nivel]), x.dataset.codigo);
    x.click(); const f = d.querySelector("#ficha-corpo .nivel"); assert.deepEqual([...f.querySelectorAll(".al")].map(s => s.getAttribute("class")), al.map(s => s.getAttribute("class")), x.dataset.codigo);
    assert.match(f.textContent, {grave: /^Grave: o Monitor não aplica/, atencao: /^Atenção: há \d+ pontos? a conferir/, ok: /^Nenhum alerta automático/, sem_dado: /^Sem avaliação/}[nivel], x.dataset.codigo);
    assert.equal(d.querySelectorAll("#ficha-corpo .nivel ~ ul > li").length, (p.alertas || []).length, x.dataset.codigo + ": um item por alerta do Monitor"); d.getElementById("ficha-fechar").click();
  }
  assert.ok(visto.grave > 0 && visto.atencao > 0 && visto.ok > 0, JSON.stringify(visto)); fechar();
});

test("possível falha da fonte: a contagem de anos da célula leva '?' e o nome acessível diz 'a conferir'", async () => {
  const {d, fechar} = await abrir(); let n = 0;
  for (const x of botoes(d)) {
    const p = painel0.papeis.find(q => q.ticker === x.dataset.codigo), lac = !!(p.alertas_detalhe && p.alertas_detalhe.anos_lacuna && p.alertas_detalhe.anos_lacuna.length), t = x.querySelector(".anos").textContent;
    if (t === "–") continue; if (lac) n++;
    assert.equal(/\?$/.test(t), lac, x.dataset.codigo); assert.equal(/anos com provento, a conferir/.test(x.getAttribute("aria-label")), lac, x.dataset.codigo);
  }
  assert.ok(n > 0, "o painel tem casos"); fechar();
});

test("bloco à parte: a célula mostra o motivo específico, o mesmo da ficha", async () => {
  const {w, d, fechar} = await abrir(); const Q = w.QuadroBESST, motivos = new Set();
  for (const x of botoes(d).filter(y => !naGrade(d, y))) {
    const p = painel0.papeis.find(q => q.ticker === x.dataset.codigo), t = x.querySelector(".margem.txt").textContent, k = Object.keys(leg0.bloco.curto).find(c => leg0.bloco.curto[c] === t); motivos.add(k);
    x.click(); const r = d.querySelector("#ficha-corpo .resumo").textContent; d.getElementById("ficha-fechar").click();
    if (["sem_cotacao", "cotacao_atrasada"].includes(k)) assert.ok(r.startsWith(leg0.bloco.motivos[k]), x.dataset.codigo); else { assert.equal(k, Q.motivoSemTeto(p), x.dataset.codigo); assert.ok(r.startsWith(leg0.sem_teto_motivos[k]), x.dataset.codigo); }
    assert.equal(x.querySelector(".calor"), null, x.dataset.codigo);
  }
  assert.ok(motivos.size >= 5, [...motivos].join()); fechar();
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
  const setores = [...d.querySelectorAll(".setor")];
  r.setores.forEach((s, i) => {
    const naTela = [...setores[i].querySelector("ul.casa").querySelectorAll("button.el")].map(b => b.dataset.codigo);
    assert.deepEqual(naTela, Array.from(Q.sequencia(r, s), c => c.codigo), s);
  });
  fechar();
});

/* Correções de 25/12/2026: a ficha não pode contradizer o Monitor nem a célula. */
test("teto que não se aplica: a ficha diz o motivo e não mostra barrinha, conta do teto nem margem (nos dois modos)", async () => {
  for (const modo of ["iniciante", "completo"]) {
    const {w, d, erros, fechar} = await abrir({query: "?vista=quadro&modo=" + modo});
    const Q = w.QuadroBESST; let sem = 0, comBarra = 0;
    for (const b of botoes(d)) {
      const p = painel0.papeis.find(q => q.ticker === b.dataset.codigo); b.click();
      const t = d.getElementById("ficha-corpo").textContent, it = itens(d), cheias = d.querySelectorAll("#ficha-corpo .barras i.on").length; d.getElementById("ficha-fechar").click();
      if (!naGrade(d, b)) {
        assert.doesNotMatch(t, /Barrinha da célula|Preço-teto robusto: R\$|margem robusta:/, `${modo} ${b.dataset.codigo}`); assert.ok(!("De onde vem o preço-teto robusto" in it), b.dataset.codigo);
        assert.equal(cheias, 0, b.dataset.codigo + ": nenhuma barra entra numa conta que não se aplica"); assert.doesNotMatch(t, /não calcula/, `${b.dataset.codigo}: o Monitor calcula, mas não aplica`);
        if (/não aplica o preço-teto/.test(t)) sem++;
      } else {
        const n = Q.nivelCalor(p.margem_robusta); assert.ok(cheias >= 1, b.dataset.codigo);
        if (n) { comBarra++; assert.ok(it["De onde vem o preço-teto robusto"].includes(`Barrinha da célula: ${n} de 5 partes`), `${b.dataset.codigo}: nível igual ao da célula`); } else assert.doesNotMatch(t, /Barrinha da célula/, b.dataset.codigo);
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

/* Desenho de 28/12/2026: topo curto, chave encostada nas células, modo dentro da ficha, treino. */
test("ficha: começa pelo resumo e pelos alertas; depois a conta, o DY, os critérios e o controle", async () => {
  const {d, fechar} = await abrir(); celulaDe(d, "BBAS3").click(); const corpo = d.getElementById("ficha-corpo");
  assert.ok(corpo.firstElementChild.classList.contains("resumo"));
  assert.deepEqual(Object.keys(itens(d)).filter(k => k !== "Classes de ação"), ["Alertas do Monitor", "De onde vem o preço-teto robusto", "DY médio", "Critérios do Monitor, um por um", "Tipo de controle"]);
  assert.equal(d.querySelectorAll("#ficha-corpo dl > div").length, Object.keys(itens(d)).length); assert.match(itens(d)["Critérios do Monitor, um por um"], /sem soma/); fechar();
});

test("modo dentro da ficha: troca o texto na hora, sem fechar, sem redesenhar o quadro e sem perder o foco", async () => {
  let abriu = 0; const {w, d, erros, fechar} = await abrir({preparar: (w) => { setTimeout(() => { const D = w.HTMLDialogElement.prototype, f = D.showModal; D.showModal = function () { abriu++; return f.call(this); }; }, 0); }});
  const cel = celulaDe(d, "BBAS3"); cel.click(); assert.equal(abriu, 1);
  const c = d.querySelector("#ficha [data-modo=completo]"), i = d.querySelector("#ficha [data-modo=iniciante]"); assert.equal(d.querySelectorAll("[data-modo]").length, 2, "o modo fica só na ficha");
  assert.doesNotMatch(d.getElementById("ficha-corpo").textContent, /R\$/); c.focus(); c.click();
  assert.match(d.getElementById("ficha-corpo").textContent, /R\$/); assert.equal(c.getAttribute("aria-pressed"), "true"); assert.equal(i.getAttribute("aria-pressed"), "false");
  assert.ok(d.getElementById("ficha").hasAttribute("open")); assert.equal(abriu, 1, "não abre a janela de novo"); assert.equal(d.activeElement, c); assert.ok(cel.isConnected, "a célula é a mesma");
  assert.match(w.location.search, /modo=completo/); i.click(); assert.doesNotMatch(d.getElementById("ficha-corpo").textContent, /R\$/); assert.deepEqual(erros, []); fechar();
});

test("nenhum texto da página sai como objeto, lacuna ou valor vazio, nas duas exibições e nos dois modos", async () => {
  for (const query of ["?vista=quadro&modo=iniciante", "?vista=setores&modo=completo"]) {
    const {d, fechar} = await abrir({query}), RUIM = /\[object|undefined|\bnull\b|NaN|\{\w+\}|,,|;;/; assert.doesNotMatch(d.querySelector(".wrap").textContent, RUIM);
    for (const b of botoes(d)) { assert.doesNotMatch(b.getAttribute("aria-label"), RUIM, b.dataset.codigo); b.click(); assert.doesNotMatch(d.getElementById("ficha").textContent, RUIM, b.dataset.codigo); d.getElementById("ficha-fechar").click(); } fechar();
  }
});

test("chave curta junto das células: antes da grade, com todos os sinais que a célula usa; pular células leva para depois dela", async () => {
  for (const vista of ["quadro", "setores"]) {
    const {w, d, fechar} = await abrir({query: "?vista=" + vista}); const k = d.querySelector(".chave-mini"), antes = (a, b) => !!(a.compareDocumentPosition(b) & w.Node.DOCUMENT_POSITION_FOLLOWING);
    assert.equal(d.querySelectorAll(".chave-mini").length, 1); assert.ok(antes(k, botoes(d)[0])); for (const x of ["anos com provento", "atenção", "grave", "tipo de controle", "abaixo do teto", "acima do teto", "até 5 anos", "dado a conferir", "outra classe", "Sem triângulo não quer dizer sem risco"]) assert.ok(k.textContent.includes(x), x);
    assert.equal(k.querySelectorAll("button").length, 0, "o exemplo não é botão"); const p = d.querySelector(".pular-cel"), alvo = d.querySelector(p.getAttribute("href")), bs = botoes(d);
    assert.ok(alvo && antes(p, bs[0]) && !antes(alvo, bs[0])); if (vista === "quadro") assert.ok(antes(bs.filter(b => naGrade(d, b)).pop(), alvo)); fechar();
  }
});

test("o que levar daqui: a conta de empresas com alerta é a do painel do dia", async () => {
  const {d, fechar} = await abrir(), g = botoes(d).filter(x => /30% ou mais abaixo do teto/.test(x.getAttribute("aria-label"))), a = g.filter(x => x.querySelector(".al")).length, t = d.querySelector(".licao").textContent;
  if (a > 1 && g.length > 1) assert.ok(t.includes(`${a} das ${g.length} empresas com 30% ou mais abaixo do teto têm alerta`), t);
  assert.match(t, /Nos dados de \d{2}\/\d{2}\/\d{4}|os alertas da ficha\.$/); fechar();
});

test("treino: responde, explica, não guarda nada e continua como estava depois de redesenhar", async () => {
  const {w, d, erros, fechar} = await abrir(), t = d.getElementById("treino"), qs = [...t.querySelectorAll(".questao")]; assert.equal(qs.length, 3); assert.equal(t.open, false);
  const antes = w.localStorage.length; t.open = true;
  qs.forEach((q, i) => {
    const P = leg0.treino.perguntas[i], bs = [...q.querySelectorAll("button")], errada = (P.certa + 1) % bs.length; assert.equal(bs.length, 3);
    bs[errada].click(); assert.ok(q.querySelector(".retorno").textContent.startsWith("Não é essa. A resposta é “" + P.opcoes[P.certa])); assert.ok(q.querySelector(".retorno").textContent.includes(P.explica));
    bs[P.certa].click(); assert.ok(q.querySelector(".retorno").textContent.startsWith("Isso mesmo.")); assert.deepEqual(bs.map(b => b.getAttribute("aria-pressed")), bs.map((_, k) => String(k === P.certa)));
  });
  assert.equal(w.localStorage.length, antes); d.querySelector("[data-vista=setores]").click();
  assert.equal(d.querySelectorAll("#treino").length, 1); assert.equal(d.getElementById("treino"), t); assert.equal(t.open, true); assert.ok(t.querySelector(".retorno").textContent.startsWith("Isso mesmo.")); assert.deepEqual(erros, []); fechar();
});

test("girar a tela redesenha o quadro sem perder o foco do teclado", async () => {
  let larg = 332; const {w, d, fechar} = await abrir({largura: () => larg}), b = botoes(d)[5], antes = d.querySelector(".periodica").getAttribute("style"); b.focus(); larg = 900;
  w.dispatchEvent(new w.Event("resize")); await new Promise(r => setTimeout(r, 220));
  assert.notEqual(d.querySelector(".periodica").getAttribute("style"), antes); assert.ok(!b.isConnected); assert.equal(d.activeElement.dataset.codigo, b.dataset.codigo); fechar();
});

test("largura: 4 células por linha no celular comum e no máximo o que cabe em cada tela", async () => {
  for (const [larg, n] of [[292, 3], [332, 4], [362, 4], [402, 4], [1252, null]]) {
    const {d, fechar} = await abrir({largura: larg}); const [, k] = /--n:(\d+)/.exec(d.querySelector(".periodica").getAttribute("style")); if (n) assert.equal(+k, n, larg + " px"); assert.ok(+k * 80 <= larg, larg + " px");
    assert.equal(new Set([...d.querySelectorAll(".periodica")].map(x => x.getAttribute("style"))).size, 1, "mesma largura de célula nas duas partes"); fechar();
  }
});

test("arquivo opcional que não responde não prende a página; painel fora do ar oferece nova tentativa", async () => {
  const lento = (w) => { const f = w.fetch; w.fetch = (u) => (/fundamentos|estatais/.test(u) ? new Promise(() => {}) : f(u)); const st = w.setTimeout.bind(w); w.setTimeout = (fn, ms, ...a) => st(fn, ms === 6000 ? 30 : ms, ...a); };
  const a = await abrir({preparar: lento}); assert.equal(botoes(a.d).length, empresas); assert.match(a.d.getElementById("status").textContent, /a data da pesquisa de controle não carregou/); assert.deepEqual(a.erros, []); a.fechar();
  const b = await abrir({falhaPainel: true}); assert.match(b.d.getElementById("area").textContent, /Não foi possível carregar os dados/); assert.equal(botoes(b.d).length, 0); assert.ok(b.d.getElementById("aviso").textContent.includes("Res. CVM 20/2021"), "o aviso não depende dos dados"); b.fechar();
});

test("sem JavaScript: aviso, 'não diz' e 'para que serve' estão no HTML", () => {
  const d = new JSDOM(html).window.document; assert.match(d.getElementById("aviso").textContent, /Res\. CVM 20\/2021/); assert.equal(d.querySelectorAll("#naodiz li").length, 4); assert.match(d.querySelector("section.pq").textContent, /aprender a ler/); assert.match(d.querySelector("#quadro noscript").textContent, /precisa de JavaScript/);
});
