import datetime as dt
import pathlib
import sys
import unittest

RAIZ = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "scripts" / "leitura"))
import coletar_precos as cp  # noqa: E402

PAGINA = (RAIZ / "monitor" / "leitura" / "index.html").read_text(encoding="utf-8")
AGORA = dt.datetime(2026, 12, 14, 15, 0, tzinfo=dt.timezone.utc)


def resposta(*dias):
    t = [int(dt.datetime(2026, 12, d, 12, tzinfo=dt.timezone.utc).timestamp()) for d in dias]
    return {"chart": {"result": [{"meta": {"regularMarketPrice": 5.5, "regularMarketTime": t[-1]}, "timestamp": t,
                                  "indicators": {"quote": [{"close": [5.0] * len(t), "volume": [7] * len(t)}]}}]}}


class Coleta(unittest.TestCase):
    def test_exclui_dia_aberto_e_fim_de_semana(self):
        bloco = cp.interpretar(resposta(11, 12, 14), cp.ATIVOS["eurbrl"], AGORA)
        self.assertEqual([p[0] for p in bloco["fechamentos"]], ["2026-12-11"])

    def test_cambio_usa_o_candle_seguinte(self):
        r = resposta(10, 11)
        r["chart"]["result"][0]["indicators"]["quote"][0]["close"] = [5.0, 5.2]
        bloco = cp.interpretar(r, cp.ATIVOS["eurbrl"], AGORA)
        self.assertEqual(bloco["fechamentos"], [["2026-12-10", 5.2], ["2026-12-11", 5.5]])

    def test_bitcoin_tem_volume_e_sabado(self):
        bloco = cp.interpretar(resposta(11, 12), cp.ATIVOS["btcusd"], AGORA)
        self.assertEqual(bloco["fechamentos"][-1], ["2026-12-12", 5.0, 7])

    def test_falha_mantem_anterior(self):
        antes, _ = cp.gerar(AGORA, None, lambda a: resposta(11))

        def falha(ativo):
            if ativo["codigo"] == "BRL=X":
                raise OSError("fora")
            return resposta(11)

        depois, certos = cp.gerar(AGORA, antes, falha)
        self.assertEqual((certos, depois["ativos"]["usdbrl"]["situacao_dado"]), (4, "anterior"))


class Indicadores(unittest.TestCase):
    def test_medias(self):
        self.assertEqual(cp.media_movel([1, 2, 3, 4], 2), [None, 1.5, 2.5, 3.5])

    def test_rsi_wilder(self):
        self.assertEqual(cp.rsi_wilder([1, 2, 3], 2), [None, None, 100])
        self.assertEqual(cp.rsi_wilder([5, 5, 5], 2), [None, None, 50])
        # médias iniciais 1 e 0,5; depois alta 0,5 e baixa 0,25 + 0 = 0,25
        self.assertEqual(cp.rsi_wilder([10, 12, 11, 11], 2), [None, None, 66.67, 66.67])

    def test_publica_so_um_ano_com_medias_de_dois(self):
        inicio = AGORA - dt.timedelta(days=730)
        t = [int((inicio + dt.timedelta(days=i)).timestamp()) for i in range(730)]
        r = {"chart": {"result": [{"meta": {"regularMarketPrice": 1, "regularMarketTime": t[-1]}, "timestamp": t,
                                  "indicators": {"quote": [{"close": [float(i + 1) for i in range(730)]}]}}]}}
        bloco = cp.interpretar(r, cp.ATIVOS["btcusd"], AGORA)
        n = len(bloco["fechamentos"])
        self.assertEqual(n, 365)
        self.assertEqual({k: len(v) for k, v in bloco["indicadores"].items()}, {"mm50": n, "mm200": n, "rsi14": n})
        # já no primeiro dia publicado a média de 200 usa o ano que não é publicado
        self.assertEqual(bloco["indicadores"]["mm200"][0], bloco["fechamentos"][0][1] - 99.5)
        self.assertIn("range=2y", cp.URL)


class Pagina(unittest.TestCase):
    def test_ativos_iguais_aos_da_coleta(self):
        for chave in cp.ATIVOS:
            self.assertIn(f'id: "{chave}"', PAGINA)

    def test_avisos(self):
        self.assertIn("Não é recomendação de investimento", PAGINA)
        self.assertIn("não é publicada", PAGINA)

    def test_sem_html_montado_com_dados(self):
        self.assertNotIn("innerHTML", PAGINA)


if __name__ == "__main__":
    unittest.main()
