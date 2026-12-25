/* Página do Terminal de estudo do Bitcoin: escreve a escada, as famílias, o mapa e a conferência, faz a busca e abre as fichas.
   O endereço guarda o que está aberto (?modo=avancado e #indicador), e nada fica gravado no aparelho. */
(() => {
  "use strict";
  const {montar, par, faixa} = window.ContasDoTerminal, {esc, criar, redesenhar} = window.GraficoPorMercado, perguntas = window.PerguntasPorMercado, {tabela, carregar} = window.ComumPorMercado;
  const $ = (id) => document.getElementById(id), principal = $("terminal"), ficha = $("ficha");
  const DADOS = ["localhost", "127.0.0.1"].includes(location.hostname) ? "./_amostra/terminal.json" : "https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/terminal.json";
  const MODOS = {iniciante: "Um indicador por família. Na régua, a esquerda é o nível mais baixo do histórico, e a direita, o mais alto.", avancado: "Os 20 indicadores. Na régua, a marca vazada é a posição de 30 dias antes. A última linha diz se há pesquisa sobre antecipar o preço e o que ela achou."};
  const TONS = ["quase nada em comum", "pouco", "parte", "muito", "quase a mesma história"];
  let modo = new URLSearchParams(location.search).get("modo") === "avancado" ? "avancado" : "iniciante";

  const degrau = (l) => l.texto ? `<li><button type="button" class="degrau" data-ficha="${l.id}"><b>${esc(l.nome)}</b><span class="v"><strong>${esc(l.dolares)}</strong><small>preço ${esc(l.texto)}</small></span></button></li>`
    : `<li class="preco"><div class="degrau"><b>${esc(l.nome)}</b><span class="v"><strong>${esc(l.dolares)}</strong></span></div></li>`;
  const linha = (l) => `<button type="button" class="lin" data-ficha="${l.id}"><span><b>${esc(l.nome)}</b><span class="termo">${esc(l.termo)}</span></span><span class="v">${esc(l.valor)}</span>
      <span class="regua" aria-hidden="true">${modo === "avancado" ? `<i class="antes" style="left:${l.antes}%"></i>` : ""}<i style="left:${l.posicao}%"></i></span><small>${esc(l.lugar)}</small>${modo === "avancado" ? l.detalhes.map((x) => `<small>${esc(x)}</small>`).join("") : ""}</button>`;
  const familia = ({pergunta, linhas: [primeira, ...outras]}) => `<section class="familia"><h3>${esc(pergunta)}</h3>${linha(primeira)}${!outras.length ? "" : modo === "avancado" ? outras.map(linha).join("")
    : `<details><summary>${outras.length === 1 ? "Mais 1 nesta família" : `Mais ${outras.length} nesta família`}</summary>${outras.map(linha).join("")}</details>`}</section>`;

  const pagina = (r) => `<section class="parte" aria-labelledby="h-niveis"><h2 id="h-niveis">${esc(r.niveis.titulo)}</h2><p>${esc(r.niveis.frase)}</p>
      <div class="escada"><svg aria-hidden="true"></svg><ul>${r.niveis.linhas.map(degrau).join("")}</ul></div>
      <p class="nota">${esc(r.niveis.nota)} O traço à esquerda mostra a distância real entre os valores, em escala logarítmica.</p></section>
    <div class="barra"><h2 id="h-familias">Os indicadores, por pergunta</h2><div class="seg" role="group" aria-label="Modo"><button type="button" data-modo="iniciante">Iniciante</button><button type="button" data-modo="avancado">Avançado</button></div><p id="modo-texto"></p></div>
    <div class="familias" role="region" aria-labelledby="h-familias"></div>
    <section class="parte" aria-labelledby="h-mapa"><h2 id="h-mapa">${esc(r.mapa.titulo)}</h2>
      <div class="mapa"><div><p class="par" aria-live="polite">Toque em um quadro para ver o par, ou no nome para abrir a ficha.</p><svg class="calor" role="img" aria-label="${esc(r.mapa.descricao)}"></svg>
        <ul class="tons" aria-hidden="true">${TONS.map((x, i) => `<li><i style="background:var(--q${i})"></i>${x}</li>`).join("")}</ul></div>
        <div class="lado-mapa"><p>${esc(r.mapa.texto)}</p>${r.mapa.dividiu ? `<p class="atraso">${esc(r.mapa.dividiu)}</p>` : ""}<div class="caixa"><strong>${esc(r.mapa.quarto.numero)}</strong><p>${esc(r.mapa.quarto.texto)}</p></div><p>${esc(r.mapa.soma)}</p>
        <details><summary>Regra da conta e limites</summary>${r.mapa.regra.map((x) => `<p>${esc(x)}</p>`).join("")}</details></div></div>
      <details><summary>Ver os números do mapa</summary><div class="rol" tabindex="0" role="region" aria-label="Correlação de cada par">${tabela(r.mapa.tabela.colunas, r.mapa.tabela.linhas)}</div></details></section>
    <section class="parte" aria-labelledby="h-conf"><h2 id="h-conf">${esc(r.conferencia.titulo)}</h2>${r.conferencia.itens.length ? `<dl class="conf">${r.conferencia.itens.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}<p>${esc(r.conferencia.falta)}</p></section>`;

  const referencia = (x) => `${esc(x.texto)}, ${x.doi ? `<a href="https://doi.org/${esc(x.doi)}" rel="noopener">DOI ${esc(x.doi)}</a>` : `<a href="${esc(x.url)}" rel="noopener">página do artigo</a>`}`;
  const corpo = (f) => `<p class="pergunta">${esc(f.pergunta)}</p>
    <div class="agora"><strong>${esc(f.valor)}</strong><span>em ${esc(f.quando)}</span><p>${esc(f.lugar)} ${esc(f.vez)}</p>${f.ressalva ? `<p class="ressalva">${esc(f.ressalva)}</p>` : ""}</div>
    <div class="grafico"></div>
    <div class="txt"><p><b>Como ler</b>${esc(f.comoLer)}</p><p><b>O que não diz</b>${esc(f.naoDiz)}</p></div>
    <div class="pesquisa"><b>O que a pesquisa diz</b><p>${esc(f.pesquisa.nivel)}: ${esc(f.pesquisa.texto)}</p>${f.pesquisa.refs.length ? `<p class="nota">${f.pesquisa.refs.map(referencia).join("; ")}.</p>` : ""}</div>
    <div><p><b>Quem conta história parecida</b> (correlação com este)</p><div class="parentes">${f.parentes.lista.map((x) => `<button type="button" data-ficha="${x.id}">${esc(x.termo)} ${esc(x.r)}</button>`).join("")}</div><p>${esc(f.parentes.texto)}</p></div>
    <div class="rapida"><p><b>Pergunta rápida.</b> ${esc(f.rapida.pergunta)}</p>${perguntas.respostas(f.rapida)}</div>
    <div>${f.tabelas.map((x) => `<details><summary>${esc(x.titulo)}</summary>${tabela(x.colunas, x.linhas)}<p>${esc(x.nota)}</p></details>`).join("")}
      <details><summary>Regra e fonte</summary><p><b>Regra.</b> ${esc(f.regra)}</p><p><b>Fonte.</b> ${esc(f.fonte)}</p></details></div>`;

  carregar(["./textos.json", "../por-mercado/paineis.json"], principal, (textos, base, dados) => {
    const r = montar(textos, base, dados);
    if (r.falta) { principal.innerHTML = `<p class="vazio">Terminal indisponível nesta coleta: ${esc(r.falta)}.</p>`; return; }
    $("status").append(` Último dia completo: ${r.dia}, em UTC.`);
    principal.innerHTML = pagina(r);
    const $1 = (s) => principal.querySelector(s);

    /* ---------- modo ---------- */
    function mudarModo(novo) {
      modo = novo;
      const u = new URL(location.href);
      if (modo === "avancado") u.searchParams.set("modo", modo); else u.searchParams.delete("modo");
      history.replaceState(history.state, "", u);
      principal.querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === modo)));
      $("modo-texto").textContent = MODOS[modo];
      const f = $1(".familias");
      f.classList.toggle("avancado", modo === "avancado");
      f.innerHTML = r.familias.map(familia).join("");
    }
    mudarModo(modo);
    $1(".barra").addEventListener("click", (e) => { const b = e.target.closest("[data-modo]"); if (b) mudarModo(b.dataset.modo); });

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
      calor.innerHTML = r.mapa.nomes.map((x, i) => `<text x="0" y="${i * ALTO + 14}">${esc(x)}</text>`).join("")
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
    const comFicha = (id) => { const u = new URL(location.href); u.hash = id; return u; };
    function mostrar(id) {
      const f = r.ficha(id);
      $("f-nome").textContent = f.nome; $("f-termo").textContent = f.termo;
      $("f-corpo").innerHTML = corpo(f);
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
      const id = decodeURIComponent(location.hash.slice(1));
      if (r.nomes[id]) mostrar(id); else if (ficha.open) { comPasso = false; ficha.close(); }
    }
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-ficha]"); if (b) abrir(b.dataset.ficha); });
    $("f-fechar").addEventListener("click", () => ficha.close());
    ficha.addEventListener("click", (e) => { if (e.target === ficha) ficha.close(); });
    ficha.addEventListener("close", () => { if (comPasso) { comPasso = false; history.back(); } else if (location.hash) history.replaceState(null, "", comFicha("")); });
    window.addEventListener("popstate", seguirEndereco);
    seguirEndereco();

    /* ---------- busca ---------- */
    const q = $("q"), achados = $("achados");
    function procurar() {
      const texto = q.value.trim(), l = texto ? r.achar(texto) : [];
      achados.hidden = !texto;
      achados.innerHTML = l.length ? l.map((id) => `<li><button type="button" data-ficha="${id}"><span>${esc(r.nomes[id][0])}</span><span class="termo">${esc(r.nomes[id][1])}</span></button></li>`).join("")
        : "<li><p>Nada com essa palavra. Tente custo, lucro, mineração ou moedas antigas.</p></li>";
      return l;
    }
    q.addEventListener("input", procurar);
    $("cmd").addEventListener("submit", (e) => { e.preventDefault(); const l = procurar(); if (l.length) abrir(l[0]); else q.focus(); });
    document.addEventListener("keydown", (e) => { if (e.key === "/" && !ficha.open && !e.target.closest("input, textarea")) { e.preventDefault(); q.focus(); } });

    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redesenhar);
  }, DADOS);
})();
