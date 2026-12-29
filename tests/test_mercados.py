"""Testes do painel Mercados e ciclos. Sem rede: as amostras abaixo reproduzem o formato real
de cada fonte (trechos conferidos em 16/11/2026) e a busca é injetada por função."""
import datetime as dt
import functools
import io
import json
import os
import re
import sys
import tempfile
import threading
import time
import unittest
import zipfile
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

TESOURO_CSV = (  # trecho no formato real; as colunas mudam de um ano para outro
    'Date,"3 Mo","2 Yr","10 Yr"\n11/13/2026,4.30,4.80,5.07\n11/12/2026,4.29,4.86,5.10\n11/11/2026,4.29,N/A,5.09\n'
)


def frb_zip(series, rel="h41"):
    """Zip no formato do XML das publicações do Federal Reserve Board.

    series: {nome: (unit_mult, [(data, valor, status)])}."""
    corpo = "".join(
        f'<kf:Series SERIES_NAME="{nome}" UNIT_MULT="{mult}">'
        + "".join(f'<frb:Obs OBS_STATUS="{st}" OBS_VALUE="{v}" TIME_PERIOD="{d}"/>' for d, v, st in obs)
        + "</kf:Series>" for nome, (mult, obs) in series.items())
    xml = ('<message:MessageGroup xmlns:message="urn:m" xmlns:frb="urn:f" xmlns:kf="urn:k">'
           f"<frb:DataSet>{corpo}</frb:DataSet></message:MessageGroup>")
    saida = io.BytesIO()
    with zipfile.ZipFile(saida, "w") as z:
        z.writestr(f"{rel.upper()}_data.xml", xml)
        z.writestr(f"{rel.upper()}_struct.xml", "<x/>")
    return saida.getvalue()


# Cabeçalho e linhas no formato do arquivo real, lido em 25/12/2026 (as notas, longas, foram resumidas).
BIS_CABECALHO = ("STRUCTURE,STRUCTURE_ID,ACTION,FREQ:Frequency,REF_AREA:Reference area,TIME_PERIOD:Time period or range,OBS_VALUE:Observation Value,"
                 "UNIT_MEASURE:Unit of measure,UNIT_MULT:Unit Multiplier,TIME_FORMAT:Time Format,COMPILATION:Compilation,DECIMALS:Decimals")


def bis_zip(*linhas, cabecalho=BIS_CABECALHO, nota="From 21 Dec 2026: 1.50 percent"):
    """linhas: (frequência, país, período, valor), como "D: Daily" e "JP: Japan"."""
    saida = io.BytesIO()
    with zipfile.ZipFile(saida, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("WS_CBPOL_csv_flat.csv", "\n".join([cabecalho] + [
            f'dataflow,BIS:WS_CBPOL(1.0): Central bank policy rates,I,{f},{p},{d},{v},368: Per cent per year,0: Units,,"{nota}",4: Four' for f, p, d, v in linhas]) + "\n")
    return saida.getvalue()


def estat_json(*itens, status="0", mensagem="Success."):
    """itens: (período AAAAMMDD, valor, campos que mudam), no formato do Statistics Dashboard do Japão, lido em 25/12/2026."""
    comum = {"@indicator": "0703010601010030000", "@unit": "001", "@stat": "00200573", "@regionCode": "00000", "@cycle": "1", "@regionRank": "2",
             "@isSeasonal": "1", "@isProvisional": "0"}
    dados = {"STATISTICAL_DATA": {"DATA_INF": {"DATA_OBJ": [{"VALUE": {**comum, "@time": t, "$": v, **(x[0] if x else {})}} for t, v, *x in itens]}}} if itens else {}
    return json.dumps({"GET_STATS": {"RESULT": {"status": status, "errorMsg": mensagem}, **dados}})


def ocde_csv(*itens):
    """itens: (período, valor e, se for de outra série, transformação e unidade), no formato da API da OCDE, lido em 29/12/2026."""
    return "\r\n".join(["DATAFLOW,REF_AREA,FREQ,METHODOLOGY,MEASURE,UNIT_MEASURE,EXPENDITURE,ADJUSTMENT,TRANSFORMATION,TIME_PERIOD,OBS_VALUE,OBS_STATUS"] + [
        f"OECD.SDD.TPS:DSD_G20_PRICES@DF_G20_PRICES(1.0),CHN,M,N,CPI,{x[1] if x else 'PA'},_T,N,{x[0] if x else 'GY'},{p},{v},A" for p, v, *x in itens]) + "\r\n"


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


def focus_json(*linhas):
    """Resposta da API de expectativas do Banco Central: uma linha por dia da pesquisa e ano de referência."""
    return json.dumps({"value": [{"Data": d, "DataReferencia": str(ano), "Mediana": v} for d, ano, v in linhas]})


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
    def test_tesouro_por_nome_de_coluna_e_diferenca(self):
        self.assertEqual(fontes.ler_tesouro(TESOURO_CSV, "2 Yr"), [("2026-11-12", 4.86), ("2026-11-13", 4.80)])
        self.assertEqual(len(fontes.ler_tesouro(TESOURO_CSV, "10 Yr")), 3)
        self.assertEqual(fontes.ler_tesouro(TESOURO_CSV, "10 Yr - 2 Yr"), [("2026-11-12", 0.24), ("2026-11-13", 0.27)])
        self.assertEqual(fontes.ler_tesouro("", "2 Yr"), [])
        with self.assertRaises(ValueError):
            fontes.ler_tesouro("<html>erro</html>", "2 Yr")

    def test_bls_ignora_media_anual_e_mes_sem_valor(self):
        itens = [{"year": "2025", "period": p, "value": v} for p, v in
                 (("M13", "300"), ("M11", "325.0"), ("M10", "-"), ("M09", "324.4"))]
        texto = json.dumps({"status": "REQUEST_SUCCEEDED", "Results": {"series": [{"data": itens}]}})
        self.assertEqual(fontes.ler_bls(texto), [("2025-09-01", 324.4), ("2025-11-01", 325.0)])
        with self.assertRaises(ValueError):
            fontes.ler_bls(json.dumps({"status": "REQUEST_NOT_PROCESSED", "message": ["daily threshold"]}))

    def test_federal_reserve_board_le_a_serie_pedida(self):
        z = frb_zip({"OUTRA.M": (1e9, [("2026-09-30", 1, "A")]),
                     "M2.M": ("1e+09", [("2026-09-30", "23414.3", "A"), ("2026-10-31", "-9999", "ND")])}, "h6")
        self.assertEqual(fontes.ler_frb(z, "M2.M", 1000000000), [("2026-09-01", 23414.3)])
        with self.assertRaises(ValueError):
            fontes.ler_frb(z, "M2.M", 1000000)  # multiplicador inesperado
        with self.assertRaises(ValueError):
            fontes.ler_frb(z, "NAO_EXISTE", 1)

    def test_sofr_do_new_york_fed(self):
        texto = json.dumps({"refRates": [{"effectiveDate": "2026-12-10", "type": "SOFR", "percentRate": 4.15},
                                         {"effectiveDate": "2026-12-09", "type": "SOFR", "percentRate": 3.91}]})
        self.assertEqual(fontes.ler_sofr(texto), [("2026-12-09", 3.91), ("2026-12-10", 4.15)])

    def test_juro_basico_dos_eua_le_o_teto_da_faixa(self):
        def dia(data, piso, teto=None, tipo="EFFR"):
            item = {"effectiveDate": data, "type": tipo, "percentRate": 9.99, "targetRateFrom": piso}
            return item if teto is None else {**item, "targetRateTo": teto}
        texto = json.dumps({"refRates": [dia("2026-12-11", 4.0), dia("2026-12-10", 4.0, 4.25), dia("2026-12-09", 3.75, 4.0),
                                         dia("2008-12-16", 0.0, 0.25), dia("2008-12-15", 1.0),
                                         dia("2026-12-10", 1.0, 1.0, tipo="OBFR")]})
        # 11/12/2026 vem sem teto: o dia é ignorado, e o piso não vira uma queda de juro que não houve
        self.assertEqual(fontes.ler_teto_fed(texto), [("2008-12-15", 1.0), ("2008-12-16", 0.25),
                                                      ("2026-12-09", 4.0), ("2026-12-10", 4.25)])
        with self.assertRaises(ValueError):
            fontes.ler_teto_fed(json.dumps({"refRates": [dia("2026-12-10", 1.0, 1.0, tipo="OBFR")]}))

    def test_recompra_reversa_soma_so_a_facilidade_em_titulos_do_tesouro(self):
        def op(metodo, valor, prazo="Overnight", tipo="Treasury", dia="2026-12-10"):
            return {"operationDate": dia, "operationType": "Reverse Repo", "term": prazo, "operationMethod": metodo,
                    "auctionStatus": "Results", "details": [{"securityType": tipo, "amtAccepted": valor}]}
        ops = [op("Fixed Rate", 2645000000), op("Full Allotment", 1000000), op("Multiple Price", 220000000),
               op("Fixed Rate", 5e9, prazo="Term"), op("Fixed Rate", 7e9, tipo="Mortgage-Backed"),
               op("Single Price", 3e11, dia="2014-09-30")]
        self.assertEqual(fontes.ler_onrrp(json.dumps({"repo": {"operations": ops}})),
                         [("2014-09-30", 300.0), ("2026-12-10", 2.645)])

    def test_repeticao_pede_resposta_nova_depois_de_304(self):
        pedidos = []

        def abrir(req, timeout=0):
            pedidos.append(dict(req.header_items()))
            if len(pedidos) == 1:
                raise col.urllib.error.HTTPError(req.full_url, 304, "Not Modified", {}, None)
            return mock.MagicMock(__enter__=lambda self: mock.MagicMock(read=lambda: b"[]"), __exit__=lambda *a: False)

        with mock.patch.object(col.urllib.request, "urlopen", abrir), mock.patch.object(col.time, "sleep"):
            self.assertEqual(col.baixar("https://exemplo.invalido/serie"), "[]")
        self.assertNotIn("Cache-control", pedidos[0])
        self.assertEqual(pedidos[1]["Cache-control"], "no-cache")

    def test_shiller_rendimento_em_dividendos(self):
        xls = xls_shiller([(1871.01, 4.44, 0.26), (1871.1, 5.0, 0.3), (1871.11, 5.0, None)])
        self.assertEqual(fontes.ler_shiller(xls, "D/P"),
                         [("1871-01-01", 0.26 / 4.44 * 100), ("1871-10-01", 6.0)])  # outubro vem como 1871.1

    def test_shiller_estrutura_diferente_falha_em_vez_de_adivinhar(self):
        with self.assertRaises(ValueError):
            fontes.ler_shiller(b"<html>pagina</html>", "D/P")
        with self.assertRaises(ValueError):
            fontes.ler_shiller(xls_shiller([(1872.01, 4.44, 0.26)]), "D/P")  # não começa em janeiro de 1871
        with self.assertRaises(ValueError):
            fontes.ler_shiller(xls_shiller([(1871.01, 4.44, 0.26)]), "outro")

    def test_shiller_endereco_do_arquivo_na_pagina(self):
        pagina = '<a href="//img1.wsimg.com/x/ie_data.xls?ver=1&amp;b=2">Download</a>'
        self.assertEqual(col.endereco_shiller(pagina), "https://img1.wsimg.com/x/ie_data.xls?ver=1&b=2")
        with self.assertRaises(ValueError):
            col.endereco_shiller("<html>sem link</html>")

    def test_shiller_baixa_a_pagina_e_depois_o_arquivo(self):
        pedidos = []

        def abrir(req, timeout=0):
            pedidos.append(req.full_url)
            corpo = (b'<a href="//img1.wsimg.com/x/ie_data.xls?ver=7">d</a>' if len(pedidos) == 1 else b"\xd0\xcf-bytes")
            return mock.MagicMock(__enter__=lambda self: mock.MagicMock(read=lambda: corpo), __exit__=lambda *a: False)

        with mock.patch.object(col.urllib.request, "urlopen", abrir):
            self.assertEqual(col.baixar(col.URL_SHILLER), b"\xd0\xcf-bytes")
        self.assertEqual(pedidos, [col.URL_SHILLER, "https://img1.wsimg.com/x/ie_data.xls?ver=7"])

    def test_bea_le_o_codigo_com_virgula_de_milhar(self):
        texto = '%SeriesCode,Period,Value\r\nA001RC,2026Q3,"1"\r\nA191RC,2026Q3,"33,056,203"\r\n'
        self.assertEqual(fontes.ler_bea(texto, "A191RC"), [("2026-07-01", 33056203.0)])
        with self.assertRaises(ValueError):
            fontes.ler_bea("<html></html>", "A191RC")

    def test_bcb_ordena_e_ignora_nulo(self):
        s = fontes.ler_bcb(BCB_M2)
        self.assertEqual([d for d, _ in s], ["2026-07-01", "2026-08-01", "2026-09-01"])
        self.assertEqual(s[-1][1], 7870395191.0)

    def test_focus_vira_a_selic_esperada_para_um_ano_depois(self):
        pontos = dict(fontes.ler_focus(focus_json(
            ("2026-12-31", 2027, 12.0), ("2026-12-10", 2026, None), ("2026-12-10", 2027, 12.0), ("2026-12-09", 2026, 13.75), ("2026-12-09", 2027, 12.0),
            ("2026-07-02", 2026, 14.0), ("2026-07-02", 2027, 12.0), ("2026-07-02", 2028, 10.5), ("2027-01-04", 2027, 12.0))))
        self.assertAlmostEqual(pontos["2026-07-02"], (182 * 14 + 183 * 12) / 365)       # faltam 182 dias para o fim de 2026
        self.assertAlmostEqual(pontos["2026-12-10"], (21 * 13.75 + 344 * 12) / 365)     # sem o ano corrente, vale a última mediana dele
        self.assertAlmostEqual(pontos["2026-12-31"], 12.0)
        self.assertNotIn("2027-01-04", pontos)                                          # sem o ano seguinte não há conta
        self.assertEqual(fontes.ler_focus(focus_json()), [])
        with self.assertRaisesRegex(ValueError, "duas medianas para 2026"):             # outra estatística misturada na resposta
            fontes.ler_focus(focus_json(("2026-07-02", 2026, 14.0), ("2026-07-02", 2026, 14.5)))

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

    def test_bce_curva_de_juros_diaria(self):
        csv_yc = ("KEY,FREQ,TIME_PERIOD,OBS_VALUE,OBS_STATUS\r\n"
                  "YC.B,B,2026-12-18,2.513,A\r\nYC.B,B,2026-12-21,2.5,A\r\n")
        self.assertEqual(fontes.ler_bce(csv_yc), [("2026-12-18", 2.513), ("2026-12-21", 2.5)])

    def test_bis_le_so_o_pais_e_a_frequencia_pedidos(self):
        jp, d = "JP: Japan", "D: Daily"
        z = bis_zip((d, jp, "2026-12-21", "1.5"), (d, jp, "2026-12-18", "1.25"), ("M: Monthly", jp, "2026-12", "9"), (d, "US: United States", "2026-12-18", "4.25"),
                    (d, jp, "2026-12-22", ""), (d, jp, "2026-12-23", "NaN"))
        self.assertEqual(fontes.ler_bis(z, "D.JP"), [("2026-12-18", 1.25), ("2026-12-21", 1.5)])
        self.assertEqual(fontes.ler_bis(z, "M.JP"), [("2026-12-01", 9.0)])
        citado = bis_zip((d, jp, "2026-12-18", "1.25"), (d, "US: United States", "2026-12-21", "4.25"), ("M: Monthly", jp, "2026-11", "9"),
                         nota="see also ,D: Daily,JP: Japan,")   # a nota de outra série cita esta
        self.assertEqual(fontes.ler_bis(citado, "D.JP"), [("2026-12-18", 1.25)])
        trocadas = BIS_CABECALHO.replace("FREQ:Frequency,REF_AREA:Reference area", "REF_AREA:Reference area,FREQ:Frequency")   # vale o nome da coluna, e não a posição
        self.assertEqual(fontes.ler_bis(bis_zip((jp, d, "2026-12-18", "1.25"), cabecalho=trocadas), "D.JP"), [("2026-12-18", 1.25)])

    def test_bis_completa_as_epocas_sem_juro_fixado_sem_trocar_o_que_a_fonte_tem(self):
        z = bis_zip(*(("D: Daily", "JP: Japan", d, v) for d, v in (("2001-03-16", "0.15"), ("2006-03-09", "0"), ("2026-12-18", "1.25"))))
        self.assertEqual(fontes.ler_bis(z, "D.JP", [["2001-03-19", 0], ["2026-12-18", 9]]),
                         [("2001-03-16", 0.15), ("2001-03-19", 0.0), ("2006-03-09", 0.0), ("2026-12-18", 1.25)])

    def test_bis_sem_a_serie_ou_sem_as_colunas_falha(self):
        with self.assertRaisesRegex(ValueError, "série D.JP sem valores"):   # os pontos documentados, sozinhos, não valem como resposta
            fontes.ler_bis(bis_zip(("D: Daily", "US: United States", "2026-12-18", "4.25")), "D.JP", [["2001-03-19", 0]])
        for cabecalho in ("A,B", BIS_CABECALHO.replace("OBS_VALUE", "VALUE")):
            with self.assertRaisesRegex(ValueError, "cabeçalho inesperado"):
                fontes.ler_bis(bis_zip(("D: Daily", "JP: Japan", "2026-12-18", "1.25"), cabecalho=cabecalho), "D.JP")

    def test_statistics_dashboard_so_o_mes_do_pais_inteiro_sem_ajuste(self):
        texto = estat_json(("20261100", "2.5"), ("20261000", "2.3"), ("20263Q00", "2.0", {"@cycle": "2"}), ("2025CY00", "3.2", {"@cycle": "3"}),
                           ("20261100", "9", {"@regionCode": "13100"}), ("20261100", "8", {"@isSeasonal": "2"}), ("20260900", "-"))
        self.assertEqual(fontes.ler_estat(texto), [("2026-10-01", 2.3), ("2026-11-01", 2.5)])
        with self.assertRaisesRegex(ValueError, "data did not exist"):       # resposta real para um código que não existe
            fontes.ler_estat(estat_json(status="1", mensagem="It ended normally but data did not exist."))
        with self.assertRaisesRegex(ValueError, "sem valores"):
            fontes.ler_estat(estat_json(("20261100", "8", {"@isSeasonal": "2"})))

    def test_ocde_poe_em_ordem_e_deixa_de_fora_as_outras_series(self):
        chave = "CHN.M.N.CPI.PA._T.N.GY"
        texto = ocde_csv(("2026-11", "0.6"), ("2026-11", "116.4", "_Z", "IX"), ("2026-10", "0.7"), ("2026-11", "-0.2", "G1", "PC"), ("2026-09", ""))   # a API não devolve em ordem
        self.assertEqual(fontes.ler_ocde(texto, chave), [("2026-10-01", 0.7), ("2026-11-01", 0.6)])
        for ruim in (ocde_csv(("2026-11", "116.4", "_Z", "IX")), "", "NoRecordsFound"):
            with self.assertRaisesRegex(ValueError, "série CHN.* sem valores"):
                fontes.ler_ocde(ruim, chave)

    def test_diferenca_pp_so_nas_datas_comuns(self):
        a = [("2026-01-02", 3.0), ("2026-01-09", 3.2), ("2026-01-16", 3.1)]
        b = [("2026-01-02", 2.5), ("2026-01-16", 2.4)]
        self.assertEqual(fontes.diferenca_pp(a, b), [("2026-01-02", 0.5), ("2026-01-16", 0.7000000000000002)])
        self.assertEqual(fontes.calcular_derivada("diferenca_pp", [a, b]), fontes.diferenca_pp(a, b))
        self.assertEqual(fontes.diferenca_pp(a, []), [])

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

    def test_reducao_semanal_mantendo_o_dia_de_cada_mudanca(self):
        dias = [("2026-12-17", 1.25), ("2026-12-18", 1.25), ("2026-12-21", 1.5), ("2026-12-22", 1.5), ("2026-12-25", 1.5)]
        self.assertEqual(fontes.reduzir_semanal(dias, manter_mudancas=True), [("2026-12-17", 1.25), ("2026-12-18", 1.25), ("2026-12-21", 1.5), ("2026-12-25", 1.5)])
        self.assertEqual(fontes.reduzir_semanal(dias), [("2026-12-18", 1.25), ("2026-12-25", 1.5)])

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
        "liq_ea_m3_var12m", "liq_bce_balanco_var12m", "juros_eua_fed", "juros_ea_bce", "juros_br_focus",
    }

    def test_ids_unicos_e_fixos(self):
        ids = [s["id"] for s in CATALOGO]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(self.IDS_FIXOS - set(ids), set())

    def test_campos_obrigatorios(self):
        for s in CATALOGO:
            for c in self.OBRIGATORIOS:
                self.assertIn(c, s, f"{s.get('id')}: falta {c}")
            self.assertIn(s["fonte"], ("yahoo", "tesouro", "bls", "frb", "nyfed", "bea", "ice", "bcb", "focus", "eurostat", "bce", "bis", "estat", "ocde", "derivada", "composta",
                                       "shiller", "coinmetrics", "coinpaprika"), s["id"])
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
            self.assertIn(s["calculo"], ("variacao_12m", "juro_real", "razao", "media_movel_200", "diferenca_pp"), s["id"])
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
                self.assertIn(c["fonte"], ("frb", "nyfed", "bea"), s["id"])
                self.assertTrue(c["codigo"], s["id"])
            self.assertIn("faixa", s, s["id"])
            self.assertIn("min_pontos", s, s["id"])

    def test_enderecos_por_fonte(self):
        por_id = {s["id"]: s for s in CATALOGO}
        u = col.enderecos(por_id["idx_sp500"], HOJE)[0]
        self.assertIn("/chart/%5EGSPC?period1=946684800&period2=", u)
        self.assertIn("interval=1wk", u)
        self.assertNotIn("range=max", u)
        base = "https://api.bls.gov/publicAPI/v1/timeseries/data/#seriesid=CUSR0000SA0&startyear="
        self.assertEqual(col.enderecos(por_id["cpi_eua"], HOJE),  # janelas de até 10 anos
                         [base + "2000&endyear=2009", base + "2010&endyear=2019", base + "2020&endyear=2026"])
        tesouro = col.enderecos(por_id["juros_eua_2a"], HOJE)
        self.assertEqual(len(tesouro), 27)  # um arquivo por ano, 2000 a 2026
        self.assertIn("/daily-treasury-rates.csv/2000/all?", tesouro[0])
        self.assertEqual(col.enderecos(por_id["liq_fed_balanco"], HOJE),
                         ["https://www.federalreserve.gov/releases/h41/data/FRB_h41_xml.zip"])
        self.assertIn("geo=PT", col.enderecos(por_id["infl_pt_12m"], HOJE)[0])
        self.assertEqual(col.enderecos(por_id["liq_ea_m3"], HOJE)[0],
                         "https://data-api.ecb.europa.eu/service/data/BSI/M.U2.Y.V.M30.X.1.U2.2300.Z01.E?format=csvdata")
        self.assertEqual(col.enderecos(por_id["juros_ea_bce"], HOJE),
                         ["https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV?format=csvdata"])
        self.assertEqual(col.enderecos(por_id["juros_jp_boj"], HOJE), ["https://data.bis.org/static/bulk/WS_CBPOL_csv_flat.zip"])
        self.assertEqual(col.enderecos(por_id["juros_cn_1a"], HOJE), ["https://data.bis.org/static/bulk/WS_CBPOL_csv_flat.zip"])
        self.assertEqual(col.enderecos(por_id["fx_usdcny"], HOJE), ["https://www.federalreserve.gov/releases/h10/data/FRB_h10_xml.zip"])
        self.assertEqual(col.enderecos(por_id["infl_cn_12m"], HOJE),
                         ["https://sdmx.oecd.org/public/rest/data/OECD.SDD.TPS,DSD_G20_PRICES@DF_G20_PRICES/CHN.M.N.CPI.PA._T.N.GY?startPeriod=2001-01&format=csvfile"])
        self.assertEqual(col.enderecos(por_id["infl_jp_12m"], HOJE),
                         ["https://dashboard.e-stat.go.jp/api/1.0/Json/getData?Lang=EN&IndicatorCode=0703010601010030000&RegionCode=00000"
                          "&Cycle=1&IsSeasonalAdjustment=1&TimeFrom=20000100"])
        self.assertEqual(col.enderecos(por_id["juros_eua_fed"], HOJE),
                         ["https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json"
                          "?startDate=2000-07-03&endDate=2026-11-16"])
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

    def test_pesquisa_focus_em_janelas_de_cinco_anos(self):
        urls = col.enderecos(next(s for s in CATALOGO if s["id"] == "juros_br_focus"), HOJE)
        self.assertEqual([re.findall(r"'(\d{4})-\d\d-\d\d'", u) for u in urls],
                         [["2000", "2004"], ["2005", "2009"], ["2010", "2014"], ["2015", "2019"], ["2020", "2024"], ["2025", "2029"]])
        for u in urls:
            self.assertIn("/odata/ExpectativasMercadoAnuais?$format=json&", u)
            self.assertIn("Indicador%20eq%20'Selic'%20and%20baseCalculo%20eq%200%20and%20", u)
            self.assertNotIn(" ", u)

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


def sintetica(nome):
    """[(data, valor ou None)] sintéticos das séries dos EUA, com histórico longo."""
    if nome == "RESH4R_XAW_N.WW":  # semanal, quarta-feira, US$ milhões
        d, linhas = dt.date(2002, 12, 18), []
        while d <= HOJE - dt.timedelta(days=5):
            linhas.append((d, 2900000 + (d.toordinal() % 7) * 1000))
            d += dt.timedelta(days=7)
        return linhas
    if nome == "A191RC":  # trimestral, dia 1 do trimestre, US$ milhões
        return [(dt.date(a, m, 1), 30000000 + ((a - 2002) * 100 + m) * 1000)
                for a in range(2002, 2027) for m in (1, 4, 7, 10) if (2002, 10) <= (a, m) <= (2026, 7)]
    if nome == "SOFR":  # dias úteis desde 03/04/2018, com um feriado vazio e o pico de 17/09/2019
        linhas = []
        for d in dias_uteis(dt.date(2018, 4, 3), HOJE - dt.timedelta(days=1)):
            v = {dt.date(2019, 9, 17): 5.25, dt.date(2019, 12, 31): 2.40}.get(
                d, 2.12 if d < dt.date(2021, 7, 29) else 3.91)
            linhas.append((d, None if d == dt.date(2018, 5, 28) else v))
        return linhas
    if nome.startswith("RXI_N.B."):  # câmbio em dias úteis, com a sexta-feira anterior como último dia
        return [(d, 8.28 if d < dt.date(2005, 7, 21) else 6.7) for d in dias_uteis(dt.date(2000, 1, 3), HOJE - dt.timedelta(days=3))]
    if nome in ("RESBME_N.D", "RESBM_N.D"):  # diárias (todos os dias): IOER até 28/07/2021, IORB depois
        d, fim, v = ((dt.date(2008, 10, 9), dt.date(2021, 7, 28), 2.10) if nome == "RESBME_N.D"
                     else (dt.date(2021, 7, 29), HOJE, 3.90))
        linhas = []
        while d <= fim:
            linhas.append((d, v))
            d += dt.timedelta(days=1)
        return linhas
    if nome == "ONRRP":
        return [(d, 120.5) for d in dias_uteis(dt.date(2013, 9, 23), HOJE - dt.timedelta(days=1))]
    if nome == "RESPPMA_N.WW":
        return [(d + dt.timedelta(days=2), v) for d, v in semanas(120, 6000000.0, HOJE - dt.timedelta(days=7), 1000.0)]
    raise AssertionError(nome)


def dias_uteis_desde(inicio):
    return [d for d in (inicio + dt.timedelta(days=i) for i in range((HOJE - inicio).days)) if d.weekday() < 5]


@functools.lru_cache
def pesquisa_focus(ini, fim):
    """Expectativa em linha reta: 5% no fim de 2000 e mais 0,25 a cada ano. Em dezembro some o ano corrente, como na fonte."""
    return focus_json(*((d.isoformat(), ano, 5 + (ano - 2000) * 0.25) for d in dias_uteis_desde(dt.date(ini, 1, 1)) if d.year <= fim
                        for ano in range(d.year + (d.month == 12), d.year + 3)))


def tesouro_csv(ano):
    """CSV anual com 3 Mo, 6 Mo, 2 Yr e 10 Yr desde 2000: cinco dias úteis por semana, do mais novo para o mais antigo."""
    linhas = []
    for seg, v in semanas(1450, 4.0, HOJE - dt.timedelta(days=7), 0.001):
        for k in range(5):
            d = seg + dt.timedelta(days=k)
            if d.year == ano and d >= dt.date(2000, 1, 1):
                linhas.append(f"{d:%m/%d/%Y},{v - 0.2 + k / 1000:.3f},{v - 0.1 + k / 1000:.3f},"
                              f"{v + k / 1000:.3f},{v + 0.5 + k / 1000:.3f}")
    return 'Date,"3 Mo","6 Mo","2 Yr","10 Yr"\n' + "\n".join(reversed(linhas)) + "\n"


ZIPS = {"h6": ("M2.M",), "h41": ("RESPPMA_N.WW", "RESH4R_XAW_N.WW"), "prates": ("RESBME_N.D", "RESBM_N.D"), "h10": ("RXI_N.B.CH", "RXI_N.B.JA")}


def resposta_frb(release, sem=(), trocar=None):
    """Zip sintético de uma publicação; `sem` omite séries e `trocar` substitui os pontos de algumas."""
    series = {}
    for nome in ZIPS[release]:
        if nome in sem:
            continue
        if nome == "M2.M":  # o XML data o mês no último dia
            pontos = [(dt.date(a, m, 28), v) for a, m, v in meses(40, 300.0)]
        else:
            pontos = (trocar or {}).get(nome) or sintetica(nome)
        mult = {"h6": "1e+09", "h41": "1000000", "prates": "1", "h10": "1"}[release]
        series[nome] = (mult, [(d.isoformat(), v, "A") for d, v in pontos])
    return frb_zip(series, release)


def resposta_sofr(pontos):
    return json.dumps({"refRates": [{"effectiveDate": d.isoformat(), "type": "SOFR", "percentRate": v}
                                    for d, v in reversed(pontos)]})


def xls_shiller(linhas):
    """Planilha .xls (BIFF8 dentro de OLE2) mínima, só com números: linhas = [(data, preço, dividendo|None)].

    Imita o ie_data.xls do Shiller: aba «Data», datas AAAA.MM em A, preço em B, dividendo em C, fração do ano em F."""
    import struct

    def reg(tipo, dados=b""):
        return struct.pack("<HH", tipo, len(dados)) + dados

    def numero(lin, col, v):
        return reg(0x203, struct.pack("<HHH", lin, col, 0) + struct.pack("<d", v))

    folha = reg(0x809, struct.pack("<HHHH", 0x600, 0x10, 0, 0))
    for k, (data, preco, div) in enumerate(linhas):
        lin = 8 + k
        ano, mes = int(data), round((data - int(data)) * 100)
        folha += numero(lin, 0, data) + numero(lin, 1, preco) + numero(lin, 5, ano + (mes - 0.5) / 12)
        if div is not None:
            folha += numero(lin, 2, div)
    folha += reg(0x0A)
    nome = b"Data"
    boundsheet_tam = 4 + 8 + len(nome)
    globais_tam = len(reg(0x809, b"\0" * 8)) + boundsheet_tam + len(reg(0x0A))
    globais = (reg(0x809, struct.pack("<HHHH", 0x600, 0x5, 0, 0))
               + reg(0x85, struct.pack("<IBB", globais_tam, 0, 0) + bytes([len(nome), 0]) + nome) + reg(0x0A))
    assert len(globais) == globais_tam
    fluxo = globais + folha
    fluxo = fluxo.ljust(max(8192, -(-len(fluxo) // 512) * 512), b"\0")
    n = len(fluxo) // 512
    f = 1
    while 128 * f < f + 1 + n:
        f += 1
    fim, livre = 0xFFFFFFFE, 0xFFFFFFFF
    ini = f + 1  # setores: 0..f-1 tabelas de alocação, f diretório, depois o fluxo
    fat = [0xFFFFFFFD] * f + [fim] + [ini + j + 1 for j in range(n - 1)] + [fim]
    fat += [livre] * (128 * f - len(fat))
    raiz = "Root Entry".encode("utf-16-le")
    nm = "Workbook".encode("utf-16-le")

    def entrada(nome_, tipo, comeco, tam):
        # nome (64), tamanho do nome, tipo, cor, irmãos e filho, CLSID, estado, datas, setor inicial, tamanho
        return (nome_.ljust(64, b"\0") + struct.pack("<H", len(nome_) + 2) + bytes([tipo, 1])
                + struct.pack("<III", livre, livre, livre) + b"\0" * 20 + b"\0" * 16
                + struct.pack("<IQ", comeco, tam)).ljust(128, b"\0")

    diretorio = (entrada(raiz, 5, fim, 0) + entrada(nm, 2, ini, len(fluxo))).ljust(512, b"\0")
    cab = (b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1" + b"\0" * 16 + struct.pack("<HHH", 0x3E, 3, 0xFFFE)
           + struct.pack("<HH", 9, 6) + b"\0" * 10 + struct.pack("<I", f) + struct.pack("<I", f)
           + struct.pack("<II", 0, 4096) + struct.pack("<II", fim, 0) + struct.pack("<II", fim, 0))
    cab += struct.pack("<109I", *(list(range(f)) + [livre] * (109 - f)))
    cab = cab.ljust(512, b"\0")
    return cab + b"".join(struct.pack("<I", x) for x in fat) + diretorio + fluxo


_XLS_LONGO = []


def xls_shiller_longa():
    """Planilha sintética mensal de 01/1871 a 09/2026 (preço e dividendo inventados), montada uma vez."""
    if not _XLS_LONGO:
        linhas = [(a + m / 100, 100.0 + 0.5 * k, 3.0 + 0.001 * k)
                  for k, (a, m) in enumerate((a, m) for a in range(1871, 2027) for m in range(1, 13) if (a, m) <= (2026, 9))]
        _XLS_LONGO.append(xls_shiller(linhas))
    return _XLS_LONGO[0]


def resposta_bea(pontos):
    return "%SeriesCode,Period,Value\r\n" + "".join(
        f'A191RC,{d.year}Q{(d.month - 1) // 3 + 1},"{v:,.0f}"\r\n' for d, v in pontos)


def global_coinpaprika(quando=None, total=2704.5e9, dominancia=58.37):
    """Resposta do GET /global do CoinPaprika (campos conforme a documentação)."""
    quando = quando or AGORA
    return json.dumps({"market_cap_usd": total, "volume_24h_usd": 6.4e10, "bitcoin_dominance_percentage": dominancia,
                       "cryptocurrencies_number": 1587, "market_cap_change_24h": 1.98,
                       "last_updated": int(quando.timestamp())})


def busca_falsa(falhar=()):
    """Devolve uma função de busca que responde no formato real de cada fonte, sem rede.

    `falhar`: trechos de endereço (ou nomes de série do Federal Reserve Board, que somem do zip)."""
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
        if "api.coinpaprika.com" in url:
            return global_coinpaprika()
        if "home.treasury.gov" in url:
            return tesouro_csv(int(url.split("field_tdr_date_value=")[1][:4]))
        if "api.bls.gov" in url:
            ini, fim = (int(url.split(k)[1][:4]) for k in ("startyear=", "endyear="))
            itens = [{"year": str(a), "period": f"M{m:02d}", "value": str(v)}
                     for a, m, v in meses(322, 300.0) if ini <= a <= fim]
            return json.dumps({"status": "REQUEST_SUCCEEDED", "Results": {"series": [{"data": itens[::-1]}]}})
        if "federalreserve.gov" in url:
            return resposta_frb(url.split("/releases/")[1].split("/")[0], sem=falhar)
        if "rates/secured/sofr" in url:
            return resposta_sofr([p for p in sintetica("SOFR") if p[1] is not None])
        if "rates/unsecured/effr" in url:  # como na fonte: valor único (5,00 e, de 03/08/2007 em diante, 4,25) até 15/12/2008; depois, faixa
            return json.dumps({"refRates": [
                {"effectiveDate": d.isoformat(), "type": "EFFR", "percentRate": 4.0,
                 **({"targetRateFrom": 4.0, "targetRateTo": 4.25} if d > dt.date(2008, 12, 15) else {"targetRateFrom": 5.0 if d < dt.date(2007, 8, 3) else 4.25})}
                for d in dias_uteis_desde(dt.date(2000, 7, 3))]})
        if "rp/results" in url:
            return json.dumps({"repo": {"operations": [
                {"operationDate": d.isoformat(), "operationType": "Reverse Repo", "term": "Overnight",
                 "operationMethod": "Fixed Rate", "auctionStatus": "Results",
                 "details": [{"securityType": "Treasury", "amtAccepted": v * 1e9}]} for d, v in sintetica("ONRRP")]}})
        if "apps.bea.gov" in url:
            return resposta_bea(sintetica("A191RC"))
        if url == col.URL_SHILLER:
            return xls_shiller_longa()
        if "olinda.bcb.gov.br" in url:
            return pesquisa_focus(*(int(url.split(k)[1][:4]) for k in ("ge%20'", "le%20'")))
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
            if "/YC/" in url:  # juro à vista diário (aqui um ponto por semana): AAAA-MM-DD
                valor0 = 2.0 if "SR_2Y" in url else 2.6
                lin = [f"YC.B,B,{d.isoformat()},{v:.6f},A" for d, v in semanas(1180, valor0, HOJE - dt.timedelta(days=7), 0.001)]
            elif "/FM/" in url:  # taxa de depósito: todos os dias; ida e volta de dois dias em out/2008
                troca = {dt.date(2008, 10, 8): 2.75}
                lin = [f"FM.D,D,{d.isoformat()},{troca.get(d, 3.25)},A" for d in
                       (dt.date(1999, 1, 1) + dt.timedelta(days=i) for i in range((HOJE - dt.date(1999, 1, 1)).days + 1))]
            elif "/ILM/" in url:
                lin = [f"ILM.W,W,{d.isocalendar()[0]}-W{d.isocalendar()[1]:02d},{v},A" for d, v in semanas(120, 5900000.0, HOJE - dt.timedelta(days=7), 100.0)]
            else:
                lin = [f"BSI.M,M,{a}-{m:02d},{v},A" for a, m, v in meses(40, 17000000.0, (2026, 8), 1000.0)]
            return "KEY,FREQ,TIME_PERIOD,OBS_VALUE,OBS_STATUS\r\n" + "\r\n".join(lin) + "\r\n"
        if "data.bis.org" in url:
            return juros_do_bis()
        if "sdmx.oecd.org" in url:
            return ocde_csv(*((f"{a}-{m:02d}", v) for a, m, v in meses(310, 1.0, passo=0.01)))
        if "e-stat.go.jp" in url:
            return estat_json(*((f"{a}{m:02d}00", str(v)) for a, m, v in meses(322, -0.9, passo=0.01)))
        raise AssertionError(f"endereço inesperado: {url}")

    buscar.chamadas = chamadas
    return buscar


@functools.lru_cache
def juros_do_bis():
    """Japão em dias úteis, com as épocas em que o BIS não traz valor, e China em todos os dias, como no arquivo real."""
    nivel = lambda d: (0.25 if d < dt.date(2001, 3, 19) else None if d < dt.date(2006, 3, 9) else 0.05 if d < dt.date(2013, 4, 4) else None if d < dt.date(2016, 9, 21)
                       else -0.1 if d < dt.date(2024, 3, 21) else 1.5)
    dias = [(d, nivel(d)) for d in dias_uteis_desde(dt.date(2000, 8, 11))]
    china = [(dt.date(2000, 1, 1) + dt.timedelta(days=i)).isoformat() for i in range((HOJE - dt.date(2000, 1, 1)).days)]
    return bis_zip(*(("D: Daily", "JP: Japan", d.isoformat(), v) for d, v in dias if v is not None),
                   *(("D: Daily", "CN: China", d, 5.85 if d < "2010-10-20" else 5.56 if d < "2015-10-24" else 4.4 if d < "2020-02-20" else 3.4 if d < "2025-05-20" else 3) for d in china))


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
        self.assertFalse(any("ice.com" in u for u in buscar.chamadas))
        self.assertEqual(s["series_ok"], len(CATALOGO) - 1)

    def test_selic_sem_datas_futuras_e_semanal(self):
        p = self.completa["series"]["juros_br_selic"]["pontos"]
        self.assertEqual(p[0][0], "2000-01-05")
        self.assertEqual(p[-1][0], "2026-11-15")

    def test_juros_basicos_semanais_com_fim_de_mes(self):
        s = self.completa["series"]
        fed, bce = (dict(map(tuple, s[i]["pontos"])) for i in ("juros_eua_fed", "juros_ea_bce"))
        self.assertEqual((s["juros_eua_fed"]["status"], s["juros_ea_bce"]["status"]), ("ok", "ok"))
        self.assertEqual((fed["2007-07-31"], fed["2007-08-03"]), (5.0, 4.25))  # fim de mês e última sexta da semana
        self.assertEqual(min(bce), "2000-01-02")   # o que vem antes do início do catálogo é cortado
        self.assertIn("2026-10-31", bce)           # sábado: só entra por ser fim de mês
        self.assertEqual(set(bce.values()), {3.25})  # a mudança técnica de 08/10/2008 some na redução semanal
        self.assertEqual(s["juros_eua_fed"]["fonte"], "Federal Reserve Bank of New York (EFFR.targetRateTo)")

    def test_juro_do_japao_tem_um_ponto_no_comeco_de_cada_epoca_sem_juro_fixado(self):
        b = self.completa["series"]["juros_jp_boj"]
        self.assertEqual((b["status"], b["fonte"], b["ultimo_dado"]), ("ok", "BIS (WS_CBPOL, D.JP), com dado do Banco do Japão, completado pelo market-lab nas épocas sem juro fixado", "2026-11-13"))
        antes = [(p, q) for p, q in zip(b["pontos"], b["pontos"][1:]) if (dt.date.fromisoformat(q[0]) - dt.date.fromisoformat(p[0])).days > 10]
        self.assertEqual(antes, [(["2000-01-01", 0], ["2000-08-11", 0.25]), (["2001-03-19", 0], ["2006-03-09", 0.05]),
                                 (["2013-04-03", 0.05], ["2016-02-16", -0.1]), (["2016-02-16", -0.1], ["2016-09-23", -0.1])])
        self.assertIn(["2024-03-21", 1.5], b["pontos"], "o dia em que o juro novo passou a valer, uma quinta-feira, fica na série")

    def test_series_da_china_dizem_a_fonte_e_guardam_o_dia_da_mudanca(self):
        s = self.completa["series"]
        self.assertEqual({i: (s[i]["status"], s[i]["fonte"]) for i in ("juros_cn_1a", "infl_cn_12m", "fx_usdcny")},
                         {"juros_cn_1a": ("ok", "BIS (WS_CBPOL, D.CN), com dado do Banco Popular da China"),
                          "infl_cn_12m": ("ok", "OCDE (Consumer price indices, G20, CHN.M.N.CPI.PA._T.N.GY)"),
                          "fx_usdcny": ("ok", "Federal Reserve Board (H.10, RXI_N.B.CH)")})
        juro, cambio = (s[i]["pontos"] for i in ("juros_cn_1a", "fx_usdcny"))
        self.assertEqual([q for p, q in zip(juro, juro[1:]) if q[1] != p[1]], [["2010-10-20", 5.56], ["2015-10-24", 4.4], ["2020-02-20", 3.4], ["2025-05-20", 3]])
        semanas = [dt.date.fromisoformat(d).isocalendar()[:2] for d, _ in cambio]
        self.assertEqual(len(semanas), len(set(semanas)), "o câmbio diário vira um ponto por semana")

    def test_salto_maior_que_qualquer_decisao_segura_so_o_juro_da_china(self):
        """Se o BIS trocar o juro de empréstimo (3%) pelo de um dia (1,25%), a página não pode dar o segundo pelo primeiro."""
        juros = [s for s in CATALOGO if s["id"] in ("juros_cn_1a", "juros_jp_boj")]

        def com(ultimo):
            original = juros_do_bis()
            with zipfile.ZipFile(io.BytesIO(original)) as z:
                texto = z.read(z.namelist()[0]).decode()
            dia = (HOJE - dt.timedelta(days=1)).isoformat()
            texto = re.sub(rf"(D: Daily,CN: China,{dia}),3,", rf"\g<1>,{ultimo},", texto)
            saida = io.BytesIO()
            with zipfile.ZipFile(saida, "w") as z:
                z.writestr("x.csv", texto)
            falsa = busca_falsa()
            novo = col.coletar(juros, lambda u: saida.getvalue() if "WS_CBPOL" in u else falsa(u), self.completa, AGORA)
            self.assertEqual(novo["series"]["juros_jp_boj"]["status"], "ok", "o Japão, no mesmo arquivo, segue")
            return novo["series"]["juros_cn_1a"]

        b = com("1.25")
        self.assertEqual((b["status"], b["pontos"]), ("anterior", self.completa["series"]["juros_cn_1a"]["pontos"]))
        self.assertIn("salto maior que 1.2", b["motivo"])
        self.assertEqual(com("2.75")["status"], "ok", "um corte comum passa")

    def test_selic_esperada_e_sempre_a_de_um_ano_depois(self):
        b = self.completa["series"]["juros_br_focus"]
        self.assertEqual((b["status"], b["pontos"][0][0], b["ultimo_dado"]), ("ok", "2000-08-11", "2026-11-13"))
        for d, v in b["pontos"]:   # a expectativa da busca falsa anda em linha reta: o valor é o ponto da reta 365 dias depois
            alvo = dt.date.fromisoformat(d) + dt.timedelta(days=365)
            self.assertAlmostEqual(v, 5 + (alvo.year - 1 + alvo.timetuple().tm_yday / 365 - 2000) * 0.25, delta=0.006, msg=d)
        self.assertEqual(b["fonte"], "Cálculo do market-lab com a pesquisa Focus, do Banco Central do Brasil")

    def test_pesquisa_focus_com_defeito_fica_com_o_bloco_anterior_e_nao_trava_as_outras_series(self):
        base, serie = busca_falsa(), [s for s in CATALOGO if s["id"] in ("juros_br_selic", "juros_br_focus")]
        bom = self.completa["series"]["juros_br_focus"]["pontos"]

        def coletar(mexer, anterior=self.completa, quando=AGORA):   # mexer: muda as linhas da resposta da API, janela a janela
            def buscar(u):
                return base(u) if "olinda" not in u else json.dumps({"value": mexer(json.loads(base(u))["value"])})
            return col.coletar(serie, buscar, anterior, quando)["series"]["juros_br_focus"]
        maior = {"series": {"juros_br_focus": {"status": "ok", "pontos": bom + [["2027-01-01", 5.0]] * 100}}}
        casos = {
            "último dado há 33 dias": dict(mexer=lambda l: l, quando=AGORA + dt.timedelta(days=30)),
            "sem valores a partir de 2010": dict(mexer=lambda l: [] if l and l[0]["Data"][:4] == "2010" else l),
            "pontos, mínimo 1300": dict(mexer=lambda l: [x for x in l if not "2012-06" < x["Data"] < "2015"]),
            "encolheu de 1471 para 1371": dict(mexer=lambda l: l, anterior=maior),
            "em 2020-11-06 fora da faixa": dict(mexer=lambda l: [{**x, "Mediana": 145} if (x["Data"], x["DataReferencia"]) == ("2020-11-06", "2021") else x for x in l]),
            "duas medianas para 2010": dict(mexer=lambda l: l + [{**x, "Mediana": 9} for x in l[:1]] if l[0]["Data"][:4] == "2010" else l),
            "KeyError": dict(mexer=lambda l: [{k: v for k, v in x.items() if k != "Mediana"} for x in l]),
        }
        for motivo, caso in casos.items():
            b = coletar(**caso)
            self.assertEqual(b["status"], "anterior", motivo)
            self.assertIn(motivo, b["motivo"])
        self.assertEqual(coletar(lambda l: l)["pontos"], bom)
        self.assertEqual(coletar(lambda l: l, anterior=None)["status"], "ok")   # a primeira coleta não tem bloco anterior

    def test_resposta_com_defeito_nao_impede_a_publicacao_das_outras_series(self):
        """Uma série de cada fonte responde cortada, parada ou com um valor absurdo, em duas coletas seguidas."""
        por_fonte = {s["fonte"]: s for s in CATALOGO if s["fonte"] != "derivada" and s.get("coletar") is not False and not s.get("opcional")}
        self.assertEqual(set(por_fonte), {"yahoo", "tesouro", "bls", "frb", "nyfed", "bcb", "focus", "eurostat", "bce", "bis", "estat", "ocde", "shiller", "composta"})
        limite = (HOJE - dt.timedelta(days=420)).isoformat()
        estragos = {"encolheu": lambda p: p[len(p) // 8:], "último dado há": lambda p: [x for x in p if x[0] <= limite],
                    "fora da faixa": lambda p: [(d, -9e14) if 0 <= i - len(p) // 2 < 7 else (d, v) for i, (d, v) in enumerate(p)]}
        ler_pontos, buscar = col.buscar_pontos, busca_falsa()
        for fonte, ruim in por_fonte.items():
            boa = next(s for s in CATALOGO if s["id"] == ("juros_br_selic" if ruim["id"] == "infl_br_12m" or fonte != "bcb" else "infl_br_12m"))
            catalogo, estragada = [boa, ruim], (ruim["componentes"][0] if fonte == "composta" else ruim)["codigo"]
            for motivo, estragar in estragos.items():
                def estragados(serie, *resto):
                    p = sorted(ler_pontos(serie, *resto))
                    return estragar(p) if serie["codigo"] == estragada else p
                publicado = {**self.completa, "series": {s["id"]: self.completa["series"][s["id"]] for s in catalogo}}
                for vez in (1, 2):
                    with self.subTest(fonte=fonte, defeito=motivo, coleta=vez), mock.patch.object(col, "buscar_pontos", estragados):
                        novo = col.coletar(catalogo, buscar, publicado, AGORA)
                        b = novo["series"][ruim["id"]]
                        self.assertEqual((b["status"], b["pontos"]), ("anterior", self.completa["series"][ruim["id"]]["pontos"]))
                        self.assertIn(motivo, b["motivo"])
                        self.assertEqual(novo["series"][boa["id"]]["status"], "ok")
                        self.assertEqual(aceite.validar(novo, catalogo, HOJE, publicado), [])
                        publicado = novo

    def test_base_que_estraga_a_conta_fica_anterior_com_a_derivada(self):
        """A fonte troca a unidade ou abre um buraco: a base passa na própria conferência, e quem acusa é a conta."""
        ids, ler_pontos = {s["id"]: s for s in CATALOGO}, col.buscar_pontos
        estragos = {"fora da faixa": lambda p: p[:-20] + [(d, v * 1000) for d, v in p[-20:]],
                    "encolheu": lambda p: p[:-28] + p[-14:]}
        for ruim, derivada, motivo in (("cpi_eua", "infl_eua_12m", "fora da faixa"), ("idx_xlk", "rel_xlp_xlk", "fora da faixa"),
                                       ("cpi_eua", "infl_eua_12m", "encolheu")):
            def estragados(serie, *resto):
                p = sorted(ler_pontos(serie, *resto))
                return estragos[motivo](p) if serie["codigo"] == ids[ruim]["codigo"] else p
            presas = {derivada, *ids[derivada]["derivada_de"]}
            catalogo = [s for s in CATALOGO if s["id"] in presas | {"idx_sp500"}]
            publicado = {**self.completa, "series": {s["id"]: self.completa["series"][s["id"]] for s in catalogo}}
            for vez in (1, 2):
                with self.subTest(base=ruim, defeito=motivo, coleta=vez), mock.patch.object(col, "buscar_pontos", estragados):
                    novo = col.coletar(catalogo, busca_falsa(), publicado, AGORA)
                    for sid in presas:
                        b = novo["series"][sid]
                        self.assertEqual((b["status"], b["pontos"]), ("anterior", self.completa["series"][sid]["pontos"]), sid)
                        self.assertIn(motivo, b["motivo"])
                        self.assertIn(derivada, b["motivo"])
                    self.assertEqual(novo["series"]["idx_sp500"]["status"], "ok")
                    self.assertEqual(aceite.validar(novo, catalogo, HOJE, publicado), [])
                    publicado = novo

    def test_diaria_do_tesouro_reduzida_para_semanal(self):
        p = self.completa["series"]["juros_eua_10a"]["pontos"]
        self.assertEqual(p[0][0], "2000-01-07")
        self.assertEqual(len(p), (dt.date(2026, 11, 13) - dt.date(2000, 1, 7)).days // 7 + 1)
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
        self.assertEqual(len(esperado), 310)
        real = dict(map(tuple, s["juros_br_real"]["pontos"]))
        ipca = dict(map(tuple, s["infl_br_12m"]["pontos"]))
        self.assertAlmostEqual(real["2026-10-01"], 13.75 - ipca["2026-10-01"])
        self.assertEqual(s["juros_br_real"]["status"], "ok")

    def test_valores_com_quatro_algarismos(self):
        for d, v in self.completa["series"]["juros_eua_10a"]["pontos"]:
            self.assertEqual(v, fontes.arredondar(v, 4))

    def test_falha_de_uma_serie_vira_anterior_com_bloco_antigo(self):
        anterior = json.loads(json.dumps(self.completa))
        anterior["series"]["cpi_eua"]["pontos"][-1][1] = 630.0  # marca para reconhecer o bloco antigo
        depois = AGORA + dt.timedelta(days=1)
        s = col.coletar(CATALOGO, busca_falsa(falhar=("CUSR0000SA0",)), anterior, depois)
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
        s1 = col.coletar(CATALOGO, busca_falsa(falhar=("CUSR0000SA0",)), self.completa, dia1)
        self.assertEqual(s1["series"]["cpi_eua"]["anterior_desde"], dia1.date().isoformat())
        self.assertNotIn("anterior_desde", s1["series"]["liq_eua_m2"])
        dia4 = AGORA + dt.timedelta(days=4)
        s4 = col.coletar(CATALOGO, busca_falsa(falhar=("CUSR0000SA0",)), s1, dia4)
        self.assertEqual(s4["series"]["cpi_eua"]["anterior_desde"], dia1.date().isoformat())
        # Voltando a responder, o bloco novo não carrega a marca.
        s5 = col.coletar(CATALOGO, busca_falsa(), s4, AGORA + dt.timedelta(days=5))
        self.assertNotIn("anterior_desde", s5["series"]["cpi_eua"])

    def test_derivada_herda_anterior_desde_da_base(self):
        dia1 = AGORA + dt.timedelta(days=1)
        s1 = col.coletar(CATALOGO, busca_falsa(falhar=("CUSR0000SA0",)), self.completa, dia1)
        d1 = s1["series"]["infl_eua_12m"]
        self.assertEqual((d1["status"], d1["anterior_desde"]), ("anterior", dia1.date().isoformat()))
        self.assertNotIn("anterior_desde", s1["series"]["liq_eua_m2_var12m"])  # base ok
        dia4 = AGORA + dt.timedelta(days=4)
        s4 = col.coletar(CATALOGO, busca_falsa(falhar=("CUSR0000SA0",)), s1, dia4)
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
        s1 = col.coletar(CATALOGO, busca_falsa(falhar=("CUSR0000SA0",)), self.completa, dia1)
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
            s3 = col.coletar(CATALOGO, busca_falsa(falhar=("CUSR0000SA0",)), s1, dia3)
        finally:
            fontes.calcular_derivada = original
        self.assertEqual(disparos, [1])  # passou pelo caminho de _reaproveitar
        b = s3["series"]["infl_eua_12m"]
        self.assertEqual((b["status"], b["anterior_desde"]), ("anterior", dia1.date().isoformat()))

    def test_arquivo_anterior_sem_o_campo_nas_derivadas(self):
        # Arquivo da versão antiga: derivada "anterior" sem anterior_desde; a base tem a data.
        dia1, dia2 = AGORA + dt.timedelta(days=1), AGORA + dt.timedelta(days=2)
        s1 = col.coletar(CATALOGO, busca_falsa(falhar=("CUSR0000SA0",)), self.completa, dia1)
        del s1["series"]["infl_eua_12m"]["anterior_desde"]
        s2 = col.coletar(CATALOGO, busca_falsa(falhar=("CUSR0000SA0",)), s1, dia2)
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

    def test_bloco_antigo_do_fred_nao_e_reaproveitado(self):
        anterior = json.loads(json.dumps(self.completa))
        anterior["series"]["cpi_eua"].update(fonte="FRED, Federal Reserve Bank of St. Louis (CPIAUCSL)",
                                             url_fonte="https://fred.stlouisfed.org/series/CPIAUCSL")
        anterior["series"]["infl_eua_12m"]["url_fonte"] = "https://fred.stlouisfed.org/series/CPIAUCSL"
        s = col.coletar(CATALOGO, busca_falsa(falhar=("CUSR0000SA0",)), anterior, AGORA)
        for sid in ("cpi_eua", "infl_eua_12m"):
            self.assertEqual((s["series"][sid]["status"], s["series"][sid]["pontos"]), ("sem dados", []), sid)

    def test_nenhum_endereco_do_fred(self):
        buscar = busca_falsa()
        s = col.coletar(CATALOGO, buscar, None, AGORA)
        textos = buscar.chamadas + [b["url_fonte"] + b["fonte"] for b in s["series"].values()]
        self.assertFalse([t for t in textos if "stlouis" in t.lower() or "FRED" in t])
        # O arquivo do Tesouro e os zips do Federal Reserve Board são baixados uma vez só.
        repetidos = [u for u in buscar.chamadas if u.startswith(col.HOSTS_REAPROVEITADOS)]
        self.assertEqual(len(repetidos), len(set(repetidos)))

    def test_ano_passado_vazio_no_tesouro_derruba_a_serie(self):
        base = busca_falsa()

        def buscar(url):
            if "field_tdr_date_value=2010" in url:
                return 'Date,"2 Yr","10 Yr"\n'
            return base(url)
        s = col.coletar(CATALOGO, buscar, self.completa, AGORA)
        b = s["series"]["juros_eua_2a"]
        self.assertEqual(b["status"], "anterior")
        self.assertIn("2010", b["motivo"])

    def test_bls_vai_como_post(self):
        pedidos = []

        class Resposta:
            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False

            def read(self):
                return b"{}"

        def abrir(req, timeout):
            pedidos.append(req)
            return Resposta()
        with mock.patch.object(col.urllib.request, "urlopen", abrir):
            col.baixar(col.URL_BLS + "#seriesid=CUSR0000SA0&startyear=2000&endyear=2009")
        self.assertEqual(pedidos[0].full_url, col.URL_BLS)
        self.assertEqual(pedidos[0].get_method(), "POST")
        self.assertEqual(json.loads(pedidos[0].data),
                         {"seriesid": ["CUSR0000SA0"], "startyear": "2000", "endyear": "2009"})

    def test_resposta_malformada_conta_como_falha(self):
        def buscar(url):
            if "/releases/h6/" in url:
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
        # relógio parado em AGORA: as respostas falsas terminam nessa data e, com o relógio real, ficariam velhas
        with tempfile.TemporaryDirectory() as pasta, mock.patch.object(col, "coletar", functools.partial(col.coletar, agora_utc=AGORA)):
            caminho = os.path.join(pasta, "sub", "mercados.json")
            self.assertEqual(col.main(busca_falsa(), caminho, pausa=0), 0)
            bruto = Path(caminho).read_text(encoding="utf-8")
            self.assertNotIn("\n", bruto)
            self.assertNotIn('", "', bruto)
            self.assertEqual(col.main(busca_falsa(falhar=("RESPPMA_N.WW",)), caminho, pausa=0), 0)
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

    def test_semana_inteira_sem_pregao_nao_atrasa_a_serie(self):
        # Xangai ficou fechada de 14 a 22/02/2026: no domingo, a barra mais nova ainda era a de 07/02, com 15 dias.
        por_id = {s["id"]: s for s in CATALOGO}
        for sid in ("idx_xangai", "idx_nikkei", "idx_kospi", "idx_taiex", "idx_jakarta"):
            b = self.amostra["series"][sid]
            ultimo = dt.date.fromisoformat(b["ultimo_dado"])
            self.assertEqual(aceite.defeitos(por_id[sid], b, ultimo + dt.timedelta(days=16)), [], sid)
            self.assertIn("máximo 16", " ".join(aceite.defeitos(por_id[sid], b, ultimo + dt.timedelta(days=17))), sid)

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
        # dois widgets dentro dos cartões (montarTV) e o candle em tela cheia (abrirCandle)
        self.assertEqual(self.HTML.count("temaSistema()"), 3)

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


class CandleTelaCheiaTests(unittest.TestCase):
    """Teste TEXTUAL do index.html: o candle em tela cheia só carrega depois do clique e usa o widget Advanced Chart em velas."""
    HTML = (Path(__file__).resolve().parents[1] / "monitor" / "mercados" / "index.html").read_text(encoding="utf-8")

    def corpo(self, nome):
        i = self.HTML.index(f"function {nome}(")
        return self.HTML[i:self.HTML.index("\nfunction ", i + 10)] if "\nfunction " in self.HTML[i + 10:] else self.HTML[i:]

    def test_widget_so_no_clique_e_em_velas(self):
        f = self.corpo("abrirCandle")
        self.assertIn("embed-widget-advanced-chart.js", f)
        self.assertIn('style: "1"', f)       # velas
        self.assertIn('interval: "D"', f)
        self.assertIn("temaSistema()", f)
        # nenhum script do TradingView é criado fora de funções chamadas por clique
        self.assertEqual(self.HTML.count("embed-widget-advanced-chart.js"), 2)   # montarTV (modo Avançado) e abrirCandle

    def test_icone_discreto_com_nome_acessivel(self):
        self.assertIn('class="abre-candle" data-candle', self.HTML)
        self.assertIn("Ver as velas (candle) em tela cheia (TradingView)", self.HTML)
        self.assertIn("button.abre-candle", self.HTML)

    def test_esc_fecha_a_camada_antes_do_cartao(self):
        f = self.corpo("abrirCandle")
        self.assertIn('document.addEventListener("keydown", tecla, true)', f)   # captura: roda antes do Esc do cartão
        self.assertIn("e.preventDefault()", f)

    def test_camada_com_foco_preso_e_restaurado(self):
        f = self.corpo("abrirCandle")
        for trecho in ('role", "dialog"', "aria-modal", "inert", "fechar.focus()", "volta.focus"):
            self.assertIn(trecho, f)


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

    # 5. resposta que não é o formato esperado
    def test_html_num_componente_derruba_a_composta(self):
        def buscar(url):
            if "/releases/prates/" in url:
                return b"<html>Too many requests</html>"
            return busca_falsa()(url)
        s = col.coletar(CATALOGO, buscar, None, AGORA)
        b = s["series"]["liq_sofr_iorb"]
        self.assertEqual(b["status"], "sem dados")
        self.assertIn("RESBME_N.D", b["motivo"])

    # 6. falha parcial: atomicidade
    def test_falha_de_um_componente_mantem_o_bloco_anterior_inteiro(self):
        anterior = json.loads(json.dumps(self.completa))
        anterior["series"]["liq_reservas_pib"]["pontos"][-1][1] = 7.77  # marca o bloco antigo
        s = col.coletar(CATALOGO, busca_falsa(falhar=("apps.bea.gov",)), anterior, AGORA + dt.timedelta(days=1))
        b = s["series"]["liq_reservas_pib"]
        self.assertEqual(b["status"], "anterior")
        self.assertEqual(b["pontos"], anterior["series"]["liq_reservas_pib"]["pontos"])
        self.assertIn("A191RC", b["motivo"])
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
    def _coletar_com_pib_de_idade(self, dias, anterior=None):
        """Coleta com o PIB cujo último ponto tem `dias` de idade em AGORA; o resto vem da busca falsa."""
        pib = [("2002-10-01", 20000.0), ((HOJE - dt.timedelta(days=dias)).isoformat(), 33056.203)]
        with mock.patch.object(fontes, "ler_bea", lambda texto, codigo: [(d, v * 1000) for d, v in pib]):
            return col.coletar(CATALOGO, busca_falsa(), anterior, AGORA)

    def test_idade_maxima_do_pib(self):
        self.assertEqual(self.POR_ID["liq_reservas_pib"]["componentes"][1]["idade_maxima_dias"], 300)
        for dias, status in ((299, "ok"), (300, "ok"), (301, "sem dados")):
            b = self._coletar_com_pib_de_idade(dias)["series"]["liq_reservas_pib"]
            self.assertEqual(b["status"], status, dias)
        self.assertIn("A191RC", b["motivo"])
        # Com arquivo anterior, o PIB velho deixa a série em "anterior" (o aceite continua aprovando).
        s = self._coletar_com_pib_de_idade(301, self.completa)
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
            if "rates/secured/sofr" in url:
                return resposta_sofr([p for p in sintetica("SOFR")
                                      if p[1] is not None and p[0] < dt.date(2026, 11, 1)])
            return base(url)

        def ioer_ate(corte):
            def buscar(url):
                if "/releases/prates/" in url:
                    ioer = [p for p in sintetica("RESBME_N.D") if p[0] < corte]
                    return resposta_frb("prates", trocar={"RESBME_N.D": ioer})
                return base(url)
            return buscar
        ioer_truncado = ioer_ate(dt.date(2019, 1, 1))
        ioer_cortado_em_2021 = ioer_ate(dt.date(2021, 1, 1))  # acima de min_pontos, mas encolhe mais de 5%
        for buscar, trecho in ((sofr_parado, "último dado há"), (ioer_truncado, "mínimo 2000"),
                               (ioer_cortado_em_2021, "encolheu")):
            s = col.coletar(CATALOGO, buscar, self.completa, AGORA)
            b = s["series"]["liq_sofr_iorb"]
            self.assertEqual(b["status"], "anterior", trecho)
            self.assertIn(trecho, b["motivo"])
            self.assertEqual(aceite.validar(s, CATALOGO, HOJE, anterior=self.completa), [], trecho)

    # 11. primeira coleta sem bloco anterior
    def test_primeira_coleta_com_falha_sai_sem_dados(self):
        s = col.coletar(CATALOGO, busca_falsa(falhar=("rates/secured/sofr",)), None, AGORA)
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

    def test_conjunto_de_tensao_financeira(self):
        c = {x["id"]: x for x in self.CFG["conjuntos"]}["tensao-financeira"]
        self.assertEqual(len(c["graficos"]), 4)
        self.assertTrue(all(g.get("iniciante") for g in c["graficos"]))
        # Só séries já coletadas por outros conjuntos; nada de FRED nem de spread de crédito (licença).
        usadas = {s for g in c["graficos"] for s in g["series"]}
        self.assertEqual(usadas, {"risco_vix", "idx_sp500", "juros_eua_10a2a", "liq_sofr_iorb"})
        self.assertNotIn("risco_hy", usadas)
        palavras_proibidas = (" vai ", " deve ", "sinal", "oportunidade", "barato", " alvo", "alerta")
        for g in c["graficos"]:
            for k in ("o_que_e", "como_ler", "ja_se_observou"):
                self.assertTrue(g.get(k), f"{g['id']}: {k}")
                for p in palavras_proibidas:
                    self.assertNotIn(p, " " + g[k].lower() + " ", f"{g['id']}/{k}: {p!r}")
        textos = [c["nao_diz"], c["subtitulo"]] + [n["texto"] for n in c["notas"]]
        for t in textos:
            for p in palavras_proibidas:
                self.assertNotIn(p, " " + t.lower() + " ", p)
        self.assertIn("Não é recomendação de investimento", c["nao_diz"])
        # A opinião de terceiros fica separada, com nível D explicado, e sem imagem nem link da fonte.
        opiniao = [n for n in c["notas"] if "Opinião de terceiros" in n["texto"]]
        self.assertEqual(len(opiniao), 1)
        self.assertIn("Nível D (opinião, imprensa, redes sociais)", opiniao[0]["texto"])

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

    def test_cartoes_cripto_com_candle_em_tela_cheia_e_cursor(self):
        # Os campos novos só valem com o que a página exige para usá-los.
        for c in self.CFG["conjuntos"]:
            for g in c.get("graficos", []):
                if g.get("tv_tela_cheia"):
                    self.assertTrue(g.get("simbolo_tv"), f"{g['id']}: o ícone abre o símbolo do TradingView")
                if g.get("padrao") == "proprio":
                    self.assertTrue(g.get("serie_alternativa"), f"{g['id']}: padrão próprio exige série própria")
                if "cursor" in g:
                    self.assertEqual(g["cursor"], "rico", g["id"])
                    self.assertTrue(g.get("series"), f"{g['id']}: o cursor com quadro lê a série própria")
        bit = {g["id"]: g for g in {x["id"]: x for x in self.CFG["conjuntos"]}["bitcoin-ciclos"]["graficos"]}
        for gid in ("btc-tv", "btc-ethbtc", "btc-dominancia", "btc-total"):
            self.assertTrue(bit[gid].get("tv_tela_cheia"), gid)
        for gid in ("btc-tv", "btc-ethbtc"):   # os dois com série própria abrem nela, com o cursor com quadro
            self.assertEqual((bit[gid]["padrao"], bit[gid]["cursor"]), ("proprio", "rico"), gid)
        for gid, serie in (("btc-dominancia", "cripto_dominancia_btc"), ("btc-total", "cripto_valor_total")):
            # série própria de instantâneos diários: o cartão fica no widget até haver 30 dias de histórico
            self.assertEqual((bit[gid]["series"], bit[gid]["serie_alternativa"], bit[gid]["padrao"], bit[gid]["minimo_pontos_proprio"]),
                             ([serie], serie, "proprio", 30), gid)
            self.assertEqual((bit[gid]["cursor"], bit[gid]["cursor_topo"]), ("rico", False), gid)
        palavras_proibidas = (" vai ", " deve ", "sinal", "oportunidade", "barato", " alvo")
        for gid in ("btc-tv", "btc-ethbtc", "btc-dominancia", "btc-total"):
            g = bit[gid]
            textos = [g.get(k, "") for k in ("o_que_e", "como_ler", "como_ler_avancado", "ja_se_observou")]
            if g.get("em_reais"):
                textos += [g["em_reais"].get(k, "") for k in ("o_que_e", "como_ler", "ja_se_observou")]
            for p in palavras_proibidas:
                self.assertNotIn(p, " " + " ".join(textos).lower() + " ", f"{gid}: {p!r}")

    def test_cartoes_forex_e_visao_geral_com_candle_em_tela_cheia_e_cursor(self):
        por_conjunto = {x["id"]: {g["id"]: g for g in x["graficos"]} for x in self.CFG["conjuntos"]}
        fx = por_conjunto["forex"]
        ids_fx = ("fx-usdbrl", "fx-eurbrl", "fx-eurusd", "fx-usdjpy", "fx-gbpusd")
        vg = por_conjunto["visao-geral"]
        cartoes = [fx[i] for i in ids_fx] + [vg["vg-usdbrl"], vg["vg-btc"]]
        palavras_proibidas = (" vai ", " deve ", "sinal", "oportunidade", "barato", " alvo")
        for g in cartoes:
            gid = g["id"]
            self.assertTrue(g.get("tv_tela_cheia"), gid)
            self.assertEqual((g["padrao"], g["cursor"]), ("proprio", "rico"), gid)
            texto = " ".join(g.get(k, "") for k in ("o_que_e", "como_ler", "como_ler_avancado", "ja_se_observou"))
            self.assertIn("ícone de velas, no canto do cartão", texto, gid)   # o cartão explica o ícone
            self.assertIn("Origem do gráfico", texto, gid)
            for p in palavras_proibidas:
                self.assertNotIn(p, " " + texto.lower() + " ", f"{gid}: {p!r}")
        # pares de moedas: "maior desde" não faz sentido; usam a faixa de 52 semanas e mostram o par com a precisão certa
        for g in [fx[i] for i in ids_fx] + [vg["vg-usdbrl"]]:
            self.assertEqual((g["cursor_topo"], g["cursor_faixa52"]), (False, True), g["id"])
        self.assertEqual(fx["fx-usdjpy"]["casas"], 2)
        for i in ("fx-usdbrl", "fx-eurbrl", "fx-eurusd", "fx-gbpusd"):
            self.assertEqual(fx[i]["casas"], 4, i)
        self.assertEqual(vg["vg-usdbrl"]["casas"], 4)
        # Bitcoin: mantém "maior desde", média de 200 semanas e o calendário do halving
        self.assertEqual((vg["vg-btc"]["cursor_media"], vg["vg-btc"]["cursor_halving"]), (200, True))
        self.assertNotIn("cursor_topo", vg["vg-btc"])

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
            # Pela linha de comando a referência é o dia de hoje de verdade: toda série opcional com dado "velho"
            # (a do Coin Metrics, estragada de propósito, e as de instantâneo, de defasagem curta) sai sem dados.
            opcionais = sum(1 for i in CATALOGO if i.get("opcional") and s["series"][i["id"]]["status"] == "ok")
            self.assertEqual(dados["series_ok"], s["series_ok"] - opcionais)
            self.assertEqual(dados["series"]["cripto_valor_total"]["status"], "sem dados")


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

# ---------------------------------------------------------------- CoinPaprika (instantâneo diário acumulado)


class InstantaneoCriptoTests(unittest.TestCase):
    DOM, TOT = ({s["id"]: s for s in CATALOGO}[i] for i in ("cripto_dominancia_btc", "cripto_valor_total"))

    def coletar(self, quando=AGORA, anterior=None, falhar=(), **resposta):
        base = busca_falsa(falhar)

        def buscar(url):
            if "api.coinpaprika.com" in url and not falhar:
                return global_coinpaprika(quando, **resposta)
            return base(url)
        return col.coletar(CATALOGO, buscar, anterior, quando)

    def test_leitor_extrai_data_utc_valor_total_e_dominancia(self):
        data, total, dom = fontes.ler_coinpaprika(global_coinpaprika(), HOJE.isoformat())
        self.assertEqual((data, total, dom), (HOJE.isoformat(), 2704.5e9, 58.37))

    def test_leitor_recusa_resposta_defeituosa_ou_velha(self):
        bom = json.loads(global_coinpaprika())
        for mudanca in ({"market_cap_usd": None}, {"bitcoin_dominance_percentage": 0}, {"bitcoin_dominance_percentage": 120},
                        {"market_cap_usd": 5}, {"last_updated": int((AGORA - dt.timedelta(days=5)).timestamp())},
                        {"last_updated": int((AGORA + dt.timedelta(days=3)).timestamp())}):
            with self.assertRaises(ValueError, msg=str(mudanca)):
                fontes.ler_coinpaprika(json.dumps({**bom, **mudanca}), HOJE.isoformat())
        with self.assertRaises(ValueError):
            fontes.ler_coinpaprika("[1, 2]", HOJE.isoformat())

    def test_primeira_coleta_cria_um_ponto_por_serie(self):
        s = self.coletar()["series"]
        self.assertEqual(s["cripto_dominancia_btc"]["pontos"], [[HOJE.isoformat(), 58.37]])
        self.assertEqual(s["cripto_valor_total"]["pontos"], [[HOJE.isoformat(), 2704.5]])   # em US$ bilhões
        for i in ("cripto_dominancia_btc", "cripto_valor_total"):
            self.assertEqual((s[i]["status"], s[i]["periodicidade"], s[i]["ultimo_dado"]), ("ok", "diária", HOJE.isoformat()))
            self.assertEqual(s[i]["fonte"], "CoinPaprika (API gratuita, /global)")
            self.assertNotIn("ultimo_parcial", s[i])

    def test_cada_coleta_acrescenta_o_dia_e_o_mesmo_dia_substitui(self):
        d1 = self.coletar()
        d2 = self.coletar(AGORA + dt.timedelta(days=1), d1, dominancia=57.0)
        self.assertEqual(d2["series"]["cripto_dominancia_btc"]["pontos"],
                         [[HOJE.isoformat(), 58.37], [(HOJE + dt.timedelta(days=1)).isoformat(), 57.0]])
        d3 = self.coletar(AGORA + dt.timedelta(days=1, minutes=30), d2, dominancia=56.5)   # segunda coleta do mesmo dia
        self.assertEqual([p[1] for p in d3["series"]["cripto_dominancia_btc"]["pontos"]], [58.37, 56.5])

    def test_falha_mantem_o_historico_como_anterior(self):
        d1 = self.coletar()
        d2 = self.coletar(AGORA + dt.timedelta(days=1), d1, falhar=("api.coinpaprika.com",))
        for i in ("cripto_dominancia_btc", "cripto_valor_total"):
            self.assertEqual(d2["series"][i]["status"], "anterior")
            self.assertEqual(d2["series"][i]["pontos"], d1["series"][i]["pontos"])
        d0 = self.coletar(falhar=("api.coinpaprika.com",))   # sem histórico publicado
        self.assertEqual(d0["series"]["cripto_valor_total"]["status"], "sem dados")

    def test_falha_da_fonte_nao_apaga_o_historico_publicado(self):
        """O histórico só existe no arquivo publicado: tem de passar pela coleta e pelo aceite, por mais que a falha dure."""
        dia, fora = (lambda n: AGORA + dt.timedelta(days=n)), {"falhar": ("api.coinpaprika.com",)}
        ids = ("cripto_dominancia_btc", "cripto_valor_total")
        publicado = self.coletar(dia(1), self.coletar())
        guardado = {i: publicado["series"][i]["pontos"] for i in ids}
        avisos = lambda dados, n: [a for a in aceite.isolar_opcionais(dados, CATALOGO, dia(n).date()) if a.startswith(ids)]
        # O leitor aceita estes valores absurdos; a faixa do catálogo, não.
        for n, resposta in ((2, fora), (3, {"total": 5e17, "dominancia": 0.05}), (12, fora)):
            novo = self.coletar(dia(n), publicado, **resposta)
            self.assertEqual(avisos(novo, n), [])
            for i in ids:
                b = novo["series"][i]
                self.assertEqual((b["status"], b["pontos"], b["anterior_desde"]), ("anterior", guardado[i], dia(2).date().isoformat()))
            publicado = novo
        volta = self.coletar(dia(13), publicado, dominancia=56.5)
        self.assertEqual(avisos(volta, 13), [])
        b = volta["series"]["cripto_dominancia_btc"]
        self.assertEqual((b["status"], b["pontos"]), ("ok", guardado["cripto_dominancia_btc"] + [[dia(13).date().isoformat(), 56.5]]))

    def test_falha_so_das_cripto_nao_derruba_a_coleta(self):
        self.assertIsNotNone(self.coletar(falhar=("api.coinpaprika.com",)))

    def test_aceite_aprova_serie_com_um_ponto_e_esvazia_a_defeituosa(self):
        d = self.coletar()
        self.assertEqual(aceite.isolar_opcionais(d, CATALOGO, HOJE), [])
        self.assertEqual(len(d["series"]["cripto_valor_total"]["pontos"]), 1)
        d["series"]["cripto_valor_total"]["pontos"][0][1] = -3
        avisos = aceite.isolar_opcionais(d, CATALOGO, HOJE)
        self.assertEqual(len(avisos), 1)
        self.assertEqual(d["series"]["cripto_valor_total"]["status"], "sem dados")
        self.assertEqual(d["series"]["cripto_valor_total"]["fonte"], "CoinPaprika")

    def test_catalogo_das_duas_series(self):
        for s in (self.DOM, self.TOT):
            self.assertEqual((s["fonte"], s["periodicidade"], s["opcional"], s["acumulativa"], s["min_pontos"]),
                             ("coinpaprika", "diária", True, True, 1))
            self.assertIn("TradingView", s["observacao"])   # avisa que os números diferem dos do widget
