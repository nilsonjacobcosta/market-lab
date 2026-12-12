// Contagens do Quadro do BESST a partir do painel.json, usando a mesma função da página.
// Uso (na raiz do repositório): node scripts/quadro/contagem.js [caminho/do/painel.json]
// Gera em Markdown a tabela setor × tipo de controle e o bloco à parte, para os documentos em docs/besst-quadro/.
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
linhas.push(`| Tipo de controle | ${nomes.join(" | ")} | Total |`, `|---|${nomes.map(() => "---:").join("|")}|---:|`);
const tot = r.setores.map(() => 0);
for (const l of r.linhas) {
  const c = r.setores.map(s => r.grade[s][l].length); c.forEach((x, i) => (tot[i] += x));
  linhas.push(`| ${LEG.controles[l]} | ${c.join(" | ")} | ${c.reduce((a, b) => a + b, 0)} |`);
}
const b = r.setores.map(s => r.blocoAParte[s].length);
linhas.push(`| **Grade (soma)** | ${tot.join(" | ")} | ${tot.reduce((a, x) => a + x, 0)} |`);
linhas.push(`| Bloco à parte | ${b.join(" | ")} | ${b.reduce((a, x) => a + x, 0)} |`, "");
const vazias = r.setores.reduce((a, s) => a + r.linhas.filter(l => !r.grade[s][l].length).length, 0);
linhas.push(`Casas vazias na grade: ${vazias} de ${r.setores.length * r.linhas.length}.`);
const atras = r.celulas.filter(c => c.bloco === "cotacao_atrasada").map(c => c.codigo);
linhas.push(`Bloco à parte por cotação atrasada (> ${O.ATRASO_MAX_PREGOES} pregões): ${atras.join(", ") || "nenhuma"}.`);
const div = r.celulas.filter(c => c.divergencia).map(c => `${c.empresa} (${c.divergencia})`);
linhas.push(`Empresas com classes divergentes em setor ou controle: ${div.join(", ") || "nenhuma"}.`);
console.log(linhas.join("\n"));
