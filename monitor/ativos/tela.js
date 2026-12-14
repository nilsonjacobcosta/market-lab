// Tela cheia com os cartões do painel em listas do TradingView. Os scripts deles só carregam depois do clique.
(() => {
  "use strict";
  const fx = (codigos, prefixo = "") => codigos.split(" ").map(c => [c, "FX_IDC:" + prefixo + c]);
  // [título, itens, itens do painel sem equivalente nos widgets gratuitos]
  const CARTOES = [
    ["Destaques", [["Ibovespa", "BMFBOVESPA:IBOV"], ["Índice do dólar (DXY)", "CAPITALCOM:DXY"], ["S&P 500 (CFD)", "FOREXCOM:SPXUSD"],
      ["Petróleo WTI", "TVC:USOIL"], ["Juros Fed (teto)", "FRED:DFEDTARU"], ["Bitcoin/USD", "BITSTAMP:BTCUSD"]], ""],
    ["Índices americanos", [["Ibovespa", "BMFBOVESPA:IBOV"], ["S&P/TSX", "TSX:TSX"], ["Dow Jones (CFD)", "FOREXCOM:DJI"],
      ["Nasdaq 100 (CFD)", "CAPITALCOM:US100"], ["Russell 2000 (CFD)", "CAPITALCOM:RTY"], ["S&P 500 (CFD)", "FOREXCOM:SPXUSD"],
      ["VIX (CFD)", "CAPITALCOM:VIX"], ["S&P/BMV IPC", "INDEX:MXX"]], "Nasdaq Composto (aparece o Nasdaq 100, que é outro índice)"],
    ["Índices europeus", [["DAX", "XETR:DAX"], ["IBEX 35", "BME:IBC"], ["CAC 40", "EURONEXT:PX1"], ["FTSE MIB", "INDEX:FTSEMIB"],
      ["WIG20", "GPW:WIG20"], ["FTSE 100 (CFD)", "FOREXCOM:UKXGBP"], ["OMXS30", "OMXSTO:OMXS30"], ["SMI", "SIX:SMI"],
      ["Euro Stoxx 50 (CFD)", "OANDA:EU50EUR"]], ""],
    ["Índices asiáticos", [["S&P/ASX 200 (CFD)", "OANDA:AU200AUD"], ["Shanghai", "SSE:000001"], ["SZSE Component", "SZSE:399001"],
      ["KOSPI", "INDEX:KSIC"], ["Hang Seng", "HSI:HSI"], ["BSE Sensex", "BSE:SENSEX"], ["Nikkei 225 (CFD)", "OANDA:JP225USD"]],
      "Tadawul All Share, BIST 100"],
    ["Cesta DX", [["DXY", "CAPITALCOM:DXY"], ["EUR/USD", "FX:EURUSD"], ["USD/JPY", "FX:USDJPY"], ["GBP/USD", "FX:GBPUSD"],
      ...fx("CAD SEK CHF", "USD").map(([c, s]) => ["USD/" + c, s])], ""],
    ["Commodities", [["Cobre (CFD)", "CAPITALCOM:COPPER"], ["Prata", "TVC:SILVER"], ["Ouro", "TVC:GOLD"],
      ["Petróleo Brent", "TVC:UKOIL"], ["Petróleo WTI", "TVC:USOIL"]], ""],
    ["Outros ativos", [["S&P 500 (CFD)", "OANDA:SPX500USD"], ["Nasdaq 100 (CFD)", "OANDA:NAS100USD"], ["Dow (CFD)", "OANDA:US30USD"],
      ["Russell 2000 (CFD)", "OANDA:US2000USD"], ["US 2 anos (%, diário)", "FRED:DGS2"], ["US 10 anos (%, diário)", "FRED:DGS10"],
      ["EWZ (ETF Brasil)", "AMEX:EWZ"], ["Bitcoin/USD", "BITSTAMP:BTCUSD"]], "Juros de 10 anos de GB, DE e JP"],
    ["Mundo (USD contra moedas)", fx("NIO DOP UYU CRC PEN JMD PYG CZK DKK HUF NOK NGN EGP PHP ILS TWD HKD NZD", "USD"), ""],
    ["Emergentes (USD contra moedas)", fx("ARS AUD BRL CLP CNY COP INR KRW MXN RUB SAR TRY ZAR", "USD"), ""],
  ];

  const estilo = document.createElement("style");
  estilo.textContent = `body button.abre-tela{position:absolute;top:12px;right:calc(var(--pad) + 64px);z-index:5;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;min-height:0;padding:0;background:none;border:0;border-radius:50%;color:#64748b;cursor:pointer}
.abre-tela:focus-visible{outline:2px solid currentColor;outline-offset:1px}
.abre-tela svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
@media (max-width:640px){h1{padding-right:96px}}
#tela{position:fixed;inset:0;z-index:50;background:var(--bg);color:var(--txt);display:flex;flex-direction:column;gap:6px;padding:8px}
#tela[data-tema="light"]{--bg:#f2f4f7;--card:#fff;--line:#cbd5e0;--txt:#152131;--mut:#566577;color-scheme:light}
#tela[data-tema="dark"]{--bg:#0b0d10;--card:#14181d;--line:#232a32;--txt:#e6edf3;--mut:#93a1af;color-scheme:dark}
#tela header{display:flex;align-items:center;gap:8px;padding:0}
#tela header b{margin-right:auto}
#tela header button:not(.chave-tema){font:inherit;color:var(--txt);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:6px 14px;cursor:pointer}
#tela .grade{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:minmax(300px,1fr);gap:8px}
#tela section{display:flex;flex-direction:column;min-height:0;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:4px}
#tela h3{margin:0 4px 2px;font-size:.95rem}
#tela h3 a{font-weight:400;font-size:.78em;margin-left:8px;color:inherit}
#tela .tradingview-widget-container{flex:1;min-height:0}
#tela .tradingview-widget-container__widget{height:100%;width:100%}
#tela iframe{color-scheme:light}
#tela p{margin:2px 4px;font-size:.76rem;color:var(--mut)}
@media (max-width:1000px){#tela .grade{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:640px){#tela .grade{grid-template-columns:1fr}}
@media print{.abre-tela{display:none}}`;
  document.head.append(estilo);

  const el = (tag, texto) => { const e = document.createElement(tag); if (texto) e.textContent = texto; return e; };

  function cartao([titulo, itens, faltam], tema) {
    const caixa = el("section"), h = el("h3", titulo), cont = el("div"), alvo = el("div"), s = el("script");
    const credito = el("a", "ver no TradingView");   // crédito exigido pelo TradingView
    credito.href = "https://www.tradingview.com/"; credito.target = "_blank"; credito.rel = "noopener nofollow";
    h.append(credito);
    cont.className = "tradingview-widget-container"; alvo.className = "tradingview-widget-container__widget";
    s.async = true; s.src = "https://s3.tradingview.com/external-embedding/embed-widget-market-quotes.js";
    s.text = JSON.stringify({width: "100%", height: "100%", locale: "br", colorTheme: tema, isTransparent: true, showSymbolLogo: false,
      symbolsGroups: [{name: titulo, symbols: itens.map(([d, name]) => ({name, displayName: d}))}]});
    s.onerror = () => { cont.textContent = "O TradingView não carregou."; };
    cont.append(alvo); caixa.append(h, cont);
    if (faltam) caixa.append(el("p", "Sem widget: " + faltam + "."));
    setTimeout(() => cont.append(s), 400);   // só depois de a tela estar no tamanho final
    return caixa;
  }

  function abrir(origem) {
    const escuro = matchMedia("(prefers-color-scheme: dark)");
    const tela = el("div"), topo = el("header"), grade = el("div"), fechar = el("button", "Fechar (Esc)");
    tela.id = "tela"; tela.setAttribute("role", "dialog"); tela.setAttribute("aria-modal", "true"); tela.setAttribute("aria-label", "Cartões em tela cheia");
    fechar.type = "button"; grade.className = "grade";
    topo.append(el("b", "Painel de Ativos · TradingView"));
    if (window.temaML) topo.append(temaML.botao());
    topo.append(fechar);
    // os widgets do TradingView não trocam de tema depois de abertos: são montados de novo
    const montar = () => {
      const tema = escuro.matches ? "dark" : "light";
      tela.dataset.tema = tema;
      grade.replaceChildren(...CARTOES.map(c => cartao(c, tema)));
    };
    escuro.addEventListener("change", montar);
    montar();
    tela.append(topo, grade, el("p", "Cotações do TradingView, um site de terceiros, que registra o seu endereço IP. Podem diferir das do painel. CFD é o preço negociado numa corretora, não o índice oficial. Nas listas, D = dado atrasado e E = só o fechamento do último dia encerrado."));
    const antes = [...document.body.children];
    const sair = () => {
      if (!tela.isConnected) return;
      escuro.removeEventListener("change", montar); tela.remove(); antes.forEach(e => { e.inert = false; }); document.body.style.overflow = "";
      document.removeEventListener("keydown", tecla); document.removeEventListener("fullscreenchange", mudou);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      if (origem) origem.focus();
    };
    const tecla = (e) => { if (e.key === "Escape") sair(); };
    const mudou = () => { if (!document.fullscreenElement) sair(); };
    fechar.addEventListener("click", sair); document.addEventListener("keydown", tecla);
    antes.forEach(e => { e.inert = true; }); document.body.style.overflow = "hidden"; document.body.append(tela); fechar.focus();
    if (tela.requestFullscreen) tela.requestFullscreen().then(() => document.addEventListener("fullscreenchange", mudou)).catch(() => {});
  }

  document.addEventListener("DOMContentLoaded", () => {
    const b = el("button");
    b.type = "button"; b.className = "abre-tela"; b.title = "Ver os cartões em tela cheia (TradingView)";
    b.setAttribute("aria-label", b.title);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    b.addEventListener("click", () => abrir(b));
    document.body.append(b);
  });
})();
