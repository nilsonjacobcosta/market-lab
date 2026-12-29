/* Sala Preço e custos: gráfico com as linhas, tabela de níveis, relógio do ciclo e quedas sobrepostas. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado, {DIA, tDe, marcasLog} = raiz.ContasPorMercado, {num, dataBR} = raiz.CartoesPorMercado, {serie, semanal} = raiz.ContasDoTerminal, {criar, em} = raiz.LinhasDoTerminal;
  const dol = (v) => "US$\u00a0" + num(v, v < 100 ? 2 : 0), curtoDol = (v) => v >= 1000 ? num(v / 1000, v < 10000 && v % 1000 ? 1 : 0) + " mil" : num(v);
  const LINHAS = [   // ordem dos botões; grupo dá a cor, traço diferencia dentro do grupo
    ["mvrv", "Custos", "Custo de todos", "Todos", "--l1", ""], ["sth_mvrv", "Custos", "Compra recente", "Recente", "--l1", "7 4"], ["lth_mvrv", "Custos", "Quem guarda", "Guarda", "--l1", "2 3"], ["tmm", "Custos", "Mais ativas", "Ativas", "--l1", "10 3 2 3"],
    ["p200w", "Médias", "200 semanas", "200 sem.", "--l2", ""], ["p50w", "Médias", "50 semanas", "50 sem.", "--l2", "7 4"], ["p200d", "Médias", "200 dias", "200 dias", "--l2", "2 3"],
    ["cvdd", "Modelos", "CVDD", "CVDD", "--l3", ""], ["balanced", "Modelos", "Balanced", "Balanced", "--l3", "7 4"], ["delta", "Modelos", "Delta", "Delta", "--l3", "2 3"], ["vaulted", "Modelos", "Vaulted", "Vaulted", "--l3", "10 3 2 3"]];
  const NA_TABELA = ["vaulted", "p200w", "tmm", "sth_mvrv", "cvdd", "mvrv", "lth_mvrv", "balanced", "delta", "p200d"];

  const FOLGA = 91, NUMEROS = ["Nenhum", "Um", "Dois", "Três", "Quatro", "Cinco", "Seis"];
  const lista = (x) => x.join(", ").replace(/, ([^,]*)$/, " e $1"), dias = (n) => `${num(n)} ${n === 1 ? "dia" : "dias"}`;

  // Tudo o que a sala mostra. Devolve null com um arquivo de antes das linhas de referência.
  function montar(t, base, d) {
    if (!d.referencias || !d.ciclos) return null;
    const ref = d.referencias, fichas = t.referencias.fichas, preco = semanal(d, "preco"), precoDia = serie(d.diario, "preco"), fim = tDe(d.ultimo_dia);
    const dividir = (a, b) => { const m = new Map(b); return a.filter((q) => m.get(q[0])).map((q) => [q[0], q[1] / m.get(q[0])]); };
    // as linhas que têm indicador saem dele: preço ÷ razão
    const series = Object.fromEntries(LINHAS.map(([id]) => [id, ref.semanal.valores[id] ? [semanal(ref, id), serie(ref.diario, id)] : [dividir(preco, semanal(d, id)), dividir(precoDia, serie(d.diario, id))]]));
    const margem = d.conferencia ? d.conferencia.preco.em_95 : 0;
    const linhas = NA_TABELA.map((id) => {
      const x = ref.linhas[id], f = fichas[id], dif = (d.preco / x.valor - 1) * 100, quase = Math.abs(dif) < margem, pior = (1 - x.menor) * 100;
      return {id, nome: f ? f.nome : t.niveis.nomes[id], termo: f ? f.termo : t.referencias.termos[id], valor: x.valor, dif, quase, texto: quase ? "quase igual" : `${num(Math.abs(dif), Math.abs(dif) < 10 ? 1 : 0)}% ${dif < 0 ? "abaixo" : "acima"}`,
        oque: f ? f.oque : t.referencias.oque[id], abaixo: x.abaixo, dias: x.dias, desde: x.desde, parte: x.abaixo / x.dias * 100, pior: x.abaixo ? `${pior < 1 ? "menos de 1" : num(pior, 0)}% em ${dataBR(tDe(x.menor_em))}` : "nunca ficou abaixo", periodos: x.periodos};
    });
    const acima = linhas.filter((x) => !x.quase && x.dif < 0).length, abaixo = linhas.filter((x) => !x.quase && x.dif > 0).length, iguais = linhas.length - acima - abaixo;
    const ciclos = d.ciclos.slice(-4).map((c) => ({...c, t: tDe(c.topo), id: c.topo.slice(0, 4)})), hoje = Math.round((fim - ciclos.at(-1).t) / DIA);
    return {sala: "preco", preco, precoDia, series, fim, linhas: [...linhas, {preco: true, valor: d.preco}].sort((a, b) => b.valor - a.valor), hoje, ciclos, fichas, base, sem: t.referencias.sem_estudo, halving: t.halving, refs: t.refs, origens: t.referencias.origens, quedas: semanal(d, "drawdown"), halvings: d.halvings, valor: (id) => ref.linhas[id].valor,
      frase: `Em ${dataBR(fim)}, o Bitcoin fechou em ${dol(d.preco)}. Dos ${linhas.length} níveis acompanhados, ${acima} ${acima === 1 ? "está" : "estão"} acima do preço, ${abaixo} abaixo${iguais ? ` e ${iguais} quase no mesmo valor` : ""}.`};
  }
  const porcento = (x) => x > 0 && x < 0.05 ? "menos de 0,1%" : `${num(x, x < 10 && x > 0 ? 1 : 0)}%`;
  const chaves = () => [...new Set(LINHAS.map((x) => x[1]))].map((g) => `<div role="group" aria-label="${g}"><span>${g}</span>${LINHAS.filter((x) => x[1] === g).map(([id, , nome, , cor, traco]) => `<button type="button" data-linha="${id}"><svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke="var(${cor})" stroke-width="2.4" stroke-dasharray="${traco}"/></svg>${esc(nome)}</button>`).join("")}</div>`).join("");

  /* ---------- gráfico ---------- */
  function ligarGrafico(host, r, estado) {
    const marcasAno = (a, b, w) => { const anos = (b - a) / (365.25 * DIA), l = []; if (anos < 1.6) { const x = new Date(a); for (let m = x.getUTCMonth() + 1; ; m += w < 420 ? 3 : 2) { const v = Date.UTC(x.getUTCFullYear(), m, 1); if (v > b) break; l.push(v); } return l; }
      const p = [1, 2, 3, 5].find((k) => anos / k <= w / 52) || 5; for (let y = new Date(a).getUTCFullYear() + 1; Date.UTC(y, 0, 1) <= b; y++) if (y % p === 0 || p === 1) l.push(Date.UTC(y, 0, 1)); return l; };
    const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    const lineares = (a, b) => { const p = [1e3, 2e3, 5e3, 1e4, 2e4, 25e3, 5e4].find((k) => (b - a) / k <= 8) || 5e4, l = []; for (let v = Math.ceil(a / p) * p; v <= b; v += p) l.push(v); return l; };
    return criar(host, () => {
      const curto = estado.anos === 1, de = estado.anos ? r.fim - estado.anos * 365.25 * DIA : r.preco[0][0], ligadas = LINHAS.filter(([id]) => estado.linhas().includes(id));
      return {x: {de, ate: r.fim, marcas: marcasAno, fmt: (v) => { const x = new Date(v); return curto ? MES[x.getUTCMonth()] + (x.getUTCMonth() < 2 ? "/" + String(x.getUTCFullYear()).slice(2) : "") : String(x.getUTCFullYear()); }},
        y: {log: estado.log, fmt: curtoDol, marcas: (a, b) => estado.log ? (b / a > 4 ? marcasLog(a, b, 7) : lineares(a, b)) : lineares(a, b)},
        marcos: r.halvings.map((h) => ({x: tDe(h), nome: estado.anos === 1 ? "" : "halving"})),
        linhas: [...ligadas.map(([id, , nome, c, cor, traco]) => { const s = r.series[id][curto ? 1 : 0]; return {id, nome, curto: c, cor, traco, pts: estado.fixo ? [[Math.max(de, s[0][0]), r.valor(id)], [r.fim, r.valor(id)]] : s}; }),
          {id: "preco", nome: "Bitcoin", curto: "Bitcoin", cor: "--txt", largura: 2.4, pts: curto ? r.precoDia : r.preco}],
        guia: curto ? r.precoDia : r.preco,
        ler: (x, l) => ({titulo: dataBR(Math.round(x / DIA) * DIA), linhas: l.map(([q, v]) => [q.nome, dol(v)])})};
    }, (op) => `Preço do Bitcoin em dólares de ${dataBR(op.x.de)} a ${dataBR(op.x.ate)}, com ${op.linhas.length - 1} linhas de referência. Use as setas para ler.`);
  }

  /* ---------- tabela de níveis ---------- */
  // A linha inteira abre a ficha com o toque; para teclado e leitor de tela, o botão é o nome do nível.
  const tabela = (r) => `<div class="tab-niveis" role="table" aria-label="Níveis, do mais alto ao mais baixo"><div class="cab" role="row"><span role="columnheader">Nível</span><span role="columnheader">Valor</span><span role="columnheader">O preço está</span><span role="columnheader" class="so-av">O que é</span><span role="columnheader">Dias com o preço abaixo, desde 2012</span><span role="columnheader" class="so-av">Maior distância abaixo</span></div>
    ${r.linhas.map((l) => l.preco ? `<div class="lin-nivel aqui" role="row"><span role="cell"><b>Bitcoin</b></span><span role="cell" class="n">${dol(l.valor)}</span></div>`
      : `<div class="lin-nivel" role="row" data-ficha="${l.id}"><span role="cell"><button type="button" data-ficha="${l.id}">${esc(l.nome)}</button><small class="termo">${esc(l.termo)}</small></span><span role="cell" class="n">${dol(l.valor)}</span><span role="cell" class="n">${esc(l.texto)}</span><span role="cell" class="so-av oque">${esc(l.oque)}</span><span role="cell" class="frac"><i style="width:${l.parte.toFixed(1)}%"></i><em>${num(l.abaixo)} (${porcento(l.parte)})</em></span><span role="cell" class="so-av n">${esc(l.pior)}</span></div>`).join("")}</div><p class="nota so-texto">Contagem com os fechamentos diários desde 01/01/2012, sobre os dias em que o nível existe. ${r.linhas.filter((l) => l.desde > "2012-01-01").map((l) => `${esc(l.nome)}: desde ${dataBR(tDe(l.desde))}.`).join(" ")}</p>`;

  /* ---------- relógio do ciclo ---------- */
  function relogio(r) {
    const atual = r.ciclos.at(-1), ant = r.ciclos.slice(0, -1), max = Math.max(r.hoje, ...r.ciclos.map((c) => c.volta || 0)) * 1.05, p = (x) => (x / max * 100).toFixed(2) + "%";
    const linha = (c) => `<li><span class="q">Topo em ${dataBR(c.t)}</span><span class="trilho" aria-hidden="true"><i class="a" style="width:${p(c.dias)}"></i><i class="b" style="left:${p(c.dias)};width:${p((c.volta || r.hoje) - c.dias)}"></i><u style="left:${p(c.dias)}"></u></span><span class="diz2">${c.volta ? `Menor fechamento no dia <b>${num(c.dias)}</b>, novo recorde no dia <b>${num(c.volta)}</b>.` : `Menor fechamento até agora no dia <b>${num(c.dias)}</b>. Hoje é o dia <b>${num(r.hoje)}</b>.`}</span></li>`;
    const comparar = ant.length ? `${ant.length === 1 ? "No ciclo anterior" : `Nos ${NUMEROS[ant.length].toLowerCase()} ciclos anteriores`}, o menor fechamento veio ${ant.length === 1 ? "no dia" : "nos dias"} ${lista(ant.map((c) => num(c.dias)))}. ` : "";
    return `<p class="grande"><strong>Dia ${num(r.hoje)}</strong> desde o topo de ${dataBR(atual.t)}.</p>
      <p>${comparar}${atual.volta ? `Neste, veio no dia ${num(atual.dias)}, e o preço já passou do topo no dia ${num(atual.volta)}.` : `Neste, o menor até agora veio no dia ${num(atual.dias)}.`} ${ant.length ? `${NUMEROS[ant.length] || num(ant.length)} ${ant.length === 1 ? "caso não forma" : "casos não formam"} regra` : "Um caso não forma regra"}${atual.volta ? "." : ", e nada garante que o menor deste já passou."}</p>
      <ul class="relogio" style="--hoje:${(r.hoje / max * 100).toFixed(2)}">${r.ciclos.map(linha).join("")}</ul>
      <p class="chave" aria-hidden="true"><span><i class="a"></i>do topo ao menor fechamento</span><span><i class="b"></i>depois do menor fechamento, até o novo recorde, se já houve</span><span><i class="h"></i>dia ${num(r.hoje)}</span></p>
      <p class="nota so-texto">Topo é o maior preço já visto que ficou mais de um ano sem ser superado.${r.ciclos.some((c) => c.menor === "2022-11-09") ? " Em 2022, dois fechamentos quase iguais, em 09/11 e 21/11, disputam o menor: por isso outros painéis mostram outro número de dias." : ""}</p>`;
  }

  /* ---------- quedas sobrepostas ---------- */
  function ligarQuedas(host, r) {
    const CORES = [["--c1", "2 3"], ["--c2", "7 4"], ["--c3", ""], ["--marca", ""]].slice(-r.ciclos.length), ult = r.ciclos.length - 1;
    const linhas = r.ciclos.map((c, i) => ({id: c.id, nome: `Topo de ${c.id}`, curto: c.id, cor: CORES[i][0], corTexto: i === ult ? "--l1" : i ? CORES[i][0] : "--c2", traco: CORES[i][1], largura: i === ult ? 3 : 1.7,
      pts: [[0, 0], ...r.quedas.map(([x, v]) => [(x - c.t) / DIA, v]).filter(([x]) => x > 0 && (!c.volta || x <= c.volta))]}));
    const ate = Math.ceil(Math.max(r.hoje, ...r.ciclos.map((c) => c.volta || 0)) / 10) * 10;
    return criar(host, () => ({x: {de: 0, ate, marcas: (a, b, w) => { const p = w < 420 ? 400 : 200, l = []; for (let v = 0; v <= b; v += p) l.push(v); return l; }, fmt: (v) => v ? `dia ${num(v)}` : "topo"}, y: {log: false, min: -92, max: 3, fmt: (v) => (v ? "−" + num(-v) : "0") + "%", marcas: () => [0, -20, -40, -60, -80]}, marcos: [{x: r.hoje, nome: ""}], linhas,
      ler: (x, l) => ({titulo: `Por volta do dia ${num(Math.round(x))} depois do topo`, linhas: l.map(([k, v]) => [k.nome, Math.round(v) ? `−${num(-v, 0)}%` : "0%"])})}), () => `Queda desde o topo, em ${r.ciclos.length} ciclos. ${fraseQuedas(r)} Use as setas para ler.`);
  }
  const queda = (c) => c.no_dia == null ? "" : `${num(-c.no_dia, 0)}% (${c.id})`;
  const fraseQuedas = (r) => { const ant = r.ciclos.slice(0, -1).map(queda).filter(Boolean); return `No dia ${num(r.hoje)}, o preço está ${num(-r.ciclos.at(-1).no_dia, 0)}% abaixo do maior preço já visto. ${ant.length ? `No mesmo dia, nos ciclos anteriores, estava ${lista(ant)}.` : ""}`; };

  /* ---------- ficha de uma linha de referência ---------- */
  function ficha(id, r) {
    const f = r.fichas[id], l = r.linhas.find((x) => x.id === id), [pts] = r.series[id], pq = f.pesquisa, per = l.periodos, fato = (t) => t.replace(/{(\w+)}/g, (_, k) => fatos[k]);
    const fatos = per.length ? {ficaram: l.abaixo === 1 ? "1 ficou" : `${num(l.abaixo)} ficaram`, abaixo: dias(l.abaixo), parte: porcento(l.parte), casos: per.length === 1 ? "1 período" : `${num(per.length)} períodos`, vespera: dataBR(tDe(per[0][0]) - DIA), maior: dias(Math.max(...per.map((x) => x[2])))} : {};
    const razao = (a, b) => { const m = new Map(b); return a.filter((q) => m.get(q[0])).map((q) => [q[0], q[1] / m.get(q[0])]); };
    const comNumero = new Set(per.filter((x) => x[2] >= 100).sort((a, b) => b[2] - a[2]).slice(0, 5));
    const faixas = per.map((x) => ({de: tDe(x[0]), ate: tDe(x[1]), ...(comNumero.has(x) && {rotulo: dias(x[2]), curto: num(x[2])})}));
    const g = {nome: "Bitcoin em dólares", cor: "--txt-2", serie: r.preco, escala: "log", rotulo: (v) => num(v, v < 10 ? 1 : 0), ref: {nome: f.termo, serie: pts, cor: "--marca"}, ...(faixas.length && {nomeFaixa: "Período abaixo da linha, com pausas", corFaixa: "--faixa", corBorda: "--marca", faixas}),
      marcos: r.halvings.map((h) => ({t: tDe(h)})), nomeMarcos: "Halving", sub: {nome: "Preço ÷ linha (1 = iguais)", serie: razao(r.preco, pts), cor: "--marca", log: true, zero: 1, rotulo: (v) => num(v, v < 1 ? 1 : 0)},
      descricao: `Preço do Bitcoin e ${f.termo}, de 2012 a ${dataBR(r.fim)}.`, janelas: [[5, "5 anos"], [0, "Tudo"]],
      leitura(x) { const q = raiz.ContasPorMercado.perto(r.preco, x), v = em(pts, q[0], true); return {titulo: dataBR(q[0]), linhas: v ? [["Bitcoin", dol(q[1])], [f.termo, dol(v)], ["Preço ÷ linha", num(q[1] / v, 2)]] : [["Bitcoin", dol(q[1])]], nota: ""}; }};
    const estudos = (pq.refs || []).map((k) => r.refs[k]).map((x) => `${esc(x.texto)}, <a href="https://doi.org/${esc(x.doi)}" rel="noopener">DOI ${esc(x.doi)}</a>`), origens = f.origens.map((k) => r.origens[k]).map((x) => `<a href="${esc(x.url)}" rel="noopener">${esc(x.texto)}</a>`);
    return {nome: f.nome, termo: f.termo, grafico: g, rapida: f.rapida, html: `<p class="pergunta">${esc(f.pergunta)}</p>
      <div class="agora"><strong>${dol(l.valor)}</strong><span>em ${dataBR(r.fim)}</span><p class="resposta">O preço está ${l.quase ? "quase igual a esta linha" : `${esc(l.texto)} desta linha`}.</p><p>${l.abaixo ? `Desde 2012, o preço fechou abaixo dela em ${num(l.abaixo)} dos ${dias(l.dias)}.` : `Desde 2012, o preço nunca fechou abaixo dela, em ${dias(l.dias)}.`}</p></div>
      <div class="txt"><p><b>O que é</b>${esc(f.oque)}</p><p><b>Como ler</b>${esc(f.como)}</p><p><b>O que não diz</b>${esc(fato(per.length ? f.nao.ja : f.nao.nunca))}</p></div><div><div class="grafico"></div><p class="nota">${per.length ? `A faixa junta voltas de até ${FOLGA} dias acima da linha.${comNumero.size ? " O número no alto é a duração, em dias, com as pausas." : ""} ` : ""}${esc(r.halving)}</p></div>
      <div class="pesquisa"><b>O que a pesquisa diz</b><p>${esc(`Nível ${pq.nivel} (${r.base.niveis[pq.nivel]})`)}: ${esc(pq.texto || r.sem)}</p>${estudos.length ? `<p class="nota">${estudos.join("; ")}.</p>` : ""}<p class="nota">Origem da medida: ${origens.join("; ")}.</p></div>
      <div class="rapida"><p><b>Pergunta rápida.</b> ${esc(f.rapida.pergunta)}</p>${raiz.PerguntasPorMercado.respostas(f.rapida)}</div>
      <div>${per.length ? `<details><summary>Períodos abaixo da linha</summary><div class="rol" tabindex="0" role="region" aria-label="Períodos abaixo da linha">${raiz.ComumPorMercado.tabela(["Começo", "Fim", "Duração", "Abaixo de fato"], per.map(([a, b, n, k]) => [dataBR(tDe(a)), tDe(b) === r.fim ? "até o último dia" : dataBR(tDe(b)), dias(n), dias(k)]))}</div><p>Uma volta de até ${FOLGA} dias acima da linha conta como o mesmo período.</p></details>` : ""}
      <details><summary>Regra e fonte</summary><p><b>Regra.</b> ${esc(f.regra)}</p><p><b>Fonte.</b> Série diária do Bitview até ${dataBR(r.fim)}, em UTC. A coleta refaz esta conta todo dia, com séries mais simples da mesma fonte, e só publica se ela fechar. No gráfico, um ponto por semana.</p></details></div>`};
  }
  raiz.SalaDePrecos = {montar, chaves, ligarGrafico, tabela, relogio, ligarQuedas, fraseQuedas, ficha};
})(this);
