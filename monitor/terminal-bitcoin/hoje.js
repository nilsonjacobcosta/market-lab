/* Sala Hoje: a mudança do último dia completo, o que trocou de lado em 7 dias, uma linha de cada sala e a agenda. As contas vêm prontas
   da coleta (scripts/terminal/hoje.py). Evento que já passou não aparece, mesmo que a coleta esteja atrasada. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado, {DIA, tDe} = raiz.ContasPorMercado, {num, dataBR, lista} = raiz.CartoesPorMercado, {serie} = raiz.ContasDoTerminal, {criar} = raiz.LinhasDoTerminal;
  const NB = "\u00a0", dol = (v) => `US$${NB}${num(v, v < 100 ? 2 : 0)}`, dias = (n) => `${num(n)} ${n === 1 ? "dia" : "dias"}`;
  // com sinal; abaixo de 10, uma casa. Menos que meio décimo aparece como 0,0, sem sinal
  const pc = (x) => { const c = Math.abs(x) < 9.95 ? 1 : 0, y = num(Math.abs(x), c); return `${+y.replace(",", ".") === 0 ? "" : x < 0 ? "−" : "+"}${y}%`; };
  const FUSO = "America/Sao_Paulo", VAIVEM = 4, HORIZONTE = 60, POUCOS = 4;
  const diaEm = (ms) => Date.parse(new Date(ms).toLocaleDateString("en-CA", {timeZone: FUSO}) + "T00:00Z");
  const quando = (ms) => { const n = Math.round((diaEm(ms) - diaEm(Date.now())) / DIA); return n <= 0 ? "hoje" : n === 1 ? "amanhã" : `em ${dias(n)}`; };

  function montar(t, base, d) {
    if (!d.hoje) return null;
    const h = d.hoje, fim = tDe(d.ultimo_dia), nome = (id) => t.indicadores[id] || t.referencias.fichas[id];
    const ajuste = d.mineracao && {tipo: "ajuste", ms: fim + DIA + d.mineracao.ajuste.faltam * 6e5, estimado: true};
    const eventos = [...h.agenda.eventos.map((x) => ({tipo: x.tipo, ms: Date.parse(x.utc)})), ...(ajuste ? [ajuste] : [])].filter((x) => t.hoje.eventos[x.tipo] && x.ms > Date.now()).sort((a, b) => a.ms - b.ms);
    const perto = eventos.filter((x) => x.ms < Date.now() + HORIZONTE * DIA);
    return {sala: "hoje", t, T: t.hoje, base, refs: t.refs, fichas: {}, d, h, fim, preco: serie(d.diario, "preco"), nome,
      // regra: um item novo na coleta, ainda sem ficha na página, não aparece
      mudancas: h.mudancas.filter((x) => nome(x.id)), eventos: perto.length >= POUCOS ? perto : eventos.slice(0, POUCOS)};
  }

  const LUGAR = {baixo: "quarto mais baixo do histórico", alto: "quarto mais alto do histórico"};
  function frase(k, x) {
    if (x.tipo === "nivel") return `O preço passou para ${x.para === "abaixo" ? "baixo" : "cima"} desta linha.`;
    if (x.tipo === "linha") return `Passou para ${x.para === "abaixo" ? "baixo" : "cima"} de ${num(k.nome(x.id).linha[0])}${k.nome(x.id).formato === "%" ? "%" : ""} (${k.nome(x.id).linha[1]}).`;
    return x.para === "meio" ? `Saiu do ${LUGAR[x.de]}.` : `Entrou no ${LUGAR[x.para]}.`;
  }
  const item = (k, x) => `<li><button type="button" class="troca" data-ficha="${esc(x.id)}"><b>${esc(k.nome(x.id).nome)}</b><span class="termo">${esc(k.nome(x.id).termo)}</span><span class="diz">${esc(frase(k, x))}${x.vezes >= VAIVEM ? ` <small>Oscila: ${num(x.vezes)} trocas em ${num(k.h.vezes_em)} dias.</small>` : ""}</span></button></li>`;
  function trocas(k) {
    const ontem = k.mudancas.filter((x) => tDe(x.dia) === k.fim), resto = k.mudancas.filter((x) => tDe(x.dia) !== k.fim), porDia = [...new Set(resto.map((x) => x.dia))];
    return `<h3>No último dia, ${dataBR(k.fim)}</h3>${ontem.length ? `<ul class="trocas">${ontem.map((x) => item(k, x)).join("")}</ul>` : `<p>${esc(k.T.nada)}</p>`}
      <h3>Nos ${k.h.dias - 1} dias antes</h3>${porDia.length ? porDia.map((q) => `<p class="dia-troca">${dataBR(tDe(q))}</p><ul class="trocas">${resto.filter((x) => x.dia === q).map((x) => item(k, x)).join("")}</ul>`).join("") : `<p>${esc(k.T.nada)}</p>`}`;
  }

  // uma linha de cada sala, com os números dela
  function salas(k) {
    const {d} = k, l = [], topo = d.ciclos && d.ciclos.at(-1), q = d.no_quarto_mais_baixo, m = d.mineracao, custo = (d.preco / d.niveis.mvrv.valor - 1) * 100;
    l.push(["preco", "Preço e custos", `O preço está ${num(Math.abs(custo), 1)}% ${custo < 0 ? "abaixo" : "acima"} do custo médio de todos${topo ? `, no dia ${num((k.fim - tDe(topo.topo)) / DIA)} desde o topo de ${dataBR(tDe(topo.topo))}` : ""}.`]);
    l.push(["rede", "Rede", `${num(q.hoje)} dos ${num(q.total)} indicadores ${q.hoje === 1 ? "está" : "estão"} no quarto mais baixo do próprio histórico. Eles repetem boa parte da mesma informação.`]);
    if (m) l.push(["mineracao", "Mineração e blocos", `A força média de 30 dias está ${m.aperto.agora ? "menor" : "maior"} que a de 60. Faltam ${num(m.halving.faltam)} blocos para o halving.`]);
    if (d.volta && raiz.SalaDeMercado) l.push(["volta", "Mercado em volta", raiz.SalaDeMercado.resumo(d.volta, k.nomes)]);
    if (d.compra && raiz.SalaDeCompra) l.push(["compra", "Quem compra", raiz.SalaDeCompra.resumo(d.compra, k.t.compra)]);
    if (d.derivativos && raiz.SalaDeDerivativos) l.push(["derivativos", "Derivativos", raiz.SalaDeDerivativos.resumo(d.derivativos)]);
    return `<ul class="salas-hoje">${l.map(([id, n, x]) => `<li><button type="button" class="ver" data-sala="${id}">${n}</button><p>${esc(x)}</p></li>`).join("")}</ul>`;
  }

  function agenda(k) {
    const A = k.h.agenda, fmt = (ms, o) => new Date(ms).toLocaleString("pt-BR", {timeZone: FUSO, ...o});
    const linha = (x) => { const [nome, oque] = k.T.eventos[x.tipo], f = A.fontes[x.tipo], dia = x.estimado ? dataBR(x.ms) : fmt(x.ms, {day: "2-digit", month: "2-digit", year: "numeric"});
      return `<li><span class="data"><b>${x.estimado ? "cerca de " : ""}${dia}</b><small>${x.estimado ? "" : `${fmt(x.ms, {weekday: "short"}).replace(".", "")}, ${fmt(x.ms, {hour: "2-digit", minute: "2-digit"})} · `}${quando(x.ms)}</small></span><span><b>${esc(nome)}</b><small>${esc(oque)}${f ? ` <a href="${esc(f.url)}" rel="noopener">${esc(f.nome)}</a>` : ""}</small></span></li>`; };
    const nomes = A.acabando.filter((x) => k.T.eventos[x]).map((x) => k.T.eventos[x][0].replace(/^./, (y) => y.toLowerCase()));
    return `${k.eventos.length ? `<ul class="agenda">${k.eventos.map(linha).join("")}</ul>` : "<p>Não há evento marcado nesta lista.</p>"}<p class="nota">${esc(k.T.agenda)} Horários de Brasília. Datas conferidas em ${dataBR(tDe(A.conferido_em))}; os órgãos podem mudá-las.${nomes.length ? ` Ainda faltam as próximas datas de ${lista(nomes)}.` : ""}</p>`;
  }

  function html(k) {
    const {d, h, T} = k, v = h.variacoes, t = h.tamanho, dist = (d.preco / d.niveis.drawdown.valor - 1) * 100, JAN = {7: "em 7 dias", 30: "em 30 dias", 365: "em 1 ano"};
    const estudo = (id) => { const x = k.refs[id]; return `${esc(x.texto)}, <a href="https://doi.org/${esc(x.doi)}" rel="noopener">DOI ${esc(x.doi)}</a>`; };
    const cab = (id, titulo, amplia) => `<div class="tit"><h2 id="${id}">${titulo}</h2>${amplia ? '<button type="button" class="ampliar">Ampliar</button>' : ""}</div>`;
    const tamanho = v[1] == null || !t ? "" : `<p>${t.menores === 0 ? `Nenhum dos ${num(t.dias)} dias anteriores teve um movimento menor` : t.menores === t.dias ? `Foi o maior movimento de um dia em ${dias(t.dias)}` : `O movimento do dia foi maior que o de ${num(t.menores)} dos ${num(t.dias)} dias anteriores`}. O típico, para cima ou para baixo, é de ${num(t.tipico, 1)}%.</p>`;
    return `<header class="cab-sala"><h2>${esc(T.pergunta)}</h2><p>${esc(T.apresenta)}</p></header><div class="grade-hoje">
      <div class="coluna"><section class="parte h-preco" aria-labelledby="h-hpreco">${cab("h-hpreco", `Bitcoin em ${dataBR(k.fim)}`, true)}
        <p class="grande"><strong>${dol(d.preco)}</strong> ${v[1] == null ? "Sem o fechamento da véspera na fonte." : `${pc(v[1])} desde a véspera.`}</p>${tamanho}
        <dl class="tres">${Object.keys(JAN).filter((n) => v[n] != null).map((n) => `<div><dt>${JAN[n]}</dt><dd>${pc(v[n])}</dd></div>`).join("")}<div><dt>do maior preço</dt><dd>${d.niveis.drawdown.em === d.ultimo_dia ? "recorde" : pc(dist)}</dd><small>${dataBR(tDe(d.niveis.drawdown.em))}</small></div></dl><div data-g="preco"></div></section>
      <section class="parte h-mudou" aria-labelledby="h-hmudou">${cab("h-hmudou", "O que trocou de lado", false)}${trocas(k)}<p class="nota">${esc(T.como)} <span class="so-av2">${esc(T.repetidos)}</span></p></section></div>
      <div class="coluna"><section class="parte h-agenda" aria-labelledby="h-hagenda">${cab("h-hagenda", "Agenda", false)}${agenda(k)}
        <div class="pesquisa"><b>O que a pesquisa diz</b>${T.pesquisa.map((p) => `<p>${esc(`Nível ${p.nivel} (${k.base.niveis[p.nivel]})`)}: ${esc(p.texto)}</p><p class="nota">${p.refs.map(estudo).join("; ")}.</p>`).join("")}</div></section>
      <section class="parte h-salas" aria-labelledby="h-hsalas">${cab("h-hsalas", "Em cada sala", false)}${salas(k)}</section></div></div>`;
  }

  function ligar(host, k) {
    const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"], g = host.querySelector('[data-g="preco"]'); g.classList.add("graf-mina");
    const meses = (a, b, w) => { const l = [], x = new Date(a); for (let i = x.getUTCMonth() + 1; ; i += w < 420 ? 4 : 2) { const v = Date.UTC(x.getUTCFullYear(), i, 1); if (v > b) return l; l.push(v); } };
    const redondas = (a, b) => { const bruto = (b - a) / 4, p0 = 10 ** Math.floor(Math.log10(bruto)), p = [1, 2, 2.5, 5, 10].map((x) => x * p0).find((x) => x >= bruto), l = []; for (let v = Math.ceil(a / p) * p; v <= b; v += p) l.push(v); return l; };
    return criar(g, () => ({x: {de: k.preco[0][0], ate: k.fim, marcas: meses, fmt: (v) => { const x = new Date(v); return MES[x.getUTCMonth()]; }}, y: {log: false, fmt: (v) => v >= 1000 ? `${num(v / 1000, v % 1000 ? 1 : 0)} mil` : num(v), marcas: redondas},
      linhas: [{id: "preco", nome: "Bitcoin", curto: "Bitcoin", cor: "--marca", corTexto: "--l1", largura: 2.4, pts: k.preco}], guia: k.preco, ler: (x, l) => ({titulo: dataBR(x), linhas: l.map(([q, v]) => [q.nome, dol(v)])})}),
      () => `Preço do Bitcoin nos últimos 12 meses, em dólares. Use as setas para ler.`);
  }
  raiz.SalaDeHoje = {montar, html, ligar, ficha: () => null, frase, pc};
})(this);
