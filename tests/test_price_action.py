import json
import re
import pathlib
import unittest

RAIZ = pathlib.Path(__file__).resolve().parents[1]
PASTA = RAIZ / "monitor" / "price-action"
PAGINA = (PASTA / "index.html").read_text(encoding="utf-8")
FERRAMENTAS = (PASTA / "ferramentas.js").read_text(encoding="utf-8")
TUDO = PAGINA + "\n" + FERRAMENTAS
DADOS = json.loads((PASTA / "_amostra" / "btc.json").read_text(encoding="utf-8"))
PROIBIDAS = (" vai ", " deve ", "sinal", "oportunidade", "barato", " alvo", "alerta", "cenário", "preço-alvo", "previs", "forte")
EVITAR = ("projeção", "projecao", "objetivo", "ficariam")
IDS_REMOVIDOS = ("g-prol", "f-retas", "f-med", "f-ext", "aviso-prol", "c-prol", "tab3", "f-ilu", "aviso-ilu")
LIMITE_INICIAL = 24 * 1024
LIMITE_FERRAMENTAS = 40 * 1024


class TestPriceAction(unittest.TestCase):
    def test_aviso_de_estudo_no_topo(self):
        self.assertIn("Material de estudo, não é recomendação", PAGINA)
        self.assertIn("Não prevê nem recomenda", PAGINA)

    def test_sem_palavras_proibidas_na_pagina(self):
        baixo = TUDO.lower()
        for p in PROIBIDAS + EVITAR:
            self.assertNotIn(p, baixo, p)
        texto = re.sub(r"<[^>]+>", " ", TUDO.lower())
        self.assertIsNone(re.search(r"\bmeta\b|\bobjetivo\b|\balvo\b", texto))
        self.assertNotIn("class=\"alerta", baixo)
        self.assertNotIn(".alerta", baixo)

    def test_sem_bb_nem_posse(self):
        self.assertIsNone(re.search(r"\bBB\b|banco do brasil|minha carteira|meus bitcoins|eu tenho", TUDO, re.I))

    def test_dados_de_amostra_ficam_marcados(self):
        if DADOS.get("amostra"):
            self.assertIn("DADOS SINTÉTICOS", PAGINA)

    def test_leitura_tem_aviso_e_sem_projecao(self):
        self.assertIn("aviso", DADOS["leitura"])
        f = DADOS["leitura"]["fibonacci"]
        if f:
            self.assertTrue(all(r["razao"] <= 1 for r in f["razoes_de_preco"]))
        for z in DADOS["leitura"]["zonas"]:
            self.assertLess(z["inferior"], z["superior"])

    def test_barras_coerentes(self):
        datas = [b["t"] for b in DADOS["barras"]]
        self.assertEqual(datas, sorted(set(datas)))
        for b in DADOS["barras"]:
            self.assertTrue(b["l"] <= min(b["o"], b["c"]) and b["h"] >= max(b["o"], b["c"]))

    def test_prazos_semanal_e_mensal_existem_e_sao_coerentes(self):
        pr = DADOS["prazos"]
        self.assertEqual(set(pr), {"semanal", "mensal"})
        for nome, bl in pr.items():
            self.assertEqual(bl["leitura"]["status"], "ok", nome)
            datas = [b["t"] for b in bl["barras"]]
            self.assertEqual(datas, sorted(set(datas)), nome)
        self.assertTrue(all(__import__("datetime").date.fromisoformat(b["t"]).weekday() == 0 for b in pr["semanal"]["barras"]))
        self.assertTrue(all(b["t"].endswith("-01") for b in pr["mensal"]["barras"]))

    def test_botoes_de_prazo_ativos_na_pagina(self):
        for nome in ("p-diario", "p-semanal", "p-mensal"):
            self.assertIn('id="%s"' % nome, PAGINA)
        self.assertNotIn("em preparação", PAGINA.lower())

    def test_card_na_pagina_inicial(self):
        self.assertIn('href="monitor/price-action/"', (RAIZ / "index.html").read_text(encoding="utf-8"))

    def test_cada_ferramenta_tem_cartao(self):
        for nome in ("Zonas de reação", "Razões de Fibonacci", "Média móvel", "Pivôs confirmados", "Velas"):
            self.assertIn(nome, PAGINA)
        for ident in ("c-zonas", "c-fib", "c-mm", "c-lin", "c-fig", "c-piv", "c-velas"):
            self.assertIn('id="%s"' % ident, PAGINA)

    def test_escala_horizontal_existe(self):
        for ident in ("zoomx", "panx", "zoomx-1"):
            self.assertIn('id="%s"' % ident, PAGINA)

    def test_fase2_na_amostra_e_na_pagina(self):
        for ident in ("f-lin", "f-fig", "c-lin", "c-fig", "tab2"):
            self.assertIn('id="%s"' % ident, PAGINA)
        for bloco in [DADOS] + list(DADOS["prazos"].values()):
            f2 = bloco["leitura"]["fase2"]
            for fig in f2["figuras"]:
                self.assertTrue(fig["nome"].startswith("formato parecido com"), fig["nome"])
            for l in f2["linhas"]:
                self.assertGreaterEqual(l["toques"], 3)
        self.assertNotIn("confirmado ", json.dumps(DADOS["leitura"]["fase2"], ensure_ascii=False))

    def test_interface_sem_prolongamentos_e_com_aviso_fixo(self):
        for ident in IDS_REMOVIDOS:
            self.assertNotIn(ident, TUDO, ident)
        for ident in ("tela-cheia", "area-g", "b-fer", "gaveta", "frase"):
            self.assertIn('id="%s"' % ident, PAGINA)
        self.assertIn("Não prevê nem recomenda.", PAGINA)
        self.assertIn('aria-live="polite"', PAGINA)
        self.assertIn('role="img"', PAGINA)
        pro = DADOS["leitura"].get("prolongamentos")   # permanece no motor, fora da interface
        if pro:
            self.assertIn("Não prevê nem recomenda", pro["aviso"])
            for chave in ("retas", "pescocos", "medidas"):
                self.assertIsInstance(pro[chave], list)
            texto = json.dumps({k: v for k, v in pro.items() if k != "aviso"}, ensure_ascii=False).lower()
            for p in PROIBIDAS + ("projeção", "projecao", "objetivo"):
                self.assertNotIn(p, texto, p)

    def test_modo_simples_e_gaveta(self):
        # o botão Ferramentas e a gaveta existem no HTML inicial; a lógica pesada só vem de ferramentas.js
        self.assertIn("ferramentas.js", PAGINA)
        self.assertNotIn("<script src=\"ferramentas.js", PAGINA)
        for rotulo in ("3M", "6M", "1A", "Tudo"):
            self.assertIn(">%s<" % rotulo, PAGINA)
        self.assertIn("prefers-reduced-motion", PAGINA)
        self.assertIn("DADOS SINTÉTICOS", PAGINA)

    def test_niveis_de_evidencia_explicados(self):
        # toda letra de nível vem seguida do significado entre parênteses (A, B, C, D, P) e "controverso" também
        for m in re.finditer(r"(?<![\w])([ABCDP]) \(", FERRAMENTAS):
            self.assertRegex(FERRAMENTAS[m.end():m.end() + 3], r"^[a-zà-ú]", m.group(0))
        for m in re.finditer(r"\bcontroverso\b(?! \(evidências em conflito\))", FERRAMENTAS):
            self.fail("controverso sem significado: " + FERRAMENTAS[m.start():m.start() + 60])
        self.assertIn("B (estudo empírico revisado por pares)", FERRAMENTAS)
        self.assertIn("A (revisão sistemática; no caso, revisão de literatura)", FERRAMENTAS)

    def test_orcamento_de_tamanho(self):
        inicial = len((PASTA / "index.html").read_bytes())
        self.assertLessEqual(inicial, LIMITE_INICIAL, "index.html (HTML+CSS+JS inicial) passou de 24 KB: %d bytes" % inicial)
        ferr = len((PASTA / "ferramentas.js").read_bytes())
        self.assertLessEqual(ferr, LIMITE_FERRAMENTAS, "ferramentas.js passou de 40 KB: %d bytes" % ferr)


if __name__ == "__main__":
    unittest.main()
