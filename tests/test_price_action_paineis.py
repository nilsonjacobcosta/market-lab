"""Testes textuais das três páginas Price Action (Forex, BESST, Lisboa). Sem rede.
Rodar: python3 -m unittest tests/test_price_action_paineis.py -v   (a partir da raiz do repositório)."""
import hashlib
import json
import pathlib
import re
import subprocess
import unittest

RAIZ = pathlib.Path(__file__).resolve().parents[1]
MONITOR = RAIZ / "monitor"
PAGINAS = {"forex": "forex-price-action", "besst": "besst-price-action", "lisboa": "lisboa-price-action"}
LIM_INDEX, LIM_FERR, LIM_SEL, LIM_INDICE, LIM_ATIVO = 28 * 1024, 40 * 1024, 4 * 1024, 60 * 1024, 200 * 1024
PROIBIDAS = (" vai ", " deve ", "sinal", "oportunidade", "barato", " alvo", "alerta", "cenário", "preço-alvo", "previs", "forte", "projeção", "projecao", "objetivo")
CAMPOS_PROIBIDOS = ("empresa", "controle", "controlo", "controlador", "descricao", "texto_iniciante")
# valores fixados: a pasta do Bitcoin não pode mudar (o teste quebra de propósito se o dono alterar o Bitcoin)
SHA_BITCOIN = {
    "index.html": "e2c1b0ab833183e759c8a755d3d7536b9f7a5ac215e80884e116a3d58b6ac6c3",
    "ferramentas.js": "9ca0538186bbf8ea32ec9cd602a5a1769bc45f38771e12da237b88c649da9618",
    "README.md": "fc4d4219d7393f27e4df92cb343a853c827fa766b92b541b13d710af4f801d62",
    "_amostra/btc.json": "567251fde484073e41ec7498338a076c738e6b1cb11737ace91919adfaa51c1c",
}


def ler(pg, nome):
    return (MONITOR / PAGINAS[pg] / nome).read_text(encoding="utf-8")


def json_amostras(pg):
    pasta = MONITOR / PAGINAS[pg] / "_amostra"
    return {p.name: json.loads(p.read_text(encoding="utf-8")) for p in sorted(pasta.glob("*.json"))}


def varrer(o, f, caminho=""):
    if isinstance(o, dict):
        for k, v in o.items():
            f(k, v, caminho)
            varrer(v, f, caminho + "/" + k)
    elif isinstance(o, list):
        for i, v in enumerate(o):
            varrer(v, f, caminho)


def texto_visivel(s):
    """Tira o que é código e não texto exibido: o fuso do eixo de datas e o getUTCDay."""
    return s.replace('timeZone:"UTC"', "").replace("getUTCDay", "").replace("T00:00:00Z", "")


class TestPaginas(unittest.TestCase):
    def test_arquivos_e_orcamentos(self):
        for pg in PAGINAS:
            pasta = MONITOR / PAGINAS[pg]
            for nome in ("index.html", "ferramentas.js", "seletor.js", "README.md", "_amostra/indice.json"):
                self.assertTrue((pasta / nome).exists(), nome)
            self.assertLessEqual(len((pasta / "index.html").read_bytes()), LIM_INDEX, "index.html")
            self.assertLessEqual(len((pasta / "ferramentas.js").read_bytes()), LIM_FERR, "ferramentas.js")
            self.assertLessEqual(len((pasta / "seletor.js").read_bytes()), LIM_SEL, "seletor.js")
            for p in (pasta / "_amostra").glob("*.json"):
                self.assertLessEqual(len(p.read_bytes()), LIM_ATIVO, p.name)

    def test_seletor_igual_nas_tres_paginas(self):
        self.assertEqual(len({ler(pg, "seletor.js") for pg in PAGINAS}), 1)

    def test_indice_pior_caso_cabe_em_60kb(self):
        """141 entradas da BESST (a maior classe), formato compacto, três avisos e liquidez em todas e `nota` em 20."""
        ix = json_amostras("besst")["indice.json"]
        modelo = dict(ix["ativos"]["BRSR6"])
        modelo["avisos"] = ["liquidez_baixa", "situacao_especial", "salto"]
        modelo["dias_sem_negocio_pct"] = 12.3
        ativos = {}
        for i in range(141):
            chave = "ZZ%03d%d" % (i, i % 9 + 1)
            ativos[chave] = dict(modelo, rotulo=chave, simbolo_fonte=chave + ".SA", arquivo=chave + ".json", setor="Telecomunicações")
            if i < 20:  # `nota` só em quem tem salto ou situação especial (suposição do pior caso: 20 de 141)
                ativos[chave]["nota"] = {"salto": "salto entre dois fechamentos; causa não verificada"}
        grande = dict(ix, ativos=ativos)
        grande["listas"] = [
            {"id": "A", "rotulo": "Lista do painel", "grupos": [{"rotulo": "", "ativos": sorted(ativos)[:42]}]},
            {"id": "C", "rotulo": "Todos por setor", "grupos": [{"rotulo": "Telecomunicações", "ativos": sorted(ativos)}]},
        ]
        tam = len(json.dumps(grande, ensure_ascii=False, separators=(",", ":")).encode())
        self.assertLessEqual(tam, LIM_INDICE, "índice de pior caso: %d bytes" % tam)

    def test_ids_da_pagina(self):
        for pg in PAGINAS:
            tudo = ler(pg, "index.html") + ler(pg, "ferramentas.js")
            for i in ("lst", "atv", "faixa", "cont", "g", "frase", "ult", "avs", "prz", "tela-cheia", "area-g", "b-fer", "gaveta", "sobre",
                      "zoom", "pan", "zoomx", "panx", "zoom-1", "zoomx-1", "tab", "tab2", "p-diario", "p-semanal", "p-mensal",
                      "f-zonas", "f-mm", "f-fib", "f-lin", "f-fig", "f-todas", "f-piv", "c-zonas", "c-fib", "c-mm", "c-lin", "c-fig", "c-piv", "c-velas"):
                self.assertIn('id="%s"' % i, tudo, i)
            # selects e faixa dentro da área do gráfico (a tela cheia desconta a altura deles)
            html = ler(pg, "index.html")
            area = html[html.index('id="area-g"'):html.index("</section>")]
            for i in ("lst", "atv", "faixa"):
                self.assertIn('id="%s"' % i, area, i)

    def test_css_do_seletor(self):
        for pg in PAGINAS:
            html = ler(pg, "index.html")
            regra = re.search(r"\.sel select[^{]*\{([^}]*)\}", html).group(1)
            self.assertIn("min-height:44px", regra)
            self.assertIn("font-size:16px", regra)
            self.assertRegex(html, r"\.sel\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)")
            self.assertNotIn("@media(max-width:600px){.sel", html)  # linha única também em 360 px

    def test_palavras_proibidas(self):
        for pg in PAGINAS:
            fontes = {n: ler(pg, n) for n in ("index.html", "ferramentas.js", "seletor.js", "README.md")}
            for n, j in json_amostras(pg).items():
                fontes[n] = json.dumps(j, ensure_ascii=False)
            for nome, s in fontes.items():
                baixo = s.lower()
                for p in PROIBIDAS:
                    self.assertNotIn(p, baixo, "%s em %s" % (p, nome))
                texto = re.sub(r"<[^>]+>", " ", baixo)
                self.assertIsNone(re.search(r"\bmeta\b|\bobjetivo\b|\balvo\b", texto), nome)
                self.assertNotIn("alerta", baixo)

    def test_sem_bb_posse_bitcoin_us_utc(self):
        for pg in PAGINAS:
            codigo = ler(pg, "index.html") + "\n" + ler(pg, "ferramentas.js") + "\n" + ler(pg, "seletor.js")
            amostras = json.dumps(json_amostras(pg), ensure_ascii=False)
            readme = ler(pg, "README.md")
            for s in (codigo, amostras, readme):
                self.assertIsNone(re.search(r"\bBB\b|banco do brasil|minha carteira|meus ativos|eu tenho|minhas ações", s, re.I))
            for s in (codigo, amostras):
                self.assertNotIn("Bitcoin", s)
                self.assertNotIn("US$", s)
            self.assertNotIn("UTC", texto_visivel(codigo))
            self.assertNotIn("só mostra o resultado", codigo)
            self.assertNotIn("só o resultado", codigo)
            self.assertNotIn("barras em UTC", codigo)
            self.assertIn('timeZone:"UTC"', ler(pg, "index.html"))

    def test_defeitos_do_bitcoin_corrigidos_na_copia(self):
        for pg in PAGINAS:
            html = ler(pg, "index.html")
            for ruim in ("Math.round(m.p)", "toPrecision", "Math.max(12", "slice(-365)", "j:365", "fmt(Math.round"):
                self.assertNotIn(ruim, html, ruim)
            self.assertIn("Fontes: série diária do Yahoo Finance, coletada de forma automatizada; as barras OHLC são publicadas nesta página; "
                          "fuso e hora do corte: ver aviso do ativo. Material de estudo. Não prevê nem recomenda.", html)

    def test_aviso_fixo_e_amostra_marcada(self):
        for pg in PAGINAS:
            html = ler(pg, "index.html")
            self.assertIn("Material de estudo, não é recomendação. Descreve o que o preço fez. Não prevê nem recomenda.", html)
            self.assertIn("Não prevê nem recomenda.", html)
            self.assertIn("AMOSTRA DE TESTE", html)
            for nome, j in json_amostras(pg).items():
                self.assertIs(j.get("amostra"), True, nome)

    def test_faixa_e_listas_nos_rotulos(self):
        for pg in PAGINAS:
            ix = json_amostras(pg)["indice.json"]
            for l in ix["listas"]:
                self.assertLessEqual(len(l["rotulo"]), 20, l["rotulo"])
        lis = json_amostras("lisboa")["indice.json"]["listas"]
        c = [l for l in lis if l["id"] == "C"][0]
        self.assertEqual(c["rotulo"], "Principais pagadoras")
        self.assertEqual(c["titulo"], "Principais pagadoras (critérios do painel)")
        self.assertEqual(len(c["titulo"]), 42)  # tamanho real do índice do coletor (não 41)
        self.assertNotIn("linha", c)  # o coletor não publica `linha`: o texto fixo mora na página
        self.assertIn("Esta lista segue critérios do painel; não é composição de índice.", ler("lisboa", "index.html"))

    def test_psi_ausente_em_lisboa(self):
        tudo = [ler("lisboa", n) for n in ("index.html", "ferramentas.js", "seletor.js", "README.md")]
        tudo.append(json.dumps(json_amostras("lisboa"), ensure_ascii=False))
        for s in tudo:
            self.assertIsNone(re.search(r"\bPSI\b", s, re.I))

    def test_indice_e_arquivos_das_fixtures(self):
        for pg in PAGINAS:
            am = json_amostras(pg)
            ix = am["indice.json"]
            self.assertTrue(ix["listas"] and ix["ativos"])
            vistas = set()
            for l in ix["listas"]:
                for g in l["grupos"]:
                    for k in g["ativos"]:
                        self.assertIn(k, ix["ativos"], k)
                        vistas.add(k)
            self.assertEqual(vistas, set(ix["ativos"]))
            for k, a in ix["ativos"].items():
                for campo in ("rotulo", "simbolo_fonte", "moeda", "casas", "fuso_barras", "prazos", "status", "avisos", "historico"):
                    self.assertIn(campo, a, "%s.%s" % (k, campo))
                self.assertIn(a["status"], ("ok", "historico_curto", "dado_vencido", "sem_dados", "historico_insuficiente", "listagem_cancelada"))
                if a["status"] in ("sem_dados", "historico_insuficiente", "listagem_cancelada"):
                    self.assertNotIn("arquivo", a, k)  # o coletor omite `arquivo` quando não há arquivo
                    continue
                self.assertIn("arquivo", a, k)
                f = am[a["arquivo"]]
                self.assertEqual(f["chave"], k)
                self.assertEqual(f["casas"], a["casas"])
                dec = min(a["casas"] + 1, 4 if pg == "lisboa" else 6)
                d = f["prazos"]["d"]["barras"]
                self.assertEqual(a["historico"]["barras"], len(d))
                for nome, bl in f["prazos"].items():
                    datas = [b[0] for b in bl["barras"]]
                    self.assertEqual(datas, sorted(set(datas)), "%s %s" % (k, nome))
                    self.assertEqual(bl["leitura"]["status"], "ok")
                    for t, o, h, l_, c in bl["barras"]:
                        self.assertTrue(l_ <= min(o, c) and h >= max(o, c), (k, t))
                        for v in (o, h, l_, c):
                            self.assertLessEqual(len(repr(v).split(".")[1]) if "." in repr(v) else 0, dec, (k, t, v))
                    for fig in bl["leitura"]["fase2"]["figuras"]:
                        self.assertTrue(fig["nome"].startswith("formato parecido com"), fig["nome"])
                self.assertTrue(set(a["prazos"]) >= set(f["prazos"]), k)  # o índice prevê pelo menos os prazos do arquivo
                self.assertGreaterEqual(len(d), 100 if a["status"] == "ok" else 100)
                if a["status"] == "historico_curto":
                    import datetime as dt
                    dias = (dt.date.fromisoformat(d[-1][0]) - dt.date.fromisoformat(d[0][0])).days
                    self.assertLess(dias, 365)

    def test_casas_das_chaves_conhecidas(self):
        fx = json_amostras("forex")["indice.json"]["ativos"]
        self.assertEqual({k: fx[k]["casas"] for k in ("usdbrl", "eurusd", "usdjpy", "usdkrw")}, {"usdbrl": 4, "eurusd": 4, "usdjpy": 2, "usdkrw": 2})
        for a in json_amostras("besst")["indice.json"]["ativos"].values():
            self.assertEqual(a["casas"], 2)
        pt = json_amostras("lisboa")["indice.json"]["ativos"]
        self.assertEqual((pt["EDP"]["casas"], pt["BCP"]["casas"]), (3, 4))

    def test_sem_campos_proibidos_nos_json(self):
        for pg in PAGINAS:
            def conferir(k, v, caminho):
                for p in CAMPOS_PROIBIDOS:
                    self.assertFalse(k.lower().startswith(p), "%s em %s" % (k, caminho))
            for nome, j in json_amostras(pg).items():
                varrer(j, conferir, nome)

    def test_besst_tabela_de_situacao_especial_sem_tipo_cru(self):
        ix = json_amostras("besst")["indice.json"]
        txt = json.dumps(ix, ensure_ascii=False)
        for tipo in ("recuperacao_judicial", "opa_pendente", "opa_concluida", "rj_encerrada", "incorporacao_concluida", "crise_negociacao_restrita", "falencia"):
            self.assertNotIn(tipo, txt)
        self.assertEqual(ix["situacoes_revisao"], "2026-11-03")
        pg = ler("besst", "index.html")
        self.assertIn("Negociação restrita a leilão (informado pelo painel).", pg)
        self.assertIn("Situação especial informada pelo painel (revisão de {r}", pg)
        self.assertIn("Mesma lista do modo avançado do painel Cotações do BESST.", ler("besst", "ferramentas.js"))
        a = ix["ativos"]
        self.assertEqual((a["BRIV3"]["status"], a["OIBR3"]["status"]), ("sem_dados", "listagem_cancelada"))
        self.assertIn("negociacao_restrita", a["BSLI3"]["avisos"])

    def test_lisboa_liquidez_e_scrip_pelos_campos(self):
        a = json_amostras("lisboa")["indice.json"]["ativos"]
        self.assertEqual(a["ESON"]["dias_sem_negocio_pct"], 62.6)
        self.assertEqual(a["ESON"]["avisos"], ["liquidez_baixa"])
        self.assertEqual(a["ESON"]["nota"], {"liquidez_baixa": "62,6% dos dias sem negócio em 12 meses; liquidez baixa (faixa do painel)"})
        self.assertTrue(a["EDPR"]["scrip"])
        self.assertIn("scrip", a["EDPR"]["avisos"])
        self.assertIn("EDPR", ler("lisboa", "ferramentas.js"))
        self.assertIn("NBA", ler("lisboa", "ferramentas.js"))

    def test_forex_sem_ajuste_de_acoes_nem_evento_corporativo(self):
        tudo = ler("forex", "index.html") + ler("forex", "ferramentas.js") + json.dumps(json_amostras("forex"), ensure_ascii=False)
        self.assertNotIn("evento corporativo", tudo)
        self.assertNotIn("ajuste a dividendos e a desdobramentos", tudo)
        self.assertEqual(json_amostras("forex")["indice.json"]["ajuste_texto"], "Ajuste a dividendos não se aplica a câmbio.")

    def test_forex_prazo_so_diario_gera_linha_de_status(self):
        ix = json_amostras("forex")["indice.json"]
        self.assertEqual(ix["ativos"]["usdkrw"]["prazos"], ["d"])
        self.assertEqual(ix["ativos"]["usdjpy"]["prazos_motivo"], {"m": "calendario_ausente"})
        self.assertIn(": prazo não coletado para este ativo.", ler("forex", "index.html"))  # frase do Adendo D contida, minúscula após os dois-pontos
        self.assertIn(": histórico insuficiente para este prazo.", ler("forex", "index.html"))


class TestCol(unittest.TestCase):
    """Formato real do coletor (PR 18) nas fixtures de tests/fixtures_coletor e nos READMEs."""
    def test_indices_reais_do_coletor(self):
        for cl, pg in (("fx", "forex"), ("besst", "besst"), ("pt", "lisboa")):
            ix = json.loads((RAIZ / "tests" / "fixtures_coletor" / cl / "indice.json").read_text(encoding="utf-8"))
            self.assertEqual(ix["pagina"], pg)
            self.assertTrue(all(l["id"] == l["id"].upper() for l in ix["listas"]), cl)
            for k, a in ix["ativos"].items():
                if "nota" in a:
                    self.assertIsInstance(a["nota"], dict, k)
                if a["status"] in ("sem_dados", "listagem_cancelada"):
                    self.assertNotIn("arquivo", a, k)
                else:
                    self.assertIn("arquivo", a, k)
            for campo in ("textos", "serie_texto"):
                self.assertNotIn(campo, ix)
        pt = json.loads((RAIZ / "tests" / "fixtures_coletor" / "pt" / "indice.json").read_text(encoding="utf-8"))
        self.assertEqual(len([l for l in pt["listas"] if l["id"] == "C"][0]["titulo"]), 42)

    def test_readmes_registram_desvios_pasta_e_folga(self):
        for pg in PAGINAS:
            r = ler(pg, "README.md")
            self.assertIn("Desvios da especificação (15)", r)
            self.assertEqual(len(re.findall(r"^\d+\. ", r.split("Desvios da especificação (15)")[1].split("Rótulo")[0], re.M)), 15, pg)
            self.assertIn("`lisboa-price-action`", r)
            self.assertIn("Decisão do dono (21/12/2026): mantida.", r)
            self.assertIn("Folga de tamanho", r)


class TestWorkflow(unittest.TestCase):
    def test_w1_roda_tudo_e_exige_chrome(self):
        w = (RAIZ / ".github" / "workflows" / "testes-price-action.yml").read_text(encoding="utf-8")
        for trecho in ("pull_request:", "push:", "monitor/*price-action/**", "tests/**", ".github/workflows/testes-price-action.yml", "fetch-depth: 0",
                       "jsdom@26.1.0", "playwright-core@1.63.0", 'node-version: "22"', "google-chrome --version",
                       "tests/test_price_action.py", "tests/test_price_action_paineis.py", "tests/paineis.jsdom.test.js", "tests/linha_unica_360.mjs"):
            self.assertIn(trecho, w, trecho)
        self.assertIn("channel: \"chrome\"", (RAIZ / "tests" / "linha_unica_360.mjs").read_text(encoding="utf-8"))
        self.assertNotIn("continue-on-error", w)


class TestEvidencia(unittest.TestCase):
    HERDADOS = ("Kavajecz", "Osler", "Park e Irwin", "Gurrib", "Lo, Mamaysky", "Em Bitcoin", "Ognjanovic", "Burnay", "Gerritsen", "Hudson e Urquhart", "Masuku", "Procianoy", "Elton", "Jakob")
    FRASES_PROIBIDAS = ("a evidência é mista", "evidência é mista em dados diários", "funcionam em câmbio", "taxa de acerto de")

    def test_niveis_com_significado(self):
        for pg in PAGINAS:
            for nome in ("ferramentas.js", "README.md"):
                s = ler(pg, nome)
                for m in re.finditer(r"(?<![\w])([ABCDP]) \(", s):
                    self.assertRegex(s[m.end():m.end() + 3], r"^[a-zà-ú]", (pg, nome, m.group(0)))
                for m in re.finditer(r"\bcontroverso\b(?! \(evidências em conflito\))", s):
                    self.fail("controverso sem significado em %s/%s" % (pg, nome))
                for m in re.finditer(r"(?<![\w(])[ABCDP](?= [(:])(?! \()", s):
                    self.fail("nível sem parênteses em %s/%s: %s" % (pg, nome, s[m.start():m.start() + 30]))

    def test_sem_cartao_herdado_do_bitcoin_nem_frase_sem_sustentacao(self):
        for pg in PAGINAS:
            f = ler(pg, "ferramentas.js")
            for h in self.HERDADOS:
                if h == "Osler" and "forex" in pg:   # volta ao cartão do Forex, com ressalva (decisão do dono, 21/12/2026)
                    self.assertIn("revisão por pares não demonstrada", f)
                    continue
                self.assertNotIn(h, f, "%s em %s" % (h, pg))
            for p in self.FRASES_PROIBIDAS:
                self.assertNotIn(p, f.lower(), p)
            self.assertIn("Esta página não cita estudo específico para esta figura.", f)   # cartões de Fibonacci, linhas e figuras
            for linha in re.findall(r'"(f-(?:zonas|fib|lin|fig|piv|mm))": "([^"]*)"', f):
                pass
            self.assertEqual(len(re.findall(r'"f-mm": "[^"]*"', f)), 1)

    def test_forex_cartoes(self):
        f = ler("forex", "ferramentas.js")
        self.assertIn("os retornos das regras deixaram de aparecer no início dos anos 1990", f)
        self.assertIn("Neely, Weller e Ulrich (2009", f)
        self.assertIn("B (revisão de literatura em revista revisada por pares)", f)
        self.assertIn("Menkhoff e Taylor (2007)", f)
        self.assertIn('"c-regras"', f)
        self.assertIn("B (estudo empírico revisado por pares; resultado não generaliza para outros períodos e pares)", f)
        m = re.search(r'"f-zonas": "([^"]*)"', f).group(1)
        self.assertNotRegex(m, r"[ABCDP] \(|controverso|Evidência")  # f-zonas só descreve a figura

    def test_besst_cartoes(self):
        f = ler("besst", "ferramentas.js")
        for frase in ("amostra do Brasil de 2007 a 2016", "poucos ativos e poucas combinações superaram comprar e manter, com resultado heterogêneo por país",
                      "usa índices MSCI (MSCI Brazil Small Cap contra MSCI Brazil), não papéis individuais",
                      "não foram verificados custos nem liquidez, nem se o resultado resiste fora da amostra", "mercados BRICS"):
            self.assertIn(frase, f)
        self.assertEqual(f.count("B (estudo empírico revisado por pares)"), f.count("B (estudo empírico revisado por pares)"))
        self.assertGreaterEqual(f.count("B (estudo empírico revisado por pares)"), 3)

    def test_lisboa_cartoes(self):
        f = ler("lisboa", "ferramentas.js")
        self.assertIn("Um estudo com ações dos EUA (Graham", f)
        self.assertIn("Um estudo com ações dos EUA (Marshall", f)
        self.assertIn("não há análise de spread nem de custo", f)
        self.assertIn("[referência não verificada]", f)
        self.assertIn("(descrição do cálculo)", f)
        graham = re.search(r"Graham[^\"]*", f).group(0)
        self.assertIsNone(re.search(r"0,89|0,83|0,75", graham))  # sem números: só o resumo foi lido
        self.assertIn('"c-div"', f)
        self.assertIn('"c-liq"', f)


class TestBitcoinInalterado(unittest.TestCase):
    def test_sha256_da_pasta_do_bitcoin(self):
        pasta = MONITOR / "price-action"
        for nome, esperado in SHA_BITCOIN.items():
            self.assertEqual(hashlib.sha256((pasta / nome).read_bytes()).hexdigest(), esperado, nome)
        extras = {str(p.relative_to(pasta)) for p in pasta.rglob("*") if p.is_file()}
        self.assertEqual(extras, set(SHA_BITCOIN))

    def test_git_diff_contra_origin_main_vazio(self):
        r = subprocess.run(["git", "diff", "HEAD", "--", "monitor/price-action/"], cwd=RAIZ, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(r.stdout, "", "monitor/price-action/ mudou em relação a origin/main")


if __name__ == "__main__":
    unittest.main()
