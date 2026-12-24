/* Pergunta com resposta na hora: a "Pergunta rápida" dos cartões e o palpite dos painéis em passos. Sem nota, e nada é guardado.
   q = {pergunta, opcoes, certa, explica}; certa é a posição da resposta em opcoes. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado;

  const respostas = (q) => `<div class="opcoes" role="group" aria-label="Respostas">${q.opcoes.map((o, i) => `<button type="button" data-opcao="${i}" aria-pressed="false">${esc(o)}</button>`).join("")}</div><p class="retorno" role="status"></p>`;

  const RAPIDA = {certo: () => "Isso mesmo.", errado: (q) => `Não é essa. A resposta é “${q.opcoes[q.certa]}”.`};

  // Trocar de resposta é permitido: a explicação é a mesma, e só muda a primeira frase.
  function ligar(host, q, frases = RAPIDA, aoResponder = () => {}) {
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-opcao]");
      if (!b) return;
      host.querySelectorAll("[data-opcao]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      host.querySelector(".retorno").innerHTML = `<b>${esc((+b.dataset.opcao === q.certa ? frases.certo : frases.errado)(q))}</b> ${esc(q.explica)}`;
      aoResponder();
    });
  }

  raiz.PerguntasPorMercado = {respostas, ligar};
})(this);
