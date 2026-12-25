// Selo de dados: a mesma linha, no mesmo lugar, em todos os painéis (data do dado, fonte e frequência).
(() => {
  "use strict";
  const eu = document.currentScript, raiz = new URL("../", eu.src);
  const host = document.getElementById("selo-dados");
  if (!host) return;
  const RAW = "https://raw.githubusercontent.com/nilsonjacobcosta/";
  const local = (caminho) => new URL(caminho, raiz).href;
  const TV = "widgets do TradingView";
  // sem url: a página já mostra a data no topo, e o selo traz só fonte e frequência; "texto" é uma linha fixa
  const PAINEIS = {
    "leitura": {fonte: "Yahoo Finance", freq: "leitura 1 vez por dia; preços mais vezes"},
    "besst-movimento": {fonte: "Yahoo Finance", freq: "1 vez por dia, com o último dia fechado"},
    "besst-cotacoes": {url: local("dados/besst/painel.json"), campo: "gerado_em", rotulo: "Lista atualizada em", fonte: "Yahoo Finance (lista) e " + TV + " (cotações)", freq: "lista 1 vez por dia útil; cotações com atraso"},
    "besst-quadro": {fonte: "Yahoo Finance e CVM", freq: "1 vez por dia útil"},
    "monitor-besst": {fonte: "Yahoo Finance", freq: "1 vez por dia útil, depois do fechamento"},
    "lisboa-cotacoes": {url: local("dados/portugal/painel.json"), campo: "gerado_em", rotulo: "Lista atualizada em", fonte: "Monitor Portugal (lista) e " + TV + " (cotações)", freq: "lista 1 vez por dia útil; cotações com atraso"},
    "portugal": {fonte: "cotações de fonte pública; proventos pelos comunicados das empresas", freq: "1 vez por dia útil, depois do fecho de Lisboa"},
    "ativos": {fonte: "Yahoo Finance e órgãos oficiais (no balão de cada item)", freq: "várias vezes ao dia, com atraso"},
    "tendencias": {fonte: "Yahoo Finance", freq: "dias úteis"},
    "mercados": {fonte: "indicada em cada gráfico", freq: "dias úteis; parte das séries é semanal ou mensal"},
    "terminal": {fonte: "Bitview; preço e custo conferidos com Yahoo Finance e Coin Metrics", freq: "1 vez por dia, com o último dia completo em UTC"},
    "tempo-real": {texto: "Cotações direto dos " + TV + "; o atraso varia por ativo."},
    "estudo": {texto: "Estudo histórico com dados coletados em 02/11/2026; não se atualiza."},
  };
  const p = PAINEIS[host.dataset.painel];
  if (!p) return;
  host.style.cssText = "font-size:.8rem;line-height:1.5;border:1px solid var(--line,#8886);border-radius:6px;padding:6px 10px;margin:" + (host.dataset.painel === "ativos" ? "10px 12px" : "10px 0") + ";opacity:.9";
  const escrever = (partes) => {
    host.replaceChildren(...partes.flatMap(([rotulo, texto], i) => {
      const b = document.createElement("b"); b.textContent = rotulo + ": ";
      return [...(i ? [document.createTextNode(" · ")] : []), b, document.createTextNode(texto)];
    }));
  };
  if (p.texto) { escrever([["Dados", p.texto]]); return; }
  // datas sem fuso já vêm em horário de Brasília
  const quando = (v) => {
    const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d)$/.exec(v || "");
    if (m) return `${m[3]}/${m[2]}/${m[1]}, ${m[4]}`;
    const d = new Date(v);
    return isNaN(d) ? null : d.toLocaleString("pt-BR", {timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"});
  };
  const fim = [["Fonte", p.fonte], ["Atualização", p.freq]];
  escrever(fim);
  if (!p.url) return;
  fetch(p.url, {cache: "no-store"}).then(r => r.ok ? r.json() : null).then(d => {
    const q = d && quando(d[p.campo]);
    escrever([[p.rotulo, q ? q + " (Brasília)" : "data indisponível"], ...fim]);
  }).catch(() => escrever([[p.rotulo, "data indisponível"], ...fim]));
})();
