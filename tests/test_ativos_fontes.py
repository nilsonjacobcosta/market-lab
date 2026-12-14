"""Fontes do Painel de ativos. Sem rede: amostras pequenas no formato de cada fonte.

Japão e ChinaBond: formato lido da fonte em 12/2026. Demais: formato documentado (ver
scripts/ativos/fontes_oficiais.py); a sonda no GitHub Actions confirma na prática."""
import datetime as dt
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts" / "ativos"))
import catalogo  # noqa: E402
import coletar_ativos as col  # noqa: E402
import fontes_oficiais as fo  # noqa: E402

HOJE = dt.date(2026, 12, 14)
AGORA = dt.datetime(2026, 12, 14, 18, 0, tzinfo=dt.timezone.utc)

MOF = ("Interest Rate (December 2026),,,,(Unit : %)\r\nDate,1Y,2Y,10Y,40Y\r\n"
       "2026/12/9,1.687,1.822,2.694,4.006\r\n2026/12/10,1.697,1.823,2.681,4.006\r\n,,,,\r\n"
       "  �If you cannot download the latest csv data, please clear the cache.,,,,\r\n")
TESOURO = 'Date,"1 Mo","2 Yr","10 Yr"\n12/11/2026,4.0,4.50,4.90\n12/10/2026,4.0,4.40,4.88\n'
BOE = "DATE,IUDMNPY\n10 Dec 2026,5.0000\n11 Dec 2026,5.1000\n"
BBK = ('"",BBSIS.D.I.ZST,BBSIS.D.I.ZST_FLAGS\n"",Term structure,\nunit,PROZENT,\n'
       "2026-12-10,3.20,\n2026-12-11,3.24,\n2026-12-12,.,No value available\n")
CHINA = """<table><tr><th>Yield Curve Name</th><th>Date</th><th>3M</th><th>10Y</th></tr>
<tr><td>ChinaBond Government Bond Yield Curve</td><td>2026-12-11</td><td></td><td> 1.6000 </td></tr>
<tr><td>ChinaBond CP&amp;Note Yield Curve (AAA)</td><td>2026-12-11</td><td></td><td>9.9</td></tr>
<tr><td>ChinaBond Government Bond Yield Curve</td><td>2026-12-10</td><td></td><td>1.6400</td></tr></table>"""
NYFED = json.dumps({"refRates": [
    {"effectiveDate": "2026-12-11", "percentRate": 4.08, "targetRateFrom": 4.0, "targetRateTo": 4.25},
    {"effectiveDate": "2026-12-10", "percentRate": 4.08, "targetRateFrom": 4.0, "targetRateTo": 4.25}]})
MOEX = json.dumps({"history": {"columns": ["BOARDID", "TRADEDATE", "CLOSE"],
                               "data": [["SNDX", "2026-12-10", 2500.0], ["SNDX", "2026-12-11", 2525.0],
                                        ["SNDX", "2026-12-12", None]]}})


class Leitores(unittest.TestCase):
    def test_formatos(self):
        casos = [
            (fo.ler_mof(MOF), [("2026-12-09", 2.694), ("2026-12-10", 2.681)]),
            (fo.ler_tesouro(TESOURO), [("2026-12-10", 4.40), ("2026-12-11", 4.50)]),
            (fo.ler_boe(BOE), [("2026-12-10", 5.0), ("2026-12-11", 5.1)]),
            (fo.ler_bundesbank(BBK), [("2026-12-10", 3.20), ("2026-12-11", 3.24)]),
            (fo.ler_bundesbank(BBK.replace(",", ";")), [("2026-12-10", 3.20), ("2026-12-11", 3.24)]),
            (fo.ler_chinabond(CHINA), [("2026-12-10", 1.64), ("2026-12-11", 1.60)]),
            (fo.ler_nyfed(NYFED), [("2026-12-10", 4.25), ("2026-12-11", 4.25)]),
            (fo.ler_moex(MOEX), [("2026-12-10", 2500.0), ("2026-12-11", 2525.0)]),
        ]
        for lido, esperado in casos:
            self.assertEqual(lido, esperado)

    def test_resposta_estranha_levanta(self):
        for leitor in (fo.ler_mof, fo.ler_tesouro, fo.ler_boe, fo.ler_bundesbank, fo.ler_chinabond,
                       fo.ler_nyfed, fo.ler_moex):
            with self.assertRaises(Exception, msg=leitor.__name__):
                leitor("<html>Access denied</html>")


class Resumo(unittest.TestCase):
    def test_var_sobre_a_observacao_anterior(self):
        c = fo.coletar("us2", HOJE, baixar=lambda url: TESOURO)
        self.assertEqual((c["valor"], c["data"], c["hora"], c["status"], c["fonte"]),
                         (4.50, "2026-12-11", None, "ok", "US Treasury"))
        self.assertAlmostEqual(c["var"], (4.50 / 4.40 - 1) * 100)

    def test_juro_negativo_mantem_o_sinal(self):
        self.assertGreater(fo.resumir([("2026-12-10", -0.2), ("2026-12-11", -0.1)], HOJE)[2], 0)

    def test_serie_parada(self):
        with self.assertRaises(ValueError):
            fo.resumir([("2026-12-03", 1.0)], HOJE)
        self.assertEqual(fo.resumir([("2026-12-04", 1.0)], HOJE), ("2026-12-04", 1.0, None))

    def test_faixa_do_fed(self):
        self.assertEqual(fo.coletar("fed", HOJE, baixar=lambda url: NYFED)["faixa"], [4.0, 4.25])

    def test_japao_completa_com_o_historico(self):
        atual = "x\nDate,10Y\n2026/12/1,2.70\n"
        hist = "x\nDate,10Y\n2026/11/27,2.60\n2026/11/30,2.65\n"
        pontos = fo.fonte_jp10(lambda u: hist if "historical" in u else atual, dt.date(2026, 12, 2))
        self.assertEqual(pontos[-2:], [("2026-11-30", 2.65), ("2026-12-01", 2.70)])


def epoch(texto):
    return int(dt.datetime.fromisoformat(texto).timestamp())


def chart(barras, agora_cotacao, fuso="America/New_York", gmtoffset=-18000, preco=110.0):
    return {"chart": {"result": [{
        "meta": {"regularMarketPrice": preco, "regularMarketTime": epoch(agora_cotacao),
                 "chartPreviousClose": 50.0, "exchangeTimezoneName": fuso, "gmtoffset": gmtoffset},
        "timestamp": [epoch(d) for d, _ in barras],
        "indicators": {"quote": [{"close": [c for _, c in barras]}]}}]}}


class FechamentoAnterior(unittest.TestCase):
    def anterior(self, dados):
        return col.fechamento_anterior(dados["chart"]["result"][0])

    def test_ultima_barra_e_a_de_hoje(self):
        d = chart([("2026-12-10T09:30-05:00", 100), ("2026-12-11T09:30-05:00", 105),
                   ("2026-12-14T09:30-05:00", 110)], "2026-12-14T12:00-05:00")
        self.assertEqual(self.anterior(d), 105)

    def test_fim_de_semana_e_feriado(self):
        # sábado: a sessão da cotação é sexta; a anterior é quarta (quinta foi feriado)
        d = chart([("2026-12-09T09:30-05:00", 100), ("2026-12-11T09:30-05:00", 110)], "2026-12-11T16:00-05:00")
        self.assertEqual(self.anterior(d), 100)

    def test_fechamentos_nulos(self):
        d = chart([("2026-12-10T09:30-05:00", 100), ("2026-12-11T09:30-05:00", None),
                   ("2026-12-14T09:30-05:00", None)], "2026-12-14T12:00-05:00")
        self.assertEqual(self.anterior(d), 100)

    def test_sem_barra_de_hoje(self):
        d = chart([("2026-12-10T09:30-05:00", 100), ("2026-12-11T09:30-05:00", 105)], "2026-12-14T09:31-05:00")
        self.assertEqual(self.anterior(d), 105)

    def test_data_no_fuso_da_bolsa(self):
        # Sydney: a barra de 14/12 começa em 13/12 UTC
        d = chart([("2026-12-11T10:00+11:00", 100), ("2026-12-14T10:00+11:00", 110)],
                  "2026-12-14T14:00+11:00", "Australia/Sydney", 39600)
        self.assertEqual(self.anterior(d), 100)
        d["chart"]["result"][0]["meta"]["exchangeTimezoneName"] = "Fuso/Desconhecido"  # cai no gmtoffset
        self.assertEqual(self.anterior(d), 100)

    def test_sem_anterior_nao_usa_chart_previous_close(self):
        d = chart([("2026-12-14T09:30-05:00", 110)], "2026-12-14T12:00-05:00")
        self.assertEqual(col.ler_chart(d, AGORA)[:2], (110.0, None))

    def test_cotacao_parada(self):
        with self.assertRaises(ValueError):
            col.ler_chart(chart([("2026-11-02T09:30-05:00", 1)], "2026-11-03T12:00-05:00"), AGORA)


class Coleta(unittest.TestCase):
    def rodar(self, saida, oficial, yahoo=lambda t: (10.0, 8.0, int(AGORA.timestamp()))):
        class Relogio(dt.datetime):
            @classmethod
            def now(cls, tz=None):
                return AGORA

        with mock.patch.object(col, "SAIDA", saida), mock.patch.object(col, "buscar", yahoo), \
                mock.patch.object(col.fontes_oficiais, "coletar", oficial), \
                mock.patch.object(col.time, "sleep"), mock.patch.object(col.dt, "datetime", Relogio):
            self.assertEqual(col.main(), 0)
        d = json.loads(Path(saida).read_text(encoding="utf-8"))
        return {i["nome"]: i for s in d["secoes"] for i in s["itens"]} | {i["nome"]: i for i in d["destaques"]}

    def test_uma_fonte_falha_sem_derrubar_e_anterior_se_mantem(self):
        textos = {"us2": TESOURO, "fed": NYFED}
        real = fo.coletar

        def boa(chave, hoje):
            return real(chave, hoje, baixar=lambda u: textos[chave])

        def ruim(chave, hoje):
            raise OSError("403")

        with tempfile.TemporaryDirectory() as tmp:
            saida = os.path.join(tmp, "c.json")
            itens = self.rodar(saida, boa)
            self.assertEqual(itens["US 2 anos (%)"]["status"], "ok")
            self.assertEqual(itens["GB 10 anos (%)"]["status"], "captura")  # KeyError só nela
            for fora in ("CDS Brasil 5 anos (pb)", "MOEX", "BCOM (Bloomberg Commodity)", "Minério de ferro 62% (US$/t)"):
                self.assertNotIn(fora, itens)   # sem fonte utilizável, a linha saiu
            for _ in range(2):  # falhas seguidas continuam em "anterior"
                itens = self.rodar(saida, ruim)
                us2 = itens["US 2 anos (%)"]
                self.assertEqual((us2["status"], us2["valor"], us2["data"]), ("anterior", 4.50, "2026-12-11"))
            self.assertIn("4,00% a 4,25%", itens["Juros Fed (teto da meta, %)"]["detalhe"])

    def test_anterior_velho_nao_volta(self):
        item = {"ticker": None, "valor": None, "status": "sem fonte"}
        col.reaproveitar(item, {"ticker": None, "valor": 1, "var": 0, "hora": None,
                                "data": "2026-11-01", "status": "ok"}, AGORA)
        self.assertIsNone(item["valor"])


class VesperaDaFonte(unittest.TestCase):
    def test_previous_close_vale_mais_que_a_serie(self):
        d = chart([("2026-12-11T09:30-05:00", 3.6349), ("2026-12-14T09:30-05:00", 3.7544)], "2026-12-14T12:00-05:00")
        d["chart"]["result"][0]["meta"]["previousClose"] = 3.7532
        self.assertEqual(col.ler_chart(d, AGORA)[1], 3.7532)


class SerieSoComHoje(unittest.TestCase):
    def test_usa_o_fechamento_anterior_da_janela(self):
        epoch = int(dt.datetime(2026, 12, 14, 11, 40, tzinfo=dt.timezone.utc).timestamp())
        r = {"meta": {"regularMarketTime": epoch, "gmtoffset": 3600, "chartPreviousClose": 4007.53, "regularMarketPrice": 4041.11},
             "timestamp": [epoch], "indicators": {"quote": [{"close": [4041.11]}]}}
        self.assertEqual(col.fechamento_anterior(r), 4007.53)
        r["timestamp"], r["indicators"]["quote"][0]["close"] = [], []
        self.assertIsNone(col.fechamento_anterior(r))


class Catalogo(unittest.TestCase):
    def test_fontes_apontam_para_itens_e_leitores(self):
        nomes = {i[1] for i in catalogo.ITENS}
        for nome, chave in catalogo.FONTE_OFICIAL.items():
            self.assertIn(nome, nomes)
            self.assertIn(chave, fo.FONTES)
        self.assertLessEqual(nomes, set(catalogo.DETALHES))


class Ajustes(unittest.TestCase):
    def test_meta_do_fed_em_pontos_base(self):
        resposta = NYFED.replace('"targetRateTo": 4.25}]', '"targetRateTo": 4.0}]')
        campos = fo.coletar("fed", HOJE, baixar=lambda url: resposta)
        self.assertEqual(campos["var_pb"], 25)

    def test_fechamento_anterior_velho_nao_vira_variacao_do_dia(self):
        marca = lambda d: int(dt.datetime(2026, 11 if d > 14 else 12, d, 12, tzinfo=dt.timezone.utc).timestamp())
        res = {"meta": {"regularMarketTime": marca(14), "exchangeTimezoneName": "UTC"},
               "timestamp": [marca(16), marca(14)], "indicators": {"quote": [{"close": [3.6, 3.75]}]}}
        self.assertIsNone(col.fechamento_anterior(res))


if __name__ == "__main__":
    unittest.main()
