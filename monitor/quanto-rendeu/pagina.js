/* Página "Quanto rendeu de verdade?": um palpite, quatro réguas e o ano de começo à escolha. */
(() => {
  "use strict";
  const {montar, CURTO} = window.ContasDoRendimento, {linhas, barras, COR} = window.DesenhosDoRendimento, {esc} = window.GraficoPorMercado, perguntas = window.PerguntasPorMercado;
  const {ligacao, pesquisa, fontes, atrasos, tabela, carregar} = window.ComumPorMercado, principal = document.getElementById("rendimento");
  const PALPITE = {certo: () => "Os dados confirmam o seu palpite.", errado: (q) => `Os dados mostram outra coisa: ${q.opcoes[q.certa]}.`}, REAL = 1;   // a régua que responde ao palpite

  const pagina = (r) => `<article class="cartao" id="conta">
      <div><h2>R$&nbsp;100 no Ibovespa</h2><p>${esc(r.palpite.contexto)}</p>${atrasos(r.avisos)}</div>
      ${r.palpite.vale ? `<div class="palpite"><p class="pergunta"><b>Seu palpite.</b> ${esc(r.palpite.pergunta)}</p>${perguntas.respostas(r.palpite)}<button type="button" class="pular">Ver sem palpite</button></div>` : ""}
      <div class="resultado" hidden>
        <div class="fichas" role="group" aria-label="Régua">${r.reguas.map((g, i) => `<button type="button" data-i="${i}">${esc(g.nome)}</button>`).join("")}</div>
        <div aria-live="polite"><p class="resposta" tabindex="-1"></p><p class="detalhes"></p></div>
        <ul class="legenda"></ul>
        <div class="linhas"></div>
        <div class="comeco"><label for="ano">Ano de começo: <b id="ano-escolhido"></b></label> <b id="por-ano"></b><div class="barras"></div><input type="range" id="ano" min="0" max="${r.comecos.length - 1}" step="1" value="0"><p class="nota sobre-as-barras"></p></div>
        <p class="contagem"></p>
        <p class="licao"><b>O que levar daqui</b>${esc(r.texto.licao)}</p>
        <p>${esc(r.decadas)}</p>
        <div class="txt"><p><b>Como ler</b>${esc(r.texto.como_ler)}</p><p><b>O que esta página não diz</b>${esc(r.texto.nao_diz)}</p></div>
        <div class="abrir"><details><summary>Ver os ${r.tabela.length} começos</summary>${tabela(["R$ 100 em", "Em reais", "Sem a inflação", "Em dólares", "Na Selic"], r.tabela)}<p>Valores em ${esc(r.fim)}. Em dólares, a conta começa com US$&nbsp;100.</p></details>
          <details><summary>Regra, pesquisa e fontes</summary><p><b>Regra.</b> ${esc(r.texto.regra)}</p><p><b>Por que só o Brasil.</b> ${esc(r.texto.so_brasil)}</p>${pesquisa(r.pesquisa)}${fontes(r.fontes)}</details></div>
        <p>Para ver o Ibovespa, a Selic, a inflação e o dólar em gráficos inteiros, siga para ${ligacao("Brasil, em Um mercado por vez", "monitor/por-mercado/?painel=brasil")}.</p>
      </div></article>`;

  carregar(["./textos.json", "../por-mercado/paineis.json"], principal, (textos, base, dados) => {
    const r = montar(textos, base, dados);
    if (r.falta) { principal.innerHTML = `<p class="vazio">Sem esta conta nesta coleta: ${esc(r.falta)}. Ela volta quando a coleta trouxer o dado.</p>`; return; }
    principal.innerHTML = pagina(r);
    const $ = (s) => principal.querySelector(s), resultado = $(".resultado"), controle = $("#ano"), casaDasBarras = $(".barras");
    let regua = REAL, inicio = 0, eixo = null;

    function desenhar() {
      const g = r.reguas[regua];
      linhas($(".linhas"), r.comecos[inicio], g.id);
      eixo = barras(casaDasBarras, r.comecos, g.id, inicio);
      if (!eixo) return;
      const bola = 20;   // largura do botão do controle: o centro dele acompanha o centro de cada barra
      controle.style.marginLeft = eixo.primeiro - bola / 2 + "px"; controle.style.width = eixo.ultimo - eixo.primeiro + bola + "px";
    }
    function mostrar() {
      const g = r.reguas[regua], c = r.comecos[inicio];
      principal.querySelectorAll(".fichas [data-i]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === regua)));
      $(".resposta").textContent = c.respostas[g.id]; $(".detalhes").textContent = `${c.detalhes[g.id]} ${g.explica}`;
      $(".sobre-as-barras").textContent = `As barras mostram ${g.id === "selic" ? "quantos pontos percentuais a bolsa rendeu a mais ou a menos que a Selic, por ano" : "o ganho por ano"}. As vazadas têm menos de ${CURTO} anos, e nelas o acaso pesa mais.`;
      $(".contagem").textContent = `${g.comecos} ${g.outroFim}`;
      $(".legenda").innerHTML = (g.id === "reais" ? [g] : [r.reguas[0], g]).map((x) => `<li><svg width="28" height="10" aria-hidden="true"><line x1="1" y1="5" x2="27" y2="5" stroke="var(${COR[x.id]})" stroke-width="2.6"/></svg>${esc(x.linha)}</li>`).join("") + "<li>Tracejado: o ponto de partida, 100</li>";
      $("#ano-escolhido").textContent = c.desde; $("#por-ano").textContent = c.rotulos[g.id]; controle.value = inicio; controle.setAttribute("aria-valuetext", `${c.desde}. ${c.respostas[g.id]}`);
      desenhar();
    }
    $(".fichas").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) { regua = +b.dataset.i; mostrar(); } });
    controle.addEventListener("input", () => { inicio = +controle.value; mostrar(); });
    casaDasBarras.addEventListener("click", (e) => { if (eixo) { inicio = eixo.qual(e.clientX - casaDasBarras.getBoundingClientRect().left); mostrar(); } });

    const abrir = () => { if (!resultado.hidden) return; resultado.hidden = false; if ($(".pular")) $(".pular").hidden = true; mostrar(); new ResizeObserver(desenhar).observe($(".linhas")); };
    if (r.palpite.vale) {
      perguntas.ligar($(".palpite"), {...r.palpite, explica: ""}, PALPITE, abrir);
      $(".pular").addEventListener("click", () => { abrir(); $(".resposta").focus(); });
    }
    if (!r.palpite.vale || new URLSearchParams(location.search).get("ver") === "tudo") abrir();
  });
})();
