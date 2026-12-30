/* Página do Terminal de estudo do Bitcoin: escreve as salas, a escada, as famílias, o mapa e a conferência, faz a busca e abre
   as fichas. O endereço guarda o que está aberto (?sala=rede&modo=mesa e #indicador), e nada fica gravado no aparelho.
   Os números da sala Preço e custos vêm de precos.js; o gráfico de várias linhas, de linhas.js. */
(() => {
  "use strict";
  const {montar, par, faixa} = window.ContasDoTerminal, {esc, criar, redesenhar} = window.GraficoPorMercado, perguntas = window.PerguntasPorMercado, {tabela, carregar} = window.ComumPorMercado, S = window.SalaDePrecos, M = window.SalaDeMineracao, L = window.SalaDeLaboratorio;
  const PRONTAS = [["laboratorio", L], ["hoje", window.SalaDeHoje], ["volta", window.SalaDeMercado]];   // salas que só dependem do próprio pedaço dos dados
  const $ = (id) => document.getElementById(id), principal = $("terminal"), ficha = $("ficha");
  const DADOS = ["localhost", "127.0.0.1"].includes(location.hostname) ? "./_amostra/terminal.json" : "https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/terminal.json";
  const TONS = ["quase nada em comum", "pouco", "parte", "muito", "quase a mesma história"];
  const pedido = new URLSearchParams(location.search), MODOS = ["iniciante", "avancado", "mesa"];
  let modo = MODOS.includes(pedido.get("modo")) ? pedido.get("modo") : "iniciante";
  const SALAS = [["hoje", "Hoje"], ["preco", "Preço e custos"], ["rede", "Rede"], ["mineracao", "Mineração e blocos"], ["volta", "Mercado em volta"], ["compra", "Quem compra"], ["derivativos", "Derivativos"], ["laboratorio", "Laboratório"]];
  const BREVE = {
    compra: [5, "Fundos e empresas estão comprando?", ["Empresas com bitcoin em caixa e o custo médio delas", "Documentos oficiais", "Fluxo dos fundos, se a licença permitir"]],
    derivativos: [5, "Quanto do movimento é aposta com dinheiro emprestado?", ["Taxa dos contratos perpétuos", "Contratos abertos e liquidações", "Opções e volatilidade, se a licença permitir"]]};
  const INICIAL = "hoje";
  // endereços de antes das salas continuam valendo: ?modo=avancado e #mvrv abrem a sala Rede
  let sala = SALAS.some((x) => x[0] === pedido.get("sala")) ? pedido.get("sala") : pedido.get("modo") || location.hash ? "rede" : INICIAL;

  const degrau = (l) => l.texto ? `<li><button type="button" class="degrau" data-ficha="${l.id}"><b>${esc(l.nome)}</b><span class="v"><strong>${esc(l.dolares)}</strong><small>preço ${esc(l.texto)}</small></span></button></li>`
    : `<li class="preco"><div class="degrau"><b>${esc(l.nome)}</b><span class="v"><strong>${esc(l.dolares)}</strong></span></div></li>`;
  const linha = (l) => `<button type="button" class="lin" data-ficha="${l.id}"><span><b>${esc(l.nome)}</b><span class="termo">${esc(l.termo)}</span></span><span class="v">${esc(l.valor)}</span>
      <span class="regua" aria-hidden="true">${modo === "avancado" ? `<i class="antes" style="left:${+l.antes}%"></i>` : ""}<i style="left:${+l.posicao}%"></i></span>
      <span class="diz"><strong>${esc(l.resposta)}</strong> ${esc(l.lugar)}${modo === "avancado" ? l.detalhes.map((x) => ` <small>${esc(x)}</small>`).join("") : ""}</span></button>`;
  const familia = ({pergunta, linhas: [primeira, ...demais], outras}) => `<section class="familia"><h3>${esc(pergunta)}</h3>${linha(primeira)}${!outras ? "" : modo === "avancado" ? demais.map(linha).join("")
    : `<details><summary>${esc(outras)}</summary>${demais.map(linha).join("")}</details>`}</section>`;

  const pagina = (r) => `<div class="barra-salas"><nav class="salas" aria-label="Salas">${SALAS.map(([id, n], i) => `<button type="button" data-sala="${id}" ${BREVE[id] ? 'class="falta"' : ""} title="${BREVE[id] ? "Em breve. " : ""}Tecla ${i + 1}">${n}${BREVE[id] ? '<span class="sr"> (em breve)</span>' : ""}</button>`).join("")}</nav>
      <div class="seg" role="group" aria-label="Modo"><button type="button" data-modo="iniciante">Iniciante</button><button type="button" data-modo="avancado">Avançado</button><button type="button" data-modo="mesa">Mesa</button></div></div>
    <div class="sala" id="sala-preco" data-de="preco"><header class="cab-sala"><h2>O preço está longe de quê?</h2><p id="frase-preco"></p></header>
      <div class="grade-preco">
      <section class="parte p-graf" aria-labelledby="h-graf"><div class="tit"><h2 id="h-graf">Preço e linhas de referência</h2><button type="button" class="ampliar">Ampliar</button></div>
        <div class="controles"><div class="seg" role="group" aria-label="Janela de tempo" data-c="anos"><button type="button" data-v="1">12 meses</button><button type="button" data-v="5">5 anos</button><button type="button" data-v="0">Tudo</button></div>
        <div class="seg so-av2" role="group" aria-label="Escala" data-c="log"><button type="button" data-v="1">Log</button><button type="button" data-v="">Linear</button></div>
        <div class="seg so-av2" role="group" aria-label="Linhas" data-c="fixo"><button type="button" data-v="">No tempo</button><button type="button" data-v="1">Só o valor de hoje</button></div></div>
        <div class="chaves so-av2"></div><div class="graf-preco"></div><p class="nota">Cada linha é uma conta sobre o passado. Estar perto de uma delas não garante que o preço pare ali. <span class="so-texto2"></span></p></section>
      <section class="parte p-tab" aria-labelledby="h-tab"><div class="tit"><h2 id="h-tab">Os níveis, do mais alto ao mais baixo</h2><button type="button" class="ampliar">Ampliar</button></div><p class="so-texto">Toque em um nível para abrir a ficha.</p><div class="onde-tab"></div></section>
      <section class="parte p-esc" aria-labelledby="h-niveis"><h2 id="h-niveis">${esc(r.niveis.titulo)}</h2><p>${esc(r.niveis.frase)}</p>
      <div class="escada"><svg aria-hidden="true"></svg><ul>${r.niveis.linhas.map(degrau).join("")}</ul></div>
      <p class="nota">${esc(r.niveis.nota)} O traço à esquerda mostra a distância real entre os valores, em escala logarítmica.</p></section>
      <section class="parte p-rel" aria-labelledby="h-rel"><div class="tit"><h2 id="h-rel">Relógio do ciclo</h2><button type="button" class="ampliar">Ampliar</button></div><div class="onde-rel"></div></section>
      <section class="parte p-que" aria-labelledby="h-que"><div class="tit"><h2 id="h-que">As quatro quedas, uma sobre a outra</h2><button type="button" class="ampliar">Ampliar</button></div><p class="frase-que"></p><div class="graf-queda"></div></section>
      </div></div>
    <div class="sala" id="sala-mineracao" data-de="mineracao"></div>
    ${PRONTAS.map(([id]) => `<div class="sala" id="sala-${id}" data-de="${id}"></div>`).join("")}
    <div class="sala" id="sala-rede" data-de="rede">
    <div class="barra"><h2 id="h-familias">Os indicadores, por pergunta</h2><p id="modo-texto"></p><p class="ressalva">${esc(r.modos.cuidado)}</p></div>
    <div class="familias" role="region" aria-labelledby="h-familias"></div>
    <section class="parte" aria-labelledby="h-mapa"><h2 id="h-mapa">${esc(r.mapa.titulo)}</h2>
      <p>${esc(r.mapa.colunas)}</p>
      <div class="mapa"><div><p class="par" aria-live="polite">Toque em um quadro para ver o par, ou no nome para abrir a ficha.</p><svg class="calor" role="img" aria-label="${esc(r.mapa.descricao)}"></svg>
        <ul class="tons" aria-hidden="true">${TONS.map((x, i) => `<li><i style="background:var(--q${i})"></i>${x}</li>`).join("")}</ul></div>
        <div class="lado-mapa"><div class="caixa"><strong>${esc(r.mapa.soma.numero)}</strong><p>${esc(r.mapa.soma.texto)}</p></div><p>${esc(r.mapa.quarto)}</p><p>${esc(r.mapa.texto)}</p>${r.mapa.dividiu ? `<p class="atraso">${esc(r.mapa.dividiu)}</p>` : ""}
        <details><summary>Regra da conta e limites</summary>${r.mapa.regra.map((x) => `<p>${esc(x)}</p>`).join("")}</details></div></div>
      <details><summary>Ver os números do mapa</summary><div class="rol" tabindex="0" role="region" aria-label="Correlação de cada par">${tabela(r.mapa.tabela.colunas, r.mapa.tabela.linhas)}</div></details></section>
    <section class="parte" aria-labelledby="h-conf"><h2 id="h-conf">${esc(r.conferencia.titulo)}</h2>${r.conferencia.parou ? `<p class="atraso">${esc(r.conferencia.parou)}</p>` : ""}${r.conferencia.itens.length ? `<dl class="conf">${r.conferencia.itens.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}<p>${esc(r.conferencia.falta)}</p></section></div>${Object.entries(BREVE).map(([id, [etapa, p, l]]) => `<div class="sala" data-de="${id}"><section class="parte breve"><p class="etapa">Etapa ${etapa}</p><h2>${p}</h2><ul>${l.map((x) => `<li>${x}</li>`).join("")}</ul><p class="nota">Esta sala ainda não foi construída. A lista mostra o que está planejado.</p></section></div>`).join("")}<p class="nota atalhos">No teclado, 1 a 8 trocam de sala, e / leva à busca. <button type="button" data-atalhos>Desligar atalhos</button></p>`;

  const referencia = (x) => `${esc(x.texto)}, ${x.doi ? `<a href="https://doi.org/${esc(x.doi)}" rel="noopener">DOI ${esc(x.doi)}</a>` : `<a href="${esc(x.url)}" rel="noopener">página do artigo</a>`}`;
  const corpo = (f) => `<p class="pergunta">${esc(f.pergunta)}</p>
    <div class="agora"><strong>${esc(f.valor)}</strong><span>em ${esc(f.quando)}</span><p class="resposta">${esc(f.resposta)}</p><p>${esc(f.lugar)} ${esc(f.vez)}</p>${f.ressalva ? `<p class="ressalva">${esc(f.ressalva)}</p>` : ""}</div>
    <div class="txt"><p><b>Como ler</b>${esc(f.comoLer)}</p><p><b>O que não diz</b>${esc(f.naoDiz)}</p></div>
    <div><div class="grafico"></div><p class="nota">${esc(f.notaGrafico)}</p></div>
    <div class="pesquisa"><b>O que a pesquisa diz</b><p>${esc(f.pesquisa.nivel)}: ${esc(f.pesquisa.texto)}</p>${f.pesquisa.refs.length ? `<p class="nota">${f.pesquisa.refs.map(referencia).join("; ")}.</p>` : ""}</div>
    <div><p><b>Quem conta história parecida</b> (correlação com este)</p><div class="parentes">${f.parentes.lista.map((x) => `<button type="button" data-ficha="${x.id}">${esc(x.termo)} ${esc(x.r)}</button>`).join("")}</div><p>${esc(f.parentes.texto)}</p></div>
    <div class="rapida"><p><b>Pergunta rápida.</b> ${esc(f.rapida.pergunta)}</p>${perguntas.respostas(f.rapida)}</div>
    <div>${f.tabelas.map((x) => `<details><summary>${esc(x.titulo)}</summary><div class="rol" tabindex="0" role="region" aria-label="${esc(x.titulo)}">${tabela(x.colunas, x.linhas)}</div><p>${esc(x.nota)}</p></details>`).join("")}
      <details><summary>Regra e fonte</summary><p><b>Regra.</b> ${esc(f.regra)}</p><p><b>Fonte.</b> ${esc(f.fonte)}</p></details></div>
    <button type="button" class="seguinte" ${f.seguinte.id ? `data-ficha="${f.seguinte.id}"` : "data-mapa"}>${esc(f.seguinte.texto)}</button>`;

  carregar(["./textos.json", "../por-mercado/paineis.json"], principal, (textos, base, dados) => {
    const r = montar(textos, base, dados);
    if (r.falta) { principal.innerHTML = `<p class="vazio">Terminal indisponível nesta coleta: ${esc(r.falta)}.</p>`; return; }
    $("status").append(` Último dia completo: ${r.dia}, em UTC.`);
    principal.innerHTML = pagina(r);
    const $1 = (s) => principal.querySelector(s);

    /* ---------- modo ---------- */
    const p = S.montar(textos, base, dados), k = M.montar(textos, base, dados), estado = {anos: 5, log: true, fixo: false, ligadas: new Set(["mvrv", "sth_mvrv", "lth_mvrv", "tmm", "p200w"]), linhas: () => modo === "iniciante" ? ["mvrv", "p200w"] : [...estado.ligadas]};
    const salasComFicha = [[S, p], [M, k]].filter(([, x]) => x), dona = (id) => salasComFicha.find(([, x]) => Object.hasOwn(x.fichas, id));
    if (!pedido.get("sala") && dona(location.hash.slice(1))) sala = dona(location.hash.slice(1))[1].sala;   // a ficha abre sobre a sala dela
    if (!pedido.get("sala") && sala === "hoje" && !dados.hoje) sala = "preco";   // sem os números dela, a primeira visita não abre uma sala vazia
    const guardar = () => {
      const u = new URL(location.href), v = u.searchParams;
      if (sala === INICIAL && modo === "iniciante") v.delete("sala"); else v.set("sala", sala);
      if (modo === "iniciante") v.delete("modo"); else v.set("modo", modo);
      history.replaceState(history.state, "", u);
    };
    const extremo = (x) => x <= 20 || x >= 80;
    let soExtremos = false, atalhos = true;
    // Rede em modo Mesa: os 20 em uma grade, com os últimos 12 meses ao lado
    const mini = (id) => { const v = dados.diario.valores[id].filter((x) => x != null), a = Math.min(...v), b = Math.max(...v); return `<svg class="mini" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><path d="${v.map((x, i) => (i ? "L" : "M") + (i / (v.length - 1) * 100).toFixed(1) + " " + (24 - (x - a) / (b - a || 1) * 22).toFixed(1)).join("")}" fill="none" stroke="var(--marca)" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`; };
    function mesaRede() {
      const todas = r.familias.flatMap((x) => x.linhas), l = soExtremos ? todas.filter((x) => extremo(x.posicao)) : todas;
      return `<div class="controles"><div class="seg" role="group" aria-label="Filtro"><button type="button" data-extremos="" aria-pressed="${!soExtremos}">Todos (${todas.length})</button><button type="button" data-extremos="1" aria-pressed="${soExtremos}">Nos extremos (${todas.filter((x) => extremo(x.posicao)).length})</button></div><p class="nota">Extremo: entre os 20% de dias mais baixos ou mais altos do próprio histórico. Vários no extremo ao mesmo tempo repetem, em boa parte, a mesma informação.</p></div>
        <div class="grade-mesa">${l.map((x) => `<button type="button" class="celula" data-ficha="${x.id}"><span class="termo">${esc(x.termo)}</span><strong>${esc(x.valor)}</strong>${mini(x.id)}<span class="regua" aria-hidden="true"><i class="antes" style="left:${+x.antes}%"></i><i style="left:${+x.posicao}%"></i></span><small>${esc(x.nome)}</small></button>`).join("")}</div>`;
    }
    const TEXTO_MESA = "Os 20 indicadores de uma vez, com os últimos 12 meses. Na régua, a esquerda é o nível mais baixo do histórico, e a marca vazada é a posição de 30 dias antes.";
    let desenharPreco = () => {};
    function mudarModo(novo) {
      modo = novo; guardar();
      principal.dataset.modo = modo; document.body.dataset.modo = modo;
      principal.querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === modo)));
      $("modo-texto").textContent = modo === "mesa" ? TEXTO_MESA : r.modos[modo];
      const f = $1(".familias");
      f.classList.toggle("avancado", modo === "avancado"); f.classList.toggle("mesa", modo === "mesa");
      f.innerHTML = modo === "mesa" ? mesaRede() : r.familias.map(familia).join("");
      desenharPreco(); desenharProntas.forEach((x) => x(modo));
    }
    function mudarSala(nova, foco) {
      const cheia = $1(".cheia"); if (cheia) ampliar(cheia);
      sala = nova; guardar();
      principal.querySelectorAll(".sala").forEach((x) => { x.hidden = x.dataset.de !== sala; });
      principal.querySelectorAll("[data-sala]").forEach((b) => { if (b.dataset.sala === sala) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
      const b = $1(`[data-sala="${sala}"]`), nav = $1(".salas"); nav.scrollLeft = b.offsetLeft + b.offsetWidth > nav.clientWidth ? b.offsetLeft - 40 : 0;
      if (!foco) return;
      $1(".barra-salas").scrollIntoView({block: "start"});
      if (!document.activeElement.closest(".salas")) {   // veio do teclado ou da busca: o foco segue para o título da sala
        const h = [...$1(`.sala[data-de="${sala}"]`).querySelectorAll("h2")].find((x) => x.offsetParent);
        if (h) { h.tabIndex = -1; h.focus({preventScroll: true}); }
      }
    }

    /* ---------- sala Preço e custos ---------- */
    const pintarChaves = () => {
      principal.querySelectorAll("[data-linha]").forEach((b) => b.setAttribute("aria-pressed", String(estado.ligadas.has(b.dataset.linha))));
      principal.querySelectorAll("[data-c]").forEach((g) => g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(+estado[g.dataset.c] === +b.dataset.v))));
    };
    if (p) {
      $("frase-preco").textContent = p.frase; $("frase-preco").classList.add("com-numeros");
      $1(".so-texto2").textContent = textos.halving;
      $1(".onde-tab").innerHTML = S.tabela(p);
      $1(".onde-rel").innerHTML = S.relogio(p);
      $1(".frase-que").textContent = S.fraseQuedas(p);
      $1(".chaves").innerHTML = S.chaves();
      pintarChaves();
      desenharPreco = S.ligarGrafico($1(".graf-preco"), p, estado);
      S.ligarQuedas($1(".graf-queda"), p);
    } else {   // o arquivo publicado ainda é o de antes desta sala
      $("frase-preco").textContent = "Os números desta sala chegam na próxima coleta. A escada abaixo já vale.";
      principal.querySelectorAll(".p-graf, .p-tab, .p-rel, .p-que").forEach((x) => x.remove());
      $1(".p-esc").classList.add("sozinha");
    }
    /* ---------- sala Mineração e blocos ---------- */
    const minas = $("sala-mineracao");
    let desenharMinas = () => {};
    if (k) { minas.innerHTML = M.html(k); desenharMinas = M.ligar(minas, k); }
    else minas.innerHTML = `<header class="cab-sala"><h2>${esc(textos.mineracao.pergunta)}</h2><p>Os números desta sala chegam na próxima coleta.</p></header>`;
    /* ---------- Hoje, Mercado em volta e Laboratório: um erro em uma delas não derruba as outras ---------- */
    const desenharProntas = PRONTAS.map(([id, X]) => {
      const el = $(`sala-${id}`);
      try { const x = X.montar(textos, base, dados); if (x) { if (id === "hoje") x.nomes = textos.volta.mercados; el.innerHTML = X.html(x); return X.ligar(el, x); } } catch (erro) { console.error(erro); }
      el.innerHTML = `<header class="cab-sala"><h2>${esc(textos[id].pergunta)}</h2><p>Os números desta sala não vieram nesta coleta. As outras salas seguem valendo.</p></header>`;
      return () => {};
    });
    principal.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.modo) mudarModo(b.dataset.modo);
      else if (b.dataset.sala) mudarSala(b.dataset.sala, true);
      else if (b.dataset.linha) { const id = b.dataset.linha; if (!estado.ligadas.delete(id)) estado.ligadas.add(id); pintarChaves(); desenharPreco(); }
      else if (b.closest("[data-c]")) { const c = b.closest("[data-c]").dataset.c; estado[c] = c === "anos" ? +b.dataset.v : !!b.dataset.v; pintarChaves(); desenharPreco(); }
      else if (b.dataset.extremos !== undefined) { soExtremos = !!b.dataset.extremos; mudarModo(modo); $1(`[data-extremos="${soExtremos ? 1 : ""}"]`).focus(); }
      else if (b.dataset.atalhos !== undefined) { atalhos = !atalhos; b.textContent = atalhos ? "Desligar atalhos" : "Ligar atalhos"; }
      else if (b.classList.contains("ampliar")) ampliar(b.closest(".parte"));
    });
    function nomear(b, verbo) { b.textContent = verbo; b.setAttribute("aria-label", `${verbo}: ${b.closest(".parte").querySelector("h2").textContent}`); }
    // Ampliado, o cartão cobre a página, e o resto dela sai do alcance do teclado e do leitor de tela.
    let parados = [];
    function ampliar(x) {
      const abrir = !x.classList.contains("cheia");
      parados.forEach((y) => { y.inert = false; }); parados = [];
      if (abrir) for (let y = x; y !== document.body; y = y.parentElement) parados.push(...[...y.parentElement.children].filter((z) => z !== y && z !== ficha && !z.inert));
      parados.forEach((y) => { y.inert = true; });
      x.classList.toggle("cheia", abrir); document.body.classList.toggle("tem-cheia", abrir);
      if (abrir) { x.setAttribute("role", "dialog"); x.setAttribute("aria-modal", "true"); } else { x.removeAttribute("role"); x.removeAttribute("aria-modal"); }
      nomear(x.querySelector(".ampliar"), abrir ? "Fechar" : "Ampliar");
    }
    document.addEventListener("keydown", (e) => {
      const cheia = $1(".cheia");
      if (ficha.open) return;   // o Esc é da ficha, mesmo sobre um cartão ampliado
      if (e.key === "Escape" && cheia) { ampliar(cheia); return; }
      if (cheia || !atalhos || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "/") { e.preventDefault(); $("q").focus(); } else if (/^[1-8]$/.test(e.key)) mudarSala(SALAS[+e.key - 1][0], true);
    });
    principal.querySelectorAll(".ampliar").forEach((b) => nomear(b, "Ampliar"));
    mudarModo(modo); mudarSala(sala);

    /* ---------- escada: liga cada linha à altura de verdade do valor ---------- */
    const escada = $1(".escada");
    function ligarEscada() {
      const l = r.niveis.linhas, itens = [...escada.querySelectorAll("li")], H = escada.clientHeight, folga = 14, max = Math.log(l[0].valor), min = Math.log(l[l.length - 1].valor);
      const altura = (v) => folga + (max - Math.log(v)) / (max - min) * (H - 2 * folga);
      let s = `<line x1="8" x2="8" y1="${folga}" y2="${H - folga}" stroke="var(--line)" stroke-width="3" stroke-linecap="round"/>`;
      l.map((x, i) => [x, itens[i].offsetTop + itens[i].offsetHeight / 2]).sort((a, b) => !a[0].texto - !b[0].texto).forEach(([x, y]) => {
        const v = altura(x.valor), preco = !x.texto;
        s += `<path d="M8 ${v.toFixed(1)}C30 ${v.toFixed(1)} 28 ${y.toFixed(1)} ${preco ? 50 : 46} ${y.toFixed(1)}" fill="none" stroke="var(--${preco ? "btc" : "mut"})" stroke-width="${preco ? 4 : 1.25}"/><circle cx="8" cy="${v.toFixed(1)}" r="${preco ? 7 : 4}" fill="var(--${preco ? "btc" : "mut"})" stroke="var(--card)" stroke-width="2"/>`;
      });
      escada.querySelector("svg").innerHTML = s;
    }
    new ResizeObserver(ligarEscada).observe(escada);

    /* ---------- mapa de correlação ---------- */
    const calor = $1(".calor"), LADO = 104, ALTO = 20, n = r.mapa.ordem.length;
    let aceso = null;
    function pintar() {
      const W = calor.clientWidth, w = (W - LADO) / n, H = n * ALTO;
      if (!W) return;
      calor.setAttribute("viewBox", `0 -1 ${W} ${H + 2}`); calor.style.height = H + 2 + "px";
      const caixa = (i, j, a, b, resto) => `<rect x="${(LADO + j * w).toFixed(1)}" y="${i * ALTO}" width="${(b * w).toFixed(1)}" height="${a * ALTO}" ${resto}/>`;
      calor.innerHTML = r.mapa.nomes.map((x, i) => `<text x="0" y="${i * ALTO + 14}"${aceso && aceso.includes(i) ? ' class="aceso"' : ""}>${esc(x)}</text>`).join("")
        + r.mapa.matriz.map((l, i) => l.map((x, j) => `<rect x="${(LADO + j * w + 0.5).toFixed(1)}" y="${i * ALTO + 0.5}" width="${(w - 1).toFixed(1)}" height="${ALTO - 1}" fill="var(--q${faixa(x)})"/>`).join("")).join("")
        + r.mapa.blocos.map((b) => caixa(b.de, b.de, b.n, b.n, 'fill="none" stroke="var(--txt)" stroke-width="2"')).join("") + (aceso ? caixa(aceso[0], aceso[1], 1, 1, 'fill="none" stroke="var(--txt)" stroke-width="3"') : "");
    }
    new ResizeObserver(pintar).observe(calor);
    calor.addEventListener("click", (e) => {
      const q = calor.getBoundingClientRect(), i = Math.floor((e.clientY - q.top - 1) / ALTO), j = Math.floor((e.clientX - q.left - LADO) / ((q.width - LADO) / n));
      if (i < 0 || i >= n || j >= n) return;
      if (j < 0) { abrir(r.mapa.ordem[i]); return; }
      aceso = [i, j]; pintar();
      $1(".par").textContent = par(r.mapa, i, j);
    });

    /* ---------- fichas ---------- */
    // Abrir uma ficha cria um passo no histórico, e assim o "voltar" do celular fecha a ficha em vez de sair da página.
    let comPasso = false;
    const comFicha = (id) => { const u = new URL(location.href); if (id) u.searchParams.set("sala", sala); u.hash = id; return u; };   // com a sala, recarregar volta ao mesmo lugar
    function mostrar(id) {
      const novo = dona(id), f = novo ? novo[0].ficha(id, novo[1]) : r.ficha(id);
      $("f-nome").textContent = f.nome; $("f-termo").textContent = f.termo;
      $("f-corpo").innerHTML = novo ? f.html : corpo(f);
      $("achados").hidden = true;
      if (!ficha.open) ficha.showModal();
      ficha.scrollTop = 0; $("f-nome").focus({preventScroll: true});
      criar(ficha.querySelector(".grafico"), f.grafico);
      perguntas.ligar(ficha.querySelector(".rapida"), f.rapida);
    }
    function abrir(id) {
      if (ficha.open) history.replaceState(null, "", comFicha(id)); else { history.pushState(null, "", comFicha(id)); comPasso = true; }
      mostrar(id);
    }
    function seguirEndereco() {
      const id = location.hash.slice(1);
      if (Object.hasOwn(r.nomes, id) || dona(id)) mostrar(id); else if (ficha.open) { comPasso = false; ficha.close(); }
    }
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ficha], [data-mapa]");
      if (!b) return;
      if (b.dataset.ficha) { abrir(b.dataset.ficha); return; }
      ficha.close(); mudarSala("rede");
      setTimeout(() => { guardar(); $("h-mapa").scrollIntoView(); }, 80);   // depois que o "voltar" do fechamento devolve a posição da página
    });
    $("f-fechar").addEventListener("click", () => ficha.close());
    // Fora da ficha é o fundo escuro, e só vale o toque que começou nele: arrastar do gráfico para fora não fecha.
    let noFundo = false;
    ficha.addEventListener("pointerdown", (e) => { noFundo = e.target === ficha; });
    ficha.addEventListener("click", (e) => { if (e.target === ficha && noFundo) ficha.close(); });
    ficha.addEventListener("close", () => {
      if (comPasso) { comPasso = false; history.back(); } else if (location.hash) { history.replaceState(null, "", comFicha("")); guardar(); }
      const foco = document.activeElement;
      if (!foco || foco === document.body || ficha.contains(foco)) $("abrir").focus({preventScroll: true});   // a ficha veio da busca, e o botão dela já sumiu
    });
    window.addEventListener("popstate", seguirEndereco);
    seguirEndereco();

    /* ---------- busca ---------- */
    const q = $("q"), achados = $("achados");
    function procurar() {
      const texto = q.value.trim(), limpo = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), t = limpo(texto);
      const salas = t.length > 2 ? SALAS.filter(([, n]) => limpo(n).includes(t)).map(([id, n]) => ({sala: id, nome: `Sala ${n}`, termo: BREVE[id] ? "em breve" : "abrir"})) : [];
      const nomes = (id) => { const x = dona(id); return r.nomes[id] || (x && [x[1].fichas[id].nome, x[1].fichas[id].termo]); };
      const l = [...salas, ...(texto ? r.achar(texto) : []).filter(nomes).map((id) => ({id, nome: nomes(id)[0], termo: nomes(id)[1]}))].slice(0, 8);
      achados.hidden = !texto;
      $("achou").textContent = !texto ? "" : l.length === 1 ? "1 resultado." : `${l.length} resultados.`;
      achados.innerHTML = l.length ? l.map((x) => `<li><button type="button" ${x.sala ? `data-ir="${x.sala}"` : `data-ficha="${x.id}"`}><span>${esc(x.nome)}</span><span class="termo">${esc(x.termo)}</span></button></li>`).join("")
        : "<li><p>Nada com essa palavra. Tente custo, lucro, mineração ou moedas antigas.</p></li>";
      return l;
    }
    q.addEventListener("input", procurar);
    $("cmd").addEventListener("submit", (e) => { e.preventDefault(); const l = procurar(); if (!l.length) q.focus(); else if (l[0].sala) irPara(l[0].sala); else abrir(l[0].id); });
    const irPara = (id) => { achados.hidden = true; q.value = ""; mudarSala(id, true); };
    achados.addEventListener("click", (e) => { const b = e.target.closest("[data-ir]"); if (b) irPara(b.dataset.ir); });
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { redesenhar(); desenharPreco(); desenharMinas(); desenharProntas.forEach((f) => f(modo)); });
  }, DADOS);
})();
