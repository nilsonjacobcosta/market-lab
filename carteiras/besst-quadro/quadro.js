/* Quadro do BESST: posição de cada empresa no quadro. Função pura: sem DOM, sem relógio, sem comparação por idioma.
   Usada pela página e testada com `node --test tests/quadro.test.js`.

   Regra (decisão dos juízes, 12/12/2026):
   - uma célula por EMPRESA (campo `empresa`), nunca por papel;
   - coluna = setor (ordem B-E-S-S-T da sigla); linha = tipo de controle (ordem alfabética do rótulo);
   - dentro da casa, ordem alfabética pelo código exibido;
   - bloco à parte (como as duas linhas soltas da tabela periódica): empresa sem nenhuma classe com cotação na fonte usada,
     ou cuja cotação mais recente está mais de `limiteAtraso` pregões atrás da data predominante do painel.
   A posição NÃO lê preço-teto, margem, status, DY, nota de qualidade nem nível de alerta. O nível de alerta só vira
   uma marca de texto dentro da célula. Um teste confere isso por mutação. */
(function (root) {
  "use strict";
  const SETORES = [
    {id: "bancos", setor: "Bancos", letra: "B"},
    {id: "energia", setor: "Energia", letra: "E"},
    {id: "seguros", setor: "Seguros", letra: "S"},
    {id: "saneamento", setor: "Saneamento", letra: "S"},
    {id: "telecom", setor: "Telecomunicações", letra: "T"},
  ];
  /* Ordem alfabética do rótulo exibido (o teste confere que está alfabética). */
  const CONTROLES = ["estatal_estadual", "estatal_estrangeira", "estatal_federal", "participacao_estatal_relevante", "privada"];
  const A_CONFERIR = "a_conferir";
  const LIMITE_ATRASO = 5;
  /* Campos que a POSIÇÃO pode ler. Os demais só aparecem como texto na ficha. */
  const CAMPOS_POSICAO = ["ticker", "empresa", "setor", "controle", "preco", "data", "liquidez_mil"];

  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const num = (x) => (typeof x === "number" && isFinite(x) ? x : null);
  const ehData = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

  /* Classe exibida: a de maior liquidez entre as cotadas e em dia; empate (inclusive liquidez nula ou zero) pelo código. */
  function porLiquidez(a, b) {
    const la = num(a.liquidez_mil), lb = num(b.liquidez_mil);
    if (la !== lb) { if (la === null) return 1; if (lb === null) return -1; return lb - la; }
    return cmp(a.ticker, b.ticker);
  }

  /* papeis: lista do painel.json (já validada). opcoes.atraso(data) devolve quantos pregões a data está atrás da
     referência (inteiro) ou null se não der para calcular. Sem a função, ninguém é considerado atrasado. */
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
      let principal, bloco = null;
      if (emDia.length) principal = emDia.slice().sort(porLiquidez)[0];
      else if (cotadas.length) { principal = cotadas.slice().sort(porLiquidez)[0]; bloco = "cotacao_atrasada"; }
      else { principal = ordenadas[0]; bloco = "sem_cotacao"; }
      const setor = porSetor.get(principal.setor);
      const controle = CONTROLES.includes(principal.controle) ? principal.controle : A_CONFERIR;
      const setoresDif = new Set(ordenadas.map(p => p.setor)).size > 1;
      const controlesDif = new Set(ordenadas.map(p => p.controle)).size > 1;
      celulas.push({
        empresa, setor: setor.id, controle, bloco, codigo: principal.ticker,
        classes: ordenadas.map(p => p.ticker),
        divergencia: setoresDif || controlesDif ? (setoresDif ? "setor" : "controle") : null,
      });
    }
    celulas.sort((a, b) => cmp(a.codigo, b.codigo));
    const grade = {}, blocoAParte = {};
    const linhas = CONTROLES.slice();
    if (celulas.some(c => !c.bloco && c.controle === A_CONFERIR)) linhas.push(A_CONFERIR);
    for (const s of SETORES) {
      grade[s.id] = {}; blocoAParte[s.id] = [];
      for (const l of linhas) grade[s.id][l] = [];
    }
    for (const c of celulas) {
      if (c.bloco) blocoAParte[c.setor].push(c); else grade[c.setor][c.controle].push(c);
    }
    foraDoQuadro.sort((a, b) => cmp(a.ticker, b.ticker));
    return {setores: SETORES.map(s => s.id), linhas, grade, blocoAParte, celulas, foraDoQuadro};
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

  const API = {SETORES, CONTROLES, A_CONFERIR, LIMITE_ATRASO, CAMPOS_POSICAO, posicionar, contarPregoes, porLiquidez, anosComProvento};
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.QuadroBESST = API;
})(typeof self !== "undefined" ? self : this);
