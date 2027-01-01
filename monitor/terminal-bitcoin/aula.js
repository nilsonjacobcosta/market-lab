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
  const LIMITE = {ibit: [1, 10], faixas: [.2, .6], recentes: [1, 3], binance: [6, 17], chicago: [6, 17], saldo: [7000, 17000], taxa: [3, 20], oscilacao: [5, 14]};
  const tam = (q, x) => Math.abs(x) < LIMITE[q][0] ? 0 : Math.abs(x) < LIMITE[q][1] ? 1 : 2, TAMANHO = ["Mudança pequena demais para ler", "Mudança de tamanho comum", "Mudança rara neste histórico"];
  const ateODia = (pts, t) => pts.filter(([q]) => q <= t).at(-1), perto = (pts, t) => pts.reduce((m, p) => Math.abs(p[0] - t) < Math.abs(m[0] - t) ? p : m);
  const PERGUNTAS = ["Qual é o número, e de que data?", "Comparado com quando?", "Qual é a prova?", "Que outra explicação cabe?"];

  const ROTEIRO = {compra: [["Anote o número e a data.", "Cartão “O maior fundo dos EUA”. Depois, “As moedas por tamanho do endereço”."], ["Compare com o próprio passado, no mesmo prazo.", "30 dias com 30 dias. Não misture com a tabela da empresa, que é por ano, nem com o quadro dos fundos, que é por trimestre."], ["Diga qual é a prova.", "Documento na SEC, número divulgado pelo fundo ou leitura da rede? Leia a nota no pé de cada cartão."], ["Procure outra explicação.", "Olhe a faixa vizinha de endereços e o grupo “Moedas que mudaram de lugar há pouco”."], ["Escreva a sua leitura em uma frase.", "Use o modelo abaixo, com o que dá e o que não dá para saber."]],
    derivativos: [["Anote o número e a data.", "Cartão “Contratos abertos”: uma linha para a Binance e outra para Chicago."], ["Compare com o próprio passado, no mesmo prazo.", "Use o gráfico: quatro semanas antes e, depois, um ano antes. A taxa é de um mês fechado: não a junte com números mais novos."], ["Diga qual é a prova.", "Relatório da CFTC ou média da Binance? Leia a nota no pé de cada cartão."], ["Procure outra explicação.", "Em “Quem está de cada lado”, pergunte o que o fundo pode ter fora do contrato."], ["Escreva a sua leitura em uma frase.", "Use o modelo abaixo, com o que dá e o que não dá para saber."]]};

  // ---------- Quem compra ----------
  function compra(k) {
    const {m, T, fundo: f, empresa: e} = k, P = {}, nome = (id) => `os endereços ${T.faixas[id][1]}`, ids = Object.keys(T.faixas).filter((x) => m.faixas[x] && m.faixas[x].mudou[30] != null), mu = (id) => m.faixas[id].mudou[30];
    if (f && f.mes_antes) {
      const d = f.bitcoins - f.mes_antes[1], p = d / f.mes_antes[1] * 100, q = ateODia(f.pts, tDe(f.em) - 13 * DIA), p2 = q ? (f.bitcoins / q[1] - 1) * 100 : null, parou = tam("ibit", p) && p2 != null && Math.abs(p2) < 1;
      P.ibit = {nome: "O maior fundo dos EUA (IBIT)", t: tam("ibit", p), lado: tam("ibit", p) ? Math.sign(d) : 0, d, p, parou, numero: `O IBIT tinha ${num(f.bitcoins)} bitcoins em ${dia(f.em)}, ${dif(d)} que em ${dia(f.mes_antes[0])} (${com(p, 1)}%).${p2 == null ? "" : ` Desde ${dia(q[0])}, ${Math.abs(p2) < 1 ? "quase não mudou" : "mudou mais"}: ${com(p2, 1)}% a ${p2 < 0 ? "menos" : "mais"}.`}`,
        quando: `De ${dia(f.mes_antes[0])} a ${dia(f.em)}.`, prova: "Quantidade divulgada pelo fundo e lida por outro site. É um fundo só, e não todos.", a: d < 0 ? "dinheiro saindo do bitcoin por esse caminho" : "mais procura por bitcoin por esse caminho", b: d < 0 ? "troca para outro fundo, ou fim de uma operação casada com contratos" : "operação casada: cotas de um lado e contrato vendido do outro", separa: "os números diários dos outros fundos, que a sala não tem. O saldo dos fundos alavancados, na sala Derivativos, ajuda em parte"};
    }
    if (ids.length > 1) {
      const maior = ids.reduce((x, y) => Math.abs(mu(y)) > Math.abs(mu(x)) ? y : x), i = ids.indexOf(maior), viz = [ids[i - 1], ids[i + 1]].filter((x) => x && Math.sign(mu(x)) === -Math.sign(mu(maior))).sort((x, y) => Math.abs(mu(y)) - Math.abs(mu(x)))[0], espelho = viz && Math.abs(mu(maior) + mu(viz)) < Math.abs(mu(maior)) / 4;
      const g = ["de_1mil_a_10mil", "mais_de_10mil"].filter((x) => ids.includes(x)), soma = g.length === 2 ? mu(g[0]) + mu(g[1]) : null, pt = mu(maior) / m.total * 100, sobe = mu(maior) > 0;
      P.faixas = {nome: "Os endereços por tamanho", t: tam("faixas", pt), lado: soma != null && tam("faixas", soma / m.total * 100) ? Math.sign(soma) : 0, soma, maior, viz, espelho, numero: `Em 30 dias, ${nome(maior)} passaram a somar ${dif(mu(maior))}${viz ? `, e ${nome(viz)}, ${dif(mu(viz))}` : ""}.${soma == null ? "" : ` Juntos, os que têm mais de mil somam ${dif(soma)}.`}`,
        quando: `30 dias, até ${dia(k.fim)}.`, prova: "Leitura da rede, que mostra endereços, e não donos.", a: espelho ? "endereços trocando de faixa, sem nenhuma negociação" : sobe ? "donos aumentando o que têm" : "donos reduzindo o que têm", b: espelho ? "negociação entre donos diferentes" : "corretora ou fundo reorganizando o que guarda", separa: "o nome dos donos, que a rede não mostra"};
    }
    if (m.recentes.mudou[30] != null) {
      const d = m.recentes.mudou[30], pt = d / m.total * 100, s = k.recentes, saltos = s.slice(4).map((x, i) => x[1] - s[i][1]), recorde = d > 0 && tam("recentes", pt) === 2 && saltos.length > 100 && saltos.at(-1) >= Math.max(...saltos);
      P.recentes = {nome: "As moedas que mudaram de lugar", t: tam("recentes", pt), lado: 0, d, numero: `${num(m.recentes.parte, 0)}% das moedas se moveram nos últimos 150 dias. Em 30 dias, esse grupo ${d < 0 ? "diminuiu" : "cresceu"} ${com(d)} moedas.${recorde ? ` É o maior salto em quatro semanas desde ${new Date(s[0][0]).getUTCFullYear()}.` : ""}`,
        quando: `30 dias, até ${dia(k.fim)}.`, prova: "Leitura da rede. Mudar de lugar não é o mesmo que ser vendida.", a: d < 0 ? "menos gente mexendo nas moedas" : "donos antigos negociando as moedas", b: d < 0 ? "moedas que se moveram juntas completando 150 dias" : "uma corretora ou um fundo trocando de cofre", separa: d < 0 ? "o gráfico do grupo: uma saída de uma vez só combina com a segunda" : "o tempo: se as moedas saírem do grupo quase de uma vez, uns 150 dias depois, a segunda combina mais"};
    }
    if (e) {
      const [de, antes] = e.fins_de_ano.at(-1), d = e.bitcoins - antes, c = e.preco_contra_custo;
      P.empresa = {nome: `A empresa que mais guarda (${e.nome})`, t: null, lado: 0, d, numero: `A ${e.nome} tinha ${num(e.bitcoins)} bitcoins em ${dia(e.em)}, ${d ? dif(d) : "o mesmo"} que em ${dia(de)}. Pagou em média US$ ${num(e.custo_medio)}, e o preço está ${Math.abs(c) < .5 ? "perto disso" : `${com(c)}% ${c < 0 ? "abaixo" : "acima"} disso`}.`,
        quando: `De ${dia(de)} a ${dia(e.em)}. A sala não mostra o ritmo deste mês.`, prova: "Documento entregue à SEC, que regula o mercado dos EUA. É a prova mais firme da sala.", a: d < 0 ? "necessidade de dinheiro" : "compra planejada, que segue mesmo quando o preço fica abaixo do custo", b: "compra que depende de dinheiro novo de investidores, e para quando ele falta", separa: "os relatórios completos da empresa, fora desta sala"};
      if (d < 0) P.empresa.b = "mudança de política"; else if (!d) { P.empresa.a = "uma pausa"; P.empresa.b = "um documento que ainda não traz a mudança mais recente"; }
    }
    const I = P.ibit, F = P.faixas, R = P.recentes, l = [I, F].filter((x) => x && x.lado), mistas = l.length === 2 && l[0].lado !== l[1].lado, mesma = l.length === 2 && !mistas, frases = [];
    if (mistas) frases.push(`As pistas do mês não contam uma história única: o fundo ${I.lado > 0 ? "aumentou" : "diminuiu"}, e os endereços com mais de mil bitcoins ${F.lado > 0 ? "aumentaram" : "diminuíram"}.`, F.lado > 0 ? "Pode ser que outros donos grandes tenham aumentado enquanto o fundo devolvia moedas. Ou uma corretora pode ter reorganizado o que guarda. A sala não separa as duas." : "Pode ser que o dinheiro tenha migrado de endereços próprios para o fundo. Ou os dois movimentos podem não ter ligação. A sala não separa as duas.");
    else if (mesma) frases.push(`As pistas do mês apontam para o mesmo lado: fundo e endereços grandes ${I.lado > 0 ? "aumentaram" : "diminuíram"}. Parte pode ser a mesma moeda contada duas vezes, porque o fundo também guarda em endereços grandes.`);
    else frases.push(l.length ? `Só uma pista do mês passou do mínimo para ler: ${l[0] === I ? "o fundo" : "os endereços grandes"}. Com uma só, não dá para falar do mercado.` : "Nenhuma pista do mês passou do mínimo para ler, ou faltou dado. Não há mudança que dê para interpretar.");
    if (I && I.parou) frases.push(`No fundo, a ${I.d < 0 ? "queda" : "alta"} perdeu ritmo nas últimas duas semanas. Pode ser mudança de fase ou só uma pausa: as próximas semanas mostram.`);
    if (F && F.t && F.espelho) frases.push("Uma faixa de endereços ganhou quase o que a vizinha perdeu. Isso combina com endereço trocando de faixa, mas não descarta negociação.");
    if (R && R.t === 2) frases.push(R.d > 0 ? "Muitas moedas mudaram de lugar. Isso combina com negociação e também com troca de cofre." : "O grupo das moedas recentes encolheu muito. Pode ser menos movimento, ou moedas que se moveram juntas completando 150 dias.");
    const conhecidos = [e && [e.nome, e.bitcoins], f && ["IBIT", f.bitcoins]].filter(Boolean), parte = conhecidos.reduce((s, x) => s + x[1], 0) / m.total * 100, palpites = [], D = {};
    if (conhecidos.length === 2) palpites.push({pergunta: `${e.nome} e IBIT, juntos, guardam que parte de todos os bitcoins?`, opcoes: ["Menos de 10%", "De 10% a 50%", "Mais de 50%"], certa: parte < 10 ? 0 : parte <= 50 ? 1 : 2, explica: `São ${num(parte, 1)}%. Os dois nomes aparecem muito nas notícias, mas a maior parte das moedas está com outros donos.`});
    else palpites.push({pergunta: "Um endereço com 5 mil bitcoins aparece na rede. O que dá para afirmar?", opcoes: ["Uma pessoa muito rica comprou", "Alguém controla essas moedas, sem saber quem", "O preço está perto de subir"], certa: 1, explica: "Pode ser uma pessoa, um fundo ou uma corretora com muitos clientes. A rede não traz o nome."});
    if (F && F.t && F.viz) palpites.push({pergunta: `Uma faixa de endereços ${mu(F.maior) > 0 ? "cresceu" : "encolheu"} em 30 dias. O que olhar primeiro?`, opcoes: ["O preço do dia", "A faixa vizinha", "As notícias"], certa: 1, explica: `Uma mudou ${dif(mu(F.maior))}; a vizinha, ${dif(mu(F.viz))}. ${F.espelho ? "Quando uma ganha quase o que a outra perde, pode ser só endereço trocando de faixa." : "Aqui os tamanhos são diferentes, então a troca de faixa não explica tudo."} O dono continua desconhecido.`});
    else palpites.push({pergunta: "Um número da sala mudou pouco em 30 dias. Qual é a leitura mais honesta?", opcoes: ["Algo grande está começando", "Não há mudança que dê para ler", "O mercado parou"], certa: 1, explica: "Todo número balança um pouco. Cada pista desta aula tem um mínimo, e abaixo dele não se conclui nada."});
    const of = f && (k.fundos ? k.fundos.itens : []).find((x) => x.nome === f.nome), dr = of ? of.agora - of.antes : 0, dd = of ? f.bitcoins - of.antes : 0;
    if (dr * dd < 0) D.datas = [["Aluno", `O relatório diz que o IBIT ${dr > 0 ? "aumentou" : "diminuiu"} no ano. O número diário diz que ${dd > 0 ? "aumentou" : "diminuiu"}. Um dos dois está errado?`], ["Professor", `Nenhum. Os dois partem de ${dia(k.fundos.de)}. O relatório para em ${dia(k.fundos.ate)}: ${dif(dr)}. O diário segue até ${dia(f.em)}: ${dif(dd)}.`], ["Aluno", "Então, sem a data, o número engana."]];
    if (F && F.soma != null && F.lado > 0) D.baleias = [["Aluno", `As “baleias” compraram ${com(F.soma)} bitcoins neste mês, não foi?`], ["Professor", `Os endereços com mais de mil somam ${com(F.soma)} a mais, mas endereço não é dono. Pode ser compra, ou uma corretora juntando o que já guardava. A rede não separa as duas.`]];
    if (I && I.lado < 0) D.saida = [["Aluno", `O IBIT perdeu ${com(I.d)} bitcoins. As pessoas estão largando o bitcoin?`], ["Professor", "Houve mais resgate do que aplicação nesse fundo. Para onde o dinheiro foi, o número não mostra: pode ter ido para outro fundo."]];
    D.geral = [["Aluno", "Se alguém comprou muito, o preço tem de subir, certo?"], ["Professor", "Para cada bitcoin comprado, outro foi vendido. O preço depende de quem tinha mais pressa, e isso esta sala não mostra."]];
    const falas = Object.values(D);
    return {id: "compra", titulo: "Quem está comprando, e como saber?", abertura: "Imagine a manchete: “os grandes estão comprando”. Como conferir? Nesta sala, cada número prova uma coisa e esconde outra. Antes de ver os números, dê o seu palpite.", palpites, pistas: [I, F, R, P.empresa].filter(Boolean),
      historia: {certa: mistas ? 1 : mesma ? 0 : 2, explica: frases[0]}, frases, dialogos: [falas[0], falas[1] || falas[0]],
      limites: ["Quem está do outro lado: para cada bitcoin comprado, outro foi vendido.", "O que fizeram os outros donos, que têm a maior parte das moedas.", "Se o preço sobe ou cai depois."],
      roteiro: ROTEIRO.compra};
  }

  // ---------- Derivativos ----------
  // quanto os 4 dias mais agitados pesam na oscilação de 30 dias, e o comum no último ano
  function peso4(d, em) {
    const v = d.diario.valores.preco, de = tDe(d.diario.de), ate = Math.round((tDe(em) - de) / DIA), r = v.map((x, i) => i && x && v[i - 1] ? Math.log(x / v[i - 1]) ** 2 : null);
    const conta = (i) => { const q = r.slice(i - 29, i + 1); if (i < 30 || q.length < 30 || q.some((x) => x == null)) return null; const o = [...q].sort((a, b) => b - a), s = o.reduce((a, b) => a + b, 0); return s ? o.slice(0, 4).reduce((a, b) => a + b, 0) / s * 100 : null; };
    const todos = r.map((_, i) => i <= ate ? conta(i) : null).filter((x) => x != null).sort((a, b) => a - b), hoje = conta(ate);
    return hoje == null || todos.length < 200 ? null : [hoje, todos[Math.floor(todos.length / 2)]];
  }
  function derivativos(k, d) {
    const {taxa: x, abertos: a, cme: c, esperada: v} = k, P = {}, preco = (s) => d.diario.valores.preco[Math.round((tDe(s) - tDe(d.diario.de)) / DIA)];
    if (a && k.pAbertos.length > 4) {
      const [t0, antes] = k.pAbertos.at(-5), p = (a.valor / antes - 1) * 100, s0 = new Date(t0).toISOString().slice(0, 10), q = preco(a.em) && preco(s0) ? (a.valor * preco(a.em) / (antes * preco(s0)) - 1) * 100 : null, virou = q != null && p >= LIMITE.binance[0] && q < 0;
      P.binance = {nome: "Os contratos abertos na Binance", t: tam("binance", p), p, antes, t0, numero: `Havia contratos sobre ${num(a.valor)} bitcoins em ${dia(a.em)}, ${com(p, 1)}% a ${p < 0 ? "menos" : "mais"} que em ${dia(t0)}.${q == null ? "" : ` Em dólares, foram ${com(q)}% a ${q < 0 ? "menos" : "mais"}.`}`, quando: `De ${dia(t0)} a ${dia(a.em)}.`, prova: "Média de um dia por semana, só da Binance. Para cada comprado há um vendido.",
        a: p > 0 ? "posições novas, abertas dos dois lados" : "posições encerradas, por escolha ou à força", b: virou ? "quase o mesmo dinheiro em jogo, que com o preço menor equivale a mais bitcoins" : p > 0 ? "proteção de quem já tem bitcoin" : "posições levadas para outra bolsa", separa: virou ? "a conta em dólares, que já está no número acima. Como ela caiu, a segunda combina mais" : "a taxa do mesmo mês, que sai depois, e os dados de outras bolsas"};
    }
    if (c && c.abertos.length > 20) {
      const h = k.pCme, [t0, antes] = perto(h.slice(0, -1), tDe(c.em) - 28 * DIA), z = c.abertos.at(-1), p = (z / antes - 1) * 100, j = c.abertos.slice(-156), menor = z <= Math.min(...j), maior = z >= Math.max(...j);
      P.chicago = {nome: "Os contratos abertos em Chicago", t: tam("chicago", p), p, numero: `Havia contratos sobre ${num(z)} bitcoins em ${dia(c.em)}, ${com(p, 1)}% a ${p < 0 ? "menos" : "mais"} que em ${dia(t0)}.${menor || maior ? ` É o ${menor ? "menor" : "maior"} nível desde ${mesDe(c.dias.at(-j.length))}.` : ""}`, quando: `De ${dia(t0)} a ${dia(c.em)}.`, prova: "Relatório da CFTC, que regula os contratos nos EUA.", a: p > 0 ? "grandes investidores abrindo posição" : "grandes investidores saindo", b: p > 0 ? "operação casada com fundos de bitcoin" : "fim de operações casadas", separa: "a distância entre o preço do contrato e o do bitcoin, que a sala não tem"};
    }
    const s = k.saldos && k.saldos.alavancados;
    if (c && s && s.length > 5) {
      const z = s.at(-1)[1], [t0, antes] = perto(s.slice(0, -1), tDe(c.em) - 28 * DIA), q = z - antes, lado = (y) => y ? `${com(y)} bitcoins a mais ${y < 0 ? "vendidos do que comprados" : "comprados do que vendidos"}` : "os dois lados iguais", ib = ((d.compra || {}).fundo || {}).serie, pi = ib && ib.map(([w, y]) => [tDe(w), y]), i0 = pi && ateODia(pi, t0), i1 = pi && ateODia(pi, tDe(c.em)), di = i0 && i1 && i0[0] < i1[0] && t0 - i0[0] <= 5 * DIA && tDe(c.em) - i1[0] <= 5 * DIA ? i1[1] - i0[1] : null, mais = q < 0;
      P.saldo = {nome: "Os fundos alavancados em Chicago", t: tam("saldo", q), z, antes, t0, q, di, i0, numero: `Em ${dia(c.em)}, esses fundos estavam com ${lado(z)}. Em ${dia(t0)}, ${Math.sign(antes) === Math.sign(z) ? `eram ${com(antes)}` : `com ${lado(antes)}`}.`, quando: `De ${dia(t0)} a ${dia(c.em)}.`, prova: "Relatório da CFTC. Ele mostra a ponta do contrato, e não a outra.", a: mais ? "aposta na queda, ou proteção do que já têm" : "menos aposta na queda, ou mais aposta na alta", b: mais ? "operação casada: o bitcoin ou as cotas de um lado, o contrato vendido do outro" : "fim de operação casada", separa: di == null ? "a outra ponta da operação, que o relatório não mostra" : `a outra ponta. No mesmo prazo, o IBIT ficou com ${dif(di)}: ${di > 0 === mais ? "isso combina com operação casada" : "nele, essa ponta não aparece"}, mas um fundo só não prova`};
    }
    if (v && k.pEsp.length > 4) {
      const [t0, antes] = k.pEsp.at(-5), q = v.valor - antes, o = v.ocorrida.at(v.dias.indexOf(v.em)), w = o == null ? null : peso4(d, v.em), pico = k.pEsp.slice(-4, -1).reduce((x, y) => y[1] > x[1] ? y : x), alto = pico[1] > Math.max(v.valor, antes) + LIMITE.oscilacao[0], sobra = o == null ? null : o - v.valor;
      P.oscilacao = {nome: "A oscilação embutida nas opções", t: tam("oscilacao", q), q, o, sobra, alto, numero: `Em ${dia(v.em)}, o preço das opções embutia ${num(v.valor, 0)}% ao ano. Em ${dia(t0)}, eram ${num(antes, 0)}%${alto ? `, com um pico de ${num(pico[1], 0)}% em ${dia(pico[0])}` : ""}.${o == null ? "" : ` Nos 30 dias anteriores, o preço oscilou no ritmo de ${num(o, 0)}% ao ano.`}${w ? ` Quatro desses dias respondem por ${num(w[0], 0)}% da conta; o comum no último ano foi ${num(w[1], 0)}%.` : ""}`, quando: `De ${dia(t0)} a ${dia(v.em)}. A ocorrida olha para trás; a embutida, para a frente.`, prova: "Índice de opções da Binance. Ele inclui o que se paga a mais por proteção.",
        a: q < 0 ? "o susto passando" : alto ? "mais procura por proteção depois do susto, já diminuindo" : "mais procura por proteção", b: q < 0 ? "menos procura por opções no período" : "menos gente disposta a oferecer opções", separa: "o volume de opções negociadas, que a sala não tem"};
    }
    if (x && k.pTaxa.length > 1) {
      const [t0, antes] = k.pTaxa.at(-2), q = x.valor - antes, r = (y) => `${y < -.05 ? "−" : ""}${com(y, 1)}%`, novo = Math.max(...[a, c, v].filter(Boolean).map((y) => tDe(y.em)), 0), velha = novo && new Date(novo).getUTCMonth() !== new Date(tDe(x.em)).getUTCMonth();
      P.taxa = {nome: "A taxa dos contratos perpétuos", t: tam("taxa", q), q, velha, numero: `Em ${mesDe(x.em)}, a média foi de ${r(x.valor)} ao ano. No mês anterior, ${r(antes)}.`, quando: `Meses fechados.${velha ? " Os outros números da sala são mais novos." : ""}`, prova: "Média do mês, só da Binance. A fórmula já embute um juro fixo de cerca de 11% ao ano.",
        a: x.valor < 0 ? "mais procura pelo lado da queda" : x.valor > 14 ? "pressa de quem aposta na alta" : "ninguém com muita pressa: a taxa não passa do juro embutido", b: x.valor < 0 ? "proteção de quem já tem bitcoin" : x.valor > 14 ? "falta de quem faça a operação contrária" : "dias agitados dos dois lados, que se anulam na média", separa: x.valor < 0 || x.valor > 14 ? "a posição de cada participante no bitcoin, que a sala não tem" : "a taxa dia a dia, que a sala resume em média"};
    }
    const B = P.binance, H = P.chicago, S = P.saldo, O = P.oscilacao, X = P.taxa, l = [B, H].filter(Boolean), dir = (q) => q.t ? Math.sign(q.p) : 0, frases = [], iguais = l.length === 2 && dir(B) === dir(H) && dir(B) !== 0, dif2 = l.length === 2 && dir(B) !== dir(H);
    if (l.length < 2) frases.push("Falta dado recente de uma das bolsas. Não dá para comparar as duas."); else if (iguais) frases.push(`As duas bolsas andaram para o mesmo lado: ${B.p > 0 ? "mais" : "menos"} contratos abertos. Isso muda o tamanho do que está em jogo, e não diz a direção.`); else if (dif2) { const mov = (q) => !dir(q) ? "não teve mudança que dê para ler" : q.p > 0 ? "aumentou" : "diminuiu"; frases.push(`As bolsas não andaram juntas: a Binance ${mov(B)}, e Chicago ${mov(H)}. Não dá para falar em “o mercado” como um só.`); } else frases.push("Nas duas bolsas, a mudança ficou pequena demais para ler.");
    if (S && S.t) frases.push(`Os fundos alavancados ficaram ${S.q < 0 ? "mais vendidos" : "menos vendidos ou mais comprados"}${S.t === 2 ? ", em uma mudança rara para quatro semanas" : ""}. Pode ser ${S.a}. Ou ${S.b}. Falta ver a outra ponta.`);
    if (O) frases.push(`${O.t ? `As opções passaram a embutir ${O.q < 0 ? "menos" : "mais"} oscilação do que quatro semanas antes${O.alto ? ", mas já menos que no pico do período" : ""}.` : "A oscilação embutida nas opções quase não mudou em quatro semanas."}${O.sobra == null || Math.abs(O.sobra) < 6 ? "" : O.sobra > 0 ? " Ela está abaixo da que ocorreu nos últimos 30 dias: pode ser susto passando, ou poucos dias agitados pesando na conta do passado." : " Ela está acima da que ocorreu nos últimos 30 dias: pode ser proteção mais procurada, ou o adicional que se paga por ela."}`);
    if (X && X.velha) frases.push(`A taxa é de ${mesDe(x.em)}. Ela não serve para explicar o que os outros números mostram depois disso.`);
    const palpites = [], D = {}, mes = x ? Math.abs(x.valor) / 12 * 10 : 0;
    if (x && mes >= 1) palpites.push({pergunta: `Quem manteve um contrato de US$ 1.000 na ${x.valor > 0 ? "alta" : "queda"} durante ${mesDe(x.em)} pagou quanto ao outro lado?`, opcoes: [`US$ ${num(mes)}`, `US$ ${num(mes * 12)}`, `US$ ${num(mes * 120)}`], certa: 0, explica: `Cerca de US$ ${num(mes)}. A taxa de ${com(x.valor, 1)}% é de um ano inteiro; para um mês, divida por 12.`});
    else palpites.push({pergunta: "Os contratos abertos aumentaram. Isso quer dizer que mais gente aposta na alta?", opcoes: ["Sim", "Não: para cada comprado há um vendido", "Só se a taxa for zero"], certa: 1, explica: "O número mede quantos contratos existem. Os dois lados têm sempre o mesmo tamanho."});
    if (v) { const u = v.valor / Math.sqrt(365); palpites.push({pergunta: `As opções embutem ${num(v.valor, 0)}% de oscilação ao ano. Quanto é isso em um dia comum?`, opcoes: [`${num(v.valor, 0)}%`, `${num(v.valor / 12, 1)}%`, `${num(u, 1)}%`], certa: 2, explica: `Cerca de ${num(u, 1)}%. Subidas e quedas se compensam em parte; por isso a conta divide por 19, e não por 365. Ela não diz a direção.`}); }
    else palpites.push({pergunta: "Um fundo tem 100 bitcoins e está vendido em contratos de 100 bitcoins. O preço cai 10%. O que acontece com ele?", opcoes: ["Perde 10%", "Ganha 10%", "Fica quase no mesmo lugar"], certa: 2, explica: "Ele perde nas moedas e ganha quase o mesmo no contrato."});
    if (a) D.lados = [["Aluno", `São ${num(a.valor)} bitcoins em contratos na Binance. É tudo aposta na alta?`], ["Professor", "Não. Para cada comprado há um vendido. O número mede o tamanho da mesa, e não o lado que está ganhando."]];
    if (S && S.z < 0 && S.q <= -LIMITE.saldo[0]) D.fundos = [["Aluno", `Os fundos alavancados têm ${com(S.z)} bitcoins a mais vendidos. Eles esperam queda?`], ["Professor", "Alguns, talvez. Outros têm o bitcoin e vendem o contrato para ganhar a diferença de preço: aí a queda quase não os afeta. O relatório só mostra o contrato."]];
    if (O && O.sobra >= 6) D.passado = [["Aluno", `O preço oscilou ${num(O.o, 0)}% e as opções marcam ${num(v.valor, 0)}%. Elas estão erradas?`], ["Professor", "São períodos diferentes. Um olha os 30 dias que passaram; o outro sai do preço das opções de hoje. E poucos dias agitados pesam muito no primeiro."]];
    D.geral = [["Aluno", "Se a taxa é positiva, o mercado está otimista?"], ["Professor", "Não basta. A fórmula da Binance já embute um juro de cerca de 11% ao ano. Só bem acima disso a taxa começa a mostrar pressa de quem aposta na alta."]];
    const falas = Object.values(D);
    return {id: "derivativos", titulo: "Quem está apostando, e o que dá para ler disso?", abertura: `${a && c ? `Há contratos abertos sobre ${num(a.valor + c.abertos.at(-1))} bitcoins em duas bolsas.` : "Há muitos contratos abertos sobre o preço do bitcoin."} Parece um placar, mas não diz quem está ganhando. O que ele diz, então? Comece com um palpite.`, palpites, pistas: [B, O, S, H, X].filter(Boolean),
      historia: {certa: iguais ? 0 : dif2 ? 1 : 2, explica: frases[0]}, frases, dialogos: [falas[0], falas[1] || falas[0]],
      limites: ["O mercado inteiro: são só a Binance e a bolsa de Chicago.", "Quantas posições seriam encerradas à força, e a que preço.", "Se o preço sobe ou cai depois."],
      roteiro: ROTEIRO.derivativos};
  }

  // ---------- textos para levar a uma IA (e para as IAs que leem o repositório) ----------
  const NOMES = {compra: "Quem compra", derivativos: "Derivativos"}, ARQUIVO = {compra: "quem-compra", derivativos: "derivativos"};
  const MODELO = "De [início] a [fim], [quem] [aumentou ou diminuiu] [quanto]. A prova é [documento, relatório, rede ou bolsa]. Pode ser [explicação 1], ou [explicação 2]. Não dá para saber [limite].";
  const CUIDADOS = {compra: ["Endereço não é dono: uma corretora guarda moedas de muita gente em poucos endereços.", "Se uma faixa de endereços ganha quase o que a vizinha perde, pode ser só troca de faixa.", "O fundo guarda em nome de quem tem cotas: queda é mais resgate do que aplicação, e não a opinião do gestor.", "A empresa aparece por ano, o fundo por dia e os quatro fundos por trimestre. Não compare prazos diferentes.", "Moeda que mudou de lugar não é o mesmo que moeda vendida."],
    derivativos: ["Para cada contrato comprado há um vendido: o total não mostra direção.", "Fundo vendido em contrato pode ter o bitcoin do outro lado (operação casada).", "A taxa da Binance já embute um juro fixo de cerca de 11% ao ano: positiva não basta para indicar pressa.", "A taxa é de um mês fechado. Não a use para explicar números mais novos.", "Oscilação não tem direção, e a embutida nas opções inclui o que se paga a mais por proteção."]};
  // o episódio é a análise conduzida em voz alta: o aluno erra onde quase todo mundo erra, e o professor responde com o dado
  const PODCAST = `## Formato: um episódio de podcast que conduz a análise
- **Duas vozes.** O professor é calmo, experiente e usa exemplos do dia a dia. O aluno é curioso, começa pelo erro mais comum e acerta mais a cada pista. São personagens: não use nome de pessoa real.
- **Duração:** de 8 a 10 minutos, cerca de 1.200 a 1.500 palavras.
- **Para ouvir, não para ler:** nada de tabela, lista ou link na fala. Arredonde ao falar ("cerca de 35 mil bitcoins") e diga a data por extenso. No máximo dois números por fala.

Siga esta ordem:
1. **Gancho (30 segundos).** O aluno chega com uma manchete ou conclusão apressada. O professor pergunta: "Como você sabe?"
2. **Palpite.** O professor faz uma pergunta e pede ao ouvinte que responda antes de continuar. Marque [pausa de 5 segundos].
3. **Primeira pista, com o professor.** Ele pensa em voz alta nas quatro perguntas: número e data, comparado com quando, qual é a prova, que outra explicação cabe.
4. **Segunda e terceira pistas, com o aluno.** Agora o aluno faz as quatro perguntas. Ele erra em uma, e o professor corrige com o dado.
5. **Juntando as pistas.** Os dois discutem se elas contam a mesma história. Cada um defende uma explicação possível, e os dois dizem qual dado separaria uma da outra.
6. **Limite.** O professor diz o que não dá para saber, e por quê.
7. **Para fixar.** O aluno resume em uma frase o que sabe e o que não sabe. O professor pede ao ouvinte que faça o mesmo [pausa de 10 segundos] e deixa uma pergunta para a próxima semana.
8. **Aviso final.** "Este é um material de estudo. Não é recomendação de investimento."`;
  // as regras não dependem dos números: são as mesmas no botão de copiar e em roteiros/
  const regras = (id, podcast) => `## O que fazer
1. Diga a data de cada número. Se o mais novo tiver mais de 7 dias, avise que a leitura está velha.
2. Escolha de 2 a 4 pistas. Para cada uma, responda: ${PERGUNTAS.map((x) => x.toLowerCase()).join(" ")}
3. Se a mudança for menor que o mínimo da tabela, diga "pequena demais para ler" e não a interprete.
4. Para cada mudança acima do mínimo, dê duas explicações possíveis e o dado que separaria uma da outra. Diga se a sala tem esse dado.
5. Diga se as pistas contam a mesma história. Se não contam, explique sem tirar média nem escolher a maior.
6. Termine com o que não dá para saber.

## Mínimos para ler, em quatro semanas ou 30 dias
| Pista | Pequena demais | Rara |
|---|---|---|
${(id === "compra" ? [["IBIT", "ibit", "%"], ["Faixa de endereços, em pontos do total de moedas", "faixas", " ponto"], ["Moedas recentes, em pontos do total", "recentes", " ponto"]] : [["Contratos na Binance", "binance", "%"], ["Contratos em Chicago", "chicago", "%"], ["Saldo dos fundos alavancados", "saldo", " bitcoins"], ["Taxa, de um mês para o outro", "taxa", " pontos"], ["Oscilação embutida nas opções", "oscilacao", " pontos"]]).map(([n, q, u]) => `| ${n} | menos de ${num(LIMITE[q][0], LIMITE[q][0] < 1 ? 1 : 0)}${u} | ${num(LIMITE[q][1], LIMITE[q][1] < 1 ? 1 : 0)}${u === " ponto" && LIMITE[q][1] >= 2 ? " pontos" : u} ou mais |`).join("\n")}

## Cuidados desta sala
${CUIDADOS[id].map((x) => `- ${x}`).join("\n")}

## Como escrever
- Português simples, para quem está começando. Frases curtas.${podcast ? "" : " No máximo 350 palavras."}
- Separe o que é fato (número, data e prova) do que é interpretação ("pode ser").
${podcast ? "" : `- Comece com uma pergunta para eu responder antes de ver a leitura. Depois dela, siga com a leitura sem esperar.
- Inclua um diálogo curto: um aluno diz um erro comum sobre um destes dados, e o professor corrige com o número.
- Termine com uma pergunta para eu conferir se entendi.
`}- Não me diga para comprar, vender nem esperar. Não diga para onde o preço caminha. Não invente número: se faltar, diga que falta.`;
  const numeros = (a) => `${a.pistas.map((p) => `### ${p.nome}\n- **Número:** ${p.numero}\n- **Prazo:** ${p.quando}\n- **Prova:** ${p.prova}${p.t == null ? "" : `\n- **Tamanho:** ${TAMANHO[p.t].toLowerCase()}.`}`).join("\n\n")}`;
  const licenca = (id) => id === "derivativos" ? "Fontes: CFTC e Binance Vision. As médias da Binance seguem a licença CC BY-NC-SA 4.0: uso não comercial, com crédito." : "Fontes: Bitview (CC BY 4.0), documentos na SEC e CoinBucha.";
  const explicacoes = (a) => a.pistas.map((p) => `- **${p.nome}:** ${p.t === 0 ? "mudança pequena demais para interpretar." : `pode ser ${p.a}. Ou ${p.b}. O que separaria as duas: ${p.separa}.`}`).join("\n"), itens = (l) => l.map((x) => `- ${x}`).join("\n");
  function paraIA(a, coleta, podcast) {
    return `${podcast ? `Crie um episódio de podcast em que um professor e um aluno fazem, juntos, a leitura da sala "${NOMES[a.id]}" do Terminal de estudo do Bitcoin. O episódio guia a análise do momento, passo a passo. Se você só escreve, entregue o roteiro falado completo.` : `Você é um professor paciente, que ensina a ler dados de mercado. Faça comigo a leitura da sala "${NOMES[a.id]}" do Terminal de estudo do Bitcoin.`} É material de estudo. Não é recomendação de investimento.

Use os números abaixo, coletados em ${coleta}. Se você consegue abrir links, veja antes se há números mais novos em ${DADOS}leitura-${ARQUIVO[a.id]}.md e use os mais recentes. A página da sala (${SITE}?sala=${a.id}) monta os números na tela e pode aparecer vazia para você.

${podcast ? `${PODCAST}

` : ""}${regras(a.id, podcast)}

## Números da sala
${numeros(a)}
${podcast ? `
## Material para a conversa: duas explicações para cada pista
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

## Duas explicações para cada pista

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

Abra primeiro os números do dia. Se não conseguir, diga isso e pare: não use números de memória.

${regras(id)}

## Modelo de frase

> ${MODELO}

## Onde olhar na página

${a.map(([x, y], i) => `${i + 1}. **${x}** ${y}`).join("\n")}

## Se o pedido for um podcast

Use os mesmos números e as mesmas regras, no formato abaixo. O limite de 350 palavras e o diálogo único não valem aqui.

${PODCAST.replace("## Formato", "### Formato")}

## Fontes

${licenca(id).replace("Fontes: ", "")} Este roteiro é gerado por \`scripts/terminal/gerar_leitura.js\`, a partir de \`monitor/terminal-bitcoin/aula.js\`. Mude lá, e não aqui.
`;

  // ---------- tela ----------
  const rs = () => raiz.PerguntasPorMercado, quatro = (p) => `<dl class="quatro">${[["Número e data", p.numero], ["Prazo", p.quando], ["Prova", p.prova], p.t === 0 ? ["Outra explicação", "A mudança é pequena demais para ler. Aqui, a leitura certa é não concluir nada."] : ["Pode ser", `${p.a[0].toUpperCase()}${p.a.slice(1)}. Ou ${p.b}.`], ...(p.t === 0 ? [] : [["O que separaria as duas", `${p.separa[0].toUpperCase()}${p.separa.slice(1)}.`]])].map(([x, y]) => `<div><dt>${x}</dt><dd>${esc(y)}</dd></div>`).join("")}</dl>`;
  const palpite = (q, i) => `<div class="rapida" data-treino="${i}"><p class="pgt">${esc(q.pergunta)}</p>${rs().respostas(q)}</div>`;
  const dialogo = (f) => `<div class="dialogo"><p class="rot">Diálogo fictício</p><p class="fala"><b>${f[0][0]}</b> ${esc(f[0][1])}</p><p class="nota">O que você responderia?</p><details><summary>Ver a resposta do professor</summary>${f.slice(1).map(([q, t]) => `<p class="fala"><b>${q}</b> ${esc(t)}</p>`).join("")}</details></div>`;
  function html(a, coleta) {
    const [p1, p2, ...outras] = a.pistas, H = {pergunta: "As pistas do mês contam a mesma história?", opcoes: ["Sim, apontam para o mesmo lado", "Não, cada uma conta uma parte", "Não dá para dizer com o que há"], ...a.historia};
    if (a.id === "derivativos") H.pergunta = "Nas duas bolsas, os contratos abertos contam a mesma história?";
    const cartao = (p) => `<details class="pista"><summary><b>${esc(p.nome)}</b><small>${p.t == null ? "Comparação por ano" : TAMANHO[p.t]}</small></summary>${quatro(p)}</details>`;
    const momentos = [
      ["Comece com um palpite", `<p class="ve">${esc(a.abertura)}</p>${palpite(a.palpites[0], 0)}`],
      ["O professor lê uma pista", p1 ? `<p>Repare na ordem das perguntas. Ela serve para qualquer número da sala.</p><h4>${esc(p1.nome)}</h4>${quatro(p1)}${dialogo(a.dialogos[0])}` : "<p>Faltou dado recente para esta parte.</p>"],
      ["Agora é a sua vez", `${palpite(a.palpites[1], 1)}${p2 ? `<h4>${esc(p2.nome)}</h4><p class="ve">${esc(p2.numero)}</p><p>Responda em voz alta ou no papel:</p><ol class="quatro-p">${PERGUNTAS.map((x) => `<li>${x}</li>`).join("")}</ol><details><summary>Conferir com o professor</summary>${quatro(p2)}</details>` : ""}`],
      ["Junte as pistas", `<p>Abra as que quiser. Cada uma traz duas explicações possíveis.</p><div class="pistas">${a.pistas.map(cartao).join("")}</div><div class="rapida" data-treino="2"><p class="pgt">${H.pergunta}</p>${rs().respostas(H)}</div><details class="abre-leitura"><summary>Ver o que pode estar ocorrendo</summary><ul class="frases">${a.frases.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>`],
      ["Feche com a sua frase", `<p>Sem voltar: quais são as quatro perguntas?</p><details><summary>Conferir</summary><ol class="quatro-p">${PERGUNTAS.map((x) => `<li>${x}</li>`).join("")}</ol></details><p class="ve">Agora complete: “Hoje eu sei que ___, mas não sei ___.”</p><p>Volte outro dia e refaça com os números novos, antes de abrir as respostas.</p><h4>O que esta sala não responde</h4><ul>${a.limites.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p><button type="button" class="liso" data-parte="roteiro">Fazer a minha leitura com o roteiro</button></p>`]];
    return `<div class="seg partes" role="tablist" aria-label="Partes da aula prática">${[["leitura", "Leitura de agora"], ["roteiro", "Roteiro de leitura"], ["ia", "Levar para a minha IA"]].map(([x, n], i) => `<button type="button" role="tab" id="aba-${x}" aria-controls="parte-${x}" aria-selected="${!i}"${i ? ' tabindex="-1"' : ""}>${n}</button>`).join("")}</div>
      <section id="parte-leitura" role="tabpanel" aria-labelledby="aba-leitura">${momentos.map(([t, c], i) => `<div class="momento" data-m="${i}"${i ? " hidden" : ""}><p class="rot">${i + 1} de ${momentos.length}</p><h3 tabindex="-1">${t}</h3>${c}</div>`).join("")}<div class="passa"><button type="button" class="liso" data-anda="-1" hidden>Voltar</button><button type="button" class="seguinte" data-anda="1">Continuar</button></div></section>
      <section id="parte-roteiro" role="tabpanel" aria-labelledby="aba-roteiro" hidden><h3 tabindex="-1">Faça a sua leitura</h3><p>Cinco passos, com a sala aberta. As respostas não estão aqui de propósito.</p><ol class="passos-aula">${a.roteiro.map(([x, y], i) => `<li><h4>${esc(x)}</h4><p>${esc(y)}</p>${i === 3 ? dialogo(a.dialogos[1]) : ""}</li>`).join("")}</ol><p class="modelo">${esc(MODELO)}</p><label for="minha">A sua leitura</label><textarea id="minha" rows="4" placeholder="Escreva aqui. Nada é enviado nem guardado."></textarea><p><button type="button" class="liso" data-compara>Comparar com a leitura de agora</button></p></section>
      <section id="parte-ia" role="tabpanel" aria-labelledby="aba-ia" hidden><h3 tabindex="-1">Leve a aula para a sua IA</h3><p>Escolha o formato, copie e cole no assistente que preferir. O texto já leva os números desta coleta, porque muitos assistentes não conseguem ler a página pelo link.</p><div class="copias"><div><h4>Leitura por escrito</h4><p>A IA faz a leitura com você, com uma pergunta no começo e outra no fim.</p><button type="button" class="liso" data-copia="ia">Copiar para leitura</button></div><div><h4>Podcast</h4><p>Professor e aluno fazem a análise em voz alta. Serve para um gerador de áudio ou para pedir o roteiro falado.</p><button type="button" class="liso" data-copia="podcast">Copiar para podcast</button></div></div><p role="status" class="ve" data-o="copiou"></p><p class="nota">A IA pode errar. Confira cada número que ela citar com a sala.</p>${[["ia", "Ver o texto da leitura"], ["podcast", "Ver o texto do podcast"]].map(([x, n]) => `<details><summary>${n}</summary><textarea id="texto-${x}" rows="14" readonly aria-label="${n}">${esc(paraIA(a, coleta, x === "podcast"))}</textarea></details>`).join("")}<p class="nota">Para agentes que leem repositórios, o roteiro está na <a href="https://github.com/nilsonjacobcosta/market-lab/tree/main/roteiros" rel="noopener">pasta roteiros</a> do market-lab.</p></section>`;
  }
  const AULAS = {compra, derivativos};
  // modelos = {sala: o que a sala montou}; o botão só aparece quando há pelo menos duas pistas
  function ligar(janela, modelos, host, d) {
    const $ = (s) => janela.querySelector(s), $$ = (s) => [...janela.querySelectorAll(s)], prontas = {}; let m = 0;
    Object.keys(AULAS).forEach((id) => { const cab = host.querySelector(`#sala-${id} .cab-sala`); if (!cab || !modelos[id]) return; const a = AULAS[id](modelos[id], d); if (a.pistas.length < 2) return; prontas[id] = a; cab.insertAdjacentHTML("beforeend", `<p class="chama-aula"><button type="button" data-aula="${id}">Aula prática</button> <span>Aprenda a ler esta sala com os números da última coleta.</span></p>`); });
    const foca = (e) => { janela.scrollTop = 0; if (e) e.focus({preventScroll: true}); };
    const momento = (i, foco = true) => { m = i; $$(".momento").forEach((e, j) => { e.hidden = j !== i; }); $('[data-anda="-1"]').hidden = !i; const ult = i === $$(".momento").length - 1; $('[data-anda="1"]').hidden = ult; if (foco) foca($(`[data-m="${i}"] h3`)); };
    const parte = (x, foco) => { $$("[role=tab]").forEach((b) => { const s = b.id === `aba-${x}`; b.setAttribute("aria-selected", String(s)); b.tabIndex = s ? 0 : -1; if (s && foco === "aba") b.focus(); }); $$("[role=tabpanel]").forEach((p) => { p.hidden = p.id !== `parte-${x}`; }); if (foco === "parte") foca($(`#parte-${x} h3`)); };
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-aula]"); if (!b) return; const a = prontas[b.dataset.aula];
      $("h2").textContent = a.titulo; $(".corpo-aula").innerHTML = html(a, `${d.gerado_brt} (horário de Brasília)`);
      [...a.palpites, a.historia].forEach((q, i) => { const o = i < 2 ? q : {...q, opcoes: ["Sim, apontam para o mesmo lado", "Não, cada uma conta uma parte", "Não dá para dizer com o que há"]}; rs().ligar($(`[data-treino="${i}"]`), o); });
      momento(0, false); janela.showModal(); foca($("h2"));
    });
    let noFundo = false;   // só fecha o toque que começou no fundo escuro
    janela.addEventListener("pointerdown", (e) => { noFundo = e.target === janela; });
    janela.addEventListener("click", async (e) => {
      const b = e.target.closest("button"); if (!b) { if (e.target === janela && noFundo) janela.close(); return; }
      if (b.classList.contains("fecha-aula")) janela.close(); else if (b.role === "tab" || b.getAttribute("role") === "tab") parte(b.id.slice(4)); else if (b.dataset.anda) momento(m + +b.dataset.anda); else if (b.dataset.parte) parte(b.dataset.parte, "parte");
      else if (b.hasAttribute("data-compara")) { parte("leitura"); momento(3); $(".abre-leitura").open = true; }
      else if (b.hasAttribute("data-copia")) { const t = $(`#texto-${b.dataset.copia}`), o = $('[data-o="copiou"]'); try { await raiz.navigator.clipboard.writeText(t.value); o.textContent = "Copiado. Agora cole no seu assistente."; } catch { t.closest("details").open = true; t.focus(); t.select(); o.textContent = "O navegador não deixou copiar. O texto está selecionado: copie pelo menu ou pelo teclado."; } }
    });
    janela.addEventListener("keydown", (e) => { const t = $$("[role=tab]"), i = t.indexOf(e.target), p = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (i < 0 || !p) return; e.preventDefault(); parte(t[(i + p + t.length) % t.length].id.slice(4), "aba"); });
  }
  raiz.AulaDasSalas = {compra, derivativos, html, ligar, paraIA, paraArquivo, roteiroFixo, ARQUIVO, ROTEIRO, LIMITE};
})(this);
