/* Sala Laboratório: teste de regras, quedas parecidas e aportes mensais em reais. O que se testa foi fixado antes dos resultados em
   protocolo-laboratorio.md. O teste e as quedas vêm prontos da coleta (scripts/terminal/laboratorio.py); os aportes são contas daqui,
   porque dependem do valor e do mês que a pessoa escolhe. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado, {DIA, tDe, marcasLog} = raiz.ContasPorMercado, {num, dataBR} = raiz.CartoesPorMercado, {semanal} = raiz.ContasDoTerminal, {criar} = raiz.LinhasDoTerminal;
  const NB = "\u00a0", pc = (x, casas = 0) => `${x < 0 && Math.abs(x) >= 0.5 / 10 ** casas ? "−" : ""}${num(Math.abs(x), casas)}%`, mais = (x) => (Math.round(x) > 0 ? "+" : "") + pc(x), dias = (n) => `${num(n)} ${n === 1 ? "dia" : "dias"}`;
  const reais = (v) => `R$${NB}${num(v, 0)}`, MINIMO = 10, CORTE = 10, PERTO = 2, MAXIMO = 1e6, ANOS3 = 36, PRAZOS = {182: "6 meses", 365: "1 ano", 730: "2 anos"};
  const vezes = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;

  // perto do corte de 10%, uma casa a mais: 10,3% não pode aparecer como 10%
  const parteSemanas = (x) => x > 0 && x < 0.005 ? "menos de 1%" : pc(x * 100);
  const parteSorte = (x) => x == null ? "–" : pc(x, x < 1 || Math.abs(x - CORTE) < 1 ? 1 : 0);

  function leitura(x) { return !x.n ? "nenhum" : x.n < MINIMO || x.sorte == null ? "poucos" : x.sorte <= CORTE ? "acima" : "sorte"; }

  /* ---------- aportes ---------- */
  // um aporte no primeiro domingo de cada mês, a partir da posição `de`; tudo em reais, sem custos
  const primeirosDomingos = (n, inicio) => { const l = []; let mes = null; for (let i = 0; i < n; i++) { const m = new Date(inicio + i * 7 * DIA).toISOString().slice(0, 7); if (m !== mes) l.push(i); mes = m; } return l; };
  function aportar(preco, selic, meses, valor, ate) {
    let moedas = 0, juro = 0, total = 0, k = 0, abaixo = 0;
    const linhas = [], pior = {parte: 0, i: meses[0]};
    for (let i = meses[0]; i <= ate; i++) {
      if (k < meses.length && meses[k] === i) { moedas += valor / preco[i]; juro += valor / selic[i]; total += valor; k++; }
      const v = moedas * preco[i], parte = v / total - 1;
      if (parte < -1e-9) abaixo++;
      if (parte < pior.parte) { pior.parte = parte; pior.i = i; }
      linhas.push([i, total, v, juro * selic[i]]);
    }
    const u = linhas.at(-1);
    return {total: u[1], bitcoin: u[2], selic: u[3], abaixo: abaixo / linhas.length, pior, linhas, n: k};
  }
  // todos os começos possíveis com 36 aportes, olhados no mês seguinte ao último
  function comecos(preco, selic, meses) {
    const l = [];
    for (let a = 0; a + ANOS3 < meses.length; a++) { const r = aportar(preco, selic, meses.slice(a, a + ANOS3), 1, meses[a + ANOS3]); l.push({de: meses[a], ganho: r.bitcoin / r.total - 1, contra: r.bitcoin / r.selic - 1}); }
    return {n: l.length, abaixo: l.filter((x) => x.ganho < 0).length, abaixoSelic: l.filter((x) => x.contra < 0).length, menor: l.reduce((p, x) => x.ganho < p.ganho ? x : p, l[0]), maior: l.reduce((p, x) => x.ganho > p.ganho ? x : p, l[0])};
  }

  function montar(t, base, d) {
    if (!d.laboratorio) return null;
    const T = t.laboratorio, L = {...d.laboratorio, regras: d.laboratorio.regras.filter((r) => Object.hasOwn(T.regras, r.id))}, inicio = tDe(d.semanal.de), fim = tDe(d.ultimo_dia);
    const comCasos = L.regras.flatMap((r) => Object.values(r.prazos)).filter((x) => x.n >= MINIMO), passaram = comCasos.filter((x) => x.sorte <= CORTE).length;
    const hoje = -L.queda_hoje, tamanhos = Object.keys(L.quedas).map(Number), abre = [...tamanhos].reverse().find((x) => x <= hoje && L.quedas[x].length) || tamanhos[0];
    let R = null;
    if (L.reais) { const usd = d.semanal.valores.preco, preco = usd.map((v, i) => v == null ? null : v * L.reais.dolar[i]); for (let i = 1; i < preco.length; i++) if (preco[i] == null) preco[i] = preco[i - 1];
      const meses = primeirosDomingos(preco.length, inicio); R = {preco, selic: L.reais.selic, meses, comecos: comecos(preco, L.reais.selic, meses), dia: (i) => inicio + i * 7 * DIA, ate: L.reais.dolar_ate}; }
    return {sala: "laboratorio", L, T, base, fichas: {}, refs: t.refs, fim, preco: semanal(d, "preco"), regras: Object.fromEntries(L.regras.map((r) => [r.id, r])), hoje, tamanhos, abre, R,
      placar: {combinacoes: comCasos.length, passaram, esperadas: comCasos.length * CORTE / 100}};
  }

  /* ---------- texto de cada parte ---------- */
  const seg = (nome, rotulo, l, atual) => `<div class="seg" role="group" aria-label="${rotulo}" data-lab="${nome}">${l.map(([v, x]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(atual)}">${x}</button>`).join("")}</div>`;
  const cabeca = (id, titulo, amplia = true) => `<div class="tit"><h2 id="${id}">${titulo}</h2>${amplia ? '<button type="button" class="ampliar">Ampliar</button>' : ""}</div>`;

  function resultado(k, id, prazo) {
    const r = k.regras[id], x = r.prazos[prazo], T = k.T.regras[id], abertos = r.casos.length - x.n, lei = leitura(x), nome = PRAZOS[prazo];
    const aberto = abertos ? ` Mais ${vezes(abertos, "caso ainda não completou", "casos ainda não completaram")} o prazo e não ${abertos === 1 ? "entra" : "entram"} na conta.` : "";
    const topo = `<p class="porque"><b>A regra.</b> ${esc(T.condicao)} ${esc(T.porque)}</p>`;
    if (!x.n) return `${topo}<p class="veredito"><strong>Ainda não dá para testar</strong> Nenhum caso completou ${nome} desde ${dataBR(tDe(r.desde))}.${aberto}</p>`;
    const TITULO = {poucos: "Poucos casos para concluir", sorte: "Não se distingue da sorte", acima: `Acima de ${100 - CORTE}% dos sorteios`};
    const FRASE = {poucos: `${x.n === 1 ? "Foi" : "Foram"} só ${vezes(x.n, "caso completo", "casos completos")}. Com menos de ${MINIMO}, a página não conclui nada, qualquer que seja o número.`, sorte: `${vezes(x.n, "caso completo", "casos completos")}, e ${parteSorte(x.sorte)} dos sorteios de datas foram iguais ou ficaram acima da regra.`, acima: `${vezes(x.n, "caso completo", "casos completos")}. Isso não prova que a regra funciona: com muitas regras testadas, cerca de uma em cada dez chega aqui por sorte.`};
    return `${topo}<p class="veredito"><strong>${TITULO[lei]}</strong> ${FRASE[lei]}${x.n >= MINIMO && x.sorte != null && Math.abs(x.sorte - CORTE) <= PERTO ? ` O resultado está perto do corte de ${CORTE}%: a leitura pode mudar de um dia para o outro sem nenhum fato novo.` : ""}${aberto}</p>
      <h3>Primeiro, o que deu errado</h3>
      <dl class="tres"><div><dt>Alarmes falsos</dt><dd>${num(x.alarmes)} de ${num(x.n)}</dd><small>terminaram abaixo do preço de entrada</small></div><div><dt>Sustos</dt><dd>${num(x.sustos)} de ${num(x.n)}</dd><small>caíram 20% ou mais no caminho</small></div></dl>
      <h3>Depois, o resultado contra a sorte</h3>
      <dl class="tres"><div><dt>Com a regra</dt><dd>${mais(x.mediana)}</dd><small>em ${nome}, na mediana dos casos: metade ficou acima disso, e metade, abaixo</small></div><div><dt>Em um dia qualquer</dt><dd>${mais(x.base.mediana)}</dd><small>na mediana; ${pc(x.base.abaixo)} dos dias terminaram abaixo da entrada</small></div>
      <div><dt>Sorteios iguais ou acima</dt><dd>${parteSorte(x.sorte)}</dd><small>de ${num(k.L.sorteios)}, com ${vezes(x.n, "data", "datas")} em cada</small></div></dl>
      <div class="sorte" role="img" aria-label="${parteSorte(x.sorte)} dos sorteios foram iguais ou ficaram acima da regra"><i style="width:${Number(x.sorte)}%"></i></div><p class="nota">Quanto maior a barra, mais fácil chegar por sorte a um resultado igual ou acima. O tracejado marca 10%.</p>`;
  }
  function tabelaCasos(k, id, prazo) {
    const r = k.regras[id]; if (!r.casos.length) return "<p>Nenhum caso até hoje.</p>";
    return `<div class="rol" tabindex="0" role="region" aria-label="Cada caso da regra">${raiz.ComumPorMercado.tabela(["A condição apareceu em", `${PRAZOS[prazo]} depois`, "Ponto mais baixo no caminho"], r.casos.map((x) => { const y = x.prazos[prazo]; return [dataBR(tDe(x.dia)), y ? mais(y[0]) : "prazo em andamento", y ? (y[1] < 0 ? pc(y[1]) : "nunca abaixo da entrada") : "–"]; }))}</div>`;
  }
  function placar(k, prazo) {
    const NOME = {nenhum: "Sem caso completo", poucos: "Poucos casos", sorte: "Não se distingue da sorte", acima: `Acima de ${100 - CORTE}% dos sorteios`};
    const linhas = k.L.regras.map((r) => { const x = r.prazos[prazo], l = leitura(x); return `<tr${r.id.startsWith("placebo") ? ' class="placebo"' : ""}><th scope="row"><button type="button" data-regra="${esc(r.id)}">${esc(k.T.regras[r.id].nome)}</button></th><td data-r="Casos">${num(x.n)}</td><td data-r="Alarmes falsos">${x.n ? num(x.alarmes) : "–"}</td><td data-r="Mediana">${x.n ? mais(x.mediana) : "–"}</td><td data-r="Sorteios iguais ou acima">${x.n ? parteSorte(x.sorte) : "–"}</td><td data-r="Leitura">${NOME[l]}</td></tr>`; }).join("");
    const p = k.placar;
    return `<p>Contando os três prazos, ${p.combinacoes === 1 ? "1 combinação tem" : `${num(p.combinacoes)} combinações têm`} ${MINIMO} casos ou mais, e ${p.passaram === 1 ? "1 ficou" : `${p.passaram} ficaram`} acima de ${100 - CORTE}% dos sorteios. Só por sorte, se esperaria cerca de ${num(p.esperadas, 0)}.</p>
      <div class="rol" tabindex="0" role="region" aria-label="Todas as regras"><table class="dados placar empilha"><thead><tr><th scope="col">Regra</th><th scope="col">Casos</th><th scope="col">Alarmes falsos</th><th scope="col">Mediana</th><th scope="col">Sorteios iguais ou acima</th><th scope="col">Leitura</th></tr></thead><tbody>${linhas}</tbody></table></div>
      <p class="nota">As duas últimas são placebos: não têm razão para funcionar e mostram que tamanho de resultado aparece sem motivo.</p>`;
  }
  function parecidas(k, x) {
    const l = k.L.quedas[x], feitos = l.filter((q) => q.um_ano != null), atual = l.find((q) => q.dias_ate_recorde == null);
    if (!l.length) return `<p>Nenhuma queda iniciada desde 2012 chegou a ${x}%.</p>`;
    return `<p>${l.length === 1 ? "1 queda iniciada desde 2012 chegou" : `${num(l.length)} quedas iniciadas desde 2012 chegaram`} a ${x}% ou mais do maior preço já visto. ${feitos.length ? `Um ano depois de chegar lá, o preço estava abaixo em ${feitos.filter((q) => q.um_ano < 0).length} de ${feitos.length}.` : ""} ${feitos.length < MINIMO ? "São poucos casos, e eles não formam regra." : ""}</p>
      <div class="rol" tabindex="0" role="region" aria-label="Quedas de ${x}% ou mais">${empilhar(["Topo", `Chegou a −${x}% em`, "Ainda caiu", "Até o menor fechamento", "1 ano depois", "Até o novo recorde"], l.map((q) => [dataBR(tDe(q.topo)), dataBR(tDe(q.chegou)), q.dias_ate_menor ? pc(q.caiu_mais) : "nada", (q.dias_ate_recorde == null ? "até agora, " : "") + dias(q.dias_ate_menor), q.um_ano == null ? "ainda não" : mais(q.um_ano), q.dias_ate_recorde == null ? "ainda não" : dias(q.dias_ate_recorde)]))}</div>
      ${atual ? `<p class="nota">Na queda atual, o preço está ${pc(k.hoje)} abaixo do maior preço já visto. O menor fechamento dela pode ainda não ter vindo.</p>` : ""}`;
  }
  // a tabela comum, com o nome da coluna em cada célula: no celular, cada linha vira um bloco
  function empilhar(colunas, linhas) { return raiz.ComumPorMercado.tabela(colunas, linhas).replace('class="dados"', 'class="dados empilha"').replace(/<tr>(<th scope="row">.*?)<\/tr>/g, (_, c) => { let i = 0; return `<tr>${c.replace(/<td>/g, () => `<td data-r="${esc(colunas[++i])}">`)}</tr>`; }); }
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const mesAno = (ms) => { const x = new Date(ms); return `${MESES[x.getUTCMonth()]} de ${x.getUTCFullYear()}`; };
  function aportes(k, r) {
    const {R} = k, c = R.comecos, dif = r.bitcoin / r.selic - 1;
    return `<p class="grande"><strong>${reais(r.bitcoin)}</strong> em bitcoin, para ${reais(r.total)} aportados em ${vezes(r.n, "mês", "meses")}.</p>
      <p>O mesmo dinheiro na Selic daria ${reais(r.selic)}, sem descontar imposto: o bitcoin ficou ${pc(Math.abs(dif) * 100)} ${dif < 0 ? "abaixo" : "acima"} disso.</p>
      <p>${r.pior.parte < 0 ? `No pior momento, em ${dataBR(R.dia(r.pior.i))}, o valor estava ${pc(-r.pior.parte * 100)} abaixo do total aportado até ali. Ele ficou abaixo em ${parteSemanas(r.abaixo)} das semanas.` : "O valor nunca ficou abaixo do total aportado."}</p>`;
  }
  const todosOsComecos = (k) => { const {R} = k, c = R.comecos; return `<p><b>E se o começo fosse outro?</b> Dos ${num(c.n)} meses em que dava para começar e completar 3 anos de aportes, ${num(c.abaixo)} terminaram abaixo do total aportado, e ${num(c.abaixoSelic)}, abaixo da Selic. O pior começo foi ${mesAno(R.dia(c.menor.de))} (${mais(c.menor.ganho * 100)}), e o de maior ganho, ${mesAno(R.dia(c.maior.de))} (${mais(c.maior.ganho * 100)}).</p><p class="nota">Esses começos se sobrepõem: meses vizinhos contam quase a mesma história, e os ganhos enormes são dos primeiros anos.</p>`; };

  function html(k) {
    const {T, R, L} = k, estudo = (id) => { const x = k.refs[id]; return `${esc(x.texto)}, <a href="https://doi.org/${esc(x.doi)}" rel="noopener">DOI ${esc(x.doi)}</a>`; }, anos = R ? [...new Set(R.meses.slice(0, -1).map((i) => new Date(R.dia(i)).getUTCFullYear()))] : [];
    return `<header class="cab-sala"><h2>${esc(T.pergunta)}</h2><p>${esc(T.apresenta)}</p></header>
      <div class="grade-lab">
      <section class="parte l-regra" aria-labelledby="h-regra">${cabeca("h-regra", "Teste uma regra", false)}
        <div class="controles"><label class="campo">Regra<select data-lab="regra">${L.regras.map((r) => `<option value="${esc(r.id)}">${esc(T.regras[r.id].nome)}</option>`).join("")}</select></label>${seg("prazo", "Prazo", Object.entries(PRAZOS), 365)}</div>
        <div class="saida" data-o="regra" aria-live="polite"></div></section>
      <section class="parte l-casos" aria-labelledby="h-casos">${cabeca("h-casos", "Quando a regra apareceu")}<div data-g="casos"></div><p class="nota">Linhas pontilhadas: cada vez que a condição apareceu. A entrada é no fechamento do dia seguinte.</p><div data-o="casos"></div></section>
      <section class="parte l-placar so-av2" aria-labelledby="h-placar">${cabeca("h-placar", "Todas as regras de uma vez")}<div data-o="placar"></div></section>
      <section class="parte l-quedas" aria-labelledby="h-quedas">${cabeca("h-quedas", "O que veio depois de quedas parecidas")}<div class="controles">${seg("queda", "Tamanho da queda", k.tamanhos.map((x) => [x, `−${x}%`]), k.abre)}</div><div data-o="quedas" aria-live="polite"></div></section>
      <section class="parte l-reais" aria-labelledby="h-reais">${cabeca("h-reais", "Aportes mensais, em reais")}${R ? `<div class="controles"><label class="campo">Por mês, em reais<input type="number" inputmode="numeric" min="1" max="${MAXIMO}" step="any" value="500" data-lab="valor" aria-describedby="valor-aviso"></label><label class="campo">Mês do começo<select data-lab="mes">${MESES.map((m, i) => `<option value="${i}">${m}</option>`).join("")}</select></label><label class="campo">Ano<select data-lab="ano">${anos.map((a) => `<option>${a}</option>`).join("")}</select></label></div><p id="valor-aviso" class="aviso-campo" role="status"></p>
        <div data-o="aportes" aria-live="polite"></div><div data-g="aportes"></div><div data-o="comecos">${todosOsComecos(k)}</div><p class="nota">Um aporte no primeiro domingo de cada mês, até ${dataBR(R.dia(R.preco.length - 1))}. Valores sem inflação, custos nem imposto. Dólar em reais até ${dataBR(tDe(R.ate))}: Yahoo Finance; Selic: Banco Central do Brasil. É uma conta sobre o passado, e não uma sugestão de aporte.</p>` : "<p>Nesta coleta, o dólar em reais e a Selic não vieram. Os aportes voltam na próxima.</p>"}</section>
      <section class="parte l-antes" aria-labelledby="h-antes">${cabeca("h-antes", "Combinado antes de ver o resultado", false)}${T.antes.map((x) => `<p>${esc(x)}</p>`).join("")}<p><a href="protocolo-laboratorio.md">Ler o protocolo inteiro</a></p>
        <div class="pesquisa"><b>O que a pesquisa diz</b>${T.pesquisa.map((p) => `<p>${esc(`Nível ${p.nivel} (${k.base.niveis[p.nivel]})`)}: ${esc(p.texto)}</p><p class="nota">${p.refs.map(estudo).join("; ")}.</p>`).join("")}</div></section>
      </div>`;
  }

  function ligar(host, k) {
    const {R} = k, e = {regra: k.L.regras[0].id, prazo: 365, queda: k.abre, valor: 500, mes: 0, ano: null}, o = (n) => host.querySelector(`[data-o="${n}"]`), campo = (n) => host.querySelector(`[data-lab="${n}"]`);
    const anosX = (a, b, w) => { const p = [1, 2, 3, 5].find((n) => (b - a) / (365.25 * DIA) / n <= w / 56) || 5, l = []; for (let y = new Date(a).getUTCFullYear() + 1; Date.UTC(y, 0, 1) <= b; y++) if (y % p === 0 || p === 1) l.push(Date.UTC(y, 0, 1)); return l; }, ano = (v) => String(new Date(v).getUTCFullYear());
    const curto = (v) => v >= 1e6 ? `${num(v / 1e6, v % 1e6 ? 1 : 0)} mi` : v >= 1000 ? `${num(v / 1000, v < 1e4 && v % 1000 ? 1 : 0)} mil` : num(v);
    const g1 = host.querySelector('[data-g="casos"]'); g1.classList.add("graf-mina");
    const desenharCasos = criar(g1, () => ({x: {de: k.preco[0][0], ate: k.fim, marcas: anosX, fmt: ano}, y: {log: true, fmt: curto, marcas: (a, b) => { const m = marcasLog(a, b, 6); return m.length > 9 ? m.filter((v) => Math.abs(Math.log10(v) % 1) < 1e-9) : m; }},
      marcos: k.regras[e.regra].casos.map((x) => ({x: tDe(x.dia), nome: ""})), linhas: [{id: "preco", nome: "Bitcoin", curto: "Bitcoin", cor: "--txt", largura: 2.2, pts: k.preco}], guia: k.preco,
      ler: (x, l) => ({titulo: dataBR(x), linhas: l.map(([q, v]) => [q.nome, `US$${NB}${num(v, v < 100 ? 2 : 0)}`])})}), () => `Preço do Bitcoin em dólares, em escala logarítmica, com ${vezes(k.regras[e.regra].casos.length, "marca", "marcas")} nos dias em que a condição apareceu. Use as setas para ler.`);
    let desenharAportes = () => {}, conta = null, espera = 0;
    // só os meses com pelo menos dois aportes; se o ano escolhido não tem o mês, vale o mais próximo, e o campo mostra a troca
    const acertarMes = () => { const l = R.meses.slice(0, -1).map((m) => new Date(R.dia(m))).filter((x) => x.getUTCFullYear() === e.ano).map((x) => x.getUTCMonth()); if (!l.includes(e.mes)) e.mes = e.mes > l.at(-1) ? l.at(-1) : l[0]; campo("mes").querySelectorAll("option").forEach((x) => { x.disabled = !l.includes(+x.value); }); campo("mes").value = String(e.mes); };
    const calcular = () => { const i = R.meses.findIndex((m) => { const x = new Date(R.dia(m)); return x.getUTCFullYear() === e.ano && x.getUTCMonth() === e.mes; }), de = Math.min(i < 0 ? R.meses.length - 2 : i, R.meses.length - 2); conta = aportar(R.preco, R.selic, R.meses.slice(de), e.valor, R.preco.length - 1); };
    if (R) {
      const g2 = host.querySelector('[data-g="aportes"]'), linha = (i) => conta.linhas.map((x) => [R.dia(x[0]), x[i]]); g2.classList.add("graf-mina");
      e.ano = Math.max(new Date(R.dia(R.meses[0])).getUTCFullYear(), new Date(k.fim).getUTCFullYear() - 5); campo("ano").value = String(e.ano); acertarMes(); calcular();
      desenharAportes = criar(g2, () => { const btc = linha(2); return {x: {de: btc[0][0], ate: btc.at(-1)[0], marcas: anosX, fmt: ano}, y: {log: false, min: 0, fmt: curto, marcas: (a, b) => { const p = 10 ** Math.floor(Math.log10(b / 4)), s = [1, 2, 5, 10].map((x) => x * p).find((x) => x >= b / 5), l = []; for (let v = 0; v <= b; v += s) l.push(v); return l; }},
        linhas: [{id: "btc", nome: "Em bitcoin", curto: "Bitcoin", cor: "--marca", corTexto: "--l1", largura: 2.4, pts: btc}, {id: "selic", nome: "Na Selic", curto: "Selic", cor: "--l2", traco: "7 4", pts: linha(3)}, {id: "total", nome: "Aportado", curto: "Aportado", cor: "--txt-2", traco: "2 3", pts: linha(1)}], guia: btc,
        ler: (x, l) => ({titulo: dataBR(x), linhas: l.map(([q, v]) => [q.nome, reais(v)])})}; }, () => `Valor dos aportes em reais: ${reais(conta.bitcoin)} em bitcoin, ${reais(conta.selic)} na Selic e ${reais(conta.total)} aportados. Use as setas para ler.`);
    }
    const pintar = () => { host.querySelectorAll(".seg[data-lab]").forEach((s) => s.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(e[s.dataset.lab]))))); };
    const regra = () => { campo("regra").value = e.regra; o("regra").innerHTML = resultado(k, e.regra, e.prazo); o("casos").innerHTML = tabelaCasos(k, e.regra, e.prazo); o("placar").innerHTML = placar(k, e.prazo); desenharCasos(); };
    const reaisNaTela = () => { if (!R) return; calcular(); o("aportes").innerHTML = aportes(k, conta); desenharAportes(); };
    regra(); o("quedas").innerHTML = parecidas(k, e.queda); reaisNaTela(); pintar();
    host.addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b) return;
      if (b.dataset.regra) { e.regra = b.dataset.regra; regra(); host.querySelector(".l-regra").scrollIntoView({block: "start"}); campo("regra").focus({preventScroll: true}); return; }
      const s = b.closest(".seg[data-lab]"); if (!s) return;
      e[s.dataset.lab] = +b.dataset.v; pintar();
      if (s.dataset.lab === "queda") o("quedas").innerHTML = parecidas(k, e.queda); else regra();
    });
    host.addEventListener("change", (ev) => { const n = ev.target.dataset.lab; if (!n) return; if (n === "regra") { e.regra = ev.target.value; regra(); } else if (n === "mes" || n === "ano") { e[n] = +ev.target.value; acertarMes(); reaisNaTela(); } });
    host.addEventListener("input", (ev) => { if (ev.target.dataset.lab !== "valor") return; const v = ev.target.value.trim() === "" ? NaN : Number(ev.target.value), vale = v >= 1 && v <= MAXIMO;
      ev.target.setAttribute("aria-invalid", String(!vale)); host.querySelector("#valor-aviso").textContent = vale ? "" : `Escreva um valor de ${reais(1)} a ${reais(MAXIMO)}.`;
      o("aportes").hidden = host.querySelector('[data-g="aportes"]').hidden = !vale;      // sem valor válido, o resultado anterior não fica na tela
      clearTimeout(espera); if (vale) { e.valor = v; espera = setTimeout(reaisNaTela, 350); } });
    return () => { desenharCasos(); desenharAportes(); };
  }
  raiz.SalaDeLaboratorio = {montar, html, ligar, ficha: () => null, aportar, comecos, primeirosDomingos, leitura};
})(this);
