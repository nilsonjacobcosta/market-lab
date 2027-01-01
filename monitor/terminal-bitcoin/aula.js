/* Aula prática das salas Quem compra e Derivativos. Três partes: a leitura de agora, o roteiro para a pessoa fazer a dela e o texto para levar a
   uma IA. Tudo sai de regras fixas sobre o terminal.json: nenhuma IA escreve na hora. As regras, os limites e as fontes estão em roteiros/README.md.
   O mesmo arquivo gera, no GitHub, os textos que as IAs leem (scripts/terminal/gerar_leitura.js). */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado, {DIA, tDe} = raiz.ContasPorMercado, {num, dataBR} = raiz.CartoesPorMercado;
  const com = (x, c = 0) => num(Math.abs(x), c), dia = (s) => dataBR(typeof s === "number" ? s : tDe(s)), dif = (x, c = 0) => `${com(x, c)} a ${x < 0 ? "menos" : "mais"}`, lista = (l) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`;
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], mesDe = (s) => { const x = new Date(tDe(s)); return `${MESES[x.getUTCMonth()]} de ${x.getUTCFullYear()}`; };
  const SITE = "https://nilsonjacobcosta.github.io/market-lab/monitor/terminal-bitcoin/", DADOS = "https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/", PASTA = "https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/main/roteiros/";
  // [pequena demais para ler, rara]: a mediana e perto dos 10% maiores das mudanças em 4 semanas; a do IBIT é escolha didática, porque a série é curta
  const LIMITE = {ibit: [1, 10], faixa: [.3, .7], faixas: [.2, .6], recentes: [1, 3], binance: [6, 15], chicago: [6, 16], saldo: [7000, 17000], taxa: [3, 20], oscilacao: [4, 12]};
  const tam = (q, x) => Math.abs(x) < LIMITE[q][0] ? 0 : Math.abs(x) < LIMITE[q][1] ? 1 : 2, TAMANHO = ["Mudança pequena demais para ler", "Mudança de tamanho comum", "Mudança rara neste histórico"];
  const ateODia = (pts, t) => pts.filter(([q]) => q <= t).at(-1), perto = (pts, t) => pts.reduce((m, p) => Math.abs(p[0] - t) < Math.abs(m[0] - t) ? p : m);
  const PERGUNTAS = ["Qual é o número, e de que data?", "Comparado com quando?", "Qual é a prova?", "Que outra explicação cabe?"];

  const ROTEIRO = {compra: [["Anote o número e a data.", "Cartão “O maior fundo dos EUA”. Depois, “As moedas por tamanho do endereço”."], ["Compare com o próprio passado, no mesmo prazo.", "30 dias com 30 dias. A tabela da empresa é por ano, e o quadro dos fundos, por trimestre. Mudou menos que o mínimo? Escreva “pequena demais para ler” e pare. Mínimos: 1% no IBIT, cerca de 60 mil moedas em uma faixa e 200 mil nas moedas recentes."], ["Diga qual é a prova.", "Documento na SEC, número divulgado pelo fundo ou leitura da rede? Leia a nota no pé de cada cartão."], ["Procure outra explicação.", "Olhe a faixa vizinha de endereços e o cartão “Moedas que mudaram de lugar há pouco”."], ["Escreva a sua leitura em uma frase.", "Use o modelo abaixo, com o que dá e o que não dá para saber."]],
    derivativos: [["Anote o número e a data.", "Cartão “Contratos abertos”: uma linha para a Binance e outra para Chicago."], ["Compare com o próprio passado, no mesmo prazo.", "Use o gráfico e compare com a média das semanas em volta de quatro semanas antes, e não com um dia só. A taxa é de um mês fechado: não a junte com números mais novos. Mudou menos que o mínimo? Escreva “pequena demais para ler” e pare. Mínimos: 6% nos contratos, 7 mil bitcoins no saldo dos fundos, 4 pontos na oscilação e 3 na taxa. Se a resposta muda conforme o dia escolhido, escreva “depende do dia” e pare."], ["Diga qual é a prova.", "Relatório da CFTC ou média da Binance? Leia a nota no pé de cada cartão."], ["Procure outra explicação.", "Em “Quem está de cada lado em Chicago”, pergunte o que o fundo pode ter fora do contrato."], ["Escreva a sua leitura em uma frase.", "Use o modelo abaixo, com o que dá e o que não dá para saber."]]};
  const CASADA = ["Operação casada", "ter o bitcoin, ou cotas de um fundo, e vender o contrato ao mesmo tempo, para ganhar a diferença entre os dois preços."];
  const TERMOS = {compra: [["IBIT", "o maior fundo de bitcoin dos EUA. Ele é negociado em bolsa e guarda bitcoins em nome de quem tem cotas."], ["Cota", "um pedaço do fundo. Quem compra cotas não guarda o bitcoin: o fundo guarda."], ["Fundo alavancado", "fundo que assume posições maiores que o dinheiro que tem."], ["Resgate", "quando alguém devolve cotas e recebe o dinheiro de volta."], ["Leitura da rede", "o que o registro público do bitcoin mostra: endereços e quantidades, sem o nome do dono."], ["Baleia", "apelido de quem tem muito bitcoin."], ["SEC", "o órgão que regula o mercado de ações e fundos dos EUA."], CASADA],
    derivativos: [["Contrato aberto", "um acordo sobre o preço do bitcoin que ainda não foi encerrado."], ["Comprado e vendido", "os dois lados de cada contrato. O comprado ganha se o preço sobe; o vendido, se cai."], ["Fundo alavancado", "fundo que assume posições maiores que o dinheiro que tem."], ["Contrato perpétuo", "contrato sem data para acabar. Um lado paga uma taxa ao outro para o preço dele ficar perto do bitcoin."], ["Opção", "o direito de comprar ou vender por um preço combinado. Funciona parecido com um seguro."], ["Oscilação embutida", "quanto balanço o preço das opções supõe daqui para a frente, sem dizer a direção."], ["CFTC", "o órgão que regula os contratos futuros dos EUA."], CASADA]};
  // a base é a média das leituras de 3 a 5 semanas antes: um dia só fazia a conclusão virar de um dia para o outro, depois de um susto
  function quatroAntes(pts, t) {
    const q = pts.filter(([x]) => t - x >= 21 * DIA && t - x <= 35 * DIA); if (!q.length) return null;
    return {pts: q, t: perto(q, t - 28 * DIA)[0], media: q.reduce((a, x) => a + x[1], 0) / q.length, menor: q.reduce((m, x) => x[1] < m[1] ? x : m), maior: q.reduce((m, x) => x[1] > m[1] ? x : m), fim: q.at(-1)[0], quando: q.length > 1 ? `a média de ${dia(q[0][0])} a ${dia(q.at(-1)[0])}` : dia(q[0][0])};
  }
  // subiu contra um dia da base e caiu contra outro, as duas acima do mínimo: a resposta é do dia escolhido, e não do mercado
  const depende = (id, menor, maior, dif) => dif(menor) >= LIMITE[id][0] && dif(maior) <= -LIMITE[id][0];
  const variou = (b, fmt) => `Antes, de ${dia(b.pts[0][0])} a ${dia(b.fim)}, variou de ${fmt(b.menor[1])} a ${fmt(b.maior[1])}.`;
  const DEPENDE = "Depende do dia de comparação", porDia = (b, hoje, fmt) => `Depende do dia de comparação. Contra ${dia(b.menor[0])} (${fmt(b.menor[1])}), subiu; contra ${dia(b.maior[0])} (${fmt(b.maior[1])}), caiu. O número mexeu muito naquelas semanas, e a leitura certa é não dizer que aumentou nem que diminuiu.`;
  const PEQUENA = "A mudança é pequena demais para ler. Aqui, a leitura certa é não concluir nada.";
  const explica = (p) => p.dep || p.so || (p.t === 0 && !p.nivel ? PEQUENA : `Pode ser ${p.a}. Ou ${p.b}.`), decide = (p) => p.dep || p.so || (p.t === 0 && !p.nivel) ? "" : p.separa;

  // ---------- Quem compra ----------
  function compra(k, dd) {
    const {m, T, fundo: f, empresa: e} = k, P = {}, nome = (id) => `os endereços ${T.faixas[id][1]}`, ids = Object.keys(T.faixas).filter((x) => m.faixas[x] && m.faixas[x].mudou[30] != null), mu = (id) => m.faixas[id].mudou[30], mes = `De ${dia(k.fim - 30 * DIA)} a ${dia(k.fim)}.`, pontos = (x) => `${com(x, 1)} ponto${Math.abs(x) >= 2 ? "s" : ""} do total de moedas`;
    if (f && f.mes_antes) {
      const d = f.bitcoins - f.mes_antes[1], p = d / f.mes_antes[1] * 100, q = ateODia(f.pts, tDe(f.em) - 13 * DIA), p2 = q && q[0] > tDe(f.mes_antes[0]) ? (f.bitcoins / q[1] - 1) * 100 : null, t = tam("ibit", p);
      // a outra ponta de uma operação casada apareceria no saldo dos fundos alavancados, em Chicago
      const c = (dd && dd.derivativos || {}).cme, s = c && c.dias.map((w, i) => [tDe(w), c.saldo.alavancados[i]]), s0 = s && ateODia(s, tDe(f.mes_antes[0]) + 4 * DIA), s1 = s && ateODia(s, tDe(f.em) + DIA), ds = s0 && s1 && tDe(f.em) - s1[0] < 10 * DIA && tDe(f.mes_antes[0]) - s0[0] < 10 * DIA && s1[0] > s0[0] ? s1[1] - s0[1] : null;
      const volta = f.pts.filter(([w]) => Math.abs(w - tDe(f.mes_antes[0])) <= 7 * DIA), b = volta.length > 2 && {menor: volta.reduce((m, y) => y[1] < m[1] ? y : m), maior: volta.reduce((m, y) => y[1] > m[1] ? y : m)}, dep = !!b && depende("ibit", b.menor[1], b.maior[1], (y) => (f.bitcoins / y - 1) * 100);
      P.ibit = {nome: "O maior fundo dos EUA (IBIT)", t: dep ? 0 : t, dep: dep && porDia(b, f.bitcoins, (y) => num(y)), medida: `${com(p, 1)}%`, lado: t && !dep ? Math.sign(d) : 0, d, p2, desde: q && q[0], numero: `Em ${dia(f.mes_antes[0])}, o IBIT tinha ${num(f.mes_antes[1])} bitcoins. Em ${dia(f.em)}, tinha ${num(f.bitcoins)}: ${dif(d)} (${com(p, 1)}%).${p2 == null ? "" : ` Desde ${dia(q[0])}, a mudança foi de ${com(p2, 1)}% a ${p2 < 0 ? "menos" : "mais"}${Math.abs(p2) < 1 ? ", pequena demais para ler" : ""}.`}`,
        quando: `De ${dia(f.mes_antes[0])} a ${dia(f.em)}.`, prova: "Quantidade divulgada pelo fundo e lida pelo site CoinBucha. É um fundo só, e não todos.", a: d < 0 ? "dinheiro saindo do bitcoin por esse caminho" : "mais procura por bitcoin por esse caminho", b: d < 0 ? "troca para outro fundo, ou fim de operações casadas" : "operações casadas, com as cotas de um lado e o contrato vendido do outro",
        separa: `Os números diários dos outros fundos, que a sala não tem.${ds == null || Math.abs(ds) < LIMITE.saldo[0] ? "" : ` Sobre a operação casada há uma pista: no mesmo prazo, os fundos alavancados ficaram com ${com(ds)} bitcoins a mais ${ds < 0 ? "vendidos" : "comprados"} em Chicago, e isso ${(d < 0) === (ds > 0) ? "combina com" : "não combina com"} ${d < 0 ? "o fim" : "o começo"} delas.`}`};
    }
    if (ids.length > 1) {
      const maior = ids.reduce((x, y) => Math.abs(mu(y)) > Math.abs(mu(x)) ? y : x), i = ids.indexOf(maior), viz = [ids[i - 1], ids[i + 1]].filter((x) => x && mu(x) && Math.sign(mu(x)) === -Math.sign(mu(maior))).sort((x, y) => Math.abs(mu(y)) - Math.abs(mu(x)))[0], espelho = !!viz && Math.abs(mu(maior) + mu(viz)) < Math.abs(mu(maior)) / 4;
      const g = ["de_1mil_a_10mil", "mais_de_10mil"].filter((x) => ids.includes(x)), soma = g.length === 2 ? mu(g[0]) + mu(g[1]) : null, pt = mu(maior) / m.total * 100, par = [maior, viz], t = tam("faixa", pt);
      P.faixas = {nome: "Os endereços por tamanho", t, medida: pontos(pt), lado: soma != null && tam("faixas", soma / m.total * 100) ? Math.sign(soma) : 0, soma, maior, viz, espelho, cruza: espelho && par.includes("de_100_a_1mil") && par.includes("de_1mil_a_10mil"), numero: `Em 30 dias, ${nome(maior)} passaram a somar ${dif(mu(maior))}${viz ? `, e ${nome(viz)}, ${dif(mu(viz))}` : ""}.${soma == null ? "" : ` Somando as duas faixas acima de mil, são ${dif(soma)}.`}`,
        quando: mes, prova: "Leitura da rede, que mostra endereços, e não donos.", a: espelho ? "endereços trocando de faixa, sem nenhuma negociação" : mu(maior) > 0 ? "donos aumentando o que têm" : "donos reduzindo o que têm", b: espelho ? "negociação entre donos diferentes" : "uma corretora ou um fundo reorganizando o que guarda", separa: "O nome dos donos, que a rede não mostra."};
    }
    if (m.recentes.mudou[30] != null) {
      const d = m.recentes.mudou[30], pt = d / m.total * 100, s = k.recentes, saltos = s.slice(4).map((x, i) => x[1] - s[i][1]), recorde = d > 0 && tam("recentes", pt) === 2 && saltos.length > 100 && saltos.at(-1) >= Math.max(...saltos), u = s.slice(-5), passos = u.slice(1).map((x, i) => x[1] - u[i][1]), subida = passos.length === 4 ? passos.reduce((x, y) => x + y, 0) : 0, fatia = subida > 0 ? Math.max(...passos) / subida : null;
      P.recentes = {nome: "As moedas que mudaram de lugar", t: tam("recentes", pt), medida: pontos(pt), lado: 0, d, numero: `${num(m.recentes.parte, 0)}% das moedas se moveram nos últimos 150 dias. Um mês antes, eram cerca de ${num(m.recentes.parte - pt, 0)}%. Em 30 dias, esse grupo ${d < 0 ? "diminuiu" : "cresceu"} ${com(d)} moedas.${recorde ? ` É o maior salto em quatro semanas da série, que começa em ${new Date(s[0][0]).getUTCFullYear()}.` : ""}`,
        quando: mes, prova: "Leitura da rede. Mudar de lugar não é o mesmo que ser vendida.", a: d < 0 ? "menos gente mexendo nas moedas" : "vários donos negociando moedas que estavam paradas", b: d < 0 ? "moedas que se moveram juntas completando 150 dias" : "uma corretora ou um fundo trocando de cofre", separa: d < 0 ? "O gráfico do grupo: uma saída de uma vez só combina mais com a segunda." : `O nome dos donos, que a rede não mostra.${fatia == null ? "" : fatia < .6 ? " A alta se espalhou por várias semanas, e isso não decide: várias trocas de cofre também se espalham." : " Uma pista: quase toda a alta veio em uma semana, o que combina com uma transferência única."}`};
    }
    if (e) {
      const antes = e.fins_de_ano.filter(([x]) => tDe(e.em) - tDe(x) >= 30 * DIA).at(-1), c = e.preco_contra_custo;
      if (antes) { const d = e.bitcoins - antes[1];
        P.empresa = {nome: `A empresa que mais guarda (${e.nome})`, t: null, lado: 0, d, numero: `A ${e.nome} tinha ${num(e.bitcoins)} bitcoins em ${dia(e.em)}, ${d ? dif(d) : "o mesmo"} que em ${dia(antes[0])}. Pagou em média US$ ${num(e.custo_medio)}, e o preço de ${dia(k.fim)} estava ${Math.abs(c) < .5 ? "perto disso" : `${com(c)}% ${c < 0 ? "abaixo" : "acima"} disso`}.`,
          quando: `De ${dia(antes[0])} a ${dia(e.em)}. É outro prazo: use só como contexto.`, prova: "Documento entregue à SEC. É a prova mais firme da sala.", so: "O documento diz quanto ela tem e quanto pagou. Não diz por que comprou, e a sala não mostra o ritmo deste mês."}; }
    }
    const I = P.ibit, F = P.faixas, R = P.recentes, l = [I, F].filter((x) => x && x.lado), mistas = l.length === 2 && l[0].lado !== l[1].lado, mesma = l.length === 2 && !mistas, frases = [];
    if (mistas) frases.push(`As pistas do mês não contam uma história única: o fundo ${I.lado > 0 ? "aumentou" : "diminuiu"}, e os endereços com mais de mil bitcoins passaram a somar ${F.lado > 0 ? "mais" : "menos"} moedas.`); else if (mesma) frases.push(`As pistas do mês apontam para o mesmo lado: o fundo e os endereços grandes ficaram com ${I.lado > 0 ? "mais" : "menos"} moedas. Parte pode ser a mesma moeda contada duas vezes, porque o fundo também guarda em endereços grandes.`);
    else frases.push(l.length ? `Das duas pistas que indicam direção, só uma dá para ler: ${l[0] === I ? "o fundo" : "os endereços grandes"}. Com uma só, não dá para falar do mercado.` : "Nenhuma das duas pistas que indicam direção, o fundo e os endereços grandes, dá para ler nesta coleta.");
    if (F && F.cruza && F.lado) frases.push(`Boa parte ${F.lado > 0 ? "do aumento" : "da redução"} nos endereços grandes pode ser só endereço que ${F.lado > 0 ? "passou de" : "ficou abaixo de"} mil bitcoins: a faixa vizinha mudou quase o mesmo, para o outro lado.`);
    else if (F && F.t && F.espelho) frases.push("Uma faixa de endereços mudou quase o mesmo que a vizinha, para o outro lado. Isso combina com endereço trocando de faixa, mas não descarta negociação.");
    if (mistas) frases.push(F.lado > 0 ? "Também pode ser que outros donos grandes tenham aumentado enquanto o fundo devolvia moedas. A sala não separa as duas." : "Também pode ser que donos grandes tenham reduzido enquanto o fundo recebia dinheiro. A sala não separa as duas.");
    if (I && I.t && I.p2 != null && Math.abs(I.p2) < 1) frases.push(`No fundo, a ${I.d < 0 ? "queda" : "alta"} veio antes de ${dia(I.desde)}. Desde então, a mudança é pequena demais para ler.`);
    if (R && R.t === 2) frases.push(R.d > 0 ? "Muitas moedas mudaram de lugar, mais do que o comum. Isso combina com negociação e também com troca de cofre." : "O grupo das moedas recentes encolheu mais do que o comum. Pode ser menos movimento, ou moedas que se moveram juntas completando 150 dias.");
    const parte = e && f ? (e.bitcoins + f.bitcoins) / m.total * 100 : null, palpites = [], D = {};
    if (parte != null) palpites.push({pergunta: `A empresa ${e.nome} e o fundo IBIT aparecem muito nas notícias. Juntos, guardam que parte de todos os bitcoins?`, opcoes: ["Menos de 10%", "De 10% a 50%", "Mais de 50%"], certa: parte < 10 ? 0 : parte <= 50 ? 1 : 2, explica: `São ${num(parte, 1)}%. A maior parte das moedas está com outros donos. Por isso, o que os dois fazem não é “o mercado”.`});
    else palpites.push({pergunta: "Um endereço com 5 mil bitcoins aparece na rede. O que dá para afirmar?", opcoes: ["Uma pessoa muito rica comprou", "Alguém controla essas moedas, sem saber quem", "O preço está perto de subir"], certa: 1, explica: "Pode ser uma pessoa, um fundo ou uma corretora com muitos clientes. A rede não traz o nome."});
    if (F && F.t && F.viz) palpites.push({pergunta: `Uma faixa de endereços ${mu(F.maior) > 0 ? "cresceu" : "encolheu"} em 30 dias. O que olhar primeiro, antes de dizer que alguém ${mu(F.maior) > 0 ? "comprou" : "vendeu"}?`, opcoes: ["O preço do dia", "A faixa vizinha", "As notícias"], certa: 1, explica: `Se uma faixa muda quase o mesmo que a vizinha, para o outro lado, pode ser só endereço trocando de faixa. ${F.espelho ? "É o que aparece hoje." : "Hoje os tamanhos são diferentes, então isso não explica tudo."}`});
    else palpites.push({pergunta: "Um número da sala mudou pouco em 30 dias. Qual é a leitura mais honesta?", opcoes: ["Algo grande está começando", "Não há mudança que dê para ler", "O mercado parou"], certa: 1, explica: "Todo número balança um pouco. Cada pista desta aula tem um mínimo, e abaixo dele não se conclui nada."});
    const of = f && (k.fundos ? k.fundos.itens : []).find((x) => x.nome === f.nome), dr = of ? of.agora - of.antes : 0, da = of ? f.bitcoins - of.antes : 0;
    if (dr * da < 0) D.datas = [["Aluno", `No relatório até ${dia(k.fundos.ate)}, o IBIT tem ${dif(dr)} no ano. No número diário até ${dia(f.em)}, tem ${dif(da)}. Um dos dois está errado?`], ["Professor", `Nenhum. Os dois começam em ${dia(k.fundos.de)}, mas param em datas diferentes. Entre uma e outra, o fundo ${da < dr ? "encolheu" : "cresceu"}.`], ["Aluno", "Então, sem a data, o número engana."]];
    if (F && F.soma != null && F.lado > 0) D.baleias = [["Aluno", `As “baleias” compraram ${com(F.soma)} bitcoins neste mês, não foi?`], ["Professor", `Os endereços com mais de mil somam ${com(F.soma)} a mais, mas endereço não é dono. Pode ser compra, ou uma corretora juntando o que já guardava. A rede não separa as duas.`]];
    if (I && I.lado < 0) D.saida = [["Aluno", `O IBIT perdeu ${com(I.d)} bitcoins. As pessoas estão largando o bitcoin?`], ["Professor", "Houve mais resgate do que aplicação nesse fundo. Para onde o dinheiro foi, o número não mostra: pode ter ido para outro fundo."]];
    D.geral = [["Aluno", "Se alguém comprou muito, o preço tem de subir, certo?"], ["Professor", "Todo bitcoin comprado foi vendido por alguém. O preço depende de quem tinha mais pressa, e isso esta sala não mostra."]];
    const falas = Object.values(D);
    return {id: "compra", titulo: "Quem está comprando, e como saber?", abertura: "Imagine a manchete: “os grandes estão comprando”. Como conferir? Nesta sala, cada número prova uma coisa e esconde outra. Antes de ver os números, dê o seu palpite.", palpites, pistas: [I, F, R, P.empresa].filter(Boolean),
      historia: {pergunta: "O fundo e os endereços grandes contam a mesma história?", opcoes: ["Sim, foram para o mesmo lado", "Não, foram para lados opostos", "Não dá para dizer: falta pista que dê para ler"], certa: mistas ? 1 : mesma ? 0 : 2, explica: frases[0]}, frases, dialogos: [falas[0], falas[1] || falas[0]],
      limites: ["Quem está do outro lado: todo bitcoin comprado foi vendido por alguém.", "O que fizeram os outros donos, que têm a maior parte das moedas.", "Se o preço sobe ou cai depois."], roteiro: ROTEIRO.compra};
  }

  // ---------- Derivativos ----------
  // quanto os 4 dias mais agitados pesam na oscilação de 30 dias, e o comum no último ano
  function peso4(d, em) {
    const v = d.diario.valores.preco, de = tDe(d.diario.de), ate = Math.round((tDe(em) - de) / DIA), r = v.map((x, i) => i && x && v[i - 1] ? Math.log(x / v[i - 1]) ** 2 : null);
    const conta = (i) => { const q = r.slice(i - 29, i + 1); if (i < 30 || q.length < 30 || q.some((x) => x == null)) return null; const o = [...q].sort((a, b) => b - a), s = o.reduce((a, b) => a + b, 0); return s ? o.slice(0, 4).reduce((a, b) => a + b, 0) / s * 100 : null; };
    const todos = r.map((_, i) => i <= ate ? conta(i) : null).filter((x) => x != null).sort((a, b) => a - b), hoje = conta(ate);
    return hoje == null || todos.length < 200 ? null : [hoje, todos[Math.floor(todos.length / 2)]];
  }
  // o saldo mudou de quanto, para que lado e cruzando ou não o zero: cada caso tem o seu nome e as suas explicações
  function mudancaDoSaldo(antes, z) {
    const menos = z < antes, casou = "operações casadas, com o bitcoin ou as cotas de um lado e o contrato vendido do outro";
    if (antes < 0 && z > 0) return ["passaram de vendidos a comprados", "aposta na alta", "fim de operações casadas", -1]; if (antes > 0 && z < 0) return ["passaram de comprados a vendidos", "aposta na queda, ou proteção do que já têm", casou, 1];
    if (z > 0) return menos ? ["ficaram menos comprados", "menos aposta na alta", "contratos vendidos em operações casadas", 1] : ["ficaram mais comprados", "aposta na alta", "proteção de quem está vendido em outro lugar", 0];
    return menos ? ["ficaram mais vendidos", "aposta na queda, ou proteção do que já têm", casou, 1] : ["ficaram menos vendidos", "menos aposta na queda", "fim de operações casadas", -1];
  }
  function derivativos(k, d) {
    const {taxa: x, abertos: a, cme: c, esperada: v} = k, P = {}, preco = (s) => d.diario.valores.preco[Math.round(((typeof s === "number" ? s : tDe(s)) - tDe(d.diario.de)) / DIA)];
    const qb = a && quatroAntes(k.pAbertos, tDe(a.em)), qc = c && quatroAntes(k.pCme, tDe(c.em)), qv = v && quatroAntes(k.pEsp, tDe(v.em));
    const picoEm = (pts, t0, t1, base, folga) => { const l = pts.filter(([t]) => t > t0 && t < t1); if (!l.length) return null; const p = l.reduce((m, y) => y[1] > m[1] ? y : m); return p[1] > base + folga ? p : null; };
    if (qb) {
      const antes = qb.media, p = (a.valor / antes - 1) * 100, usd = qb.pts.map(([w, y]) => preco(w) && y * preco(w)), q = preco(a.em) && usd.every(Boolean) ? (a.valor * preco(a.em) / (usd.reduce((m, y) => m + y, 0) / usd.length) - 1) * 100 : null, dep = depende("binance", qb.menor[1], qb.maior[1], (y) => (a.valor / y - 1) * 100);
      P.binance = {nome: "Os contratos abertos na Binance", t: dep ? 0 : tam("binance", p), dep: dep && porDia(qb, a.valor, (y) => num(y)), medida: `${com(p, 1)}%`, p, numero: dep ? `Havia contratos sobre ${num(a.valor)} bitcoins em ${dia(a.em)}. ${variou(qb, (y) => num(y))}` : `Havia contratos sobre ${num(a.valor)} bitcoins em ${dia(a.em)}, ${com(p, 1)}% a ${p < 0 ? "menos" : "mais"} que ${qb.quando}.${q == null ? "" : ` Em dólares, o total foi ${com(q)}% ${q < 0 ? "menor" : "maior"}${q < 0 && p > 0 ? ", porque o preço do bitcoin caiu no período" : q > 0 && p < 0 ? ", porque o preço do bitcoin subiu no período" : ""}.`}`, quando: `${dia(a.em)} contra ${qb.quando}.`, prova: "Média daquele dia, lida uma vez por semana, só na Binance.",
        a: p > 0 ? "aposta nova, na alta e na queda" : "posições encerradas por escolha", b: p > 0 ? "proteção de quem já tem bitcoin" : "posições encerradas à força, depois de um movimento brusco", separa: p > 0 ? "A posição de cada participante, que a bolsa não divulga." : "O total de posições encerradas à força, que a sala não tem."};
    }
    if (qc) {
      const antes = qc.media, t0 = qc.fim, z = c.abertos.at(-1), dep = depende("chicago", qc.menor[1], qc.maior[1], (y) => (z / y - 1) * 100), p = (z / antes - 1) * 100, h = k.pCme.slice(0, -1), menor = h.filter((y) => y[1] <= z).at(-1), maior = h.filter((y) => y[1] >= z).at(-1), fim = tDe(c.em), longe = (y) => y && fim - y[0] > 365 * DIA, pico = picoEm(k.pCme, t0, fim, Math.max(z, antes), .06 * Math.max(z, antes)), mesT = (t) => mesDe(new Date(t).toISOString().slice(0, 10));
      P.chicago = {nome: "Os contratos abertos em Chicago", t: dep ? 0 : tam("chicago", p), dep: dep && porDia(qc, z, (y) => num(y)), medida: `${com(p, 1)}%`, p, numero: dep ? `Havia contratos sobre ${num(z)} bitcoins em ${dia(c.em)}. ${variou(qc, (y) => num(y))}` : `Havia contratos sobre ${num(z)} bitcoins em ${dia(c.em)}, ${com(p, 1)}% a ${p < 0 ? "menos" : "mais"} que ${qc.quando}${pico ? `, com um pico de ${num(pico[1])} em ${dia(pico[0])}` : ""}.${longe(menor) ? ` É o menor nível desde ${mesT(menor[0])}.` : longe(maior) ? ` É o maior nível desde ${mesT(maior[0])}.` : ""}`, quando: `${dia(c.em)} contra ${qc.quando}.`, prova: "Relatório da CFTC.", a: p > 0 ? "aposta nova, na alta e na queda" : "posições encerradas por escolha", b: p > 0 ? "operações casadas com fundos de bitcoin" : "contratos que venceram e não foram refeitos", separa: p > 0 ? "A outra ponta de cada operação, que o relatório não mostra." : "A posição separada por vencimento, que a sala não tem."};
    }
    const s = k.saldos && k.saldos.alavancados, qs = c && s && quatroAntes(s, tDe(c.em));
    if (qs) {
      const z = s.at(-1)[1], t0 = qs.t, antes = Math.round(qs.media), q = z - antes, dep = depende("saldo", qs.menor[1], qs.maior[1], (y) => z - y), lado = (y) => y ? `${com(y)} bitcoins a mais ${y < 0 ? "vendidos do que comprados" : "comprados do que vendidos"}` : "os dois lados iguais", ib = ((d.compra || {}).fundo || {}).serie, pi = ib && ib.map(([w, y]) => [tDe(w), y]), i0 = pi && ateODia(pi, t0), i1 = pi && ateODia(pi, tDe(c.em)), di = i0 && i1 && i0[0] < i1[0] && t0 - i0[0] <= 5 * DIA && tDe(c.em) - i1[0] <= 5 * DIA ? i1[1] - i0[1] : null, [fez, pa, pb, casada] = mudancaDoSaldo(antes, z);
      P.saldo = {nome: "Os fundos alavancados em Chicago", t: dep ? 0 : tam("saldo", q), dep: dep && porDia(qs, z, (y) => `${y < 0 ? "−" : ""}${com(y)}`), medida: `${com(q)} bitcoins`, z, antes, q, fez, numero: `Em ${dia(c.em)}, esses fundos estavam com ${lado(z)}. ${dep ? variou(qs, lado) : `Antes, n${qs.quando}, ${antes && Math.sign(antes) === Math.sign(z) ? `eram ${com(antes)}` : `eram ${lado(antes)}`}.`}`, quando: `${dia(c.em)} contra ${qs.quando}.`, prova: "Relatório da CFTC. Ele mostra a ponta do contrato, e não o que o fundo tem fora dele.", a: pa, b: pb,
        separa: `A outra ponta da operação, que o relatório não mostra.${!casada || di == null ? "" : ` Uma pista: de ${dia(i0[0])} a ${dia(i1[0])}, o IBIT ficou com ${com(di)} bitcoins a ${di < 0 ? "menos" : "mais"}, e isso ${di * casada > 0 ? "combina com" : "não combina com"} ${casada > 0 ? "o começo" : "o fim"} de operações casadas. Mas um fundo só não prova.`}`};
    }
    if (qv) {
      const antes = qv.media, t0 = qv.fim, q = v.valor - antes, dep = depende("oscilacao", qv.menor[1], qv.maior[1], (y) => v.valor - y), o = v.ocorrida.at(v.dias.indexOf(v.em)), w = o == null ? null : peso4(d, v.em), pico = picoEm(k.pEsp, t0, tDe(v.em), Math.max(v.valor, antes), LIMITE.oscilacao[0]);
      P.oscilacao = {nome: "A oscilação embutida nas opções", t: dep ? 0 : tam("oscilacao", q), dep: dep && porDia(qv, v.valor, (y) => `${num(y)}%`), medida: `${com(q, 0)} pontos`, q, o, sobra: o == null ? null : o - v.valor, pico, numero: `Em ${dia(v.em)}, o preço das opções embutia ${num(v.valor, 0)}% ao ano. ${dep ? variou(qv, (y) => `${num(y)}%`) : `Antes, n${qv.quando}, eram ${num(antes, 0)}%${pico ? `, com um pico de ${num(pico[1], 0)}% em ${dia(pico[0])}` : ""}.`}`,
        extra: o == null ? "" : `Nos 30 dias anteriores, o preço oscilou no ritmo de ${num(o, 0)}% ao ano.${w ? ` Os quatro dias mais agitados fizeram ${num(w[0], 0)}% dessa conta, ${Math.abs(w[0] - w[1]) < 10 ? "perto do comum" : w[0] > w[1] ? "acima do comum" : "abaixo do comum"} no último ano, que foi ${num(w[1], 0)}%.` : ""}`, quando: `${dia(v.em)} contra ${qv.quando}.`, prova: "Índice de opções da Binance. Ele inclui o que se paga a mais por proteção.",
        a: q < 0 ? "menos gente procurando proteção" : "mais gente procurando proteção", b: q < 0 ? "mais gente disposta a oferecer opções" : "menos gente disposta a oferecer opções", separa: "O volume de opções negociadas, que a sala não tem."};
    }
    if (x && k.pTaxa.length > 1) {
      const antes = k.pTaxa.at(-2)[1], q = x.valor - antes, r = (y) => `${y < -.05 ? "−" : ""}${com(y, 1)}%`, novo = Math.max(...[a, c, v].filter(Boolean).map((y) => tDe(y.em)), 0), velha = !!novo && new Date(novo).toISOString().slice(0, 7) !== x.em.slice(0, 7), fora = x.valor < 0 || x.valor > 14;
      P.taxa = {nome: "A taxa dos contratos perpétuos", t: tam("taxa", q), medida: `${com(q, 1)} ${Math.abs(q) < 2 ? "ponto" : "pontos"}`, q, velha, nivel: fora, numero: `Em ${mesDe(x.em)}, a média foi de ${r(x.valor)} ao ano. No mês anterior, ${r(antes)}.`, quando: `Meses fechados.${velha ? " Os outros números da sala são mais novos." : ""}`, prova: "Média do mês, só da Binance. A fórmula já embute um juro fixo de cerca de 11% ao ano.",
        so: fora ? "" : `${tam("taxa", q) ? "" : "A mudança no mês é pequena demais para ler. "}${x.valor < 10 ? "O nível diz algo: abaixo do juro de 11% embutido na fórmula, ele mostra que, em parte do mês, o preço do contrato ficou abaixo do preço do bitcoin. Não é retrato de pressa pela alta." : "O nível está perto do juro de 11% embutido na fórmula: não mostra pressa de nenhum lado."}`,
        a: x.valor < 0 ? "mais procura por aposta na queda" : "pressa de quem aposta na alta durante o mês todo", b: x.valor < 0 ? "proteção de quem já tem bitcoin" : "poucos dias de euforia puxando a média", separa: x.valor < 0 ? "A posição de cada participante, que a bolsa não divulga." : "A taxa dia a dia, que a sala resume em média."};
    }
    const B = P.binance, H = P.chicago, S = P.saldo, O = P.oscilacao, X = P.taxa, dir = (q) => q.t ? Math.sign(q.p) : 0, duas = B && H, caso = !duas ? 4 : !dir(B) && !dir(H) ? 3 : dir(B) === dir(H) ? 0 : !dir(B) || !dir(H) ? 1 : 2, frases = [], mov = (q) => q.p > 0 ? "cresceram" : "diminuíram";
    frases.push([duas && `Nas duas bolsas, os contratos abertos ${mov(B)}. Isso muda o tamanho do que está em jogo, e não diz a direção.`, duas && (() => { const [um, outro, n, no] = dir(B) ? [B, H, "Na Binance", "em Chicago"] : [H, B, "Em Chicago", "na Binance"]; return `${n}, os contratos abertos ${mov(um)}; ${no}, ${outro.dep ? "dizer se cresceram ou diminuíram depende do dia de comparação" : "a mudança é pequena demais para ler"}. Não dá para falar em “o mercado” como um só.`; })(), duas && `As bolsas foram para lados opostos: na Binance, os contratos ${mov(B)}; em Chicago, ${mov(H)}. Não dá para falar em “o mercado” como um só.`, "Em nenhuma das duas bolsas a mudança nos contratos abertos dá para ler.", "Falta dado recente de pelo menos uma das bolsas. Não dá para comparar as duas."][caso]);
    if (S && S.t) frases.push(`Os fundos alavancados ${S.fez}${S.t === 2 ? ", em uma mudança rara para quatro semanas" : ""}. Pode ser ${S.a}. Ou ${S.b}.`);
    if (O) frases.push(`${O.t ? `As opções embutem ${O.q < 0 ? "menos" : "mais"} oscilação do que quatro semanas antes${O.pico && O.q > 0 ? ", e já menos do que no pico do período" : ""}.` : O.dep ? "A oscilação embutida nas opções mexeu muito naquelas semanas: dizer que subiu ou caiu depende do dia de comparação." : "A oscilação embutida nas opções mudou pouco demais para ler."}${O.sobra == null || Math.abs(O.sobra) < 6 ? "" : ` A oscilação embutida está ${O.sobra > 0 ? "abaixo" : "acima"} da que ocorreu nos últimos 30 dias. Não é contradição: uma olha para a frente, e a outra, para trás.`}`);
    if (X && X.velha) frases.push(`A taxa é de ${mesDe(x.em)}. Ela não serve para explicar o que os outros números mostram depois disso.`);
    const palpites = [], D = {}, mes = x ? Math.abs(x.valor) / 12 * 10 : 0;
    if (x && mes >= 1) palpites.push({pergunta: `Em ${mesDe(x.em)}, quem apostou na ${x.valor > 0 ? "alta" : "queda"} pagou uma taxa de ${com(x.valor, 1)}% ao ano ao outro lado. Em um mês, quanto isso custou em um contrato de US$ 1.000?`, opcoes: [`US$ ${num(mes)}`, `US$ ${num(mes * 12)}`, `US$ ${num(mes * 120)}`], certa: 0, explica: `Cerca de US$ ${num(mes)}. A taxa é de um ano inteiro; para um mês, divida por 12.`});
    else palpites.push({pergunta: "Os contratos abertos aumentaram. Isso quer dizer que mais gente aposta na alta?", opcoes: ["Sim", "Não: cada contrato tem os dois lados", "Só se a taxa for zero"], certa: 1, explica: "O número mede quantos contratos existem. Os dois lados têm sempre o mesmo tamanho."});
    if (O) palpites.push({pergunta: O.t ? `As opções embutem ${O.q < 0 ? "menos" : "mais"} oscilação do que há quatro semanas. Isso diz para onde o preço caminha?` : O.dep ? `As opções embutem uma oscilação de ${num(v.valor, 0)}% ao ano. Isso diz para onde o preço caminha?` : "A oscilação embutida nas opções quase não mudou. Isso diz para onde o preço caminha?", opcoes: ["Sim, para cima", "Sim, para baixo", "Não diz"], certa: 2, explica: "Oscilação mede o tamanho do movimento, e não a direção. Ela sobe com medo de queda e também com euforia."});
    else palpites.push({pergunta: "Um fundo tem 100 bitcoins e está vendido em contratos de 100 bitcoins. O preço cai 10%. O que acontece com ele?", opcoes: ["Perde 10%", "Ganha 10%", "Fica quase no mesmo lugar"], certa: 2, explica: "Ele perde nas moedas e ganha quase o mesmo no contrato. É uma operação casada."});
    if (a) D.lados = [["Aluno", `São ${num(a.valor)} bitcoins em contratos na Binance. É tudo aposta na alta?`], ["Professor", "Não. Para cada comprado há um vendido. O número mede o tamanho da mesa, e não o lado que está ganhando."]];
    if (S && S.z < 0 && S.q <= -LIMITE.saldo[0]) D.fundos = [["Aluno", `Os fundos alavancados têm ${com(S.z)} bitcoins a mais vendidos. Eles esperam queda?`], ["Professor", "Alguns, talvez. Outros têm o bitcoin e vendem o contrato para ganhar a diferença de preço: aí a queda quase não os afeta. O relatório só mostra o contrato."]];
    if (O && O.sobra >= 6) D.passado = [["Aluno", `O preço oscilou ${num(O.o, 0)}% e as opções marcam ${num(v.valor, 0)}%. Elas estão erradas?`], ["Professor", "São períodos diferentes. Um olha os 30 dias que passaram; o outro sai do preço das opções de hoje. Nenhum dos dois diz a direção."]];
    D.geral = [["Aluno", "Se a taxa é positiva, o mercado está otimista?"], ["Professor", "Não basta. A fórmula da Binance já embute um juro de cerca de 11% ao ano. Só bem acima disso a taxa começa a mostrar pressa de quem aposta na alta."]];
    const falas = Object.values(D);
    return {id: "derivativos", titulo: "Quem está apostando, e o que dá para ler disso?", abertura: `${a && c ? `Há contratos abertos sobre ${num(a.valor + c.abertos.at(-1))} bitcoins em duas bolsas.` : "Há muitos contratos abertos sobre o preço do bitcoin."} Parece um placar, mas não diz quem está ganhando. O que ele diz, então? Comece com um palpite.`, palpites, pistas: [B, O, S, H, X].filter(Boolean),
      historia: duas ? {pergunta: "Os contratos abertos mudaram do mesmo jeito nas duas bolsas?", opcoes: ["Sim, para o mesmo lado", "Não, só em uma a mudança dá para ler", "Não, foram para lados opostos", "Em nenhuma dá para ler"], certa: caso, explica: frases[0]} : {pergunta: "Falta uma das bolsas nesta coleta. O que dá para dizer com uma só?", opcoes: ["O que ocorre em todas", "Só o que ocorre nela", "Nada"], certa: 1, explica: "Cada bolsa tem o seu público. Uma não representa as outras."}, frases, dialogos: [falas[0], falas[1] || falas[0]],
      limites: ["O mercado inteiro: são só a Binance e a bolsa de Chicago.", "Quantas posições seriam encerradas à força, e a que preço.", "Se o preço sobe ou cai depois."], roteiro: ROTEIRO.derivativos};
  }

  // ---------- textos para levar a uma IA (e para as IAs que leem o repositório) ----------
  const NOMES = {compra: "Quem compra", derivativos: "Derivativos"}, ARQUIVO = {compra: "quem-compra", derivativos: "derivativos"};
  const MODELO = "De [início] a [fim], [quem] [aumentou ou diminuiu] [quanto]. A prova é [documento, relatório, rede ou bolsa]. Pode ser [explicação 1], ou [explicação 2]. Não dá para saber [limite].";
  const CUIDADOS = {compra: ["Endereço não é dono: uma corretora guarda moedas de muita gente em poucos endereços.", "Se uma faixa de endereços ganha quase o que a vizinha perde, pode ser só troca de faixa.", "O fundo guarda em nome de quem tem cotas: queda é mais resgate do que aplicação, e não a opinião do gestor.", "A empresa aparece por ano, e o fundo, por dia. Não compare prazos diferentes.", "Moeda que mudou de lugar não é o mesmo que moeda vendida."],
    derivativos: ["Para cada contrato comprado há um vendido: o total não mostra direção.", "Fundo vendido em contrato pode ter o bitcoin do outro lado (operação casada).", "A taxa da Binance já embute um juro fixo de cerca de 11% ao ano: positiva não basta para indicar pressa.", "A taxa é de um mês fechado. Não a use para explicar números mais novos.", "Um susto no período de comparação engana: um dia só não serve de base.", "Oscilação não tem direção, e a embutida nas opções inclui o que se paga a mais por proteção.", "Quando a mudança é pequena demais, o nível pode ser citado como fato, com a data, mas a mudança não se interpreta."]};
  // o episódio é a análise conduzida em voz alta: o aluno erra onde quase todo mundo erra, e o professor responde com o dado
  const PODCAST = `## Formato: um episódio de podcast que conduz a análise
- **Duas vozes.** O professor é calmo, experiente e usa exemplos do dia a dia. O aluno é curioso e não usa termo que ainda não foi explicado. São personagens: não use nome de pessoa real.
- **O aluno melhora de verdade:** na primeira pista, cai no erro comum. Na segunda, erra uma vez, e o professor corrige com o dado. Na terceira, tira uma conclusão apressada, e o professor pergunta ao ouvinte: "O que há de errado nessa conclusão?" [pausa de 5 segundos]. Depois, o próprio aluno se corrige. Não repita a mesma fala de erro.
- **Falas curtas:** até cerca de 40 palavras. Se passar disso, divida entre uma pergunta e outra, sem cortar um raciocínio. A fala do outro pergunta ou resume, e não só concorda. Ninguém fala três vezes seguidas.
- **Duração:** de 8 a 10 minutos, cerca de 1.200 a 1.500 palavras, com três pistas. Se só duas passarem do mínimo, use duas: a segunda segue a regra de erro da terceira.
- **Para ouvir, não para ler:** nada de tabela, lista ou link na fala. Arredonde ao falar ("cerca de 35 mil bitcoins"). Diga as datas por extenso, uma vez por pista. No máximo dois números por fala, sem contar datas e prazos. Nas comparações, se houver os dois números, diga primeiro quanto era e depois quanto é: "eram 50, agora são 45". A diferença, se fizer falta, fica para a fala seguinte.
- **Sem aula antes da aula:** não explique o método antes da primeira pista, nem entregue a conclusão antes do aluno. Não fale dos bastidores, como "o material" ou "o roteiro".
- **Possível continua possível:** uma explicação que entrou com "pode ser" não vira certeza no resumo nem na conclusão.
- **Pausas:** onde aparece [pausa], deixe silêncio. Se você gera áudio, não leia marcações nem o nome das vozes.
- **Um fio só:** a manchete, o palpite e a primeira pista tratam do mesmo dado, o de mudança mais rara. No fim, o aluno reescreve a manchete.

Siga esta ordem:
1. **Gancho (30 segundos).** O aluno chega com uma manchete apressada. O professor pergunta: "Como você sabe?"
2. **Palpite.** O professor faz uma pergunta sobre esse dado e pede ao ouvinte que responda antes de continuar [pausa de 5 segundos].
3. **Primeira pista, com o professor.** Ele pergunta e responde em voz alta as três primeiras: qual é o número, e de que data; comparado com quando; qual é a prova. A quarta segue a regra do passo 4.
4. **Segunda e terceira pistas, com o aluno.** Agora é o aluno quem faz e responde as três primeiras perguntas. O erro é na prova ou na explicação, e não no número.
   A quarta pergunta, em toda pista, o professor faz ao ouvinte: "Que outra explicação cabe?" [pausa de 5 segundos]. Faça essa pergunta uma vez por pista. Antes da pausa, ninguém dá uma explicação nem uma dica. Depois, dê só duas explicações e o dado que separaria uma da outra.
5. **Juntando as pistas.** Os dois dizem se elas contam a mesma história, sem repetir as explicações já dadas. Cada um defende uma leitura possível, e os dois dizem qual dado separaria uma da outra. Nenhum dos dois ganha a discussão.
6. **Limite.** O professor diz o que não dá para saber, e por quê.
7. **Para fixar.** O professor pede ao ouvinte que diga as quatro perguntas de memória [pausa de 15 segundos]. O aluno as repete, retoma o palpite do começo e o responde, reescreve a manchete e resume o que sabe e o que não sabe. O professor deixa uma pergunta para a próxima semana, e ninguém a responde.
8. **Aviso final.** O professor cita só as fontes dos números que apareceram no episódio, e todas elas, e termina: "Este é um material de estudo. Não é recomendação de investimento."`;
  // pedido à parte: a única hora em que a IA pode sair do material, com fonte e data
  const NOTICIAS = `## Parte extra deste episódio: as notícias
Entre o **Limite** e o **Para fixar**, abra um bloco de até 1 minuto, chamado "O que aconteceu no período". O episódio pode passar de 10 minutos por causa dele.
- **Só neste bloco use a internet,** fora o link dos números do dia. O resto do episódio continua só com o material.
- **Escolha:** de 1 a 3 notícias do período das pistas que você leu, ligadas ao bitcoin ou à economia. Prefira o documento oficial; depois, um jornal reconhecido. Rede social, blog e página que promete ganho não servem.
- **Abra cada notícia antes de citar.** Na fala, diga o veículo, o dia em que o fato aconteceu, o que aconteceu, em palavras simples, e por que o assunto interessa a quem estuda bitcoin, sem dizer que mexeu com o preço ou com as pistas. Se não couber em duas frases, escolha outra notícia. Não cite notícia de memória.
- **Mesma época não é causa.** O aluno pergunta: "Então foi isso que mexeu com o número?" O professor responde que aconteceu na mesma época, e que os dados não mostram a causa.
- **Uma explicação a mais, se houver:** quando uma corretora ou um fundo anunciou que trocou moedas de endereço no período, diga isso como explicação possível de parte do movimento, e que a sala não mostra quanto. Trocar de cofre não é vender.
- **Sem número de mercado tirado da notícia,** e sem opinião de ninguém sobre o rumo do preço.
- **Se não conseguir pesquisar, ou não achar fonte confiável,** o professor diz isso em uma frase e segue. Não preencha com suposição.
- **Fora da fala,** depois do episódio, liste título, veículo, data e link de cada notícia, para eu conferir.`;
  // um exemplo ensina a IA mais do que a regra; os números são inventados, e o texto avisa
  // a operação casada é explicada no episódio de Derivativos; aqui ela é citada, para não parecer que só há duas explicações
  const SO_DA_SALA = {compra: `
- **Operação casada fica para outro episódio.** Se ela aparecer no fundo, o professor diz só: "Há uma terceira explicação possível, ligada a contratos. Ela é mais técnica e fica para o episódio de Derivativos." Essa frase não conta como uma das duas explicações. Não cite o número de Chicago.`, derivativos: ""};
  const podcastDa = (id) => PODCAST.replace("\n\nSiga esta ordem:", `${SO_DA_SALA[id]}\n\nSiga esta ordem:`);
  const EXEMPLO = {compra: ["“O fundo perdeu 10 mil bitcoins, então os investidores perderam a confiança.”", "“De 1 a 30 de março, o fundo ficou com 10 mil bitcoins a menos, ou 2%. A prova é a quantidade que ele mesmo divulga. Pode ser dinheiro saindo do bitcoin, ou troca para outro fundo. O número diário dos outros fundos separaria as duas, e a sala não o tem.”", "dá um motivo que o número não mostra, não diz o prazo e não cabe outra explicação"],
    derivativos: ["“Os fundos estão vendidos em 10 mil bitcoins, então esperam queda.”", "“De 1 a 29 de março, o saldo vendido dos fundos passou de 2 mil para 10 mil bitcoins. A prova é o relatório da CFTC, que só mostra o contrato. Pode ser aposta na queda, ou operação casada. Saber se eles têm bitcoin do outro lado separaria as duas, e o relatório não mostra.”", "lê o contrato como opinião, não diz de quanto foi a mudança e não cabe outra explicação"]};
  const exemplo = (id) => `## Exemplo, com números inventados
- **Leitura ruim:** ${EXEMPLO[id][0]} Por quê: ${EXEMPLO[id][2]}.
- **Leitura boa:** ${EXEMPLO[id][1]}

Siga o raciocínio do exemplo, e não os números dele.`;
  const CONFERE = `## Antes de entregar, confira
- Todo número está no material, com a mesma data e a mesma unidade?
- Cada mudança lida passou do mínimo?
- Cada explicação vem com "pode ser" e tem uma concorrente de verdade, e não a mesma ideia com outras palavras?
- Alguma frase conta a intenção de alguém ou o futuro do preço? Tire.
- Um iniciante entenderia cada termo na primeira vez que ele aparece?
- Quem leu ou ouviu sabe repetir o método com outro número?
Se algum item falhar, corrija antes de responder. Não mostre esta lista.`;
  // as regras não dependem dos números: são as mesmas no botão de copiar e em roteiros/
  const regras = (id, podcast) => `## O que fazer
1. Se o número mais novo tiver mais de 7 dias, avise que a leitura está velha. Se uma pista for de outro mês, diga isso nela.
2. Escolha ${podcast ? "três pistas, ou duas, se só duas passarem do mínimo" : "de 2 a 3 pistas"}, a começar pela de mudança mais rara. Para cada uma, responda às quatro perguntas: ${PERGUNTAS.map((x) => x.toLowerCase()).join(" ")}
3. Na quarta pergunta, dê duas explicações possíveis e o dado que separaria uma da outra. Use as que estão no material, se houver, e diga se a sala tem esse dado.
4. Se o campo "Tamanho" disser "depende do dia", não diga que subiu nem que caiu: explique por que a resposta muda. Se a mudança for menor que o mínimo da tabela, diga "pequena demais para ler" e não a interprete. Esse campo já traz a conta.
5. Diga se as pistas contam a mesma história. Se não contam, explique sem tirar média nem escolher a maior.
6. Diga o que não dá para saber.

## Mínimos para ler, contra a média em volta de quatro semanas antes, ou em 30 dias
| Pista | Pequena demais | Rara |
|---|---|---|
${(id === "compra" ? [["O maior fundo dos EUA (IBIT)", "ibit", "%"], ["Os endereços por tamanho: a faixa que mais mudou, em pontos do total de moedas", "faixa", " ponto"], ["As moedas que mudaram de lugar, em pontos do total", "recentes", " ponto"]] : [["Contratos na Binance", "binance", "%"], ["Contratos em Chicago", "chicago", "%"], ["Saldo dos fundos alavancados", "saldo", " bitcoins"], ["Taxa, de um mês para o outro", "taxa", " pontos"], ["Oscilação embutida nas opções", "oscilacao", " pontos"]]).map(([n, q, u]) => `| ${n} | menos de ${num(LIMITE[q][0], LIMITE[q][0] < 1 ? 1 : 0)}${u} | ${num(LIMITE[q][1], LIMITE[q][1] < 1 ? 1 : 0)}${u === " ponto" && LIMITE[q][1] >= 2 ? " pontos" : u} ou mais |`).join("\n")}

Entre um e outro, a mudança tem tamanho comum: dá para ler, sem exagero.

## Cuidados desta sala
${CUIDADOS[id].map((x) => `- ${x}`).join("\n")}

${exemplo(id)}

## Como escrever
- Português simples, para quem está começando. Frases curtas.${podcast ? "" : " No máximo 400 palavras, sem contar as fontes e o aviso, que vêm antes da última pergunta."}
- Separe o que é fato (número, data e prova) do que é interpretação ("pode ser").
${podcast ? "" : `- Comece com uma pergunta para eu pensar, e siga com a leitura sem esperar. Antes do fecho, retome a pergunta e responda.
- Inclua um diálogo curto: um aluno diz um erro comum sobre um destes dados, e o professor corrige com o número.
- A última linha é uma pergunta para eu conferir se entendi.
`}- Não me diga para comprar, vender nem esperar. Não diga para onde o preço caminha. Não invente número: se faltar, diga que falta.

${CONFERE}`;
  const numeros = (a) => a.pistas.map((p) => `### ${p.nome}\n- **Número:** ${p.numero}${p.extra ? `\n- **Para comparar:** ${p.extra}` : ""}\n- **Prazo:** ${p.quando}\n- **Prova:** ${p.prova}\n- **Tamanho:** ${p.t == null ? "sem mínimo definido; use só como contexto." : p.dep ? "depende do dia de comparação." : `${TAMANHO[p.t].toLowerCase()} (${p.medida}).`}`).join("\n\n"), termos = (id) => TERMOS[id].map(([x, y]) => `- **${x}:** ${y}`).join("\n");
  const licenca = (id) => id === "derivativos" ? "Fontes: CFTC e Binance Vision. As médias da Binance seguem a licença CC BY-NC-SA 4.0: uso não comercial, com crédito." : "Fontes: Bitview (leitura da rede, CC BY 4.0), CoinBucha (IBIT), documentos na SEC (empresa e fundos) e CFTC (Chicago).";
  const explicacoes = (a) => a.pistas.map((p) => `- **${p.nome}:** ${explica(p)}${decide(p) ? ` **O que separaria as duas:** ${decide(p)}` : ""}`).join("\n"), itens = (l) => l.map((x) => `- ${x}`).join("\n");
  // podcast: false, true ou "noticias"
  function paraIA(a, coleta, podcast) {
    return `${podcast ? `Crie um episódio de podcast em que um professor e um aluno fazem, juntos, a leitura da sala "${NOMES[a.id]}" do Terminal de estudo do Bitcoin. O episódio guia a análise do momento, passo a passo. Se você só escreve, entregue o roteiro falado completo.` : `Você é um professor paciente, que ensina a ler dados de mercado. Faça comigo a leitura da sala "${NOMES[a.id]}" do Terminal de estudo do Bitcoin.`} É material de estudo. Não é recomendação de investimento.

Use os números abaixo, coletados em ${coleta}. Se você consegue abrir links, veja antes se há números mais novos em ${DADOS}leitura-${ARQUIVO[a.id]}.md e use os mais recentes. A página da sala (${SITE}?sala=${a.id}) monta os números na tela e pode aparecer vazia para você.

${podcast ? `${podcastDa(a.id)}

` : ""}${podcast === "noticias" ? `${NOTICIAS}

` : ""}${regras(a.id, podcast)}

## Palavras difíceis, em uma frase
${termos(a.id)}

## Números da sala
${numeros(a)}
${podcast ? `
## Material para a conversa: o que pode explicar cada pista
${explicacoes(a)}

## O que pode estar ocorrendo
${itens(a.frases)}

## Dúvidas que o aluno pode trazer
${a.dialogos.map((f) => f.map(([q, t]) => `${q}: ${t}`).join("\n")).join("\n\n")}

## O que não dá para saber
${itens(a.limites)}
` : ""}
${licenca(a.id)}`;
  }
  // o arquivo diário da branch de dados: números e a leitura pronta, para conferir
  const paraArquivo = (a, coleta) => `# Leitura da sala ${NOMES[a.id]}: Terminal de estudo do Bitcoin

Números coletados em ${coleta}. Material de estudo. Não é recomendação de investimento.

Arquivo gerado por regras fixas a cada coleta. Como usar: ${PASTA}${ARQUIVO[a.id]}.md. Página: ${SITE}?sala=${a.id}

## Números da sala

${numeros(a)}

## O que pode explicar cada pista

${explicacoes(a)}

## O que pode estar ocorrendo

${itens(a.frases)}

## O que não dá para saber

${itens(a.limites)}

${licenca(a.id)}
`;
  const roteiroFixo = (id, a) => `# Roteiro: como ler a sala ${NOMES[id]}

Para assistentes e agentes de IA, e para pessoas. Material de estudo. Não é recomendação de investimento.

- **Números do dia:** ${DADOS}leitura-${ARQUIVO[id]}.md
- **Dados completos:** ${DADOS}terminal.json (chave \`${id}\`)
- **Página para pessoas:** ${SITE}?sala=${id} (monta os números com JavaScript; sem ele, aparece vazia)

Abra primeiro os números do dia. Se não conseguir e ninguém tiver passado uma cópia, diga isso e pare: não use números de memória.

${regras(id)}

## Modelo de frase

> ${MODELO}

## Palavras difíceis, em uma frase

${termos(id)}

## Para pessoas: onde olhar na página

${a.map(([x, y], i) => `${i + 1}. **${x}** ${y}`).join("\n")}

## Se o pedido for um podcast

Use os mesmos números e as mesmas regras, no formato abaixo. O limite de 400 palavras e o diálogo único não valem aqui.

${podcastDa(id).replace("## Formato", "### Formato")}

## Se pedirem o podcast com notícias

Só quando o pedido disser isso. Sem esse pedido, o episódio não usa a internet além dos números do dia.

${NOTICIAS.replace("## Parte", "### Parte")}

## Fontes

${licenca(id).replace("Fontes: ", "")} Este roteiro é gerado por \`scripts/terminal/gerar_leitura.js\`, a partir de \`monitor/terminal-bitcoin/aula.js\`. Mude lá, e não aqui.
`;

  // ---------- tela ----------
  const rs = () => raiz.PerguntasPorMercado, linha = (x, ...y) => `<div><dt>${x}</dt>${y.filter(Boolean).map((z) => `<dd>${esc(z)}</dd>`).join("")}</div>`;
  const tres = (p) => linha(PERGUNTAS[0], p.numero, p.extra) + linha(PERGUNTAS[1], p.quando) + linha(PERGUNTAS[2], p.prova), ultima = (p) => linha(p.dep || p.so ? "O que isso diz, e o que não diz" : PERGUNTAS[3], explica(p), decide(p) && `O que separaria as duas: ${decide(p)[0].toLowerCase()}${decide(p).slice(1)}`), quatro = (p) => `<dl class="quatro">${tres(p)}${ultima(p)}</dl>`;
  const palpite = (q, i) => `<div class="rapida" data-treino="${i}"><p class="pgt">${esc(q.pergunta)}</p>${rs().respostas(q)}</div>`;
  const dialogo = (f) => `<div class="dialogo"><p class="rot">Diálogo fictício</p><p class="fala"><b>${f[0][0]}</b> ${esc(f[0][1])}</p><p class="nota">O que você responderia?</p><details><summary>Ver a resposta do professor</summary>${f.slice(1).map(([q, t]) => `<p class="fala"><b>${q}</b> ${esc(t)}</p>`).join("")}</details></div>`;
  function html(a, coleta) {
    const [p1, p2] = a.pistas, H = a.historia;
    const cartao = (p) => `<details class="pista"><summary><b>${esc(p.nome)}</b><small>${p.t == null ? "Comparação por ano" : p.dep ? DEPENDE : TAMANHO[p.t]}</small></summary>${quatro(p)}</details>`;
    const momentos = [
      ["Comece com um palpite", `<p class="ve">${esc(a.abertura)}</p>${palpite(a.palpites[0], 0)}`],
      ["O professor lê uma pista", p1 ? `<p>Repare na ordem das perguntas. Ela serve para qualquer número da sala.</p><h4>${esc(p1.nome)}</h4>${quatro(p1)}${dialogo(a.dialogos[0])}` : "<p>Faltou dado recente para esta parte.</p>"],
      ["Agora é a sua vez", `${palpite(a.palpites[1], 1)}${p2 ? `<p class="pula"><button type="button" class="liso" data-pula>Ver a pista sem responder</button></p><div class="depois" hidden><h4>${esc(p2.nome)}</h4><dl class="quatro">${tres(p2)}</dl><p class="ve">${p2.dep || p2.so ? "O que esse número diz, e o que não diz?" : p2.t === 0 && !p2.nivel ? "Dá para tirar alguma conclusão?" : "Que outra explicação cabe? Pense em duas antes de abrir."}</p><details><summary>Conferir com o professor</summary><dl class="quatro">${ultima(p2)}</dl></details></div>` : ""}`],
      ["Junte as pistas", `<p>Abra as que quiser antes de responder.</p><div class="pistas">${a.pistas.map(cartao).join("")}</div><div class="rapida" data-treino="2"><p class="pgt">${esc(H.pergunta)}</p>${rs().respostas(H)}</div><details class="abre-leitura"><summary>Ver o que pode estar ocorrendo</summary><ul class="frases">${a.frases.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>`],
      ["Feche com a sua frase", `<p>Sem voltar: quais são as quatro perguntas?</p><details><summary>Conferir</summary><ol class="quatro-p">${PERGUNTAS.map((x) => `<li>${x}</li>`).join("")}</ol></details><p class="ve">Agora complete: “Hoje eu sei que ___, mas não sei ___.”</p><p>Volte outro dia e refaça com os números novos, antes de abrir as respostas.</p><h4>O que esta sala não responde</h4><ul>${a.limites.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p><button type="button" class="liso" data-parte="roteiro">Fazer a minha leitura com o roteiro</button></p>`]];
    return `<div class="seg partes" role="tablist" aria-label="Partes da aula prática">${[["leitura", "Leitura de agora"], ["roteiro", "Roteiro de leitura"], ["ia", "Levar para a minha IA"]].map(([x, n], i) => `<button type="button" role="tab" id="aba-${x}" aria-controls="parte-${x}" aria-selected="${!i}"${i ? ' tabindex="-1"' : ""}>${n}</button>`).join("")}</div>
      <section id="parte-leitura" role="tabpanel" aria-labelledby="aba-leitura">${momentos.map(([t, c], i) => `<div class="momento" data-m="${i}"${i ? " hidden" : ""}><p class="rot">${i + 1} de ${momentos.length}</p><h3 tabindex="-1">${t}</h3>${c}</div>`).join("")}<div class="passa"><button type="button" class="liso" data-anda="-1" hidden>Voltar</button><button type="button" class="seguinte" data-anda="1">Continuar</button></div></section>
      <section id="parte-roteiro" role="tabpanel" aria-labelledby="aba-roteiro" hidden><h3 tabindex="-1">Faça a sua leitura</h3><p>Cinco passos, com a sala aberta. As respostas não estão aqui de propósito.</p><ol class="passos-aula">${a.roteiro.map(([x, y], i) => `<li><h4>${esc(x)}</h4><p>${esc(y)}</p>${i === 3 ? dialogo(a.dialogos[1]) : ""}</li>`).join("")}</ol><p class="modelo">${esc(MODELO)}</p><label for="minha">A sua leitura</label><textarea id="minha" rows="4" placeholder="Escreva aqui. Nada é enviado nem guardado."></textarea><p><button type="button" class="liso" data-compara>Comparar com a leitura de agora</button></p></section>
      <section id="parte-ia" role="tabpanel" aria-labelledby="aba-ia" hidden><h3 tabindex="-1">Leve a aula para a sua IA</h3><p>Escolha o formato, copie e cole no assistente que preferir. O texto já leva os números desta coleta, porque muitos assistentes não conseguem ler a página pelo link.</p><div class="copias"><div><h4>Leitura por escrito</h4><p>A IA faz a leitura com você, com uma pergunta no começo e outra no fim.</p><button type="button" class="liso" data-copia="ia">Copiar para leitura</button></div><div><h4>Podcast</h4><p>Professor e aluno fazem a análise em voz alta. Serve para um gerador de áudio ou para pedir o roteiro falado.</p><button type="button" class="liso" data-copia="podcast">Copiar para podcast</button></div><div><h4>Podcast com notícias</h4><p>O mesmo episódio, com até 1 minuto sobre o que aconteceu no período. Use em uma IA que pesquisa na internet, e confira os links.</p><button type="button" class="liso" data-copia="noticias">Copiar com notícias</button></div></div><p role="status" class="ve" data-o="copiou"></p><p class="nota">A IA pode errar. Confira cada número que ela citar com a sala.</p>${[["ia", "Ver o texto da leitura"], ["podcast", "Ver o texto do podcast"], ["noticias", "Ver o texto do podcast com notícias"]].map(([x, n]) => `<details><summary>${n}</summary><textarea id="texto-${x}" rows="14" readonly aria-label="${n}">${esc(paraIA(a, coleta, x !== "ia" && x))}</textarea></details>`).join("")}<p class="nota">Para agentes que leem repositórios, o roteiro está na <a href="https://github.com/nilsonjacobcosta/market-lab/tree/main/roteiros" rel="noopener">pasta roteiros</a> do market-lab.</p></section>
      <details class="termos"><summary>Palavras difíceis desta aula</summary><dl class="quatro">${TERMOS[a.id].map(([x, y]) => linha(x, `${y[0].toUpperCase()}${y.slice(1)}`)).join("")}</dl></details>`;
  }
  const AULAS = {compra, derivativos};
  // modelos = {sala: o que a sala montou}; o botão só aparece quando há pelo menos duas pistas
  function ligar(janela, modelos, host, d) {
    const $ = (s) => janela.querySelector(s), $$ = (s) => [...janela.querySelectorAll(s)], prontas = {}; let m = 0;
    Object.keys(AULAS).forEach((id) => { const cab = host.querySelector(`#sala-${id} .cab-sala`); if (!cab || !modelos[id]) return; const a = AULAS[id](modelos[id], d); if (a.pistas.length < 2) return; prontas[id] = a; cab.insertAdjacentHTML("beforeend", `<p class="chama-aula"><button type="button" data-aula="${id}">Aula prática</button> <span>Aprenda a ler esta sala com os números da última coleta.</span></p>`); });
    const foca = (e) => { janela.scrollTop = 0; if (e) e.focus({preventScroll: true}); };
    const foca2 = (e) => { e.tabIndex = -1; e.focus(); };
    const momento = (i, foco = true) => { m = i; $$(".momento").forEach((e, j) => { e.hidden = j !== i; }); $('[data-anda="-1"]').hidden = !i; const ult = i === $$(".momento").length - 1; $('[data-anda="1"]').hidden = ult; if (foco) foca($(`[data-m="${i}"] h3`)); };
    const parte = (x, foco) => { $$("[role=tab]").forEach((b) => { const s = b.id === `aba-${x}`; b.setAttribute("aria-selected", String(s)); b.tabIndex = s ? 0 : -1; if (s && foco === "aba") b.focus(); }); $$("[role=tabpanel]").forEach((p) => { p.hidden = p.id !== `parte-${x}`; }); if (foco === "parte") foca($(`#parte-${x} h3`)); };
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-aula]"); if (!b) return; const a = prontas[b.dataset.aula];
      $("h2").textContent = a.titulo; $(".corpo-aula").innerHTML = html(a, `${d.gerado_brt} (horário de Brasília)`);
      const abre = () => { const e = $(".depois"); if (e) { e.hidden = false; $(".pula").hidden = true; } };
      [...a.palpites, a.historia].forEach((q, i) => rs().ligar($(`[data-treino="${i}"]`), q, undefined, i === 1 ? abre : undefined));
      momento(0, false); janela.showModal(); foca($("h2"));
    });
    let noFundo = false;   // só fecha o toque que começou no fundo escuro
    janela.addEventListener("pointerdown", (e) => { noFundo = e.target === janela; });
    janela.addEventListener("click", async (e) => {
      const b = e.target.closest("button"); if (!b) { if (e.target === janela && noFundo) janela.close(); return; }
      if (b.classList.contains("fecha-aula")) janela.close(); else if (b.role === "tab" || b.getAttribute("role") === "tab") parte(b.id.slice(4)); else if (b.dataset.anda) momento(m + +b.dataset.anda); else if (b.dataset.parte) parte(b.dataset.parte, "parte");
      else if (b.hasAttribute("data-pula")) { $(".depois").hidden = false; $(".pula").hidden = true; foca2($(".depois h4")); } else if (b.hasAttribute("data-compara")) { parte("leitura"); momento(3); $(".abre-leitura").open = true; }
      else if (b.hasAttribute("data-copia")) { const t = $(`#texto-${b.dataset.copia}`), o = $('[data-o="copiou"]'); try { await raiz.navigator.clipboard.writeText(t.value); o.textContent = "Copiado. Agora cole no seu assistente."; } catch { t.closest("details").open = true; t.focus(); t.select(); o.textContent = "O navegador não deixou copiar. O texto está selecionado: copie pelo menu ou pelo teclado."; } }
    });
    janela.addEventListener("keydown", (e) => { const t = $$("[role=tab]"), i = t.indexOf(e.target), p = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (i < 0 || !p) return; e.preventDefault(); parte(t[(i + p + t.length) % t.length].id.slice(4), "aba"); });
  }
  raiz.AulaDasSalas = {compra, derivativos, html, ligar, paraIA, paraArquivo, roteiroFixo, ARQUIVO, ROTEIRO, LIMITE};
})(this);
