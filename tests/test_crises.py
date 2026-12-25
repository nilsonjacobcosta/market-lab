"""Testes de "Crises no mundo" (monitor/crises/): bolsas, períodos, textos, fontes e regras do site. Sem rede.

As contas ficam em tests/crises.test.js. Rodar: python3 -m unittest tests/test_crises.py
"""
import json
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_por_mercado import CATALOGO, CFG as BASE, RAIZ, VETADAS, textos, visivel  # noqa: E402

PASTA = RAIZ / "monitor" / "crises"
HTML = (PASTA / "index.html").read_text(encoding="utf-8")
CFG = json.loads((PASTA / "textos.json").read_text(encoding="utf-8"))
SCRIPTS = {p.name: p.read_text(encoding="utf-8") for p in PASTA.glob("*.js")}
BOLSAS = [b for r in CFG["regioes"] for b in r["bolsas"]]


class ConfiguracaoTests(unittest.TestCase):
    def test_bolsas_coletadas_toda_semana_desde_2000(self):
        self.assertEqual([(r["nome"], len(r["bolsas"])) for r in CFG["regioes"]], [("Américas", 4), ("Europa", 7), ("Ásia-Pacífico", 10), ("Oriente Médio", 2)])
        self.assertEqual(len({b[0] for b in BOLSAS}), 23)
        for sid, nome, de in BOLSAS:
            s = CATALOGO[sid]
            self.assertEqual((s["fonte"], s["periodicidade"], s["inicio"], s.get("opcional")), ("yahoo", "semanal", "2000-01-01", None), sid)
            self.assertIn(nome if sid != "idx_sp500" else "S&P", s["nome"], sid)
            self.assertRegex(de, rf"^d(e|o|a|os|as) {re.escape(nome)}$")

    def test_periodos_em_ordem_e_de_janeiro_a_dezembro(self):
        crises, agora = CFG["periodos"][:-1], CFG["periodos"][-1]
        self.assertEqual(len({p["id"] for p in CFG["periodos"]}), 7)
        self.assertEqual((agora["id"], agora["ultimos"]), ("agora", 12))
        for p in crises:
            (a, b), anos = p["meses"], re.findall(r"\d{4}", p["quando"])
            self.assertEqual((a, b), (f"{anos[0]}-01", f"{anos[-1]}-12"), p["id"])
            self.assertTrue(a <= p.get("recorte", a)[:7] <= b, p["id"])
        self.assertEqual([p["meses"] for p in crises], sorted(p["meses"] for p in crises))
        for sid in ("idx_sp500", "idx_xangai"):   # as frases falam destas duas pelo nome
            self.assertIn(f'"{sid}"', SCRIPTS["contas.js"])
        self.assertIn('PADRAO = "financeira"', SCRIPTS["pagina.js"])


class TextosTests(unittest.TestCase):
    def test_sem_palavras_vetadas(self):
        for onde, t in textos(CFG):
            self.assertIsNone(VETADAS.search(t), f"{onde}: {t}")
        pagina = re.sub(r"[Nn]ão é recomendação de investimento|Não prevê nem recomenda", "", visivel(HTML))
        self.assertIsNone(VETADAS.search(pagina), VETADAS.search(pagina))
        leia = re.sub(r"[Nn]ão é recomendação de investimento|https?://\S+", "", (PASTA / "README.md").read_text(encoding="utf-8"))
        self.assertIsNone(VETADAS.search(leia), VETADAS.search(leia))

    def test_nenhum_valor_medido_escrito_a_mao(self):
        # ficam as datas dos períodos, o corte de 20%, os exemplos da regra e a conta de cabeça da pergunta rápida
        livres = r"\{\w+\}|\b(19|20)\d\d\b|\(15/9/2008\)|\b20%|12 meses|19,9%|\b19%|De 100 para 50|De 50 para 100|caiu 50%|S&P 500"
        for onde, t in textos({k: v for k, v in CFG.items() if k not in ("pesquisa", "regioes", "faixas")}):
            if re.search(r"\.(id|meses|recorte|opcoes)\b", onde):
                continue
            self.assertIsNone(re.search(r"\d", re.sub(livres, "", t)), f"{onde}: {t}")

    def test_o_que_a_pagina_nao_diz(self):
        for palavra in ("moeda", "inflação", "não é comparação de ganho"):
            self.assertIn(palavra, CFG["nota"])
        self.assertIn("dividendos", CFG["nao_diz"])
        self.assertIn("durações diferentes", CFG["duracoes"])
        self.assertIn("e não o mundo inteiro", CFG["escolhas"])
        for f in CFG["periodos"][-1]["frases"].values():
            self.assertTrue(f.endswith("Isso descreve o momento e não diz o que vem depois."), f)

    def test_pesquisa_com_nivel_explicado_e_referencias(self):
        p = CFG["pesquisa"]
        self.assertIn(p["nivel"], BASE["niveis"])
        for r in p["refs"]:
            self.assertRegex(r["texto"], r"\((19|20)\d{2}\), \S")
            self.assertRegex(r.get("doi") or r["url"], r"^10\.\d{4,9}/\S+$|^https://\S+$")
        self.assertIn("`Nível ${t.pesquisa.nivel} (${base.niveis[t.pesquisa.nivel]})`", SCRIPTS["contas.js"])


class PaginaTests(unittest.TestCase):
    def test_blocos_comuns(self):
        for trecho in ("../../comum/tema.js", "../../comum/coleta.js", "../../comum/selo.js", 'id="selo-dados"', 'class="pq"', "Para que serve:", '<a href="../../">market-lab</a>',
                       "Não é recomendação de investimento", "Rentabilidade passada não garante resultado futuro"):
            self.assertIn(trecho, HTML)

    def test_cores_so_nas_variaveis_e_cinco_tons_em_cada_tema(self):
        css = (RAIZ / "monitor" / "por-mercado" / "estilo.css").read_text(encoding="utf-8")
        definidas = set(re.findall(r"(--[a-z0-9-]+):", css))
        for nome, t in {"index.html": HTML, **SCRIPTS}.items():
            self.assertEqual(re.findall(r"""#[0-9a-fA-F]{6}\b|["':]#[0-9a-fA-F]{3}\b|rgba?\(""", t), [], nome)
            self.assertLessEqual(set(re.findall(r"var\((--[a-z0-9-]+)\)", t)), definidas, nome)
        for i in range(len(CFG["faixas"])):
            self.assertEqual(len(re.findall(rf"--q{i}:#[0-9a-f]{{6}}", css)), 2, i)

    def test_arquivos_carregados_existem(self):
        for src in re.findall(r'<script src="([^"]+)"', HTML) + re.findall(r'<link rel="stylesheet" href="([^"]+)"', HTML) + re.findall(r'<a href="(\.\./[^"]+|README\.md)"', HTML):
            self.assertTrue((PASTA / src).resolve().exists(), src)

    def test_contas_sem_dom_nem_rede_e_nada_guardado(self):
        for proibido in ("document.", "window.", "fetch(", "Date.now", "Math.random"):
            self.assertNotIn(proibido, SCRIPTS["contas.js"])
        self.assertNotRegex(" ".join(SCRIPTS.values()), r"localStorage|sessionStorage|document\.cookie|eval\(|https?://")

    def test_a_pagina_inicial_o_comparar_e_o_readme_levam_a_ela(self):
        self.assertIn('<a href="monitor/crises/">Crises no mundo</a>', (RAIZ / "index.html").read_text(encoding="utf-8"))
        self.assertIn(["Crises no mundo", "monitor/crises/"], [x[:2] for x in BASE["comuns"]["comparar"]["aprofundar"]])
        self.assertRegex((RAIZ / "README.md").read_text(encoding="utf-8"), r"(?m)^\| Crises no mundo \| \[`monitor/crises`\]\(monitor/crises/\) \|[^|\\]+\|[^|\\]+\|$")

    def test_os_testes_rodam_nos_pedidos(self):
        w = (RAIZ / ".github" / "workflows" / "testes-por-mercado.yml").read_text(encoding="utf-8")
        for trecho in ('"monitor/crises/**"', "tests/test_crises.py -v", "tests/crises.test.js\n"):
            self.assertIn(trecho, w)


if __name__ == "__main__":
    unittest.main()
