/* Contas e textos de "Quanto rendeu de verdade?": R$ 100 no Ibovespa medidos em reais, sem a inflação, em dólares e ao lado da
   Selic, para cada ano de começo. Sem DOM e sem rede: pagina.js escreve e desenha, e tests/quanto_rendeu.test.js confere. */
(function (raiz) {
  "use strict";
  const emNode = typeof module !== "undefined" && module.exports;
  const C = emNode ? require("../por-mercado/calculos.js") : raiz.ContasPorMercado;
  const K = emNode ? require("../por-mercado/cartoes.js") : raiz.CartoesPorMercado;
  const {DIA, ultimo, ano} = C, {num, soMenos, comSinal, mesAno} = K, REGUAS = ["reais", "real", "dolar", "selic"], PRAZO = 10, CURTO = 5;   // anos
  const NOMES = {reais: "Ibovespa em reais", real: "Ibovespa sem a inflação", dolar: "Ibovespa em dólares", selic: "Selic acumulada"};
  const dinheiro = (v) => "R$\u00a0" + num(v), dolares = (v) => "US$\u00a0" + num(v);

  function preparar(m, dados) {
    const bolsa = dados.semanal(m.bolsa.serie), cambio = dados.semanal(m.moeda.serie, m.moeda.desde), taxas = dados.juro(m.juro.serie), ipca = new Map(dados.bruta(m.inflacao.serie));
    const ultimoIpca = ultimo(dados.bruta(m.inflacao.serie))[0], mes = new Date(ultimoIpca).getUTCMonth(), anoFinal = ano(ultimoIpca);
    const fimDoMes = (a, me = mes) => Date.UTC(a, me + 1, 0);
    const valor = (p, t) => { const q = C.ate(p, t); return q && t - q[0] <= 14 * DIA ? q[1] : null; };   // série que ainda não começou, ou parada, não vale
    // quanto o IPCA encadeado e a Selic multiplicam o dinheiro de um fim de mês a outro; null se faltar dado
    const inflacao = (de, ate, me = mes) => { let f = 1; for (let a = de + 1; a <= ate; a++) { const v = ipca.get(Date.UTC(a, me, 1)); if (v === undefined) return null; f *= 1 + v / 100; } return f; };
    function selic(de, ate) {
      if (taxas[0][0] > de) return null;
      let f = 1;
      taxas.forEach(([t, v], i) => { const a = Math.max(t, de), b = Math.min(i + 1 < taxas.length ? taxas[i + 1][0] : Infinity, ate); if (b > a) f *= (1 + v / 100) ** ((b - a) / (365 * DIA)); });
      return f;
    }
    // R$ 100 aplicados no fim do mês do ano `de`, em cada régua, no fim do mesmo mês do ano `ate`
    function reguas(de, ate, me = mes) {
      const t0 = fimDoMes(de, me), t1 = fimDoMes(ate, me), b0 = valor(bolsa, t0), b1 = valor(bolsa, t1), c0 = valor(cambio, t0), c1 = valor(cambio, t1), i = inflacao(de, ate, me), s = selic(t0, t1);
      return [b0, b1, c0, c1, i, s].some((x) => x == null) ? null : {ano: ate, reais: 100 * b1 / b0, real: 100 * b1 / b0 / i, dolar: 100 * b1 / b0 * c0 / c1, selic: 100 * s};
    }
    return {bolsa, taxas, mes, anoFinal, fimDoMes, valor, inflacao, selic, reguas, inicioDaBolsa: bolsa[0][0], cambioEm: (a) => valor(cambio, fimDoMes(a))};
  }

  // Em quantos começos cada régua ganhou: subiu em reais, passou a inflação, subiu em dólares, passou a Selic.
  const vitorias = (l) => ({reais: l.filter((r) => r.reais > 100).length, real: l.filter((r) => r.real > 100).length, dolar: l.filter((r) => r.dolar > 100).length, selic: l.filter((r) => r.reais > r.selic).length});

  // A mesma contagem com o fim em cada um dos 12 últimos meses, para mostrar quanto ela depende do mês final. Cada mês traz
  // [ganhos, começos], porque os primeiros meses do ano têm um começo a menos; mês sem começo, por falta de dado, não entra.
  function conformeOFim(p, primeiroAno) {
    const contas = Array.from({length: 12}, (_, k) => p.anoFinal * 12 + p.mes - k).map((m) => {
      const fim = Math.floor(m / 12), l = [];
      for (let a = primeiroAno; a < fim; a++) { const r = p.reguas(a, fim, m % 12); if (r) l.push(r); }
      return {n: l.length, v: vitorias(l)};
    }).filter((c) => c.n);
    return Object.fromEntries(REGUAS.map((r) => { const v = contas.map((c) => [c.v[r], c.n]).sort((x, y) => x[0] / x[1] - y[0] / y[1] || x[1] - y[1]); return [r, [v[0], ultimo(v)]]; }));
  }

  // Todos os períodos de dez anos que cabem nos dados, com um começo por mês.
  function decadas(p) {
    const r = {n: 0, inflacao: 0, selic: 0};
    for (let a = ano(p.inicioDaBolsa); a + PRAZO <= p.anoFinal; a++) for (let me = 0; me < 12; me++) {
      const t0 = p.fimDoMes(a, me), t1 = p.fimDoMes(a + PRAZO, me), b0 = p.valor(p.bolsa, t0), b1 = p.valor(p.bolsa, t1), i = p.inflacao(a, a + PRAZO, me), s = p.selic(t0, t1);
      if (t1 > p.fimDoMes(p.anoFinal) || [b0, b1, i, s].some((x) => x == null)) continue;
      r.n++; r.inflacao += b1 / b0 > i; r.selic += b1 / b0 > s;
    }
    return r;
  }

  function montar(t, base, mercados) {
    const m = base.paineis.find((p) => p.id === "brasil"), dados = K.abrirDados(mercados, new Map([m.bolsa, m.juro, m.inflacao, m.moeda].map((x) => [x.serie, x.nome])));
    return {texto: t, ...K.tentar(() => completo(t, base, m, dados), (falta) => ({falta}))};
  }

  function completo(t, base, m, dados) {
    const p = preparar(m, dados), quando = (a) => mesAno(p.fimDoMes(a)), anos = [];
    for (let a = t.primeiro_ano; a < p.anoFinal; a++) if (p.reguas(a, p.anoFinal)) anos.push(a);
    if (!anos.length) throw new Error("nenhum ano com todas as séries");
    const comecos = anos.map((a) => {
      const linha = []; for (let b = a; b <= p.anoFinal; b++) { const r = p.reguas(a, b); if (r) linha.push(r); }
      const fim = ultimo(linha), n = p.anoFinal - a, porAno = (x) => (x ** (1 / n) - 1) * 100, prazo = `${n} ${n > 1 ? "anos" : "ano"}`;
      const ganho = (x) => `${x > 100 ? "Ganho" : "Perda"} de ${num(Math.abs(porAno(x / 100)), 1)}% por ano`;
      const respostas = {
        reais: `R$\u00a0100 viraram ${dinheiro(fim.reais)}.`,
        real: `Sem a inflação, esses ${dinheiro(fim.reais)} valem ${dinheiro(fim.real)} em dinheiro de ${quando(a)}.`,
        dolar: `Em dólares, US$\u00a0100 viraram ${dolares(fim.dolar)}.`,
        selic: `R$\u00a0100 viraram ${dinheiro(fim.reais)} no Ibovespa e ${dinheiro(fim.selic)} na Selic.`};
      const detalhes = {
        reais: `${ganho(fim.reais)}, em ${prazo}.`,
        real: `Os preços subiram ${num((fim.reais / fim.real - 1) * 100)}% no período. Em poder de compra, ${ganho(fim.real).toLowerCase()}.`,
        dolar: `Um dólar custava R$\u00a0${num(p.cambioEm(a), 2)} no começo e R$\u00a0${num(p.cambioEm(p.anoFinal), 2)} no fim. Em dólares, ${ganho(fim.dolar).toLowerCase()}.`,
        selic: `Por ano, o Ibovespa rendeu ${soMenos(porAno(fim.reais / 100), 1)}% e a Selic, ${soMenos(porAno(fim.selic / 100), 1)}%: ${diferenca(porAno(fim.reais / 100), porAno(fim.selic / 100))}.`};
      const taxas = {reais: porAno(fim.reais / 100), real: porAno(fim.real / 100), dolar: porAno(fim.dolar / 100), selic: porAno(fim.reais / 100) - porAno(fim.selic / 100)};
      return {ano: a, desde: quando(a), linha, fim, respostas, detalhes, curto: n < CURTO, porAno: taxas, rotulos: Object.fromEntries(REGUAS.map((r) => [r, r === "selic" ? diferenca(taxas.reais, porAno(fim.selic / 100)) + ", por ano" : `${comSinal(taxas[r], 1)}% por ano`]))};
    });
    const d = decadas(p), parte = (x) => `${Math.round(100 * x / d.n)}%`, primeiro = comecos[0], ganhos = vitorias(comecos.map((c) => c.fim)), conta = (r) => ganhos[r], faixa = conformeOFim(p, t.primeiro_ano);
    const ganhou = {reais: `Em ${conta("reais")} dos ${comecos.length} começos, o Ibovespa subiu em reais.`, real: `Em ${conta("real")} dos ${comecos.length} começos, o Ibovespa rendeu mais que a inflação.`,
      dolar: `Em ${conta("dolar")} dos ${comecos.length} começos, houve ganho em dólares.`, selic: `Em ${conta("selic")} dos ${comecos.length} começos, o Ibovespa rendeu mais que a Selic.`};
    const fontes = K.fontes(dados, [{id: m.bolsa.serie, forma: "semanal"}, {id: m.inflacao.serie, forma: "mensal"}, {id: m.moeda.serie, forma: "semanal"}, {id: m.juro.serie}]);
    return {fim: quando(p.anoFinal), reguas: REGUAS.map((id) => ({id, linha: NOMES[id], ...t.reguas[id], comecos: ganhou[id], outroFim: conforme(faixa[id])})), comecos,
      palpite: palpite(primeiro, quando(p.anoFinal)),
      decadas: `E se o prazo fosse sempre de ${PRAZO} anos? Cabem ${num(d.n)} períodos nos dados desde ${ano(p.inicioDaBolsa)}: o Ibovespa rendeu mais que a inflação em ${parte(d.inflacao)} deles e mais que a Selic em ${parte(d.selic)}. Eles se sobrepõem, e por isso valem como poucos casos.`,
      contagem: d, tabela: comecos.map((c) => [c.desde, dinheiro(c.fim.reais), dinheiro(c.fim.real), dolares(c.fim.dolar), dinheiro(c.fim.selic)]),
      pesquisa: {...t.pesquisa, nivel: `Nível ${t.pesquisa.nivel} (${base.niveis[t.pesquisa.nivel]})`}, fontes, avisos: fontes.filter((f) => f.atraso).map((f) => `${f.serie}: ${f.ultimo}${f.atraso}.`)};
  }

  // A diferença entre duas taxas já arredondadas, para bater com a conta de quem subtrai uma da outra.
  function diferenca(a, b) {
    const d = Math.round(Number(a.toFixed(1)) * 10 - Number(b.toFixed(1)) * 10) / 10, v = Math.abs(d);
    return !d ? "quase o mesmo" : `${num(v, 1)} ${v < 2 ? "ponto percentual" : "pontos percentuais"} a ${d > 0 ? "mais" : "menos"}`;
  }
  const conforme = ([[a, m], [b, n]]) => a * n === b * m ? "Com o fim em qualquer um dos 12 últimos meses, a proporção seria a mesma." : `Essa conta depende do mês final: com o fim em cada um dos 12 últimos meses, ela foi de ${a} em ${m} a ${b} em ${n}.`;

  // Três respostas em ordem crescente, com a certa no meio. Se a inflação for pequena e elas empatarem, não há palpite.
  function palpite(c, fim) {
    const {reais, real} = c.fim, opcoes = [...new Set([real * 0.6, real, (real + reais) / 2].map((v) => dinheiro(v)))];
    return {contexto: `Quem pôs R$\u00a0100 no Ibovespa em ${c.desde} tinha ${dinheiro(reais)} em ${fim}, já com os dividendos.`,
      pergunta: `Sem a inflação, em dinheiro de ${c.desde}, quanto valem esses ${dinheiro(reais)}?`, opcoes, certa: 1, vale: opcoes.length === 3 && real < reais};
  }

  const api = {montar, REGUAS, CURTO};
  if (emNode) module.exports = api; else raiz.ContasDoRendimento = api;
})(this);
