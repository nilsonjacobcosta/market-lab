/* Quadro do BESST: posição de cada empresa no quadro. Função pura: sem DOM, sem relógio, sem comparação por idioma.
   Usada pela página e testada com `node --test tests/quadro.test.js`.

   Regra (decisão do dono de 12/12/2026, revista pelos juízes):
   - uma célula por EMPRESA (campo `empresa`), nunca por papel;
   - coluna = setor (ordem B-E-S-S-T da sigla);
   - linha = faixa de distância até o preço-teto ROBUSTO do Monitor BESST (mesmas faixas de Cotações do BESST):
     30% ou mais abaixo · 10% a 30% abaixo · até 10% abaixo · acima do teto · abaixo do teto com dados a conferir;
   - dentro da casa: maior liquidez primeiro; empate pelo código;
   - classe exibida: a cotada e em dia com maior liquidez (nunca a de margem mais favorável);
   - bloco à parte: "teto não se aplica" (alerta grave, sem proventos, histórico curto ou sem teto) e "sem cotação recente"
     (nenhuma classe cotada, ou última cotação mais de `limiteAtraso` pregões atrás da data predominante).
   A posição NÃO lê nível de alerta, nota de qualidade, DY nem anos com provento: esses viram texto na célula e na ficha
   (função `selos`: os critérios do Monitor, um por um, sem somar numa cor). Um teste confere isso por mutação. */
(function (root) {
  "use strict";
  const SETORES = [
    {id: "bancos", setor: "Bancos", letra: "B"},
    {id: "energia", setor: "Energia", letra: "E"},
    {id: "seguros", setor: "Seguros", letra: "S"},
    {id: "saneamento", setor: "Saneamento", letra: "S"},
    {id: "telecom", setor: "Telecomunicações", letra: "T"},
  ];
  const LINHAS = ["mais30", "10a30", "ate10", "acima", "conferir"];
  const BLOCOS = ["sem_teto", "sem_cotacao"];
  const CONTROLES = {privada: "P", estatal_federal: "F", estatal_estadual: "E", estatal_estrangeira: "X", participacao_estatal_relevante: "R"};
  const LIMITE_ATRASO = 5;
  /* Campos que a POSIÇÃO pode ler. Os demais só aparecem como texto (célula e ficha). */
  const CAMPOS_POSICAO = ["ticker", "empresa", "setor", "preco", "data", "liquidez_mil", "status_robusto", "margem_robusta", "preco_teto_robusto"];

  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const num = (x) => (typeof x === "number" && isFinite(x) ? x : null);
  const ehData = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

  /* Maior liquidez primeiro; liquidez nula no fim; empate pelo código. */
  function porLiquidez(a, b) {
    const la = num(a.liquidez_mil), lb = num(b.liquidez_mil);
    if (la !== lb) { if (la === null) return 1; if (lb === null) return -1; return lb - la; }
    return cmp(a.ticker, b.ticker);
  }

  /* Faixa de um papel cotado: a linha do quadro, ou "sem_teto". Mesmos cortes de Cotações do BESST (ordem.js faixa). */
  function faixaDe(p) {
    const s = p.status_robusto, m = num(p.margem_robusta);
    if (s === "abaixo_teto_conferir") return "conferir";
    if (num(p.preco_teto_robusto) === null || m === null) return "sem_teto";
    if (s === "acima_teto") return "acima";
    if (s !== "abaixo_teto") return "sem_teto";
    if (m >= 30) return "mais30";
    if (m >= 10) return "10a30";
    return "ate10";
  }

  /* papeis: lista do painel.json (já validada). opcoes.atraso(data) devolve quantos pregões a data está atrás da
     referência (inteiro) ou null. Sem a função, ninguém é considerado atrasado. */
  function posicionar(papeis, opcoes) {
    const o = opcoes || {}, atraso = typeof o.atraso === "function" ? o.atraso : () => 0;
    const limite = Number.isInteger(o.limiteAtraso) ? o.limiteAtraso : LIMITE_ATRASO;
    const porSetor = new Map(SETORES.map(s => [s.setor, s]));
    const grupos = new Map(), foraDoQuadro = [];
    for (const p of papeis) {
      if (!p || typeof p.ticker !== "string" || !p.ticker) continue;
      if (!porSetor.has(p.setor)) { foraDoQuadro.push({ticker: p.ticker, empresa: p.empresa || "", motivo: "setor_desconhecido"}); continue; }
      const k = (typeof p.empresa === "string" && p.empresa.trim()) ? p.empresa.trim() : p.ticker;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(p);
    }
    const celulas = [];
    for (const [empresa, classes] of grupos) {
      const ordenadas = classes.slice().sort((a, b) => cmp(a.ticker, b.ticker));
      const cotadas = ordenadas.filter(p => num(p.preco) !== null && ehData(p.data));
      const emDia = cotadas.filter(p => { const a = atraso(p.data); return a === null || a <= limite; });
      let principal, lugar, motivo = null;
      if (emDia.length) { principal = emDia.slice().sort(porLiquidez)[0]; lugar = faixaDe(principal); }
      else if (cotadas.length) { principal = cotadas.slice().sort(porLiquidez)[0]; lugar = "sem_cotacao"; motivo = "cotacao_atrasada"; }
      else { principal = ordenadas[0]; lugar = "sem_cotacao"; motivo = "sem_cotacao"; }
      const setoresDif = new Set(ordenadas.map(p => p.setor)).size > 1;
      celulas.push({
        empresa, setor: porSetor.get(principal.setor).id, lugar, motivo, codigo: principal.ticker,
        liquidez: num(principal.liquidez_mil), classes: ordenadas.map(p => p.ticker), divergencia: setoresDif ? "setor" : null,
      });
    }
    celulas.sort((a, b) => porLiquidez({liquidez_mil: a.liquidez, ticker: a.codigo}, {liquidez_mil: b.liquidez, ticker: b.codigo}));
    const grade = {}, blocoAParte = {};
    for (const s of SETORES) {
      grade[s.id] = {}; blocoAParte[s.id] = {};
      for (const l of LINHAS) grade[s.id][l] = [];
      for (const b of BLOCOS) blocoAParte[s.id][b] = [];
    }
    for (const c of celulas) {
      if (BLOCOS.includes(c.lugar)) blocoAParte[c.setor][c.lugar].push(c); else grade[c.setor][c.lugar].push(c);
    }
    foraDoQuadro.sort((a, b) => cmp(a.ticker, b.ticker));
    return {setores: SETORES.map(s => s.id), linhas: LINHAS.slice(), blocos: BLOCOS.slice(), grade, blocoAParte, celulas, foraDoQuadro};
  }

  /* Sequência de leitura de um setor, com as células encostadas (sem linhas de faixa): faixas na ordem de LINHAS
     (mais abaixo do teto primeiro) e, dentro da faixa, a ordem de `posicionar` (maior liquidez primeiro). */
  function sequencia(r, setor) { return r.linhas.flatMap(l => r.grade[setor][l]); }
  /* Bloco à parte do setor: primeiro "teto não se aplica", depois "sem cotação recente". */
  function sequenciaBloco(r, setor) { return r.blocos.flatMap(b => r.blocoAParte[setor][b]); }

  /* Arranjo compacto, como na tabela periódica: cada setor vira um bloco retangular de células encostadas, e os blocos
     ficam lado a lado na ordem B-E-S-S-T, quebrando de "prateleira" quando não cabem. `contagens` = células por setor;
     `largura` = quantas células cabem lado a lado. Escolhe o número de linhas por bloco que dá a menor altura total
     (empate: menos células vazias). Puro e determinístico. Devolve {linhas, colunas: [por setor], altura}. */
  function arranjo(contagens, largura) {
    const C = Number.isInteger(largura) && largura > 0 ? largura : 1;
    const ns = contagens.map(n => (Number.isInteger(n) && n > 0 ? n : 0));
    const maxN = Math.max(1, ...ns);
    let melhor = null;
    for (let R = 1; R <= maxN; R++) {
      const cols = ns.map(n => (n ? Math.min(C, Math.ceil(n / R)) : 0));
      let altura = 0, usado = 0, prat = 0, vazias = 0;
      ns.forEach((n, i) => {
        if (!n) return;
        const h = Math.ceil(n / cols[i]);
        vazias += cols[i] * h - n;
        if (usado + cols[i] > C) { altura += prat; usado = 0; prat = 0; }
        usado += cols[i]; prat = Math.max(prat, h);
      });
      altura += prat;
      if (!melhor || altura < melhor.altura || (altura === melhor.altura && vazias < melhor.vazias)) melhor = {linhas: R, colunas: cols, altura, vazias};
    }
    return {linhas: melhor.linhas, colunas: melhor.colunas, altura: melhor.altura};
  }

  /* Barrinha de calor para margem negativa (cotação acima do teto robusto): nível 1 a 5 pela distância.
     1: até 10% acima · 2: 10% a 30% · 3: 30% a 60% · 4: 60% a 100% · 5: mais de 100%. 0 = não se aplica
     (margem nula, zero ou positiva). Só texto/visual da célula: não entra na posição. */
  const CORTES_CALOR = [10, 30, 60, 100];
  function nivelCalor(margem) {
    if (typeof margem !== "number" || !isFinite(margem) || margem >= 0) return 0;
    const d = -margem;
    let n = 1;
    for (const c of CORTES_CALOR) if (d >= c) n++;
    return n;
  }

  /* Por que o teto robusto não se aplica (só texto da ficha: não entra na posição). O Monitor calcula o número, mas não o
     aplica quando há alerta grave; a prioridade é a mesma de `nao_se_aplica` em scripts/besst_painel.py.
     Devolve uma chave de `sem_teto_motivos` da legenda. */
  function motivoSemTeto(p) {
    const al = p && Array.isArray(p.alertas) ? p.alertas : [], s = p && p.status_robusto;
    if (s === "nao_se_aplica") return ["situacao_especial", "sem_negociacao", "margem_extrema"].find(a => al.includes(a)) || "outro";
    if (s === "sem_proventos") return "sem_proventos";
    return s === "historico_curto" || al.includes("historico_curto") ? "historico_curto" : "outro";
  }

  /* Critérios do Monitor na ficha: um por um, cada um "sim", "nao" ou "sem_dado". Não mudam a posição e não são somados.
     T = abaixo do teto robusto (status do Monitor); A = nenhum alerta automático; L = liquidez média 3 meses >= limite
     do Monitor (liquidez_minima_mil); Q = nota de qualidade financeira (BETA) >= 2. */
  function selos(p, fundamento, limiteLiquidez) {
    const lim = num(limiteLiquidez);
    const s = p && p.status_robusto, liq = num(p && p.liquidez_mil), al = p && p.nivel_alerta;
    const nota = fundamento && Number.isInteger(fundamento.nota) ? fundamento.nota : null;
    return {
      T: s === "abaixo_teto" ? "sim" : s === "acima_teto" ? "nao" : "sem_dado",
      A: al === "ok" ? "sim" : (al === "atencao" || al === "grave") ? "nao" : "sem_dado",
      L: liq === null || lim === null ? "sem_dado" : liq >= lim ? "sim" : "nao",
      Q: nota === null ? "sem_dado" : nota >= 2 ? "sim" : "nao",
      provisoria: !!(fundamento && fundamento.nota_provisoria === true && nota !== null),
    };
  }

  /* Quantos pregões separam `data` de `ref` (ref mais recente), dado um passo pregaoAnterior. Puro e limitado. */
  function contarPregoes(data, ref, pregaoAnterior) {
    if (!ehData(data) || !ehData(ref) || typeof pregaoAnterior !== "function") return null;
    let n = 0, d = ref;
    while (d > data && n < 400) { n++; d = pregaoAnterior(d); }
    return n;
  }

  /* Anos com provento só nos anos completos: os anos antes de `anoRef` (ano dos preços), sem o ano parcial de listagem,
     até 5. Devolve {n, t} ou null quando o total não confere com `anos_completos` do painel (então a página diz "sem dado").
     Só texto da célula e da ficha: não entra na posição. */
  function anosComProvento(p, anoRef) {
    if (!p || typeof p.proventos_ano !== "object" || p.proventos_ano === null || !Number.isInteger(anoRef)) return null;
    const parcial = p.ano_parcial_excluido === undefined || p.ano_parcial_excluido === null ? null : String(p.ano_parcial_excluido);
    const anos = Object.keys(p.proventos_ano).filter(a => /^\d{4}$/.test(a) && Number(a) < anoRef && a !== parcial).sort().slice(-5);
    const t = anos.length;
    if (!t || (Number.isInteger(p.anos_completos) && p.anos_completos !== t)) return null;
    const n = anos.filter(a => num(p.proventos_ano[a]) !== null && p.proventos_ano[a] > 0).length;
    return {n, t};
  }

  const API = {SETORES, LINHAS, BLOCOS, CONTROLES, LIMITE_ATRASO, CAMPOS_POSICAO, posicionar, faixaDe, sequencia, sequenciaBloco, arranjo, nivelCalor, CORTES_CALOR, motivoSemTeto, selos, contarPregoes, porLiquidez, anosComProvento};
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.QuadroBESST = API;
})(typeof self !== "undefined" ? self : this);
