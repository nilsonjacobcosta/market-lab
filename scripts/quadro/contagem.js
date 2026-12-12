// Contagens do Quadro do BESST a partir do painel.json, usando a mesma função da página.
// Uso (na raiz do repositório): node scripts/quadro/contagem.js [caminho/do/painel.json]
// Gera em Markdown a tabela setor × faixa de distância até o teto robusto e o bloco à parte, para os documentos em docs/besst-quadro/.
const fs = require("fs"), path = require("path");
const R = path.join(__dirname, "..", "..");
const Q = require(path.join(R, "carteiras/besst-quadro/quadro.js"));
const O = require(path.join(R, "carteiras/besst-cotacoes/ordem.js"));
const LEG = JSON.parse(fs.readFileSync(path.join(R, "carteiras/besst-quadro/legenda.json"), "utf8"));
const arq = process.argv[2] || path.join(R, "dados/besst/painel.json");
const painel = JSON.parse(fs.readFileSync(arq, "utf8"));
const v = O.validar(painel);
if (!v.ok) { console.error("painel inválido:", v.erro); process.exit(1); }
const ref = O.dataPredominante(v.papeis);
const r = Q.posicionar(v.papeis, {atraso: (d) => Q.contarPregoes(d, ref, O.pregaoAnterior), limiteAtraso: O.ATRASO_MAX_PREGOES});
const nomes = r.setores.map(s => LEG.setores[s].nome);
const linhas = [];
linhas.push(`Painel: ${path.relative(R, arq)} · fase ${painel.fase} · pregão de referência ${painel.pregao_referencia} · data predominante dos preços ${ref} · gerado em ${painel.gerado_em}`);
linhas.push(`Papéis: ${v.papeis.length} · empresas (células): ${r.celulas.length} · fora do quadro: ${r.foraDoQuadro.length}`, "");
linhas.push(`| Faixa | ${nomes.join(" | ")} | Total |`, `|---|${nomes.map(() => "---:").join("|")}|---:|`);
const tot = r.setores.map(() => 0);
for (const l of r.linhas) {
  const c = r.setores.map(s => r.grade[s][l].length); c.forEach((x, i) => (tot[i] += x));
  linhas.push(`| ${LEG.linhas[l]} | ${c.join(" | ")} | ${c.reduce((a, b) => a + b, 0)} |`);
}
linhas.push(`| **Grade (soma)** | ${tot.join(" | ")} | ${tot.reduce((a, x) => a + x, 0)} |`);
for (const k of r.blocos) {
  const b = r.setores.map(s => r.blocoAParte[s][k].length);
  linhas.push(`| Bloco à parte: ${LEG.blocos[k].toLowerCase()} | ${b.join(" | ")} | ${b.reduce((a, x) => a + x, 0)} |`);
}
linhas.push("");
const vazias = r.setores.reduce((a, s) => a + r.linhas.filter(l => !r.grade[s][l].length).length, 0);
linhas.push(`Casas vazias na grade: ${vazias} de ${r.setores.length * r.linhas.length}.`);
const atras = r.celulas.filter(c => c.motivo === "cotacao_atrasada").map(c => c.codigo);
linhas.push(`Bloco à parte por cotação atrasada (> ${O.ATRASO_MAX_PREGOES} pregões): ${atras.join(", ") || "nenhuma"}.`);
const div = r.celulas.filter(c => c.divergencia).map(c => c.empresa);
linhas.push(`Empresas com classes em setores diferentes: ${div.join(", ") || "nenhuma"}.`);
const F = JSON.parse(fs.readFileSync(path.join(R, "dados/besst/fundamentos.json"), "utf8")).papeis || {};
const lim = painel.metodo && painel.metodo.liquidez_minima_mil;
const porT = new Map(v.papeis.map(p => [p.ticker, p]));
const cont = {T: 0, A: 0, L: 0, Q: 0}, grade = r.celulas.filter(c => !r.blocos.includes(c.lugar));
for (const c of grade) { const s = Q.selos(porT.get(c.codigo), F[c.codigo], lim); for (const k of Object.keys(cont)) if (s[k] === "sim") cont[k]++; }
linhas.push(`Selos "sim" entre as ${grade.length} empresas da grade (cada critério separado; não são somados): T ${cont.T} · A ${cont.A} · L ${cont.L} · Q ${cont.Q}.`);
console.log(linhas.join("\n"));
