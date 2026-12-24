/* Página "Um mercado por vez": carrega textos e dados, escreve os painéis e cuida das abas e do endereço (?painel=). */
(() => {
  "use strict";
  const {montar} = window.CartoesPorMercado, {criar, redesenhar, esc} = window.GraficoPorMercado, perguntas = window.PerguntasPorMercado;
  const SITE = new URL("../../", location.href).href;
  // Os dados são os mesmos de Mercados e ciclos (branch dados-mercados). Em localhost vale a amostra sintética.
  const DADOS_URL = ["localhost", "127.0.0.1"].includes(location.hostname) ? "../mercados/_amostra/mercados.json"
    : "https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-mercados/mercados.json";
  const $ = (id) => document.getElementById(id);
  const abas = $("abas"), principal = $("paineis");
  const ligacao = (texto, url) => `<a href="${esc(new URL(url, SITE).href)}">${esc(texto)}</a>`;

  /* ---------- pedaços da página ---------- */
  const numeros = (nome, itens) => `<h2 class="sr">${esc(nome)}: últimos números</h2><dl class="numeros">${itens.map(([k, v, d]) => `<div><dt>${esc(k)}</dt><dd><b>${esc(v)}</b>${esc(d)}</dd></div>`).join("")}</dl>`;

  const pesquisa = (p) => `<p><b>O que a pesquisa diz.</b> ${esc(p.nivel)}: ${esc(p.texto)} ${p.refs.map((r) => `${esc(r.texto)}, <a href="https://doi.org/${esc(r.doi)}" rel="noopener">DOI ${esc(r.doi)}</a>`).join("; ")}.</p>`;

  const fonte = (f) => `${esc(f.serie)}: <a href="${esc(f.url)}" rel="noopener">${esc(f.fonte)}</a>, ${esc(f.ultimo + f.atraso)}${f.licenca ? `, <a href="${esc(f.licencaUrl)}" rel="noopener">licença ${esc(f.licenca)}</a>` : ""}`;

  const atrasos = (c) => c.avisos.map((a) => `<p class="atraso">${esc(a)}</p>`).join("");

  // Nos países, "Como ler" fica à vista só no primeiro cartão: nos outros a leitura é parecida e abre com um toque.
  function cartao(c, recolher) {
    if (c.falta) return `<article class="cartao" id="${esc(c.id)}"><h2>${esc(c.titulo)}</h2><p class="vazio">Sem este cartão nesta coleta: ${esc(c.falta)}. Ele volta quando a coleta trouxer o dado.</p></article>`;
    return `<article class="cartao com-quadro" id="${esc(c.id)}" aria-labelledby="t-${esc(c.id)}">
      <div><h2 id="t-${esc(c.id)}">${esc(c.titulo)}</h2><p class="pergunta">${esc(c.pergunta)}</p>${atrasos(c)}</div>
      <section class="quadro" aria-label="Resumo de todo o período"><h3>Resumo de todo o período</h3><dl>${c.quadro.map(([k, v, d]) => `<div><dt>${esc(k)}</dt><dd><b>${esc(v)}</b>${esc(d)}</dd></div>`).join("")}</dl></section>
      <div class="corpo"></div>
      <div class="txt">${recolher ? "" : `<p><b>Como ler</b>${esc(c.comoLer)}</p>`}<p><b>O que este gráfico não diz</b>${esc(c.naoDiz)}</p></div>
      <div class="abrir">${c.tabela ? tabelaSimples(c.tabela) : ""}${recolher ? `<details><summary>Como ler</summary><p>${esc(c.comoLer)}</p></details>` : ""}
      <details class="rapida"><summary><b>Pergunta rápida.</b> ${esc(c.rapida.pergunta)}</summary>${perguntas.respostas(c.rapida)}</details>
      <details><summary>Regra, pesquisa e fontes</summary><p><b>Regra.</b> ${esc(c.regra)}</p>${c.pesquisa ? pesquisa(c.pesquisa) : ""}
        <p><b>Fontes.</b> ${c.fontes.map(fonte).join("; ")}.</p>
        <p><b>Séries completas no market-lab.</b> ${c.completas.map(([t, u]) => ligacao(t, u)).join(" · ")}</p></details></div></article>`;
  }

  const tabelaSimples = (t) => `<details><summary>${esc(t.titulo)}</summary><table class="dados"><thead><tr>${t.colunas.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${t.linhas.map((l) => `<tr>${l.map((x, i) => i ? `<td>${esc(x)}</td>` : `<th scope="row">${esc(x)}</th>`).join("")}</tr>`).join("")}</tbody></table></details>`;

  const aprofundar = (itens) => `<section class="cartao fundo"><h2>Para aprofundar</h2><ul>${itens.map(([t, u, d]) => `<li>${ligacao(t, u)}${esc(d)}</li>`).join("")}</ul></section>`;

  const tabela = (t) => !t ? '<section class="cartao"><p class="vazio">Sem dado nesta coleta: a comparação volta quando os três mercados tiverem todas as séries.</p></section>'
    : `<section class="cartao"><div><h2>${esc(t.titulo)}</h2><p class="pergunta">${esc(t.pergunta)}</p>${atrasos(t)}</div>
      <table class="lado"><thead><tr><th scope="col">Pergunta</th>${t.colunas.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${t.linhas.map((l) => `<tr><th scope="row">${esc(l.pergunta)}</th>${l.celulas.map(([v, d]) => `<td><b>${esc(v)}</b>${esc(d)}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <div class="txt"><p><b>O que se repete</b>${esc(t.repete)}</p><p><b>O que muda</b>${esc(t.muda)}</p><p><b>O que esta tabela não diz</b>${esc(t.naoDiz)}</p></div></section>`;

  /* ---------- abas e endereço ---------- */
  let ids = [];
  const noEndereco = () => { const p = new URLSearchParams(location.search).get("painel"); return ids.includes(p) ? p : ids[0]; };
  function abrir(id, {foco, empilhar} = {}) {
    const antes = ids.find((k) => !$("p-" + k).hidden);
    ids.forEach((k) => { const b = $("a-" + k); b.setAttribute("aria-selected", String(k === id)); b.tabIndex = k === id ? 0 : -1; $("p-" + k).hidden = k !== id; });
    if (foco) $("a-" + id).focus({preventScroll: true});
    abas.scrollLeft = Math.max(0, $("a-" + id).offsetLeft - abas.offsetLeft - 40);
    if (empilhar && antes !== id) { const u = new URL(location.href); u.searchParams.set("painel", id); history.pushState(null, "", u); }
    // entre países os cartões têm altura parecida e a posição se mantém; a tabela tem outra altura, então volta ao começo
    const alto = principal.getBoundingClientRect().top + scrollY - abas.offsetHeight - 10;
    if (antes && antes !== id && (id === "comparar" || antes === "comparar") && scrollY > alto) scrollTo(0, alto);
  }
  abas.addEventListener("click", (e) => { const b = e.target.closest("[role=tab]"); if (b) abrir(b.id.slice(2), {empilhar: true}); });
  abas.addEventListener("keydown", (e) => {
    const i = ids.findIndex((k) => $("a-" + k).getAttribute("aria-selected") === "true"), n = ids.length, j = {ArrowRight: i + 1, ArrowLeft: i - 1 + n, Home: 0, End: n - 1}[e.key];
    if (j == null) return;
    e.preventDefault(); abrir(ids[j % n], {foco: true, empilhar: true});
  });
  addEventListener("popstate", () => { if (ids.length) abrir(noEndereco()); });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redesenhar);

  /* ---------- carga ---------- */
  function mostrarColeta(d) {
    const el = $("status"), dias = d.gerado_utc ? Math.floor((Date.now() - new Date(d.gerado_utc)) / 864e5) : null, atrasada = dias == null || dias > 4;
    el.classList.toggle("alerta", atrasada);
    el.textContent = `Dados coletados em ${d.gerado_brt || "data não informada"} (horário de Brasília).`
      + (atrasada ? ` ATENÇÃO: a última coleta tem ${dias == null ? "idade desconhecida" : dias + " dias"}, e os números podem estar desatualizados.` : "");
    $("amostra").hidden = d.amostra_sintetica !== true;
    const cpi = (d.series || {}).cpi_eua;   // os termos do BLS pedem a data em que os dados foram obtidos
    if (cpi && cpi.coletado_utc) $("data-bls").textContent = cpi.coletado_utc.slice(0, 10).split("-").reverse().join("/");
    if (d.gerado_utc) $("ano-nyfed").textContent = d.gerado_utc.slice(0, 4);
  }
  function mostrar(cfg, dados) {
    const {paineis, comparar} = montar(cfg, dados);
    const todos = [...paineis.map((p) => ({id: p.id, nome: p.nome, html: numeros(p.nome, p.numeros) + (p.abertura ? `<p>${esc(p.abertura)}</p>` : "") + p.cartoes.map((c, i) => cartao(c, p.painel.juro && i > 0)).join("") + aprofundar(p.aprofundar)})),
      {id: "comparar", nome: "Comparar", html: tabela(comparar)}];
    ids = todos.map((p) => p.id);
    abas.innerHTML = todos.map((p) => `<button type="button" role="tab" id="a-${esc(p.id)}" aria-controls="p-${esc(p.id)}">${esc(p.nome)}</button>`).join("");
    principal.innerHTML = todos.map((p) => `<section class="painel" role="tabpanel" id="p-${esc(p.id)}" aria-labelledby="a-${esc(p.id)}" hidden>${p.html}</section>`).join("");
    paineis.forEach((p) => p.cartoes.filter((c) => c.grafico).forEach((c) => { criar($(c.id).querySelector(".corpo"), c.grafico); perguntas.ligar($(c.id).querySelector(".rapida"), c.rapida); }));
    abrir(noEndereco());
  }
  const buscar = (url) => fetch(url + "?v=" + Date.now(), {cache: "no-store"}).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  Promise.all([buscar("./paineis.json"), buscar(DADOS_URL)]).then(([cfg, dados]) => { mostrarColeta(dados); mostrar(cfg, dados); }).catch((e) => {
    console.error(e);
    $("status").classList.add("alerta");
    $("status").textContent = "Não foi possível carregar os dados coletados. Recarregue a página; se continuar assim, a coleta automática pode estar com problema.";
    principal.innerHTML = '<p class="vazio">Painéis indisponíveis no momento.</p>';
  });
})();
