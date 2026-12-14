// Chave ↻ "coletar agora": abre no GitHub a página da rotina que coleta os dados deste painel.
// A página não guarda token e não dispara nada sozinha: só quem tem permissão no repositório vê "Run workflow".
(() => {
  "use strict";
  const {rotina, oQue} = document.currentScript.dataset;
  const estilo = document.createElement("style");
  estilo.textContent = `a.chave-coleta{position:absolute;top:2px;right:36px;z-index:5;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;color:#64748b}
.chave-coleta:focus-visible{outline:2px solid currentColor;outline-offset:1px}
.chave-coleta svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
@media print{.chave-coleta{display:none}}`;
  document.head.append(estilo);
  document.addEventListener("DOMContentLoaded", () => {
    const a = document.createElement("a");
    a.className = "chave-coleta";
    a.href = "https://github.com/nilsonjacobcosta/market-lab/actions/workflows/" + rotina;
    a.target = "_blank"; a.rel = "noopener";
    a.title = `Coletar ${oQue} agora: abre a rotina no GitHub (só o administrador consegue rodar)`;
    a.setAttribute("aria-label", a.title);
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/></svg>';
    document.body.append(a);
  });
})();
