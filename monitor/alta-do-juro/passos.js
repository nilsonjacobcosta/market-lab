/* Contas e textos de "Antes e depois da alta do juro": recebe textos.json, a configuração dos mercados (a mesma de Um mercado
   por vez) e mercados.json, e devolve os três passos prontos para a tela.
   Sem DOM e sem rede: pagina.js escreve, desenho.js desenha e tests/alta_do_juro.test.js confere. */
(function (raiz) {
  "use strict";
  const emNode = typeof module !== "undefined" && module.exports;
  const C = emNode ? require("../por-mercado/calculos.js") : raiz.ContasPorMercado;
  const K = emNode ? require("../por-mercado/cartoes.js") : raiz.CartoesPorMercado;
  const {DIA, SEMANA, segunda, ultimo, ano} = C, {num, pct, taxa, pontos, soMenos, comSinal, mesAno, dataBR, lista} = K;
  const MEIO_ANO = 26, MESES_NO_GRAFICO = 36;   // semanas; meses
  const VESPERA = 3 * SEMANA;   // o último dado antes da decisão pode ter até três semanas
  const PARADO = 0.1, MOVIMENTO = 0.5;   // em pontos percentuais: menos que o primeiro é ficar parado; a partir do segundo é um movimento
  const maiuscula = (s) => s[0].toUpperCase() + s.slice(1), umaCasa = (v) => soMenos(v, 1) + "%";
  const conta = (l, f) => l.filter(f).length, parte = (n, de) => `${Math.round(100 * n / de)}%`, tipo = (s) => s > 0 ? "alta" : "corte";

  // O que os três passos têm em comum; `certa` é a resposta que os dados dão ao palpite.
  const passo = (t, base, dados, certa, resto) => ({...t, palpite: {...t.palpite, certa}, pesquisa: {...t.pesquisa, nivel: `Nível ${t.pesquisa.nivel} (${base.niveis[t.pesquisa.nivel]})`},
    avisos: resto.fontes.filter((f) => f.atraso).map((f) => `${f.serie}: ${f.ultimo}${f.atraso}.`), ...resto});

  /* ---------- 1. antes: o que se esperava e as viradas do banco central ---------- */
  // Vezes em que a expectativa fez um movimento em 26 semanas contra o último passo do banco central, e se a virada veio até
  // 26 semanas depois. Semanas separadas por menos que isso são a mesma vez; a que ainda está em aberto não conta. A comparação é
  // por semana: a Selic vem datada no domingo e a pesquisa, na sexta, e a sexta da semana da decisão já é depois dela.
  function movimentos(espera, ciclos) {
    const l = [], prazo = MEIO_ANO * SEMANA, fim = ultimo(espera)[0];
    espera.forEach(([x, v]) => {
      const a = C.ate(espera, segunda(x) - prazo + 6 * DIA), c = ultimo(ciclos.filter((y) => segunda(y.ini) <= x)), u = ultimo(l);
      if (!a || !c || Number(((v - a[1]) * -c.s).toFixed(4)) < MOVIMENTO) return;
      if (u && u.s === -c.s && x - u.fim <= prazo) u.fim = x; else l.push({s: -c.s, ini: x, fim: x});
    });
    return l.map((m) => ({...m, virou: ciclos.some((c) => c.s === m.s && segunda(c.ini) > m.ini && segunda(c.ini) <= m.fim + prazo)})).filter((m) => m.virou || m.fim + prazo <= fim);
  }

  // A pesquisa tem data marcada, e por isso dá para conferir: a distância média entre o que ela esperava e o que aconteceu, ao lado
  // da distância de quem supusesse que o juro não mudaria.
  function conferir(espera, taxas, dias, fim) {
    const l = espera.filter((q) => q[0] + dias * DIA <= fim).map(([x, v]) => [v, C.vigente(taxas, x)].map((y) => Math.abs(y - C.vigente(taxas, x + dias * DIA))));
    return l.length ? [0, 1].map((k) => l.reduce((s, q) => s + q[k], 0) / l.length) : null;
  }

  function antes(t, base, paises, dados) {
    const feitos = paises.filter((m) => t.expectativa[m.id]).map((m) => K.tentar(() => {
      const e = t.expectativa[m.id], espera = dados.bruta(e.serie), taxas = dados.juro(m.juro.serie), ciclos = C.ciclosDeJuro(dados.decisoes(m.juro));
      const viradas = ciclos.flatMap((c) => {
        const b = C.ate(espera, segunda(c.ini) - DIA), a = b && C.ate(espera, segunda(b[0]) - MEIO_ANO * SEMANA + 6 * DIA);
        if (!a || segunda(c.ini) - b[0] > VESPERA) return [];
        const dif = Number((b[1] - a[1]).toFixed(4)), lado = Math.abs(dif) < PARADO ? 0 : Math.sign(dif) * c.s;   // 1: na direção da virada; -1: contra
        return [{s: c.s, ini: c.ini, de: a[1], para: b[1], janela: [a[0], b[0]], lado, antecipou: lado === 1}];
      });
      const juro = espera.map((q) => [q[0], C.vigente(taxas, q[0])]).filter((q) => q[1] != null), esperado = new Map(espera);
      const erro = e.dias_a_frente && conferir(espera, taxas, e.dias_a_frente, ultimo(dados.bruta(m.juro.serie))[0]);
      const excecoes = [1, -1].map((s) => viradas.filter((v) => !v.antecipou && v.s === s)).filter((l) => l.length)
        .map((l) => `${l[0].s > 0 ? (l.length > 1 ? "das altas" : "da alta") : (l.length > 1 ? "dos cortes" : "do corte")} de ${lista(l.map((v) => mesAno(v.ini)))}`);
      return {id: m.id, nome: m.nome, onde: m.onde, viradas,
        texto: e.o_que_e + (excecoes.length ? ` Essa linha não andava na direção da virada antes ${excecoes.join(" nem ")}.` : ""),
        erro, acertou: erro ? `E a pesquisa acertou? Compare a linha verde com a laranja um ano à direita: em média, a ${m.juro.nome} estava a ${num(erro[0], 1)} pontos percentuais do esperado. Quem supusesse que ela não mudaria teria errado por ${num(erro[1], 1)}.` : "",
        movimentos: movimentos(espera, ciclos), sim: conta(viradas, (v) => v.antecipou), grafico: {
        nome: m.juro.nome, cor: "--s2", serie: juro, escala: "linear", degrau: true, rotulo: (x) => soMenos(x) + "%",
        ref: {nome: e.nome, serie: espera, cor: "--s5"}, nomeMarcos: "Primeira alta (▲) ou primeiro corte (▼)",
        marcos: viradas.map((v) => ({t: v.ini, rotulo: `${v.s > 0 ? "▲" : "▼"} ${tipo(v.s)} ${ano(v.ini)}`, curto: `${v.s > 0 ? "▲" : "▼"}${ano(v.ini)}`, minimo: v.s > 0 ? "▲" : "▼"})),
        sub: {nome: "Expectativa menos juro do dia, em pontos", serie: juro.map((q) => [q[0], esperado.get(q[0]) - q[1]]), cor: "--s5", zero: 0, rotulo: (x) => comSinal(x)},
        descricao: `Duas linhas, ${m.juro.nome} e ${e.nome}, de ${dataBR(juro[0][0])} a ${dataBR(ultimo(juro)[0])}, com ${viradas.length} viradas marcadas.`,
        leitura(x) {
          const j = C.perto(juro, x), d = esperado.get(j[0]), v = viradas.find((y) => j[0] >= y.janela[0] && j[0] <= y.ini);
          return {titulo: `Semana de ${dataBR(j[0])}`, linhas: [[e.nome, taxa(d)], [m.juro.nome, taxa(j[1])], ["Diferença", pontos(d - j[1])]],
            nota: v ? `Nos seis meses antes ${v.s > 0 ? "da alta" : "do corte"} de ${mesAno(v.ini)}, a expectativa foi de ${taxa(v.de)} para ${taxa(v.para)}.` : ""};
        }}};
    }, (falta) => ({nome: m.nome, falta})));
    // um mercado sem dado fica de fora, com aviso, e os outros seguem
    const mercados = feitos.filter((m) => !m.falta), semDado = feitos.filter((m) => m.falta);
    if (!mercados.length) return {titulo: t.antes.titulo, falta: semDado[0].falta};
    const todas = mercados.flatMap((m) => m.viradas.map((v) => ({...v, onde: m.onde}))).sort((x, y) => x.ini - y.ini), sim = conta(todas, (v) => v.antecipou);
    const vezes = mercados.flatMap((m) => m.movimentos), emVao = conta(vezes, (v) => !v.virou);
    const lados = [1, -1, 0].map((k) => conta(todas, (v) => v.lado === k));   // na ordem das respostas do palpite
    const p = passo(t.antes, base, dados, lados.indexOf(Math.max(...lados)), {
      resposta: `Em ${sim} das ${todas.length} viradas, ela já andava na mesma direção.`,
      detalhes: [maiuscula(`${mercados.map((m) => `${m.onde}, ${m.sim} de ${m.viradas.length}`).join("; ")}.`),
        emVao && `Mas nem todo movimento acaba em virada: em ${emVao} das ${vezes.length} vezes em que a expectativa andou pelo menos meio ponto contra o último passo do banco central, a virada não veio nos seis meses seguintes.`].filter(Boolean),
      mercados, viradas: todas.map((v) => [`${maiuscula(tipo(v.s))} de ${mesAno(v.ini)}, ${v.onde}`, taxa(v.de), taxa(v.para), v.antecipou ? "sim" : "não"]),
      fontes: K.fontes(dados, mercados.flatMap((m) => [{id: t.expectativa[m.id].serie}, {id: paises.find((x) => x.id === m.id).juro.serie}]))});
    return {...p, avisos: [...p.avisos, ...semDado.map((m) => `${m.nome} fica fora deste passo nesta coleta: ${m.falta}.`)]};
  }

  /* ---------- 2. durante: bolsa e moeda comparadas com o normal ---------- */
  function durante(t, base, paises, dados) {
    const medir = (tema) => paises.map((m) => {
      const x = m[tema], inverte = tema === "moeda" && x.sobe_quando_a_moeda_local_perde, p = dados.semanal(x.serie, x.desde).map((q) => [q[0], inverte ? 1 / q[1] : q[1]]);
      return {id: m.id, titulo: `${m.nome}: ${tema === "moeda" ? m.moeda_local : x.nome}`, altas: C.ciclosDeJuro(dados.decisoes(m.juro)).flatMap((c) => {
        const pontas = c.s > 0 && c.encerrado && C.pontasDoCiclo(p, c);
        if (!pontas) return [];
        const semanas = C.semanasEntre(pontas[0][0], pontas[1][0]);
        return [{quando: ano(c.ini) === ano(c.fim) ? String(ano(c.ini)) : `${ano(c.ini)}–${String(ano(c.fim)).slice(2)}`, semanas, periodo: [c.ini, c.fim], variacao: C.variacao(pontas), normal: C.normalDe(p, semanas)}];
      })};
    });
    const vista = (tema, nome, frase) => {
      const grupos = medir(tema), l = grupos.flatMap((g) => g.altas), valores = l.flatMap((x) => [x.variacao, x.normal, 0]);
      const escala = [Math.floor(Math.min(...valores) / 10) * 10, Math.ceil(Math.max(...valores) / 10) * 10];
      return {tema, nome, grupos, escala, n: l.length, abaixo: conta(l, (x) => x.variacao < x.normal), subiu: conta(l, (x) => x.variacao > 0), ...frase(l)};
    };
    const abaixo = (l) => conta(l, (x) => x.variacao < x.normal), subiu = (l) => conta(l, (x) => x.variacao > 0);
    const juntas = (l) => { const n = C.quantosCoincidem(l.map((x) => x.periodo)); return n ? ` Das ${l.length} altas, ${n} coincidiram no tempo com a de outro mercado, e por isso valem como menos casos.` : ""; };
    const bolsa = vista("bolsa", "Bolsa", (l) => ({resposta: `Em ${abaixo(l)} das ${l.length} altas encerradas, a bolsa ficou abaixo do normal.`,
      detalhe: `Ela subiu em ${subiu(l)} e caiu em ${l.length - subiu(l)}. Olhar só isso esconderia a diferença.${juntas(l)}`}));
    const moeda = vista("moeda", "Moeda", (l) => ({resposta: `A moeda local ganhou valor em ${subiu(l)} das ${l.length} altas encerradas.`,
      detalhe: `Ela ficou acima do normal em ${l.length - abaixo(l)}. A ideia comum é que juro maior atrai dinheiro e valoriza a moeda. Nem sempre: ela também responde ao que acontece nos outros países.${juntas(l)}`}));
    return passo(t.durante, base, dados, bolsa.abaixo === bolsa.n ? 2 : bolsa.abaixo > bolsa.n / 2 ? 1 : 0, {resposta: bolsa.resposta, detalhes: [bolsa.detalhe], vistas: [bolsa, moeda],
      fontes: K.fontes(dados, paises.flatMap((m) => [{id: m.bolsa.serie, forma: "semanal"}, {id: m.moeda.serie, forma: "semanal"}]))});
  }

  /* ---------- 3. depois: a inflação contada em meses desde a primeira alta ---------- */
  const mesDe = (x) => { const d = new Date(x); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  const dataDoMes = (m) => Date.UTC(Math.floor(m / 12), m % 12, 1);

  function altasDe(m, dados) {
    const inflacao = new Map(dados.bruta(m.inflacao.serie).map((q) => [mesDe(q[0]), q[1]])), fim = Math.max(...inflacao.keys()), ciclos = C.ciclosDeJuro(dados.decisoes(m.juro));
    return ciclos.flatMap((c, i) => {
      const zero = mesDe(c.ini), v0 = inflacao.get(zero);
      if (c.s < 0 || !i || v0 == null) return [];   // a primeira sequência dos dados pode ter começado antes deles
      const em = (k) => inflacao.get(zero + k);
      const outra = ciclos[i + 2], ate = outra ? mesDe(outra.ini) - 1 : fim;   // quando começa outra alta, o relógio é dela
      const meses = Array.from({length: ate - zero + 1}, (_, k) => k).filter((k) => em(k) != null);
      const noGrafico = meses.filter((k) => k <= MESES_NO_GRAFICO), pico = noGrafico.reduce((a, k) => em(k) > em(a) ? k : a, 0), volta = meses.find((k) => k > pico && em(k) < v0), agora = ultimo(meses);
      const a = {ano: ano(c.ini), ini: c.ini, encerrada: c.encerrado, v0, em6: em(6), em12: em(12), pico, vPico: em(pico), volta, agora, vAgora: em(agora), linha: noGrafico.map((k) => [k, em(k) - v0])};
      const depois = [[6, "seis meses depois"], [12, "um ano depois"]].filter(([k]) => em(k) != null).map(([k, s]) => `${s}, ${umaCasa(em(k))}`).join("; ");
      return [{...a, leitura: c.encerrado
        ? `Alta que começou em ${mesAno(c.ini)}: a inflação era de ${umaCasa(v0)}. ${depois && maiuscula(depois) + ". "}${pico ? `O ponto mais alto da linha foi ${umaCasa(em(pico))}, no mês ${pico}.` : "O ponto mais alto da linha foi o próprio mês da primeira alta."}${volta ? ` No mês ${volta}, ela já estava abaixo do ponto de partida.` : ""}`
        : `Alta em andamento, desde ${mesAno(c.ini)}: a inflação era de ${umaCasa(v0)} naquele mês${agora ? ` e, em ${mesAno(dataDoMes(zero + agora))}, no mês ${agora}, estava em ${umaCasa(em(agora))}` : "; a dos meses seguintes ainda não saiu"}.`}];
    });
  }

  // Em quantos meses quaisquer da série a inflação estava maior k meses depois: a base para comparar com as altas.
  function emUmMesQualquer(paises, dados, k) {
    const l = paises.flatMap((m) => { const s = new Map(dados.bruta(m.inflacao.serie).map((q) => [mesDe(q[0]), q[1]])); return [...s].filter(([x]) => s.has(x + k)).map(([x, v]) => s.get(x + k) > v); });
    return parte(conta(l, (x) => x), l.length);
  }

  function depois(t, base, paises, dados) {
    const mercados = paises.map((m) => ({id: m.id, nome: m.nome, onde: m.onde, altas: altasDe(m, dados)}));
    const l = mercados.flatMap((m) => m.altas.filter((a) => a.encerrada).map((a) => ({...a, onde: m.onde}))), tem = (k) => l.filter((a) => a[k] != null), maior = (k) => conta(tem(k), (a) => a[k] > a.v0), picos = l.map((a) => a.pico);
    return passo(t.depois, base, dados, maior("em6") > tem("em6").length / 2 ? 1 : 0, {
      resposta: `Seis meses depois da primeira alta, a inflação estava maior em ${maior("em6")} de ${tem("em6").length} casos.`,
      detalhes: [`Em um mês qualquer dos mesmos dados, ela está maior seis meses depois em ${emUmMesQualquer(paises, dados, 6)} das vezes.`,
        `Um ano depois da primeira alta, estava maior em ${maior("em12")} de ${tem("em12").length}; em um mês qualquer, em ${emUmMesQualquer(paises, dados, 12)} das vezes.`,
        `O ponto mais alto veio de ${Math.min(...picos)} a ${Math.max(...picos)} meses depois da primeira alta.`],
      mercados, tabela: l.map((a) => [`${mesAno(a.ini)}, ${a.onde}`, umaCasa(a.v0), a.em6 == null ? "sem dado" : umaCasa(a.em6), a.em12 == null ? "sem dado" : umaCasa(a.em12), `${umaCasa(a.vPico)}, mês ${a.pico}`]),
      fontes: K.fontes(dados, paises.flatMap((m) => [{id: m.inflacao.serie, forma: "mensal", base: m.inflacao.serie_base}, {id: m.juro.serie}]))});
  }

  /* ---------- onde cada mercado está hoje ---------- */
  function agora(t, base, paises, dados) {
    return {...t.agora, itens: paises.map((m) => {
      const c = ultimo(C.ciclosDeJuro(dados.decisoes(m.juro))), faixa = `${m.juro.nome} de ${taxa(c.de)} para ${taxa(c.para)}, a última mudança em ${mesAno(c.fim)}.`;
      const altas = altasDe(m, dados), a = altas.find((x) => !x.encerrada), k = a && a.agora, passadas = altas.filter((x) => x.encerrada && x.linha.some((q) => q[0] === k));
      const inflacao = c.s < 0 ? "" : !a ? (mesDe(ultimo(dados.bruta(m.inflacao.serie))[0]) < mesDe(c.ini) ? " A inflação do mês da primeira alta ainda não saiu." : " Falta nos dados a inflação do mês da primeira alta.")
        : !k ? ` A inflação era de ${umaCasa(a.v0)} no mês da primeira alta; a dos meses seguintes ainda não saiu.`
        : ` A inflação era de ${umaCasa(a.v0)} na primeira alta e, no mês ${k}, está em ${umaCasa(a.vAgora)}. Nesse mesmo mês das altas anteriores, ela estava maior que no começo em ${conta(passadas, (x) => x.linha.find((q) => q[0] === k)[1] > 0)} de ${passadas.length}.`;
      return [m.nome, `Juro em ${c.s > 0 ? "alta" : "queda"} desde ${mesAno(c.ini)}`, faixa + inflacao];
    })};
  }

  // Um passo que não fecha (série ausente ou dado inesperado) vira aviso, e os outros seguem.
  function montar(t, base, mercados) {
    const paises = base.paineis.filter((p) => t.expectativa[p.id]), nomes = [...paises.flatMap((p) => [p.bolsa, p.juro, p.inflacao, p.moeda].map((x) => [x.serie, x.nome])), ...Object.values(t.expectativa).map((x) => [x.serie, x.nome])];
    const dados = K.abrirDados(mercados, new Map(nomes)), fazer = (id, f) => ({id, ...K.tentar(() => f(t, base, paises, dados), (falta) => ({titulo: t[id].titulo, falta}))});
    return {passos: [fazer("antes", antes), fazer("durante", durante), fazer("depois", depois)], agora: fazer("agora", agora)};
  }

  const api = {montar, MESES_NO_GRAFICO};
  if (emNode) module.exports = api; else raiz.PassosDaAlta = api;
})(this);
