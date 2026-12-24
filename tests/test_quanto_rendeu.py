"""Testes de "Quanto rendeu de verdade?" (monitor/quanto-rendeu/): textos, fontes e regras do site. Sem rede.

As contas ficam em tests/quanto_rendeu.test.js. Rodar: python3 -m unittest tests/test_quanto_rendeu.py
"""
import json
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_por_mercado import CFG as BASE, RAIZ, VETADAS, textos, visivel  # noqa: E402

PASTA = RAIZ / "monitor" / "quanto-rendeu"
HTML = (PASTA / "index.html").read_text(encoding="utf-8")
CFG = json.loads((PASTA / "textos.json").read_text(encoding="utf-8"))
SCRIPTS = {p.name: p.read_text(encoding="utf-8") for p in PASTA.glob("*.js")}


class TextosTests(unittest.TestCase):
    def test_quatro_reguas_e_os_textos(self):
        self.assertEqual(list(CFG["reguas"]), ["reais", "real", "dolar", "selic"])
        self.assertIn('REGUAS = ["reais", "real", "dolar", "selic"]', SCRIPTS["contas.js"])
        for campo in ("licao", "como_ler", "nao_diz", "so_brasil", "regra"):
            self.assertTrue(CFG[campo].endswith((".", "?")), campo)
        for limite in ("impostos", "taxas", "risco"):
            self.assertIn(limite, CFG["nao_diz"])

    def test_sem_palavras_vetadas(self):
        for onde, t in textos(CFG):
            self.assertIsNone(VETADAS.search(t), f"{onde}: {t}")
        pagina = re.sub(r"[Nn]ão é recomendação de investimento|Não prevê nem recomenda|meta Selic", "", visivel(HTML))
        self.assertIsNone(VETADAS.search(pagina), VETADAS.search(pagina))

    def test_readme_sem_palavras_vetadas(self):
        texto = re.sub(r"[Nn]ão é recomendação de investimento|[Mm]eta (Selic|em vigor)|https?://\S+", "", (PASTA / "README.md").read_text(encoding="utf-8"))
        self.assertIsNone(VETADAS.search(texto), VETADAS.search(texto))

    def test_nenhum_valor_atual_escrito_a_mao(self):
        for onde, t in textos({k: v for k, v in CFG.items() if k != "pesquisa"}):
            self.assertIsNone(re.search(r"\d", re.sub(r"\b12 meses|\b365 dias|S&P 500|Stoxx 50", "", t)), f"{onde}: {t}")

    def test_pesquisa_com_nivel_explicado_e_referencia(self):
        p = CFG["pesquisa"]
        self.assertIn(p["nivel"], BASE["niveis"])
        for r in p["refs"]:
            self.assertRegex(r["texto"], r"\((19|20)\d{2}\), \S")
            self.assertRegex(r["doi"], r"^10\.\d{4,9}/\S+$")
        self.assertIn("`Nível ${t.pesquisa.nivel} (${base.niveis[t.pesquisa.nivel]})`", SCRIPTS["contas.js"])


class PaginaTests(unittest.TestCase):
    def test_blocos_comuns(self):
        for trecho in ("../../comum/tema.js", "../../comum/coleta.js", "../../comum/selo.js", 'id="selo-dados"', 'class="pq"', "Para que serve:", '<a href="../../">market-lab</a>',
                       "Não é recomendação de investimento", "Rentabilidade passada não garante resultado futuro"):
            self.assertIn(trecho, HTML)

    def test_cores_so_nas_variaveis(self):
        css = (RAIZ / "monitor" / "por-mercado" / "estilo.css").read_text(encoding="utf-8")
        definidas = set(re.findall(r"(--[a-z0-9-]+):", css))
        for nome, t in {"index.html": HTML, **SCRIPTS}.items():
            self.assertEqual(re.findall(r"""#[0-9a-fA-F]{6}\b|["':]#[0-9a-fA-F]{3}\b|rgba?\(""", t), [], nome)
            self.assertLessEqual(set(re.findall(r"var\((--[a-z0-9-]+)\)", t)) | set(re.findall(r'"(--[a-z0-9-]+)"', t)), definidas, nome)

    def test_arquivos_carregados_existem(self):
        for src in re.findall(r'<script src="([^"]+)"', HTML) + re.findall(r'<link rel="stylesheet" href="([^"]+)"', HTML):
            self.assertTrue((PASTA / src).resolve().is_file(), src)

    def test_contas_sem_dom_nem_rede_e_nada_guardado(self):
        for proibido in ("document.", "window.", "fetch(", "Date.now", "Math.random"):
            self.assertNotIn(proibido, SCRIPTS["contas.js"])
        self.assertNotRegex(" ".join(SCRIPTS.values()), r"localStorage|sessionStorage|document\.cookie|eval\(|https?://")

    def test_a_pagina_inicial_e_o_readme_levam_a_ela(self):
        self.assertIn('<a href="monitor/quanto-rendeu/">Quanto rendeu de verdade?</a>', (RAIZ / "index.html").read_text(encoding="utf-8"))
        self.assertRegex((RAIZ / "README.md").read_text(encoding="utf-8"), r"(?m)^\| Quanto rendeu de verdade\? \| \[`monitor/quanto-rendeu`\]\(monitor/quanto-rendeu/\) \|[^|\\]+\|[^|\\]+\|$")


if __name__ == "__main__":
    unittest.main()
