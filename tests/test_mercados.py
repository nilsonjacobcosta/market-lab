"""Testes do painel Mercados e ciclos. Sem rede: as amostras abaixo reproduzem o formato real
de cada fonte (trechos conferidos em 16/11/2026) e a busca é injetada por função."""
import datetime as dt
import json
import os
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts" / "mercados"))
import aceite  # noqa: E402
import coletar_mercados as col  # noqa: E402
import fontes  # noqa: E402
import gerar_amostra  # noqa: E402

CATALOGO = col.carregar_catalogo()
AGORA = dt.datetime(2026, 11, 16, 23, 10, tzinfo=dt.timezone.utc)
HOJE = AGORA.date()

# ---------------------------------------------------------------- amostras no formato real

FRED_DIARIA = (
    "observation_date,BAMLH0A0HYM2\n2023-12-22,3.39\n2023-12-25,\n2023-12-26,3.36\n"
    "2026-11-09,3.34\n2026-11-11,3.30\n2026-11-12,3.20\n"
)
FRED_SEMANAL = (
    "observation_date,WALCL\n2002-12-18,719542\n2002-12-25,732059\n2003-01-01,730994\n"
    "2026-10-28,6745635\n2026-11-04,6748145\n2026-11-11,6758867\n"
)
BCB_M2 = ('[{"data":"01/08/2001","valor":null},{"data":"01/09/2026","valor":"7870395191"},'
          '{"data":"01/07/2026","valor":"7737572166"},{"data":"01/08/2026","valor":"7804873388"}]')
BCB_SELIC = ('[{"data":"12/11/2026","valor":"13.75"},{"data":"13/11/2026","valor":"13.75"},'
             '{"data":"16/11/2026","valor":"13.75"},{"data":"17/11/2026","valor":"13.75"},'
             '{"data":"31/12/2026","valor":"13.75"}]')
EUROSTAT = json.dumps({
    "version": "2.0", "class": "dataset", "label": "HICP - monthly data (annual rate of change)",
    "source": "ESTAT", "updated": "2026-11-04T11:00:00+0100",
    "value": {"0": 3.2, "1": 3.8, "2": 4.0}, "status": {"2": "e"},
    "id": ["freq", "unit", "coicop18", "geo", "time"], "size": [1, 1, 1, 1, 3],
    "dimension": {"time": {"label": "Time", "category": {
        "index": {"2026-08": 0, "2026-09": 1, "2026-10": 2},
        "label": {"2026-08": "2026-08", "2026-09": "2026-09", "2026-10": "2026-10"}}}},
    "extension": {},
})
# Linhas reais devolvidas pela API do BCE em 16/11/2026 (colunas finais abreviadas); \r\n e campo com vírgula.
BCE_ILM = (
    "KEY,FREQ,REF_AREA,BS_REP_SECTOR,BS_ITEM,COUNT_AREA,CURRENCY_TRANS,TIME_PERIOD,OBS_VALUE,OBS_STATUS,"
    "CONF_STATUS,PRE_BREAK_VALUE,COMMENT_OBS,TIME_FORMAT,TITLE\r\n"
    'ILM.W.U2.C.T000000.Z5.Z01,W,U2,C,T000000,Z5,Z01,2026-W44,5920001,A,F,,,P7D,"Total assets/liabilities - Eurosystem, weekly"\r\n'
    'ILM.W.U2.C.T000000.Z5.Z01,W,U2,C,T000000,Z5,Z01,2026-W45,5913173,A,F,,,P7D,"Total assets/liabilities - Eurosystem, weekly"\r\n'
)
BCE_BSI = (
    "KEY,FREQ,REF_AREA,ADJUSTMENT,BS_REP_SECTOR,BS_ITEM,MATURITY_ORIG,DATA_TYPE,COUNT_AREA,BS_COUNT_SECTOR,"
    "CURRENCY_TRANS,BS_SUFFIX,TIME_PERIOD,OBS_VALUE,OBS_STATUS,CONF_STATUS,TITLE\r\n"
    'BSI.M.U2.Y.V.M30.X.1.U2.2300.Z01.E,M,U2,Y,V,M30,X,1,U2,2300,Z01,E,2026-08,17647597,A,F,"Monetary aggregate M3, Stocks"\r\n'
)


def ts(ano, mes, dia, hora=0):
    return int(dt.datetime(ano, mes, dia, hora, tzinfo=dt.timezone.utc).timestamp())


def yahoo_json(pares, desloc=0, granularidade="1wk", fuso=None):
    meta = {"symbol": "X", "gmtoffset": desloc, "dataGranularity": granularidade}
    if fuso:
        meta["exchangeTimezoneName"] = fuso
    return json.dumps({"chart": {"result": [{
        "meta": meta,
        "timestamp": [t for t, _ in pares],
        "indicators": {"quote": [{"close": [p for _, p in pares]}]}}], "error": None}})


# ---------------------------------------------------------------- leitores


class LeitoresTests(unittest.TestCase):
    def test_fred_trata_vazio_e_ponto_como_ausente(self):
        s = fontes.ler_fred(FRED_DIARIA + "2026-11-13,.\n")
        self.assertEqual(s[0], ("2023-12-22", 3.39))
        self.assertNotIn("2023-12-25", dict(s))
        self.assertNotIn("2026-11-13", dict(s))
        self.assertEqual(s[-1], ("2026-11-12", 3.20))

    def test_fred_semanal(self):
        s = fontes.ler_fred(FRED_SEMANAL)
        self.assertEqual(len(s), 6)
        self.assertEqual(s[-1], ("2026-11-11", 6758867.0))

    def test_fred_cabecalho_inesperado_falha(self):
        with self.assertRaises(ValueError):
            fontes.ler_fred("<html>erro</html>")

    def test_bcb_ordena_e_ignora_nulo(self):
        s = fontes.ler_bcb(BCB_M2)
        self.assertEqual([d for d, _ in s], ["2026-07-01", "2026-08-01", "2026-09-01"])
        self.assertEqual(s[-1][1], 7870395191.0)

    def test_bcb_resposta_de_erro_falha(self):
        with self.assertRaises(ValueError):
            fontes.ler_bcb('{"error": "janela máxima de 10 anos"}')

    def test_eurostat_json_stat(self):
        s = fontes.ler_eurostat(EUROSTAT)
        self.assertEqual(s, [("2026-08-01", 3.2), ("2026-09-01", 3.8), ("2026-10-01", 4.0)])

    def test_eurostat_posicao_sem_valor_e_pulada(self):
        d = json.loads(EUROSTAT)
        del d["value"]["1"]
        self.assertEqual([x for x, _ in fontes.ler_eurostat(json.dumps(d))], ["2026-08-01", "2026-10-01"])

    def test_eurostat_mais_de_uma_serie_falha(self):
        d = json.loads(EUROSTAT)
        d["size"] = [1, 1, 1, 2, 3]
        with self.assertRaises(ValueError):
            fontes.ler_eurostat(json.dumps(d))

    def test_bce_semanal_vira_sexta_da_semana_iso(self):
        s = fontes.ler_bce(BCE_ILM)
        self.assertEqual(s, [("2026-10-30", 5920001.0), ("2026-11-06", 5913173.0)])
        self.assertEqual(dt.date(2026, 11, 6).weekday(), 4)

    def test_bce_mensal_vira_ultimo_dia_do_mes(self):
        self.assertEqual(fontes.ler_bce(BCE_BSI), [("2026-08-31", 17647597.0)])

    def test_bce_sem_colunas_esperadas_falha(self):
        with self.assertRaises(ValueError):
            fontes.ler_bce("A,B\r\n1,2\r\n")

    def test_yahoo_descarta_nulos_e_usa_fuso_da_bolsa(self):
        # Barra semanal de Xangai: segunda 00h local = domingo 16h UTC.
        txt = yahoo_json([(ts(2026, 11, 1, 16), 3600.5), (ts(2026, 11, 8, 16), None),
                          (ts(2026, 11, 15, 16), 3663.72)], desloc=8 * 3600)
        self.assertEqual(fontes.ler_yahoo(txt), [("2026-11-02", 3600.5), ("2026-11-16", 3663.72)])

    def test_yahoo_horario_de_verao_usa_o_fuso_de_cada_data(self):
        # Segunda 00h em Nova York: verão (UTC-4) = 04h UTC; inverno (UTC-5) = 05h UTC.
        # O gmtoffset da resposta é o do dia da coleta (inverno, -18000) e erraria o verão.
        txt = yahoo_json([(ts(2026, 7, 6, 4), 1.0), (ts(2026, 11, 2, 5), 2.0), (ts(2026, 11, 9, 5), 3.0)],
                         desloc=-5 * 3600, fuso="America/New_York")
        self.assertEqual(fontes.ler_yahoo(txt), [("2026-07-06", 1.0), ("2026-11-02", 2.0), ("2026-11-09", 3.0)])
        # Sem o nome do fuso (reserva), o deslocamento fixo de inverno joga a barra de verão no domingo.
        sem_nome = yahoo_json([(ts(2026, 7, 6, 4), 1.0)], desloc=-5 * 3600)
        self.assertEqual(fontes.ler_yahoo(sem_nome), [("2026-07-05", 1.0)])

    def test_yahoo_lisboa_no_verao(self):
        # Segunda 00h em Lisboa no verão (UTC+1) = domingo 23h UTC.
        txt = yahoo_json([(ts(2026, 7, 5, 23), 9.0)], desloc=0, fuso="Europe/Lisbon")
        self.assertEqual(fontes.ler_yahoo(txt), [("2026-07-06", 9.0)])

    def test_yahoo_granularidade_trocada_falha(self):
        with self.assertRaises(ValueError):
            fontes.ler_yahoo(yahoo_json([(ts(2026, 10, 1), 1.0)], granularidade="3mo"))

    def test_yahoo_so_nulos_falha(self):
        with self.assertRaises(ValueError):
            fontes.ler_yahoo(yahoo_json([(ts(2026, 11, 2), None)]))

    def test_periodos(self):
        self.assertEqual(fontes.data_do_periodo("2024-02"), "2024-02-01")
        self.assertEqual(fontes.data_do_periodo("2024-02", fim_do_mes=True), "2024-02-29")
        self.assertEqual(fontes.data_do_periodo("2026-W01"), "2026-01-02")
        with self.assertRaises(ValueError):
            fontes.data_do_periodo("2026-Q1")


# ---------------------------------------------------------------- limpeza, redução e derivadas


class LimpezaTests(unittest.TestCase):
    def test_filtra_datas_futuras_e_ordena(self):
        s = fontes.limpar(fontes.ler_bcb(BCB_SELIC) + [("1999-12-31", 19.0)], "2026-11-16", "2000-01-01")
        self.assertEqual([d for d, _ in s], ["2026-11-12", "2026-11-13", "2026-11-16"])

    def test_limpar_remove_repetidas(self):
        s = fontes.limpar([("2026-01-02", 1.0), ("2026-01-01", 5.0), ("2026-01-02", 2.0)], "2026-12-31")
        self.assertEqual(s, [("2026-01-01", 5.0), ("2026-01-02", 2.0)])

    def test_reducao_semanal_ultimo_valor_da_semana_iso(self):
        dias = [("2026-11-02", 1.0), ("2026-11-04", 2.0), ("2026-11-06", 3.0),  # semana 45
                ("2026-11-09", 4.0), ("2026-11-12", 5.0),                       # semana 46 (sem sexta)
                ("2026-11-16", 6.0)]                                            # semana 47
        self.assertEqual(fontes.reduzir_semanal(dias),
                         [("2026-11-06", 3.0), ("2026-11-12", 5.0), ("2026-11-16", 6.0)])

    def test_reducao_semanal_na_virada_do_ano(self):
        # 31/12/2025 (quarta) e 02/01/2026 (sexta) estão na mesma semana ISO (2026-W01).
        self.assertEqual(fontes.reduzir_semanal([("2025-12-31", 1.0), ("2026-01-02", 2.0)]), [("2026-01-02", 2.0)])

    def test_reducao_semanal_mantendo_fim_de_mes(self):
        dias = [("2026-09-28", 15.0), ("2026-09-30", 14.75), ("2026-10-01", 14.75), ("2026-10-04", 14.75)]
        self.assertEqual(fontes.reduzir_semanal(dias, manter_fim_de_mes=True),
                         [("2026-09-30", 14.75), ("2026-10-04", 14.75)])
        dias = [("2026-10-28", 14.75), ("2026-10-31", 14.5), ("2026-11-01", 14.5)]
        self.assertEqual(fontes.reduzir_semanal(dias, manter_fim_de_mes=True),
                         [("2026-10-31", 14.5), ("2026-11-01", 14.5)])

    def test_arredondar_quatro_algarismos(self):
        self.assertEqual(fontes.arredondar(7549.94), 7550)
        self.assertEqual(fontes.arredondar(172817), 172800)
        self.assertEqual(fontes.arredondar(5.5531), 5.553)
        self.assertEqual(fontes.arredondar(0.035123), 0.03512)
        self.assertEqual(fontes.arredondar(-0.4673219), -0.4673)
        self.assertEqual(fontes.arredondar(0), 0)
        self.assertEqual(fontes.arredondar(337.476, 6), 337.476)


class DerivadasTests(unittest.TestCase):
    def test_variacao_12m_mensal(self):
        s = [("2025-10-01", 320.0), ("2025-11-01", 321.0), ("2026-10-01", 336.0)]
        v = fontes.variacao_12m(s)
        self.assertEqual(len(v), 1)
        self.assertEqual(v[0][0], "2026-10-01")
        self.assertAlmostEqual(v[0][1], 5.0)

    def test_variacao_12m_sem_ponto_de_um_ano_antes(self):
        self.assertEqual(fontes.variacao_12m([("2025-07-01", 100.0), ("2026-10-01", 110.0)]), [])

    def test_variacao_12m_semanal_usa_ponto_mais_proximo(self):
        s = [("2025-11-05", 100.0), ("2025-11-12", 200.0), ("2025-11-19", 400.0), ("2026-11-11", 220.0)]
        v = fontes.variacao_12m(s)
        self.assertEqual(v[-1][0], "2026-11-11")
        self.assertAlmostEqual(v[-1][1], 10.0)

    def test_variacao_12m_fim_de_mes_em_ano_bissexto(self):
        s = [("2024-02-29", 100.0), ("2025-02-28", 104.0), ("2026-02-28", 106.08)]
        v = dict(fontes.variacao_12m(s))
        self.assertAlmostEqual(v["2025-02-28"], 4.0)
        self.assertAlmostEqual(v["2026-02-28"], 2.0)

    def test_juro_real_usa_selic_do_fim_do_mes(self):
        selic = [("2026-09-06", 15.0), ("2026-09-30", 14.75), ("2026-10-04", 14.75), ("2026-10-31", 14.5),
                 ("2026-11-15", 13.75)]
        ipca = [("2026-09-01", 4.58), ("2026-10-01", 4.63)]
        r = fontes.juro_real(selic, ipca)
        self.assertEqual([d for d, _ in r], ["2026-09-01", "2026-10-01"])
        self.assertAlmostEqual(r[0][1], 14.75 - 4.58)
        self.assertAlmostEqual(r[1][1], 14.5 - 4.63)

    def test_juro_real_sem_selic_no_mes_nao_calcula(self):
        self.assertEqual(fontes.juro_real([("2026-09-30", 14.75)], [("2026-10-01", 4.63)]), [])

    def test_calculo_desconhecido(self):
        with self.assertRaises(ValueError):
            fontes.calcular_derivada("media", [[]])


# ---------------------------------------------------------------- catálogo


class CatalogoTests(unittest.TestCase):
    OBRIGATORIOS = ("id", "nome", "fonte", "codigo", "url_fonte", "periodicidade", "unidade",
                    "ajuste_sazonal", "verificado", "defasagem_max_dias")
    IDS_FIXOS = {
        "idx_sp500", "idx_nasdaq100", "idx_dow", "idx_dax", "idx_eurostoxx50", "idx_ftse100", "idx_ibovespa",
        "idx_psi", "idx_nikkei", "idx_hangseng", "idx_xangai", "idx_emergentes", "risco_vix", "fx_dxy",
        "fx_eurusd", "fx_usdbrl", "fx_eurbrl", "fx_usdjpy", "fx_gbpusd", "com_ouro", "com_prata", "com_wti",
        "com_cobre", "btc_usd", "eth_btc", "juros_eua_2a", "juros_eua_10a", "juros_eua_10a2a", "risco_hy",
        "cpi_eua", "liq_eua_m2", "liq_fed_balanco", "infl_eua_12m", "liq_eua_m2_var12m",
        "liq_fed_balanco_var12m", "infl_br_12m", "juros_br_selic", "liq_br_base", "liq_br_m2", "juros_br_real",
        "liq_br_m2_var12m", "liq_br_base_var12m", "infl_ea_12m", "infl_pt_12m", "liq_ea_m3", "liq_bce_balanco",
        "liq_ea_m3_var12m", "liq_bce_balanco_var12m",
    }

    def test_ids_unicos_e_fixos(self):
        ids = [s["id"] for s in CATALOGO]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(self.IDS_FIXOS - set(ids), set())

    def test_campos_obrigatorios(self):
        for s in CATALOGO:
            for c in self.OBRIGATORIOS:
                self.assertIn(c, s, f"{s.get('id')}: falta {c}")
            self.assertIn(s["fonte"], ("yahoo", "fred", "bcb", "eurostat", "bce", "derivada", "composta",
                                       "coinmetrics"), s["id"])
            self.assertIn(s["periodicidade"], ("diária", "semanal", "mensal"), s["id"])
            self.assertIn(s["ajuste_sazonal"], (True, False, None), s["id"])
            self.assertTrue(s["verificado"].strip(), s["id"])
            self.assertGreater(s["defasagem_max_dias"], 0, s["id"])
            self.assertTrue(str(s["url_fonte"]).startswith("https://"), s["id"])

    def test_derivadas_apontam_para_series_existentes(self):
        ids = {s["id"]: s for s in CATALOGO}
        for s in CATALOGO:
            if s["fonte"] != "derivada":
                self.assertNotIn("derivada_de", s, s["id"])
                continue
            self.assertIn(s["calculo"], ("variacao_12m", "juro_real", "razao", "media_movel_200"), s["id"])
            self.assertTrue(s["derivada_de"], s["id"])
            for base in s["derivada_de"]:
                self.assertIn(base, ids, f"{s['id']} aponta para {base}")
                self.assertNotEqual(ids[base]["fonte"], "derivada", f"{s['id']}: base não pode ser derivada")

    def test_compostas_bem_formadas(self):
        for s in CATALOGO:
            if s["fonte"] != "composta":
                self.assertNotIn("componentes", s, s["id"])
                continue
            self.assertIn(s["calculo"], ("razao_trimestral", "diferenca_pb"), s["id"])
            self.assertGreaterEqual(len(s["componentes"]), 2, s["id"])
            for c in s["componentes"]:
                self.assertIn(c["fonte"], ("fred",), s["id"])
                self.assertTrue(c["codigo"], s["id"])
            self.assertIn("faixa", s, s["id"])
            self.assertIn("min_pontos", s, s["id"])

    def test_enderecos_por_fonte(self):
        por_id = {s["id"]: s for s in CATALOGO}
        u = col.enderecos(por_id["idx_sp500"], HOJE)[0]
        self.assertIn("/chart/%5EGSPC?period1=946684800&period2=", u)
        self.assertIn("interval=1wk", u)
        self.assertNotIn("range=max", u)
        self.assertEqual(col.enderecos(por_id["cpi_eua"], HOJE),
                         ["https://fred.stlouisfed.org/graph/fredgraph.csv?id=CPIAUCSL"])
        self.assertIn("geo=PT", col.enderecos(por_id["infl_pt_12m"], HOJE)[0])
        self.assertEqual(col.enderecos(por_id["liq_ea_m3"], HOJE)[0],
                         "https://data-api.ecb.europa.eu/service/data/BSI/M.U2.Y.V.M30.X.1.U2.2300.Z01.E?format=csvdata")
        ipca = col.enderecos(por_id["infl_br_12m"], HOJE)
        self.assertEqual(len(ipca), 1)
        # A API do SGS não devolve a série 13522 sem janela de datas (visto na 1a coleta real, 17/11/2026).
        self.assertIn("dataInicial=01/01/2000", ipca[0])

    def test_selic_em_janelas_de_ate_10_anos(self):
        selic = next(s for s in CATALOGO if s["id"] == "juros_br_selic")
        urls = col.enderecos(selic, HOJE)
        self.assertGreater(len(urls), 2)
        self.assertIn("dataInicial=01/01/2000", urls[0])
        self.assertTrue(urls[-1].endswith("dataFinal=16/11/2026"))
        for u in urls:
            ini = int(u.split("dataInicial=01/01/")[1][:4])
            fim = int(u.split("dataFinal=")[1][-4:])
            self.assertLess(fim - ini, 10)

    def test_eventos_halvings(self):
        with open(Path(col.AQUI) / "eventos.json", encoding="utf-8") as f:
            h = json.load(f)["halvings"]
        self.assertEqual([x["bloco"] for x in h], [210000, 420000, 630000, 840000])
        self.assertEqual([x["data"][:4] for x in h], ["2012", "2016", "2020", "2024"])
        for x in h:
            dt.date.fromisoformat(x["data"])
            self.assertTrue(x["fonte"].startswith("https://"))


# ---------------------------------------------------------------- coleta com busca injetada


def semanas(n, valor0, fim=HOJE, passo=1.0):
    seg = fim - dt.timedelta(days=fim.weekday())
    return [(seg - dt.timedelta(days=7 * (n - 1 - i)), valor0 + passo * i) for i in range(n)]


def meses(n, valor0, ultimo=(2026, 10), passo=1.0):
    a, m = ultimo
    saida = []
    for i in range(n):
        saida.append((a, m, valor0 + passo * (n - 1 - i)))
        a, m = (a - 1, 12) if m == 1 else (a, m - 1)
    return saida[::-1]


def dias_uteis(inicio, fim):
    """Datas de segunda a sexta entre inicio e fim (inclusive)."""
    d, saida = inicio, []
    while d <= fim:
        if d.weekday() < 5:
            saida.append(d)
        d += dt.timedelta(days=1)
    return saida


def fred_liquidez(cod):
    """Linhas no formato do CSV do FRED para as séries de liquidez bancária, com histórico longo."""
    if cod == "WRESBAL":  # semanal, quarta-feira, US$ milhões
        d, linhas = dt.date(2002, 12, 18), []
        while d <= HOJE - dt.timedelta(days=5):
            linhas.append(f"{d.isoformat()},{2900000 + (d.toordinal() % 7) * 1000}")
            d += dt.timedelta(days=7)
        return linhas
    if cod == "GDP":  # trimestral, dia 1 do trimestre, US$ bilhões
        return [f"{a}-{m:02d}-01,{30000 + (a - 2002) * 100 + m}" for a in range(2002, 2027) for m in (1, 4, 7, 10)
                if (a, m) >= (2002, 10) and (a, m) <= (2026, 7)]
    if cod == "SOFR":  # dias úteis desde 03/04/2018, com um feriado vazio e o pico de 17/09/2019
        linhas = []
        for d in dias_uteis(dt.date(2018, 4, 3), HOJE - dt.timedelta(days=1)):
            v = {dt.date(2019, 9, 17): 5.25, dt.date(2019, 12, 31): 2.40}.get(
                d, 2.12 if d < dt.date(2021, 7, 29) else 3.91)
            linhas.append(f"{d.isoformat()}," + ("" if d == dt.date(2018, 5, 28) else f"{v}"))
        return linhas
    if cod == "IOER":  # diária (todos os dias), até 28/07/2021
        d, linhas = dt.date(2008, 10, 9), []
        while d <= dt.date(2021, 7, 28):
            linhas.append(f"{d.isoformat()},2.10")
            d += dt.timedelta(days=1)
        return linhas
    if cod == "IORB":  # diária (todos os dias), desde 29/07/2021
        d, linhas = dt.date(2021, 7, 29), []
        while d <= HOJE:
            linhas.append(f"{d.isoformat()},3.90")
            d += dt.timedelta(days=1)
        return linhas
    if cod == "RRPONTSYD":  # dias úteis; antes de 23/09/2013 só datas vazias
        return [f"{d.isoformat()}," + ("" if d < dt.date(2013, 9, 23) else "120.5")
                for d in dias_uteis(dt.date(2013, 9, 2), HOJE - dt.timedelta(days=1))]
    return None


def busca_falsa(falhar=()):
    """Devolve uma função de busca que responde no formato real de cada fonte, sem rede."""
    chamadas = []

    def buscar(url):
        chamadas.append(url)
        if any(f in url for f in falhar):
            raise OSError("falha forçada")
        if "finance.yahoo.com" in url:
            return yahoo_json([(int(dt.datetime.combine(d, dt.time(), dt.timezone.utc).timestamp()), v)
                               for d, v in semanas(260, 100.0)])
        if "coinmetrics.io" in url:
            return pagina_coinmetrics(INICIO_CM, HOJE - dt.timedelta(days=1))
        if "fred.stlouisfed.org" in url:
            cod = url.split("id=")[1]
            liquidez = fred_liquidez(cod)
            if liquidez is not None:
                linhas = liquidez
            elif cod in ("CPIAUCSL", "M2SL"):
                linhas = [f"{a}-{m:02d}-01,{v}" for a, m, v in meses(40, 300.0)]
            elif cod == "WALCL":
                linhas = [f"{(d + dt.timedelta(days=2)).isoformat()},{v}" for d, v in semanas(120, 6000000.0, HOJE - dt.timedelta(days=7), 1000.0)]
            else:  # diárias: cinco dias úteis por semana, com um feriado vazio
                linhas = []
                for d, v in semanas(60, 4.0, HOJE - dt.timedelta(days=7), 0.01):
                    linhas += [f"{(d + dt.timedelta(days=k)).isoformat()},{v + k / 1000:.3f}" for k in range(5)]
                linhas.insert(3, "2025-01-01,")
            return f"observation_date,{cod}\n" + "\n".join(linhas) + "\n"
        if "api.bcb.gov.br" in url:
            if "sgs.432/" in url:
                ini = int(url.split("dataInicial=01/01/")[1][:4])
                fim = min(int(url.split("dataFinal=")[1][-4:]), 2026)
                itens = [{"data": f"{d:02d}/{m:02d}/{a}", "valor": "13.75"}
                         for a in range(ini, fim + 1) for m in range(1, 13) for d in (5, 15, 28)]
                return json.dumps(itens)  # inclui datas futuras (fim de 2026), como a API real
            itens = [{"data": f"01/{m:02d}/{a}", "valor": str(v)} for a, m, v in meses(40, 4.0, passo=0.5)]
            return json.dumps(itens[::-1])  # fora de ordem, como a SGS 27810
        if "ec.europa.eu" in url:
            ms = meses(40, 2.0, passo=0.1)
            return json.dumps({"id": ["freq", "unit", "coicop18", "geo", "time"], "size": [1, 1, 1, 1, len(ms)],
                               "value": {str(i): v for i, (_, _, v) in enumerate(ms)},
                               "dimension": {"time": {"category": {"index": {f"{a}-{m:02d}": i for i, (a, m, _) in enumerate(ms)}}}}})
        if "ecb.europa.eu" in url:
            if "/ILM/" in url:
                lin = [f"ILM.W,W,{d.isocalendar()[0]}-W{d.isocalendar()[1]:02d},{v},A" for d, v in semanas(120, 5900000.0, HOJE - dt.timedelta(days=7), 100.0)]
            else:
                lin = [f"BSI.M,M,{a}-{m:02d},{v},A" for a, m, v in meses(40, 17000000.0, (2026, 8), 1000.0)]
            return "KEY,FREQ,TIME_PERIOD,OBS_VALUE,OBS_STATUS\r\n" + "\r\n".join(lin) + "\r\n"
        raise AssertionError(f"endereço inesperado: {url}")

    buscar.chamadas = chamadas
    return buscar


INICIO_CM = dt.date(2014, 9, 15)


def pagina_coinmetrics(inicio, fim, proxima=None, preco=60000.0, mvrv=1.5):
    """Resposta simulada da Community API: valores em texto e hora com nanossegundos."""
    d, linhas = inicio, []
    while d <= fim:
        linhas.append({"asset": "btc", "time": f"{d.isoformat()}T00:00:00.000000000Z",
                       "PriceUSD": str(preco), "CapMVRVCur": str(mvrv)})
        d += dt.timedelta(days=1)
    corpo = {"data": linhas}
    if proxima:
        corpo.update(next_page_token="abc", next_page_url=proxima)
    return json.dumps(corpo)


class ColetaTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.completa = col.coletar(CATALOGO, busca_falsa(), None, AGORA)

    def test_contrato_do_json(self):
        s = self.completa
        for c in aceite.CAMPOS_TOPO:
            self.assertIn(c, s)
        self.assertEqual(s["gerado_brt"], "16/11/2026 20:10")
        self.assertEqual(s["series_total"], len(CATALOGO))
        self.assertEqual(list(s["series"]), [x["id"] for x in CATALOGO])
        for sid, b in s["series"].items():
            for c in aceite.CAMPOS_SERIE:
                self.assertIn(c, b, f"{sid}: falta {c}")
            datas = [p[0] for p in b["pontos"]]
            self.assertEqual(datas, sorted(set(datas)), sid)
            self.assertTrue(all(d <= "2026-11-16" for d in datas), sid)
            if b["pontos"]:
                self.assertEqual(b["ultimo_dado"], datas[-1], sid)

    def test_fonte_legivel(self):
        s = self.completa["series"]
        self.assertEqual(s["infl_br_12m"]["fonte"], "Banco Central do Brasil (SGS 13522)")
        self.assertEqual(s["idx_sp500"]["fonte"], "Yahoo Finance (^GSPC)")
        self.assertEqual(s["infl_pt_12m"]["fonte"], "Eurostat (prc_hicp_minr, geo=PT)")
        self.assertIn("Selic", s["juros_br_real"]["fonte"])

    def test_serie_desligada_sai_sem_dados_e_nao_e_buscada(self):
        buscar = busca_falsa()
        s = col.coletar(CATALOGO, buscar, None, AGORA)
        self.assertEqual(s["series"]["risco_hy"]["status"], "sem dados")
        self.assertEqual(s["series"]["risco_hy"]["pontos"], [])
        self.assertFalse(any("BAMLH0A0HYM2" in u for u in buscar.chamadas))
        self.assertEqual(s["series_ok"], len(CATALOGO) - 1)

    def test_selic_sem_datas_futuras_e_semanal(self):
        p = self.completa["series"]["juros_br_selic"]["pontos"]
        self.assertEqual(p[0][0], "2000-01-05")
        self.assertEqual(p[-1][0], "2026-11-15")

    def test_diaria_do_fred_reduzida_para_semanal(self):
        p = self.completa["series"]["juros_eua_10a"]["pontos"]
        self.assertEqual(len(p), 60)
        self.assertTrue(all(dt.date.fromisoformat(d).weekday() == 4 for d, _ in p))

    def test_yahoo_ultimo_parcial(self):
        b = self.completa["series"]["idx_sp500"]
        self.assertEqual(b["ultimo_dado"], "2026-11-16")
        self.assertIs(b["ultimo_parcial"], True)
        self.assertNotIn("ultimo_parcial", self.completa["series"]["juros_eua_10a"])
        domingo = dt.datetime(2026, 11, 22, 12, tzinfo=dt.timezone.utc)
        # Na semana seguinte, o mesmo último ponto deixa de ser parcial.
        self.assertFalse(col.semana_corrente("2026-11-16", (domingo + dt.timedelta(days=1)).date()))
        self.assertTrue(col.semana_corrente("2026-11-16", domingo.date()))

    def test_derivadas_calculadas_das_bases_do_arquivo(self):
        s = self.completa["series"]
        esperado = fontes.arredondar_pontos(fontes.variacao_12m([tuple(p) for p in s["cpi_eua"]["pontos"]]))
        self.assertEqual(s["infl_eua_12m"]["pontos"], esperado)
        self.assertEqual(len(esperado), 28)
        real = dict(map(tuple, s["juros_br_real"]["pontos"]))
        ipca = dict(map(tuple, s["infl_br_12m"]["pontos"]))
        self.assertAlmostEqual(real["2026-10-01"], 13.75 - ipca["2026-10-01"])
        self.assertEqual(s["juros_br_real"]["status"], "ok")

    def test_valores_com_quatro_algarismos(self):
        for d, v in self.completa["series"]["juros_eua_10a"]["pontos"]:
            self.assertEqual(v, fontes.arredondar(v, 4))

    def test_falha_de_uma_serie_vira_anterior_com_bloco_antigo(self):
        anterior = json.loads(json.dumps(self.completa))
        anterior["series"]["cpi_eua"]["pontos"][-1][1] = 999.0  # marca para reconhecer o bloco antigo
        depois = AGORA + dt.timedelta(days=1)
        s = col.coletar(CATALOGO, busca_falsa(falhar=("CPIAUCSL",)), anterior, depois)
        b = s["series"]["cpi_eua"]
        self.assertEqual(b["status"], "anterior")
        self.assertEqual(b["pontos"], anterior["series"]["cpi_eua"]["pontos"])
        self.assertEqual(b["coletado_utc"], anterior["series"]["cpi_eua"]["coletado_utc"])
        # A derivada é recalculada do bloco antigo e herda o status.
        self.assertEqual(s["series"]["infl_eua_12m"]["status"], "anterior")
        self.assertEqual(s["series"]["infl_eua_12m"]["pontos"],
                         fontes.arredondar_pontos(fontes.variacao_12m([tuple(p) for p in b["pontos"]])))
        self.assertEqual(s["series"]["liq_eua_m2"]["status"], "ok")
        self.assertEqual(s["series"]["liq_eua_m2_var12m"]["status"], "ok")
        self.assertEqual(s["series_ok"], len(CATALOGO) - 3)

    def test_anterior_desde_marca_o_primeiro_dia_e_e_mantido(self):
        dia1 = AGORA + dt.timedelta(days=1)
        s1 = col.coletar(CATALOGO, busca_falsa(falhar=("CPIAUCSL",)), self.completa, dia1)
        self.assertEqual(s1["series"]["cpi_eua"]["anterior_desde"], dia1.date().isoformat())
        self.assertNotIn("anterior_desde", s1["series"]["liq_eua_m2"])
        dia4 = AGORA + dt.timedelta(days=4)
        s4 = col.coletar(CATALOGO, busca_falsa(falhar=("CPIAUCSL",)), s1, dia4)
        self.assertEqual(s4["series"]["cpi_eua"]["anterior_desde"], dia1.date().isoformat())
        # Voltando a responder, o bloco novo não carrega a marca.
        s5 = col.coletar(CATALOGO, busca_falsa(), s4, AGORA + dt.timedelta(days=5))
        self.assertNotIn("anterior_desde", s5["series"]["cpi_eua"])

    def test_derivada_herda_anterior_desde_da_base(self):
        dia1 = AGORA + dt.timedelta(days=1)
        s1 = col.coletar(CATALOGO, busca_falsa(falhar=("CPIAUCSL",)), self.completa, dia1)
        d1 = s1["series"]["infl_eua_12m"]
        self.assertEqual((d1["status"], d1["anterior_desde"]), ("anterior", dia1.date().isoformat()))
        self.assertNotIn("anterior_desde", s1["series"]["liq_eua_m2_var12m"])  # base ok
        dia4 = AGORA + dt.timedelta(days=4)
        s4 = col.coletar(CATALOGO, busca_falsa(falhar=("CPIAUCSL",)), s1, dia4)
        self.assertEqual(s4["series"]["infl_eua_12m"]["anterior_desde"], dia1.date().isoformat())
        s5 = col.coletar(CATALOGO, busca_falsa(), s4, AGORA + dt.timedelta(days=5))
        self.assertEqual(s5["series"]["infl_eua_12m"]["status"], "ok")
        self.assertNotIn("anterior_desde", s5["series"]["infl_eua_12m"])

    def test_derivada_de_duas_bases_usa_a_data_mais_antiga(self):
        bases = [{"status": "anterior", "anterior_desde": "2026-12-03"}, {"status": "ok"},
                 {"status": "anterior", "anterior_desde": "2026-12-01"}]
        self.assertEqual(col.desde_herdado(bases, HOJE), "2026-12-01")
        self.assertEqual(col.desde_herdado([{"status": "anterior"}], HOJE), HOJE.isoformat())
        # Na coleta: a base de 2 dias atrás manda, mesmo com a outra falhando só hoje.
        dia1, dia3 = AGORA + dt.timedelta(days=1), AGORA + dt.timedelta(days=3)
        s1 = col.coletar(CATALOGO, busca_falsa(falhar=("sgs.13522/",)), self.completa, dia1)
        s3 = col.coletar(CATALOGO, busca_falsa(falhar=("sgs.13522/", "sgs.432/")), s1, dia3)
        b = s3["series"]["juros_br_real"]
        self.assertEqual((b["status"], b["anterior_desde"]), ("anterior", dia1.date().isoformat()))

    def test_derivada_reaproveitada_mantem_a_data_herdada(self):
        dia1, dia3 = AGORA + dt.timedelta(days=1), AGORA + dt.timedelta(days=3)
        s1 = col.coletar(CATALOGO, busca_falsa(falhar=("CPIAUCSL",)), self.completa, dia1)
        original = fontes.calcular_derivada
        cpi = s1["series"]["cpi_eua"]["pontos"]
        disparos = []

        def falha_na_inflacao(calculo, bases):
            if calculo == "variacao_12m" and bases[0] is cpi:  # só a derivada do CPI (bloco reaproveitado)
                disparos.append(1)
                raise ValueError("falha forçada no cálculo")
            return original(calculo, bases)
        fontes.calcular_derivada = falha_na_inflacao
        try:
            s3 = col.coletar(CATALOGO, busca_falsa(falhar=("CPIAUCSL",)), s1, dia3)
        finally:
            fontes.calcular_derivada = original
        self.assertEqual(disparos, [1])  # passou pelo caminho de _reaproveitar
        b = s3["series"]["infl_eua_12m"]
        self.assertEqual((b["status"], b["anterior_desde"]), ("anterior", dia1.date().isoformat()))

    def test_arquivo_anterior_sem_o_campo_nas_derivadas(self):
        # Arquivo da versão antiga: derivada "anterior" sem anterior_desde; a base tem a data.
        dia1, dia2 = AGORA + dt.timedelta(days=1), AGORA + dt.timedelta(days=2)
        s1 = col.coletar(CATALOGO, busca_falsa(falhar=("CPIAUCSL",)), self.completa, dia1)
        del s1["series"]["infl_eua_12m"]["anterior_desde"]
        s2 = col.coletar(CATALOGO, busca_falsa(falhar=("CPIAUCSL",)), s1, dia2)
        self.assertEqual(s2["series"]["infl_eua_12m"]["anterior_desde"], dia1.date().isoformat())

    def test_amostra_derivada_de_base_anterior_tem_data(self):
        original = gerar_amostra.SERIE_ANTERIOR
        gerar_amostra.SERIE_ANTERIOR = "cpi_eua"  # base com derivada (infl_eua_12m)
        try:
            amostra = gerar_amostra.gerar(CATALOGO)
        finally:
            gerar_amostra.SERIE_ANTERIOR = original
        derivadas = {x["id"] for x in CATALOGO if x["fonte"] == "derivada"}
        herdadas = [sid for sid, b in amostra["series"].items() if sid in derivadas and b["status"] == "anterior"]
        self.assertTrue(herdadas)  # a amostra tem uma base "anterior" com derivada
        base = amostra["series"]["cpi_eua"]["anterior_desde"]
        for sid in herdadas:
            self.assertEqual(amostra["series"][sid].get("anterior_desde"), base, sid)

    def test_falha_sem_arquivo_anterior_vira_sem_dados(self):
        s = col.coletar(CATALOGO, busca_falsa(falhar=("sgs.432/",)), None, AGORA)
        self.assertEqual(s["series"]["juros_br_selic"]["status"], "sem dados")
        self.assertEqual(s["series"]["juros_br_selic"]["pontos"], [])
        self.assertIsNone(s["series"]["juros_br_selic"]["ultimo_dado"])
        self.assertEqual(s["series"]["juros_br_real"]["status"], "sem dados")
        self.assertEqual(s["series"]["infl_br_12m"]["status"], "ok")

    def test_resposta_malformada_conta_como_falha(self):
        def buscar(url):
            if "M2SL" in url:
                return "<html>Too many requests</html>"
            return busca_falsa()(url)
        s = col.coletar(CATALOGO, buscar, self.completa, AGORA)
        self.assertEqual(s["series"]["liq_eua_m2"]["status"], "anterior")

    def test_todas_falham_nao_regrava_e_sai_com_1(self):
        def sempre_falha(url):
            raise OSError("sem rede")
        self.assertIsNone(col.coletar(CATALOGO, sempre_falha, self.completa, AGORA))
        with tempfile.TemporaryDirectory() as pasta:
            caminho = os.path.join(pasta, "mercados.json")
            col.gravar(self.completa, caminho)
            antes = Path(caminho).read_bytes()
            self.assertEqual(col.main(sempre_falha, caminho, pausa=0), 1)
            self.assertEqual(Path(caminho).read_bytes(), antes)
            vazio = os.path.join(pasta, "novo", "mercados.json")
            self.assertEqual(col.main(sempre_falha, vazio, pausa=0), 1)
            self.assertFalse(os.path.exists(vazio))

    def test_main_grava_compacto_e_reaproveita_o_proprio_arquivo(self):
        with tempfile.TemporaryDirectory() as pasta:
            caminho = os.path.join(pasta, "sub", "mercados.json")
            self.assertEqual(col.main(busca_falsa(), caminho, pausa=0), 0)
            bruto = Path(caminho).read_text(encoding="utf-8")
            self.assertNotIn("\n", bruto)
            self.assertNotIn('", "', bruto)
            self.assertEqual(col.main(busca_falsa(falhar=("WALCL",)), caminho, pausa=0), 0)
            s = json.loads(Path(caminho).read_text(encoding="utf-8"))
            self.assertEqual(s["series"]["liq_fed_balanco"]["status"], "anterior")
            self.assertTrue(s["series"]["liq_fed_balanco"]["pontos"])


# ---------------------------------------------------------------- aceite


class AceiteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.amostra = gerar_amostra.gerar(CATALOGO)
        cls.hoje = gerar_amostra.AGORA.date()

    def copia(self):
        return json.loads(json.dumps(self.amostra))

    def erros(self, dados, **kw):
        kw.setdefault("amostra", True)
        return aceite.validar(dados, CATALOGO, kw.pop("hoje", self.hoje), **kw)

    def test_amostra_e_aprovada(self):
        self.assertEqual(self.erros(self.amostra), [])

    def test_amostra_tem_todos_os_ids_um_anterior_e_um_sem_dados(self):
        a = self.amostra
        self.assertIs(a["amostra_sintetica"], True)
        self.assertEqual(set(a["series"]), {s["id"] for s in CATALOGO})
        status = [b["status"] for b in a["series"].values()]
        self.assertEqual(status.count("anterior"), 1)
        self.assertEqual(status.count("sem dados"), 1)

    def test_amostra_e_deterministica(self):
        self.assertEqual(json.dumps(gerar_amostra.gerar(CATALOGO)), json.dumps(self.amostra))

    def test_amostra_no_disco_passa_pela_linha_de_comando(self):
        caminho = gerar_amostra.SAIDA_PADRAO
        if not os.path.exists(caminho):
            self.skipTest("amostra não gerada")
        self.assertEqual(aceite.main([caminho, "--amostra"]), 0)
        self.assertEqual(aceite.main([caminho]), 1)  # sintético nunca passa no aceite de publicação

    def test_coleta_simulada_passa_no_aceite_real(self):
        s = col.coletar(CATALOGO, busca_falsa(), None, AGORA)
        self.assertEqual(aceite.validar(s, CATALOGO, HOJE), [])

    def test_sintetico_reprovado_sem_opcao_amostra(self):
        self.assertTrue(self.erros(self.amostra, amostra=False))

    def test_reprova_data_futura(self):
        d = self.copia()
        d["series"]["idx_sp500"]["pontos"].append(["2027-01-04", 7600])
        d["series"]["idx_sp500"]["ultimo_dado"] = "2027-01-04"
        self.assertTrue(any("data futura" in e for e in self.erros(d)))

    def test_reprova_datas_fora_de_ordem_e_repetidas(self):
        d = self.copia()
        p = d["series"]["cpi_eua"]["pontos"]
        p[10], p[11] = p[11], p[10]
        self.assertTrue(any("fora de ordem" in e for e in self.erros(d)))
        d = self.copia()
        p = d["series"]["cpi_eua"]["pontos"]
        p[11] = list(p[10])
        self.assertTrue(any("fora de ordem" in e for e in self.erros(d)))

    def test_reprova_valor_fora_da_faixa(self):
        d = self.copia()
        d["series"]["juros_br_selic"]["pontos"][5][1] = 75.0
        self.assertTrue(any("fora da faixa" in e for e in self.erros(d)))
        d = self.copia()
        d["series"]["idx_ibovespa"]["pontos"][5][1] = -1
        self.assertTrue(any("fora da faixa" in e for e in self.erros(d)))
        d = self.copia()
        d["series"]["idx_ibovespa"]["pontos"][5][1] = None
        self.assertTrue(any("malformado" in e for e in self.erros(d)))

    def test_reprova_poucos_pontos(self):
        d = self.copia()
        d["series"]["infl_pt_12m"]["pontos"] = d["series"]["infl_pt_12m"]["pontos"][-5:]
        self.assertTrue(any("mínimo" in e for e in self.erros(d)))

    def test_defasagem_reprova_fora_da_amostra_e_e_ignorada_nela(self):
        d = self.copia()
        d.pop("amostra_sintetica")
        tarde = self.hoje + dt.timedelta(days=40)
        e = self.erros(d, amostra=False, hoje=tarde)
        self.assertTrue(any("idx_sp500: último dado há" in x for x in e))
        self.assertFalse(any("idx_psi: último dado" in x for x in e))  # "anterior" só gera aviso
        self.assertEqual(self.erros(self.amostra, hoje=tarde), [])

    def test_reprova_menos_de_60_por_cento(self):
        d = self.copia()
        for i, b in enumerate(d["series"].values()):
            if i % 2 == 0:
                b.update(status="sem dados", pontos=[], ultimo_dado=None)
        d["series_ok"] = sum(1 for b in d["series"].values() if b["status"] == "ok")
        self.assertTrue(any("mínimo 60%" in e for e in self.erros(d)))

    def test_reprova_encolhimento_maior_que_5_por_cento(self):
        d = self.copia()
        p = d["series"]["idx_dow"]["pontos"]
        d["series"]["idx_dow"]["pontos"] = p[len(p) // 10:]
        self.assertTrue(any("encolheu" in e for e in self.erros(d, anterior=self.amostra)))
        d = self.copia()
        d["series"]["idx_dow"]["pontos"] = d["series"]["idx_dow"]["pontos"][10:]  # menos de 5%: aceito
        self.assertEqual(self.erros(d, anterior=self.amostra), [])

    def test_reprova_serie_ausente_campo_ausente_e_status_invalido(self):
        d = self.copia()
        del d["series"]["btc_usd"]
        d["series_total"] -= 1
        d["series_ok"] -= 1
        self.assertTrue(any("btc_usd: série do catálogo ausente" in e for e in self.erros(d)))
        d = self.copia()
        del d["series"]["btc_usd"]["unidade"]
        self.assertTrue(any("campos ausentes" in e for e in self.erros(d)))
        d = self.copia()
        d["series"]["btc_usd"]["status"] = "parcial"
        self.assertTrue(any("status inválido" in e for e in self.erros(d)))
        self.assertTrue(self.erros({"series": {}}))

    def test_linha_de_comando_reprova_arquivo_ilegivel(self):
        with tempfile.TemporaryDirectory() as pasta:
            ruim = os.path.join(pasta, "x.json")
            Path(ruim).write_text("{", encoding="utf-8")
            self.assertEqual(aceite.main([ruim]), 1)
            self.assertEqual(aceite.main([os.path.join(pasta, "nao_existe.json")]), 1)


class WorkflowTests(unittest.TestCase):
    def test_coleta_nao_esconde_falha_geral(self):
        """Falha geral da coleta deve deixar o job vermelho (sem continue-on-error nem if por outcome)."""
        wf = (Path(__file__).resolve().parent.parent / ".github" / "workflows" / "atualizar-mercados.yml").read_text(encoding="utf-8")
        linhas = [l.split("#")[0] for l in wf.splitlines()]
        texto = "\n".join(linhas)
        self.assertNotIn("continue-on-error", texto)
        self.assertNotIn(".outcome", texto)


class RazaoEMediaMovelTests(unittest.TestCase):
    def test_razao_so_nas_datas_em_comum(self):
        num = [("2026-01-02", 50.0), ("2026-01-09", 60.0), ("2026-01-16", 70.0)]
        den = [("2026-01-02", 25.0), ("2026-01-16", 35.0), ("2026-01-23", 40.0)]
        self.assertEqual(fontes.razao(num, den), [("2026-01-02", 2.0), ("2026-01-16", 2.0)])

    def test_razao_ignora_denominador_zero_ou_negativo(self):
        num = [("2026-01-02", 5.0), ("2026-01-09", 6.0)]
        den = [("2026-01-02", 0.0), ("2026-01-09", -1.0)]
        self.assertEqual(fontes.razao(num, den), [])

    def test_media_movel_so_com_janela_completa(self):
        pontos = [(f"2026-01-{i:02d}", float(i)) for i in range(1, 5)]
        self.assertEqual(fontes.media_movel(pontos, 3), [("2026-01-03", 2.0), ("2026-01-04", 3.0)])

    def test_media_movel_200_pela_derivada(self):
        pontos = [(f"2020-01-{i:02d}", 10.0) for i in range(1, 202)]
        resultado = fontes.calcular_derivada("media_movel_200", [pontos])
        self.assertEqual(len(resultado), 2)
        self.assertEqual(resultado[0][1], 10.0)

    def test_razao_pela_derivada(self):
        num = [("2026-01-02", 4.0)]
        den = [("2026-01-02", 2.0)]
        self.assertEqual(fontes.calcular_derivada("razao", [num, den]), [("2026-01-02", 2.0)])


class TemaTests(unittest.TestCase):
    """Teste TEXTUAL do index.html: o tema segue o sistema e as cores só vivem nas variáveis."""
    HTML = (Path(__file__).resolve().parents[1] / "monitor" / "mercados" / "index.html").read_text(encoding="utf-8")

    def test_segue_o_sistema(self):
        self.assertIn("prefers-color-scheme: dark", self.HTML)
        self.assertNotIn('colorTheme: "dark"', self.HTML)
        self.assertNotIn('theme: "dark"', self.HTML)
        self.assertEqual(self.HTML.count("temaSistema()"), 2)

    def test_cores_so_nas_variaveis(self):
        import re
        css = self.HTML[self.HTML.index("<style>"):self.HTML.index("</style>")]
        fora = re.sub(r":root\{[^}]*\}", "", css)
        fora = re.sub(r"@media \(prefers-color-scheme: dark\)\{\}", "", fora)
        self.assertEqual(re.findall(r"#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)", fora), [])

    def test_grafico_le_as_cores_das_variaveis(self):
        import re
        js = self.HTML[self.HTML.index("<script>"):]
        self.assertEqual(re.findall(r'"#[0-9a-fA-F]{6}"', js), [])
        self.assertIn('corVar("--s" + (i + 1))', self.HTML)


# ---------------------------------------------------------------- liquidez bancária dos EUA (séries compostas)


class LiquidezBancariaTests(unittest.TestCase):
    POR_ID = {s["id"]: s for s in CATALOGO}

    @classmethod
    def setUpClass(cls):
        cls.completa = col.coletar(CATALOGO, busca_falsa(), None, AGORA)

    # 1. unidades (milhões ÷ bilhões) e gabarito da proposta
    def test_razao_trimestral_com_fator_reproduz_o_gabarito(self):
        r = fontes.razao_trimestral([("2026-12-09", 2992295 * 0.001)], [("2026-07-01", 33056.203)])
        self.assertAlmostEqual(r[0][1], 9.0521, places=3)
        r = fontes.razao_trimestral([("2019-09-18", 1394122 * 0.001)], [("2019-07-01", 21717.171)])
        self.assertAlmostEqual(r[0][1], 6.4194, places=3)

    def test_sem_o_fator_a_razao_sai_da_faixa_e_o_aceite_reprova(self):
        r = fontes.razao_trimestral([("2026-12-09", 2992295)], [("2026-07-01", 33056.203)])
        self.assertGreater(r[0][1], 25)
        d = json.loads(json.dumps(self.completa))
        d["series"]["liq_reservas_pib"]["pontos"][-1][1] = round(r[0][1], 1)
        self.assertTrue(any("liq_reservas_pib" in e and "fora da faixa" in e
                            for e in aceite.validar(d, CATALOGO, HOJE)))

    # 2. faixa plausível
    def test_faixas_do_spread_e_do_onrrp(self):
        self.assertEqual(aceite.faixa_da_serie(self.POR_ID["liq_sofr_iorb"]), (-100, 600))
        self.assertEqual(aceite.faixa_da_serie(self.POR_ID["liq_onrrp"]), (0, 3000))
        d = json.loads(json.dumps(self.completa))
        d["series"]["liq_sofr_iorb"]["pontos"][5][1] = 700
        self.assertTrue(any("liq_sofr_iorb" in e for e in aceite.validar(d, CATALOGO, HOJE)))

    def test_pico_de_setembro_de_2019_passa(self):
        p = dict(map(tuple, self.completa["series"]["liq_sofr_iorb"]["pontos"]))
        self.assertEqual(p["2019-09-17"], 315)
        self.assertEqual(aceite.validar(self.completa, CATALOGO, HOJE), [])

    # 3. emenda IOER → IORB
    def test_emenda_sem_buraco_nem_duplicata(self):
        ioer = [("2021-07-27", 0.15), ("2021-07-28", 0.15), ("2021-07-29", 0.15)]
        iorb = [("2021-07-28", 0.15), ("2021-07-29", 0.15), ("2021-07-30", 0.15)]
        j = fontes.juntar_trechos([(ioer, None, "2021-07-28"), (iorb, "2021-07-29", None)])
        self.assertEqual([d for d, _ in j], ["2021-07-27", "2021-07-28", "2021-07-29", "2021-07-30"])
        with self.assertRaises(ValueError):
            fontes.juntar_trechos([(ioer, None, None), (iorb, None, None)])

    def test_emenda_na_coleta(self):
        p = dict(map(tuple, self.completa["series"]["liq_sofr_iorb"]["pontos"]))
        self.assertEqual(p["2021-07-28"], 2)     # SOFR 2,12 − IOER 2,10
        self.assertEqual(p["2021-07-29"], 1)     # SOFR 3,91 − IORB 3,90

    # 4. dia de mudança do IORB
    def test_dia_de_mudanca_do_iorb(self):
        iorb = [("2026-12-09", 3.90), ("2026-12-10", 4.15)]
        sem = fontes.diferenca_pb([("2026-12-09", 3.91)], iorb)  # SOFR de 10/12 ainda não publicado
        self.assertEqual([d for d, _ in sem], ["2026-12-09"])
        com = dict(fontes.diferenca_pb([("2026-12-09", 3.91), ("2026-12-10", 4.16)], iorb))
        self.assertAlmostEqual(com["2026-12-10"], 1.0)

    # 5. leitura: vazio, ".", só cabeçalho, HTML
    def test_leitura_de_ausentes_e_respostas_invalidas(self):
        self.assertEqual(fontes.ler_fred("observation_date,SOFR\n2018-05-28,\n2018-05-29,.\n2018-05-30,1.75\n"),
                         [("2018-05-30", 1.75)])
        with self.assertRaises(ValueError):
            fontes.ler_fred("observation_date,SOFR\n")
        with self.assertRaises(ValueError):
            fontes.ler_fred("<html><body>erro</body></html>")

    def test_html_num_componente_derruba_a_composta(self):
        def buscar(url):
            if url.endswith("id=IORB"):
                return "<html>Too many requests</html>"
            return busca_falsa()(url)
        s = col.coletar(CATALOGO, buscar, None, AGORA)
        b = s["series"]["liq_sofr_iorb"]
        self.assertEqual(b["status"], "sem dados")
        self.assertIn("IORB", b["motivo"])

    # 6. falha parcial: atomicidade
    def test_falha_de_um_componente_mantem_o_bloco_anterior_inteiro(self):
        anterior = json.loads(json.dumps(self.completa))
        anterior["series"]["liq_reservas_pib"]["pontos"][-1][1] = 7.77  # marca o bloco antigo
        s = col.coletar(CATALOGO, busca_falsa(falhar=("id=GDP",)), anterior, AGORA + dt.timedelta(days=1))
        b = s["series"]["liq_reservas_pib"]
        self.assertEqual(b["status"], "anterior")
        self.assertEqual(b["pontos"], anterior["series"]["liq_reservas_pib"]["pontos"])
        self.assertIn("GDP", b["motivo"])
        self.assertEqual(b["anterior_desde"], (AGORA + dt.timedelta(days=1)).date().isoformat())
        self.assertEqual(s["series"]["liq_sofr_iorb"]["status"], "ok")
        # Voltando a responder, o bloco novo não carrega motivo nem marca.
        s2 = col.coletar(CATALOGO, busca_falsa(), s, AGORA + dt.timedelta(days=2))
        self.assertNotIn("motivo", s2["series"]["liq_reservas_pib"])
        self.assertNotIn("anterior_desde", s2["series"]["liq_reservas_pib"])

    # 7. alinhamento do trimestre
    def test_semana_do_trimestre_sem_pib_usa_o_ultimo_publicado(self):
        pib = [("2026-04-01", 32563.030), ("2026-07-01", 33056.203)]
        r = dict(fontes.razao_trimestral([("2026-09-30", 3000.0), ("2026-10-07", 3000.0), ("2026-06-24", 3000.0)], pib))
        self.assertAlmostEqual(r["2026-09-30"], 3000 / 33056.203 * 100)   # 3º tri
        self.assertAlmostEqual(r["2026-10-07"], 3000 / 33056.203 * 100)   # 4º tri ainda não publicado
        self.assertAlmostEqual(r["2026-06-24"], 3000 / 32563.030 * 100)   # 2º tri
        self.assertEqual(fontes.razao_trimestral([("2002-12-18", 9.0)], [("2003-01-01", 11174.0)]), [])

    # 8. datas únicas e crescentes, início pelo catálogo, ON RRP semanal com fim de mês
    def test_datas_e_cortes(self):
        s = self.completa["series"]
        for sid in ("liq_reservas_pib", "liq_sofr_iorb", "liq_onrrp"):
            datas = [p[0] for p in s[sid]["pontos"]]
            self.assertEqual(datas, sorted(set(datas)), sid)
            self.assertEqual(s[sid]["status"], "ok", sid)
        self.assertEqual(s["liq_reservas_pib"]["pontos"][0][0], "2002-12-18")
        self.assertEqual(s["liq_sofr_iorb"]["pontos"][0][0], "2018-04-03")
        self.assertNotIn("2018-05-28", [p[0] for p in s["liq_sofr_iorb"]["pontos"]])
        self.assertGreaterEqual(s["liq_onrrp"]["pontos"][0][0], "2013-09-23")
        datas_rrp = [dt.date.fromisoformat(p[0]) for p in s["liq_onrrp"]["pontos"]]
        self.assertTrue(all(d.weekday() == 4 or (d + dt.timedelta(days=1)).month != d.month
                            or (d + dt.timedelta(days=3)).month != d.month for d in datas_rrp))
        self.assertIn("2013-09-30", [p[0] for p in s["liq_onrrp"]["pontos"]])  # último dia útil de setembro

    # 9. revisão do PIB: valores mudam, número de pontos não; o aceite não reprova
    def test_revisao_do_pib_nao_reprova(self):
        revisado = json.loads(json.dumps(self.completa))
        for p in revisado["series"]["liq_reservas_pib"]["pontos"]:
            p[1] = round(p[1] * 1.004, 4)
        self.assertEqual(aceite.validar(revisado, CATALOGO, HOJE, anterior=self.completa), [])

    # 10. idade do PIB
    @staticmethod
    def _busca_pib_com_idade(dias):
        """GDP cujo último ponto tem `dias` de idade em AGORA; o resto vem da busca falsa."""
        base = busca_falsa()
        ultimo = HOJE - dt.timedelta(days=dias)

        def buscar(url):
            if url.endswith("id=GDP"):
                return "observation_date,GDP\n2002-10-01,11061.433\n" + f"{ultimo.isoformat()},33056.203\n"
            return base(url)
        return buscar

    def test_idade_maxima_do_pib(self):
        self.assertEqual(self.POR_ID["liq_reservas_pib"]["componentes"][1]["idade_maxima_dias"], 300)
        for dias, status in ((299, "ok"), (300, "ok"), (301, "sem dados")):
            b = col.coletar(CATALOGO, self._busca_pib_com_idade(dias), None, AGORA)["series"]["liq_reservas_pib"]
            self.assertEqual(b["status"], status, dias)
        self.assertIn("GDP", b["motivo"])
        # Com arquivo anterior, o PIB velho deixa a série em "anterior" (o aceite continua aprovando).
        s = col.coletar(CATALOGO, self._busca_pib_com_idade(301), self.completa, AGORA)
        self.assertEqual(s["series"]["liq_reservas_pib"]["status"], "anterior")
        self.assertEqual(aceite.validar(s, CATALOGO, HOJE), [])

    def test_trimestre_do_pib_usado_vai_no_bloco(self):
        b = self.completa["series"]["liq_reservas_pib"]
        self.assertEqual(b["pib_trimestre_usado"], "2026-07-01")
        self.assertEqual(list(b)[-1], "pontos")
        self.assertEqual(fontes.trimestre_usado("2026-10-07", [("2026-04-01", 1), ("2026-07-01", 2)]), "2026-07-01")
        self.assertNotIn("pib_trimestre_usado", self.completa["series"]["liq_sofr_iorb"])

    def test_componente_parado_ou_incompleto_vira_anterior(self):
        base = busca_falsa()

        def sofr_parado(url):
            texto = base(url)
            if url.endswith("id=SOFR"):
                texto = "\n".join(l for l in texto.split("\n") if not l.startswith("2026-11"))
            return texto

        def ioer_truncado(url):
            texto = base(url)
            if url.endswith("id=IOER"):
                texto = "\n".join(l for l in texto.split("\n") if l < "2019-01-01" or l.startswith("obs"))
            return texto
        def ioer_cortado_em_2021(url):  # ainda acima de min_pontos, mas encolhe mais de 5%
            texto = base(url)
            if url.endswith("id=IOER"):
                texto = "\n".join(l for l in texto.split("\n") if l < "2021-01-01" or l.startswith("obs"))
            return texto
        self.assertEqual(col.MAX_ENCOLHIMENTO, aceite.MAX_ENCOLHIMENTO)
        for buscar, trecho in ((sofr_parado, "parado"), (ioer_truncado, "mínimo 2000"),
                               (ioer_cortado_em_2021, "encolheu")):
            s = col.coletar(CATALOGO, buscar, self.completa, AGORA)
            b = s["series"]["liq_sofr_iorb"]
            self.assertEqual(b["status"], "anterior", trecho)
            self.assertIn(trecho, b["motivo"])
            self.assertEqual(aceite.validar(s, CATALOGO, HOJE, anterior=self.completa), [], trecho)

    # 11. primeira coleta sem bloco anterior
    def test_primeira_coleta_com_falha_sai_sem_dados(self):
        s = col.coletar(CATALOGO, busca_falsa(falhar=("id=SOFR",)), None, AGORA)
        b = s["series"]["liq_sofr_iorb"]
        self.assertEqual((b["status"], b["pontos"], b["ultimo_dado"]), ("sem dados", [], None))
        self.assertIn("SOFR", b["motivo"])

    # contagem de fins de mês (limite configurável no catálogo)
    def test_contagem_de_fins_de_mes(self):
        pontos = [("2026-01-30", 9.9), ("2026-02-27", 10), ("2026-03-31", 25), ("2026-04-15", 30)]
        r = fontes.contar_fins_de_mes(pontos, 10)
        self.assertEqual(r, {"limite": 10, "desde": "2026-01-30", "ate": "2026-03-31", "meses": 3, "acima": 2})
        self.assertEqual(fontes.contar_fins_de_mes(pontos, 26)["acima"], 0)
        self.assertIsNone(fontes.contar_fins_de_mes([("2026-04-15", 30)], 10))

    def test_contagem_vai_no_bloco_do_spread(self):
        c = self.completa["series"]["liq_sofr_iorb"]["contagem_fim_de_mes"]
        self.assertEqual(c["limite"], self.POR_ID["liq_sofr_iorb"]["contagem_fim_de_mes"]["limite"])
        self.assertEqual(c["desde"], "2018-04-03")
        self.assertEqual(c["acima"], 1)  # só 31/12/2019 (+30 pb) passa de +10 pb nos dados falsos
        self.assertEqual(c["ate"], "2026-10-30")
        self.assertNotIn("contagem_fim_de_mes", self.completa["series"]["liq_reservas_pib"])


# ---------------------------------------------------------------- conjuntos.json do painel


class ConjuntosMercadosTests(unittest.TestCase):
    CFG = json.loads((Path(__file__).resolve().parents[1] / "monitor" / "mercados" / "conjuntos.json")
                     .read_text(encoding="utf-8"))
    IDS = {s["id"] for s in CATALOGO}

    def test_limites_do_painel(self):
        # A página corta em silêncio o que passar daqui (index.html, LIM_TOTAL e LIM_INICIANTE).
        for c in self.CFG["conjuntos"]:
            g = c.get("graficos", [])
            self.assertLessEqual(len(g), 6, c["id"])
            self.assertLessEqual(sum(1 for x in g if x.get("iniciante")), 4, c["id"])

    def test_series_dos_graficos_existem_no_catalogo(self):
        for c in self.CFG["conjuntos"]:
            for g in c.get("graficos", []):
                for sid in g.get("series", []) + ([g["serie_alternativa"]] if g.get("serie_alternativa") else []):
                    self.assertIn(sid, self.IDS, f"{c['id']}/{g['id']}")

    def test_termos_existem_no_glossario(self):
        glossario = self.CFG.get("glossario", {})
        for c in self.CFG["conjuntos"]:
            for g in c.get("graficos", []):
                for t in g.get("termos", []):
                    self.assertIn(t, glossario, f"{c['id']}/{g['id']}: termo {t}")

    def test_conjunto_de_liquidez_bancaria(self):
        c = {x["id"]: x for x in self.CFG["conjuntos"]}["liquidez-bancaria-eua"]
        series = [g["series"] for g in c["graficos"]]
        self.assertEqual(series, [["liq_fed_balanco"], ["liq_reservas_pib"], ["liq_onrrp"], ["liq_sofr_iorb"]])
        self.assertEqual([g["series"][0] for g in c["graficos"] if g.get("iniciante")],
                         ["liq_fed_balanco", "liq_reservas_pib"])
        ordem = [x["id"] for x in self.CFG["conjuntos"]]
        self.assertEqual(ordem.index("liquidez-bancaria-eua"), ordem.index("liquidez-moeda") + 1)
        palavras_proibidas = (" vai ", " deve ", "sinal", "oportunidade", "barato", " alvo")
        for g in c["graficos"]:
            texto = " ".join(g.get(k, "") for k in ("o_que_e", "como_ler", "ja_se_observou")).lower()
            for p in palavras_proibidas:
                self.assertNotIn(p, " " + texto + " ", f"{g['id']}: {p!r}")


# ---------------------------------------------------------------- Coin Metrics (série opcional)


class CoinMetricsTests(unittest.TestCase):
    SERIE = {s["id"]: s for s in CATALOGO}["btc_realizado"]
    ONTEM = HOJE - dt.timedelta(days=1)

    def coletar(self, resposta, anterior=None):
        base = busca_falsa()

        def buscar(url):
            if "coinmetrics.io" in url:
                return resposta(url)
            return base(url)
        return col.coletar(CATALOGO, buscar, anterior, AGORA)

    def boa(self, url):
        return pagina_coinmetrics(INICIO_CM, self.ONTEM)

    def test_endereco_e_licenca_no_catalogo(self):
        u = col.enderecos(self.SERIE, HOJE)[0]
        self.assertTrue(u.startswith("https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?"))
        for trecho in ("assets=btc", "metrics=PriceUSD,CapMVRVCur", "frequency=1d", "start_time=2014-09-15"):
            self.assertIn(trecho, u)
        self.assertNotIn("api_key", u)
        self.assertEqual(self.SERIE["licenca"], "CC BY-NC 4.0")
        self.assertTrue(self.SERIE["opcional"])

    def test_leitor_descarta_dia_incompleto_ou_nao_positivo(self):
        texto = json.dumps({"data": [
            {"time": "2026-11-01T00:00:00.000000000Z", "PriceUSD": "100", "CapMVRVCur": "2"},
            {"time": "2026-11-02T00:00:00.000000000Z", "PriceUSD": "100"},
            {"time": "2026-11-03T00:00:00.000000000Z", "PriceUSD": "100", "CapMVRVCur": "0"},
        ]})
        self.assertEqual(fontes.ler_coinmetrics(texto), ([("2026-11-01", 100.0, 2.0)], None))
        with self.assertRaises(ValueError):
            fontes.ler_coinmetrics('{"error": {"type": "forbidden"}}')

    def test_segue_as_paginas_e_divide_preco_por_mvrv(self):
        segunda = col.BASE_COINMETRICS + "v4/timeseries/asset-metrics?next_page_token=abc"
        meio = self.ONTEM - dt.timedelta(days=20)
        pedidos = []

        def resposta(url):
            pedidos.append(url)
            if url == segunda:
                return pagina_coinmetrics(meio + dt.timedelta(days=1), self.ONTEM, preco=90000, mvrv=1.2)
            return pagina_coinmetrics(INICIO_CM, meio, proxima=segunda)
        b = self.coletar(resposta)["series"]["btc_realizado"]
        self.assertEqual(len(pedidos), 2)
        self.assertEqual(b["status"], "ok")
        self.assertEqual(b["pontos"][0][1], 40000)
        self.assertEqual(b["pontos"][-1], [self.ONTEM.isoformat(), 75000])
        self.assertEqual((b["mvrv_ultimo"], b["mvrv_data"]), (1.2, self.ONTEM.isoformat()))
        self.assertIn("Coin Metrics", b["fonte"])
        self.assertEqual(list(b)[-1], "pontos")
        semanas_iso = [dt.date.fromisoformat(d).isocalendar()[:2] for d, _ in b["pontos"]]
        self.assertEqual(len(semanas_iso), len(set(semanas_iso)))

    def test_proxima_pagina_em_outro_endereco_e_recusada(self):
        s = self.coletar(lambda u: pagina_coinmetrics(INICIO_CM, self.ONTEM, proxima="https://exemplo.test/x"))
        self.assertEqual(s["series"]["btc_realizado"]["status"], "sem dados")
        self.assertIn("paginação", s["series"]["btc_realizado"]["motivo"])

    def test_falha_ou_dado_velho_nao_reprova_nem_reaproveita(self):
        anterior = self.coletar(self.boa)

        def cai(url):
            raise OSError("HTTP 403")
        velho = lambda u: pagina_coinmetrics(INICIO_CM, HOJE - dt.timedelta(days=20))
        for resposta in (cai, velho, lambda u: "<html>", lambda u: '{"data": []}'):
            s = self.coletar(resposta, anterior)
            b = s["series"]["btc_realizado"]
            self.assertEqual((b["status"], b["pontos"]), ("sem dados", []))
            self.assertNotIn("mvrv_ultimo", b)
            self.assertTrue(b["motivo"])
            self.assertEqual(aceite.validar(s, CATALOGO, HOJE, anterior=anterior), [])

    def test_historico_truncado_vira_sem_dados(self):
        def com_buraco(url):  # começa certo, mas faltam dois anos no meio
            d = json.loads(pagina_coinmetrics(INICIO_CM, self.ONTEM))
            d["data"] = [x for x in d["data"] if not "2018" <= x["time"] < "2020"]
            return json.dumps(d)
        for resposta in (lambda u: pagina_coinmetrics(self.ONTEM - dt.timedelta(days=400), self.ONTEM),
                         lambda u: pagina_coinmetrics(INICIO_CM + dt.timedelta(days=60), self.ONTEM), com_buraco):
            b = self.coletar(resposta)["series"]["btc_realizado"]
            self.assertEqual((b["status"], b["pontos"]), ("sem dados", []))
            self.assertIn("truncado", b["motivo"])

    def test_prazo_total_da_coleta(self):
        self.assertLessEqual(col.PRAZO_COINMETRICS, 120)
        self.assertLessEqual(col.MAX_PAGINAS, 3)
        solta = threading.Event()

        def travada(url):
            solta.wait(5)
            return self.boa(url)
        with mock.patch.object(col, "PRAZO_COINMETRICS", 0.2):
            inicio = time.monotonic()
            with self.assertRaises(TimeoutError):
                col.coletar_coinmetrics(self.SERIE, travada, HOJE)
            self.assertLess(time.monotonic() - inicio, 2)
        solta.set()
        with self.assertRaises(TimeoutError):  # prazo vencido: não pede a página
            col.baixar_paginas_coinmetrics(self.SERIE, self.fail, HOJE, 0, time.monotonic() - 1)

    def test_so_a_opcional_respondendo_conta_como_falha_geral(self):
        def buscar(url):
            if "coinmetrics.io" in url:
                return self.boa(url)
            raise OSError("sem rede")
        self.assertIsNone(col.coletar(CATALOGO, buscar, None, AGORA))

    def test_aceite_esvazia_bloco_opcional_defeituoso_sem_reprovar(self):
        s = self.coletar(self.boa)
        for estrago in (lambda b: b["pontos"][-1].__setitem__(1, -5), lambda b: b.__setitem__("status", "anterior"),
                        lambda b: b.pop("unidade"), lambda b: b.__setitem__("pontos", [["x"]])):
            d = json.loads(json.dumps(s))
            estrago(d["series"]["btc_realizado"])
            self.assertTrue(aceite.isolar_opcionais(d, CATALOGO, HOJE))
            self.assertEqual(d["series"]["btc_realizado"]["status"], "sem dados")
            self.assertEqual(aceite.validar(d, CATALOGO, HOJE), [])
        # Pela linha de comando: aprovado, o arquivo é regravado sem o bloco defeituoso.
        s["series"]["btc_realizado"]["pontos"][-1][1] = -5
        with tempfile.TemporaryDirectory() as pasta, mock.patch.object(aceite, "validar", return_value=[]):
            caminho = os.path.join(pasta, "m.json")
            col.gravar(s, caminho)
            self.assertEqual(aceite.main([caminho]), 0)
            dados = json.loads(Path(caminho).read_text(encoding="utf-8"))
            self.assertEqual(dados["series"]["btc_realizado"]["status"], "sem dados")
            self.assertEqual(dados["series_ok"], s["series_ok"] - 1)


# ---------------------------------------------------------------- textos do conjunto Bitcoin e ciclos


class TextosBitcoinTests(unittest.TestCase):
    CFG = ConjuntosMercadosTests.CFG
    C = {x["id"]: x for x in CFG["conjuntos"]}["bitcoin-ciclos"]
    G = {x["id"]: x for x in C["graficos"]}

    def test_texto_observado_nao_traz_numeros_fixos(self):
        g = self.G["btc-ciclos"]
        self.assertEqual(g["observacao_calculada"], "media200")
        for velho in ("437", "52 delas"):
            self.assertNotIn(velho, json.dumps(self.CFG, ensure_ascii=False))

    def test_media_movel_nao_fixa_um_periodo(self):
        t = self.CFG["glossario"]["media_movel"]["definicao"]
        for trecho in ("10 e 40 semanas", "200 semanas", "9 dias"):
            self.assertIn(trecho, t)

    def test_sem_bastidor_nem_previsao(self):
        texto = json.dumps(self.C, ensure_ascii=False).lower()
        for p in ("conferid", "cenário", "preço-alvo", "preço alvo", "janela de fundo", "vai cair", "vai subir"):
            self.assertNotIn(p, texto)

    def test_cartoes_fontes_e_licenca(self):
        cartoes = {k["id"]: k for k in self.C["cartoes"]}
        self.assertEqual(list(cartoes), ["tres-passos", "preco-realizado", "mvrv", "confundir", "ciclos", "estudos"])
        self.assertEqual(len(cartoes["tres-passos"]["passos"]), 3)
        self.assertEqual(len(cartoes["ciclos"]["tabela"]["linhas"]), 5)
        self.assertIn("MIT", cartoes["ciclos"]["rodape"])
        self.assertEqual(cartoes["estudos"]["nivel"], "B (estudo revisado por pares ou documento de organismo multilateral)")
        self.assertIn("Associação não prova causa", cartoes["estudos"]["paragrafos"][0])
        self.assertTrue(cartoes["tres-passos"]["antes"])
        self.assertIn("23/05/2026", cartoes["ciclos"]["tabela"]["legenda"])
        for termo in ("preço realizado", "Avançado", "faixa de baixo"):
            self.assertNotIn(termo, self.G["btc-ciclos"]["como_ler"])
        self.assertEqual([r["url"] for r in cartoes["estudos"]["referencias"]],
                         ["https://www.mdpi.com/1911-8074/17/6/229", "https://www.mdpi.com/1911-8074/18/5/242"])


if __name__ == "__main__":
    unittest.main()
