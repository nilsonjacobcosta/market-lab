// Executa a página do Terminal de estudo do Bitcoin em jsdom, com fetch simulado e a amostra sintética.
// Rodar: npm i --no-save jsdom@26.1.0 && node --test tests/terminal_pagina.test.js
// No CI (variável CI definida), a falta do jsdom é ERRO, não pulo silencioso.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), os = require("os"), path = require("path"), {execFileSync} = require("child_process");
let JSDOM;
try { ({JSDOM} = require("jsdom")); } catch (e) {
  if (process.env.CI) { console.error("jsdom ausente no CI: instale antes de rodar"); process.exit(1); }
  console.log("jsdom ausente: teste ignorado (fora do CI)"); process.exit(0);
}
const RAIZ = path.join(__dirname, ".."), PASTA = path.join(RAIZ, "monitor/terminal-bitcoin"), html = fs.readFileSync(path.join(PASTA, "index.html"), "utf8");
const arquivo = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "terminal-")), "terminal.json");
execFileSync("python3", [path.join(RAIZ, "scripts/terminal/gerar_amostra.py"), arquivo]);
const ler = (p) => JSON.parse(fs.readFileSync(p, "utf8")), DADOS = ler(arquivo), TEXTOS = ler(path.join(PASTA, "textos.json")), BASE = ler(path.join(RAIZ, "monitor/por-mercado/paineis.json"));
// os scripts da página, na ordem do HTML; tema, coleta e selo são do site inteiro e têm os testes deles
const SCRIPTS = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((s) => !s.includes("comum/")).map((s) => fs.readFileSync(path.join(PASTA, s), "utf8"));

async function abrir(endereco = "", {dados = DADOS, falha = false} = {}) {
  const erros = [];
  const dom = new JSDOM(html, {url: "https://x.test/monitor/terminal-bitcoin/" + endereco, runScripts: "outside-only", pretendToBeVisual: true});
  const w = dom.window, d = w.document, D = w.HTMLDialogElement.prototype;
  w.fetch = (u) => falha ? Promise.resolve({ok: false, status: 404}) : Promise.resolve({ok: true, json: () => Promise.resolve(structuredClone(u.includes("terminal.json") ? dados : u.includes("textos.json") ? TEXTOS : BASE))});
  w.matchMedia = () => ({matches: false, addEventListener() {}});
  w.ResizeObserver = class { observe() {} };
  w.HTMLCanvasElement.prototype.getContext = () => null;
  w.HTMLElement.prototype.scrollIntoView = function () { d.rolou = this.id; };
  D.showModal = function () { this.open = true; };
  D.close = function () { this.open = false; this.dispatchEvent(new w.Event("close")); };
  w.addEventListener("error", (e) => erros.push(e.message));
  w.console.error = (...a) => erros.push(a.join(" "));
  SCRIPTS.forEach((s) => w.eval(s));
  const esperar = (ms = 30) => new Promise((r) => setTimeout(r, ms));
  await esperar();
  const $ = (s) => d.querySelector(s), $$ = (s) => [...d.querySelectorAll(s)], tocar = async (e) => { e.dispatchEvent(new w.MouseEvent("click", {bubbles: true})); await esperar(); };
  const buscar = async (t) => { $("#q").value = t; $("#q").dispatchEvent(new w.Event("input", {bubbles: true})); await esperar(5); };
  return {w, d, $, $$, erros, tocar, buscar, esperar, aberta: () => $("#ficha").open, titulo: () => $("#f-termo").textContent, voltar: async () => { w.history.back(); await esperar(60); }};
}

test("a página abre, e cada linha mostra o valor, a resposta e a posição do próprio indicador", async () => {
  const p = await abrir();
  assert.deepEqual(p.erros, []);
  assert.equal(p.$$(".lin").length, 20); assert.equal(p.$$(".familia").length, 6);
  for (const l of p.$$(".lin")) {
    const r = DADOS.indicadores[l.dataset.ficha];
    assert.equal(l.querySelectorAll(".regua i").length, 1);
    assert.equal(parseFloat(l.querySelector(".regua i").style.left), r.posicao, l.dataset.ficha);
    assert.ok(l.querySelector(".diz strong").textContent.length > 5, l.dataset.ficha);
  }
  assert.equal(p.$("#amostra").hidden, false, "a amostra sintética se anuncia");
  assert.match(p.$("#status").textContent, /Último dia completo: 24\/12\/2026, em UTC\./);
});

test("modo Avançado: os 30 dias antes na marca vazada, e o endereço guarda o modo", async () => {
  const p = await abrir("?modo=avancado");
  const l = p.$('.lin[data-ficha="puell"]'), r = DADOS.indicadores.puell, [antes, hoje] = l.querySelectorAll(".regua i");
  assert.deepEqual([antes.className, parseFloat(antes.style.left), parseFloat(hoje.style.left)], ["antes", r.posicao_30d, r.posicao]);
  assert.equal(p.$$(".familia details").length, 0);
  await p.tocar(p.$('[data-modo="iniciante"]'));
  assert.equal(p.w.location.search, "?sala=rede"); assert.equal(p.$$(".familia details").length, 2);
  await p.tocar(p.$('[data-modo="avancado"]')); assert.equal(p.w.location.search, "?sala=rede&modo=avancado");
});

test("ficha: abre pelo toque, troca, e o voltar do celular fecha sem sair da página", async () => {
  const p = await abrir(), inicio = p.w.location.href;
  await p.tocar(p.$('.lin[data-ficha="mvrv"]'));
  assert.ok(p.aberta()); assert.equal(p.titulo(), "MVRV"); assert.equal(p.w.location.hash, "#mvrv");
  await p.tocar(p.$('.parentes [data-ficha]')); assert.ok(p.aberta()); assert.notEqual(p.titulo(), "MVRV");
  await p.voltar();
  assert.ok(!p.aberta(), "um voltar só fecha a ficha"); assert.equal(p.w.location.href, inicio);
  await p.tocar(p.$('.lin[data-ficha="puell"]')); await p.tocar(p.$("#f-fechar")); await p.esperar(60);
  assert.ok(!p.aberta()); assert.equal(p.w.location.href, inicio, "fechar no X também limpa o endereço");
  assert.deepEqual(p.erros, []);
});

test("endereço direto abre a ficha; endereço estranho não derruba a página", async () => {
  const p = await abrir("#puell"); assert.ok(p.aberta()); assert.equal(p.titulo(), "Puell Multiple");
  await p.tocar(p.$("#f-fechar")); assert.equal(p.w.location.hash, "");
  for (const h of ["#nada", "#50%", "#constructor", "#__proto__", "#%3Cimg%20onerror=1%3E"]) {
    const q = await abrir(h); assert.deepEqual(q.erros, [], h); assert.equal(q.$$(".lin").length, 20, h); assert.ok(!q.aberta(), h);
  }
});

test("caminho das perguntas termina no mapa", async () => {
  const p = await abrir("#sellside");
  assert.match(p.$(".seguinte").textContent, /^Fim das perguntas/);
  await p.tocar(p.$(".seguinte")); await p.esperar(120);
  assert.ok(!p.aberta()); assert.equal(p.d.rolou, "h-mapa");
});

test("busca: anuncia quantas achou, orienta quando não acha e não interpreta o que foi digitado", async () => {
  const p = await abrir();
  await p.buscar("mineracao"); assert.match(p.$("#achou").textContent, /^\d+ resultados\.$/); assert.ok(p.$$("#achados button").length >= 2);
  await p.buscar("<img src=x onerror=1>"); assert.equal(p.$$("#achados img").length, 0); assert.match(p.$("#achados").textContent, /Nada com essa palavra/);
  await p.buscar("puell"); assert.equal(p.$("#achados button").textContent, "Receita dos mineradoresPuell Multiple"); await p.tocar(p.$("#achados button")); assert.equal(p.titulo(), "Puell Multiple"); assert.ok(p.$("#achados").hidden);
  await p.tocar(p.$("#f-fechar")); await p.esperar(60); assert.equal(p.d.activeElement.id, "abrir", "o foco volta para perto da busca, e não some");
});

test("só o toque que começa no fundo fecha a ficha; arrastar de dentro para fora, não", async () => {
  const p = await abrir("#mvrv"), toque = async (onde, ate) => { onde.dispatchEvent(new p.w.MouseEvent("pointerdown", {bubbles: true})); await p.tocar(ate); };
  await toque(p.$("#f-corpo"), p.$("#ficha")); assert.ok(p.aberta());
  await toque(p.$("#ficha"), p.$("#ficha")); assert.ok(!p.aberta());
});

test("pergunta rápida responde, e o mapa diz o par tocado", async () => {
  const p = await abrir("#mvrv");
  await p.tocar(p.$(`#ficha [data-opcao="${TEXTOS.indicadores.mvrv.rapida.certa}"]`)); assert.match(p.$("#ficha .retorno").textContent, /^Isso mesmo\./);
  const calor = p.$(".calor"); calor.getBoundingClientRect = () => ({top: 0, left: 0, width: 304, height: 402});
  calor.dispatchEvent(new p.w.MouseEvent("click", {bubbles: true, clientX: 104 + 10 * 1.5, clientY: 5}));
  assert.equal(p.$(".par").textContent, "MVRV e NUPL: correlação de 1,00, quase a mesma história.");
});

test("sem dados, com dado a menos ou com a segunda fonte parada, a página diz o que houve", async () => {
  const p = await abrir("", {falha: true}); assert.match(p.$("#status").textContent, /^Não foi possível carregar/); assert.ok(p.$("#status").classList.contains("alerta"));
  const d = structuredClone(DADOS); delete d.indicadores.puell;
  assert.match((await abrir("", {dados: d})).$("#terminal").textContent, /sem dado de Puell Multiple/);
  const v = structuredClone(DADOS); v.conferencia.custo.ate = "2026-06-28"; v.semanal.valores.sopr[300] = null;
  const q = await abrir("#sopr", {dados: v}); assert.deepEqual(q.erros, []); assert.match(q.$("#terminal").textContent, /ATENÇÃO: a segunda fonte parou em 28\/06\/2026/);
});

const sala = (p) => p.$("[data-sala][aria-current]").dataset.sala, visiveis = (p) => p.$$(".sala").filter((x) => !x.hidden).map((x) => x.dataset.de);

test("salas: a primeira visita abre Hoje, os endereços antigos abrem Rede, e só uma aparece por vez", async () => {
  for (const [endereco, esperada] of [["", "hoje"], ["?modo=avancado", "rede"], ["#mvrv", "rede"], ["?sala=rede", "rede"], ["?sala=laboratorio", "laboratorio"], ["?sala=__proto__", "hoje"]]) {
    const p = await abrir(endereco); assert.deepEqual([sala(p), visiveis(p), p.erros], [esperada, [esperada], []], endereco);
  }
  const p = await abrir(); assert.ok(!p.w.location.search, "a visita comum tem o endereço limpo");
  await p.tocar(p.$('[data-sala="rede"]')); assert.equal(p.w.location.search, "?sala=rede");
  p.d.dispatchEvent(new p.w.KeyboardEvent("keydown", {key: "4", bubbles: true})); assert.equal(sala(p), "mineracao"); assert.equal(p.$$("#sala-mineracao .parte").length, 6);
  p.$("#q").dispatchEvent(new p.w.KeyboardEvent("keydown", {key: "2", bubbles: true})); assert.equal(sala(p), "mineracao", "número digitado na busca não troca de sala");
});

test("Preço e custos: a tabela traz os dez níveis em ordem, com os números da coleta", async () => {
  const p = await abrir("?sala=preco&modo=mesa"), ref = DADOS.referencias.linhas, num = (t) => +t.replace(/[^\d,]/g, "").replace(",", ".");
  const l = p.$$(".lin-nivel"); assert.equal(l.length, 11);
  const valores = l.map((x) => num(x.children[1].textContent)); assert.deepEqual(valores, [...valores].sort((a, b) => b - a));
  for (const x of l.filter((x) => x.dataset.ficha)) {
    const r = ref[x.dataset.ficha]; assert.equal(num(x.children[1].textContent), Math.round(r.valor), x.dataset.ficha);
    assert.equal(x.querySelector("em").textContent.split(" ")[0].replace(".", ""), String(r.abaixo), x.dataset.ficha);
    assert.ok(x.querySelector("button"), "o nome é um botão, para o teclado e o leitor de tela");
  }
  const atual = DADOS.ciclos.at(-1), hoje = Math.round((Date.parse(DADOS.ultimo_dia) - Date.parse(atual.topo)) / 864e5);
  assert.equal(p.$(".grande strong").textContent, `Dia ${hoje}`); assert.equal(p.$$(".relogio li").length, Math.min(4, DADOS.ciclos.length));
});

test("ficha de nível: abre pelo endereço, pela tabela e pela busca, com as lacunas preenchidas", async () => {
  for (const [id, f] of Object.entries(TEXTOS.referencias.fichas)) {
    const p = await abrir("#" + id), t = p.$("#f-corpo").textContent;
    assert.ok(p.aberta(), id); assert.equal(p.titulo(), f.termo); assert.doesNotMatch(t, /[{}]|undefined|NaN/, id); assert.match(t, /Nível [A-D] \(/, id); assert.deepEqual(p.erros, [], id);
  }
  const p = await abrir("?sala=preco&modo=avancado"); await p.tocar(p.$('.lin-nivel[data-ficha="cvdd"] button')); assert.equal(p.titulo(), "CVDD");
  await p.tocar(p.$("#f-fechar")); await p.esperar(60); await p.buscar("balanced"); await p.tocar(p.$("#achados button")); assert.equal(p.titulo(), "Balanced Price");
  await p.tocar(p.$("#f-fechar")); await p.esperar(60); await p.buscar("rede"); await p.tocar(p.$('#achados [data-ir="rede"]')); assert.equal(sala(p), "rede");
});

test("modo Mesa: os 20 em uma grade, e o filtro mostra só os extremos", async () => {
  const p = await abrir("?sala=rede&modo=mesa"); assert.equal(p.$$(".celula").length, 20);
  await p.tocar(p.$('[data-extremos="1"]'));
  assert.equal(p.$$(".celula").length, Object.values(DADOS.indicadores).filter((r) => r.posicao <= 20 || r.posicao >= 80).length);
});

test("arquivo de antes das linhas de referência: a escada segue e o resto da sala espera a coleta", async () => {
  const d = structuredClone(DADOS); delete d.referencias; delete d.ciclos;
  const p = await abrir("", {dados: d}); assert.deepEqual(p.erros, []);
  assert.match(p.$("#frase-preco").textContent, /chegam na próxima coleta/); assert.equal(p.$$(".p-graf, .p-tab, .p-rel, .p-que").length, 0); assert.equal(p.$$(".degrau").length, 7);
  await p.tocar(p.$('[data-modo="mesa"]')); await p.tocar(p.$('[data-sala="rede"]')); assert.equal(p.$$(".celula").length, 20); assert.deepEqual(p.erros, []);
});

test("nunca abaixo, e ciclo que já fez novo recorde: as frases acompanham", async () => {
  const d = structuredClone(DADOS); Object.assign(d.referencias.linhas.cvdd, {abaixo: 0, menor: 1.2, periodos: []}); d.ciclos.at(-1).volta = d.ciclos.at(-1).dias + 5;
  const p = await abrir("#cvdd", {dados: d}); assert.match(p.$("#f-corpo").textContent, /nunca fechou abaixo dela/); assert.match(p.$("#f-corpo").textContent, /Nunca ter sido furada/);
  assert.match(p.$(".onde-rel").textContent, /o preço já passou do topo no dia/); assert.deepEqual(p.erros, []);
});

test("busca: as fichas de nível entram na mesma conta das outras", async () => {
  const p = await abrir(), primeira = async (t) => { await p.buscar(t); return p.$("#achados .termo").textContent; };
  assert.equal(await primeira("média de 200 semanas"), "200W MA"); assert.equal(await primeira("custo médio"), "MVRV"); assert.equal(await primeira("cvdd"), "CVDD"); assert.equal(await primeira("vaulted"), "Vaulted Price");
});

test("a leitura do gráfico só mostra fechamentos que existem", async () => {
  const p = await abrir(), {lido} = p.w.LinhasDoTerminal, pts = [[0, 10], [7, 20], [14, 40], [21, 5]];
  assert.deepEqual([lido(pts, 3), lido(pts, 4), lido(pts, 21), lido(pts, 24), lido(pts, 40), lido(pts, -20)], [10, 20, 5, 5, null, null]);
  assert.equal(lido([[0, 10], [10, 10]], 5), 10, "a reta do valor de hoje se lê no meio");
});

test("cartão ampliado: tira o resto do alcance, e trocar de sala ou Esc devolve tudo", async () => {
  const p = await abrir("?sala=preco&modo=avancado"), b = p.$(".p-tab .ampliar"), tecla = (key) => p.d.dispatchEvent(new p.w.KeyboardEvent("keydown", {key, bubbles: true}));
  assert.equal(b.getAttribute("aria-label"), "Ampliar: Os níveis, do mais alto ao mais baixo");
  await p.tocar(b); assert.equal(p.$(".p-tab").getAttribute("role"), "dialog"); assert.ok(p.$(".alto").inert && p.$(".barra-salas").inert && !p.$(".p-tab").inert && !p.$("#ficha").inert);
  tecla("2"); assert.equal(sala(p), "preco", "com o cartão ampliado, os atalhos esperam");
  await p.tocar(p.$('.lin-nivel[data-ficha="mvrv"] button')); tecla("Escape"); assert.ok(p.$(".cheia"), "o Esc fecha só a ficha");
  await p.tocar(p.$(".seguinte")); while (p.$(".seguinte[data-ficha]")) await p.tocar(p.$(".seguinte"));
  await p.tocar(p.$(".seguinte")); await p.esperar(150);
  assert.ok(!p.$(".cheia") && !p.d.body.classList.contains("tem-cheia") && !p.$(".alto").inert); assert.equal(sala(p), "rede"); assert.match(p.w.location.search, /sala=rede/);
  await p.tocar(p.$("[data-atalhos]")); tecla("1"); assert.equal(sala(p), "rede", "atalhos desligados"); assert.deepEqual(p.erros, []);
});

test("um dia só abaixo: singular e porcentagem que não vira zero", async () => {
  const d = structuredClone(DADOS); Object.assign(d.referencias.linhas.delta, {abaixo: 1, menor: 0.99, periodos: [["2026-12-24", "2026-12-24", 1, 1]]});
  const p = await abrir("#delta", {dados: d}); assert.match(p.$("#f-corpo").textContent, /desde então, 1 ficou\./); assert.match(p.$('.lin-nivel[data-ficha="delta"] em').textContent, /^1 \(menos de 0,1%\)$/);
});

test("Mineração e blocos: os cartões trazem os números da coleta, e as fichas abrem sobre a sala", async () => {
  const p = await abrir("?sala=mineracao&modo=avancado"), m = DADOS.mineracao, t = (s) => p.$(s).textContent, br = (x) => String(x).replace(/\B(?=(\d{3})+$)/g, ".");
  assert.deepEqual(visiveis(p), ["mineracao"]); assert.deepEqual(p.erros, []);
  assert.match(t(".m-corte .grande"), new RegExp(`^${br(m.halving.faltam)} blocos`)); assert.match(t(".m-dif"), new RegExp(`em ${br(m.ajuste.faltam)} blocos`));
  assert.equal(p.$$(".ajustes li").length, m.ajuste.ultimos.length); assert.doesNotMatch(t("#sala-mineracao"), /undefined|NaN|[{}]|−0,0%/);
  await p.tocar(p.$('[data-anos="1"]')); assert.equal(p.$('[data-anos="1"]').getAttribute("aria-pressed"), "true");
  for (const [id, f] of Object.entries(TEXTOS.mineracao.fichas)) {
    const q = await abrir("#" + id), c = q.$("#f-corpo").textContent; assert.equal(q.titulo(), f.termo); assert.equal(sala(q), "mineracao"); assert.doesNotMatch(c, /undefined|NaN|[{}]/, id); assert.deepEqual(q.erros, [], id);
  }
  await p.buscar("taxas"); await p.tocar(p.$('#achados [data-ficha="taxas"]')); assert.equal(p.titulo(), "Fee share");
});

test("arquivo de antes da sala de mineração: ela avisa, e o resto segue", async () => {
  const d = structuredClone(DADOS); delete d.mineracao;
  const p = await abrir("?sala=mineracao", {dados: d}); assert.match(p.$("#sala-mineracao").textContent, /chegam na próxima coleta/); assert.deepEqual(p.erros, []);
  await p.tocar(p.$('[data-sala="preco"]')); assert.equal(p.$$(".lin-nivel").length, 11);
});

test("mineração: as frases acompanham recorde, força em alta e menor receita", async () => {
  const d = structuredClone(DADOS), m = d.mineracao; m.forca.recorde = m.forca.valor; m.aperto = {agora: false, periodos: []}; m.hashprice.menor = m.hashprice.valor;
  const p = await abrir("#aperto", {dados: d}), t = p.$("#sala-mineracao").textContent; assert.match(t, /É o maior nível já visto/); assert.match(t, /a força foi maior, na média, que nos 30 anteriores/); assert.match(t, /É o menor valor desde 2012/); assert.deepEqual(p.erros, []);
});

test("mineração: véspera do halving, depois dele e perto do recorde", async () => {
  const t = async (mudar) => { const d = structuredClone(DADOS); mudar(d.mineracao, d); const p = await abrir("?sala=mineracao&modo=avancado", {dados: d}); assert.deepEqual(p.erros, []); return p.$("#sala-mineracao").textContent; };
  assert.match(await t((m) => { m.halving.faltam = 10; m.ajuste.faltam = 10; }), /falta menos de 1 dia, por volta[\s\S]*blocos, em menos de 1 dia/);
  const depois = await t((m) => { m.halving = {faltam: 209990, bloco: 1260000, agora: 1.5625, depois: 0.78125}; });
  assert.match(depois, /cria hoje 1,5625 bitcoins e passará a criar 0,78125/); assert.match(depois, /desde o último halving\./, "sem a data do halving novo em eventos.json, a página não mostra a do anterior");
  assert.match(await t((m) => { m.forca.valor = m.forca.recorde * 0.997; }), /Está 0,3% abaixo do recorde/);
  assert.match(await t((m, d) => { m.aperto = {agora: true, periodos: [["2026-12-01", d.ultimo_dia, 24, 20]]}; }), /há 24 dias, com pausas\./);
});

test("mineração: cada botão de ficha tem nome próprio, e o cartão ampliado leva a escolha da janela", async () => {
  const p = await abrir("?sala=mineracao&modo=avancado"), nomes = p.$$("#sala-mineracao .ver").map((b) => b.getAttribute("aria-label"));
  assert.equal(nomes.length, 7); assert.equal(new Set(nomes).size, 7); assert.equal(p.$(".m-corte .ampliar"), null);
  await p.tocar(p.$(".m-forca .ampliar")); await p.tocar(p.$('.m-forca [data-anos="0"]')); assert.ok(p.$$('[data-anos="0"]').every((b) => b.getAttribute("aria-pressed") === "true")); assert.equal(p.$("[data-aviso-log]").hidden, false);
});

test("Laboratório: o veredito segue o protocolo, e os erros vêm antes do resultado", async () => {
  const d = structuredClone(DADOS), r = d.laboratorio.regras[0].prazos["365"], ver = async (mudar) => { Object.assign(r, {n: 12, alarmes: 3, sustos: 4, mediana: 50, sorte: 40}, mudar); const p = await abrir("?sala=laboratorio", {dados: d}); assert.deepEqual(p.erros, []); return p.$('[data-o="regra"]').textContent; };
  let t = await ver({}); assert.match(t, /Não se distingue da sorte/); assert.ok(t.indexOf("Alarmes falsos") < t.indexOf("Com a regra")); assert.match(t, /3 de 12/);
  t = await ver({sorte: 10.3}); assert.match(t, /Não se distingue da sorte/); assert.match(t, /10,3%/, "perto do corte, a casa decimal aparece");
  t = await ver({sorte: 10}); assert.match(t, /Acima de 90% dos sorteios/); assert.match(t, /não prova que a regra funciona/); assert.match(t, /perto do corte/);
  t = await ver({n: 9, sorte: 0.4}); assert.match(t, /Poucos casos para concluir/, "com poucos casos, nenhum número conclui"); assert.match(t, /0,4%/);
  for (const k of ["alarmes", "sustos", "mediana", "sorte"]) delete r[k]; Object.assign(r, {n: 0}); const p = await abrir("?sala=laboratorio", {dados: d}); assert.match(p.$('[data-o="regra"]').textContent, /Ainda não dá para testar/);
});

test("Laboratório: trocar regra, prazo e tamanho da queda muda a tela", async () => {
  const p = await abrir("?sala=laboratorio&modo=avancado"), L = DADOS.laboratorio, mudar = async (s, v) => { const e = p.$(s); e.value = v; e.dispatchEvent(new p.w.Event("change", {bubbles: true})); await p.esperar(5); };
  assert.equal(p.$$(".placar tbody tr").length, 13); assert.doesNotMatch(p.$("#sala-laboratorio").textContent, /undefined|NaN|[{}]/);
  await mudar('[data-lab="regra"]', "placebo_marco"); assert.match(p.$('[data-o="regra"]').textContent, /1º de março de cada ano/);
  const n = L.regras.find((x) => x.id === "placebo_marco"); assert.equal(p.$$('[data-o="casos"] tbody tr').length, n.casos.length);
  await p.tocar(p.$('[data-lab="prazo"] [data-v="730"]')); assert.match(p.$('[data-o="regra"]').textContent, new RegExp(`${n.prazos["730"].alarmes} de ${n.prazos["730"].n}`));
  await p.tocar(p.$('[data-regra="halving"]')); assert.equal(p.$('[data-lab="regra"]').value, "halving");
  await p.tocar(p.$('[data-lab="queda"] [data-v="30"]')); assert.equal(p.$$('[data-o="quedas"] tbody tr').length, L.quedas["30"].length); assert.deepEqual(p.erros, []);
});

test("aportes: contas à mão, valor inválido ignorado e coleta sem o dólar", async () => {
  const p = await abrir("?sala=laboratorio"), {aportar, comecos, primeirosDomingos} = p.w.SalaDeLaboratorio;
  const r = aportar([10, 5, 5, 20], [1, 1.1, 1.1, 1.21], [0, 2], 100, 3);
  assert.deepEqual([r.total, r.bitcoin, r.n], [200, 600, 2]); assert.ok(Math.abs(r.selic - (121 + 110)) < 1e-9); assert.equal(r.pior.parte, -0.5); assert.equal(r.pior.i, 1); assert.equal(r.abaixo, 0.5);
  assert.deepEqual([...primeirosDomingos(10, Date.parse("2012-01-01"))], [0, 5, 9]);
  const n = 40, c = comecos(Array(n).fill(2), Array.from({length: n}, (_, i) => 1 + i / 100), [...Array(n).keys()]); assert.deepEqual([c.n, c.abaixo, c.abaixoSelic], [4, 0, 4]);
  const v = p.$('[data-lab="valor"]'), antes = p.$('[data-o="aportes"]').textContent, digitar = (x) => { v.value = x; v.dispatchEvent(new p.w.Event("input", {bubbles: true})); };
  for (const x of ["", "-5", "0", "99999999"]) { digitar(x); assert.equal(v.getAttribute("aria-invalid"), "true"); assert.ok(p.$('[data-o="aportes"]').hidden, "o resultado antigo não fica na tela"); assert.match(p.$("#valor-aviso").textContent, /Escreva um valor/); }
  digitar("1000"); await p.esperar(450); assert.ok(!p.$('[data-o="aportes"]').hidden); assert.equal(p.$("#valor-aviso").textContent, ""); assert.notEqual(p.$('[data-o="aportes"]').textContent, antes);
  const mes = p.$('[data-lab="mes"]'), ano = p.$('[data-lab="ano"]'), trocar = (el, x) => { el.value = x; el.dispatchEvent(new p.w.Event("change", {bubbles: true})); };
  trocar(mes, "11"); trocar(ano, [...ano.options].at(-1).value); assert.ok(!mes.selectedOptions[0].disabled, "o mês mostrado é o da conta"); assert.deepEqual(p.erros, []);
  const d = structuredClone(DADOS); d.laboratorio.reais = null; const q = await abrir("?sala=laboratorio", {dados: d}); assert.match(q.$(".l-reais").textContent, /não vieram/); assert.deepEqual(q.erros, []);
  const novo = structuredClone(DADOS); novo.laboratorio.regras.push({...novo.laboratorio.regras[0], id: "nova"}); const y = await abrir("?sala=laboratorio", {dados: novo}); assert.ok(!y.$('option[value="nova"]'), "regra sem texto não aparece nem derruba a página"); assert.ok(y.$(".l-regra"));
  delete d.laboratorio; const z = await abrir("?sala=laboratorio", {dados: d}); assert.match(z.$("#sala-laboratorio").textContent, /não vieram nesta coleta/); assert.deepEqual(z.erros, []);
});

test("Hoje: a variação, só trocas com ficha, e nada que já passou na agenda", async () => {
  const d = structuredClone(DADOS), dia = 864e5, iso = (ms) => new Date(ms).toISOString().slice(0, 16) + "Z", agora = Date.now();
  d.hoje.variacoes = {1: -1.49, 7: 0.04, 30: 12.3, 365: null};
  d.hoje.mudancas = [{id: "mvrv", tipo: "linha", dia: d.ultimo_dia, para: "abaixo", de: "acima", vezes: 5}, {id: "cvdd", tipo: "nivel", dia: "2026-12-22", para: "acima", de: "abaixo", vezes: 1}, {id: "novo", tipo: "linha", dia: d.ultimo_dia, para: "acima", de: "abaixo", vezes: 1}];
  d.hoje.agenda.eventos = [{tipo: "cpi", utc: iso(agora - 6e4)}, {tipo: "fed", utc: iso(agora + 5 * dia)}, {tipo: "copom", utc: iso(agora + 300 * dia)}, {tipo: "outro", utc: iso(agora + dia)}]; d.hoje.agenda.acabando = ["cpi"];
  const p = await abrir("", {dados: d}), t = p.$("#sala-hoje").textContent; assert.deepEqual(p.erros, []);
  assert.match(t, /−1,5% desde a véspera/); assert.match(t, /em 7 dias0,0%/, "quase nada aparece sem sinal"); assert.match(t, /\+12%/); assert.doesNotMatch(t, /em 1 ano|undefined|NaN|null/);
  assert.equal(p.$$(".troca").length, 2, "item sem ficha não aparece"); assert.match(t, /Passou para baixo de 1 \(empate\)\./); assert.match(t, /Oscila: 5 trocas em 30 dias/); assert.match(t, /O preço passou para cima desta linha/);
  const nomes = p.$$(".agenda li > span:last-child b").map((x) => x.textContent); assert.ok(nomes.includes("Decisão de juro nos EUA") && !nomes.includes("Inflação nos EUA")); assert.match(t, /Ainda faltam as próximas datas de inflação nos EUA/);
  await p.tocar(p.$('.troca[data-ficha="mvrv"]')); assert.equal(p.titulo(), "MVRV"); await p.voltar(); await p.tocar(p.$('.salas-hoje [data-sala="rede"]')); assert.equal(p.w.location.search, "?sala=rede");
  d.hoje.mudancas = []; const q = await abrir("", {dados: d}); assert.equal(q.$("#sala-hoje").textContent.split("Nada trocou de lado nem de posição.").length, 3);
});

test("Mercado em volta: a leitura segue o limiar, o período troca, e o que falta é dito", async () => {
  const d = structuredClone(DADOS), v = d.volta, m = v.mercados;
  for (const k of ["juro10", "sp500", "juro2", "vix"]) m[k].correlacao = 0;
  m.nasdaq.correlacao = 0.28; m.ouro.correlacao = 0.27; m.dolar.correlacao = -0.4; delete m.petroleo; delete v.quadro.selic; Object.assign(v.dinheiro, {niveis: 0.93, mudancas: 0.1, limiar: 0.16});
  const p = await abrir("?sala=volta&modo=avancado", {dados: d}), t = p.$("#sala-volta").textContent; assert.deepEqual(p.erros, []);
  assert.deepEqual(p.$$(".diz-merc strong").slice(0, 3).map((x) => x.textContent), ["Relação fraca, mesma direção", "Sem relação clara", "Relação fraca, direção contrária"]);
  assert.match(t, /2 de 7 mercados passaram da faixa do acaso na comparação com o bitcoin: Nasdaq 100 \(relação fraca, mesma direção\) e Dólar \(relação fraca, direção contrária\)\. Em 7 comparações, duas passarem por acaso não é raro/); assert.match(t, /Não vieram nesta coleta: Petróleo/);
  assert.ok(!p.$$(".v-quadro tbody th").some((x) => x.textContent === "Selic")); assert.match(t, /a semelhança do gráfico vem quase toda de os dois terem crescido/); assert.doesNotMatch(t, /undefined|NaN|null/);
  const antes = p.$('[data-o="partida"]').textContent; await p.tocar(p.$('[data-volta="anos"] [data-v="1"]')); assert.notEqual(p.$('[data-o="partida"]').textContent, antes);
  await p.tocar(p.$('[data-volta="mercado"] [data-v="ouro"]')); assert.match(p.$('[data-o="tempo"]').textContent, /Ouro/); assert.deepEqual(p.erros, []);
  const {partida, lado} = p.w.SalaDeMercado, S = 7 * 864e5, r = partida({bitcoin: [[0, 1], [S, 2], [2 * S, 1], [3 * S, 4]], ouro: [[S, 10], [2 * S, 5], [3 * S, 10]]}, 3 * S, 0).linhas;
  assert.deepEqual([r.bitcoin.ganho, r.bitcoin.queda, r.ouro.ganho, r.ouro.queda], [100, -50, 0, -50]); assert.deepEqual([lado(0.28, 0.27), lado(0.27, 0.27), lado(-0.3, 0.27)], [1, 0, -1]);
});

test("Hoje e Mercado em volta: sem os dados delas, avisam, e as outras salas seguem", async () => {
  const d = structuredClone(DADOS); d.hoje = null; delete d.volta; const p = await abrir("", {dados: d}); assert.deepEqual(p.erros, []);
  assert.equal(p.$(".salas [aria-current]").dataset.sala, "preco", "a primeira visita não abre uma sala vazia");
  for (const s of ["hoje", "volta"]) assert.match(p.$("#sala-" + s).textContent, /não vieram nesta coleta/);
  assert.equal(p.$$(".lin").length, 20); assert.ok(p.$(".l-regra"));
});

test("Mercado em volta: coleta parada esconde o quadro, e voltar ao Iniciante volta a um mercado que ele mostra", async () => {
  const d = structuredClone(DADOS); d.volta.quadro.fed.em = "2020-01-01"; const p = await abrir("?sala=volta&modo=avancado", {dados: d});
  assert.ok(!p.$$(".v-quadro tbody th").some((x) => x.textContent === "Juro básico dos EUA"), "vencido não aparece");
  await p.tocar(p.$('[data-volta="mercado"] [data-v="vix"]')); await p.tocar(p.$('[data-modo="iniciante"]')); assert.equal(p.$('[data-volta="mercado"] [aria-pressed="true"]').dataset.v, "nasdaq"); assert.deepEqual(p.erros, []);
  const {leitura, resumo} = p.w.SalaDeMercado; assert.deepEqual([0.3, -0.6, 0.8, 0.1].map((x) => leitura(x, 0.27)), ["Relação fraca, mesma direção", "Relação média, direção contrária", "Relação estreita, mesma direção", "Sem relação clara"]);
  assert.match(resumo({janela: 52, limiar: 0.27, mercados: {a: {correlacao: 0}}}), /a não passou da faixa/);
});

test("Quem compra: faixas, documento vencido fora, e a troca de faixa muda o gráfico", async () => {
  const d = structuredClone(DADOS), f = d.compra.faixas; for (const x of Object.values(f)) x.mudou[30] = 0; f.mais_de_10mil.mudou[30] = 5000; f.ate_1.mudou[30] = -300; d.compra.documentos.fundos.ate = "2020-01-01";
  const p = await abrir("?sala=compra&modo=avancado", {dados: d}), t = () => p.$("#sala-compra").textContent; assert.deepEqual(p.erros, []); assert.doesNotMatch(t(), /undefined|NaN|null/);
  assert.match(t(), /os endereços com mais de 10 mil bitcoins passaram a somar 5\.000 moedas a mais, e os com até 1 bitcoin, 300 a menos/); assert.equal(p.$$(".faixas li").length, 6); assert.match(p.$(".c-fundos").textContent, /passou do prazo/); assert.match(p.$(".c-empresa").textContent, /855\.000 bitcoins/);
  const antes = p.$('[data-o="faixa"]').textContent; await p.tocar(p.$('[data-compra] [data-v="ate_1"]')); assert.notEqual(p.$('[data-o="faixa"]').textContent, antes); assert.deepEqual(p.erros, []);
});

test("Quem compra: o IBIT vem do dia, o quadro dos fundos diz a idade, e número diário vencido sai", async () => {
  const d = structuredClone(DADOS), f = d.compra.fundo, p = await abrir("?sala=compra", {dados: d}), t = p.$("#sala-compra").textContent; assert.deepEqual(p.erros, []); assert.doesNotMatch(t, /undefined|NaN|null/);
  assert.match(p.$(".c-fundo").textContent, new RegExp(f.bitcoins.toLocaleString("pt-BR").replace(/\./g, "\\.") + " bitcoins em ")); assert.match(p.$(".c-fundo").textContent, /Desde 31\/12\/2025: [\d.]+ a (menos|mais)|Desde 31\/12\/2025: [\d.]+ (a menos|a mais)/);
  assert.match(p.$(".c-fundos").textContent, /Retrato de 30\/09\/2026, há \d+ dias/); assert.doesNotMatch(p.$(".c-fundos").textContent, /Soma|juntos/);
  f.em = "2020-01-01"; const q = await abrir("?sala=compra", {dados: d}); assert.deepEqual(q.erros, []); assert.match(q.$(".c-fundo").textContent, /passou do prazo/);
  delete d.compra.fundo; const r = await abrir("?sala=compra", {dados: d}); assert.deepEqual(r.erros, []);
});

test("aula prática: momentos, palpite, roteiro, cópia e fechar", async () => {
  const p = await abrir("?sala=compra"); assert.deepEqual(p.erros, []); assert.equal(p.$$("[data-aula]").length, 2); let copiado = ""; Object.defineProperty(p.w.navigator, "clipboard", {configurable: true, value: {writeText: async (t) => { copiado = t; }}});
  const visiveis = () => p.$$(".momento").filter((x) => !x.hidden).map((x) => +x.dataset.m);
  for (const s of ["compra", "derivativos"]) {
    await p.tocar(p.$(`[data-aula="${s}"]`)); assert.equal(p.$("#aula").open, true); assert.deepEqual(visiveis(), [0]); assert.doesNotMatch(p.$("#aula").textContent, /undefined|NaN|null/); assert.match(p.$("#aula .topo").textContent, /Não é recomendação de investimento/);
    await p.tocar(p.$('[data-treino="0"] [data-opcao="0"]')); assert.ok(p.$('[data-treino="0"] .retorno').textContent.length > 20);
    for (let i = 1; i < 5; i++) { await p.tocar(p.$('[data-anda="1"]')); assert.deepEqual(visiveis(), [i]); if (i === 2) { assert.equal(p.$(".depois").hidden, true, "a pista não aparece antes do palpite"); await p.tocar(p.$(s === "compra" ? '[data-treino="1"] [data-opcao="0"]' : "[data-pula]")); assert.equal(p.$(".depois").hidden, false); } } assert.equal(p.$('[data-anda="1"]').hidden, true); await p.tocar(p.$('[data-anda="-1"]')); assert.deepEqual(visiveis(), [3]);
    p.d.dispatchEvent(new p.w.KeyboardEvent("keydown", {key: "1", bubbles: true})); assert.match(p.w.location.search, /sala=compra/, "atalho não troca de sala por baixo da aula");
    await p.tocar(p.$("#aba-roteiro")); assert.equal(p.$("#parte-leitura").hidden, true); await p.tocar(p.$("[data-compara]")); assert.equal(p.$(".abre-leitura").open, true); assert.deepEqual(visiveis(), [3]);
    await p.tocar(p.$("#aba-ia")); for (const x of ["ia", "podcast", "noticias"]) { await p.tocar(p.$(`[data-copia="${x}"]`)); assert.equal(copiado, p.$(`#texto-${x}`).value); assert.match(p.$('[data-o="copiou"]').textContent, /Copiado/); }
    await p.tocar(p.$("#aula .fecha-aula")); assert.equal(p.$("#aula").open, false);
  }
  const d = structuredClone(DADOS); delete d.derivativos; const q = await abrir("?sala=derivativos", {dados: d}); assert.equal(q.$$("[data-aula]").length, 1);
});
test("Derivativos: taxa negativa muda quem paga, fonte que falta é dita, e a licença aparece", async () => {
  const d = structuredClone(DADOS), m = d.derivativos; m.taxa.valor = -3.2; m.abertos = null; delete m.parte_das_moedas;
  const p = await abrir("?sala=derivativos&modo=avancado", {dados: d}), t = p.$("#sala-derivativos").textContent; assert.deepEqual(p.erros, []); assert.doesNotMatch(t, /undefined|NaN|null/);
  assert.match(t, /quem apostava na queda pagou, em média, 3,2% ao ano a quem apostava na alta/); assert.doesNotMatch(t, /Somados, equivalem/); assert.match(t, /CC BY-NC-SA 4\.0/); assert.match(t, /Deribit/);
  await p.tocar(p.$('[data-grupo] [data-v="outros"]')); await p.tocar(p.$('[data-modo="iniciante"]')); assert.equal(p.$('[data-grupo] [aria-pressed="true"]').dataset.v, "alavancados");
  delete d.compra; d.derivativos = null; const q = await abrir("", {dados: d}); assert.deepEqual(q.erros, []); for (const s of ["compra", "derivativos"]) assert.match(q.$("#sala-" + s).textContent, /não vieram nesta coleta/);
  assert.equal(q.$$(".salas-hoje li").length, 4); assert.equal(p.w.SalaDeDerivativos.fraseTaxa({valor: 0.01, em: "2026-11-01"}), "Em novembro de 2026, os pagamentos dos dois lados quase se anularam.");
});
