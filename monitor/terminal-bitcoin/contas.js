/* Contas e textos do Terminal de estudo do Bitcoin: recebe textos.json (fichas) e terminal.json (dados) e devolve, prontos para
   a tela, a escada de preços, as famílias, o mapa de correlação, a conferência e cada ficha com o seu gráfico.
   Sem DOM e sem rede: pagina.js escreve e desenha, e tests/terminal.test.js confere. */
(function (raiz) {
  "use strict";
  const emNode = typeof module !== "undefined" && module.exports;
  const C = emNode ? require("../por-mercado/calculos.js") : raiz.ContasPorMercado;
  const K = emNode ? require("../por-mercado/cartoes.js") : raiz.CartoesPorMercado;
  const {DIA, tDe, ultimo, ano} = C, {num, soMenos, dataBR, mesAno, lista} = K;
  const PRECO = "preco", FOLGA = 91, NOME_LONGO = 100, SEGUNDA_FONTE_VELHA = 21, SEMANAS_COM_NUMERO = ["mediana", "maior"];

  /* ---------- números por extenso ---------- */
  const solto = (v, casas) => v.toLocaleString("pt-BR", {maximumFractionDigits: casas}).replace("-", "−");
  const dolares = (v) => "US$\u00a0" + num(v, v < 100 ? 2 : 0);
  // formatos: "2" = duas casas; "%" = já em %, sem casas; "%2" = parte de 1, em % com duas casas
  const formatar = (f, v) => f === "%" ? soMenos(v) + "%" : f === "%2" ? soMenos(100 * v, 2) + "%" : soMenos(v, +f);
  const noEixo = (f, v) => f === "%" ? solto(v, 0) + "%" : f === "%2" ? solto(100 * v, 3) + "%" : solto(v, 5);
  // parte dos dias, em %: 0 e 100 só quando são exatos, para um quase recorde não se passar por recorde
  const parte = (x) => x <= 0 || x >= 100 ? num(x) : num(Math.min(99.9, Math.max(0.1, x)), x < 1 || x > 99 ? 1 : 0);
  const quantosDias = (n) => `${num(n)} ${n === 1 ? "dia" : "dias"}`, plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const quanto = (x) => num(x + 1e-9, Math.round(x * 10) < 100 ? 1 : 0);   // tamanho de uma diferença, em %: uma casa só abaixo de 10 (o 1e-9 desfaz o erro de 7,35 guardado como 7,3499…)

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
  const doLado = (r, x) => parte(r.posicao <= 50 ? 100 - x : x);
  function lugar(r) {
    const desde = r.desde.endsWith("-01-01") ? r.desde.slice(0, 4) : mesAno(tDe(r.desde));
    if (r.extremo) return `Este indicador está no ${r.extremo} nível desde ${desde}`;
    return `Este indicador esteve mais ${r.posicao <= 50 ? "alto" : "baixo"} em ${doLado(r, r.posicao)}% dos dias desde ${desde}`;
  }
  // Desde quando o nível é este e quando tinha sido antes. As pausas são os dias fora dele, de até 91 seguidos.
  function vez(r, fim) {
    const tao = r.posicao <= 50 ? "baixo" : "alto", {desde, dias, antes} = r.nivel, durou = (fim - tDe(desde)) / DIA + 1;
    if (durou === 1) return antes ? `A última vez em um nível tão ${tao} tinha sido em ${dataBR(tDe(antes))}.` : `O nível nunca tinha sido tão ${tao}.`;
    return `Está em um nível tão ${tao} desde ${dataBR(tDe(desde))}${dias < durou ? ", com pausas" : ""}. Antes, ${antes ? `a última vez tinha sido em ${dataBR(tDe(antes))}` : "nunca tinha chegado a ele"}.`;
  }

  /* ---------- a resposta, em palavras, à pergunta da ficha ---------- */
  // Só o custo médio e o preço têm segunda fonte, e a margem entre elas vale para os dois indicadores que saem deles.
  const quaseNoEmpate = (d, id) => ["mvrv", "nupl"].includes(id) && Math.abs(d.indicadores.mvrv.valor - 1) * 100 < margem(d);
  function resposta(t, d, id) {
    const f = t.indicadores[id], r = d.indicadores[id], v = r.valor, x = f.resposta, linha = f.linha && f.linha[0];
    const dif = quanto(100 * Math.abs(linha === 1 ? v - 1 : v)), fatos = {valor: formatar(f.formato, v), inteiro: num(v), dif, modulo: num(Math.abs(v))};
    const mes = d.diario.valores[id].slice(0, -30).filter((q) => q !== null).at(-1), mudou = formatar(f.formato, v) === formatar(f.formato, mes) ? "parado" : v > mes ? "subiu" : "caiu";
    const qual = x.sempre ? "sempre" : x.subiu ? mudou : x.menos ? (r.posicao <= 50 ? "menos" : "mais") : x.meio ? (r.posicao < 25 ? "baixo" : r.posicao > 75 ? "alto" : "meio") : x.igual && quaseNoEmpate(d, id) ? "igual" : v < linha ? "abaixo" : "acima";
    return x.abaixo && dif === "0,0" ? t.empate : preencher(x[qual], fatos);
  }

  /* ---------- a escada de preços ---------- */
  // Diferença menor que a que as duas fontes de preço costumam ter entre si não diz de que lado o preço está.
  const margem = (d) => d.conferencia ? d.conferencia.preco.em_95 : 0;
  function niveis(t, d) {
    const m = margem(d), quando = dataBR(tDe(d.ultimo_dia));
    const refs = Object.entries(t.niveis.nomes).map(([id, nome]) => {
      const {valor, em} = d.niveis[id], dif = (d.preco / valor - 1) * 100, igual = Math.abs(dif) < m;
      return {id, nome: em ? `${nome}, em ${dataBR(tDe(em))}` : nome, valor, dolares: dolares(valor), dif, lado: igual ? "igual" : dif < 0 ? "abaixo" : "acima",
        texto: igual ? "quase igual" : `${quanto(Math.abs(dif))}% ${dif < 0 ? "abaixo" : "acima"}`};
    });
    const conta = (lado) => refs.filter((r) => r.lado === lado).length, [abaixo, acima, igual] = ["abaixo", "acima", "igual"].map(conta);
    // aqui o ponto de vista é o da referência: preço abaixo dela é ela acima do preço
    const partes = [abaixo && plural(abaixo, "está acima do preço", "estão acima do preço"), acima && plural(acima, "está abaixo", "estão abaixo"), igual && plural(igual, "tem quase o mesmo valor", "têm quase o mesmo valor")].filter(Boolean);
    return {titulo: t.niveis.titulo, preco: d.preco, precoDolares: dolares(d.preco), quando,
      frase: `Em ${quando}, o Bitcoin fechou em ${dolares(d.preco)}. Das ${refs.length} referências da lista, ${lista(partes)}.`,
      nota: preencher([t.niveis.nota, ...(igual ? [t.niveis.quase] : []), t.niveis.limite], {margem: num(m, 1)}),
      linhas: [...refs, {id: PRECO, nome: "Bitcoin", valor: d.preco, dolares: dolares(d.preco)}].sort((a, b) => b.valor - a.valor)};
  }

  /* ---------- famílias ---------- */
  // o nível de evidência nunca aparece sem o significado; aqui, em forma curta
  const NIVEL_CURTO = {A: "Nível A (revisão de estudos)", B: "Nível B (estudo revisado por pares)", C: "Nível C (especialista, sem dados citados)", D: "Nível D (opinião)", controverso: "Nível controverso (evidências em conflito)", null: "Nível não se aplica"};
  function linha(t, d, id) {
    const f = t.indicadores[id], r = d.indicadores[id];
    return {id, nome: f.nome, termo: f.termo, valor: formatar(f.formato, r.valor), posicao: r.posicao, antes: r.posicao_30d, resposta: resposta(t, d, id), lugar: lugar(r) + ".",
      detalhes: [r.extremo ? "" : `Há 30 dias, eram ${doLado(r, r.posicao_30d)}%.`, f.pesquisa.achado ? `${NIVEL_CURTO[f.pesquisa.nivel]}: ${f.pesquisa.achado}.` : ""].filter(Boolean)};
  }
  function modos(t, d) {
    const ids = Object.keys(t.indicadores), [, menor, maior] = d.indicadores.mvrv.epocas.reduce((a, e) => ["", Math.min(a[1], e[1]), Math.max(a[2], e[2])]), v = (x) => formatar(t.indicadores.mvrv.formato, x);
    const fatos = {n: ids.length, primeiro: t.indicadores[t.familias[0].indicadores[0]].nome, sem: ids.filter((id) => t.indicadores[id].pesquisa.nivel === "C").length, nivel_c: NIVEL_CURTO.C,
      mvrv: v(d.indicadores.mvrv.valor), mvrv_menor: v(menor), mvrv_maior: v(maior)};
    return Object.fromEntries(Object.entries(t.modos).map(([k, x]) => [k, preencher(x, fatos)]));
  }
  const familias = (t, d) => t.familias.map(({pergunta, indicadores: [primeiro, ...outros]}) => {
    const n = outros.length, repetem = n && outros.reduce((s, id) => s + Math.abs(correlacao(d, primeiro, id)), 0) / n >= 70;
    return {pergunta, linhas: [primeiro, ...outros].map((id) => linha(t, d, id)), outras: !n ? "" : `Mais ${n}` + (repetem ? `, que ${n === 1 ? "repete" : "repetem"} boa parte deste` : " nesta família")};
  });

  /* ---------- mapa de correlação ---------- */
  const correlacao = (d, a, b) => d.correlacao.matriz[d.correlacao.ordem.indexOf(a)][d.correlacao.ordem.indexOf(b)];
  const faixa = (r) => [30, 50, 70, 90].filter((l) => Math.abs(r) >= l).length;
  const REPETE = ["os dois quase não têm nada em comum.", "os dois têm pouco em comum.", "os dois repetem uma parte.", "os dois repetem boa parte, mas não tudo.", "os dois contam quase a mesma história."];
  function mapa(t, d) {
    const c = d.correlacao, q = d.no_quarto_mais_baixo, ordem = t.familias.flatMap((x) => x.indicadores), n = ordem.length, grande = t.familias[0].indicadores;
    const pares = grande.flatMap((a, i) => grande.slice(0, i).map((b) => Math.abs(correlacao(d, a, b)))), cortes = Object.keys(c.outros_cortes).map(Number), grupos = [...Object.values(c.outros_cortes), c.grupos.length];
    const comecos = [...new Set(Object.values(c.outros_comecos))], encolheu = ordem.filter((id) => { const m = d.indicadores[id].epocas.map((e) => e[2]), u = m.pop(); return m.every((x) => u < x); }).length;
    const fatos = {n, de: mesAno(tDe(c.de)), bloco: grande.length, media: num(pares.reduce((s, x) => s + x, 0) / pares.length / 100, 2), muitos: q.muitos, acaso: num(q.acaso_pct, 2), vezes: num(q.semanas_pct),
      independentes: num(c.independentes, 1), semanas: num(c.semanas), de_dia: dataBR(tDe(c.de)), ate_dia: dataBR(tDe(c.ate)), componentes: c.componentes_90, corte: num(c.corte, 2), grupos: c.grupos.length,
      corte_min: num(Math.min(...cortes), 2), corte_max: num(Math.max(...cortes), 2), grupos_min: Math.min(...grupos), grupos_max: Math.max(...grupos), comecos: lista(comecos.map(String)), encolheu, hoje: `${q.hoje} dos ${q.total} ${q.hoje === 1 ? "está" : "estão"}`};
    const inteiro = c.grupos.some((g) => grande.every((id) => g.includes(id)));
    let i = 0;
    return {titulo: preencher(t.mapa.titulo, fatos), colunas: preencher(t.mapa.colunas, fatos), texto: preencher(t.mapa.texto, fatos), soma: {numero: `Cerca de ${num(c.independentes)}`, texto: preencher(t.mapa.soma, fatos)}, quarto: preencher(t.mapa.quarto, fatos),
      dividiu: inteiro ? "" : t.mapa.dividiu, regra: [t.mapa.regra, t.mapa.formula, t.mapa.grupos, t.mapa.limite].map((x) => preencher(x, fatos)),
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
    const f = (c) => ({semanas: num(c.semanas), ate: dataBR(tDe(c.ate)), quando: mesAno(tDe(c.maior_em)), ...Object.fromEntries(SEMANAS_COM_NUMERO.map((k) => [k, num(c[k], c[k] < 10 ? 2 : 1)]))});
    const {bitview, outras, de} = x.semanas_abaixo, iguais = String(bitview) === String(outras), datas = {de: mesAno(tDe(de)), lista: lista(bitview.map(String)), outra: lista(outras.map(String))};
    const velha = [x.custo, x.preco].map((c) => tDe(c.ate)).sort((a, b) => a - b)[0], parou = tDe(d.ultimo_dia) - velha > SEGUNDA_FONTE_VELHA * DIA;
    return {titulo: tx.titulo, falta: tx.falta, parou: parou ? preencher(tx.parou, {ate: dataBR(velha)}) : "", itens: [["Custo médio", preencher(tx.custo, f(x.custo))], ["Períodos abaixo do custo", preencher(iguais ? tx.periodos_iguais : tx.periodos_diferentes, datas)], ["Preço", preencher(tx.preco, f(x.preco))]]};
  }

  /* ---------- ficha ---------- */
  // A lista vale do começo do gráfico em diante: entra todo período que terminou depois dele.
  function periodos(f, r, fim, inicio) {
    const l = (r.periodos || []).map(([a, b, n, abaixo]) => ({de: tDe(a), ate: tDe(b), dias: n, abaixo, aberto: fim - tDe(b) <= FOLGA * DIA}));
    const fechados = l.filter((x) => !x.aberto), dias = fechados.map((x) => x.dias), baixos = fechados.map((x) => x.abaixo), longo = fechados.find((x) => x.dias === Math.max(...dias));
    return {lista: l, fatos: dias.length < 2 ? {} : {inicio, encerrados: dias.length, menor: num(Math.min(...dias)), maior: num(Math.max(...dias)), menos_abaixo: num(Math.min(...baixos)), mais_abaixo: num(Math.max(...baixos)), maior_de: mesAno(longo.de), maior_ate: mesAno(longo.ate), maior_abaixo: num(longo.abaixo)},
      tabela: l.length ? {titulo: `Períodos abaixo da linha (${l.length})`, colunas: ["De", "Até", "Duração", "Abaixo"], linhas: l.map((x) => [dataBR(x.de), x.aberto ? (x.ate === fim ? "em curso" : `${dataBR(x.ate)}, em aberto`) : dataBR(x.ate), num(x.dias), num(x.abaixo)]),
        nota: `Em dias. “Duração” vai do primeiro ao último dia abaixo da linha, com as pausas, e “Abaixo” conta só os dias abaixo dela. Uma pausa de até ${FOLGA} dias acima da linha não encerra o período. Entram os que terminaram de ${inicio} em diante. São poucos casos, e eles não formam regra.`} : null};
  }

  function epocas(f, r, halvings) {
    const mostrar = (v) => formatar(f.formato, v);
    return {titulo: "Menor e maior de cada época", colunas: ["Entre halvings", "Menor", "Maior"],
      linhas: r.epocas.map(([de, menor, maior], i) => { const fim = halvings.find((h) => h > de); return [fim ? `${mesAno(tDe(de))} a ${mesAno(tDe(fim))}` : `desde ${mesAno(tDe(de))}`, mostrar(menor), mostrar(maior)]; }),
      nota: "O menor e o maior resultado da conta desta ficha em cada época. O mesmo número pode querer dizer coisas diferentes em épocas diferentes, porque o mercado mudou de tamanho."};
  }

  function parentes(t, d, id) {
    const l = t.familias.flatMap((x) => x.indicadores).filter((x) => x !== id).map((x) => [t.indicadores[x].termo, correlacao(d, id, x), x]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3);
    return {lista: l.map(([termo, r, x]) => ({id: x, termo, r: soMenos(r / 100, 2)})), texto: `${l[0][0]} é o mais parecido: ${REPETE[faixa(l[0][1])]}`};
  }
  // O caminho das fichas: da primeira de cada família para a pergunta seguinte; das outras, para a vizinha. No fim, o mapa.
  function seguinte(t, id) {
    const k = t.familias.findIndex((x) => x.indicadores.includes(id)), l = t.familias[k].indicadores, i = l.indexOf(id), f = t.familias[k + 1];
    if (i > 0 && l[i + 1]) return {id: l[i + 1], texto: `Próximo nesta família: ${t.indicadores[l[i + 1]].nome}`};
    return f ? {id: f.indicadores[0], texto: `Próxima pergunta (${k + 2} de ${t.familias.length}): ${f.pergunta}`} : {id: "", texto: "Fim das perguntas. Veja o que se repete entre os indicadores"};
  }

  // O gráfico do indicador, com o preço embaixo, no formato de grafico.js. `curto` traz os últimos 12 meses, dia a dia.
  function grafico(t, d, id, per) {
    const f = t.indicadores[id], fim = tDe(d.ultimo_dia), ler = (v) => formatar(f.formato, v);
    const comNumero = new Set(per.lista.filter((x) => x.dias >= NOME_LONGO).sort((a, b) => b.dias - a.dias).slice(0, 5));   // mais que isso não cabe no celular
    const montar = (s, preco, diario) => {
      const precoEm = new Map(preco);
      return {
        nome: f.termo, cor: "--marca", serie: s, escala: f.escala, rotulo: (v) => noEixo(f.formato, v),
        ref: f.linha && {nome: `${noEixo(f.formato, f.linha[0])}: ${f.linha[1]}`, serie: [[s[0][0], f.linha[0]], [ultimo(s)[0], f.linha[0]]], cor: "--txt-2"},
        ...(per.lista.length && {nomeFaixa: f.faixa, corFaixa: "--faixa", corBorda: "--marca", faixas: per.lista.map((x) => ({de: x.de, ate: x.ate, ...(comNumero.has(x) && {rotulo: quantosDias(x.dias), curto: num(x.dias)})}))}),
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
    return {id, nome: f.nome, termo: f.termo, pergunta: f.pergunta, valor: formatar(f.formato, r.valor), quando: dataBR(fim), resposta: resposta(t, d, id), lugar: lugar(r) + ".", vez: vez(r, fim),
      ressalva: quaseNoEmpate(d, id) ? `O preço está a menos de ${num(m, 1)}% do custo médio. As duas fontes de preço já diferiram mais do que isso, então não dá para dizer com segurança de que lado do empate ele está.` : "",
      grafico: grafico(t, d, id, per), notaGrafico: `${per.lista.some((x) => x.dias >= NOME_LONGO) ? "O número no alto é a duração dos períodos mais longos, em dias. " : ""}${t.halving}`, comoLer: f.como_ler, naoDiz: preencher(f.nao_diz, per.fatos), regra: f.regra,
      pesquisa: {nivel: p.nivel ? `Nível ${p.nivel} (${base.niveis[p.nivel]})` : "Não se aplica", texto: p.texto || t.sem_estudo, refs: (p.refs || []).map((x) => t.refs[x])},
      parentes: parentes(t, d, id), seguinte: seguinte(t, id), rapida: f.rapida, tabelas: [per.tabela, epocas(f, r, d.halvings)].filter(Boolean),
      fonte: `Série diária do Bitview até ${dataBR(fim)}, em UTC. A posição compara o valor com todos os dias desde ${dataBR(tDe(r.desde))}. “Com pausas” quer dizer que ele saiu do nível de hoje por até ${FOLGA} dias seguidos e voltou. No gráfico, “12 meses” traz um ponto por dia; as outras janelas, um por semana${f.escala === "log" ? ", em escala logarítmica" : ""}.`};
  }

  /* ---------- busca ---------- */
  const semAcento = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  // palavras que as pessoas digitam e que não aparecem nas fichas
  const SINONIMOS = {barato: "caro", barata: "caro", cara: "caro", minerador: "mineracao", mineradores: "mineracao", minerar: "mineracao", velhas: "antigas", maximo: "topo", ganho: "lucro", ganhos: "lucro", perda: "prejuizo"};
  const VAZIAS = new Set("que quem como para com uma dos das por nao esta estao tem mais".split(" "));
  function achar(t, consulta, quantos = 6) {
    const niveis = {...(t.referencias || {}).fichas, ...(t.mineracao || {}).fichas}, ids = [...t.familias.flatMap((x) => x.indicadores), ...Object.keys(niveis)], primeiros = new Set(t.familias.map((x) => x.indicadores[0]));
    const textos = ids.map((id) => { const f = t.indicadores[id] || niveis[id]; return [semAcento(`${f.nome} ${f.termo}`), semAcento(`${f.busca} ${f.pergunta}`)]; });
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
    return {dia: dataBR(tDe(d.ultimo_dia)), fonte: d.fonte, niveis: niveis(t, d), modos: modos(t, d), familias: familias(t, d), mapa: mapa(t, d), conferencia: conferencia(t, d), ficha: (id) => ficha(t, base, d, id), achar: (q) => achar(t, q),
      nomes: Object.fromEntries(Object.entries(t.indicadores).map(([id, f]) => [id, [f.nome, f.termo]]))};
  }

  const api = {montar, niveis, familias, modos, resposta, seguinte, mapa, par, faixa, conferencia, ficha, achar, preencher, formatar, noEixo, lugar, vez, semanal, serie, ano};
  if (emNode) module.exports = api; else raiz.ContasDoTerminal = api;
})(this);
