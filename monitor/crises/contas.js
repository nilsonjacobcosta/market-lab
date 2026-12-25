/* Contas e textos de "Crises no mundo": em cada período, quanto cada bolsa caiu desde o topo, mês a mês, e quando voltou a ele.
   Sem DOM e sem rede: pagina.js escreve e desenha, e tests/crises.test.js confere. */
(function (raiz) {
  "use strict";
  const emNode = typeof module !== "undefined" && module.exports;
  const C = emNode ? require("../por-mercado/calculos.js") : raiz.ContasPorMercado;
  const K = emNode ? require("../por-mercado/cartoes.js") : raiz.CartoesPorMercado;
  const {DIA, ultimo, tDe} = C, {num, mesAno, dataBR, lista} = K, GRANDE = 20, LIMITES = [10, 20, 40, 60], EUA = "idx_sp500", CHINA = "idx_xangai";

  const mes = (t) => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); }, noMes = (m) => Date.UTC(Math.floor(m / 12), m % 12, 1);
  // 19,9% não vira 20%. A folga de 0,05 é o erro que a coleta traz ao guardar os preços com quatro algarismos.
  const corte = (x) => Math.floor(100 * x + 0.05);
  const faixa = (q) => LIMITES.filter((l) => q >= l).length;
  const metade = (l) => l[Math.ceil(l.length / 2) - 1];   // numa lista em ordem, o valor em que metade dela já passou
  function tempo(anos) {
    const m = Math.max(1, Math.round(anos * 12)), a = num(anos, 1).replace(/,0$/, "");
    return m < 12 ? `${m} ${m === 1 ? "mês" : "meses"}` : `${a} ${a === "1" ? "ano" : "anos"}`;
  }

  // Uma bolsa entre dois meses: a pior queda de cada mês, a pior de todas, de que topo ela caiu e quando voltou a ele. Com
  // `limite`, a conta para nessa data. null se não há dado no período.
  function noPeriodo(p, [de, ate], limite = Infinity) {
    const meses = Array(ate - de + 1).fill(null);
    let topo = null, pior = null, queda = 0;
    for (const q of p) {
      const i = mes(q[0]) - de;
      if (i < 0 || i >= meses.length || q[0] > limite) continue;
      if (!topo || q[1] >= topo[1]) topo = q;
      queda = 1 - q[1] / topo[1];
      meses[i] = Math.max(meses[i] || 0, queda);
      if (!pior || queda > pior.queda) pior = {queda, t: q[0], topo};
    }
    if (!pior) return null;
    const volta = p.find((q) => q[0] > pior.t && q[1] >= pior.topo[1]);
    return {meses: meses.map((x) => x === null ? null : corte(x)), exata: pior.queda, pior: corte(pior.queda), quando: pior.t, topo: pior.topo[0], fim: queda, volta: volta ? volta[0] : null, anos: volta ? (volta[0] - pior.topo[0]) / (365.25 * DIA) : null};
  }

  // Troca {chave} pelo fato calculado. Se um deles faltar (série ausente), a frase inteira não aparece.
  function preencher(texto, fatos) {
    const chaves = texto.match(/(?<={)\w+(?=})/g) || [];
    return chaves.some((k) => fatos[k] === undefined || fatos[k] === null) ? "" : texto.replace(/{(\w+)}/g, (_, k) => fatos[k]);
  }

  function periodo(cfg, bolsas, hoje) {
    const janela = cfg.ultimos ? [mes(hoje) - cfg.ultimos + 1, mes(hoje)] : cfg.meses.map((m) => mes(tDe(m + "-01")));
    const l = bolsas.map((b) => ({...b, ...noPeriodo(b.pontos, janela)})).filter((b) => b.meses), n = l.length;
    if (!n) return null;
    const porQueda = [...l].sort((a, b) => b.exata - a.exata), cairam = l.filter((b) => b.pior >= GRANDE), ainda = porQueda.filter((b) => corte(b.fim) >= GRANDE);
    const voltas = l.map((b) => b.anos === null ? Infinity : b.anos).sort((a, b) => a - b), meio = metade(voltas), fora = porQueda.filter((b) => b.volta === null);
    const eua = l.find((b) => b.id === EUA), china = l.find((b) => b.id === CHINA), demorada = [...l].sort((a, b) => b.anos - a.anos)[0], piores = l.map((b) => b.quando);
    const fatos = {n, outras: n - 1, nao_cairam: n - cairam.length, metade: metade(porQueda).pior,
      pior_ini: mesAno(Math.min(...piores)), pior_fim: mesAno(Math.max(...piores)), ultima: fora.length ? null : demorada.de, ultima_tempo: fora.length ? null : tempo(demorada.anos),
      maior1: porQueda[0].de, maior1_q: porQueda[0].pior, menor1: ultimo(porQueda).de, menor1_q: ultimo(porQueda).pior, ...(n > 1 && {maior2: porQueda[1].de, maior2_q: porQueda[1].pior}),
      ...(eua && {eua_q: eua.pior}), ...(china && {china_q: china.pior, china_topo: mesAno(china.topo)}), ainda_n: ainda.length, ainda: ainda.length === 1 ? ainda[0].de : lista(ainda.map((b) => b.nome))};
    if (cfg.recorte) {
      const r = l.map((b) => ({id: b.id, ...noPeriodo(b.pontos, janela, tDe(cfg.recorte))})), base = r.find((b) => b.id === EUA);
      fatos.recorte_cairam = r.filter((b) => b.pior >= GRANDE).length;
      if (base) fatos.recorte_mais_que_eua = r.filter((b) => b.fim > base.fim).length;
    }
    const faltaVoltar = !fora.length ? "todas voltaram" : fora.length > 3 ? `${fora.length} ainda não voltaram` : `${lista(fora.map((b) => b.nome))} ainda não ${fora.length > 1 ? "voltaram" : "voltou"}`;
    const numeros = [["Caíram 20% ou mais", `${cairam.length} de ${n}`, "bolsas"], ["Metade caiu ao menos", `${fatos.metade}%`, "no pior momento"],
      cfg.ultimos ? ["Ainda 20% abaixo", `${ainda.length} de ${n}`, `em ${dataBR(hoje)}`] : meio === Infinity ? ["Voltaram ao topo", `${n - fora.length} de ${n}`, "até agora"] : ["Metade voltou ao topo em até", tempo(meio), faltaVoltar]];
    const total = janela[1] - janela[0] + 1, meses = Array.from({length: total}, (_, i) => mesAno(noMes(janela[0] + i))), anos = [...new Set(meses.map((m) => m.slice(-4)))];
    // até um ano, o eixo marca os trimestres e o ano fica ao lado; em período maior, marca cada janeiro
    const marcas = meses.map((m, i) => total > 12 ? (m.startsWith("jan") ? [m.slice(-4), i] : null) : i % 3 ? null : [m.slice(0, 3), i]).filter(Boolean);
    const frase = cfg.frase || cfg.frases[["nenhuma", "uma"][ainda.length] || "varias"];
    return {id: cfg.id, nome: cfg.nome, quando: cfg.quando, meses, marcas, anos: total > 12 ? "" : anos.join(" e "), frase: preencher(frase, fatos), numeros, fatos,
      resumo: [`${cfg.nome}, ${cfg.quando}`, numeros[0][1], numeros[1][1], cfg.ultimos ? "—" : meio === Infinity ? "menos da metade voltou" : tempo(meio)],
      linhas: porQueda.map((b) => ({nome: b.nome, regiao: b.regiao, meses: b.meses, pior: b.pior, celulas: [b.nome, `${b.pior}%`, b.volta ? mesAno(b.volta) : "ainda não", b.volta ? tempo(b.anos) : "—", mesAno(b.topo), mesAno(b.quando)]}))};
  }

  function montar(t, base, mercados) {
    const todas = t.regioes.flatMap((r) => r.bolsas.map(([id, nome, de]) => ({id, nome, de, regiao: r.nome}))), dados = K.abrirDados(mercados), comeco = mes(tDe(t.periodos[0].meses[0] + "-01"));
    // Só entra a bolsa que tem dado desde o primeiro período: com histórico cortado, a queda sairia menor do que foi.
    const bolsas = todas.flatMap((b) => { const pontos = K.tentar(() => dados.semanal(b.id), () => null); return pontos && mes(pontos[0][0]) <= comeco ? [{...b, pontos}] : []; }), semDado = todas.filter((b) => !bolsas.some((x) => x.id === b.id));
    if (bolsas.length < todas.length / 2) return {falta: "mais da metade das bolsas está sem o histórico inteiro"};
    const hoje = Math.max(...bolsas.map((b) => ultimo(b.pontos)[0])), periodos = t.periodos.map((p) => periodo(p, bolsas, hoje)).filter(Boolean), antigas = bolsas.filter((b) => dados.atraso(b.id));
    const crise = periodos.find((p) => p.id === "financeira"), alta = crise && Math.floor(100 / (1 - crise.fatos.metade / 100) - 100 + 1e-9), datas = bolsas.map((b) => ultimo(b.pontos)[0]);
    const nomes = (l) => l.length > 5 ? `${l.length} bolsas` : lista(l.map((b) => b.nome));
    return {texto: t, periodos, regioes: t.regioes.map((r) => r.nome), n: bolsas.length,
      avisos: [semDado.length && `Sem o histórico inteiro nesta coleta: ${nomes(semDado)}. As contas usam as outras ${bolsas.length}.`, antigas.length && `Com dado de uma coleta anterior: ${nomes(antigas)}.`].filter(Boolean),
      rapida: {...t.rapida, explica: crise ? preencher(t.rapida.explica, {metade: crise.fatos.metade, alta}) : ""}, pesquisa: {...t.pesquisa, nivel: `Nível ${t.pesquisa.nivel} (${base.niveis[t.pesquisa.nivel]})`},
      fontes: {quando: `último dado de ${dataBR(Math.min(...datas))} a ${dataBR(hoje)}`, series: bolsas.map((b) => { const s = dados.bloco(b.id); return {nome: s.nome, fonte: s.fonte, url: s.url_fonte}; })}};
  }

  const api = {montar, noPeriodo, preencher, faixa, tempo, corte};
  if (emNode) module.exports = api; else raiz.ContasDasCrises = api;
})(this);
