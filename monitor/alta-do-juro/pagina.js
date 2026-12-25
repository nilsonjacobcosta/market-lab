/* Página "Antes e depois da alta do juro": escreve os três passos e abre cada resultado depois do palpite.
   Com ?ver=tudo no endereço, os três já vêm abertos. */
(() => {
  "use strict";
  const {montar, MESES_NO_GRAFICO} = window.PassosDaAlta, {altasComNormal, linhasDaInflacao} = window.DesenhosDaAlta, {criar, redesenhar, esc} = window.GraficoPorMercado;
  const perguntas = window.PerguntasPorMercado, {ligacao, pesquisa, fontes, atrasos, escolha, trocar, tabela, carregar} = window.ComumPorMercado;
  const principal = document.getElementById("passos"), botaoTudo = document.getElementById("ver-tudo");
  const PALPITE = {certo: () => "Os dados confirmam o seu palpite.", errado: () => "Os dados mostram outra coisa."};

  /* ---------- o miolo de cada passo: o que escrever e o que fazer quando ele abre ---------- */
  const MIOLO = {
    antes: {
      html: (p) => `<div class="escolha">${escolha("Mercado", p.mercados.map((m) => m.nome), 0)}</div><p class="leitura" aria-live="polite"></p><div class="corpo"></div><p class="leitura acertou"></p>`,
      extra: (p) => `<details><summary>Ver as ${p.viradas.length} viradas</summary>${tabela(["Virada", "26 semanas antes", "Na véspera", "Mesma direção?"], p.viradas)}</details>`,
      abrir: (el, p) => trocar(el.querySelector(".escolha"), (i) => {
        const m = p.mercados[i], acertou = el.querySelector(".acertou");
        el.querySelector(".leitura").textContent = m.texto; acertou.textContent = m.acertou; acertou.hidden = !m.acertou;
        criar(el.querySelector(".corpo"), m.grafico);
      }, 0)},
    durante: {
      html: (p) => `<div class="escolha">${escolha("O que comparar", p.vistas.map((v) => v.nome), 0)}</div><div class="corpo"></div>`,
      extra: () => "",
      abrir: (el, p) => trocar(el.querySelector(".escolha"), (i) => {
        const v = p.vistas[i];
        el.querySelector(".corpo").innerHTML = altasComNormal(v);
        el.querySelector(".resposta").textContent = v.resposta; el.querySelector(".detalhes").textContent = v.detalhe;
      }, 0)},
    depois: {
      html: (p) => `<div class="escolha">${escolha("Mercado", p.mercados.map((m) => m.nome), 0)}</div><div class="fichas" role="group" aria-label="Qual alta seguir"></div><div class="corpo linhas"></div><p class="leitura" aria-live="polite"></p>`,
      extra: (p) => `<details><summary>Ver as ${p.tabela.length} altas</summary>${tabela(["Primeira alta", "No mês dela", "6 meses depois", "12 meses depois", "Pico"], p.tabela)}</details>`,
      abrir(el, p) {
        const fichas = el.querySelector(".fichas"), corpo = el.querySelector(".corpo"), leitura = el.querySelector(".leitura");
        let altas = [], qual = 0;
        const desenhar = () => linhasDaInflacao(corpo, altas, qual, MESES_NO_GRAFICO);
        const seguir = (i) => { qual = i; fichas.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i))); leitura.textContent = altas[i].leitura; desenhar(); };
        fichas.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) seguir(+b.dataset.i); });
        trocar(el.querySelector(".escolha"), (i) => {
          altas = p.mercados[i].altas;
          fichas.innerHTML = altas.map((a, n) => `<button type="button" data-i="${n}">${a.ano}${a.encerrada ? "" : " (em andamento)"}</button>`).join("");
          seguir(altas.length - 1);
        }, 0);
        new ResizeObserver(desenhar).observe(corpo);
      }}};

  const PROXIMO = {antes: ["durante", "Próximo passo: durante a alta"], durante: ["depois", "Próximo passo: depois da primeira alta"], depois: ["agora", "E agora?"]};
  function cartao(p) {
    if (p.falta) return `<article class="cartao" id="${p.id}"><h2>${esc(p.titulo)}</h2><p class="vazio">Sem este passo nesta coleta: ${esc(p.falta)}. Ele volta quando a coleta trouxer o dado.</p></article>`;
    const [id, texto] = PROXIMO[p.id];
    return `<article class="cartao passo" id="${p.id}" aria-labelledby="t-${p.id}">
      <div><h2 id="t-${p.id}">${esc(p.titulo)}</h2><p>${esc(p.contexto)}</p>${atrasos(p.avisos)}</div>
      <div class="palpite"><p class="pergunta"><b>Seu palpite.</b> ${esc(p.palpite.pergunta)}</p>${perguntas.respostas(p.palpite)}<button type="button" class="pular">Ver sem palpite</button></div>
      <div class="resultado" hidden>
        <p class="resposta">${esc(p.resposta)}</p><p class="detalhes">${esc(p.detalhes.join(" "))}</p>
        ${MIOLO[p.id].html(p)}
        <p class="licao"><b>O que levar daqui</b>${esc(p.licao)}</p>
        <div class="txt"><p><b>Como ler</b>${esc(p.como_ler)}</p><p><b>O que este gráfico não diz</b>${esc(p.nao_diz)}</p></div>
        <div class="abrir">${MIOLO[p.id].extra(p)}<details><summary>Regra, pesquisa e fontes</summary><p><b>Regra.</b> ${esc(p.regra)}</p>${pesquisa(p.pesquisa)}${fontes(p.fontes)}</details></div>
        <p><a class="proximo" href="#${id}">${esc(texto)}</a></p>
      </div></article>`;
  }

  const agora = (a) => `<section class="cartao" id="agora"><div><h2>${esc(a.titulo)}</h2><p>${esc(a.falta ? `Sem este resumo nesta coleta: ${a.falta}.` : a.contexto)}</p></div>
    ${a.falta ? "" : `<dl class="numeros onde">${a.itens.map(([k, v, d]) => `<div><dt>${esc(k)}</dt><dd><b>${esc(v)}</b>${esc(d)}</dd></div>`).join("")}</dl>`}
    <p>Para ver cada mercado com os gráficos inteiros, siga para ${ligacao("Um mercado por vez", "monitor/por-mercado/")}.</p></section>`;

  carregar(["./textos.json", "../por-mercado/paineis.json"], principal, (textos, base, dados) => {
    const r = montar(textos, base, dados), prontos = r.passos.filter((p) => !p.falta);
    principal.innerHTML = r.passos.map(cartao).join("") + agora(r.agora);
    const abrir = prontos.map((p) => {
      const el = document.getElementById(p.id), resultado = el.querySelector(".resultado"), pular = el.querySelector(".pular");
      const mostrar = () => { if (!resultado.hidden) return; resultado.hidden = false; pular.hidden = true; MIOLO[p.id].abrir(el, p); };
      perguntas.ligar(el.querySelector(".palpite"), {...p.palpite, explica: ""}, PALPITE, mostrar);
      pular.addEventListener("click", () => { mostrar(); el.querySelector(".resposta").focus(); });
      el.querySelector(".resposta").tabIndex = -1;
      return mostrar;
    });
    const tudo = () => { abrir.forEach((f) => f()); botaoTudo.hidden = true; };
    botaoTudo.hidden = false;
    botaoTudo.addEventListener("click", () => { tudo(); principal.querySelector("h2").scrollIntoView(); });
    if (new URLSearchParams(location.search).get("ver") === "tudo") tudo();
    if (location.hash) { const alvo = document.getElementById(location.hash.slice(1)); if (alvo) alvo.scrollIntoView(); }
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redesenhar);
})();
