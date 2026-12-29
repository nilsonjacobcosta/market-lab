"""Testes e critérios de aceite do Monitor Portugal (J1 dados, J2 comunicação, J3 engenharia).

Rodam no workflow ANTES de qualquer publicação; se falharem, nada é publicado.
"""
import csv
import importlib.util
import json
import re
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("pt", RAIZ / "scripts/portugal/painel_pt.py")
pt = importlib.util.module_from_spec(spec); spec.loader.exec_module(pt)

UNIVERSO = json.loads((RAIZ / "dados/portugal/universo.json").read_text(encoding="utf-8"))
PARAMS = json.loads((RAIZ / "dados/portugal/parametros.json").read_text(encoding="utf-8"))
EVENTOS = pt.ler_proventos()
PROIBIDAS = re.compile(r"\b(compre|venda já|recomendamos|recomenda-se a compra|recomendação de compra|oportunidade imperdível|top pick)\b", re.I)


def soma(papel, ano):
    return round(sum(e["valor_bruto"] for e in EVENTOS if e["papel"] == papel and e["data_pagamento"][:4] == str(ano)), 6)


class J1Cadastro(unittest.TestCase):
    def test_linhas_validas(self):
        papeis = {p["papel"] for p in UNIVERSO["papeis"]}
        for e in EVENTOS:
            with self.subTest(e=e["papel"] + e["data_pagamento"]):
                self.assertIn(e["papel"], papeis)
                datetime.strptime(e["data_pagamento"], "%Y-%m-%d")
                self.assertGreater(e["valor_bruto"], 0)
                self.assertIn(e["tipo"], {"dinheiro", "scrip", "especie", "capital"})
                self.assertIn(e["estado"], {"oficial", "coincide", "a_conferir"})
                if e["estado"] == "oficial":
                    self.assertTrue(e["fonte_url"].startswith("https://"), "linha oficial sem link")

    def test_sem_duplicados(self):
        chaves = [(e["papel"], e["data_pagamento"], e["valor_bruto"]) for e in EVENTOS]
        self.assertEqual(len(chaves), len(set(chaves)))

    def test_valores_conferidos_em_fontes_oficiais(self):
        # Somas por ano de pagamento conferidas na fase 0 (docs/monitor-portugal/).
        casos = {("GALP", 2022): 0.51, ("GALP", 2024): 0.55, ("BCP", 2025): 0.03, ("BCP", 2023): 0.0,
                 ("RENE", 2022): 0.218, ("RENE", 2025): 0.157, ("COR", 2024): 0.29, ("NVG", 2025): 0.24606,
                 ("EDPR", 2023): 0.265, ("CTT", 2022): 0.12, ("JMT", 2025): 0.59, ("EDP", 2025): 0.20,
                 ("NOS", 2023): 0.43, ("SEM", 2022): 1.764, ("IBS", 2023): 0.70, ("EGL", 2025): 0.1497}
        for (p, a), v in casos.items():
            with self.subTest(p=p, a=a):
                self.assertAlmostEqual(soma(p, a), v, places=5)

    def test_cobertura_oficial_minima(self):
        janela = [e for e in EVENTOS if "2021" <= e["data_pagamento"][:4] <= "2025"]
        pct = sum(1 for e in janela if e["estado"] in ("oficial", "coincide")) / len(janela)
        self.assertGreaterEqual(pct, 0.90, f"só {pct:.0%} dos eventos 2021–2025 conferidos")


class J3Calendario(unittest.TestCase):
    def test_pascoa(self):
        self.assertEqual(pt._pascoa(2025), date(2025, 4, 20))
        self.assertEqual(pt._pascoa(2026), date(2026, 4, 5))
        self.assertEqual(pt._pascoa(2027), date(2027, 3, 28))

    def test_feriados(self):
        f = pt.feriados_euronext(2026)
        self.assertIn(date(2026, 4, 3), f)   # Sexta-feira Santa
        self.assertIn(date(2026, 4, 6), f)   # Segunda-feira de Páscoa
        self.assertIn(date(2026, 12, 26), f)

    def test_fecho_esperado(self):
        # Quarta 04/11/2026 10:00 UTC (inverno, Lisboa = UTC): fecho esperado é o de terça.
        self.assertEqual(pt.ultimo_fecho_esperado(datetime(2026, 11, 4, 10, 0, tzinfo=timezone.utc)), date(2026, 11, 3))
        # Mesma quarta às 19:00 UTC: já espera o fecho do dia.
        self.assertEqual(pt.ultimo_fecho_esperado(datetime(2026, 11, 4, 19, 0, tzinfo=timezone.utc)), date(2026, 11, 4))
        # Segunda de Páscoa 2026 às 20:00 UTC: último fecho foi quinta 02/04.
        self.assertEqual(pt.ultimo_fecho_esperado(datetime(2026, 4, 6, 20, 0, tzinfo=timezone.utc)), date(2026, 4, 2))


class Calculo(unittest.TestCase):
    def _brutos(self, preco=5.0):
        hoje = datetime(2026, 11, 4, 19, tzinfo=timezone.utc)
        serie = [[(hoje.date() - timedelta(days=i)).isoformat(), preco, 100000] for i in range(370, -1, -1)]
        return hoje, {"precos": {p["papel"]: {"serie": serie, "precos_mes": {}, "divs_fonte": []} for p in UNIVERSO["papeis"]},
                      "taxa_bce": {"obs": [["2026-%02d" % m, 3.0] for m in range(1, 13)], "lida_em": "2026-11-04"}}

    def test_teto_e_status(self):
        agora, brutos = self._brutos(preco=5.0)
        r = pt.calcular(UNIVERSO, PARAMS, EVENTOS, brutos, agora)
        self.assertEqual(r["anos"], ["2021", "2022", "2023", "2024", "2025"])
        self.assertAlmostEqual(r["taxa"]["taxa_exigida_pct"], 6.0)
        edp = next(l for l in r["linhas"] if l["papel"] == "EDP")
        self.assertAlmostEqual(edp["dpa_medio"], (0.19 + 0.19 + 0.19 + 0.195 + 0.20) / 5, places=6)
        self.assertAlmostEqual(edp["teto"], round(edp["dpa_medio"] / 0.06, 4))
        self.assertEqual(edp["status"], "acima")  # 3,22 € de teto < 5 € de preço
        tdsa = next(l for l in r["linhas"] if l["papel"] == "TDSA")
        self.assertEqual(tdsa["status"], "sem_proventos")
        self.assertIsNone(tdsa["teto"])

    def test_especie_nao_conta(self):
        agora, brutos = self._brutos()
        r = pt.calcular(UNIVERSO, PARAMS, EVENTOS, brutos, agora)
        altr = next(l for l in r["linhas"] if l["papel"] == "ALTR")
        self.assertAlmostEqual(altr["proventos_por_ano"]["2021"], 0.25)
        self.assertIn("especie", [a["codigo"] for a in altr["alertas"]])

    def test_taxa_minima(self):
        agora, brutos = self._brutos()
        brutos["taxa_bce"]["obs"] = [["2026-%02d" % m, 1.0] for m in range(1, 13)]
        r = pt.calcular(UNIVERSO, PARAMS, EVENTOS, brutos, agora)
        self.assertAlmostEqual(r["taxa"]["taxa_exigida_pct"], PARAMS["taxa_minima_pct"])

    def test_evento_nao_cadastrado_gera_alerta(self):
        agora, brutos = self._brutos()
        brutos["precos"]["TDSA"]["divs_fonte"] = [["2024-05-10", 0.05]]
        r = pt.calcular(UNIVERSO, PARAMS, EVENTOS, brutos, agora)
        tdsa = next(l for l in r["linhas"] if l["papel"] == "TDSA")
        self.assertIn("evento_nao_cadastrado", [a["codigo"] for a in tdsa["alertas"]])

    def test_falta_de_preco_nao_derruba(self):
        agora, brutos = self._brutos()
        del brutos["precos"]["BCP"]
        r = pt.calcular(UNIVERSO, PARAMS, EVENTOS, brutos, agora)
        self.assertEqual(next(l for l in r["linhas"] if l["papel"] == "BCP")["status"], "sem_preco")


class SemRecuo(unittest.TestCase):
    """Uma coleta com série mais antiga não pode apagar um fecho já guardado."""

    def _p(self, ultimo):
        return {"serie": [["2026-12-17", 1.0, 10], [ultimo, 1.1, 10]]}

    def test_mantem_guardado_se_novo_for_mais_antigo(self):
        novos = {"A": self._p("2026-12-18"), "B": self._p("2026-12-18")}
        ant = {"A": self._p("2026-12-21"), "B": self._p("2026-12-18")}
        res, mantidos = pt.sem_recuo(novos, ant)
        self.assertEqual(res["A"]["serie"][-1][0], "2026-12-21")
        self.assertEqual(mantidos, ["A"])
        self.assertEqual(res["B"], novos["B"])

    def test_aceita_novo_igual_ou_mais_recente(self):
        novos = {"A": self._p("2026-12-21")}
        res, mantidos = pt.sem_recuo(novos, {"A": self._p("2026-12-18")})
        self.assertEqual(res["A"]["serie"][-1][0], "2026-12-21")
        self.assertEqual(mantidos, [])

    def test_sem_dado_anterior_ou_novo(self):
        res, mantidos = pt.sem_recuo({"A": self._p("2026-12-18")}, None)
        self.assertEqual(mantidos, [])
        res, mantidos = pt.sem_recuo({}, {"A": self._p("2026-12-21")})
        self.assertEqual(res, {})


class Grupos(unittest.TestCase):
    def test_trinta_papeis_dezasseis_no_nucleo(self):
        papeis = UNIVERSO["papeis"]
        self.assertEqual(len(papeis), 30)
        self.assertEqual(sum(1 for p in papeis if p["grupo"] == "nucleo"), 16)
        self.assertEqual(len({p["isin"] for p in papeis}), 30, "ISIN repetido")

    def test_observacao_entra_com_cadastro_pendente(self):
        for p in UNIVERSO["papeis"]:
            if p["grupo"] == "observacao":
                with self.subTest(p=p["papel"]):
                    self.assertIn(p["cadastro_proventos"], ("pendente", "completo"))
                    if p["cadastro_proventos"] == "completo":  # só com proventos conferidos no cadastro oficial
                        n = sum(1 for e in EVENTOS if e["papel"] == p["papel"] and e["estado"] in ("oficial", "coincide"))
                        self.assertGreaterEqual(n, 1, "cadastro completo sem proventos conferidos")
            else:
                self.assertEqual(p.get("cadastro_proventos", "completo"), "completo")

    def test_faixas_de_liquidez(self):
        self.assertEqual(pt.faixa_liquidez(100000, UNIVERSO), "alta")
        self.assertEqual(pt.faixa_liquidez(99999, UNIVERSO), "media")
        self.assertEqual(pt.faixa_liquidez(25000, UNIVERSO), "media")
        self.assertEqual(pt.faixa_liquidez(24999, UNIVERSO), "baixa")
        self.assertIsNone(pt.faixa_liquidez(None, UNIVERSO))

    def test_regra_de_entrada_e_saida_do_nucleo(self):
        # entra com 100 mil
        self.assertEqual(pt.regra_grupo("observacao", 100000, 90000, UNIVERSO), "nucleo")
        # sai só com duas revisões abaixo de 80 mil
        self.assertEqual(pt.regra_grupo("nucleo", 70000, 75000, UNIVERSO), "observacao")
        self.assertEqual(pt.regra_grupo("nucleo", 70000, 95000, UNIVERSO), "nucleo")  # só uma revisão
        self.assertEqual(pt.regra_grupo("nucleo", 85000, 70000, UNIVERSO), "nucleo")  # recuperou
        self.assertEqual(pt.regra_grupo("nucleo", 70000, None, UNIVERSO), "nucleo")  # primeira revisão

    def test_observacao_sem_cadastro_nao_tem_teto(self):
        hoje = datetime(2026, 11, 4, 19, tzinfo=timezone.utc)
        serie = [[(hoje.date() - timedelta(days=i)).isoformat(), 5.0, 100000] for i in range(370, -1, -1)]
        brutos = {"precos": {"PHR": {"serie": serie, "precos_mes": {}, "divs_fonte": []}},
                  "taxa_bce": {"obs": [["2026-%02d" % m, 3.0] for m in range(1, 13)]}}
        uni = dict(UNIVERSO, papeis=[dict(p, grupo="observacao", cadastro_proventos="pendente") for p in UNIVERSO["papeis"] if p["papel"] == "PHR"])
        r = pt.calcular(uni, PARAMS, [], brutos, hoje)
        l = r["linhas"][0]
        self.assertEqual(l["status"], "em_cadastro")
        self.assertIsNone(l["teto"])
        self.assertIsNone(l["margem_pct"])
        self.assertIn("cadastro_pendente", [a["codigo"] for a in l["alertas"]])
        self.assertIn("fora_nucleo", [a["codigo"] for a in l["alertas"]])


class Selos(unittest.TestCase):
    """Critérios da Skill Dividend Growth Global aplicados a Lisboa."""
    PAR = json.loads((RAIZ / "dados/portugal/dgi_parametros.json").read_text(encoding="utf-8"))

    def linha(self, papel="XYZ", **k):
        anos = [str(a) for a in range(2021, 2026)]
        d = {"papel": papel, "preco": 10.0, "cadastro_completo": True, "proventos_por_ano": {a: 0.5 for a in anos},
             "estado_por_ano": {a: ["oficial"] for a in anos}, "qualidade": {}}
        d.update(k); return d

    def fonte(self, v=0.4):
        return {"precos_mes": {"2015-01": 10}, "divs_fonte": [[f"{a}-05-01", v] for a in range(2015, 2026)]}

    def test_todos_os_papeis_tem_setor(self):
        self.assertEqual(set(self.PAR["setores"]), {p["papel"] for p in UNIVERSO["papeis"]})

    def test_serie_usa_cadastro_desde_2021_e_marca_divergencia(self):
        s = pt.selos_pt.serie_dividendos(self.linha(), self.fonte(), self.PAR)
        self.assertEqual(list(s)[0], "2015")
        self.assertEqual((s["2020"]["valor"], s["2020"]["fonte"]), (0.4, "cotacoes"))
        self.assertEqual((s["2021"]["valor"], s["2021"]["fonte"], s["2021"]["valor_cotacoes"]), (0.5, "cadastro", 0.4))

    def test_extraordinario_fica_de_fora(self):
        s = pt.selos_pt.serie_dividendos(self.linha("NOS"), self.fonte(), self.PAR)
        self.assertAlmostEqual(s["2023"]["valor"], 0.5 - 0.152)

    def test_sem_contas_e_dados_insuficientes(self):
        r = pt.selos_pt.avaliar(self.linha(), self.fonte(), [], self.PAR, "2026-12-29")
        self.assertEqual(r["selo"], "DADOS INSUFICIENTES")

    def test_sem_dividendo_no_ultimo_ano_e_risco(self):
        l = self.linha(proventos_por_ano={str(a): 0.0 for a in range(2021, 2026)})
        r = pt.selos_pt.avaliar(l, {"precos_mes": {"2015-01": 1}, "divs_fonte": []}, [], self.PAR, "2026-12-29")
        self.assertEqual(r["selo"], "RISCO DE CORTE")

    def test_cobertura_ciclico_usa_media_e_fcf_negativo_nao_cobre(self):
        cx = [{"ano": 2021 + i, "fcf": 100, "div_pagos": 40 + 10 * i} for i in range(5)]
        self.assertEqual(pt.selos_pt.cobertura("ciclico", cx, {}), 60.0)
        self.assertEqual(pt.selos_pt.cobertura("geral", cx, {}), 80.0)
        self.assertEqual(pt.selos_pt.cobertura("geral", [{"ano": 2025, "fcf": -1, "div_pagos": 5}], {}), "nao_coberto")


class J2Pagina(unittest.TestCase):
    def test_pagina_tem_avisos_e_nao_tem_linguagem_de_compra(self):
        html = (RAIZ / "portugal/monitor/index.html").read_text(encoding="utf-8")
        self.assertIn("não é recomendação de investimento", html)
        for termo in ("Metodologia", "Fontes", "Riscos", "Autor", "Histórico de mudanças"):
            self.assertIn(termo, html)
        self.assertIsNone(PROIBIDAS.search(html))


class Aceite(unittest.TestCase):
    """Só roda se o painel.json existir (no workflow, depois da coleta)."""
    def setUp(self):
        arq = RAIZ / "dados/portugal/painel.json"
        if not arq.exists():
            self.skipTest("painel.json ainda não gerado")
        self.p = json.loads(arq.read_text(encoding="utf-8"))

    def test_estrutura(self):
        self.assertIn("não é recomendação de investimento", self.p["aviso"])
        self.assertEqual(len(self.p["linhas"]), len(UNIVERSO["papeis"]))
        self.assertGreaterEqual(self.p["taxa"]["taxa_exigida_pct"], PARAMS["taxa_minima_pct"])

    def test_cobertura_de_precos(self):
        # Exigência sobre o núcleo. Em observação, cotação em falta mostra "Sem cotação" e não bloqueia a publicação.
        nucleo = [l for l in self.p["linhas"] if l.get("grupo", "nucleo") == "nucleo"]
        com = sum(1 for l in nucleo if l["preco"])
        self.assertGreaterEqual(com, len(nucleo) - 1, "mais de um papel do núcleo sem preço")

    def test_coerencia(self):
        for l in self.p["linhas"]:
            with self.subTest(p=l["papel"]):
                if l["status"].startswith("abaixo"):
                    self.assertTrue(l["teto"] and l["preco"] and l["preco"] <= l["teto"])
                if l["status"] == "acima":
                    self.assertTrue(l["preco"] > l["teto"])
                if l["preco"]:
                    self.assertGreater(l["preco"], 0)


spec_f = importlib.util.spec_from_file_location("fe", RAIZ / "scripts/portugal/fundamentos_esef.py")
fe = importlib.util.module_from_spec(spec_f); spec_f.loader.exec_module(fe)


class Fundamentos(unittest.TestCase):
    D = "2025-01-01T00:00:00/2026-01-01T00:00:00"; I = "2026-01-01T00:00:00"; I0 = "2025-01-01T00:00:00"

    def f(self, c, p, v, u="iso4217:EUR", **x):
        return {"value": str(v), "dimensions": {"concept": c, "entity": "lei:X", "period": p, "unit": u, **x}}

    def test_le_factos_e_ignora_dimensoes(self):
        doc = {"facts": {str(i): x for i, x in enumerate([
            self.f("ifrs-full:ProfitLossAttributableToOwnersOfParent", self.D, 100),
            self.f("ifrs-full:ProfitLossAttributableToOwnersOfParent", self.D, 999, **{"ifrs-full:SegmentsAxis": "x"}),
            self.f("ifrs-full:EquityAttributableToOwnersOfParent", self.I, 1100),
            self.f("ifrs-full:EquityAttributableToOwnersOfParent", self.I0, 900)])}}
        d = fe.extrair(fe.indexar(doc), 2025)
        self.assertEqual((d["ll"], d["pl"], d["pl_ini"]), (100.0, 1100.0, 900.0))

    def test_regra_da_nota_igual_ao_besst(self):
        # verde + verde + amarelo = 2,5 pontos de 3 -> nota 3 (arredondamento ,5 sobe), como no Monitor BESST
        m = {"ll": 1, "roe": 15, "payout": 50, "div_liq_ebitda": 3.5}
        sem, n = fe.nota("Energia", m, [])
        self.assertEqual(n, 3)
        m = {"ll": -1, "roe": 15, "payout": 50, "div_liq_ebitda": 1}
        self.assertEqual(fe.nota("Energia", m, [])[1], 0)  # prejuízo -> 0

    def test_banco_sem_divida_ebitda(self):
        d = {"ll": 100, "ll_total": 100, "ir": 1, "pl": 1000, "pl_ini": 1000, "lpa": 0.1, "op": 200, "lai": 150, "desp_fin": 1,
             "rec_fin": 1, "fin_liq": None, "da": 10, "ebitda": None, "caixa": 5, "emprestimos": None, "locacoes": None,
             "div_pagos": None, "_ext_divida": []}
        m = fe.metricas("BCP", "Banca", d, None, 2025, datetime(2026, 11, 4, tzinfo=timezone.utc))
        self.assertNotIn("div_liq_ebitda", m)
        self.assertEqual(m["regra"], "Bancos")


class Controlo(unittest.TestCase):
    def test_cadastro_completo_e_com_fonte(self):
        c = json.loads((RAIZ / "dados/portugal/controlo.json").read_text(encoding="utf-8"))
        papeis = {p["papel"] for p in UNIVERSO["papeis"]}
        self.assertEqual({e["papel"] for e in c["empresas"]}, papeis)
        for e in c["empresas"]:
            with self.subTest(p=e["papel"]):
                self.assertIn(e["categoria"], {"estatal", "estatal_estrangeira", "participacao_estatal_relevante", "privada"})
                self.assertIn(e["estrutura"], {"controlo_maioritario", "acionista_de_referencia", "acionistas_de_referencia", "disperso", "disperso_familiar"})
                self.assertTrue(e["fonte"].startswith("https://"))
                self.assertIn(e["confianca"], {"alta", "media", "baixa"})
                self.assertTrue(e["controlador"] and e["nota"])


class Perfil(unittest.TestCase):
    def l(self, **k):
        d = {"cadastro_completo": True, "proventos_por_ano": {"2021": .1, "2022": .12, "2023": .12, "2024": .13, "2025": .15}, "qualidade": {}}
        d.update(k); return d

    def anos(self, lucro, roic, dl=-5.0):
        return {"anos": [{"ano": 2020 + i, "lucro": lucro, "roic": roic, "dl_ebitda": None, "divida_liquida": dl} for i in range(6)]}

    def test_atende_tudo_automatico(self):
        r = pt.montar_perfil(self.l(), self.anos(10.0, 15.0))
        est = {c["id"]: c["estado"] for c in r["criterios"]}
        self.assertEqual((est["lucros"], est["dividendos"], est["divida"], est["roic"], est["vantagem"]), ("sim", "sim", "sim", "sim", "nd"))
        self.assertEqual((r["atendidos"], r["avaliaveis"]), (4, 4))

    def test_prejuizo_e_corte_reprovam(self):
        pa = {"2021": .2, "2022": .1, "2023": .1, "2024": .1, "2025": .1}
        r = pt.montar_perfil(self.l(proventos_por_ano=pa), self.anos(-1.0, 3.0, dl=50.0))
        est = {c["id"]: c["estado"] for c in r["criterios"]}
        self.assertEqual((est["lucros"], est["dividendos"], est["roic"]), ("nao", "nao", "nao"))

    def test_pico_extraordinario_nao_reprova_mas_corte_sim(self):
        pico = {"2021": .29, "2022": .79, "2023": .55, "2024": .65, "2025": .59}
        est = {c["id"]: c["estado"] for c in pt.montar_perfil(self.l(proventos_por_ano=pico), self.anos(5.0, 12.0))["criterios"]}
        self.assertEqual(est["dividendos"], "sim")
        corte = {"2021": .2, "2022": .2, "2023": .2, "2024": .1, "2025": .1}
        est = {c["id"]: c["estado"] for c in pt.montar_perfil(self.l(proventos_por_ano=corte), self.anos(5.0, 12.0))["criterios"]}
        self.assertEqual(est["dividendos"], "nao")

    def test_sem_cadastro_ou_banco_nao_inventa(self):
        r = pt.montar_perfil(self.l(cadastro_completo=False, qualidade={"regra": "Bancos"}), self.anos(5.0, None))
        est = {c["id"]: c["estado"] for c in r["criterios"]}
        self.assertEqual((est["dividendos"], est["divida"], est["roic"]), ("nd", "nd", "nd"))

    def test_sem_series_e_nd(self):
        r = pt.montar_perfil(self.l(), None)
        self.assertEqual(r["criterios"][0]["estado"], "nd")


if __name__ == "__main__":
    unittest.main()
