/* Contas e textos do Terminal de estudo do Bitcoin: recebe textos.json (fichas) e terminal.json (dados) e devolve, prontos para
   a tela, a escada de preços, as famílias, o mapa de correlação, a conferência e cada ficha com o seu gráfico.
   Sem DOM e sem rede: pagina.js escreve e desenha, e tests/terminal.test.js confere. */
(function (raiz) {
  "use strict";
  const emNode = typeof module !== "undefined" && module.exports;
  const C = emNode ? require("../por-mercado/calculos.js") : raiz.ContasPorMercado;
  const K = emNode ? require("../por-mercado/cartoes.js") : raiz.CartoesPorMercado;
  const {DIA, tDe, ultimo, ano} = C, {num, soMenos, dataBR, mesAno, lista} = K;
  const PRECO = "preco", FOLGA = 91, PARENTE = 80, NOME_LONGO = 100, SEMANAS_COM_NUMERO = ["mediana", "maior"];

  /* ---------- números por extenso ---------- */
  const solto = (v, casas) => v.toLocaleString("pt-BR", {maximumFractionDigits: casas}).replace("-", "−");
  const dolares = (v) => "US$\u00a0" + num(v, v < 100 ? 2 : 0);
  // formatos: "2" = duas casas; "%" = já em %, sem casas; "%2" = parte de 1, em % com duas casas
  const formatar = (f, v) => f === "%" ? soMenos(v) + "%" : f === "%2" ? soMenos(100 * v, 2) + "%" : soMenos(v, +f);
  const noEixo = (f, v) => f === "%" ? solto(v, 0) + "%" : f === "%2" ? solto(100 * v, 3) + "%" : solto(v, 5);
  const parte = (x) => num(x, x < 1 || (x > 99 && x < 100) ? 1 : 0);
  const quantosDias = (n) => `${num(n)} ${n === 1 ? "dia" : "dias"}`, plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  // Junta as frases trocando {chave} pelo fato calculado; a frase a que falta um fato não aparece.
  const LACUNA = /{(\w+)}/g;
  const preencher = (frases, fatos) => [].concat(frases).filter((f) => [...f.matchAll(LACUNA)].every(([, k]) => fatos[k] !== undefined && fatos[k] !== null))
    .map((f) => f.replace(LACUNA, (_, k) => fatos[k])).join(" ");

  /* ---------- séries ---------- */
  function serie(p, id) {
    const de = tDe(p.de);
    return p.valores[id].map((v, i) => [de + i * p.passo * DIA, v]).filter((q) => q[1] !== null);
  }
  // Um ponto por semana, fechada no domingo, e o último dia completo no fim.
  function semanal(d, id) {
    const s = serie(d.semanal, id), u = ultimo(serie(d.diario, id));
    return u[0] > ultimo(s)[0] ? [...s, u] : s;
  }

  /* ---------- onde o valor está no próprio histórico ---------- */
  function lugar(r) {
    const desde = r.desde.endsWith("-01-01") ? r.desde.slice(0, 4) : mesAno(tDe(r.desde));
    if (r.extremo) return `No ${r.extremo} nível desde ${desde}`;
    return r.posicao <= 50 ? `Mais baixo que em ${parte(100 - r.posicao)}% dos dias desde ${desde}` : `Mais alto que em ${parte(r.posicao)}% dos dias desde ${desde}`;
  }
  function vez(r) {
    const tao = r.posicao <= 50 ? "baixo" : "alto";
    return r.ultima_vez ? `Sem contar os últimos 90 dias, a última vez em um nível tão ${tao} foi em ${dataBR(tDe(r.ultima_vez))}.` : `Sem contar os últimos 90 dias, o nível nunca tinha sido tão ${tao}.`;
  }

  /* ---------- a escada de preços ---------- */
  // Diferença menor que a que as duas fontes de preço costumam ter entre si não diz de que lado o preço está.
  const margem = (d) => d.conferencia ? d.conferencia.preco.em_95 : 0;
  function niveis(t, d) {
    const m = margem(d), quando = dataBR(tDe(d.ultimo_dia));
    const refs = Object.entries(t.niveis.nomes).map(([id, nome]) => {
      const {valor, em} = d.niveis[id], dif = (d.preco / valor - 1) * 100, igual = Math.abs(dif) < m;
      return {id, nome: em ? `${nome}, em ${dataBR(tDe(em))}` : nome, valor, dolares: dolares(valor), dif, lado: igual ? "igual" : dif < 0 ? "abaixo" : "acima",
        texto: igual ? "quase igual" : `${num(Math.abs(dif), Math.abs(dif) < 10 ? 1 : 0)}% ${dif < 0 ? "abaixo" : "acima"}`};
    });
    const conta = (lado) => refs.filter((r) => r.lado === lado).length, [abaixo, acima, igual] = ["abaixo", "acima", "igual"].map(conta);
    const partes = [abaixo && `abaixo de ${abaixo}`, acima && `acima de ${acima}`, igual && `quase igual a ${igual}`].filter(Boolean);
    return {titulo: t.niveis.titulo, preco: d.preco, precoDolares: dolares(d.preco), quando,
      frase: `Em ${quando}, o Bitcoin fechou em ${dolares(d.preco)}. Comparado com ${refs.length} referências, ele está ${lista(partes)}.`,
      nota: t.niveis.nota + (igual ? ` “Quase igual” quer dizer uma diferença menor que ${num(m, 1)}%, a que as duas fontes de preço já tiveram entre si.` : ""),
      linhas: [...refs, {id: PRECO, nome: "Bitcoin", valor: d.preco, dolares: dolares(d.preco)}].sort((a, b) => b.valor - a.valor)};
  }

  /* ---------- famílias ---------- */
  // o nível de evidência nunca aparece sem o significado; aqui, em forma curta
  const NIVEL_CURTO = {A: "Nível A (revisão de estudos)", B: "Nível B (estudo revisado por pares)", C: "Nível C (especialista, sem dados citados)", D: "Nível D (opinião)", controverso: "Nível controverso (evidências em conflito)", null: "Nível não se aplica"};
  function linha(t, d, id) {
    const f = t.indicadores[id], r = d.indicadores[id];
    return {id, nome: f.nome, termo: f.termo, valor: formatar(f.formato, r.valor), posicao: r.posicao, antes: r.posicao_30d, lugar: lugar(r),
      detalhes: [`Posição ${parte(r.posicao)} de 100; há 30 dias, ${parte(r.posicao_30d)}.`, `${NIVEL_CURTO[f.pesquisa.nivel]}: ${f.pesquisa.achado || t.sem_estudo_curto}.`]};
  }
  const familias = (t, d) => t.familias.map((x) => ({pergunta: x.pergunta, linhas: x.indicadores.map((id) => linha(t, d, id))}));

  /* ---------- mapa de correlação ---------- */
  const correlacao = (d, a, b) => d.correlacao.matriz[d.correlacao.ordem.indexOf(a)][d.correlacao.ordem.indexOf(b)];
  const faixa = (r) => [30, 50, 70, 90].filter((l) => Math.abs(r) >= l).length;
  function mapa(t, d) {
    const c = d.correlacao, q = d.no_quarto_mais_baixo, ordem = t.familias.flatMap((x) => x.indicadores), n = ordem.length, grande = t.familias[0].indicadores;
    const pares = grande.flatMap((a, i) => grande.slice(0, i).map((b) => Math.abs(correlacao(d, a, b)))), cortes = Object.keys(c.outros_cortes).map(Number), grupos = [...Object.values(c.outros_cortes), c.grupos.length];
    const comecos = [...new Set(Object.values(c.outros_comecos))];
    const fatos = {n, de: mesAno(tDe(c.de)), bloco: grande.length, media: num(pares.reduce((s, x) => s + x, 0) / pares.length / 100, 2), muitos: q.muitos, acaso: num(q.acaso_pct, 2), vezes: num(q.semanas_pct),
      independentes: num(c.independentes, 1), semanas: num(c.semanas), de_dia: dataBR(tDe(c.de)), ate_dia: dataBR(tDe(c.ate)), componentes: c.componentes_90, corte: num(c.corte, 2), grupos: c.grupos.length,
      corte_min: num(Math.min(...cortes), 2), corte_max: num(Math.max(...cortes), 2), grupos_min: Math.min(...grupos), grupos_max: Math.max(...grupos), comecos: lista(comecos.map(String))};
    const inteiro = c.grupos.some((g) => grande.every((id) => g.includes(id)));
    let i = 0;
    return {titulo: preencher(t.mapa.titulo, fatos), texto: preencher(t.mapa.texto, fatos), soma: preencher(t.mapa.soma, fatos), quarto: {numero: `${q.hoje} de ${q.total}`, texto: preencher(t.mapa.quarto, fatos)},
      dividiu: inteiro ? "" : t.mapa.dividiu, regra: [t.mapa.regra, t.mapa.grupos, t.mapa.limite].map((x) => preencher(x, fatos)),
      ordem, nomes: ordem.map((id) => t.indicadores[id].curto), termos: ordem.map((id) => t.indicadores[id].termo),
      matriz: ordem.map((a) => ordem.map((b) => correlacao(d, a, b))), blocos: t.familias.map((x) => { const b = {de: i, n: x.indicadores.length}; i += b.n; return b; }).filter((b) => b.n > 1),
      tabela: {colunas: ["Correlação", ...ordem.map((id) => t.indicadores[id].curto)], linhas: ordem.map((a) => [t.indicadores[a].curto, ...ordem.map((b) => soMenos(correlacao(d, a, b) / 100, 2))])},
      descricao: `Mapa de correlação entre os ${n} indicadores, na ordem das famílias. O maior bloco reúne ${grande.length}, com correlação média de ${fatos.media}.`};
  }
  function par(m, i, j) {
    const r = m.matriz[i][j];
    return i === j ? `${m.termos[i]}: comparado com ele mesmo.` : `${m.termos[i]} e ${m.termos[j]}: correlação de ${soMenos(r / 100, 2)}, ${["quase nada em comum", "pouco em comum", "parte em comum", "muito em comum", "quase a mesma história"][faixa(r)]}.`;
  }

  /* ---------- conferência com a segunda fonte ---------- */
  function conferencia(t, d) {
    const x = d.conferencia, tx = t.conferencia;
    if (!x) return {titulo: tx.titulo, itens: [], falta: `${tx.sem} ${tx.falta}`};
    const f = (c) => ({semanas: num(c.semanas), quando: mesAno(tDe(c.maior_em)), ...Object.fromEntries(SEMANAS_COM_NUMERO.map((k) => [k, num(c[k], c[k] < 10 ? 2 : 1)]))});
    const {bitview, outras, de} = x.semanas_abaixo, iguais = String(bitview) === String(outras), datas = {de: mesAno(tDe(de)), lista: lista(bitview.map(String)), outra: lista(outras.map(String))};
    return {titulo: tx.titulo, falta: tx.falta, itens: [["Custo médio", preencher(tx.custo, f(x.custo))], ["Períodos abaixo do custo", preencher(iguais ? tx.periodos_iguais : tx.periodos_diferentes, datas)], ["Preço", preencher(tx.preco, f(x.preco))]]};
  }

  /* ---------- ficha ---------- */
  // A lista vale do começo do gráfico em diante: entra todo período que terminou depois dele.
  function periodos(f, r, fim, inicio) {
    const l = (r.periodos || []).map(([a, b, n]) => ({de: tDe(a), ate: tDe(b), dias: n, aberto: fim - tDe(b) <= FOLGA * DIA}));
    const fechados = l.filter((x) => !x.aberto), dias = fechados.map((x) => x.dias), longo = fechados.find((x) => x.dias === Math.max(...dias));
    return {lista: l, fatos: dias.length < 2 ? {} : {inicio, encerrados: dias.length, menor: num(Math.min(...dias)), maior: num(Math.max(...dias)), maior_de: mesAno(longo.de), maior_ate: mesAno(longo.ate)},
      tabela: l.length ? {titulo: `Períodos abaixo da linha (${l.length})`, colunas: ["De", "Até", "Dias"], linhas: l.map((x) => [dataBR(x.de), x.aberto ? (x.ate === fim ? "em curso" : `${dataBR(x.ate)}, em aberto`) : dataBR(x.ate), num(x.dias)]),
        nota: `Conta feita dia a dia, com os períodos que terminaram de ${inicio} em diante. Um período só se encerra depois de ${FOLGA} dias acima da linha; voltas mais curtas contam como o mesmo. São poucos casos, e eles não formam regra.`} : null};
  }

  function epocas(f, r, halvings) {
    const mostrar = (v) => formatar(f.formato, v);
    return {titulo: "Menor e maior de cada época", colunas: ["Entre halvings", "Menor", "Maior"],
      linhas: r.epocas.map(([de, menor, maior], i) => { const fim = halvings.find((h) => h > de); return [fim ? `${mesAno(tDe(de))} a ${mesAno(tDe(fim))}` : `desde ${mesAno(tDe(de))}`, mostrar(menor), mostrar(maior)]; }),
      nota: "Valores do dia. O mesmo número pode querer dizer coisas diferentes em épocas diferentes, porque o mercado mudou de tamanho."};
  }

  function parentes(t, d, id) {
    const l = t.familias.flatMap((x) => x.indicadores).filter((x) => x !== id).map((x) => [t.indicadores[x].termo, correlacao(d, id, x), x]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3);
    return {lista: l.map(([termo, r, x]) => ({id: x, termo, r: soMenos(r / 100, 2)})), texto: Math.abs(l[0][1]) < PARENTE ? "Nenhum chega a 0,80: este indicador acrescenta informação própria." : "Quanto mais perto de 1, mais os dois repetem a mesma informação."};
  }

  // O gráfico do indicador, com o preço embaixo, no formato de grafico.js. `curto` traz os últimos 12 meses, dia a dia.
  function grafico(t, d, id, per) {
    const f = t.indicadores[id], fim = tDe(d.ultimo_dia), ler = (v) => formatar(f.formato, v);
    const montar = (s, preco, diario) => {
      const precoEm = new Map(preco);
      return {
        nome: f.termo, cor: "--marca", serie: s, escala: f.escala, rotulo: (v) => noEixo(f.formato, v),
        ref: f.linha && {nome: `${noEixo(f.formato, f.linha[0])}: ${f.linha[1]}`, serie: [[s[0][0], f.linha[0]], [ultimo(s)[0], f.linha[0]]], cor: "--txt-2"},
        ...(per.lista.length && {nomeFaixa: f.faixa, corFaixa: "--faixa", corBorda: "--marca", faixas: per.lista.map((x) => ({de: x.de, ate: x.ate, ...(x.dias >= NOME_LONGO && {rotulo: quantosDias(x.dias), curto: num(x.dias)})}))}),
        marcos: d.halvings.map((h) => ({t: tDe(h)})), nomeMarcos: "Halving",
        sub: {nome: "Bitcoin em dólares (escala log)", serie: preco, cor: "--txt-2", log: true, rotulo: (v) => num(v)},
        descricao: `${f.termo} de ${dataBR(s[0][0])} a ${dataBR(ultimo(s)[0])}, ${diario ? "dia a dia" : "semana a semana"}, com o preço do Bitcoin embaixo. Último valor: ${ler(ultimo(s)[1])}.`,
        leitura(x) {
          const q = C.perto(s, x), p = per.lista.find((e) => q[0] >= e.de && q[0] <= e.ate);
          return {titulo: dataBR(q[0]), linhas: [[f.termo, ler(q[1])], ["Bitcoin", dolares(precoEm.get(q[0]))]], nota: p ? `Dentro de um período de ${quantosDias(p.dias)} abaixo da linha${p.aberto ? ", ainda aberto" : ""}.` : ""};
        }};
    };
    const g = montar(semanal(d, id), semanal(d, PRECO), false);
    return {...g, janelas: [[1, "12 meses", montar(serie(d.diario, id), serie(d.diario, PRECO), true)], [5, "5 anos"], [0, "Tudo"]], fim};
  }

  function ficha(t, base, d, id) {
    const f = t.indicadores[id], r = d.indicadores[id], fim = tDe(d.ultimo_dia), per = periodos(f, r, fim, ano(tDe(d.semanal.de))), p = f.pesquisa, m = margem(d);
    // só o custo médio e o preço têm segunda fonte: a ressalva vale para o indicador que sai dos dois
    const perto = ["mvrv", "nupl"].includes(id) && Math.abs(d.indicadores.mvrv.valor - 1) * 100 < m;
    return {id, nome: f.nome, termo: f.termo, pergunta: f.pergunta, valor: formatar(f.formato, r.valor), quando: dataBR(fim), lugar: lugar(r) + ".", vez: vez(r),
      ressalva: perto ? `O preço está a menos de ${num(m, 1)}% do custo médio. As duas fontes de preço já diferiram mais do que isso, então não dá para dizer com segurança de que lado do empate ele está.` : "",
      grafico: grafico(t, d, id, per), comoLer: f.como_ler, naoDiz: preencher(f.nao_diz, per.fatos), regra: f.regra,
      pesquisa: {nivel: p.nivel ? `Nível ${p.nivel} (${base.niveis[p.nivel]})` : "Não se aplica", texto: p.texto || t.sem_estudo, refs: (p.refs || []).map((x) => t.refs[x])},
      parentes: parentes(t, d, id), rapida: f.rapida, tabelas: [per.tabela, epocas(f, r, d.halvings)].filter(Boolean),
      fonte: `Série diária do Bitview até ${dataBR(fim)}, em UTC. A posição compara o valor com todos os dias desde ${dataBR(tDe(r.desde))}. No gráfico, “12 meses” traz um ponto por dia; as outras janelas, um por semana${f.escala === "log" ? ", em escala logarítmica" : ""}.`};
  }

  /* ---------- busca ---------- */
  const semAcento = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  // palavras que as pessoas digitam e que não aparecem nas fichas
  const SINONIMOS = {barato: "caro", barata: "caro", cara: "caro", minerador: "mineracao", mineradores: "mineracao", minerar: "mineracao", velhas: "antigas", maximo: "topo", ganho: "lucro", ganhos: "lucro", perda: "prejuizo"};
  const VAZIAS = new Set("que quem como para com uma dos das por nao esta estao tem mais".split(" "));
  function achar(t, consulta, quantos = 6) {
    const ids = t.familias.flatMap((x) => x.indicadores), primeiros = new Set(t.familias.map((x) => x.indicadores[0]));
    const textos = ids.map((id) => { const f = t.indicadores[id]; return [semAcento(`${f.nome} ${f.termo}`), semAcento(`${f.busca} ${f.pergunta}`)]; });
    const palavras = semAcento(consulta).split(/[^a-z0-9]+/).filter((x) => x.length > 1 && !VAZIAS.has(x)).map((x) => SINONIMOS[x] || x);
    return ids.map((id, i) => {
      let nota = 0;
      for (const p of palavras) {
        const em = textos.filter((x) => x[0].includes(p) || x[1].includes(p)).length, [noNome, noResto] = textos[i].map((x) => x.includes(p));
        if (noNome || noResto) nota += Math.log((ids.length + 1) / em) * (noNome ? 1.4 : 1);   // palavra rara vale mais; no nome, também
      }
      return [id, nota && nota + (primeiros.has(id) ? 0.15 : 0), i];
    }).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, quantos).map((x) => x[0]);
  }

  function montar(t, base, d) {
    const falta = t.familias.flatMap((x) => x.indicadores).filter((id) => !d.indicadores || !d.indicadores[id]);
    if (falta.length) return {falta: `sem dado de ${lista(falta.map((id) => t.indicadores[id].termo))}`};
    return {dia: dataBR(tDe(d.ultimo_dia)), fonte: d.fonte, niveis: niveis(t, d), familias: familias(t, d), mapa: mapa(t, d), conferencia: conferencia(t, d), ficha: (id) => ficha(t, base, d, id), achar: (q) => achar(t, q),
      nomes: Object.fromEntries(Object.entries(t.indicadores).map(([id, f]) => [id, [f.nome, f.termo]]))};
  }

  const api = {montar, niveis, familias, mapa, par, faixa, conferencia, ficha, achar, preencher, formatar, noEixo, lugar, vez, semanal, serie, ano};
  if (emNode) module.exports = api; else raiz.ContasDoTerminal = api;
})(this);
