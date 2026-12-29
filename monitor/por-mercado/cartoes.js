/* Monta os painéis de "Um mercado por vez": recebe paineis.json (textos e configuração) e mercados.json (dados) e devolve,
   prontos para a tela, os números, os textos calculados e as séries de cada gráfico.
   Sem DOM e sem rede: pagina.js escreve na tela, grafico.js desenha e tests/por_mercado.test.js confere. */
(function (raiz) {
  "use strict";
  const emNode = typeof module !== "undefined" && module.exports;
  const C = emNode ? require("./calculos.js") : raiz.ContasPorMercado;
  const M = emNode ? require("../mercados/calculos.js") : raiz.Calculos;   // contas já usadas em Mercados e ciclos
  const {DIA, ultimo, segunda, ano} = C;

  /* ---------- números e datas por extenso ---------- */
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const num = (v, casas = 0) => v.toLocaleString("pt-BR", {minimumFractionDigits: casas, maximumFractionDigits: casas});
  // sinal tipográfico; o que arredonda para zero sai sem sinal
  const comSinal = (v, casas = 0) => { const r = Number(Math.abs(v).toFixed(casas)); return (r === 0 ? "" : v < 0 ? "−" : "+") + num(r, casas); };
  const soMenos = (v, casas = 0) => comSinal(v, casas).replace("+", "");
  const pct = (v, casas = 0) => comSinal(v, casas) + "%";
  const variou = (v) => pct(v, Math.abs(v) < 0.95 ? 1 : 0);   // abaixo de 1%, uma casa: "caiu 0%" não diz nada
  const taxa = (v) => soMenos(v, 2) + "%";
  const pontos = (v) => `${comSinal(v, 1)} ${Math.abs(v) < 2 ? "ponto percentual" : "pontos percentuais"}`;
  const dataBR = (t) => new Date(t).toISOString().slice(0, 10).split("-").reverse().join("/");
  const mesAno = (t) => `${MESES[new Date(t).getUTCMonth()]}/${ano(t)}`;
  const intervalo = (ini, fim) => mesAno(ini) === mesAno(fim) ? mesAno(ini) : `${mesAno(ini)} a ${mesAno(fim)}`;
  const quandoFoi = (ini, fim) => (mesAno(ini) === mesAno(fim) ? "em " : "de ") + intervalo(ini, fim);
  const lista = (x) => x.length < 2 ? x.join("") : x.slice(0, -1).join(", ") + " e " + ultimo(x);
  const maiuscula = (s) => s[0].toUpperCase() + s.slice(1), quantasSemanas = (n) => `${num(n)} ${n === 1 ? "semana" : "semanas"}`;

  /* ---------- dados ---------- */
  class SemDado extends Error { constructor(serie) { super(serie); this.serie = serie; } }
  const NEGOCIA_TODO_DIA = ["btc_usd", "btc_realizado"];

  function abrirDados(mercados, nomes = new Map()) {
    const series = (mercados && mercados.series) || {}, prontas = new Map();
    const coleta = /^(\d\d)\/(\d\d)\/(\d{4})/.exec((mercados && mercados.gerado_brt) || "");
    const preparar = (forma, id, f) => {
      const k = forma + id;
      if (!prontas.has(k)) {
        const p = C.pontosDe(series[id]);
        if (p.length < 2) throw new SemDado((series[id] && series[id].nome) || nomes.get(id) || id);
        prontas.set(k, f(p));
      }
      return prontas.get(k);
    };
    return {
      hoje: coleta ? Date.UTC(+coleta[3], coleta[2] - 1, +coleta[1]) : C.tDe(String((mercados && mercados.gerado_utc) || "1970-01-01")),
      bloco: (id) => series[id],
      atraso: (id, comData) => series[id].status !== "anterior" ? "" : ` (${comData ? `dado de ${dataBR(C.tDe(ultimo(series[id].pontos)[0]))}, ` : ""}de uma coleta anterior)`,
      bruta: (id) => preparar("bruta", id, (p) => p),
      semanal: (id, desde) => { const p = preparar("semanal", id, (q) => C.semanas(q, NEGOCIA_TODO_DIA.includes(id))); return desde ? p.filter((q) => q[0] >= C.tDe(desde)) : p; },
      mensal: (id) => preparar("mensal", id, C.meses),
      juro: (id) => preparar("juro", id, C.mudancas),
      // As mesmas mudanças no dia da decisão, que é quando os preços reagem. Desde 2004 o BCE decide na quinta-feira, e o juro
      // novo só vale na quarta seguinte; no Fed e no Banco Central do Brasil ele vale no dia seguinte, na mesma semana.
      // No Banco do Japão, desde 2024, ele vale no dia útil seguinte: o que passa a valer na segunda foi decidido na sexta.
      // `decisao_de` corrige as datas em que isso não basta: {mês em que a mudança aparece na série: dia da decisão}.
      decisoes(j) {
        const avulsa = (t) => (j.decisao_de || {})[new Date(t).toISOString().slice(0, 7)], desde = (dia, t) => dia && t >= C.tDe(dia);
        const antes = (t) => desde(j.decide_antes_desde, t) ? segunda(t) - 4 * DIA : desde(j.vale_no_dia_util_seguinte_desde, t) && t === segunda(t) ? t - 3 * DIA : t;
        return this.juro(j.serie).map(([t, v], i) => [!i ? t : avulsa(t) ? C.tDe(avulsa(t)) : antes(t), v]);
      },
      // Quando o último dado foi negociado: "em 23/12" ou, com a semana já encerrada, "na semana até 25/12".
      quando(id, comAno) {
        const t = ultimo(this.semanal(id))[0], d = comAno ? dataBR(t) : dataBR(t).slice(0, 5);
        return (C.terminaEmSemanaInteira(this.bruta(id)) ? "na semana até " : "em ") + d;
      },
    };
  }

  // Fonte de cada série do cartão, com o último dado e o aviso quando ele é de uma coleta anterior.
  function fontes(dados, itens) {
    return itens.map(({id, forma, base}) => {
      const s = dados.bloco(id), b = base && dados.bloco(base);
      return {serie: s.nome, fonte: b ? `cálculo do market-lab com o índice de ${b.fonte}` : s.fonte, url: s.url_fonte, licenca: s.licenca, licencaUrl: s.licenca_url,
        ultimo: "último dado " + (forma === "semanal" ? dados.quando(id, true) : forma === "mensal" ? `de ${mesAno(ultimo(dados.bruta(id))[0])}` : `em ${dataBR(ultimo(dados.bruta(id))[0])}`),
        atraso: dados.atraso(id)};
    });
  }

  // O que todo cartão tem, venha de onde vier a conta.
  const comTextos = (cfg, c, comum, resto) => ({id: c.id, titulo: c.titulo, pergunta: c.pergunta || comum.pergunta, comoLer: c.como_ler || comum.como_ler,
    naoDiz: c.nao_diz || (typeof comum.nao_diz === "string" ? comum.nao_diz : comum.nao_diz[c.tema]), regra: [comum.regra, c.normal && comum.regra_do_normal, c.regra].filter(Boolean).join(" "),
    rapida: c.rapida,
    pesquisa: c.pesquisa && {nivel: `Nível ${c.pesquisa.nivel} (${cfg.niveis[c.pesquisa.nivel]})`, texto: c.pesquisa.texto, refs: c.pesquisa.refs},
    completas: c.completas, avisos: resto.fontes.filter((f) => f.atraso).map((f) => `${f.serie}: ${f.ultimo}${f.atraso}.`), ...resto});

  /* ---------- o que a bolsa ou a moeda fez enquanto o juro subia ---------- */
  function cartaoDeCiclos(cfg, painel, c, dados) {
    const alvo = painel[c.tema], juro = painel.juro, serie = dados.semanal(alvo.serie, alvo.desde), taxas = dados.juro(juro.serie), fim = ultimo(serie)[0];
    const leitura = (v) => (alvo.prefixo || "") + num(v, alvo.casas_leitura ?? alvo.casas ?? 0);
    const ciclos = C.ciclosDeJuro(dados.decisoes(juro)).map((x) => {
      // alta encerrada de uma decisão só não tem "enquanto o juro subia": aparece no gráfico, sem número e fora da conta
      const umaSo = x.encerrado && x.ini === x.fim, p = umaSo ? null : C.pontasDoCiclo(serie, x), semanas = p && C.semanasEntre(p[0][0], p[1][0]);
      return {...x, umaSo, pontas: p, semanas, variacao: p && C.variacao(p), normal: p && c.normal ? C.normalDe(serie, semanas) : null};
    });
    const atual = ultimo(ciclos), altas = ciclos.filter((x) => x.s > 0 && x.fim >= serie[0][0]).map((x) => ({...x, de0: segunda(x.ini), ate0: Math.min(fim, segunda(x.fim) + 4 * DIA)}));
    const encerradas = altas.filter((x) => x.variacao != null && x.encerrado), v = encerradas.map((x) => x.variacao), subiu = v.filter((x) => x > 0).length, caiu = v.length - subiu;
    const uma = v.length === 1, semNumero = (x) => x.umaSo ? "uma decisão só" : "sem dado";
    const conta = uma ? variou(v[0]) : !caiu ? `subiu nas ${subiu}` : !subiu ? `caiu nas ${caiu}` : caiu >= subiu ? `caiu em ${caiu} e subiu em ${subiu}` : `subiu em ${subiu} e caiu em ${caiu}`;
    const fora = altas.filter((x) => !encerradas.includes(x)).map((x) => x.umaSo ? `a de ${mesAno(x.ini)}, que teve uma decisão só` : x.encerrado ? `a de ${ano(x.ini)} a ${ano(x.fim)}, que começou antes dos dados` : `a iniciada em ${mesAno(x.ini)}, que só se encerra no primeiro corte`);
    const abaixo = c.normal ? encerradas.filter((x) => x.variacao < x.normal).length : null, ult = ultimo(encerradas);
    // na alta em andamento, onde estavam com o mesmo número de semanas as anteriores que chegaram a durar isso
    const passadas = C.semanasEntre(C.pontasDoCiclo(serie, atual)[0][0], fim), longas = encerradas.filter((x) => x.semanas >= passadas), varias = longas.length > 1, algumas = longas.length < encerradas.length;
    const mesmoTempo = atual.s < 0 ? "" : !longas.length ? `A primeira alta foi há ${quantasSemanas(passadas)}, mais do que durou qualquer alta anterior. `
      : `Com o mesmo tempo, ${quantasSemanas(passadas)}, ${varias ? "as altas anteriores" : "a alta anterior"}${algumas ? ` que ${varias ? "duraram" : "durou"} ao menos isso` : ""} ${varias ? "estavam" : "estava"} em ${lista(longas.map((x) => variou(C.variacaoApos(serie, x, passadas))))}. `;
    return comTextos(cfg, c, cfg.comuns.ciclos, {
      quadro: [
        [uma ? `1 alta de juro encerrada, ${quandoFoi(ult.ini, ult.fim)}` : `${v.length} altas de juro encerradas, desde ${ano(encerradas[0].ini)}`, `${alvo.nome} ${conta}`,
          [!uma && `Os extremos foram ${variou(Math.min(...v))} e ${variou(Math.max(...v))}.`, fora.length && `Fora da conta: ${fora.join("; ")}.`, c.nota_quadro].filter(Boolean).join(" ")],
        ...(c.normal ? [["Comparado com períodos do mesmo tamanho", `${alvo.nome} ${contaDoNormal(abaixo, v.length)}`, `Normal é o resultado do meio de todos os períodos com a mesma duração. Na última alta encerrada, ${variou(ult.variacao)}; o normal, ${variou(ult.normal)}.`]] : []),
        [`Do começo da última ${atual.s > 0 ? "alta" : "queda"} do juro, em ${mesAno(atual.ini)}, até hoje`, `${alvo.nome} ${variou(C.variacaoDesdeOInicio(serie, atual))}`,
          mesmoTempo + `${juro.nome} de ${taxa(atual.de)} para ${taxa(atual.para)}, a última mudança em ${mesAno(atual.fim)}. Preço ${dados.quando(alvo.serie, true)}.`]],
      grafico: {
        nome: c.legenda, serie, escala: c.escala, rotulo: (x) => num(x, alvo.casas_eixo || 0), nomeFaixa: `${juro.nome} subindo`, corFaixa: "--f2", nomeNormal: c.normal && "Normal para um período igual",
        faixas: altas.map((x) => ({de: x.de0, ate: x.ate0, rotulo: x.variacao == null ? semNumero(x) : variou(x.variacao) + (x.normal == null ? "" : ` (normal ${variou(x.normal)})`), curto: x.variacao == null ? "—" : variou(x.variacao),
          normal: x.normal == null ? null : [x.pontas[0], [x.pontas[1][0], x.pontas[0][1] * (1 + x.normal / 100)]]})),
        sub: {nome: juro.eixo, serie: serie.map((q) => [q[0], C.vigente(taxas, q[0])]).filter((q) => q[1] != null), cor: "--s2", degrau: true, zero: 0, rotulo: (x) => soMenos(x, juro.casas_eixo)},
        descricao: `${alvo.nome} de ${dataBR(serie[0][0])} a ${dataBR(fim)}, com os períodos de alta do juro marcados: ${altas.map((x) => `${quandoFoi(x.ini, x.fim)}, ${x.variacao == null ? "sem número" : variou(x.variacao) + (x.normal == null ? "" : `, com normal de ${variou(x.normal)}`)}`).join("; ")}.`,
        leitura(t) {
          const q = C.perto(serie, t), j = C.vigente(taxas, q[0]), x = altas.find((a) => q[0] >= a.de0 && q[0] <= a.ate0);
          return {titulo: `Semana até ${dataBR(q[0])}`, linhas: [[alvo.nome, leitura(q[1])], [juro.nome, j == null ? "sem dado" : taxa(j)]],
            nota: x ? `${juro.nome} subiu de ${taxa(x.de)} para ${taxa(x.para)}, ${quandoFoi(x.ini, x.fim)}. ${x.variacao == null ? (x.umaSo ? "Teve uma decisão só e fica fora da conta." : "Começou antes destes dados.") : `${alvo.nome} variou ${variou(x.variacao)}${x.normal == null ? "" : `; o normal para ${quantasSemanas(x.semanas)} é ${variou(x.normal)}`}.`}` : ""};
        }},
      tabela: {titulo: `Ver ${altas.length > 1 ? `as ${altas.length} altas` : "a alta"} de juro`, colunas: ["Alta de juro", "Semanas", alvo.nome, ...(c.normal ? ["Normal"] : [])],
        linhas: altas.map((x) => [intervalo(x.ini, x.fim) + (x.encerrado ? "" : " (aberta)"), x.semanas == null ? "—" : num(x.semanas), x.variacao == null ? semNumero(x) : variou(x.variacao), ...(c.normal ? [x.normal == null ? "—" : variou(x.normal)] : [])])},
      fontes: fontes(dados, [{id: alvo.serie, forma: "semanal"}, {id: juro.serie}]),
      resumo: {tema: c.tema, subiu, caiu, abaixo, n: v.length, desde: ano(encerradas[0].ini), atual, periodos: encerradas.map((x) => [x.ini, x.fim])}});
  }
  const contaDoNormal = (abaixo, n) => n === 1 ? `${abaixo ? "abaixo" : "acima"} do normal` : !abaixo ? "nunca abaixo do normal" : abaixo === n ? `abaixo do normal nas ${n}` : `abaixo do normal em ${abaixo} de ${n}`;

  /* ---------- juro básico e inflação ---------- */
  function cartaoDeInflacao(cfg, painel, c, dados) {
    const {juro, inflacao} = painel, taxas = dados.juro(juro.serie), hoje = ultimo(taxas)[1];
    const l = dados.mensal(inflacao.serie).filter((q) => ano(q[0]) >= 2001 && C.ate(taxas, q[0])).map(([t, i]) => { const j = C.ate(taxas, t)[1]; return {t, juro: j, inflacao: i, dif: j - i}; });
    const fim = ultimo(l), acima = l.filter((x) => x.dif < 0).length, dif = hoje - fim.inflacao;
    const juros = l.map((x) => [x.t, x.juro]);
    if (dados.hoje > fim.t) juros.push([dados.hoje, hoje]);   // o juro de hoje já é conhecido; a inflação do mês, não
    return comTextos(cfg, {...c, como_ler: `${c.como_ler || cfg.comuns.inflacao.como_ler} ${juro.o_que_e}`}, cfg.comuns.inflacao, {
      quadro: [
        [`Juro de hoje menos a inflação de ${mesAno(fim.t)}, em pontos percentuais`, comSinal(dif, 1), `${juro.nome} de ${taxa(hoje)}; inflação de ${soMenos(fim.inflacao, 1)}% em 12 meses.`],
        [`Meses com a inflação acima do juro, desde ${ano(l[0].t)}`, `${Math.round(100 * acima / l.length)}%`, `${acima} de ${l.length} meses.`]],
      grafico: {
        nome: `${juro.nome}, % ao ano`, cor: "--s2", serie: juros, escala: "linear", degrau: true, rotulo: (x) => soMenos(x) + "%",
        ref: {nome: `Inflação em 12 meses (${inflacao.nome})`, serie: l.map((x) => [x.t, x.inflacao]), cor: "--s3"},
        nomeFaixa: "Inflação acima do juro", corFaixa: "--f3", corBorda: "--s3",
        faixas: C.periodos(l.map((x) => [x.t, x.dif]), (x) => x[1] < 0, 45).map((e) => ({de: Date.UTC(ano(e.ini), new Date(e.ini).getUTCMonth(), 1), ate: e.fim})),
        sub: {nome: "Juro menos inflação, em pontos percentuais", serie: l.map((x) => [x.t, x.dif]), cor: "--txt-2", zero: 0, rotulo: (x) => comSinal(x)},
        descricao: `${juro.nome} e inflação em 12 meses, por mês, de ${mesAno(l[0].t)} a ${mesAno(fim.t)}. A inflação ficou acima do juro em ${acima} de ${l.length} meses.`,
        leitura(t) {
          const x = l.find((q) => q.t === t);
          return x ? {titulo: mesAno(t), linhas: [[juro.nome, taxa(x.juro)], ["Inflação em 12 meses", soMenos(x.inflacao, 1) + "%"], ["Diferença", pontos(x.dif)]]}
            : {titulo: dataBR(t), linhas: [[juro.nome, taxa(hoje)], ["Inflação do mês", "ainda não saiu"]]};
        }},
      fontes: fontes(dados, [{id: juro.serie}, {id: inflacao.serie, forma: "mensal", base: inflacao.serie_base}]),
      resumo: {tema: "inflacao", parte: Math.round(100 * acima / l.length), acima, total: l.length, dif, inflacao: fim.inflacao}});
  }

  /* ---------- Bitcoin ---------- */
  const dolares = (v) => "US$\u00a0" + num(v);
  const diasDepois = (t, d) => Math.round((t - d) / DIA);

  function bitcoinNoTempo(cfg, painel, dados) {
    const preco = dados.semanal(painel.preco), distancia = M.distanciaTopo(preco), topo = M.topoDe(preco);
    const halvings = cfg.halvings.map(C.tDe).filter((t) => t >= preco[0][0] && t <= dados.hoje);
    return {preco, distancia, topo, halvings, dias: diasDepois(dados.hoje, ultimo(halvings))};
  }

  function cartaoDeHalvings(cfg, painel, c, dados) {
    const {preco, distancia, topo, halvings, dias} = bitcoinNoTempo(cfg, painel, dados), agora = ultimo(distancia)[1];
    // só compara enquanto a mesma quantidade de dias ainda cai antes do halving seguinte
    const antes = halvings.slice(0, -1).filter((h, i) => h + dias * DIA < halvings[i + 1]).map((h) => ({ano: ano(h), d: C.desde(distancia, segunda(h + dias * DIA))[1]}));
    return comTextos(cfg, c, {}, {
      quadro: [
        [`Hoje, ${num(dias)} dias depois do halving de ${ano(ultimo(halvings))}`, `${num(Math.abs(agora))}% abaixo do maior fechamento`, `O maior foi em ${mesAno(topo[0])}.`],
        ...(!antes.length ? [] : [[`Com os mesmos ${num(dias)} dias, nos ciclos anteriores`, `${lista(antes.map((x) => num(Math.abs(x.d)) + "%"))} abaixo`, `Depois ${antes.length > 1 ? "dos halvings" : "do halving"} de ${lista(antes.map((x) => String(x.ano)))}.`]])],
      grafico: {
        nome: c.legenda, serie: preco, escala: "log", rotulo: (x) => num(x), marcos: halvings.map((t) => ({t, rotulo: `halving ${ano(t)}`})), nomeMarcos: "Halving",
        sub: {nome: "Distância do maior fechamento", serie: distancia, cor: "--s5", zero: 0, rotulo: (x) => soMenos(x) + "%"},
        descricao: `Bitcoin em dólares de ${dataBR(preco[0][0])} a ${dataBR(ultimo(preco)[0])}, com os halvings de ${lista(halvings.map((t) => String(ano(t))))}.`,
        leitura(t) {
          const q = C.perto(preco, t), h = [...halvings].reverse().find((x) => x <= q[0]);
          return {titulo: `Semana até ${dataBR(q[0])}`, linhas: [["Preço", dolares(q[1])], ["Do maior fechamento", pct(C.perto(distancia, q[0])[1])]], nota: h ? `${num(diasDepois(q[0], h))} dias depois do halving de ${ano(h)}.` : ""};
        }},
      fontes: fontes(dados, [{id: painel.preco, forma: "semanal"}])});
  }

  function cartaoDeCusto(cfg, painel, c, dados) {
    const preco = dados.semanal(painel.preco), custo = dados.semanal(painel.custo), l = C.juntar(preco, custo), hoje = ultimo(preco), semanas = C.semanasNoPeriodo;
    // o custo sai com um dia de atraso: na virada da semana, o preço do dia é comparado com o último custo divulgado
    if (segunda(hoje[0]) > segunda(ultimo(l)[0])) l.push([hoje[0], hoje[1], ultimo(custo)[1]]);
    const fim = ultimo(l);
    const FOLGA = 13 * 7, abaixo = C.periodos(l, (x) => x[1] < x[2], FOLGA), atual = ultimo(abaixo), aberto = atual && fim[0] - atual.fim <= FOLGA * DIA, anteriores = aberto ? abaixo.slice(0, -1) : abaixo;
    const duracoes = anteriores.map(semanas).sort((a, b) => a - b), dif = (fim[1] / fim[2] - 1) * 100;
    return comTextos(cfg, c, {}, {
      quadro: [
        ["Hoje", dif < 0 ? "no prejuízo" : "no lucro", `Preço ${num(Math.abs(dif), 1)}% ${dif < 0 ? "abaixo" : "acima"} do custo médio${!aberto ? "" : dif < 0 ? `, na ${semanas(atual)}ª semana, contada desde ${dataBR(segunda(atual.ini))}`
          : `. O período abaixo do custo iniciado em ${dataBR(segunda(atual.ini))} só se encerra depois de 13 semanas acima dele`}.`],
        [`${duracoes.length} vezes anteriores, desde ${ano(l[0][0])}`, `de ${duracoes[0]} a ${ultimo(duracoes)} semanas`, `Duraram ${lista(duracoes.map(String))} semanas.`]],
      grafico: {
        nome: c.legenda, serie: preco, escala: "log", rotulo: (x) => num(x), ref: {nome: "Custo médio aproximado", serie: custo, cor: "--s3"}, nomeFaixa: "Preço abaixo do custo", corFaixa: "--f3",
        faixas: abaixo.map((e) => ({de: segunda(e.ini), ate: e.fim, rotulo: `${semanas(e)} sem.`})),
        sub: {nome: "Distância do custo médio", serie: l.map((x) => [x[0], x[1] / x[2]]), cor: "--s3", log: true, zero: 1, marcas: [0.7, 1, 2, 4], dominio: [0.6, 4.6], rotulo: (x) => pct((x - 1) * 100)},
        descricao: `Bitcoin de ${dataBR(l[0][0])} a ${dataBR(fim[0])} e o custo médio. Períodos abaixo do custo: ${abaixo.map((e) => `${mesAno(e.ini)}, ${quantasSemanas(semanas(e))}`).join("; ")}.`,
        leitura(t) {
          const x = C.perto(l, t), e = abaixo.find((a) => x[0] >= a.ini && x[0] <= a.fim);
          return {titulo: `Semana até ${dataBR(x[0])}`, linhas: [["Preço", dolares(x[1])], ["Custo médio", dolares(x[2])], ["Distância", pct((x[1] / x[2] - 1) * 100)]],
            nota: e ? `Período de ${quantasSemanas(semanas(e))} abaixo do custo${e === atual && aberto ? ", ainda aberto" : ""}.` : ""};
        }},
      fontes: fontes(dados, [{id: painel.preco, forma: "semanal"}, {id: painel.custo, forma: "semanal"}])});
  }

  function cartaoDeMesmoLado(cfg, painel, c, dados) {
    const N = 52, MUITAS = 34;   // 34 de 52 são 65%
    const preco = dados.semanal(painel.preco), l = C.juntar(preco, dados.semanal(painel.bolsa_americana)), lados = C.mesmoLado(l), conta = C.contagemMovel(lados, N), hoje = ultimo(conta)[1];
    const parte = (n, de) => Math.round(100 * n / de), bolsa = new Map(l.map((x) => [x[0], x[2]])), contaDe = new Map(conta);
    const anos = [...new Set(lados.map((x) => ano(x[0])))].map((y) => { const s = lados.filter((x) => ano(x[0]) === y); return {ano: y, n: s.filter((x) => x[1]).length, de: s.length}; })
      .filter((x) => x.de >= N && x.ano < ano(dados.hoje)).sort((a, b) => a.n / a.de - b.n / b.de), menos = anos[0], mais = ultimo(anos);
    return comTextos(cfg, c, {}, {
      quadro: [
        [`Nas últimas ${N} semanas`, `${hoje} de ${N} para o mesmo lado`, `São ${parte(hoje, N)}%; cara ou coroa daria perto de 50%.`],
        ["O ano com menos e o ano com mais", `${parte(menos.n, menos.de)}% em ${menos.ano}, ${parte(mais.n, mais.de)}% em ${mais.ano}`, `${menos.n} de ${menos.de} e ${mais.n} de ${mais.de} semanas.`]],
      grafico: {
        nome: c.legenda, serie: preco, escala: "log", rotulo: (x) => num(x), nomeFaixa: "Mesmo lado em 65% das semanas ou mais", corFaixa: "--f5",
        faixas: C.periodos(conta, (x) => x[1] >= MUITAS, 28, 4).map((e) => ({de: segunda(e.ini), ate: e.fim})),
        sub: {nome: "Mesmo lado que o Nasdaq 100", serie: conta.map((x) => [x[0], 100 * x[1] / N]), cor: "--s5", zero: 50, marcas: [40, 50, 65, 80], dominio: [32, 84], rotulo: (x) => num(x) + "%"},
        descricao: `Bitcoin de ${dataBR(preco[0][0])} a ${dataBR(ultimo(preco)[0])} e a parcela das últimas ${N} semanas em que ele e o Nasdaq 100 foram para o mesmo lado.`,
        leitura(t) {
          const q = C.perto(preco, t), n = contaDe.get(q[0]);
          return {titulo: `Semana até ${dataBR(q[0])}`, linhas: [["Bitcoin", dolares(q[1])], ...(bolsa.has(q[0]) ? [["Nasdaq 100", num(bolsa.get(q[0]))]] : []), ...(n == null ? [] : [["Mesmo lado", `${n} de ${N} semanas`]])]};
        }},
      fontes: fontes(dados, [{id: painel.preco, forma: "semanal"}, {id: painel.bolsa_americana, forma: "semanal"}])});
  }

  /* ---------- os quatro números do alto ---------- */
  function numerosDoPais(cfg, painel, dados) {
    const {bolsa, juro, inflacao, moeda} = painel;
    const preco = (x) => () => {
      const p = dados.semanal(x.serie, x.desde), f = (v) => (x.prefixo || "") + num(v, x.casas || 0);
      return [f(ultimo(p)[1]), `${dados.quando(x.serie)}${dados.atraso(x.serie)}; há um ano: ${f(C.umAnoAntes(p)[1])}`];
    };
    // na mesma ordem dos cartões: a inflação, o juro que responde a ela, a moeda e a bolsa
    return [
      [inflacao.rotulo, () => {
        const p = dados.mensal(inflacao.serie), u = ultimo(p), a = p.find((q) => q[0] === C.fimDoMes(Date.UTC(ano(u[0]) - 1, new Date(u[0]).getUTCMonth(), 1)));
        return [soMenos(u[1], 1) + "%", mesAno(u[0]) + dados.atraso(inflacao.serie) + (a ? `; um ano antes: ${soMenos(a[1], 1)}%` : "")];
      }],
      [juro.rotulo, () => { const j = dados.juro(juro.serie); return [taxa(ultimo(j)[1]), `desde ${mesAno(ultimo(j)[0])}${dados.atraso(juro.serie, true)}; há um ano: ${taxa(C.vigente(j, dados.hoje - 365 * DIA))}`]; }],
      [moeda.rotulo, preco(moeda)],
      [bolsa.rotulo, preco(bolsa)]];
  }
  function numerosDoBitcoin(cfg, painel, dados) {
    const preco = (id) => () => { const p = dados.semanal(id); return [dolares(ultimo(p)[1]), `${dados.quando(id)}${dados.atraso(id)}; há um ano: ${dolares(C.umAnoAntes(p)[1])}`]; };
    return [["Preço", preco(painel.preco)], ["Custo médio aproximado", preco(painel.custo)],
      ["Distância do maior fechamento", () => { const b = bitcoinNoTempo(cfg, painel, dados); return [pct(ultimo(b.distancia)[1]), `${dolares(b.topo[1])}, em ${mesAno(b.topo[0])}${dados.atraso(painel.preco, true)}`]; }],
      ["Tempo desde o halving", () => { const b = bitcoinNoTempo(cfg, painel, dados); return [`${num(b.dias)} dias`, `o último foi em ${dataBR(ultimo(b.halvings))}`]; }]];
  }

  /* ---------- Comparar: a tabela e os textos saem dos cartões de cada país ---------- */
  const POR_EXTENSO = {3: "três", 4: "quatro", 5: "cinco", 6: "seis"};
  const comNota = (texto, x) => texto + (x.nota_comparar ? `; ${x.nota_comparar}` : "");   // o que impede a comparação direta aparece na própria resposta
  function comparar(cfg, paises, dados) {
    const r = paises.map(({painel, cartoes}) => {
      const [inflacao, moeda, bolsa] = ["inflacao", "moeda", "bolsa"].map((x) => cartoes.find((c) => c.resumo.tema === x).resumo), p = dados.semanal(painel.bolsa.serie), inverte = painel.moeda.sobe_quando_a_moeda_local_perde;
      // no Brasil a série é o preço do dólar: se ele sobe 100%, o real perde 50%, e não 100%
      const naAlta = moeda.atual.variacao, moedaNaAlta = inverte ? (1 / (1 + naAlta / 100) - 1) * 100 : naAlta;
      return {painel, bolsa, inflacao, ganhou: inverte ? moeda.caiu : moeda.subiu, moeda, moedaNaAlta, em12: (ultimo(p)[1] / C.umAnoAntes(p)[1] - 1) * 100};
    });
    const quantos = POR_EXTENSO[r.length], soma = (f) => r.reduce((s, x) => s + f(x), 0), onde = (f) => lista(r.filter(f).map((x) => x.painel.onde)), todos = (f) => r.every(f), nenhum = (f) => !r.some(f), subindo = (x) => x.bolsa.atual.s > 0, acimaDoJuro = (x) => x.inflacao.parte >= 50;
    const juntas = C.quantosCoincidem(r.flatMap((x) => x.bolsa.periodos)), naAberta = (x, v) => subindo(x) ? `; na que começou em ${mesAno(x.bolsa.atual.ini)}, ${variou(v)} até a última mudança do juro` : "";
    const linhas = [
      ["Último movimento do juro básico", (x) => [subindo(x) ? "alta" : "queda", comNota(`${taxa(x.bolsa.atual.de)} → ${taxa(x.bolsa.atual.para)}, ${quandoFoi(x.bolsa.atual.ini, x.bolsa.atual.fim)}`, x.painel.juro)]],
      ["Juro de hoje menos a última inflação, em pontos percentuais", (x) => [comSinal(x.inflacao.dif, 1), comNota(`inflação de ${soMenos(x.inflacao.inflacao, 1)}% em 12 meses`, x.painel.juro)]],
      ["Meses com a inflação acima do juro, desde 2001", (x) => [`${x.inflacao.parte}%`, comNota(`${x.inflacao.acima} de ${x.inflacao.total} meses`, x.painel.juro)]],
      ["Altas de juro encerradas em que a moeda local ganhou valor", (x) => [`${x.ganhou} de ${x.moeda.n}`, comNota(`${x.painel.moeda_local}, desde ${x.moeda.desde}${naAberta(x, x.moedaNaAlta)}`, x.painel.moeda)]],
      ["Altas de juro encerradas em que a bolsa subiu", (x) => [`${x.bolsa.subiu} de ${x.bolsa.n}`, `desde ${x.bolsa.desde}; ${contaDoNormal(x.bolsa.abaixo, x.bolsa.n)}${naAberta(x, x.bolsa.atual.variacao)}`]],
      ["Bolsa em 12 meses", (x) => [variou(x.em12), x.painel.bolsa.nome]]].map(([k, f]) => ({pergunta: k, celulas: r.map(f)}));
    const repete = [
      todos(subindo) || nenhum(subindo) ? `Nos ${quantos}, o último movimento do juro foi de ${todos(subindo) ? "alta" : "queda"}.` : "",
      todos((x) => x.em12 > 0) || todos((x) => x.em12 < 0) ? `As ${quantos} bolsas ${todos((x) => x.em12 > 0) ? "subiram" : "caíram"} em 12 meses.` : "",
      nenhum((x) => x.ganhou === x.moeda.n) ? `Em nenhum dos ${quantos} a moeda local ganhou valor em todas as altas de juro.` : ""].filter(Boolean);
    const muda = [
      !todos(subindo) && !nenhum(subindo) ? `O último movimento do juro foi de queda ${onde((x) => !subindo(x))} e de alta ${onde(subindo)}.` : "",
      !todos(acimaDoJuro) && !nenhum(acimaDoJuro) ? `${maiuscula(onde((x) => !acimaDoJuro(x)))}, o juro ficou acima da inflação na maior parte dos meses; ${onde(acimaDoJuro)}, ficou abaixo.` : "",
      ...r.filter((x) => x.painel.juro.nota_comparar).map((x) => `${maiuscula(x.painel.onde)}, a conta usa um juro de empréstimo, que costuma ser mais alto que o de um dia.`),
      `Nas altas de juro já encerradas, a bolsa subiu em ${lista(r.map((x) => `${x.bolsa.subiu} de ${x.bolsa.n} ${x.painel.onde}`))}. Somando os ${quantos} mercados, ficou abaixo do normal em ${soma((x) => x.bolsa.abaixo)} de ${soma((x) => x.bolsa.n)}. Normal é o resultado do meio de todos os períodos com a mesma duração.`,
      juntas ? `Dessas ${soma((x) => x.bolsa.n)} altas, ${juntas} coincidiram no tempo com a de outro mercado, e por isso valem como menos casos.` : ""].filter(Boolean);
    const t = cfg.comuns.comparar;
    return {titulo: t.titulo, pergunta: t.pergunta, naoDiz: t.nao_diz, avisos: [...new Set(paises.flatMap((p) => p.cartoes.flatMap((c) => c.avisos)))], colunas: r.map((x) => x.painel.coluna || x.painel.nome), linhas,
      repete: repete.join(" ") || `Nenhuma das respostas se repete nos ${quantos}.`, muda: muda.join(" ")};
  }

  /* ---------- tudo junto ---------- */
  const TIPOS = {ciclos: cartaoDeCiclos, inflacao: cartaoDeInflacao, halvings: cartaoDeHalvings, custo: cartaoDeCusto, mesmo_lado: cartaoDeMesmoLado};
  // Um cartão que não fecha (série ausente ou dado inesperado) vira aviso, e os outros seguem.
  const tentar = (f, aviso) => {
    try { return f(); } catch (e) {
      if (e instanceof SemDado) return aviso(`falta a série “${e.serie}”`);
      console.error(e);
      return aviso("os dados vieram diferentes do esperado");
    }
  };

  function montar(cfg, mercados) {
    const nomes = cfg.paineis.flatMap((p) => p.juro ? [p.bolsa, p.juro, p.inflacao, p.moeda].map((x) => [x.serie, x.nome]) : [[p.preco, "Bitcoin em dólares"], [p.custo, "custo médio do Bitcoin"], [p.bolsa_americana, "Nasdaq 100"]]);
    const dados = abrirDados(mercados, new Map(nomes));
    const paineis = cfg.paineis.map((painel) => ({id: painel.id, nome: painel.nome, abertura: painel.abertura, aprofundar: painel.aprofundar, painel,
      numeros: (painel.juro ? numerosDoPais : numerosDoBitcoin)(cfg, painel, dados).map(([rotulo, f]) => [rotulo, ...tentar(f, () => ["—", "sem dado nesta coleta"])]),
      cartoes: painel.cartoes.map((c) => tentar(() => TIPOS[c.tipo](cfg, painel, c, dados), (falta) => ({id: c.id, titulo: c.titulo, falta})))}));
    const paises = paineis.filter((p) => p.painel.juro);
    return {hoje: dados.hoje, paineis, comparar: paises.every((p) => p.cartoes.every((c) => c.resumo)) ? comparar(cfg, paises, dados) : null};
  }

  const api = {montar, abrirDados, fontes, tentar, num, comSinal, soMenos, pct, taxa, pontos, dataBR, mesAno, lista};
  if (emNode) module.exports = api; else raiz.CartoesPorMercado = api;
})(this);
