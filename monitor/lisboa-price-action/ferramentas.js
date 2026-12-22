/* Ferramentas do Price Action: carregado só ao abrir a gaveta "Ferramentas" pela primeira vez.
   Usa o objeto window.PA criado em index.html (dados, escala, desenho). */
(() => {
"use strict";
const P = window.PA, $ = P.$, css = P.css, fmt = P.fmt, on = P.on;
const TIPO = {suporte: "suporte", resistencia: "resistência"}, NT = n => n + (n === 1 ? " toque" : " toques");
const cap = s => s[0].toUpperCase() + s.slice(1);
$("esc").innerHTML = `  <h3>Escalas</h3>
  <div class="esc"><label for="zoom">Esticar as velas na vertical</label><input type="range" id="zoom" min="0" max="100" value="0"><label for="pan">Subir ou descer a janela de preços</label><input type="range" id="pan" min="0" max="100" value="50" disabled><button class="chip" type="button" id="zoom-1" title="Voltar à escala inteira">1×</button></div>
  <div class="esc"><label for="zoomx">Alargar as velas (menos tempo na tela)</label><input type="range" id="zoomx" min="0" max="100" value="0"><label for="panx">Voltar ou avançar no tempo</label><input type="range" id="panx" min="0" max="100" value="100" disabled><button class="chip" type="button" id="zoomx-1" title="Voltar ao histórico inteiro">1×</button></div>
  <h3>Números</h3>
  <details id="c-tab"><summary>Tabelas de zonas, linhas e figuras</summary>
   <div class="ov"><table id="tab"><thead><tr><th>Zona</th><th>Toques</th><th>Datas dos toques</th><th>Travessias</th></tr></thead><tbody></tbody></table></div>
   <div class="ov"><table id="tab2"><thead><tr><th>Linha ou figura</th><th>Toques ou pivôs</th><th>Período</th><th>Travessias ou rompimento</th></tr></thead><tbody></tbody></table></div>
   <p class="mut" id="nota-motor"></p></details>
`;

// ---- textos: uma frase por ferramenta e cartões "o que é", sempre com o nível de evidência explicado ----
const LT = {
 "C": "Automático: recálculo a cada coleta pelos critérios. Manual: papel novo no universo, cadastro de proventos e OPA/saída de bolsa, revisados pelo dono. Pagamento em ações (scrip) e devolução de capital não contam; por isso papéis com esse perfil podem ficar fora."
};
const DESC = {
 "f-zonas": "Mostra até 3 faixas de cada lado do preço, em vez de 1.",
 "f-fib": "Razões entre o último fundo e o último topo confirmados. Esta página não cita estudo específico para esta figura.",
 "f-lin": "Retas por 3 ou mais fundos (ou topos) confirmados. Esta página não cita estudo específico para esta figura.",
 "f-fig": "Formatos parecidos com figuras clássicas; só a mais recente por padrão. Esta página não cita estudo específico para esta figura.",
 "f-piv": "Topos e fundos locais, confirmados 5 barras depois de ocorrer. Evidência: descrição do cálculo.",
 "f-mm": "Média dos últimos 50 fechamentos do prazo. Esta página não cita estudo específico para esta figura."
};
const TIT = {
 "c-regras": "Regras técnicas e câmbio",
 "c-div": "Dividendos e preço bruto",
 "c-liq": "Poucos negócios"
};
const EXTRA = {
 "EDPR": "EDPR: pagamento em ações (scrip); não é degrau de caixa simples.",
 "NBA": "NBA: mistura dinheiro, pagamento em ações e devolução de capital; o degrau do preço bruto não é só dividendo em dinheiro."
};
const CARTOES = {
 "c-zonas": [
  "Faixas de preço onde topos ou fundos anteriores ficaram próximos uns dos outros, em escala logarítmica. A largura da faixa acompanha a volatilidade (ATR).",
  "Cada faixa mostra quantas vezes o preço reagiu ali (N×) e, na tabela, as datas e as travessias. São contagens do passado. Na tela inicial aparecem só as duas mais próximas do preço: uma acima (traço contínuo, laranja) e uma abaixo (traço tracejado, azul).",
  "Contar toques não mostra que a região volte a funcionar. O corte em 8 zonas serve para a tela ficar legível; não é grau de importância. A página diz só onde o preço já reagiu, nunca onde reagirá.",
  "Esta página não cita estudo específico para esta figura."
 ],
 "c-fib": [
  "Razões geométricas (0,236 a 0,786) entre o último fundo e o último topo confirmados, ou o contrário, em escala logarítmica.",
  "As linhas mostram em que preços ficam essas razões do movimento passado. Os dois pontos são uma convenção: outra escolha muda os valores.",
  "Servem para comparar com o que o preço já fez. Nada aqui indica onde o preço irá.",
  "Esta página não cita estudo específico para esta figura."
 ],
 "c-lin": [
  "Retas, em escala logarítmica, que passam por pelo menos 3 fundos (suporte inclinado) ou 3 topos (resistência inclinada) confirmados. Os dois primeiros pivôs ficam a pelo menos 8 barras um do outro; um pivô seguinte só conta se ficar a até 0,5 ATR da reta, e nenhum fechamento entre o 1º e o último toque passa dela por mais de 0,25 ATR.",
  "A linha cobre só o trecho entre o 1º e o último toque. A tabela mostra os toques e as travessias. São contagens do passado.",
  "Olha as últimas 300 barras, então a janela se desloca e as linhas mudam a cada atualização. Escolher dois pontos para traçar uma reta dá muita liberdade: num controle com séries aleatórias, as regras acharam linhas em todas. Há no máximo 3 por lado.",
  "Esta página não cita estudo específico para esta figura."
 ],
 "c-fig": [
  "Se os pivôs confirmados têm o desenho de topo duplo, fundo duplo ou ombro-cabeça-ombro (e invertido), e se duas linhas de tendência formam um triângulo. As regras são escritas de antemão e medidas em ATR.",
  "O nome sempre começa com \"formato parecido com\": é uma comparação de desenho, não um diagnóstico. A linha do pescoço aparece tracejada. Se um fechamento passa dela depois de o desenho se formar, a lista registra a data do rompimento; o losango só marca o dia, sem direção. Por padrão aparece só a figura mais recente.",
  "Janela móvel de 300 barras: as figuras são recalculadas a cada atualização. Não há taxa de acerto. Num controle com séries aleatórias, as regras acharam figuras em todas. Cunhas, bandeiras e Elliott ficam de fora.",
  "Esta página não cita estudo específico para esta figura."
 ],
 "c-piv": [
  "Topos e fundos locais: uma máxima maior que as 5 barras anteriores e não menor que as 5 seguintes (o contrário para fundos).",
  "Um pivô só aparece 5 barras depois de ocorrer; por isso nunca é redesenhado depois de confirmado.",
  "O número de barras (5) é uma escolha, igual nos três prazos.",
  "Descrição do cálculo, sem estudo associado. Esta página não cita estudo específico para esta figura."
 ],
 "c-velas": [
  "Abertura, máxima, mínima e fechamento de cada período (dia, semana ou mês, no fuso do ativo).",
  "Vela vazada: fechou acima da abertura. Vela cheia: fechou abaixo. A direção vem só da forma, sem cor de compra ou venda. A linha pontilhada e a etiqueta à direita marcam o último fechamento. Toque ou passe o cursor no gráfico para ler os valores do período; a linha horizontal e a etiqueta na escala mostram o preço do ponto e a distância até o último fechamento; as setas do teclado também funcionam.",
  "Uma vela isolada diz pouco. O prazo semanal e o mensal usam só períodos completos.",
  "Esta página não cita estudo específico para esta figura."
 ],
 "c-mm": [
  "A média simples dos últimos 50 fechamentos do prazo escolhido (50 dias, 50 semanas ou 50 meses), que suaviza o ruído.",
  "Mostra se o preço recente está acima ou abaixo da média do período. Descreve o passado e atrasa em relação ao preço.",
  "Depende da janela escolhida: janelas diferentes contam histórias diferentes.",
  "Esta página não cita estudo específico para esta figura."
 ],
 "c-div": [
  "O preço bruto é o fechamento sem ajuste por proventos: no dia ex-dividendo ele pode cair, e o gráfico mostra um degrau.",
  "No dia ex-dividendo o preço bruto pode cair. A série ajustada recalcula o passado, e por isso as zonas de preço antigas podem aparecer deslocadas (descrição do cálculo). Pagamento em ações (scrip) e devolução de capital não são degrau de caixa simples.",
  "Datas ex-dividendo não são coletadas nesta versão. Para Lisboa: [referência não verificada].",
  "B (estudo empírico revisado por pares). Um estudo com ações dos EUA (Graham, Michaely e Roberts, 2003, Journal of Finance 58(6)) relata queda mediana do preço no dia ex menor que o valor do dividendo. Lido só o resumo; sem números aqui. Material de estudo: resultados passados descritos em artigos não se repetem de forma garantida."
 ],
 "c-liq": [
  "Papéis com poucos negócios têm candles com lacunas e volume irregular.",
  "A página avisa quando o painel indica muitos dias sem negócio ou faixa de liquidez baixa; o gráfico continua visível.",
  "Zonas desenhadas sobre poucos negócios podem refletir poucas operações. Ressalva: não há análise de spread nem de custo no resumo lido. Baixa liquidez em Lisboa: [referência não verificada].",
  "B (estudo empírico revisado por pares). Um estudo com ações dos EUA (Marshall, Qian e Young, 2009, Applied Financial Economics 19(15):1213-1221) relata resultados um pouco diferentes em papéis menores e menos líquidos. Lido só o resumo. Material de estudo: resultados passados descritos em artigos não se repetem de forma garantida."
 ]
};
document.querySelectorAll("[data-d]").forEach(p => { p.textContent = DESC[p.dataset.d] || ""; });
let ult = $("c-velas");
Object.entries(CARTOES).forEach(([id, t]) => {
  let d = $(id);
  if (!d) { d = document.createElement("details"); d.id = id; const sm = document.createElement("summary"); sm.textContent = TIT[id]; d.append(sm); ult.after(d); ult = d; }
  const dl = document.createElement("dl");
  ["O que mede", "Como se lê", "Limites", "Evidência"].forEach((r, k) => {
    const w = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd");
    dt.textContent = r; dd.textContent = t[k]; w.append(dt, dd); dl.append(w);
  });
  d.append(dl);
});

// ---- cálculos locais ----
const sma = (B, n) => B.map((_, i) => i < n - 1 ? null : B.slice(i - n + 1, i + 1).reduce((a, b) => a + b.c, 0) / n);
function pivos(B, n) {
  const o = [];
  for (let i = n; i < B.length - n; i++) {
    let h = B[i].h, l = B[i].l, eh = true, el = true;
    for (let j = i - n; j < i; j++) { if (B[j].h >= h) eh = false; if (B[j].l <= l) el = false; }
    for (let j = i + 1; j <= i + n; j++) { if (B[j].h > h) eh = false; if (B[j].l < l) el = false; }
    if (eh) o.push({i, p: h}); if (el) o.push({i, p: l});
  }
  return o;
}
let MM = [], PIV = [], FIGS = [];
const F2 = () => P.L.fase2 || {linhas: [], figuras: []};
const FVIS = () => {
  const a = F2().figuras.map((f, k) => ({f, n: k + 1}));
  if (on("f-todas") || a.length < 2) return a;
  return [a.reduce((m, o) => o.f.formada_em > m.f.formada_em ? o : m)];
};
function espacar(it, g, lo, hi) {
  it.sort((p, q) => p.y0 - q.y0); let prev = lo - g;
  it.forEach(o => { o.y = Math.max(o.y0, prev + g); prev = o.y; });
  let nxt = hi + g; for (let k = it.length - 1; k >= 0; k--) { it[k].y = Math.min(it[k].y, nxt - g); nxt = it[k].y; }
  return it;
}

// ---- desenho: três fases chamadas pelo gráfico ----
function draw(g, fase) {
  const {cx, M, X, Y, s0, s1, lo, hi, c, halo, x2, H} = g, B = P.B, L = P.L, idx = P.idx;
  if (fase === "baixo") {
    const F = on("f-fib") && L.fibonacci;
    if (F) { cx.strokeStyle = css("--fib"); cx.lineWidth = 1.2; cx.setLineDash([2, 3]);
      F.razoes_de_preco.forEach(r => { cx.beginPath(); cx.moveTo(M.l, Y(r.preco)); cx.lineTo(x2, Y(r.preco)); cx.stroke(); });
      cx.setLineDash([]); cx.lineWidth = 1; }
    if (on("f-mm")) {
      cx.beginPath(); cx.strokeStyle = css("--mm"); cx.setLineDash([6, 3]); cx.lineWidth = 1.8; let s = false;
      MM.forEach((v, i) => { if (v == null) return; s ? cx.lineTo(X(i), Y(v)) : cx.moveTo(X(i), Y(v)); s = true; });
      cx.stroke(); cx.setLineDash([]); cx.lineWidth = 1;
    }
  } else if (fase === "cima") {
    const card = c.card;
    if (on("f-lin")) F2().linhas.forEach(l => {
      const i0 = idx[l.inicio], i1 = idx[l.fim]; if (i1 < s0 - 1 || i0 > s1) return;
      const col = css("--lin"); cx.strokeStyle = col; cx.lineWidth = 2;
      cx.beginPath(); cx.moveTo(X(i0), Y(Math.exp(l.a * i0 + l.b))); cx.lineTo(X(i1), Y(Math.exp(l.a * i1 + l.b))); cx.stroke();
      l.pontos.forEach(q => { cx.beginPath(); cx.arc(X(q.i), Y(q.preco), 3.5, 0, 7); cx.fillStyle = col; cx.fill(); cx.lineWidth = 1.5; cx.strokeStyle = card; cx.stroke(); });
      cx.lineWidth = 1;
    });
    FIGS = [];
    if (on("f-fig")) {
      const fc = css("--fig");
      FVIS().forEach(({f, n}) => {
        const a = idx[f.inicio], b = idx[f.fim]; if (b < s0 - 1 || a > s1) return;
        const tri = f.id.indexOf("triangulo") === 0 && f.linhas && f.linhas.length === 2;
        cx.strokeStyle = fc; cx.lineWidth = 2;
        if (tri) f.linhas.forEach(k => { const l = F2().linhas[k]; if (!l) return; cx.beginPath(); cx.moveTo(X(a), Y(Math.exp(l.a * a + l.b))); cx.lineTo(X(b), Y(Math.exp(l.a * b + l.b))); cx.stroke(); });
        else { cx.beginPath(); f.pivos.forEach((q, k) => { const x = X(idx[q.t]), y = Y(q.preco); k ? cx.lineTo(x, y) : cx.moveTo(x, y); }); cx.stroke(); }
        f.pivos.forEach(q => { const x = X(idx[q.t]), y = Y(q.preco); cx.fillStyle = fc; cx.fillRect(x - 3.5, y - 3.5, 7, 7); cx.lineWidth = 1.5; cx.strokeStyle = card; cx.strokeRect(x - 3.5, y - 3.5, 7, 7); });
        if (f.pescoco && !tri) { const p = f.pescoco; cx.strokeStyle = fc; cx.lineWidth = 1.5; cx.setLineDash([6, 4]); cx.beginPath(); cx.moveTo(X(idx[p.inicio]), Y(p.preco_inicio || p.preco)); cx.lineTo(X(idx[p.fim]), Y(p.preco_fim || p.preco)); cx.stroke(); cx.setLineDash([]); }
        if (f.rompimento) { const r = idx[f.rompimento.t]; if (r != null) { const p = B[r].c; cx.beginPath(); cx.moveTo(X(r), Y(p) - 14); cx.lineTo(X(r) + 5, Y(p) - 9); cx.lineTo(X(r), Y(p) - 4); cx.lineTo(X(r) - 5, Y(p) - 9); cx.closePath(); cx.fillStyle = fc; cx.fill(); } }
        cx.lineWidth = 1; FIGS.push({f, n});
      });
      cx.font = "700 11px system-ui"; cx.textAlign = "center"; const oc = [];
      FIGS.forEach(({f, n}) => {
        const xm = (X(idx[f.inicio]) + X(idx[f.fim])) / 2, top = Math.min(...f.pivos.map(q => Y(q.preco))); if (top < M.t || top > H - M.b) return;
        const xx = Math.max(M.l + 9, Math.min(x2 - 9, xm)); let y = top - 14;
        while (oc.some(o => Math.abs(o.y - y) < 18 && Math.abs(o.x - xx) < 20)) y -= 18; oc.push({y, x: xx}); y = Math.max(M.t + 9, y);
        cx.beginPath(); cx.arc(xx, y, 9, 0, 7); cx.fillStyle = fc; cx.fill(); cx.lineWidth = 1.5; cx.strokeStyle = card; cx.stroke();
        cx.fillStyle = card; cx.textBaseline = "middle"; cx.fillText(String(n), xx, y + .5); cx.textBaseline = "alphabetic"; cx.lineWidth = 1;
      });
      cx.font = "11px system-ui";
    }
    if (on("f-piv")) PIV.forEach(q => { cx.beginPath(); cx.arc(X(q.i), Y(q.p), 3, 0, 7); cx.strokeStyle = c.txt; cx.stroke(); });
  } else {   // rótulos diretos, fora do recorte
    cx.font = "600 11px system-ui";
    const F = on("f-fib") && L.fibonacci, it = [];
    if (F) F.razoes_de_preco.forEach(r => { if (r.preco >= Math.exp(lo) && r.preco <= Math.exp(hi)) it.push({y0: Y(r.preco) - 3, t: "Fib " + String(r.razao).replace(".", ","), col: css("--fib")}); });
    if (on("f-mm")) { const v = MM[MM.length - 1]; if (v != null && Y(v) > M.t && Y(v) < H - M.b) it.push({y0: Y(v) - 5, t: "Média 50", col: css("--mm")}); }
    espacar(it, 13, M.t + 8, H - M.b - 4);
    it.forEach(o => halo(o.t, x2 - 4, o.y, o.col, "right"));
    if (on("f-lin")) F2().linhas.forEach(l => {
      const i1 = P.idx[l.fim]; if (i1 < s0 || i1 > s1) return; const y = Y(Math.exp(l.a * i1 + l.b)); if (y < M.t + 8 || y > H - M.b - 4) return;
      halo((l.tipo === "suporte" ? "suporte inclinado" : "resistência inclinada") + " · " + l.toques + "×", Math.min(X(i1) + 6, x2 - 4), y - 6, css("--lin"), X(i1) + 6 > x2 - 100 ? "right" : "left");
    });
    cx.font = "11px system-ui";
  }
}

// ---- listas e tabelas ----
function lista() {
  const ol = $("figlist"); ol.replaceChildren(); if (!on("f-fig")) return;
  const v = FVIS(), tot = F2().figuras.length;
  v.forEach(({f, n}) => { const li = document.createElement("li"); li.textContent = n + ". " + cap(f.nome) + " · " + f.inicio + " a " + f.fim + (f.rompimento ? " · rompimento em " + f.rompimento.t : " · sem rompimento"); ol.append(li); });
  if (!v.length) ol.textContent = "Nenhum formato parecido com figura nesta janela.";
  else if (v.length < tot) { const li = document.createElement("li"); li.textContent = "Mostrando só a mais recente de " + tot + ". Ligue \"Todas as figuras\" para ver as demais."; ol.append(li); }
}
function linhaTab(tb, a) { const tr = document.createElement("tr"); a.forEach(v => { const td = document.createElement("td"); td.textContent = v; tr.append(td); }); tb.append(tr); }
function dados() {
  const B = P.B, L = P.L;
  MM = sma(B, 50); PIV = pivos(B, L.parametros.n_pivo);
  const t1 = document.querySelector("#tab tbody"), t2 = document.querySelector("#tab2 tbody"); t1.replaceChildren(); t2.replaceChildren();
  L.zonas.forEach(z => linhaTab(t1, [fmt(z.inferior) + " a " + fmt(z.superior), z.toques, z.toques_datas.join(", "), z.travessias.length ? z.travessias.map(t => t.t + " (" + t.sentido + ")").join(", ") : "nenhuma"]));
  F2().linhas.forEach(l => linhaTab(t2, ["Linha de " + TIPO[l.tipo] + " inclinada", NT(l.toques) + ": " + l.pontos.map(q => q.t).join(", "), l.inicio + " a " + l.fim, l.travessias + " travessias"]));
  F2().figuras.forEach(f => linhaTab(t2, [cap(f.nome), f.pivos.map(q => q.t).join(", "), f.inicio + " a " + f.fim, f.rompimento ? f.rompimento.texto : "sem rompimento"]));
  $("nota-motor").textContent = "Motor " + L.versao + " · perfil " + L.perfil + " · " + L.n_barras + " barras · " + L.descartadas + " região(ões) com poucos toques ou fora do limite de 8 ficaram de fora." +
    (L.fibonacci ? " Razões entre " + L.fibonacci.inicio.t + " e " + L.fibonacci.fim.t + " (movimento de " + L.fibonacci.amplitude_atr + " ATR)." : "") +
    " Contar toques descreve o passado e não prova que a região funcione. Zonas, razões, linhas e figuras são recalculadas a cada atualização; pivôs confirmados não mudam.";
  lista(); sobre();
}
// ---- sobre os dados e a lista (gaveta) ----
function sobre() {
  const w = $("sobre"), IX = P.IX, S = window.PAS; if (!w || !IX || !S) return; w.replaceChildren();
  const par = (t, b) => { if (!t) return; const p = document.createElement("p"); p.className = "mut"; if (b) p.style.fontWeight = "700"; p.textContent = t; w.append(p); };
  const l = S.lista(); par(l.titulo || l.rotulo, 1); par(l.texto || LT[l.id]);
  if (l.atualizado_em) par("Último recálculo da lista: " + l.atualizado_em.slice(0, 10).split("-").reverse().join("/") + ".");
  if (P.A) {
    par(IX.ajuste_texto); par(IX.serie_texto); par(IX.calendario ? "Calendário: " + IX.calendario + "." : ""); par("Fuso das barras: " + P.A.fuso_barras + ".");
    (P.av || []).forEach(a => par(a[1])); par(EXTRA[S.cur()]);
  }
}

// ---- escalas ----
const x1 = v => (v <= 1.001 ? "1" : v.toFixed(1).replace(".", ",")) + "×";
function reset() { ["zoom", "zoomx"].forEach(i => { $(i).value = 0; }); $("panx").value = 100; $("pan").value = 50; }
function sync() {
  $("pan").disabled = P.vz <= 1.001; if (P.py == null) $("pan").value = Math.round(P.pan * 100);
  $("panx").disabled = P.vx <= 1.001; if (P.vx <= 1.001) $("panx").value = 100;
  $("zoom-1").textContent = x1(P.vz); $("zoomx-1").textContent = x1(P.vx);
}
$("zoom").addEventListener("input", () => { P.vz = Math.pow(10, +$("zoom").value / 100); P.desenhar(); });
$("pan").addEventListener("input", () => { P.py = +$("pan").value / 100; P.desenhar(); });
$("zoom-1").addEventListener("click", () => { $("zoom").value = 0; P.vz = 1; P.py = null; P.desenhar(); });
$("zoomx").addEventListener("input", () => { P.vx = Math.pow(10, +$("zoomx").value / 100); P.px = 1; P.desenhar(); });
$("panx").addEventListener("input", () => { P.px = +$("panx").value / 100; P.desenhar(); });
$("zoomx-1").addEventListener("click", () => { $("zoomx").value = 0; P.vx = 1; P.px = 1; P.desenhar(); });
["f-fig", "f-todas"].forEach(id => $(id).addEventListener("click", lista));

P.E = {draw, dados, reset, sync, sobre};
P.ext = P.B ? P.E : null;
$("gmsg").hidden = true;
if (P.B) { dados(); P.desenhar(); } else sobre();
})();
