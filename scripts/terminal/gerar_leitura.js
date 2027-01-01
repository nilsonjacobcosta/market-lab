// Escreve, com as mesmas regras da página (monitor/terminal-bitcoin/aula.js), os textos que assistentes e agentes de IA leem.
// node gerar_leitura.js terminal.json pasta   -> leitura-quem-compra.md e leitura-derivativos.md, com os números da coleta
// node gerar_leitura.js --roteiros            -> roteiros/quem-compra.md e roteiros/derivativos.md, que não têm números
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const RAIZ = path.join(__dirname, "../.."), PASTA = path.join(RAIZ, "monitor/terminal-bitcoin"), T = JSON.parse(fs.readFileSync(path.join(PASTA, "textos.json"), "utf8"));

function carregar() {
  const w = {console}; w.window = w; vm.createContext(w);
  for (const f of ["../mercados/calculos.js", "../por-mercado/calculos.js", "../por-mercado/cartoes.js", "../por-mercado/grafico.js", "../por-mercado/perguntas.js", "linhas.js", "compra.js", "derivativos.js", "aula.js"]) vm.runInContext(fs.readFileSync(path.join(PASTA, f), "utf8"), w, {filename: f});
  return w;
}
function aulas(w, d) {
  const l = {}; for (const [id, sala] of [["compra", w.SalaDeCompra], ["derivativos", w.SalaDeDerivativos]]) { const k = sala.montar(T, {niveis: T.niveis || {}}, d); if (k) l[id] = w.AulaDasSalas[id](k, d); }
  return l;
}
function main([a, b]) {
  const w = carregar(), A = w.AulaDasSalas;
  if (a === "--roteiros") { const passos = ROTEIROS(w); for (const id of Object.keys(A.ARQUIVO)) fs.writeFileSync(path.join(RAIZ, "roteiros", `${A.ARQUIVO[id]}.md`), A.roteiroFixo(id, passos[id])); return 0; }
  const d = JSON.parse(fs.readFileSync(a, "utf8")), l = aulas(w, d);
  for (const id of Object.keys(A.ARQUIVO)) {
    const destino = path.join(b, `leitura-${A.ARQUIVO[id]}.md`);
    if (l[id] && l[id].pistas.length > 1) fs.writeFileSync(destino, A.paraArquivo(l[id], `${d.gerado_brt} (horário de Brasília)`)); else { fs.rmSync(destino, {force: true}); console.log(`::warning::sem leitura de ${id} nesta coleta`); }
  }
  return 0;
}
// o roteiro de cada sala não depende dos números
const ROTEIROS = (w) => w.AulaDasSalas.ROTEIRO;
module.exports = {carregar, aulas};
if (require.main === module) process.exitCode = main(process.argv.slice(2));
