/* Seletor: Buscar (listas com mais de 40 itens), "Vistos há pouco" (BESST) e a linha fixa da lista, na faixa reservada.
   Carregado sob demanda por index.html; sem ele os dois select nativos continuam funcionando. */
(() => {
"use strict";
const P = window.PAS, $ = P.$, F = $("faixa"), K = "pa-vistos-" + P.classe, ct = $("cont");
let q, v, ln, ult = "";
const ler = () => { try { return JSON.parse(localStorage.getItem(K)) || []; } catch (e) { return []; } };
const gravar = a => { try { localStorage.setItem(K, JSON.stringify(a)); } catch (e) { /* armazenamento bloqueado: segue sem Vistos */ } };
const mk = (t, id) => { const e = document.createElement(t); if (id) e.id = id; F.append(e); return e; };
function render() {
  const l = P.lista();
  if (!q) {
    q = mk("input", "bq"); q.type = "search"; q.placeholder = "Buscar"; q.autocomplete = "off";
    q.setAttribute("aria-label", "Buscar ativo"); q.setAttribute("aria-controls", "atv");
    q.addEventListener("input", () => { P.povoar(q.value); ct.textContent = P.h ? P.n + " resultados" : "0 resultados habilitados"; });
    q.addEventListener("keydown", e => {
      if (e.key !== "Enter") return; e.preventDefault();
      const o = [...$("atv").options].find(o => !o.disabled && !o.dataset.x);
      if (o) { q.value = ""; P.ir(o.value, true); } else ct.textContent = "0 resultados habilitados";
    });
    v = mk("div", "vistos"); ln = mk("p", "linha");
  }
  if (ult !== l.id) { ult = l.id; q.value = ""; P.povoar(""); }
  q.hidden = P.total() <= 40;
  const a = P.vistos ? ler().filter(k => P.hab(k) && P.noLista(k)).slice(0, 5) : [];
  v.replaceChildren(); v.hidden = !a.length;
  a.forEach(k => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = k; b.addEventListener("click", () => P.ir(k, true)); v.append(b); });
  v.setAttribute("aria-label", "Vistos há pouco");
  ln.hidden = !l.linha; ln.textContent = "";
  if (l.linha) { const s = document.createElement("strong"); s.textContent = l.titulo || l.rotulo; ln.append(s, document.createElement("br"), l.linha); }
}
P.sel = { render, visto: k => { if (!P.vistos) return; gravar([k, ...ler().filter(x => x !== k)].slice(0, 5)); render(); } };
render();
})();
