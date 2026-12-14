// Chave discreta de claro/escuro, igual em todos os painéis. Carregar no <head>, antes dos scripts da página.
// A página abre sempre no modo do aparelho; a escolha vale até sair dela e não é guardada.
(() => {
  "use strict";
  const real = window.matchMedia.bind(window), doAparelho = real("(prefers-color-scheme: dark)");
  let escolha = null;   // null = segue o aparelho
  const escuro = () => escolha === null ? doAparelho.matches : escolha;
  const ouvintes = [];
  const avisar = () => ouvintes.forEach(({f, mq}) => f.call(mq, {matches: mq.matches, media: mq.media}));

  // os scripts das páginas perguntam o tema por matchMedia: a resposta passa a considerar a chave
  window.matchMedia = (consulta) => {
    const m = /^\s*\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)\s*$/.exec(consulta);
    if (!m) return real(consulta);
    const mq = {media: consulta, get matches() { return (m[1] === "dark") === escuro(); }};
    mq.addEventListener = mq.addListener = (...a) => { const f = a[a.length - 1]; ouvintes.push({f, mq}); };
    mq.removeEventListener = mq.removeListener = (...a) => {
      const i = ouvintes.findIndex(o => o.f === a[a.length - 1]); if (i >= 0) ouvintes.splice(i, 1);
    };
    return mq;
  };
  doAparelho.addEventListener("change", () => { if (escolha === null) { desenhar(); avisar(); } });

  // o CSS das páginas usa @media (prefers-color-scheme: dark): a chave liga ou desliga essas regras
  const originais = new Map();
  const aplicar = (regras) => {
    for (const r of regras) {
      if (r.media && !originais.has(r) && /prefers-color-scheme:\s*dark/.test(r.media.mediaText)) originais.set(r, r.media.mediaText);
      if (originais.has(r)) r.media.mediaText = escolha === null ? originais.get(r) : escolha ? "all" : "not all";
    }
  };

  // Fase da Lua pela data e hora (série de J. Meeus, "Astronomical Algorithms", cap. 48)
  function faseLua(quando) {
    const T = (quando.getTime() / 86400000 + 2440587.5 - 2451545) / 36525, g = Math.PI / 180;
    const D = (297.8501921 + 445267.1114034 * T) * g, M = (357.5291092 + 35999.0502909 * T) * g, L = (134.9633964 + 477198.8675055 * T) * g;
    const i = 180 - D / g - 6.289 * Math.sin(L) + 2.1 * Math.sin(M) - 1.274 * Math.sin(2 * D - L) - 0.658 * Math.sin(2 * D) - 0.214 * Math.sin(2 * L) - 0.11 * Math.sin(D);
    const volta = (((180 - i) % 360) + 360) % 360;   // 0 = nova, 90 = quarto crescente, 180 = cheia
    const parte = (1 + Math.cos(i * g)) / 2, crescente = volta < 180;
    const nome = volta < 6 || volta > 354 ? "Lua nova" : Math.abs(volta - 90) < 6 ? "Quarto crescente" : Math.abs(volta - 180) < 6 ? "Lua cheia"
      : Math.abs(volta - 270) < 6 ? "Quarto minguante" : volta < 90 ? "Lua crescente" : volta < 180 ? "Crescente gibosa" : volta < 270 ? "Minguante gibosa" : "Lua minguante";
    return {parte, crescente, nome};
  }
  // no hemisfério sul a parte iluminada aparece do lado contrário; o fuso do aparelho diz onde a pessoa está
  function noSul() {
    const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    return /^(America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Maceio|Belem|Santarem|Araguaina|Cuiaba|Campo_Grande|Porto_Velho|Manaus|Rio_Branco|Eirunepe|Noronha|Argentina\/.+|Buenos_Aires|Montevideo|Santiago|Punta_Arenas|Asuncion|La_Paz|Lima)|Australia\/|Pacific\/Auckland|Africa\/(Johannesburg|Maputo|Luanda))/.test(fuso);
  }
  function desenhoLua(f, sul) {
    const r = 9, rx = (r * Math.abs(1 - 2 * f.parte)).toFixed(2), sentido = f.parte > 0.5 ? 1 : 0;
    const luz = `M12 3A${r} ${r} 0 0 1 12 21A${rx} ${r} 0 0 ${sentido} 12 3Z`;
    const espelho = f.crescente === sul ? ' transform="matrix(-1 0 0 1 24 0)"' : "";
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="${r}"/><path class="luz" d="${luz}"${espelho}/></svg>`;
  }
  const SOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';

  const botoes = new Set();
  // o desenho mostra o modo para onde o clique leva: lua (escurecer) ou sol (clarear)
  function desenhar() {
    for (const b of botoes) {
      if (!b.isConnected) { botoes.delete(b); continue; }
      const f = faseLua(new Date());
      b.innerHTML = escuro() ? SOL : desenhoLua(f, noSul());
      b.title = escuro() ? "Mudar para o modo claro" : `Mudar para o modo escuro (agora: ${f.nome}, ${Math.round(f.parte * 100)}% iluminada)`;
      b.setAttribute("aria-label", b.title);
    }
  }
  function alternar() {
    escolha = !escuro();
    if (escolha === doAparelho.matches) escolha = null;
    for (const folha of document.styleSheets) { try { aplicar(folha.cssRules); } catch (e) { /* folha de outro site */ } }
    desenhar(); avisar();
  }
  function botao() {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chave-tema"; b.addEventListener("click", alternar);
    botoes.add(b); queueMicrotask(desenhar);
    return b;
  }
  window.temaML = {botao, alternar, escuro, faseLua};

  const estilo = document.createElement("style");
  estilo.textContent = `button.chave-tema{min-height:0;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;background:none;border:0;border-radius:50%;padding:0;color:#64748b;cursor:pointer}
.chave-tema:focus-visible{outline:2px solid currentColor;outline-offset:1px}
.chave-tema svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.chave-tema circle{fill:#334155;stroke:#334155;stroke-width:1.4}
.chave-tema .luz{fill:#ffd766;stroke:none}
button.chave-tema.no-canto{position:absolute;top:2px;right:4px;z-index:5}
@media print{.chave-tema{display:none}}`;
  document.head.append(estilo);
  document.addEventListener("DOMContentLoaded", () => {
    const b = botao(); b.classList.add("no-canto"); document.body.append(b);
    setInterval(desenhar, 600000);   // a fase muda devagar; redesenha de 10 em 10 minutos
  });
})();
