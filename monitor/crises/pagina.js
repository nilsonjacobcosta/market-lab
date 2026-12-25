/* Página "Crises no mundo": escolha do período, três números e o mapa das quedas, com uma linha por bolsa e uma coluna por mês. */
(() => {
  "use strict";
  const {montar, faixa} = window.ContasDasCrises, {esc} = window.GraficoPorMercado, perguntas = window.PerguntasPorMercado;
  const {pesquisa, atrasos, escolha, trocar, tabela, carregar} = window.ComumPorMercado, principal = document.getElementById("crises");
  const ORDENS = ["Por região", "Da maior queda à menor"], COLUNAS = ["Bolsa", "Pior queda", "Voltou ao topo", "Tempo até voltar", "Topo", "Mês do pior"], PADRAO = "financeira";

  const pagina = (r) => `<article class="cartao">
      <div><h2>Quem caiu, quanto e quando voltou?</h2>${atrasos(r.avisos)}</div>
      <div class="fichas periodos" role="group" aria-label="Período">${r.periodos.map((p, i) => `<button type="button" data-i="${i}">${esc(p.nome)}<small>${esc(p.quando)}</small></button>`).join("")}</div>
      <div class="leitura" aria-live="polite"><p></p><dl class="numeros tres"></dl></div>
      <div class="ordem">${escolha("Ordem das linhas", ORDENS, 0)}</div>
      <div class="mapa" role="group" aria-label="Queda de cada bolsa, mês a mês"></div>
      <ul class="legenda">${r.texto.faixas.map((f, i) => `<li><i style="background:var(--q${i})"></i>${esc(f)}</li>`).join("")}</ul>
      <p class="nota">${esc(r.texto.nota)}</p>
      <p class="licao"><b>O que levar daqui</b>${esc(r.texto.licao)}</p>
      <div class="txt"><p><b>O que esta página não diz</b>${esc(r.texto.nao_diz)}</p></div>
      <div class="abrir"><details><summary>Ver os números</summary><div class="rol" tabindex="0" role="region" aria-label="Números de cada bolsa"></div></details>
        <details><summary>Comparar os períodos</summary>${tabela(["Período", "Caíram 20% ou mais", "Metade caiu ao menos", "Metade voltou em até"], r.periodos.map((p) => p.resumo))}<p>${esc(r.texto.duracoes)}</p></details>
        <details class="rapida"><summary><b>Pergunta rápida.</b> ${esc(r.rapida.pergunta)}</summary>${perguntas.respostas(r.rapida)}</details>
        <details><summary>Regra, pesquisa e fontes</summary><p><b>Regra.</b> ${esc(r.texto.regra)}</p><p><b>Países e datas.</b> ${esc(r.texto.escolhas)}</p>${pesquisa(r.pesquisa)}
          <p><b>Fontes.</b> Yahoo Finance, fechamento semanal, ${esc(r.fontes.quando)}: ${r.fontes.series.map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.nome)}</a>`).join(", ")}.</p></details></div>
    </article>`;

  carregar(["./textos.json", "../por-mercado/paineis.json"], principal, (textos, base, dados) => {
    const r = montar(textos, base, dados);
    if (r.falta) { principal.innerHTML = `<p class="vazio">Sem esta página nesta coleta: ${esc(r.falta)}. Ela volta quando a coleta trouxer o dado.</p>`; return; }
    principal.innerHTML = pagina(r);
    const $ = (s) => principal.querySelector(s), mapa = $(".mapa"), dica = Object.assign(document.createElement("div"), {className: "dica", hidden: true});
    let atual = 0, porRegiao = true;

    function desenhar() {
      const p = r.periodos[atual], n = p.meses.length;
      const linha = (l) => `<div class="linha" data-l="${p.linhas.indexOf(l)}"><span>${esc(l.nome)}</span><svg viewBox="0 0 ${n} 1" preserveAspectRatio="none" aria-hidden="true">${l.meses.map((q, i) => q === null ? "" : `<rect x="${i + 0.06}" width=".88" height="1" fill="var(--q${faixa(q)})"/>`).join("")}</svg><b>${l.pior ? "−" : ""}${l.pior}%</b></div>`;
      const eixo = `<div class="linha eixo"><span>${esc(p.anos)}</span><div>${p.marcas.map(([m, i]) => `<span style="left:${100 * i / n}%">${esc(m)}</span>`).join("")}</div><b>pior</b></div>`;
      mapa.style.maxWidth = 190 + 48 * n + "px";   // com 12 meses, as colunas não se esticam na tela larga
      mapa.innerHTML = eixo + (porRegiao ? r.regioes.map((nome) => `<h3>${esc(nome)}</h3>${p.linhas.filter((l) => l.regiao === nome).map(linha).join("")}`).join("") : p.linhas.map(linha).join(""));
      dica.hidden = true;
    }
    trocar($(".periodos"), (i) => {
      atual = i;
      const p = r.periodos[i];
      $(".leitura p").textContent = p.frase;
      $(".tres").innerHTML = p.numeros.map(([k, v, d]) => `<div><dt>${esc(k)}</dt><dd><b>${esc(v)}</b>${esc(d)}</dd></div>`).join("");
      $(".rol").innerHTML = tabela(COLUNAS, p.linhas.map((l) => l.celulas));
      desenhar();
    }, Math.max(0, r.periodos.findIndex((p) => p.id === PADRAO)));
    trocar($(".ordem"), (i) => { porRegiao = i === 0; desenhar(); }, 0);
    perguntas.ligar($(".rapida"), r.rapida);

    // O valor do mês aparece ao passar o ponteiro ou ao tocar; por teclado e leitor de tela, os números estão na tabela.
    function apontar(e) {
      const alvo = e.target.closest("[data-l]");
      dica.hidden = !alvo;
      if (!alvo) return;
      const p = r.periodos[atual], l = p.linhas[+alvo.dataset.l], n = p.meses.length, caixa = alvo.querySelector("svg").getBoundingClientRect(), fora = mapa.getBoundingClientRect();
      const k = Math.min(n - 1, Math.max(0, Math.floor((e.clientX - caixa.left) / caixa.width * n))), q = l.meses[k];
      dica.innerHTML = `<b>${esc(l.nome)}</b>${esc(p.meses[k])}: ${q === null ? "sem dado" : `até ${q}% abaixo do topo`}`;
      mapa.append(dica);
      dica.style.left = Math.max(0, Math.min(mapa.clientWidth - dica.offsetWidth, caixa.left - fora.left + (k + 0.5) / n * caixa.width - dica.offsetWidth / 2)) + "px";
      dica.style.top = alvo.offsetTop - dica.offsetHeight - 6 + "px";
    }
    mapa.addEventListener("pointermove", apontar);
    mapa.addEventListener("pointerdown", apontar);
    mapa.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") dica.hidden = true; });
  });
})();
