/* Sala Mineração e blocos: força de mineração, quem paga os mineradores, próximo halving, dificuldade, quanto rende minerar e os
   blocos. Os números vêm prontos da coleta (scripts/terminal/mineracao.py); aqui só se escreve e se desenha. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado, {DIA, tDe, perto} = raiz.ContasPorMercado, {num, dataBR} = raiz.CartoesPorMercado, {serie, semanal} = raiz.ContasDoTerminal, {criar} = raiz.LinhasDoTerminal;
  const NB = "\u00a0", dol = (v) => `US$${NB}${v >= 1e6 ? `${num(v / 1e6, v < 1e8 ? 1 : 0)}${NB}milhões` : num(v, v < 100 ? 2 : 0)}`, dias = (n) => `${num(n)} ${n === 1 ? "dia" : "dias"}`, pc = (x, casas = 1) => `${x < 0 && Math.abs(x) >= 0.5 / 10 ** casas ? "−" : ""}${num(Math.abs(x), casas)}%`;
  // a força cresceu cem milhões de vezes desde 2012: a unidade muda para o número continuar legível (TH, PH e EH, cada uma mil vezes a anterior)
  const comUnidade = (v, casas) => { const [x, u] = v < 9.995e-4 ? [v * 1e6, "TH"] : v < 0.9995 ? [v * 1e3, "PH"] : [v, "EH"]; return `${num(x, casas(x))}${NB}${u}`; };
  const forca = (v) => comUnidade(v, (x) => x < 100 ? 1 : 0) + "/s", eixoForca = (v) => comUnidade(v, (x) => x < 10 && x % 1 > 0.01 ? 1 : 0), eixo = (v) => num(v, v < 10 && v % 1 ? 1 : 0);
  const eixoDificuldade = (v) => v < 9.995e-4 ? `${num(v * 1e6)}${NB}mi` : v < 0.9995 ? `${num(v * 1e3)}${NB}bi` : `${num(v)}${NB}tri`, dificuldade = (v) => v < 9.995e-4 ? `${num(v * 1e6, 1)} milhões` : v < 0.9995 ? `${num(v * 1e3, 1)} bilhões` : `${num(v, 1)} trilhões`;
  // potências de 10, puladas de duas em duas (ou mais) quando são muitas
  const potencias = (a, b) => { const i = Math.ceil(Math.log10(a) - 1e-9), f = Math.floor(Math.log10(b) + 1e-9), p = Math.max(1, Math.ceil((f - i + 1) / 6)), l = []; for (let e = f; e >= i; e -= p) l.unshift(+`1e${e}`); return l; };

  const semZeros = (v) => num(v, 8).replace(/0+$/, "").replace(/,$/, ""), emDias = (blocos) => blocos < 144 ? "menos de 1 dia" : `cerca de ${dias(Math.round(blocos / 144))}`;

  function montar(t, base, d) {
    if (!d.mineracao) return null;
    const m = d.mineracao, fim = tDe(d.ultimo_dia), series = Object.fromEntries(Object.keys(m.semanal.valores).map((k) => [k, [semanal(m, k), serie(m.diario, k)]]));
    const h = m.halving, a = m.ajuste, f = m.forca, r = m.receita, dist = (f.valor / f.recorde - 1) * 100, atual = m.aperto.agora ? m.aperto.periodos.at(-1) : null;
    return {sala: "mineracao", m, fim, series, base, fichas: t.mineracao.fichas, textos: t.mineracao, refs: t.refs, halving: t.halving, halvings: d.halvings, preco: semanal(d, "preco"),
      // depois do último dia completo, um bloco a cada 10 minutos, que é a regra da rede
      dataHalving: fim + DIA + h.faltam * 6e5, feito: (1 - h.faltam / 210000) * 100, atual, ultimoAjuste: a.ultimos.at(-1), ultimoHalving: d.halvings.length === h.bloco / 210000 - 1 ? d.halvings.at(-1) : null,
      frase: `Em ${dataBR(fim)}, os mineradores faziam cerca de ${num(f.valor, f.valor < 10 ? 1 : 0)} quintilhões de tentativas por segundo e recebiam perto de ${dol(r.dia)} por dia, na média de 7 dias.`,
      recorde: dist > -0.05 ? `É o maior nível já visto, na média de 7 dias.` : `Está ${pc(-dist, -dist < 1 ? 1 : 0)} abaixo do recorde, de ${dataBR(tDe(f.recorde_em))}.`,
      aperto: atual ? `Nos últimos 30 dias, a força foi menor, na média, que nos 30 anteriores. É assim desde ${dataBR(tDe(atual[0]))}, há ${dias(atual[2])}${atual[3] < atual[2] ? ", com pausas" : ""}.` : "Nos últimos 30 dias, a força foi maior, na média, que nos 30 anteriores."};
  }

  const janela = (extra) => `<div class="seg ${extra}" role="group" aria-label="Janela de tempo dos gráficos"><button type="button" data-anos="1">12 meses</button><button type="button" data-anos="5">5 anos</button><button type="button" data-anos="0">Tudo</button></div>`;
  const cartao = (id, classe, titulo, corpo, fichas, amplia = true) => `<section class="parte ${classe}" aria-labelledby="${id}"><div class="tit"><h2 id="${id}">${titulo}</h2>${amplia ? '<button type="button" class="ampliar">Ampliar</button>' : ""}</div>${amplia && corpo.includes("data-g=") ? janela("so-cheia") : ""}${corpo}<p class="vers">${fichas}</p></section>`;
  function html(k) {
    const {m} = k, h = m.halving, a = m.ajuste, r = m.receita, b = m.blocos, hp = m.hashprice, maior = Math.max(...a.ultimos.map((x) => Math.abs(x[1])));
    const ficha1 = (id, texto = "Ver a ficha") => `<button type="button" class="ver" data-ficha="${id}" aria-label="${texto}: ${esc(k.fichas[id].nome)}">${texto}</button>`;
    return `<header class="cab-sala"><h2>${esc(k.textos.pergunta)}</h2><p>${esc(k.textos.apresenta)}</p><p>${esc(k.frase)}</p></header>
      <div class="controles">${janela("")}<p class="nota">Linhas pontilhadas: halvings. <span data-aviso-log hidden>Na força e no rendimento, a escala é logarítmica: cada linha multiplica o valor, em vez de somar.</span></p></div>
      <div class="grade-mina">
      ${cartao("h-forca", "m-forca", "Força de mineração", `<p class="grande"><strong>${forca(m.forca.valor)}</strong> ${esc(k.recorde)}</p><p>${esc(k.aperto)}</p><div data-g="forca"></div><p class="nota">EH/s são quintilhões de tentativas por segundo. A rede não informa esse número: ele é estimado pelo ritmo dos blocos, e um dia só oscila com a sorte.</p>`, ficha1("forca", "Ficha da força") + ficha1("aperto", "Ficha das médias de 30 e 60 dias"))}
      ${cartao("h-paga", "m-paga", "Quem paga os mineradores", `<p class="grande"><strong>${pc(r.taxa30, r.taxa30 < 10 ? 1 : 0)}</strong> do que receberam em 30 dias veio de taxas. O resto são moedas novas.</p><p>Em 7 dias: ${dol(r.dia)} por dia, dos quais ${dol(r.taxas_dia)} em taxas.</p><div data-g="taxa"></div><p class="nota">Desde 2012, as taxas passaram de 5% em ${num(r.acima_de_5 / r.dias * 100, 0)}% dos dias. As moedas novas não saem do bolso de quem transaciona: elas aumentam o total em circulação e diluem um pouco a parte de quem já tem.</p>`, ficha1("taxas"))}
      ${cartao("h-corte", "m-corte", "Próximo corte pela metade", `<p class="grande"><strong>${num(h.faltam)} blocos</strong> até o halving.</p><p>Com um bloco a cada 10 minutos, ${h.faltam < 144 ? "falta" : "faltam"} ${emDias(h.faltam)}, por volta de ${dataBR(k.dataHalving)}. Cada bloco cria hoje ${semZeros(h.agora)} bitcoins e passará a criar ${semZeros(h.depois)}.</p>
        <div class="trilho" role="img" aria-label="${pc(k.feito, 0)} do caminho entre o último halving e o próximo"><i class="a" style="width:${k.feito.toFixed(1)}%"></i></div><p class="diz2">${pc(k.feito, 0)} do caminho desde o último halving${k.ultimoHalving ? `, em ${dataBR(tDe(k.ultimoHalving))}` : ""}.</p><p class="nota">A data muda com o ritmo dos blocos. O corte é uma regra da rede; o efeito dele no preço está em disputa.</p>`, ficha1("halving"), false)}
      ${cartao("h-blocos", "m-blocos", "Os blocos", `<dl class="tres"><div><dt>Tempo entre blocos</dt><dd>${num(b.minutos, 1)} min</dd><small>média de 7 dias; a rede mira 10</small></div><div><dt>Espaço usado</dt><dd>${pc(b.cheios)}</dd><small>do limite de cada bloco, em 7 dias</small></div><div><dt>Transações</dt><dd>${num(b.transacoes_dia / 1000, 0)} mil</dd><small>por dia, em 7 dias</small></div></dl><div data-g="cheios" class="so-av2"></div>`, ficha1("blocos"))}
      ${cartao("h-dif", "m-dif so-av2", "Dificuldade", `<p class="grande"><strong>${pc(k.ultimoAjuste[1])}</strong> no último ajuste, em ${dataBR(tDe(k.ultimoAjuste[0]))}.</p><p>O próximo vem em ${num(a.faltam)} blocos, em ${emDias(a.faltam)}.</p>
        <ul class="ajustes" aria-label="Últimos ${a.ultimos.length} ajustes">${a.ultimos.map(([q, x]) => `<li><span>${dataBR(tDe(q)).slice(0, 5)}</span><span class="eixo0" aria-hidden="true"><i class="${x < 0 ? "desce" : "sobe"}" style="width:${(Math.abs(x) / maior * 50).toFixed(1)}%"></i></span><b>${x >= 0.05 ? "+" : ""}${pc(x)}</b></li>`).join("")}</ul>
        <p class="nota">Desde 2012, a maior queda foi de ${pc(-a.maior_queda[1], 0)}, em ${dataBR(tDe(a.maior_queda[0]))}, e a maior alta, de ${pc(a.maior_alta[1], 0)}, em ${dataBR(tDe(a.maior_alta[0]))}.</p>`, ficha1("dificuldade"))}
      ${cartao("h-rende", "m-rende so-av2", "Quanto rende minerar", `<p class="grande"><strong>${dol(hp.valor)}</strong> por dia para cada PH/s.</p><p>${hp.valor <= hp.menor * 1.0005 ? "É o menor valor desde 2012." : `O menor valor desde 2012 foi de ${dol(hp.menor)}, em ${dataBR(tDe(hp.menor_em))}.`}</p><div data-g="rende"></div><p class="nota">1 PH/s equivale a cinco máquinas de 200 TH/s; 1.000 PH/s são 1 EH/s. A conta mostra a receita, e não o lucro: falta a energia de cada um.</p>`, ficha1("hashprice"))}
      </div>`;
  }

  function ligar(host, k) {
    let anos = 5;
    const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    const marcas = (a, b, w) => { const l = [], x = new Date(a); if (anos === 1) { for (let i = x.getUTCMonth() + 1; ; i += w < 420 ? 4 : 3) { const v = Date.UTC(x.getUTCFullYear(), i, 1); if (v > b) return l; l.push(v); } }
      const p = [1, 2, 3, 5].find((n) => (b - a) / (365.25 * DIA) / n <= w / 56) || 5; for (let y = x.getUTCFullYear() + 1; Date.UTC(y, 0, 1) <= b; y++) if (y % p === 0 || p === 1) l.push(Date.UTC(y, 0, 1)); return l; };
    const redondas = (a, b) => { const bruto = (b - a) / 4, base = 10 ** Math.floor(Math.log10(bruto)), p = [1, 2, 2.5, 5, 10].map((x) => x * base).find((x) => x >= bruto), l = []; for (let v = Math.ceil(a / p - 1e-9) * p; v <= b + p * 1e-6; v += p) l.push(+v.toPrecision(10)); return l; };
    const grafico = (nome, linhas, y, ler, descricao) => { const el = host.querySelector(`[data-g="${nome}"]`); el.classList.add("graf-mina");
      return criar(el, () => { const curto = anos === 1, pts = (id) => k.series[id][curto ? 1 : 0], de = anos ? k.fim - anos * 365.25 * DIA : k.series[linhas[0].id][0][0][0];
        return {x: {de, ate: k.fim, marcas, fmt: (v) => { const x = new Date(v); return curto ? MES[x.getUTCMonth()] + (x.getUTCMonth() < 3 ? "/" + String(x.getUTCFullYear()).slice(2) : "") : String(x.getUTCFullYear()); }},
          y: {...y, log: y.log && !anos, marcas: (a, b) => y.log && !anos ? potencias(a, b) : redondas(Math.max(a, y.min ?? a), b)}, marcos: k.halvings.map((q) => ({x: tDe(q), nome: anos === 5 && nome !== "cheios" ? "halving" : ""})),
          linhas: linhas.map((l) => ({...l, pts: pts(l.id)})), guia: pts(linhas[0].id), ler: (x, l) => ({titulo: dataBR(Math.round(x / DIA) * DIA), linhas: l.map(([q, v]) => [q.nome, ler(v)])})}; }, (op) => `${descricao}, de ${dataBR(op.x.de)} a ${dataBR(op.x.ate)}. Use as setas para ler.`); };
    const todos = [
      grafico("forca", [{id: "forca30", nome: "30 dias", curto: "30 dias", cor: "--marca", corTexto: "--l1", largura: 2.4}, {id: "forca60", nome: "60 dias", curto: "60 dias", cor: "--l2", traco: "7 4"}], {log: true, fmt: eixoForca}, forca, "Força de mineração em EH/s, médias de 30 e de 60 dias"),
      grafico("taxa", [{id: "taxa30", nome: "Taxas", curto: "Taxas", cor: "--marca", corTexto: "--l1", largura: 2.2}], {min: 0, fmt: (v) => `${num(v, v % 1 ? Math.abs(v * 10 - Math.round(v * 10)) > 1e-6 ? 2 : 1 : 0)}%`}, (v) => pc(v, v < 10 ? 1 : 0), "Parte das taxas no que os mineradores receberam em 30 dias"),
      grafico("cheios", [{id: "cheios", nome: "Espaço usado", curto: "Usado", cor: "--marca", corTexto: "--l1", largura: 2.2}], {min: 0, max: 104, fmt: (v) => `${num(v)}%`}, (v) => pc(v), "Espaço usado nos blocos, média de 7 dias"),
      grafico("rende", [{id: "hashprice", nome: "Receita", curto: "Receita", cor: "--marca", corTexto: "--l1", largura: 2.2}], {log: true, fmt: (v) => v >= 1e6 ? `${num(v / 1e6)} mi` : v >= 1000 ? `${num(v / 1000)} mil` : eixo(v)}, dol, "Receita diária em dólares para cada PH/s, média de 7 dias")];
    const pintar = () => { host.querySelectorAll("[data-anos]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.anos === anos))); host.querySelector("[data-aviso-log]").hidden = anos !== 0; todos.forEach((f) => f()); };
    host.addEventListener("click", (e) => { const b = e.target.closest("[data-anos]"); if (b) { anos = +b.dataset.anos; pintar(); } });
    pintar();
    return pintar;
  }

  /* ---------- fichas ---------- */
  function ficha(id, k) {
    const f = k.fichas[id], {m} = k, p = f.pesquisa, r = m.receita, hp = m.hashprice, ap = m.aperto.periodos;
    const VER = {forca: ["forca7", "log", forca, eixoForca], aperto: ["forca30", "log", forca, eixoForca], dificuldade: ["dificuldade", "log", dificuldade, eixoDificuldade], hashprice: ["hashprice", "log", dol, (v) => v >= 1e6 ? `${num(v / 1e6)} mi` : v >= 1000 ? `${num(v / 1000)} mil` : num(v)], taxas: ["taxa30", "linear", (v) => pc(v, v < 10 ? 1 : 0), (v) => `${num(v)}%`], halving: ["receita", "log", dol, (v) => v >= 1e6 ? `${num(v / 1e6)} mi` : `${num(v / 1000)} mil`], blocos: ["cheios", "linear", (v) => pc(v), (v) => `${num(v)}%`]};
    const AGORA = {
      forca: [forca(m.forca.valor), k.recorde], aperto: [k.atual ? `Sim, há ${dias(k.atual[2])}` : "Não", k.aperto],
      dificuldade: [dificuldade(k.series.dificuldade[1].at(-1)[1]), `O último ajuste, em ${dataBR(tDe(k.ultimoAjuste[0]))}, foi de ${k.ultimoAjuste[1] > 0 ? "+" : ""}${pc(k.ultimoAjuste[1])}. O próximo vem em ${num(m.ajuste.faltam)} blocos.`],
      hashprice: [dol(hp.valor), hp.valor <= hp.menor * 1.0005 ? "É o menor valor desde 2012." : `O menor valor desde 2012 foi de ${dol(hp.menor)}, em ${dataBR(tDe(hp.menor_em))}.`],
      taxas: [pc(r.taxa30, r.taxa30 < 10 ? 2 : 0), `Passou de 5% em ${num(r.acima_de_5)} dos ${dias(r.dias)} desde 2012.`],
      halving: [`${num(m.halving.faltam)} blocos`, `Com um bloco a cada 10 minutos, ${m.halving.faltam < 144 ? "falta" : "faltam"} ${emDias(m.halving.faltam)}, por volta de ${dataBR(k.dataHalving)}.`],
      blocos: [pc(m.blocos.cheios), `Um bloco a cada ${num(m.blocos.minutos, 1)} minutos, na média de 7 dias.`]};
    const [chave, escala, ler, rotulo] = VER[id], [pts, diario] = k.series[chave], comNumero = new Set([...ap].filter((x) => x[2] >= 60).sort((a, b) => b[2] - a[2]).slice(0, 5));
    const precoEm = new Map(k.preco), dado = escala === "log" ? pts.filter((q) => q[1] > 0) : pts, segunda = id === "aperto" ? new Map(k.series.forca60[0]) : null;
    const g = {nome: f.serie, cor: "--marca", serie: dado, escala, rotulo, ...(segunda && {ref: {nome: "Média de 60 dias", serie: k.series.forca60[0], cor: "--txt-2"}, nomeFaixa: "Média de 30 dias abaixo da de 60", corFaixa: "--faixa", corBorda: "--marca", faixas: ap.map((x) => ({de: tDe(x[0]), ate: tDe(x[1]), ...(comNumero.has(x) && {rotulo: dias(x[2]), curto: num(x[2])})}))}),
      marcos: k.halvings.map((h) => ({t: tDe(h)})), nomeMarcos: "Halving", sub: {nome: "Bitcoin em dólares (escala log)", serie: k.preco, cor: "--txt-2", log: true, rotulo: (v) => num(v)},
      descricao: `${f.serie}, de 2012 a ${dataBR(k.fim)}, com o preço do Bitcoin embaixo. Último valor: ${ler(diario.at(-1)[1])}.`, janelas: [[5, "5 anos"], [0, "Tudo"]],
      leitura(x) { const q = perto(dado, x), v = precoEm.get(q[0]); return {titulo: dataBR(q[0]), linhas: [[f.serie, ler(q[1])], ...(segunda && segunda.get(q[0]) ? [["Média de 60 dias", ler(segunda.get(q[0]))]] : []), ...(v ? [["Bitcoin", `US$${NB}${num(v, v < 100 ? 2 : 0)}`]] : [])], nota: ""}; }};
    const ligacao = (x) => x.doi ? `${esc(x.texto)}, <a href="https://doi.org/${esc(x.doi)}" rel="noopener">DOI ${esc(x.doi)}</a>` : `<a href="${esc(x.url)}" rel="noopener">${esc(x.texto)}</a>`, nivel = !p.nivel ? "Não se aplica" : p.nivel === "controverso" ? `Controverso (${k.base.niveis.controverso})` : `Nível ${p.nivel} (${k.base.niveis[p.nivel]})`;
    const tabela = id === "aperto" ? `<details><summary>Períodos desde 2012</summary><div class="rol" tabindex="0" role="region" aria-label="Períodos com a média de 30 dias abaixo da de 60">${raiz.ComumPorMercado.tabela(["Começo", "Fim", "Duração"], [...ap].reverse().map(([a, b, n]) => [dataBR(tDe(a)), tDe(b) === k.fim ? "até o último dia" : dataBR(tDe(b)), dias(n)]))}</div><p>Uma volta de até 14 dias conta como o mesmo período.</p></details>` : "";
    return {nome: f.nome, termo: f.termo, grafico: g, rapida: f.rapida, html: `<p class="pergunta">${esc(f.pergunta)}</p>
      <div class="agora"><strong>${esc(AGORA[id][0])}</strong><span>em ${dataBR(k.fim)}</span><p class="resposta">${esc(AGORA[id][1])}</p></div>
      <div class="txt"><p><b>O que é</b>${esc(f.oque)}</p><p><b>Como ler</b>${esc(f.como)}</p><p><b>O que não diz</b>${esc(f.nao)}</p></div><div><div class="grafico"></div><p class="nota">${escala === "log" ? "Escala logarítmica: cada linha multiplica o valor, em vez de somar. " : ""}${esc(k.halving)}</p></div>
      <div class="pesquisa"><b>O que a pesquisa diz</b><p>${esc(nivel)}: ${esc(p.texto)}</p>${p.refs ? `<p class="nota">${p.refs.map((x) => ligacao(k.refs[x])).join("; ")}.</p>` : ""}${f.origens ? `<p class="nota">Saiba mais: ${f.origens.map((x) => ligacao(k.textos.origens[x])).join("; ")}.</p>` : ""}</div>
      <div class="rapida"><p><b>Pergunta rápida.</b> ${esc(f.rapida.pergunta)}</p>${raiz.PerguntasPorMercado.respostas(f.rapida)}</div>
      <div>${tabela}<details><summary>Regra e fonte</summary><p><b>Regra.</b> ${esc(f.regra)}</p><p><b>Fonte.</b> Séries diárias do Bitview até ${dataBR(k.fim)}, em UTC, com contas do market-lab. No gráfico, um ponto por semana.</p></details></div>`};
  }
  raiz.SalaDeMineracao = {montar, html, ligar, ficha};
})(this);
