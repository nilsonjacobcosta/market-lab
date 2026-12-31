/* Aula das salas Quem compra e Derivativos: um roteiro guiado, montado por regras fixas sobre os mesmos números da sala. Nada é escrito por IA
   na hora. Passo sem dado no prazo some, e a conclusão só usa as pistas que sobraram. As frases entram já prontas para HTML. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado, {tDe} = raiz.ContasPorMercado, {num, dataBR} = raiz.CartoesPorMercado, NB = "\u00a0";
  const com = (x, c = 0) => num(Math.abs(x), c), dia = (s) => dataBR(tDe(s)), maisMenos = (x) => x > 0 ? "a mais" : "a menos", lado = (x) => Math.sign(x);
  const pct = (a, b) => com((a / b - 1) * 100, 1), lista = (l) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`;

  // ---------- Quem compra ----------
  function compra(k) {
    const {m, T, fundo: f, empresa: e} = k, passos = [], pistas = [], viz = m.faixas.de_100_a_1mil && m.faixas.de_100_a_1mil.mudou[30], grandes = ["de_1mil_a_10mil", "mais_de_10mil"].map((x) => m.faixas[x]).filter((x) => x && x.mudou[30] != null), somaG = grandes.length === 2 ? grandes[0].mudou[30] + grandes[1].mudou[30] : null;
    const conhecidos = [e && [`a empresa ${esc(e.nome)}`, e.bitcoins], f && ["o fundo IBIT", f.bitcoins]].filter(Boolean);
    passos.push({t: "O que dá para saber sobre quem guarda?", ve: [`Existem ${num(m.total)} bitcoins.`, ...(conhecidos.length ? [`Nesta sala, os donos com nome e número recente são ${lista(conhecidos.map(([n, q]) => `${n}, com ${num(q)} (${num(q / m.total * 100, 1)}%)`))}.`] : [])],
      leia: "Há dois tipos de prova aqui. O documento diz o nome do dono, mas chega com atraso. A rede mostra todas as moedas na hora, mas só mostra endereços, sem nome. Ao ler uma notícia sobre quem está comprando, pergunte primeiro de qual dos dois tipos ela veio.",
      cuidado: "Os bitcoins de um fundo são de quem tem as cotas. O fundo só guarda."});
    if (f && f.mes_antes) {
      const d = f.bitcoins - f.mes_antes[1], ano = (k.fundos ? k.fundos.itens : []).find((x) => x.nome === f.nome), a = ano ? f.bitcoins - ano.antes : 0;
      passos.push({t: "O dinheiro entrou ou saiu do maior fundo?", ve: [d ? `De ${dia(f.mes_antes[0])} a ${dia(f.em)}, o IBIT ficou com ${com(d)} bitcoins ${maisMenos(d)} (${pct(f.bitcoins, f.mes_antes[1])}%).` : `De ${dia(f.mes_antes[0])} a ${dia(f.em)}, a quantidade do IBIT não mudou.`, ...(a ? [`Desde ${dia(k.fundos.de)}, são ${com(a)} ${maisMenos(a)}.`] : [])],
        leia: "O fundo não escolhe a hora de comprar. Quando entra mais dinheiro do que sai, ele precisa de mais bitcoins; quando sai mais, entrega ou negocia parte dos que tem. Por isso a quantidade funciona como um termômetro da vontade de quem investe por esse caminho.",
        cuidado: "É um fundo só. Quem sai dele pode ter ido para outro fundo, com taxa menor, e não para fora do bitcoin."});
      if (d) pistas.push({nome: "Maior fundo dos EUA", s: lado(d), diz: `${com(d)} ${maisMenos(d)}`, quando: `de ${dia(f.mes_antes[0])} a ${dia(f.em)}`, prova: "Quantidade divulgada pelo fundo e lida por outro site"});
    }
    if (e) {
      const [de, antes] = e.fins_de_ano.at(-1), d = e.bitcoins - antes, dif = e.preco_contra_custo, perdido = Math.abs(e.custo_medio * dif / 100 * e.bitcoins) / 1e9;
      passos.push({t: "E a empresa que mais acumula?", ve: [d ? `De ${dia(de)} a ${dia(e.em)}, a ${esc(e.nome)} ficou com ${com(d)} bitcoins ${maisMenos(d)}.` : `A ${esc(e.nome)} não mudou a quantidade desde ${dia(de)}.`, Math.abs(dif) < .5 ? "O preço está praticamente igual ao custo médio dela." : `O custo médio dela é US$${NB}${num(e.custo_medio)}, e o preço está ${com(dif)}% ${dif < 0 ? "abaixo" : "acima"} disso. No papel, a diferença é de uns US$${NB}${num(perdido, 0)} bilhões ${dif < 0 ? "de perda" : "de ganho"}.`],
        leia: "Custo médio é tudo o que ela pagou, dividido pelo que ela tem. Ele responde “a que preço ela empata?”. Perda ou ganho no papel só vira dinheiro quando a moeda é negociada.",
        cuidado: "Quantidade grande não prova que a decisão foi boa nem ruim. E o preço de empate dela não segura o mercado: é só uma conta."});
      if (d) pistas.push({nome: esc(e.nome), s: lado(d), diz: `${com(d)} ${maisMenos(d)}`, quando: `de ${dia(de)} a ${dia(e.em)}`, prova: "Documento entregue à SEC, que regula o mercado dos EUA"});
    }
    if (somaG != null) {
      passos.push({t: "As “baleias” estão acumulando?", ve: [somaG ? `Em 30 dias, os endereços com mais de mil bitcoins passaram a somar ${com(somaG)} moedas ${maisMenos(somaG)}.` : "Em 30 dias, os endereços com mais de mil bitcoins não mudaram no total.", `Os da faixa de 100 a mil somam ${viz ? `${com(viz)} ${maisMenos(viz)}` : "quase o mesmo de antes"}.`],
        leia: "“Baleia” é o apelido de quem tem muito bitcoin. Só que muitos endereços grandes são de corretoras e de fundos, com moedas de muita gente. Uma faixa cresce também quando alguém junta vários endereços em um só.",
        cuidado: "Este é o dado que mais engana nesta sala. Se uma faixa sobe quase o mesmo que a vizinha cai, a explicação mais simples é mudança de endereço, e não compra."});
      if (somaG) pistas.push({nome: "Endereços com mais de mil", s: lado(somaG), diz: `${com(somaG)} ${maisMenos(somaG)}`, quando: "em 30 dias", prova: "Leitura da rede, sem saber o dono"});
    }
    if (m.recentes.mudou[30]) {
      const r = m.recentes, d = r.mudou[30];
      passos.push({t: "Moedas paradas voltaram a se mexer?", ve: [`${num(r.parte, 0)}% das moedas mudaram de lugar nos últimos 150 dias.`, `Em 30 dias, esse grupo ${d > 0 ? "cresceu" : "encolheu"} ${com(d)} moedas, ou ${com(d / m.total * 100, 1)}% de todas.`],
        leia: "Quando moeda antiga se move, ela entra neste grupo. Quando fica quieta por 150 dias, sai dele. Um grupo que cresce mostra movimento, e um que encolhe mostra gente guardando.",
        cuidado: "Um salto de um mês para o outro pode ser uma única corretora trocando de cofre. Confira no gráfico da sala se a mudança durou."});
    }
    const s = new Set(pistas.map((x) => x.s)), quem = (v) => lista(pistas.filter((x) => x.s === v).map((x) => x.nome));
    const junta = pistas.length < 2 ? "Sobrou pouca informação no prazo para comparar pistas hoje." : s.size === 1 ? `As ${pistas.length} pistas apontam para o mesmo lado: ${s.has(1) ? "aumento" : "redução"}. Isso ainda não explica o preço, porque os prazos são diferentes e esses donos são só uma parte.` : `As pistas não concordam. Aumentaram: ${quem(1)}. Diminuíram: ${quem(-1)}. Então uma manchete como “os grandes estão comprando” conta só uma parte da história. Repare também nos prazos, que não são iguais.`;
    const q = [{pergunta: "Um endereço com 5 mil bitcoins aparece na rede. O que se pode afirmar?", opcoes: ["Que uma pessoa muito rica comprou", "Que alguém controla essas moedas, sem saber quem", "Que o preço está perto de subir"], certa: 1, explica: "Pode ser uma pessoa, um fundo ou uma corretora com milhares de clientes. A rede não traz o nome."},
      {pergunta: "A quantidade de bitcoins de um fundo caiu. Qual é a leitura mais direta?", opcoes: ["Houve mais resgate do que aplicação nesse fundo", "O gestor acha que o preço cairá", "O bitcoin perdeu valor nesse dia"], certa: 0, explica: "A quantidade acompanha o dinheiro que entra e sai do fundo. Ela não mostra a opinião do gestor, e o preço muda sem mudar a quantidade."}];
    if (s.size === 2) q.push({pergunta: "Hoje as pistas desta sala apontam para lados diferentes. O que fazer com isso?", opcoes: ["Ficar com a maior e ignorar o resto", "Tirar a média das três", "Aceitar que não há resposta única e olhar prazo e prova de cada uma"], certa: 2, explica: "São donos, prazos e tipos de prova diferentes. Somar ou escolher uma só apagaria justamente o que ensina."});
    return {titulo: "Quem está comprando, e como saber?", passos, pistas, junta, perguntas: q, nao: ["Quem está do outro lado. Para cada bitcoin comprado, outro foi vendido.", "O que os outros donos fizeram: a empresa e o fundo são uma parte pequena do total.", "Se o preço sobe ou cai depois. Nada aqui mede isso."]};
  }

  // ---------- Derivativos ----------
  const altura = (p) => p >= 75 ? "alto" : p <= 25 ? "baixo" : "no meio", ondeFica = (p) => p >= 75 ? "entre os 25% mais altos" : p <= 25 ? "entre os 25% mais baixos" : "na metade do meio";
  function derivativos(k) {
    const {taxa: x, abertos: a, cme: c, esperada: v} = k, passos = [], pistas = [], q = [];
    if (a || c) {
      const n = [a && `${num(a.valor)} bitcoins na Binance, em ${dia(a.em)}`, c && `${num(c.abertos.at(-1))} na bolsa de Chicago, em ${dia(c.em)}`].filter(Boolean);
      passos.push({t: "Quanto está apostado em contratos?", ve: [`Há contratos abertos sobre ${lista(n)}.`, ...(k.parte == null ? [] : [`Juntos, equivalem a ${num(k.parte, 1)}% de todos os bitcoins.`]), ...(a ? [`Na Binance, o valor está ${ondeFica(a.posicao)} do histórico semanal desde ${a.dias[0].slice(0, 4)}.`] : [])],
        leia: "Pense em uma mesa de apostas. Contrato aberto é cada aposta ainda sem resultado, e toda aposta tem dois lados. O número diz o tamanho da mesa, e não quem está ganhando.",
        cuidado: "Mesa grande quer dizer que mais posições podem ser encerradas à força se o preço andar rápido. Não diz para que lado, nem quando."});
      if (a) pistas.push({nome: "Tamanho da mesa", diz: `${num(a.valor)} bitcoins na Binance`, s: altura(a.posicao), quando: dia(a.em), prova: "Média de um dia por semana, só da Binance"});
      q.push({pergunta: "Os contratos abertos dobraram. O que isso diz sobre a direção do preço?", opcoes: ["Que mais gente aposta na alta", "Nada: para cada comprado há um vendido", "Que mais gente aposta na queda"], certa: 1, explica: "O número mede quantos contratos existem. Os dois lados são sempre do mesmo tamanho."});
    }
    if (x) {
      const zero = Math.abs(x.valor) < .05, custo = Math.abs(x.valor) / 100 * 1000 / 12;
      passos.push({t: "Quem está pagando para continuar na aposta?", ve: [`Em ${dia(x.em).slice(3)}, a taxa média foi de ${x.valor < 0 && !zero ? "−" : ""}${com(x.valor, 1)}% ao ano, ${ondeFica(x.posicao)} do histórico mensal.`, zero ? "Os pagamentos dos dois lados quase se anularam." : `Na prática: quem manteve US$${NB}1.000 na ${x.valor > 0 ? "alta" : "queda"} durante aquele mês pagou perto de US$${NB}${num(custo, custo < 1 ? 1 : 0)} ao outro lado.`],
        leia: "O contrato perpétuo não tem data para acabar. Para ele não se afastar do preço do bitcoin, um lado paga ao outro. Se o preço do contrato passa o do bitcoin, quem aposta na alta costuma pagar; se fica abaixo, quem aposta na queda. A taxa mostra, então, de que lado há mais pressa.",
        cuidado: "É a média de um mês fechado, e os outros números desta aula são mais novos. Taxa alta também pode durar meses sem que nada aconteça."});
      pistas.push({nome: "Custo de apostar", diz: `${x.valor < 0 && !zero ? "−" : ""}${com(x.valor, 1)}% ao ano`, s: altura(x.posicao), quando: dia(x.em).slice(3), prova: "Média do mês, só da Binance"});
      q.push({pergunta: "A taxa do contrato perpétuo está positiva. Quem paga a quem?", opcoes: ["Quem aposta na alta paga a quem aposta na queda", "Quem aposta na queda paga a quem aposta na alta", "Os dois pagam à corretora"], certa: 0, explica: "Taxa positiva costuma aparecer quando o preço do contrato passa o do bitcoin. Quem está comprado paga para continuar ali, e o dinheiro fica com o outro lado."});
    }
    const s = k.saldos && k.saldos.alavancados;
    if (c && s && s.length > 4) {
      const hoje = s.at(-1)[1], antes = s.at(-5), menor = Math.abs(hoje) < Math.abs(antes[1]);
      passos.push({t: "Fundo apostando na queda, ou fazendo outra coisa?", ve: [hoje ? `Em Chicago, os fundos alavancados estão com ${com(hoje)} bitcoins a mais ${hoje < 0 ? "vendidos do que comprados" : "comprados do que vendidos"}, em ${dia(c.em)}.` : "Em Chicago, os fundos alavancados estão com os dois lados iguais.", `Em ${dataBR(antes[0])}, a diferença era de ${com(antes[1])}${lado(antes[1]) !== lado(hoje) ? ", para o outro lado" : `: ela ${hoje === antes[1] ? "não mudou" : menor ? "diminuiu" : "aumentou"}`}.`],
        leia: hoje < 0 ? "Parece aposta na queda, mas há outra explicação comum. O fundo tem o bitcoin, ou cotas de um ETF, e vende o contrato ao mesmo tempo. Se o preço sobe ou cai, um lado compensa o outro, e ele fica com a diferença entre os dois preços." : "Parece aposta na alta, e pode ser. Mas quem está vendido em outro lugar também compra o contrato para se proteger. Aí, se o preço sobe ou cai, um lado compensa o outro.",
        cuidado: "O relatório mostra a ponta do contrato, e não a outra. Por isso ele não separa quem aposta de quem está protegido."});
      q.push({pergunta: "Um fundo tem 100 bitcoins e está vendido em contratos de 100 bitcoins. O preço cai 10%. O que acontece com ele?", opcoes: ["Perde 10%", "Ganha 10%", "Fica quase no mesmo lugar"], certa: 2, explica: "Ele perde nas moedas e ganha quase o mesmo no contrato. Quem olha só o contrato acha que ele apostou na queda."});
    }
    if (v) {
      const oco = v.ocorrida.at(v.dias.indexOf(v.em)), d = v.valor / Math.sqrt(365), mes = v.valor * Math.sqrt(30 / 365);
      passos.push({t: "Quanto o mercado espera que o preço balance?", ve: [`As opções da Binance embutem uma oscilação de ${num(v.valor, 0)}% ao ano, em ${dia(v.em)}, ${ondeFica(v.posicao)} do histórico desde ${v.dias[0].slice(0, 4)}.`, ...(oco == null ? [] : [`Nos 30 dias anteriores, o preço oscilou no ritmo de ${num(oco, 0)}% ao ano: ${Math.abs(oco - v.valor) < 3 ? "quase o mesmo" : oco > v.valor ? "mais do que as opções esperam daqui para a frente" : "menos do que as opções esperam daqui para a frente"}.`])],
        leia: `Traduza para o dia a dia: ${num(v.valor, 0)}% ao ano são cerca de ${num(d, 1)}% em um dia, ou ${num(mes, 0)}% em 30 dias. Na conta usual, o preço fica dentro dessa faixa em cerca de dois de cada três períodos. No terceiro, passa dela.`,
        cuidado: "Oscilação não tem direção: vale para cima e para baixo. E o bitcoin tem mais dias extremos do que essa conta supõe."});
      pistas.push({nome: "Oscilação esperada", diz: `${num(v.valor, 0)}% ao ano`, s: altura(v.posicao), quando: dia(v.em), prova: "Índice de opções, só da Binance"});
      q.push({pergunta: "A oscilação esperada subiu muito. O que as opções estão dizendo?", opcoes: ["Que esperam movimento maior, sem dizer para que lado", "Que esperam queda", "Que esperam alta"], certa: 0, explica: "Ela mede o tamanho do movimento esperado, e não o lado dele."});
    }
    const cheia = a && a.posicao >= 75, cara = x && x.posicao >= 75;
    const junta = pistas.length < 2 || !a || !x ? "Sobrou pouca informação no prazo para comparar pistas hoje." : cheia && cara ? "A mesa está grande, e o custo de apostar também está alto. Nesse quadro, um movimento brusco encerra mais posições à força. Isso não diz se ele vem, nem quando."
      : cheia ? `A mesa está grande, mas o custo de apostar está ${x.posicao <= 25 ? "baixo" : "no meio do histórico"}. Muito contrato aberto não é o mesmo que pressa: parte dele pode ser proteção ou operação casada, como no exemplo do fundo.`
      : cara ? "O custo de apostar está alto, com uma mesa que não está entre as maiores. Há pressa de um lado, mas com menos contratos em jogo." : "Nem o tamanho da mesa nem o custo de apostar estão entre os mais altos do histórico. É um retrato mais calmo, e retrato calmo também muda de um dia para o outro.";
    return {titulo: "Quem está apostando, e quanto paga por isso?", passos, pistas, junta: junta + (v && pistas.length > 1 ? v.posicao >= 75 ? " As opções, por sua vez, esperam um balanço maior que o de costume." : v.posicao <= 25 ? " As opções, por sua vez, esperam um balanço menor que o de costume." : "" : ""), perguntas: q,
      nao: ["O mercado inteiro: são só a Binance e a bolsa de Chicago.", "Quantas posições seriam encerradas à força, e a que preço.", "Se o preço sobe ou cai depois. Nada aqui mede isso."]};
  }

  // ---------- tela ----------
  function html(a) {
    const {respostas} = raiz.PerguntasPorMercado, seta = {1: "▲ aumentou", "-1": "▼ diminuiu", alto: "Alto no histórico", baixo: "Baixo no histórico", "no meio": "No meio do histórico"};
    return `<ol class="passos-aula">${a.passos.map((p) => `<li><h3>${p.t}</h3><p class="rot">O que o dado mostra</p><p class="ve">${p.ve.join(" ")}</p><p class="rot">Como ler</p><p>${p.leia}</p><p class="cuida"><b>Cuidado.</b> ${p.cuidado}</p></li>`).join("")}
      <li><h3>Juntando as pistas</h3>${a.pistas.length ? `<ul class="pistas">${a.pistas.map((p) => `<li><b>${p.nome}</b><strong>${seta[p.s]}</strong><span>${p.diz}, ${p.quando}</span><small>${p.prova}</small></li>`).join("")}</ul>` : ""}<p class="ve">${a.junta}</p></li></ol>
      <section class="treino"><h3>Confira se ficou claro</h3><p class="nota">Não vale nota, e nada fica guardado.</p>${a.perguntas.map((q, i) => `<div class="rapida" data-treino="${i}"><p><b>${i + 1}.</b> ${esc(q.pergunta)}</p>${respostas(q)}</div>`).join("")}</section>
      <section><h3>O que esta aula não responde</h3><ul>${a.nao.map((x) => `<li>${x}</li>`).join("")}</ul></section>`;
  }
  const AULAS = {compra, derivativos};
  // modelos = {sala: o que a sala montou}; o botão só aparece quando há aula
  function ligar(janela, modelos, host) {
    const $ = (s) => janela.querySelector(s);
    Object.keys(AULAS).forEach((id) => { const cab = host.querySelector(`#sala-${id} .cab-sala`), n = modelos[id] && AULAS[id](modelos[id]).passos.length + 1; if (cab && n > 2) cab.insertAdjacentHTML("beforeend", `<p class="chama-aula"><button type="button" data-aula="${id}">Abrir a aula desta sala</button> <span>${n} passos curtos, com os números da última coleta.</span></p>`); });
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-aula]"); if (!b) return;
      const a = AULAS[b.dataset.aula](modelos[b.dataset.aula]);
      $("h2").textContent = a.titulo; $(".corpo-aula").innerHTML = html(a);
      a.perguntas.forEach((q, i) => raiz.PerguntasPorMercado.ligar($(`[data-treino="${i}"]`), q));
      janela.showModal(); janela.scrollTop = 0; $("h2").focus({preventScroll: true});
    });
    let noFundo = false;   // só fecha o toque que começou no fundo escuro
    janela.addEventListener("pointerdown", (e) => { noFundo = e.target === janela; });
    janela.addEventListener("click", (e) => { if (e.target.closest(".fecha-aula") || (e.target === janela && noFundo)) janela.close(); });
  }
  raiz.AulaDasSalas = {compra, derivativos, html, ligar};
})(this);
