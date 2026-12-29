/* Quadro do BESST: o que a ficha diz, a partir dos campos do painel.json. Funções puras: sem DOM e sem relógio.
   Nada daqui entra na posição da célula (quadro.js). Os textos ficam em legenda.json; aqui só se calcula o que preenche as
   {lacunas} deles. Se um campo falta, vale o texto reserva, sem número. Não lê a cotação nem o preço-teto simples.
   tests/quadro_leitura.test.js refaz estas contas com os dados brutos do Monitor e com os limites de scripts/besst_painel.py. */
(function (root) {
  "use strict";
  const TAXA = 6, MARGEM_MIN = -100, MARGEM_MAX = 60, LIQ_SEM_NEGOCIO = 50;
  /* Frases do Monitor que não servem aqui: esta página não mostra a cotação nem cita nome de método. */
  const RE_SO_MONITOR = /pre[çc]o mostrado|cota[çc][ãa]o exibida|comprar ou vender|baz[i]n|pechincha/i;

  const num = (x) => typeof x === "number" && isFinite(x);
  const tem = (o, k) => o !== null && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
  const objeto = (x) => (x !== null && typeof x === "object" && !Array.isArray(x) ? x : {});
  const lista = (x) => (Array.isArray(x) ? x : []);
  /* Arredonda como o Python do Monitor: valor binário exato e, no empate (4,25), algarismo par. Assim o número da ficha é o mesmo do alerta. */
  function arredondar(x, casas) {
    const y = Math.abs(x) * 10 ** casas, n = Math.floor(y), empate = y - n === 0.5 && (x * 2 ** (casas + 1)) % 1 === 0;
    return empate ? Math.sign(x) * (n + n % 2) / 10 ** casas : Number(x.toFixed(casas));
  }
  const br = (x, casas) => arredondar(x, casas).toLocaleString("pt-BR", {minimumFractionDigits: casas, maximumFractionDigits: casas}).replace("-", "−");
  const pct = (x) => (num(x) ? br(x, 1) + "%" : null);
  /* Centavos; abaixo de 10 centavos, até 3 algarismos que contam (0,057; 0,0041). */
  const reais = (x) => (!num(x) ? null : x > 0 && x < 0.1 ? x.toLocaleString("pt-BR", {maximumSignificantDigits: 3}) : br(x, 2));
  const juntar = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " e " + xs[xs.length - 1]);
  const periodo = (xs) => (xs.length > 2 && Number(xs[xs.length - 1]) - Number(xs[0]) === xs.length - 1 ? `${xs[0]} a ${xs[xs.length - 1]}` : juntar(xs));
  function dataBR(s) {
    const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(typeof s === "string" ? s : "");
    return m ? (m[3] ? m[3] + "/" : "") + `${m[2]}/${m[1]}` : null;
  }
  function liquidez(mil) {
    if (!num(mil)) return null;
    if (mil < 1) return "menos de R$ 1 mil";
    if (mil < 1000) return `R$ ${br(mil, 0)} mil`;
    return mil < 1e6 ? `R$ ${br(mil / 1000, mil < 1e4 ? 1 : 0)} mi` : `R$ ${br(mil / 1e6, 1)} bi`;
  }
  /* Preenche as {lacunas} do texto; devolve null se faltar algum campo (quem chama usa o texto reserva). */
  function preencher(modelo, campos) {
    let falta = false;
    const t = String(modelo).replace(/\{(\w+)\}/g, (_, k) => {
      const v = campos[k];
      if (v === null || v === undefined) { falta = true; return ""; }
      return v;
    });
    return falta ? null : t;
  }

  /* Anos do papel, sempre antes do ano dos preços. `precos`: todos (os do DY médio); `completos`: sem o de estreia. */
  function anos(p, anoRef) {
    const valor = objeto(p && p.proventos_ano), det = objeto(p && p.alertas_detalhe);
    const precos = Object.keys(valor).filter(a => /^\d{4}$/.test(a) && num(valor[a]) && Number(a) < anoRef).sort();
    const estreia = precos.find(a => a === String(p.ano_parcial_excluido)) || null;
    const so = (xs) => lista(xs).map(String).filter(a => precos.includes(a));
    return {valor, precos, estreia, completos: precos.filter(a => a !== estreia), lacunas: so(det.anos_lacuna), extras: so(det.anos_extraordinarios)};
  }

  /* Anos que entram na conta do preço-teto robusto, pela regra do Monitor: anos completos; sem os de lacuna, se sobrarem
     3 ou mais; desses, saem o maior e o menor. Com 3 ou 4 anos o Monitor usa a mediana, que dá o mesmo resultado. */
  function contaDoTeto(p, anoRef) {
    const a = anos(p, anoRef);
    if (a.completos.length < 3) return null;
    const semLacuna = a.completos.filter(x => !a.lacunas.includes(x)), validos = semLacuna.length >= 3 ? semLacuna : a.completos;
    const ordem = validos.slice().sort((x, y) => a.valor[x] - a.valor[y] || Number(x) - Number(y)), usados = ordem.slice(1, -1).sort();
    return {validos, usados, menor: ordem[0], maior: ordem[ordem.length - 1], media: usados.reduce((s, x) => s + a.valor[x], 0) / usados.length};
  }

  /* Barras "ano a ano" da ficha. `parte`: altura de 0 a 1; `entra`: está na conta do teto; `marca`: por que ficou fora. */
  function barras(p, anoRef, naGrade) {
    const a = anos(p, anoRef), c = naGrade ? contaDoTeto(p, anoRef) : null, atual = String(anoRef);
    const todos = a.precos.concat(num(a.valor[atual]) ? [atual] : []), topo = Math.max(0, ...todos.map(x => a.valor[x]));
    if (!topo) return [];
    const marca = (x) => (x === atual ? "curso" : x === a.estreia ? "estreia" : a.lacunas.includes(x) ? "lacuna" : c && x === c.maior ? "maior" : c && x === c.menor ? "menor" : null);
    return todos.map(x => ({ano: x, valor: a.valor[x], parte: a.valor[x] / topo, entra: !!c && c.usados.includes(x), marca: marca(x)}));
  }
  /* Legenda das barras com os anos desta empresa: quais entram na conta, quais ficam fora e por quê. */
  function explicaBarras(p, ctx) {
    const F = ctx.legenda.ficha, a = anos(p, ctx.anoRef), c = ctx.naGrade ? contaDoTeto(p, ctx.anoRef) : null, atual = String(ctx.anoRef);
    if (!c) return {um_so: null, nota: [F.altura, ctx.lugar === "sem_teto" ? F.sem_teto : null].filter(Boolean).join(" ")};
    const lacunas = a.lacunas.filter(x => !c.validos.includes(x)), fora = [preencher(F.fora_extremos, {maior: c.maior, menor: c.menor, com_dado: lacunas.length ? F.com_dado : ""}),
      lacunas.length ? preencher(F.fora_lacuna, {anos: juntar(lacunas)}) : null, a.estreia ? preencher(F.fora_estreia, {anos: a.estreia}) : null, num(a.valor[atual]) ? preencher(F.fora_curso, {anos: atual}) : null].filter(Boolean);
    return {um_so: c.usados.length === 1 ? preencher(F.um_so, {ano: c.usados[0]}) : null,
      nota: [F.altura, preencher(F.entram, {anos: juntar(c.usados.map(x => x + (a.valor[x] === 0 ? F.zero : "")))}), preencher(F.ficam_fora, {lista: fora.join("; ")}), F.seis].join(" ")};
  }

  /* ---------- alertas ---------- */
  function textoDoMonitor(p, codigo) { const t = lista(p.alertas_texto)[lista(p.alertas).indexOf(codigo)]; return typeof t === "string" ? t : ""; }

  /* Em que anos as classes divergem: mais de 30%, como na regra do Monitor, ou uma paga e a outra tem zero na fonte.
     Se nenhum ano diverge, o alerta veio da soma dos anos (fora de 80% a 125%) ou dos últimos 12 meses. */
  function divergencia(p, ctx, a) {
    const P = ctx.legenda.alertas_partes, codigos = ((/\(([A-Z0-9, ]+)\)/.exec(textoDoMonitor(p, "divergencia_classes")) || [])[1] || "").split(", ").filter(Boolean);
    if (!codigos.length) return {classes: null, quando: null, valores: ""};
    const outras = lista(ctx.classes).filter(q => q && codigos.includes(q.ticker)), v = (q, x) => { const n = objeto(q.proventos_ano)[x]; return num(n) ? n : 0; };
    const difere = a.precos.filter(x => outras.some(q => { const [menor, maior] = [v(p, x), v(q, x)].sort((m, n) => m - n); return maior > 0 && (menor === 0 || maior / menor > 1.3); }));
    const soma = (q) => a.precos.reduce((s, x) => s + v(q, x), 0), somaFora = outras.some(q => { const r = soma(q) ? soma(p) / soma(q) : 99; return r < 0.8 || r > 1.25; });
    const ult = difere[difere.length - 1], quais = periodo(difere);
    return {
      classes: juntar([p.ticker, ...codigos]), quando: difere.length ? preencher(quais.includes(" a ") ? P.de_anos : P.em_anos, {anos: quais}) : somaFora ? P.na_soma : P.em_12m,
      valores: ult ? `${difere.length > 1 ? "; em " + ult : ""}: ${juntar([p, ...outras].map(q => `${q.ticker} R$ ${reais(v(q, ult))}`))}` : "",
    };
  }
  /* O texto do Monitor traz o fato e, depois do travessão, o efeito. Aqui fica só o fato: o efeito repete o resumo da ficha, fala do que esta
     página não mostra ou prevê o preço ("tende a seguir a oferta"), e a página não prevê. */
  function situacao(p, legenda) {
    const t = textoDoMonitor(p, "situacao_especial").replace(/^\s*Situação especial:\s*/i, "").split(/\s+—\s+/)[0].trim();
    if (t && !RE_SO_MONITOR.test(t)) return t[0].toUpperCase() + t.slice(1).replace(/\.?$/, ".");
    const tipo = objeto(p.situacao_especial).tipo;
    return tem(legenda.situacoes, tipo) ? legenda.situacoes[tipo] : null;
  }
  function camposDosAlertas(p, ctx) {
    const P = ctx.legenda.alertas_partes, a = anos(p, ctx.anoRef), c = ctx.naGrade ? contaDoTeto(p, ctx.anoRef) : null;
    const ultimo = String(ctx.anoRef - 1), m = p.margem_robusta, n = p.anos_completos, div = divergencia(p, ctx, a);
    /* Proventos de 12 meses ÷ provento anual da conta do teto; a cotação some da divisão. */
    const vezes = num(p.dy_12m) && num(m) ? p.dy_12m * (1 - m / 100) / TAXA : null;
    const pagos = a.completos.filter(x => a.valor[x] > 0), comPagamento = Object.keys(a.valor).filter(x => /^\d{4}$/.test(x) && num(a.valor[x]) && a.valor[x] > 0).sort();
    const valores = (xs) => (xs.length ? juntar(xs.map(x => `R$ ${reais(a.valor[x])} em ${x}`)) : null), algum = (xs) => (xs.length ? juntar(xs) : null);
    const fato = dataBR(objeto(p.situacao_especial).data), revisao = dataBR(ctx.revisaoSituacoes), oque = situacao(p, ctx.legenda), dentro = c ? a.extras.filter(x => c.usados.includes(x)) : [], deFora = a.extras.filter(x => !dentro.includes(x));
    const termos = Object.entries(ctx.legenda.situacoes_termos).filter(([t]) => new RegExp("\\b" + t, "i").test(oque || "")).map(([, d]) => d).join("");
    const cerca = (x) => preencher(P.cerca, {x}), ajuste = /\d{4}-\d{2}-\d{2}/.exec(textoDoMonitor(p, "ajuste_suspeito")), poucos = num(p.liquidez_mil) && p.liquidez_mil < LIQ_SEM_NEGOCIO;
    return {
      ultimo: a.precos.includes(ultimo) ? ultimo : null, sem_pagamento: a.valor[ultimo] === 0, pago_ultimo: reais(a.valor[ultimo]), media: reais(p.dpa_medio), n_media: num(p.anos_historico) ? String(p.anos_historico) : null,
      queda: num(p.tendencia) ? br(Math.abs(p.tendencia), 0) + "%" : null, queda_exata: num(p.tendencia) ? pct(Math.abs(p.tendencia)) : null,
      op_queda: !c ? "" : c.menor === ultimo ? preencher(P.queda_fora, {ano: ultimo}) : c.usados.includes(ultimo) ? P.queda_dentro : "",
      op_media_extra: a.extras.length ? preencher(P.media_extra, {anos: juntar(a.extras)}) : "", op_media_lacuna: a.lacunas.length ? preencher(P.media_lacuna, {anos: juntar(a.lacunas)}) : "",
      media_simples: num(m) && m >= MARGEM_MIN, ultimo_pago: comPagamento.length ? comPagamento[comPagamento.length - 1] : null, data: dataBR(ctx.dataPreco),
      dy12: pct(p.dy_12m), dym: pct(p.dy_medio), robusto: reais(p.dpa_robusto),
      /* "cerca de": o painel publica DY e margem já arredondados. */
      vezes: vezes === null ? null : vezes > 10 ? "mais de 10" : cerca(br(vezes, 1)), parte: vezes === null ? null : vezes < 0.01 ? "menos de 1%" : cerca(br(vezes * 100, 0) + "%"),
      n_anos: !Number.isInteger(n) ? null : n === 0 ? P.nenhum_ano : n === 1 ? P.um_ano : preencher(P.n_anos, {n}),
      op_poucos: n === 0 ? P.sem_media : pagos.length ? P.poucos : "", op_motivo: objeto(p.situacao_especial).tipo ? P.motivo_fato : P.motivo_queda,
      op_estreia: a.estreia && num(p.dy_medio) ? preencher(c ? P.estreia : P.estreia_fora, {ano: a.estreia}) : "",
      /* O Monitor também dá "sem negociação" quando o preço médio se repete em anos seguidos: aí vale o texto reserva. */
      liq: liquidez(p.liquidez_mil), liq_sn: poucos ? liquidez(p.liquidez_mil) : null, se_poucos_negocios: poucos ? "" : null,
      lacunas: algum(a.lacunas), valores_lacunas: valores(a.lacunas),
      op_lacuna: c && a.lacunas.length && !a.lacunas.some(x => c.validos.includes(x)) ? preencher(P.lacuna, {anos: juntar(a.lacunas)}) : "",
      extras: algum(a.extras), valores_extras: valores(a.extras),
      op_extra: !c || !a.extras.length ? "" : !dentro.length ? preencher(P.extra, {anos: juntar(a.extras)}) : deFora.length ? preencher(P.extra_dentro, {fora: juntar(deFora), anos: juntar(dentro)}) : preencher(P.extra_so_dentro, {anos: juntar(dentro)}),
      pagos: String(pagos.length), total: a.completos.length ? String(a.completos.length) : null, anos_pagos: algum(pagos),
      x_teto: num(m) && m < MARGEM_MIN ? br(1 - m / 100, 1) : null, x_cotacao: num(m) && m > MARGEM_MAX && m < 100 ? br(1 / (1 - m / 100), 1) : null, margem: pct(m),
      classes: div.classes, quando: div.quando, op_valores: div.valores, data_ajuste: ajuste ? dataBR(ajuste[0]) : null,
      situacao: oque && oque + termos, op_fato: fato ? preencher(P.fato, {data: fato}) : "", op_revisao: revisao ? preencher(P.revisao, {data: revisao}) : "",
    };
  }
  /* ctx: {legenda, anoRef, modo, naGrade, classes: papéis da empresa, revisaoSituacoes, dataPreco: a do painel, e não a do papel}. Os graves vêm primeiro; o resto, na ordem do Monitor. */
  const GRAVES = ["situacao_especial", "sem_negociacao", "margem_extrema"];
  function alertas(p, ctx) {
    const L = ctx.legenda, campos = camposDosAlertas(p, ctx), codigos = lista(p.alertas).filter(c => typeof c === "string");
    const ordem = codigos.filter(c => GRAVES.includes(c)).concat(codigos.filter(c => !GRAVES.includes(c)));
    const saida = [];
    for (const codigo of ordem) {
      /* `zero`: a fonte não mostra pagamento nenhum no último ano ("pagou 100% menos" confundiria). `fora`: fora da grade, onde o preço-teto não
         vale e não pode servir de medida. `simples`: a margem robusta está dentro do limite, e o alerta veio da média simples. */
      const T = tem(L.alertas, codigo) ? L.alertas[codigo] : null;
      const modelo = T && (T.zero && campos.sem_pagamento ? T.zero : !ctx.naGrade && T.fora ? T.fora : T.simples && campos.media_simples ? T.simples : T)[ctx.modo];
      const t = T ? preencher(modelo, campos) || T.reserva : L.niveis_alerta.sem_texto;
      if (!saida.some(x => x.texto === t)) saida.push({codigo, texto: t});
    }
    return saida;
  }
  function nivelAlerta(p, quantos, legenda) {
    const N = legenda.niveis_alerta;
    if (p.nivel_alerta === "grave" || p.nivel_alerta === "ok") return N[p.nivel_alerta];
    if (p.nivel_alerta === "atencao") return quantos === 1 ? N.atencao_um : preencher(N.atencao, {k: quantos});
    return N.sem_dado;
  }

  /* ---------- frases da ficha ---------- */
  /* c: célula de Q.posicionar. ctx: {legenda, anoRef, calor, motivo, anos: {n, t} ou null}. */
  function resumo(c, p, ctx) {
    const L = ctx.legenda, R = L.resumo, a = ctx.anos, f = [];
    if (c.lugar === "sem_teto") f.push(L.sem_teto_motivos[ctx.motivo] || L.sem_teto_motivos.outro);
    else if (c.lugar === "sem_cotacao") {
      const m = L.bloco.motivos[c.motivo] || L.bloco.motivos.sem_cotacao;
      f.push(...(p.situacao_especial ? [L.bloco.situacao, m + "."] : [m + L.bloco.sem_comparar, L.bloco.ficha])); // o fato grave vem antes do problema de dado
    }
    else if (c.lugar === "conferir") f.push(preencher(R.conferir, {margem: pct(p.margem_robusta), lacunas: juntar(anos(p, ctx.anoRef).lacunas) || null}) || R.conferir_reserva);
    else if (c.lugar === "acima") f.push(preencher(R.acima, {quanto: R.quanto[ctx.calor]}));
    else f.push(preencher(R.abaixo, {margem: pct(p.margem_robusta)}));
    if (a && ctx.motivo !== "sem_proventos") {
      const dy = pct(p.dy_medio), extras = juntar(anos(p, ctx.anoRef).extras);
      f.push(a.n === 0 ? preencher(R.nao_pagou, a) : !dy ? preencher(R.pagou_sem_dy, a) : preencher(extras ? R.pagou_extra : R.pagou, {n: a.n, t: a.t, dy, extras}));
    }
    return f.filter(Boolean);
  }
  /* Devolve {texto, ressalvas}: o DY médio, os anos que o distorcem e o rendimento de 12 meses. */
  function dyMedio(p, ctx) {
    const D = ctx.legenda.dy, a = anos(p, ctx.anoRef), dy12 = pct(p.dy_12m), r = [];
    if (!num(p.dy_medio) || !a.precos.length) return {texto: D.sem_dado, ressalvas: r};
    if (p.dy_medio > 0) {
      if (a.extras.length) r.push(preencher(D.cima, {anos: juntar(a.extras)}));
      if (a.lacunas.length) r.push(preencher(D.lacuna, {anos: juntar(a.lacunas)}));
      if (a.estreia) r.push(preencher(D.estreia, {anos: a.estreia}));
    }
    if (dy12) r.push(preencher(D.doze, {dy12}));
    return {texto: p.dy_medio > 0 ? preencher(D.media, {dy: pct(p.dy_medio), periodo: periodo(a.precos)}) : preencher(D.zero, {periodo: periodo(a.precos)}), ressalvas: r};
  }
  /* Os quatro critérios do Monitor, um por um. `s`: Q.selos; `f`: nota do papel em fundamentos.json, ou null; `falhaNota`: o arquivo não carregou. */
  function criterios(p, s, f, ctx) {
    const C = ctx.legenda.criterios, comp = ctx.modo === "completo", x = objeto(f), nota = Number.isInteger(x.nota) && tem(C.Q.notas, x.nota) ? x.nota : null;
    const T = ctx.lugar === "sem_teto" ? C.T.nao_se_aplica : ctx.lugar === "sem_cotacao" ? C.T.sem_dado : ctx.lugar === "conferir" ? C.T.conferir : C.T[s.T];
    const A = p.nivel_alerta === "atencao" ? preencher(C.A.atencao, {k: ctx.quantos}) : p.nivel_alerta === "grave" ? C.A.grave : C.A[s.A];
    let N = C.L[s.L], B = nota === null ? C.Q.sem_nota : C.Q.notas[nota];
    if (comp && s.L !== "sem_dado") N += preencher(C.L.valor, {liq: liquidez(p.liquidez_mil), limite: liquidez(ctx.limLiq)}) || "";
    if (ctx.falhaNota) B = C.Q.falha;
    else if (nota === null) B += typeof x.motivo_sem_nota === "string" && x.motivo_sem_nota ? ": " + x.motivo_sem_nota : "";
    else B += (comp ? preencher(C.Q.valor, {nota}) + (preencher(C.Q.base, {data: dataBR(x.referencia)}) || "") : "") + (s.provisoria ? C.Q.provisoria : "");
    return [[C.T.nome, T], [C.A.nome, A], [C.L.nome, N], [C.Q.nome, B]].map(([nome, valor]) => ({nome, valor}));
  }
  /* A fonte atual não comprova o controle: o Monitor marca a nota como PENDENTE ou escreve "verificar" no lugar do controlador. */
  const controlePendente = (p) => /\bPENDENTE\b/.test(String((p && p.controle_nota) || "")) || /^\s*verificar/i.test(String((p && p.controlador) || ""));
  function controle(p, letra, ctx) {
    const C = ctx.legenda.controle, nome = typeof p.controlador === "string" ? p.controlador.trim() : "", data = dataBR(ctx.controleEm);
    const semDono = /^sem controlador/i.test(nome), modelo = semDono ? C.sem_dono : letra === "R" ? C.principais : C.controlador;
    const quem = `${ctx.legenda.controles_letra[letra]} (${letra})` + (nome ? preencher(modelo, {nome: /^verificar/i.test(nome) ? C.a_conferir : semDono ? nome[0].toLowerCase() + nome.slice(1) : nome}) : "");
    const termos = Object.keys(C.termos).filter(t => quem.toLowerCase().includes(t)).map(t => C.termos[t]).join(""); // só explica o termo que está escrito na ficha
    return quem.replace(/\.?$/, ".") + termos + (data ? preencher(C.data, {data}) : C.sem_data) + (controlePendente(p) ? C.pendente : "");
  }

  const API = {TAXA, MARGEM_MIN, MARGEM_MAX, LIQ_SEM_NEGOCIO, GRAVES, num, tem, pct, reais, juntar, dataBR, liquidez, preencher, anos, contaDoTeto, barras, explicaBarras, alertas, nivelAlerta, resumo, dyMedio, criterios, controle, controlePendente};
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.LeituraBESST = API;
})(typeof self !== "undefined" ? self : this);
