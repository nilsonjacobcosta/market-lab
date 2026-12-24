/* Pergunta com resposta na hora: a "Pergunta rápida" de cada cartão. Sem nota, e nada é guardado.
   q = {pergunta, opcoes, certa, explica}; certa é a posição da resposta em opcoes. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado;

  const respostas = (q) => `<div class="opcoes" role="group" aria-label="Respostas">${q.opcoes.map((o, i) => `<button type="button" data-opcao="${i}" aria-pressed="false">${esc(o)}</button>`).join("")}</div><p class="retorno" role="status"></p>`;

  // Trocar de resposta é permitido: a explicação é a mesma, e só muda a primeira frase.
  function ligar(host, q) {
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-opcao]");
      if (!b) return;
      const i = +b.dataset.opcao;
      host.querySelectorAll("[data-opcao]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      host.querySelector(".retorno").innerHTML = `<b>${i === q.certa ? "Isso mesmo." : `Não é essa. A resposta é “${esc(q.opcoes[q.certa])}”.`}</b> ${esc(q.explica)}`;
    });
  }

  raiz.PerguntasPorMercado = {respostas, ligar};
})(this);
