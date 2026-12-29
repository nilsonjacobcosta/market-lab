"""Testes de "Antes e depois da alta do juro" (monitor/alta-do-juro/): textos, fontes e regras do site. Sem rede.

As contas ficam em tests/alta_do_juro.test.js. Rodar: python3 -m unittest tests/test_alta_do_juro.py
"""
import json
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_por_mercado import CATALOGO, CFG as BASE, RAIZ, VETADAS, textos, visivel  # noqa: E402

PASTA = RAIZ / "monitor" / "alta-do-juro"
HTML = (PASTA / "index.html").read_text(encoding="utf-8")
CFG = json.loads((PASTA / "textos.json").read_text(encoding="utf-8"))
SCRIPTS = {p.name: p.read_text(encoding="utf-8") for p in PASTA.glob("*.js")}
PASSOS = {k: CFG[k] for k in ("antes", "durante", "depois")}


class TextosTests(unittest.TestCase):
    def test_todo_passo_tem_os_textos_e_o_palpite(self):
        for nome, p in PASSOS.items():
            for campo in ("titulo", "contexto", "como_ler", "licao", "nao_diz", "regra"):
                self.assertTrue(p.get(campo), f"{nome}: {campo}")
            self.assertTrue(p["titulo"].endswith("?") and p["palpite"]["pergunta"].endswith("?"), nome)
            self.assertIn(len(set(p["palpite"]["opcoes"])), (2, 3), nome)
            self.assertNotIn("certa", p["palpite"], f"{nome}: a resposta sai dos dados, e não do texto")

    def test_todo_mercado_com_juro_tem_expectativa_coletada_e_explicada(self):
        com_juro = [p["id"] for p in BASE["paineis"] if p.get("juro")]
        self.assertEqual(list(CFG["expectativa"]), [i for i in com_juro if i not in ("japao", "china")], "Japão e China ficam de fora: a coleta não tem o juro esperado de lá")
        for nome, x in CFG["expectativa"].items():
            self.assertIn(x["serie"], CATALOGO, nome)
            self.assertTrue(x["nome"] and x["o_que_e"].startswith("A linha verde é "), nome)

    def test_sem_palavras_vetadas(self):
        for onde, t in textos(CFG):
            self.assertIsNone(VETADAS.search(t), f"{onde}: {t}")
        pagina = re.sub(r"[Nn]ão é recomendação de investimento|Não prevê nem recomenda|meta Selic", "", visivel(HTML))
        self.assertIsNone(VETADAS.search(pagina), VETADAS.search(pagina))

    def test_readme_sem_palavras_vetadas(self):
        texto = re.sub(r"[Nn]ão é recomendação de investimento|[Mm]eta Selic|https?://\S+", "", (PASTA / "README.md").read_text(encoding="utf-8"))
        self.assertIsNone(VETADAS.search(texto), VETADAS.search(texto))

    def test_nenhum_valor_atual_escrito_a_mao(self):
        permitido = [r"\bde 2 anos|\bpor 2 anos", r"\b12 meses", r"\b26 semanas", r"^[123]\. ", r"\b20(21|22)\b"]
        blocos = {**PASSOS, "agora": CFG["agora"], **CFG["expectativa"]}
        for onde, t in textos({k: {c: v for c, v in p.items() if c not in ("pesquisa", "serie")} for k, p in blocos.items()}):
            for r in permitido:
                t = re.sub(r, "", t)
            self.assertIsNone(re.search(r"\d", t), f"{onde}: {t}")

    def test_pesquisa_com_nivel_explicado_e_referencia(self):
        for nome, p in PASSOS.items():
            q = p["pesquisa"]
            self.assertIn(q["nivel"], BASE["niveis"], nome)
            for r in q["refs"]:
                self.assertRegex(r["texto"], r"\((19|20)\d{2}\), \S", nome)
                self.assertRegex(r.get("doi") or r["url"], r"^(10\.\d{4,9}/|https://)\S+$", nome)
        self.assertIn("`Nível ${t.pesquisa.nivel} (${base.niveis[t.pesquisa.nivel]})`", SCRIPTS["passos.js"])


class PaginaTests(unittest.TestCase):
    def test_blocos_comuns_e_avisos_das_fontes(self):
        for trecho in ("../../comum/tema.js", "../../comum/coleta.js", "../../comum/selo.js", 'id="selo-dados"', 'class="pq"', "Para que serve:", '<a href="../../">market-lab</a>',
                       "Effective Federal Funds Rate (EFFR) data is subject to the Terms of Use posted at newyorkfed.org", "market-lab is not affiliated with the New York Fed",
                       "BLS.gov cannot vouch for the data", "Source: Eurostat", "Source: ECB statistics", "Não é recomendação de investimento", "Rentabilidade passada não garante resultado futuro"):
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
            self.assertNotIn(proibido, SCRIPTS["passos.js"])
        self.assertNotRegex(" ".join(SCRIPTS.values()), r"localStorage|sessionStorage|document\.cookie|eval\(|https?://")

    def test_a_pagina_inicial_e_o_readme_levam_a_ela(self):
        self.assertIn('<a href="monitor/alta-do-juro/">Antes e depois da alta do juro</a>', (RAIZ / "index.html").read_text(encoding="utf-8"))
        self.assertIn("(monitor/alta-do-juro/)", (RAIZ / "README.md").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
