/* Cálculos puros da seção "Um mercado por vez".
   Os pontos são [[t, v], ...] em ordem crescente, com t em milissegundos (UTC).
   Sem DOM e sem rede: usado por cartoes.js e por tests/por_mercado.test.js. */
(function (raiz) {
  "use strict";
  const DIA = 864e5, SEMANA = 7 * DIA;

  const tDe = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const ano = (t) => new Date(t).getUTCFullYear();
  const diaDaSemana = (t) => new Date(t).getUTCDay();   // 0 = domingo
  const ultimo = (p) => p[p.length - 1];
  const segunda = (t) => t - ((diaDaSemana(t) + 6) % 7) * DIA;   // segunda-feira da semana de t
  const fimDoMes = (t) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0); };

  // Buscas por data: último ponto até t, primeiro a partir de t e o mais próximo de t.
  function ate(p, t) { let r = null; for (const q of p) { if (q[0] > t) break; r = q; } return r; }
  const desde = (p, t) => p.find((q) => q[0] >= t) || null;
  function perto(p, t) {
    let a = 0, b = p.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (p[m][0] < t) a = m; else b = m; }
    return Math.abs(p[a][0] - t) <= Math.abs(p[b][0] - t) ? p[a] : p[b];
  }

  /* ---------- preparo das séries de mercados.json ---------- */

  // Pontos com número, na ordem do arquivo; lista vazia se a série não veio.
  const pontosDe = (s) => ((s && s.pontos) || []).filter((q) => typeof q[1] === "number" && isFinite(q[1])).map((q) => [tDe(q[0]), q[1]]);

  /* O Yahoo data a barra semanal pelo começo da semana: sábado nos índices, segunda no câmbio e no Bitcoin. Aqui cada
     barra vai para o último dia da própria semana (sexta, ou domingo para o que negocia todo dia), e assim séries de
     origens diferentes se alinham. A cotação mais recente já vem com o dia real e fica no lugar da barra daquela semana. */
  function semanas(p, negociaTodoDia) {
    const comecaNoSabado = p.length > 1 && diaDaSemana(p[0][0]) === 6, porSemana = new Map();
    p.forEach(([t, v], i) => {
      const comeco = comecaNoSabado && diaDaSemana(t) === 6, seg = comeco ? t + 2 * DIA : segunda(t);
      porSemana.set(seg, [i === p.length - 1 && !comeco ? t : seg + (negociaTodoDia ? 6 : 4) * DIA, v]);
    });
    return [...porSemana.values()];
  }

  // Verdadeiro quando o último ponto é uma semana inteira, sem o dia exato do último negócio.
  const terminaEmSemanaInteira = (p) => p.length > 1 && diaDaSemana(p[0][0]) === 6 && diaDaSemana(ultimo(p)[0]) === 6;

  // Séries mensais são datadas no dia 1º; aqui valem no último dia do mês.
  const meses = (p) => p.map(([t, v]) => [fimDoMes(t), v]);

  // Só as mudanças de um juro: o primeiro ponto e cada ponto em que o valor muda.
  const mudancas = (p) => p.filter((q, i) => !i || Math.abs(q[1] - p[i - 1][1]) > 1e-9);

  // Juro em vigor no fim da semana de t (as séries de juro trazem o fim de cada semana e de cada mês).
  const vigente = (juro, t) => { const q = ate(juro, segunda(t) + 6 * DIA); return q && q[1]; };

  // Ponto de 52 semanas antes do último; sem ele, o último ponto até 364 dias antes.
  const umAnoAntes = (p) => p.find((q) => segunda(q[0]) === segunda(ultimo(p)[0]) - 52 * SEMANA) || ate(p, ultimo(p)[0] - 364 * DIA);

  /* ---------- contas dos cartões ---------- */

  // Sequências de mudanças do juro na mesma direção: s = 1 (alta) ou -1 (queda). Só a mudança de direção encerra um ciclo.
  function ciclosDeJuro(juro) {
    const c = [];
    for (let i = 1; i < juro.length; i++) {
      const s = Math.sign(juro[i][1] - juro[i - 1][1]), u = ultimo(c);
      if (!s) continue;
      if (u && u.s === s) { u.fim = juro[i][0]; u.para = juro[i][1]; }
      else c.push({s, ini: juro[i][0], fim: juro[i][0], de: juro[i - 1][1], para: juro[i][1]});
    }
    return c.map((x, i) => ({...x, encerrado: i < c.length - 1}));
  }

  // As duas pontas de um ciclo: o último fechamento antes da semana da primeira mudança e o da semana da última. Juro
  // parado não estica o ciclo. null quando ele começou antes dos dados.
  function pontasDoCiclo(p, c) {
    const a = ate(p, segunda(c.ini) - DIA);
    return a && [a, desde(p, segunda(c.fim)) || ultimo(p)];
  }
  const variacao = ([a, b]) => (b[1] / a[1] - 1) * 100;
  const variacaoNoCiclo = (p, c) => { const x = pontasDoCiclo(p, c); return x && variacao(x); };
  // Do mesmo ponto de partida até o dado mais recente.
  const variacaoDesdeOInicio = (p, c) => { const a = ate(p, segunda(c.ini) - DIA); return a && (ultimo(p)[1] / a[1] - 1) * 100; };

  // n semanas depois do ponto de partida, tenha o ciclo acabado ou não.
  const variacaoApos = (p, c, n) => { const a = ate(p, segunda(c.ini) - DIA); return a && variacao([a, ate(p, segunda(a[0]) + n * SEMANA + 6 * DIA)]); };

  const semanasEntre = (a, b) => Math.round((segunda(b) - segunda(a)) / SEMANA);
  const mediana = (v) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  // O normal para n semanas: a mediana da variação, em %, de todos os períodos de n semanas que cabem na série. Semana que
  // falta na fonte só tira da conta os períodos que começam ou acabam nela.
  function normalDe(p, n) {
    const porSemana = new Map(p.map((q) => [segunda(q[0]), q[1]])), v = [];
    porSemana.forEach((x, s) => { const y = porSemana.get(s + n * SEMANA); if (y !== undefined) v.push((y / x - 1) * 100); });
    return v.length ? mediana(v) : null;
  }

  // Junta em períodos os pontos em que a condição vale; intervalo de até `folga` dias conta como o mesmo período.
  function periodos(linhas, condicao, folga, minimo = 1) {
    const e = [];
    for (const l of linhas) {
      if (!condicao(l)) continue;
      const u = ultimo(e);
      if (u && l[0] - u.fim <= folga * DIA) { u.fim = l[0]; u.n++; } else e.push({ini: l[0], fim: l[0], n: 1});
    }
    return e.filter((x) => x.n >= minimo);
  }
  const semanasNoPeriodo = (e) => semanasEntre(e.ini, e.fim) + 1;

  // Quantos destes períodos [começo, fim] coincidem no tempo com pelo menos um outro da lista.
  const quantosCoincidem = (l) => l.filter(([a, b], i) => l.some(([c, d], j) => j !== i && a <= d && c <= b)).length;

  // Linhas [t, a, b] das semanas em que as duas séries têm dado.
  function juntar(a, b) {
    const m = new Map(b.map((q) => [segunda(q[0]), q[1]]));
    return a.filter((q) => m.has(segunda(q[0]))).map((q) => [q[0], q[1], m.get(segunda(q[0]))]);
  }

  // Semana a semana, verdadeiro se as duas séries foram para o mesmo lado.
  const mesmoLado = (l) => l.slice(1).map((q, i) => [q[0], (q[1] > l[i][1]) === (q[2] > l[i][2])]);

  // Quantas das últimas n semanas, incluindo a de cada ponto, foram verdadeiras.
  function contagemMovel(l, n) {
    const out = [];
    let soma = 0;
    l.forEach((q, i) => {
      soma += q[1] ? 1 : 0;
      if (i >= n) soma -= l[i - n][1] ? 1 : 0;
      if (i >= n - 1) out.push([q[0], soma]);
    });
    return out;
  }

  /* ---------- marcas dos eixos ---------- */
  function marcasLineares(min, max, alvo) {
    const bruto = (max - min) / Math.max(1, alvo), pot = Math.pow(10, Math.floor(Math.log10(bruto))), f = bruto / pot;
    const passo = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pot, out = [];
    for (let k = Math.ceil(min / passo - 1e-9); k * passo <= max + passo * 1e-9; k++) out.push(Number((k * passo).toPrecision(12)));
    return out;
  }
  function marcasLog(min, max, alvo) {
    const out = [];
    for (let k = Math.floor(Math.log10(min)); k <= Math.ceil(Math.log10(max)); k++)
      for (const m of [1, 2, 5]) { const v = m * Math.pow(10, k); if (v >= min * 0.999 && v <= max * 1.001) out.push(v); }
    return out.length < 3 ? marcasLineares(min, max, alvo) : out;
  }

  const api = {DIA, SEMANA, tDe, ano, ultimo, segunda, fimDoMes, ate, desde, perto, pontosDe, semanas, terminaEmSemanaInteira, meses,
    mudancas, vigente, umAnoAntes, ciclosDeJuro, pontasDoCiclo, variacao, variacaoNoCiclo, variacaoDesdeOInicio, variacaoApos,
    semanasEntre, mediana, normalDe, periodos, semanasNoPeriodo, quantosCoincidem, juntar, mesmoLado, contagemMovel,
    marcasLineares, marcasLog};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.ContasPorMercado = api;
})(this);
