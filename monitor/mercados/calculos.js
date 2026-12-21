/* Cálculos puros do painel Mercados e ciclos (quadro, textos calculados e subpainéis).
   Os pontos vêm como [[t, v], ...] em ordem crescente, com t em milissegundos (UTC).
   Sem DOM e sem rede: usado por index.html e por tests/mercados_calculos.test.js. */
(function (raiz) {
  "use strict";
  const DIA = 864e5;

  // Semana ISO (segunda a domingo) como número inteiro; 01/01/1970 foi uma quinta-feira.
  const semanaDe = (t) => Math.floor((Math.floor(t / DIA) + 3) / 7);

  // Variação de cada ponto frente ao maior valor da série até aquele ponto, em % (0 ou negativo).
  function distanciaTopo(p) {
    let topo = -Infinity;
    return p.map(([t, v]) => { if (v > topo) topo = v; return [t, (v / topo - 1) * 100]; });
  }

  // Maior fechamento da série e a data em que ocorreu.
  function topoDe(p) {
    return p.reduce((m, q) => (!m || q[1] > m[1] ? q : m), null);
  }

  // RSI de Wilder: a primeira média é simples sobre n variações; depois, (média × (n − 1) + novo) / n.
  function rsiWilder(p, n = 14) {
    const out = [];
    let altas = 0, baixas = 0;
    for (let i = 1; i < p.length; i++) {
      const d = p[i][1] - p[i - 1][1], a = Math.max(d, 0), b = Math.max(-d, 0);
      if (i <= n) { altas += a / n; baixas += b / n; }
      else { altas = (altas * (n - 1) + a) / n; baixas = (baixas * (n - 1) + b) / n; }
      if (i >= n) out.push([p[i][0], baixas === 0 ? (altas === 0 ? 50 : 100) : 100 - 100 / (1 + altas / baixas)]);
    }
    return out;
  }

  // Semanas abaixo da média, nas datas em que preço e média têm ponto. null se não houver datas em comum.
  function resumoMedia(preco, media) {
    const m = new Map(media);
    const pares = preco.filter(([t]) => m.has(t)).map(([t, v]) => ({t, razao: v / m.get(t)}));
    if (!pares.length) return null;
    let abaixo = 0, seq = null, maior = null;
    for (const q of pares) {
      if (q.razao < 1) {
        abaixo++;
        if (!seq) seq = {de: q.t, ate: q.t, semanas: 0, minRazao: q.razao};
        seq.ate = q.t; seq.semanas++; seq.minRazao = Math.min(seq.minRazao, q.razao);
        if (!maior || seq.semanas > maior.semanas) maior = seq;
      } else seq = null;
    }
    // Situação no último ponto: de que lado está e há quantas semanas seguidas.
    const ladoAbaixo = pares[pares.length - 1].razao < 1;
    let i = pares.length - 1;
    while (i > 0 && (pares[i - 1].razao < 1) === ladoAbaixo) i--;
    return {inicio: pares[0].t, fim: pares[pares.length - 1].t, total: pares.length, abaixo,
      maior: maior && {...maior}, atual: {abaixo: ladoAbaixo, desde: pares[i].t, semanas: pares.length - i,
        maiorSequencia: !!(ladoAbaixo && maior && seq === maior)}};
  }

  // Texto de "O que já se observou" do gráfico da média de 200 semanas.
  function textoMedia200(r, parcial, fmtData) {
    const semanas = (n) => `${n} ${n === 1 ? "semana" : "semanas"}`;
    const pct = (razao) => { const x = Math.round((1 - razao) * 100); return x < 1 ? "menos de 1%" : `cerca de ${x}%`; };
    let t = `Desde a primeira semana com a média disponível (${fmtData(r.inicio)}), a série tem ${semanas(r.total)}, e em ${r.abaixo} delas o preço ficou abaixo da média de 200 semanas${parcial ? " (a contagem inclui a semana em andamento, ainda parcial)" : ""}.`;
    if (r.maior) t += ` A sequência mais longa abaixo da média foi de ${fmtData(r.maior.de)} a ${fmtData(r.maior.ate)}, com ${semanas(r.maior.semanas)} seguidas; nela, o preço chegou a ficar ${pct(r.maior.minRazao)} abaixo da média.`;
    t += ` No último dado (${fmtData(r.fim)}), o preço estava ${r.atual.abaixo ? "abaixo da média" : "na média ou acima dela"}, em uma sequência de ${semanas(r.atual.semanas)} iniciada em ${fmtData(r.atual.desde)}${r.atual.abaixo ? ", um episódio ainda em curso nesse dado" : ""}.`;
    return t + " São poucos episódios em um histórico curto, e podem não se repetir. Antes de " + fmtData(r.inicio) + " não há média, porque ela precisa de 200 semanas de histórico.";
  }

  // Leva os pontos de "outra" para as datas de "base" da mesma semana ISO (só para desenhar juntas).
  function alinharPorSemana(base, outra) {
    const m = new Map(outra.map(([t, v]) => [semanaDe(t), v]));
    return base.filter(([t]) => m.has(semanaDe(t))).map(([t]) => [t, m.get(semanaDe(t))]);
  }

  // Bloco da Coin Metrics utilizável: coletado agora ("ok"), com MVRV positivo e dado recente.
  // Caso contrário o painel não mostra linha nem valor.
  function coinMetricsAtual(s, agora, maxDias = 10) {
    if (!s || s.status !== "ok" || !Array.isArray(s.pontos) || s.pontos.length < 2) return false;
    if (!(typeof s.mvrv_ultimo === "number" && s.mvrv_ultimo > 0)) return false;
    const dias = (agora - Date.parse(s.mvrv_data)) / DIA;
    return dias >= -1 && dias <= maxDias;
  }

  // Converte uma série para outra moeda: valor de cada data × câmbio da mesma semana ISO.
  // Semana sem câmbio fica de fora (nada é estimado).
  function converter(p, cambio) {
    const m = new Map(cambio.map(([t, v]) => [semanaDe(t), v]));
    return p.filter(([t]) => m.has(semanaDe(t))).map(([t, v]) => [t, v * m.get(semanaDe(t))]);
  }

  // Variação percentual do ponto i frente ao ponto i - n. null se não houver o ponto de comparação ou se ele for zero.
  function variacaoPct(p, i, n) {
    if (i - n < 0 || i >= p.length || !p[i - n][1]) return null;
    return (p[i][1] / p[i - n][1] - 1) * 100;
  }

  // Posição do ponto com a data t (milissegundos); -1 se a série não tiver essa data.
  function indiceNaData(p, t) {
    let a = 0, b = p.length - 1;
    while (a <= b) {
      const m = (a + b) >> 1;
      if (p[m][0] === t) return m;
      if (p[m][0] < t) a = m + 1; else b = m - 1;
    }
    return -1;
  }

  // Último halving até a data t (inclusive): {data, rotulo, dias} ou null se t for anterior ao primeiro.
  // itens vêm de eventos.halvings.itens, com data AAAA-MM-DD.
  function desdeHalving(itens, t) {
    let h = null;
    for (const x of itens || []) {
      const d = Date.parse(x.data + "T00:00:00Z");
      if (d <= t && (!h || d > h.t)) h = {t: d, data: x.data, rotulo: x.rotulo};
    }
    return h && {data: h.data, rotulo: h.rotulo, dias: Math.floor((t - h.t) / DIA)};
  }

  const api = {converter, semanaDe, distanciaTopo, topoDe, rsiWilder, resumoMedia, textoMedia200, alinharPorSemana, coinMetricsAtual,
    variacaoPct, indiceNaData, desdeHalving};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Calculos = api;
})(this);
