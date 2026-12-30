"""Testes da coleta do Terminal de estudo do Bitcoin (scripts/terminal/): contas, leitura da fonte e aceite. Sem rede.

São os testes que travam a atualização diária. Os da página e dos textos ficam em tests/test_terminal.py, para um texto não
segurar os dados. Rodar: python3 -m unittest tests/test_terminal_coleta.py
"""
import contextlib
import copy
import datetime as dt
import io
import json
import math
import re
import sys
import tempfile
import time
import unittest
import zipfile
from pathlib import Path
from unittest import mock

RAIZ = Path(__file__).resolve().parents[1]
PASTA = RAIZ / "scripts" / "terminal"


def carregar():
    """Importa os módulos da pasta sem deixar rastro: scripts/mercados também tem um aceite.py, e os testes rodam juntos."""
    antes, nomes = sys.path[:], ("aceite", "atualizar_documentos", "compra", "contas", "derivativos", "fundo", "hoje", "laboratorio", "mineracao", "volta", "coletar_terminal", "gerar_amostra")
    guardados = {n: sys.modules.pop(n) for n in nomes if n in sys.modules}
    sys.path.insert(0, str(PASTA))
    try:
        return [__import__(n) for n in nomes]
    finally:
        for n in nomes:
            sys.modules.pop(n, None)
        sys.modules.update(guardados)
        sys.path[:] = antes


aceite, sec, compra, c, derivativos, fundo, hoje, lab, mineracao, volta, t, gerar_amostra = carregar()
lab.SORTEIOS = 200   # bastam para os testes; o protocolo usa 10.000
CAT = json.loads((PASTA / "catalogo.json").read_text(encoding="utf-8"))
AGORA = gerar_amostra.AGORA
HOJE = AGORA.date()
BRUTAS = gerar_amostra.brutas()
AMOSTRA = gerar_amostra.gerar()


def publicavel():
    """A amostra como se fosse uma coleta de verdade."""
    d = copy.deepcopy(AMOSTRA)
    del d["amostra_sintetica"]
    return d


class ContasTests(unittest.TestCase):
    def test_dias_e_domingos(self):
        self.assertEqual((c.dia(0), c.indice("2026-12-24")), ("2009-01-01", 6566))
        for inicio in (t.DESDE_GRAFICO, t.DESDE_CORRELACAO):
            self.assertEqual(dt.date.fromisoformat(inicio).weekday(), 6, "a semana fecha no domingo")
        self.assertEqual([c.dia(i) for i in c.domingos(c.indice("2026-12-13"), c.indice("2026-12-24"))], ["2026-12-13", "2026-12-20"])

    def test_razao_e_lucro(self):
        self.assertEqual(c.razao([10, None, 3], [4, 1, 0], 100), [250, None, None])
        self.assertEqual(c.lucro([2, 1, 0.5, None]), [0.5, 0, -1, None])

    def test_arredonda_por_algarismos(self):
        self.assertEqual([c.arredondar(x) for x in (49033.21, 0.990844, 0.00078153575, 125651.43, 0)], [49033, 0.99084, 0.00078154, 125650, 0])

    def test_posicao_conta_o_proprio_dia(self):
        self.assertEqual(c.posicao([1, 2, 3, None, 4], 1), 25)
        self.assertEqual(c.posicao([1, 2, 3, 4], 4), 100)

    def test_media_simples(self):
        self.assertEqual(c.media([None, 2, 4, 6, 8], 2), [None, None, 3, 5, 7])
        self.assertEqual(c.media([2, 4, None, 8, 10, 12], 2), [None, 3, None, None, 9, 11], "janela com furo não tem média")

    def test_desde_quando_esta_neste_nivel_e_a_vez_anterior(self):
        v = [5.0] * 400
        v[399], v[340], v[250], v[3] = 1, 1, 1, 0.5
        self.assertEqual(c.neste_nivel(v, True), (250, 3, 3), "de 250 a 399 é um trecho só: as pausas têm até 91 dias")
        v[250], v[248] = 5, 1
        self.assertEqual(c.neste_nivel(v, True), (340, 2, 248), "92 dias de pausa separam os trechos")
        self.assertEqual(c.neste_nivel([1.0] * 300, True), (0, 300, None), "sempre neste nível: não houve outra vez")
        self.assertEqual(c.neste_nivel([5.0] * 108 + [1] + [5.0] * 90 + [1], True), (108, 2, None), "91 dias de distância ainda são o mesmo trecho")
        self.assertEqual(c.neste_nivel([9, 9] + [5.0] * 100 + [1], True), (102, 1, None))
        self.assertEqual(c.neste_nivel([9, 2] + [5.0] * 100 + [8], False), (102, 1, 0))
        self.assertEqual(c.neste_nivel([1, None] + [5.0] * 100 + [None, 1], True), (103, 1, 0))

    def test_periodos_abaixo_juntam_voltas_curtas(self):
        v = [2, 0.9, 0.9] + [2] * 91 + [0.9] + [2] * 92 + [0.9, None]
        self.assertEqual(c.periodos_abaixo(v, 1), [(1, 2, 2), (94, 94, 1), (187, 187, 1)])
        self.assertEqual(c.periodos_abaixo([2, 0.9, 0.9] + [2] * 90 + [0.9], 1), [(1, 93, 3)], "93 dias de duração, só 3 abaixo")
        self.assertEqual(c.periodos_abaixo([1, 1.2], 1), [], "em cima da linha não é abaixo")

    def test_dias_abaixo_da_linha(self):
        self.assertEqual(c.abaixo([0.1, None, 2, 1, 0.8, None, 0.9], 1), {"desde": 2, "dias": 4, "abaixo": 2, "menor": 0.8, "menor_em": 4}, "em cima da linha não é abaixo, e o que veio antes de `de` não conta")
        self.assertEqual(c.abaixo([2, 3], 0)["abaixo"], 0)

    def test_ciclos_entre_recordes(self):
        def maximos(v):
            out, m = [], 0
            for x in v:
                m = max(m, x); out.append(m)
            return out

        v = [1, 5] + [3] * 50 + [6] + [4] * 200 + [2] + [4] * 200 + [7, 10] + [8] * 364 + [5]
        self.assertEqual(c.ciclos(v, maximos(v), 0), [{"topo": 52, "menor": 253, "volta": 454}, {"topo": 455, "menor": 820, "volta": None}], "o recorde superado em 51 dias não abre ciclo, e o de 365 dias abre")
        self.assertEqual([x["topo"] for x in c.ciclos(v[:-1], maximos(v[:-1]), 0)], [52], "com 364 dias, ainda não se sabe")
        self.assertEqual([x["topo"] for x in c.ciclos(v, maximos(v), 100)], [455])
        folga = [10] + [9] * 100 + [9] * 300
        self.assertEqual(c.ciclos(folga, [10] * 101 + [10.0005] * 300, 0), [{"topo": 0, "menor": 1, "volta": None}], "arredondamento da fonte não é recorde")

    def test_postos_dividem_os_empates(self):
        self.assertEqual(c.postos([10, 30, 20, 20]), [1, 4, 2.5, 2.5])

    def test_correlacao_de_postos(self):
        m = c.spearman([[1, 2, 3, 4, 5], [1, 4, 9, 16, 25], [5, 4, 3, 2, 1], [2, 1, 4, 3, 5]])
        self.assertAlmostEqual(m[0][1], 1)
        self.assertAlmostEqual(m[0][2], -1)
        self.assertAlmostEqual(m[0][3], 0.8, places=9)   # 1 − 6·4 ÷ (5·24)
        with self.assertRaises(ValueError):
            c.spearman([[1, 1, 1], [1, 2, 3]])

    def test_grupos_por_ligacao_media_sem_olhar_o_sinal(self):
        m = [[1, 0.9, 0.6, 0.1], [0.9, 1, 0.7, 0.1], [0.6, 0.7, 1, -0.95], [0.1, 0.1, -0.95, 1]]
        self.assertEqual(c.grupos(m, 0.8), [[0, 1], [2, 3]])
        self.assertEqual(c.grupos(m, 0.96), [[0], [1], [2], [3]])
        self.assertEqual(c.grupos([[1, 0.7], [0.7, 1]], 0.7), [[0, 1]], "a média igual ao corte junta")
        self.assertEqual(c.grupos([[1, 0.85, 0.8], [0.85, 1, 0.5], [0.8, 0.5, 1]], 0.7), [[0, 1], [2]], "vale a média do grupo, não o par mais parecido")

    def test_autovalores_e_informacao_somada(self):
        self.assertEqual([round(x, 9) for x in c.autovalores([[2, 1], [1, 2]])], [3, 1])
        m = [[1, 0.5, 0.2], [0.5, 1, 0.3], [0.2, 0.3, 1]]
        auto = c.autovalores(m)
        self.assertAlmostEqual(sum(auto), 3)
        self.assertAlmostEqual(math.prod(auto), 1 + 2 * 0.5 * 0.2 * 0.3 - 0.25 - 0.04 - 0.09)
        self.assertAlmostEqual(c.independentes([1, 1, 1, 1]), 4)
        self.assertAlmostEqual(c.independentes([4, 0, 0, 0]), 1)
        self.assertAlmostEqual(c.independentes([3, 1]), 1.6)
        self.assertEqual([c.componentes([6, 3, 0.5, 0.5], x) for x in (0.5, 0.9, 0.95)], [1, 2, 3])

    def test_chance_de_muitos_ao_mesmo_tempo(self):
        self.assertAlmostEqual(c.ao_menos(20, 12, 0.25), 0.000935, places=6)
        self.assertAlmostEqual(c.ao_menos(3, 0, 0.25), 1)

    def test_quarto_mais_baixo(self):
        self.assertEqual(c.quantos_no_quarto([[1, 2, 3, 4], [4, 3, 2, 1]]), [1, 0, 0, 1])

    def test_comparacao_com_outra_fonte(self):
        r = c.comparar([("2020-01-05", 101, 100), ("2020-01-12", 98, 100), ("2020-01-19", 100, 100)])
        self.assertEqual((r["semanas"], r["mediana"], r["em_95"], r["maior"], r["maior_em"]), (3, 1, 2, 2, "2020-01-12"))
        self.assertEqual(c.comparar([(c.dia(i), 100 + i / 100, 100) for i in range(1, 101)])["em_95"], 0.95)
        with self.assertRaises(ValueError):
            c.comparar([])

    def test_duracoes_so_dos_periodos_encerrados(self):
        dom = [c.dia(i) for i in c.domingos(c.indice("2020-01-05"), c.indice("2021-12-26"))]
        abaixo = {1, 2, 3, 10, 60, len(dom) - 1}
        self.assertEqual(c.duracoes_em_semanas([(d, 1 if i in abaixo else 3, 2) for i, d in enumerate(dom)]), [10, 1])
        self.assertEqual(c.duracoes_em_semanas([(d, 1 if i == 1 else 2, 2) for i, d in enumerate(dom)]), [1], "preço igual ao custo não é abaixo")


class LeituraTests(unittest.TestCase):
    def test_pede_cada_serie_uma_vez_em_lotes_de_duas(self):
        pedidos = []

        def buscar(url):
            pedidos.append(url[len(t.URL):].split(","))
            return json.dumps([{"index": "day1", "start": 0, "end": 1, "data": [1]} for _ in pedidos[-1]])

        s = t.coletar(CAT, buscar)
        self.assertEqual({len(p) for p in pedidos[:-1]}, {2})
        self.assertIn(len(pedidos[-1]), (1, 2))
        self.assertEqual(sorted(x for p in pedidos for x in p), sorted(s))
        self.assertEqual(set(s), set(BRUTAS), "a amostra tem as mesmas séries que a coleta pede")

    def test_recusa_resposta_fora_do_formato(self):
        bom = {"index": "day1", "start": 0, "end": 2, "data": [None, 1.5]}
        self.assertEqual(t.ler_lote(["a"], json.dumps([bom])), {"a": [None, 1.5]})
        for ruim in ({"index": "week1"}, {"start": 5}, {"end": 3}, {"data": [None, "1.5"]}, {"data": [None, True]}):
            with self.assertRaises(ValueError, msg=str(ruim)):
                t.ler_lote(["a"], json.dumps([{**bom, **ruim}]))
        with self.assertRaises(ValueError):
            t.ler_lote(["a", "b"], json.dumps([bom]))

    def test_corta_o_dia_em_andamento(self):
        s = t.dias_completos(BRUTAS, HOJE)
        self.assertEqual(len(BRUTAS["mvrv"]) - 1, len(s["mvrv"]))
        self.assertEqual(c.dia(len(s["mvrv"]) - 1), "2026-12-24")
        ate_24 = {k: v[:-1] for k, v in BRUTAS.items()}
        self.assertEqual(c.dia(len(t.dias_completos(ate_24, HOJE)["mvrv"]) - 1), "2026-12-23", "fonte parada no meio do dia 24: ele pode estar pela metade")
        self.assertEqual(c.dia(len(t.dias_completos(BRUTAS, HOJE - dt.timedelta(days=1))["mvrv"]) - 1), "2026-12-23", "vale a data de quando a coleta começou")

    def test_series_que_nao_terminam_juntas_param_a_coleta(self):
        with self.assertRaisesRegex(ValueError, "fins diferentes"):
            t.dias_completos({"a": [1, 2], "b": [1]}, HOJE)
        with self.assertRaisesRegex(ValueError, "sem valor no último dia em b"):
            t.dias_completos({"a": [1, 2, 3], "b": [1, None, 3]}, HOJE)

    def test_uma_falha_nao_grava_nada(self):
        with tempfile.TemporaryDirectory() as pasta:
            saida = Path(pasta) / "terminal.json"
            with mock.patch.object(t, "SAIDA", str(saida)), mock.patch.object(t, "coletar", side_effect=OSError("fora do ar")), contextlib.redirect_stderr(io.StringIO()) as erro:
                self.assertEqual(t.main(), 1)
            self.assertFalse(saida.exists())
            self.assertIn("NÃO GRAVADO", erro.getvalue())

    def test_a_coleta_le_o_relogio_antes_de_baixar_e_usa_a_segunda_fonte(self):
        with tempfile.TemporaryDirectory() as pasta:
            saida, mercados, horas = Path(pasta) / "terminal.json", Path(pasta) / "mercados.json", {}
            mercados.write_text(json.dumps(gerar_amostra.mercados(BRUTAS)), encoding="utf-8")

            def baixar(cat, nomes=None):
                if nomes:
                    return gerar_amostra.saldos(BRUTAS)
                horas["baixou"] = dt.datetime.now(dt.timezone.utc)
                time.sleep(0.01)
                return BRUTAS

            def montar(cat, brutas, agora, segunda, saldos, ler, ler_fundo):
                horas["leu"] = agora
                return original(cat, brutas, AGORA, segunda, saldos, gerar_amostra.contratos)

            original = t.montar
            with mock.patch.multiple(t, SAIDA=str(saida), MERCADOS=str(mercados), coletar=baixar, montar=montar), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(t.main(), 0)
            self.assertLessEqual(horas["leu"], horas["baixou"])
            self.assertEqual(json.loads(saida.read_text(encoding="utf-8"))["conferencia"]["preco"]["fonte"], "Yahoo Finance")


class MontagemTests(unittest.TestCase):
    def test_uma_mudanca_na_fonte_e_percebida(self):
        def com(**mudancas):
            return t.montar(CAT, {**BRUTAS, **mudancas}, AGORA)

        divide = lambda k: [None if x is None else x / 100 for x in BRUTAS[k]]  # noqa: E731
        with self.assertRaisesRegex(ValueError, "mudou de unidade"):
            com(price_drawdown=divide("price_drawdown"))
        with self.assertRaisesRegex(ValueError, "^mvrv não bate com preço ÷ realized_price em 2012"):
            com(mvrv=[None if x is None else x * 1.01 for x in BRUTAS["mvrv"]], nupl=c.lucro([None if x is None else x * 1.01 for x in BRUTAS["mvrv"]]))
        um_dia = BRUTAS["mvrv"][:]
        um_dia[c.indice("2019-05-08")] *= 1.01
        with self.assertRaisesRegex(ValueError, "^mvrv não bate com preço ÷ realized_price em 2019-05-08"):
            com(mvrv=um_dia)
        for custo in ("sth", "lth"):
            with self.assertRaisesRegex(ValueError, f"^{custo}_mvrv não bate com preço ÷ {custo}_realized_price"):
                com(**{f"{custo}_realized_price": [None if x is None else x * 100 for x in BRUTAS[f"{custo}_realized_price"]]})
        for media, dias in (("price_sma_200d", 200), ("price_sma_200w", 1400)):
            torta = BRUTAS[media][:]
            torta[-2] *= 1.3
            with self.assertRaisesRegex(ValueError, f"^{media} não bate com a média dos últimos {dias} fechamentos em 2026-12-24"):
                com(**{media: torta})
        queda = BRUTAS["price_drawdown"][:]
        queda[c.indice("2019-05-08")] += 1   # o maior preço implícito cairia cerca de 1% naquele dia
        with self.assertRaisesRegex(ValueError, "maior preço já visto caiu em 2019-05-08"):
            com(price_drawdown=queda)
        for serie, nome in (("true_market_mean", "tmm"), ("cvdd", "cvdd"), ("vaulted_price", "vaulted"), ("balanced_price", "balanced"), ("delta_price", "delta"), ("price_sma_350d", "p50w")):
            torta = BRUTAS[serie][:]
            torta[c.indice("2019-05-08")] *= 1.03
            with self.assertRaisesRegex(ValueError, f"^{nome} não bate com a conta refeita em 2019-05-08"):
                com(**{serie: torta})
        with self.assertRaisesRegex(ValueError, "sth_nupl não bate"):
            com(sth_nupl=[None if x is None else x + 0.01 for x in BRUTAS["sth_nupl"]])

    def test_um_dia_sem_valor_na_fonte_nao_para_a_coleta(self):
        furo = lambda k, *dias: [None if i in {c.indice(d) for d in dias} else x for i, x in enumerate(BRUTAS[k])]  # noqa: E731
        d = t.montar(CAT, {**BRUTAS, "puell_multiple": furo("puell_multiple", "2019-05-05"), "mvrv": furo("mvrv", "2019-05-08"), "sopr_1w": furo("sopr_1w", "2026-11-24")}, AGORA, gerar_amostra.mercados(BRUTAS))
        self.assertEqual(d["correlacao"]["semanas"], AMOSTRA["correlacao"]["semanas"] - 1, "o domingo sem Puell sai da comparação de todos")
        self.assertEqual([x is None for x in d["semanal"]["valores"]["puell"]].count(True), 1)
        self.assertEqual(aceite.validar(d, CAT, HOJE), [])
        domingos = [c.dia(i) for i in c.domingos(c.indice("2019-01-06"), c.indice("2019-04-28"))]
        with self.assertRaisesRegex(ValueError, "17 de 654 domingos sem valor"):
            t.montar(CAT, {**BRUTAS, "puell_multiple": furo("puell_multiple", *domingos)}, AGORA)

    def test_numeros_da_ficha_saem_das_series(self):
        s = t.dias_completos(BRUTAS, HOJE)
        for k, conta in (("mvrv", s["mvrv"]), ("p200w", c.razao(s["price_close"], s["price_sma_200w"])), ("sopr", s["sopr_1w"])):
            r = AMOSTRA["indicadores"][k]
            hist = [x for x in conta[c.indice("2014-01-01"):] if x is not None]
            self.assertAlmostEqual(r["valor"], conta[-1], places=5)
            self.assertAlmostEqual(r["posicao"], 100 * sum(x <= conta[-1] for x in hist) / len(hist), places=2)
            self.assertAlmostEqual(r["posicao_30d"], 100 * sum(x <= conta[-31] for x in hist) / len(hist), places=2)
        self.assertEqual(AMOSTRA["indicadores"]["p200w"]["desde"], "2014-06-15")

    def test_resumo_de_um_valor_alto_e_dos_periodos_na_borda_do_grafico(self):
        item, n, de = {"linha": 1, "periodos": True}, c.indice("2026-12-24") + 1, c.indice(t.DESDE_GRAFICO)
        v = [2.0] * n
        v[de - 400:de - 390] = [0.5] * 10          # terminou antes do gráfico: fica fora
        v[de - 5:de + 5] = [0.5] * 10              # começou antes e terminou depois: entra inteiro
        v[-3000], v[-1] = 5.0, 4.0
        r = t.resumo(item, v, ["2012-11-28"])
        self.assertEqual(r["periodos"], [["2011-12-27", "2012-01-05", 10, 10]])
        self.assertEqual((r["nivel"], r["extremo"]), ({"desde": "2026-12-24", "dias": 1, "antes": c.dia(n - 3000)}, None), "no lado alto, vale a última vez tão alta")
        self.assertGreater(r["posicao"], 99)
        v[-3000] = 2.0
        self.assertEqual((t.resumo(item, v, ["2012-11-28"])["extremo"], t.resumo(item, v, ["2012-11-28"])["posicao"]), ("maior", 100))
        self.assertEqual(t.resumo(item, [-x for x in v], ["2012-11-28"])["extremo"], "menor")

    def test_data_do_maior_preco(self):
        s = t.dias_completos(BRUTAS, HOJE)["price_drawdown"]
        self.assertEqual(AMOSTRA["niveis"]["drawdown"]["em"], c.dia(max(i for i, x in enumerate(s) if x is not None and x > -0.01)))

    def test_epocas_entre_halvings(self):
        eventos = json.loads((RAIZ / "scripts" / "mercados" / "eventos.json").read_text(encoding="utf-8"))
        h = [x["data"] for x in eventos["halvings"] if x["data"] <= AMOSTRA["ultimo_dia"]]
        self.assertEqual((AMOSTRA["halvings"], h[:2]), (h, ["2012-11-28", "2016-07-09"]))
        eventos["halvings"].append({"data": "2028-04-17"})
        with mock.patch.object(t, "ler_json", return_value=eventos):
            d = t.montar(CAT, BRUTAS, AGORA)
        self.assertEqual((d["halvings"], d["indicadores"]), (h, AMOSTRA["indicadores"]), "um halving futuro ainda não abre época nem para a coleta")
        v = [None] * c.indice("2014-06-15") + [3, 1, 2] + [None] * (c.indice(h[1]) - c.indice("2014-06-18")) + [9]
        self.assertEqual(t.epocas(v, h[:2]), [["2014-06-15", 1, 3], ["2016-07-09", 9, 9]])
        for k, r in AMOSTRA["indicadores"].items():
            self.assertEqual([e[0] for e in r["epocas"]], (["2014-06-15"] if k == "p200w" else h[:1]) + h[1:], k)
            self.assertTrue(r["epocas"][-1][1] <= r["valor"] <= r["epocas"][-1][2], k)

    def test_series_do_grafico_terminam_no_mesmo_valor_da_ficha(self):
        for k, r in AMOSTRA["indicadores"].items():
            self.assertEqual(AMOSTRA["diario"]["valores"][k][-1], c.arredondar(r["valor"]), k)
        self.assertEqual(AMOSTRA["diario"]["valores"]["preco"][-1], AMOSTRA["preco"])
        self.assertLess(abs(AMOSTRA["preco"] - t.dias_completos(BRUTAS, HOJE)["price_close"][-1]), 0.5, "exato em dólares inteiros")
        n = len(AMOSTRA["semanal"]["valores"]["mvrv"])
        ultimo = dt.date.fromisoformat(t.DESDE_GRAFICO) + dt.timedelta(days=7 * (n - 1))
        self.assertEqual((ultimo.isoformat(), ultimo.weekday()), ("2026-12-20", 6))
        no_diario = (ultimo - dt.date.fromisoformat(AMOSTRA["diario"]["de"])).days
        self.assertEqual(AMOSTRA["semanal"]["valores"]["mvrv"][-1], AMOSTRA["diario"]["valores"]["mvrv"][no_diario])

    def test_niveis_em_dolares_batem_com_as_razoes(self):
        for k in ("mvrv", "sth_mvrv", "lth_mvrv", "p200w", "p200d"):
            self.assertAlmostEqual(AMOSTRA["preco"] / AMOSTRA["niveis"][k]["valor"] / AMOSTRA["indicadores"][k]["valor"], 1, places=3, msg=k)
        topo = AMOSTRA["niveis"]["drawdown"]["valor"]
        self.assertAlmostEqual((AMOSTRA["preco"] / topo - 1) * 100, AMOSTRA["indicadores"]["drawdown"]["valor"], places=1)

    def test_referencias_saem_das_series(self):
        s, r = t.dias_completos(BRUTAS, HOJE), AMOSTRA["referencias"]
        de, itens = c.indice(t.DESDE_GRAFICO), {i["id"]: i for i in CAT["referencias"]["itens"]}
        self.assertEqual(list(r["linhas"]), list(itens))
        for k, x in r["linhas"].items():
            pares = [(p, v) for p, v in zip(s["price_close"][de:], s[itens[k]["serie"]][de:]) if v is not None]
            self.assertEqual((x["dias"], x["abaixo"]), (len(pares), sum(p < v for p, v in pares)), k)
            self.assertAlmostEqual(x["menor"], min(p / v for p, v in pares), places=5, msg=k)
            self.assertEqual("periodos" in x, "indicador" not in itens[k], k)
            if "periodos" in x:
                self.assertEqual(sum(y[3] for y in x["periodos"]), x["abaixo"], k)
                self.assertEqual(r["diario"]["valores"][k][-1], c.arredondar(x["valor"]), k)
        self.assertEqual(r["linhas"]["p200w"]["desde"], "2014-06-15")

    def test_periodo_que_comecou_antes_de_2012_conta_so_desde_2012(self):
        s, de = t.dias_completos(BRUTAS, HOJE), c.indice(t.DESDE_GRAFICO)
        s["cvdd"] = [v if i < de - 40 or i >= de + 10 or v is None else 2 * p for i, (v, p) in enumerate(zip(s["cvdd"], s["price_close"]))]
        ind = {i["id"]: t.calcular(i, s) for i in CAT["indicadores"]}
        x = t.referencias(CAT, s, ind, [de], [len(s["cvdd"]) - 1])["linhas"]["cvdd"]
        self.assertEqual(x["periodos"][0][0], "2012-01-01")
        self.assertEqual(sum(p[3] for p in x["periodos"]), x["abaixo"])

    def test_ciclos_da_amostra(self):
        s, cic = t.dias_completos(BRUTAS, HOJE), AMOSTRA["ciclos"]
        self.assertGreaterEqual(len(cic), 2)
        hoje = (dt.date.fromisoformat(AMOSTRA["ultimo_dia"]) - dt.date.fromisoformat(cic[-1]["topo"])).days
        for x in cic:
            topo = c.indice(x["topo"])
            self.assertEqual(c.dia(topo + x["dias"]), x["menor"])
            self.assertAlmostEqual(x["queda"], s["price_drawdown"][topo + x["dias"]], places=2)
            if x["volta"] is not None and hoje >= x["volta"]:
                self.assertIsNone(x["no_dia"], "depois do novo recorde, a queda já é de outro topo")
            else:
                self.assertAlmostEqual(x["no_dia"], s["price_drawdown"][topo + hoje], places=2)
        self.assertIn(None, [x["no_dia"] for x in cic], "a amostra passa por esse caso")
        furo = BRUTAS["price_drawdown"][:]
        furo[c.indice(cic[0]["menor"])] = None
        self.assertEqual(t.montar(CAT, {**BRUTAS, "price_drawdown": furo}, AGORA)["ciclos"][1:], cic[1:], "um dia sem valor não para a coleta")

    def test_correlacao_cobre_os_vinte(self):
        corr, ids = AMOSTRA["correlacao"], [i["id"] for i in CAT["indicadores"]]
        self.assertEqual(len(ids), 20)
        self.assertEqual(corr["ordem"], ids)
        self.assertEqual(sorted(x for g in corr["grupos"] for x in g), sorted(ids))
        self.assertEqual({corr["matriz"][i][i] for i in range(20)}, {100})
        self.assertEqual(corr["matriz"][ids.index("mvrv")][ids.index("nupl")], 100, "são a mesma conta")
        self.assertEqual(set(corr["outros_cortes"]), {"0.60", "0.65", "0.75", "0.80"})

    def test_mais_da_metade_no_quarto_mais_baixo(self):
        q = AMOSTRA["no_quarto_mais_baixo"]
        self.assertEqual((q["total"], q["muitos"], q["acaso_pct"]), (20, 11, 0.394))
        self.assertEqual(q["hoje"], sum(r["posicao"] <= 25 for r in AMOSTRA["indicadores"].values()))
        self.assertTrue(0 <= q["semanas_pct"] <= 100)

    def test_segunda_fonte_compara_domingos_ja_fechados(self):
        s = t.dias_completos(BRUTAS, HOJE)
        m = gerar_amostra.mercados(BRUTAS)
        for sid in ("btc_usd", "btc_realizado"):   # a semana em andamento vem com a data do dia e fica fora
            m["series"][sid]["pontos"].append(["2026-12-24", 1.0])
        m["series"]["btc_usd"]["pontos"].append(["2026-12-21", 1.0])       # a semana que fecha no domingo 27, depois do último dia
        m["series"]["btc_realizado"]["pontos"].append(["2026-12-27", 1.0])
        r = t.segunda_fonte(CAT, s, m)
        self.assertEqual({r[k]["ate"] for k in ("preco", "custo")}, {"2026-12-20"})
        self.assertLess(r["preco"]["maior"], 3)
        self.assertEqual(r["semanas_abaixo"]["bitview"], r["semanas_abaixo"]["outras"])
        for sem in (None, {}, {"series": {"btc_usd": {"pontos": [["2026-12-14", 1.0]]}}}):
            self.assertIsNone(t.segunda_fonte(CAT, s, sem))


class MineracaoTests(unittest.TestCase):
    def test_regras_da_rede(self):
        self.assertEqual([mineracao.moedas_por_bloco(x) for x in (0, 209_999, 210_000, 840_000, 1_049_999)], [50, 50, 25, 3.125, 3.125])
        # um bloco a cada 10 minutos, com dificuldade 1, pede 2**48 ÷ 65.535 ÷ 600 tentativas por segundo
        self.assertAlmostEqual(mineracao.refazer_forca([0, 144, 288], [1, 1, 1], 2)[-1] / (2 ** 48 / 65_535 / 600), 1)
        self.assertEqual(mineracao.refazer_forca([0, None, 288, 432], [1, 1, 1, 1], 1)[1:3], [None, None])

    def test_ajustes_de_dificuldade(self):
        self.assertEqual([(i, round(x, 6)) for i, x in mineracao.ajustes([1, 1, 2, 2, 1, None, 3], 0)], [(2, 100), (4, -50), (6, 200)], "depois de um dia sem valor, vale o último com valor")
        self.assertEqual(mineracao.ajustes([1, 2], 2), [])

    def test_altura_halving_e_ajuste(self):
        s, m = t.dias_completos(BRUTAS, HOJE), AMOSTRA["mineracao"]
        self.assertEqual(m["altura"], s["block_count_cumulative"][-1] - 1)
        self.assertEqual((m["altura"] + m["halving"]["faltam"]) % 210_000, 0)
        self.assertEqual((m["altura"] + m["ajuste"]["faltam"]) % 2_016, 0)
        self.assertEqual(m["halving"]["agora"], 2 * m["halving"]["depois"])

    def test_numeros_saem_das_series(self):
        s, m = t.dias_completos(BRUTAS, HOJE), AMOSTRA["mineracao"]
        media = lambda k, n=7: sum(s[k][-n:]) / n  # noqa: E731
        self.assertAlmostEqual(m["receita"]["dia"] / media("coinbase_sum_24h_usd"), 1, places=5)
        self.assertAlmostEqual(m["receita"]["taxas_dia"] / media("fees_sum_24h_usd"), 1, places=5)
        self.assertAlmostEqual(m["hashprice"]["valor"] / (media("coinbase_sum_24h_usd") / (s["hashrate_sma_1w"][-1] / 1e15)), 1, places=5)
        self.assertAlmostEqual(m["blocos"]["por_dia"], (s["block_count_cumulative"][-1] - s["block_count_cumulative"][-8]) / 7, places=2)
        self.assertEqual(m["forca"]["recorde"], max(c.arredondar(x / 1e18, 7) for x in s["hashrate_sma_1w"] if x))
        self.assertEqual(m["aperto"]["agora"], s["hashrate_sma_1m"][-1] < s["hashrate_sma_2m"][-1])
        for k, v in m["diario"]["valores"].items():
            self.assertIsNotNone(v[-1], k)

    def test_um_dia_sem_valor_nao_para_a_coleta(self):
        for k in CAT["mineracao"]["series"]:
            for atras in (3, 9, 100):   # conta a partir do dia em andamento: há 1 semana, dentro dela e no meio da janela de 12 meses
                furada = BRUTAS[k][:]
                furada[-atras] = None
                d = t.montar(CAT, {**BRUTAS, k: furada}, AGORA, gerar_amostra.mercados(BRUTAS))
                self.assertEqual(aceite.validar(d, CAT, HOJE), [], f"{k}, {atras} dias atrás")
        dif = BRUTAS["difficulty"][:]
        dia = mineracao.ajustes(dif, 0)[-1][0]
        dif[dia] = None
        self.assertEqual(mineracao.ajustes(dif, 0)[-1], (dia + 1, mineracao.ajustes(BRUTAS["difficulty"], 0)[-1][1]), "o ajuste aparece um dia depois, e não some")
        self.assertEqual(mineracao.media_com_furos([1, None, 3, None, None, None], 3, 1), [None, None, 2, None, None, None])

    def test_uma_serie_torta_na_fonte_e_percebida(self):
        dia = c.indice("2019-05-08")
        for k, vezes, erro in (("hashrate_sma_1w", 1.1, "^hashrate_sma_1w não bate com a conta refeita em 2019-05-08"), ("hashrate_sma_2m", 1000, "^hashrate_sma_2m não bate"),
                               ("hash_price", 1.01, "^hash_price não bate"), ("fee_share_1m", 1.2, "^fee_share_1m não bate"), ("block_count_cumulative", 0.5, "contagem de blocos andou para trás")):
            torta = BRUTAS[k][:]
            torta[dia] *= vezes
            with self.assertRaisesRegex(ValueError, erro):
                t.montar(CAT, {**BRUTAS, k: torta}, AGORA)

    def test_aceite_da_sala(self):
        def com(mudar):
            d = publicavel(); mudar(d["mineracao"])
            return aceite.validar(d, CAT, HOJE)

        for mudar, trecho in ((lambda m: m["halving"].update(faltam=5), "conta do halving"), (lambda m: m["halving"].update(agora=6.25), "conta do halving"),
                              (lambda m: m["ajuste"].update(faltam=3000), "ajuste de dificuldade"), (lambda m: m["ajuste"]["ultimos"].append(["2026-12-24", -90]), "ajuste de dificuldade"),
                              (lambda m: m["forca"].update(recorde=1e-9), "força, ritmo"), (lambda m: m["blocos"].update(minutos=60), "força, ritmo"), (lambda m: m["blocos"].update(transacoes_dia=7e7), "taxas maiores"), (lambda m: m["receita"].update(taxas_dia=1e9), "taxas maiores"),
                              (lambda m: m["diario"]["valores"]["cheios"].__setitem__(-1, 0.99), "o espaço usado foi de"),
                              (lambda m: m["aperto"].update(agora=not m["aperto"]["agora"]), "períodos de aperto"), (lambda m: m["semanal"]["valores"].pop("cheios"), "mineração, semanal: séries"),
                              (lambda m: m["diario"]["valores"]["forca7"].__setitem__(-1, None), "mineração, diario, forca7: sem dado")):
            erros = com(mudar)
            self.assertTrue(any(trecho in e for e in erros), f"esperava {trecho!r} em {erros}")
        antes = publicavel(); del antes["mineracao"]
        self.assertEqual(aceite.validar(publicavel(), CAT, HOJE, anterior=antes), [], "o arquivo de antes da sala não trava a primeira coleta")


class LaboratorioTests(unittest.TestCase):
    def test_o_codigo_segue_o_protocolo(self):
        p = (RAIZ / "monitor" / "terminal-bitcoin" / "protocolo-laboratorio.md").read_text(encoding="utf-8")
        for k in lab.REGRAS:
            self.assertIn(f"| `{k}` |", p)
        self.assertEqual(p.count("| `"), len(lab.REGRAS))
        fonte = (PASTA / "laboratorio.py").read_text(encoding="utf-8")
        for trecho in ("DISTANCIA = 91 ", "PRAZOS = (182, 365, 730)", "SORTEIOS = 10_000", "SUSTO = -20.0", "PERIODO_MINERACAO = 14"):
            self.assertIn(trecho, fonte)
        for trecho in ("91 dias seguidos", "182 e 730", "10.000 sorteios", "20% ou mais abaixo", "de 14 dias ou mais"):
            self.assertIn(trecho, p)

    def test_caso_novo_so_depois_de_91_dias_sem_a_condicao(self):
        v = [None, True] + [False] * 90 + [True] + [False] * 91 + [True, True] + [None] * 91 + [True]
        self.assertEqual(lab.casos_da_condicao(v, 0), (1, [184, 277]))
        self.assertEqual(lab.casos_da_condicao([False] * 91 + [True], 0), (0, [91]))
        self.assertEqual(lab.casos_da_condicao([False] * 90 + [True], 0), (0, []), "com menos de 91 dias de amostra, não se sabe o que veio antes")
        self.assertEqual(lab.casos_da_condicao([True] * 300, 0), (0, []), "o que já valia no começo não é caso novo")
        self.assertEqual(lab.casos_da_condicao([None] * 5, 0), (None, []))

    def test_volta_da_mineracao(self):
        v = [1.1] * 5 + [0.9] * 13 + [1.0] + [0.9] * 14 + [1.0] * 3 + [0.9] * 20 + [1.2] + [0.9] * 100 + [1.0]
        self.assertEqual(lab.casos_da_mineracao(v, 0), (0, [33, 157]), "13 dias não bastam, e a volta 24 dias depois é perto demais")

    def test_datas_fixas(self):
        d = lab.datas_fixas(c.indice("2012-01-01"), c.indice("2014-07-01"), ["2012-11-28", "2016-07-09"])
        self.assertEqual({k: [c.dia(i) for i in v] for k, v in d.items()}, {"halving": ["2012-11-28"], "placebo_marco": ["2012-03-01", "2013-03-01", "2014-03-01"], "placebo_sexta13": ["2012-01-13", "2013-09-13", "2014-06-13"]})

    def test_entra_no_dia_seguinte(self):
        p = [100, 50, 40, 80, 100, 60]
        self.assertEqual([None if x is None else round(x, 9) for x in lab.retornos(p, 2)], [60, (100 / 40 - 1) * 100, (60 / 80 - 1) * 100, None, None, None])
        self.assertAlmostEqual(lab.pior(p, 0, 2), -20)
        self.assertEqual(lab.pior(p, 1, 2), 0.0, "nunca abaixo da entrada")

    def test_sorteio_respeita_a_distancia_e_da_a_mesma_chance(self):
        vistos = []
        with mock.patch.object(lab.statistics, "median", side_effect=lambda g: vistos.append(list(g)) or 0):
            lab.sortear(list(range(400)), 3, lab.random.Random(1), 3000)
        self.assertTrue(all(b - a >= 91 for g in vistos for a, b in zip(g, g[1:])))
        self.assertEqual((min(g[0] for g in vistos) < 5, max(g[2] for g in vistos) > 394), (True, True))
        self.assertEqual(lab.sortear(list(range(100)), 3, lab.random.Random(1), 10), [], "não cabem")

    def test_numeros_de_uma_regra_refeitos_a_mao(self):
        s = t.dias_completos(BRUTAS, HOJE)
        r = next(x for x in AMOSTRA["laboratorio"]["regras"] if x["id"] == "placebo_marco")
        ret = []
        for a in range(2012, 2026):
            i = c.indice(f"{a}-03-01")
            ret.append((s["price_close"][i + 366] / s["price_close"][i + 1] - 1) * 100 if i + 366 < len(s["price_close"]) else None)
        feitos = sorted(x for x in ret if x is not None)
        x = r["prazos"]["365"]
        self.assertEqual((x["n"], x["alarmes"]), (len(feitos), sum(y < 0 for y in feitos)))
        self.assertAlmostEqual(x["mediana"], (feitos[(len(feitos) - 1) // 2] + feitos[len(feitos) // 2]) / 2, places=1)
        self.assertEqual(sum(k["prazos"]["365"] is None for k in r["casos"]), len(r["casos"]) - x["n"])

    def test_sorteio_e_sempre_o_mesmo(self):
        s = t.dias_completos(BRUTAS, HOJE)
        a, b = (lab.regras(s, c.indice(t.DESDE_GRAFICO), AMOSTRA["halvings"]) for _ in range(2))
        self.assertEqual(a, b)

    def test_quedas_parecidas(self):
        p = [100, 65, 55, 80, 120] + [60] * 400
        m = [100] * 4 + [120] * 401
        q = lab.quedas(p, m, 0)
        self.assertEqual(q["30"][0], {"topo": "2009-01-01", "chegou": "2009-01-02", "caiu_mais": round((55 / 65 - 1) * 100, 1), "dias_ate_menor": 1, "um_ano": round((60 / 55 - 1) * 100, 1), "dias_ate_recorde": 3})
        self.assertEqual((len(q["40"]), len(q["50"]), q["50"][0]["dias_ate_recorde"], q["60"]), (2, 1, None, []))

    def test_em_reais(self):
        semanas = c.domingos(c.indice("2012-01-01"), c.indice("2012-01-15"))
        m = {"series": {"fx_usdbrl": {"pontos": [["2011-12-26", 1.8], ["2012-01-09", 2.0], ["2012-01-11", 9.0]]}, "juros_br_selic": {"pontos": [["2011-12-25", 10.0], ["2012-01-10", 20.0]]}}}
        r = lab.em_reais(m, semanas)
        self.assertEqual(r["dolar"], [1.8, 1.8, 2.0], "a semana sem barra repete a anterior, e a barra parcial não entra")
        self.assertAlmostEqual(r["selic"][2], 1.1 ** (7 / 365.25) * 1.2 ** (7 / 365.25), places=6)
        m["series"]["fx_usdbrl"]["pontos"].append(["2012-01-02", None]); m["series"]["juros_br_selic"]["pontos"].append(["2012-01-12", None])
        self.assertEqual(lab.em_reais(m, semanas), r, "ponto sem valor não derruba a conta")
        self.assertIsNone(lab.em_reais(m, c.domingos(c.indice("2012-01-01"), c.indice("2012-02-12"))), "dólar parado há quatro semanas não é repetido")
        for sem in (None, {}, {"series": {"fx_usdbrl": m["series"]["fx_usdbrl"]}}):
            self.assertIsNone(lab.em_reais(sem, semanas))

    def test_dia_sem_preco_usa_o_fechamento_seguinte(self):
        self.assertEqual(lab.sem_buracos([1, None, None, 4, None]), [1, 4, 4, 4, None])

    def test_erro_so_do_laboratorio_nao_para_a_coleta(self):
        with mock.patch.object(t.laboratorio, "montar", side_effect=KeyError("x")), mock.patch("sys.stderr"):
            self.assertIsNone(t.sala("Laboratório", lambda: t.laboratorio.montar()))
        d = publicavel(); d["laboratorio"] = None
        self.assertEqual(aceite.validar(d, CAT, HOJE, anterior=publicavel()), [])

    def test_caso_publicado_nao_some(self):
        d = publicavel(); r = d["laboratorio"]["regras"][11]; r["casos"].pop(0)
        self.assertIn("placebo_marco", " ".join(aceite.casos_que_sumiram(d, publicavel())))
        self.assertEqual(aceite.casos_que_sumiram(publicavel(), publicavel()), [])

    def test_aceite_da_sala(self):
        for mudar, trecho in ((lambda m: m["regras"].pop(), "não são as do protocolo"), (lambda m: m["regras"][0]["prazos"]["365"].update(n=99), "custo_todos, 365 dias: contagem"),
                              (lambda m: m["regras"][11]["prazos"]["182"].update(sorte=120), "placebo_marco, 182 dias"), (lambda m: m["regras"][11]["prazos"]["182"].update(sorte=None), "placebo_marco, 182 dias"),
                              (lambda m: m["regras"][11]["prazos"]["365"].update(mediana=1e9), "placebo_marco, 365 dias"), (lambda m: m["regras"][11]["prazos"]["365"].update(alarmes=99), "placebo_marco, 365 dias"),
                              (lambda m: m.update(quedas={k: [] for k in m["quedas"]}), "quedas fora"), (lambda m: m["reais"]["dolar"].__setitem__(300, m["reais"]["dolar"][300] * 1.5), "dólar ou Selic"), (lambda m: m.update(queda_hoje=5), "quedas fora"),
                              (lambda m: m["reais"]["dolar"].__setitem__(3, 500), "dólar ou Selic"), (lambda m: m["reais"]["selic"].pop(), "dólar ou Selic")):
            d = publicavel(); mudar(d["laboratorio"])
            erros = aceite.validar(d, CAT, HOJE)
            self.assertTrue(any(trecho in e for e in erros), f"esperava {trecho!r} em {erros}")
        d = publicavel(); d["laboratorio"]["reais"] = None
        self.assertEqual(aceite.validar(d, CAT, HOJE), [], "sem o dólar, a página esconde os aportes, e a coleta segue")


class HojeTests(unittest.TestCase):
    def test_variacoes_e_tamanho_do_dia(self):
        p = [100.0] * 360 + [101.0, 100.0] * 5 + [100.0, 103.0]
        x = hoje.tamanho_do_dia(p)
        self.assertEqual((hoje.variacoes(p)["1"], x["menores"], x["dias"]), (3.0, 365, 365), "o maior movimento da janela")
        self.assertIsNone(hoje.variacoes([1.0] * 400 + [None] * 5 + [2.0])["1"], "sem véspera por mais de três dias, sem variação")
        q = [100.0] * 400 + [None, 110.0]
        self.assertEqual((hoje.variacoes(q)["1"], hoje.variacoes(q)["7"], hoje.tamanho_do_dia(q)), (None, 10.0, None), "a véspera tem de ser a véspera")

    def test_trocas(self):
        self.assertEqual(hoje.trocas(["a"] * 20 + ["b", None, "b", "c"], 100), (100, "c", "b"))
        self.assertEqual(hoje.trocas(["a"] + ["b"] * 7, 100), (94, "b", "a"), "o primeiro dos 7 dias entra")
        self.assertIsNone(hoje.trocas(["a"] + ["b"] * 8, 100), "fora dos últimos 7 dias")
        self.assertEqual(hoje.quantas(["a", None, "b", "a", "a"]), 2)

    def test_agenda(self):
        with tempfile.TemporaryDirectory() as p:
            arq = Path(p) / "a.json"
            tipo = lambda fuso, hora, *datas: {"fuso": fuso, "hora": hora, "fonte": "F", "url": "https://x", "datas": list(datas)}  # noqa: E731
            arq.write_text(json.dumps({"conferido_em": "2026-12-29", "tipos": {"cpi": tipo("America/New_York", "08:30", "2027-01-13", "2027-04-13"), "copom": tipo("America/Sao_Paulo", "18:30", "2027-01-27")}}), encoding="utf-8")
            a = hoje.agenda(c.indice("2027-01-13"), str(arq))
        self.assertEqual(a["eventos"], [{"tipo": "copom", "utc": "2027-01-27T21:30Z"}, {"tipo": "cpi", "utc": "2027-04-13T12:30Z"}], "horário de verão de Nova York; o dia já completo não aparece")
        self.assertEqual(a["acabando"], ["copom"])

    def test_a_agenda_de_verdade_e_legivel(self):
        x = json.loads(Path(hoje.AGENDA).read_text(encoding="utf-8"))["tipos"]
        self.assertTrue(all(v["datas"] == sorted(set(v["datas"])) and v["url"].startswith("https://") for v in x.values()))
        self.assertIn({"tipo": "fed", "utc": "2027-01-27T19:00Z"}, hoje.agenda(c.indice("2026-12-29"))["eventos"])


class VoltaTests(unittest.TestCase):
    def test_cada_barra_na_sexta_da_semana_dela(self):
        i = c.indice
        p = [(i("2026-12-12"), 1), (i("2026-12-14"), 2), (i("2026-12-24"), 3), (i("2026-12-26"), 4), (i("2026-12-29"), 5)]
        self.assertEqual(volta.sextas(p, i("2026-12-25")), {i("2026-12-18"): 2, i("2026-12-25"): 3}, "sábado, segunda e quinta vão para a sexta; a semana aberta não entra")

    def test_correlacao(self):
        x = [math.sin(j * 1.7) for j in range(60)]
        self.assertEqual([None if r is None else round(r, 9) for r in volta.correlacoes(x, [2 * y for y in x])[50:53]], [None, 1.0, 1.0])
        self.assertAlmostEqual(volta.correlacoes(x, [-y ** 3 for y in x])[-1], -1)
        self.assertIsNone(volta.correlacoes(x, [None] * 10 + x[10:])[55], "faltam mais de 10% das semanas")
        self.assertEqual(volta.mudancas([4.0, 4.5, None], "juro"), [0.5, None])

    def test_dado_vencido_nao_entra(self):
        fim = c.indice("2026-12-29")
        m = {"series": {"juros_eua_fed": {"pontos": [["2026-12-14", 4.0]]}, "infl_eua_12m": {"pontos": [["2025-11-01", 2.0], ["2026-11-01", 3.0]]},
                        "juros_br_selic": {"pontos": [["2026-12-29", 13.0], ["2027-01-10", 9.0]]}, "cripto_dominancia_btc": {"pontos": [["2026-12-20", 50.0]]}}}
        q = volta.quadro(m, fim)
        self.assertEqual(set(q), {"inflacao_eua", "selic"}, "15 dias é velho para um juro diário")
        self.assertEqual((q["inflacao_eua"]["ha_um_ano"], q["selic"]["valor"]), (2.0, 13.0), "data futura não entra")
        self.assertEqual(volta.cripto(m, fim), {})
        self.assertIsNone(volta.montar([1.0] * 10, None))

    def test_semana_aberta_na_coleta_de_mercados_nao_entra(self):
        s = t.dias_completos(BRUTAS, HOJE)
        self.assertEqual(volta.montar(s["price_close"], {**gerar_amostra.mercados(BRUTAS), "gerado_utc": "2026-12-18T18:00+00:00"})["ate"], "2026-12-11", "coletado na própria sexta, o fechamento dela ainda não existe")

    def test_aceite_das_salas_novas(self):
        for mudar, trecho in ((lambda d: d["hoje"]["variacoes"].update({"1": 50}), "variação do dia"), (lambda d: d["hoje"]["agenda"]["eventos"].insert(0, {"tipo": "fed", "utc": "2026-01-01T10:00Z"}), "já passou"),
                              (lambda d: d["volta"]["mercados"]["ouro"]["serie"].pop(), "ouro: correlação"), (lambda d: d["volta"]["precos"]["ouro"].__setitem__(-1, -3), "série de preço"),
                              (lambda d: d["volta"]["quadro"]["fed"].update(valor=400), "juro, inflação")):
            d = publicavel(); mudar(d)
            erros = aceite.validar(d, CAT, HOJE)
            self.assertTrue(any(trecho in e for e in erros), f"esperava {trecho!r} em {erros}")
            avisos = aceite.tirar_salas_com_erro(d)
            self.assertEqual((len(avisos), aceite.validar(d, CAT, HOJE)), (1, []), "a sala com erro sai, e as outras são publicadas")
        d = publicavel(); d["hoje"] = d["volta"] = None
        self.assertEqual(aceite.validar(d, CAT, HOJE), [])

    def test_mercado_parado_nao_segura_a_coleta(self):
        s, m = t.dias_completos(BRUTAS, HOJE), gerar_amostra.mercados(BRUTAS)
        m["series"]["idx_nasdaq100"]["pontos"] = m["series"]["idx_nasdaq100"]["pontos"][:-2]
        d = publicavel(); d["volta"] = volta.montar(s["price_close"], m)
        self.assertIsNone(d["volta"]["precos"]["nasdaq"][-1])
        self.assertLess(d["volta"]["mercados"]["nasdaq"]["em"], d["volta"]["ate"])
        self.assertEqual(aceite.validar(d, CAT, HOJE), [])
        self.assertIsNone(volta.montar(s["price_close"], {**m, "gerado_utc": "2026-11-20T12:00+00:00"}), "mercados.json parado há mais de três semanas")

    def test_cotacao_do_meio_da_semana_nao_vira_fechamento(self):
        s, m = t.dias_completos(BRUTAS, HOJE), gerar_amostra.mercados(BRUTAS)
        certo = volta.montar(s["price_close"], m)["mercados"]["ouro"]
        m["series"]["com_ouro"]["coletado_utc"] = "2026-12-15T12:00+00:00"
        self.assertEqual((certo["em"], volta.montar(s["price_close"], m)["mercados"]["ouro"]["em"]), ("2026-12-18", "2026-12-11"))

    def test_um_ano_antes_e_o_mesmo_mes(self):
        i = c.indice
        self.assertEqual(volta.ha_um_ano([(i("2025-11-01"), 1), (i("2026-11-01"), 2)]), 1)
        self.assertIsNone(volta.ha_um_ano([(i("2025-10-01"), 1), (i("2025-12-01"), 1), (i("2026-11-01"), 2)]), "falta o mês: não vale o vizinho")


class CompraTests(unittest.TestCase):
    def test_faixas_somam_o_total_e_a_menor_sai_por_diferenca(self):
        m = AMOSTRA["compra"]
        self.assertAlmostEqual(sum(x["parte"] for x in m["faixas"].values()), 100, delta=0.05)
        r = compra.resumo([10.0] * 400 + [None, 14.0], [100.0] * 402, 401)
        self.assertEqual(r, {"moedas": 14, "parte": 14.0, "mudou": {"30": 4, "365": 4}})

    def test_recentes_e_antigas_tem_de_somar_o_total(self):
        s = gerar_amostra.saldos(BRUTAS); s["lth_supply"][-5] *= 1.1
        with self.assertRaises(ValueError):
            compra.montar(BRUTAS["price_close"], s, [0], "2012-01-01")

    def test_documento_vencido_sai(self):
        d = compra.documentos(37670.0, c.indice("2026-12-29"))
        self.assertEqual((d["empresa"]["preco_contra_custo"], d["vencidos"]), (-50.0, []))
        self.assertEqual(compra.documentos(50000.0, c.indice("2027-04-10"))["vencendo"], ["Strategy"])
        d = compra.documentos(50000.0, c.indice("2027-12-29"))
        self.assertEqual((d["empresa"], d["fundos"], len(d["vencidos"])), (None, None, 2))

    def test_os_documentos_de_verdade(self):
        d = json.loads(Path(compra.DOCUMENTOS).read_text(encoding="utf-8")); e = d["empresa"]
        self.assertAlmostEqual(e["custo_total"] / e["bitcoins"] / e["custo_medio"], 1, delta=0.005)
        urls = [e["url"], e["url_fins_de_ano"], *[x["url"] for x in d["fundos"]["itens"]]]
        self.assertTrue(all(u.startswith("https://www.sec.gov/Archives/edgar/data/") for u in urls))


class FundoTests(unittest.TestCase):
    def fonte(self, *v):
        return lambda u: json.dumps({"funds": {"IBIT": [{"date": d, "btc_held": q} for d, q in v]}}).encode()

    def test_le_junta_e_corta_no_ultimo_dia(self):
        f, avisos = fundo.ler("2026-12-28", None, self.fonte(("2026-11-20", 760926.2), ("2026-12-01", 725028.9), ("2026-12-28", 704298.8), ("2026-12-29", 704200)))
        self.assertEqual((f["em"], f["bitcoins"], f["mes_antes"], avisos), ("2026-12-28", 704299, ["2026-11-20", 760926], []))
        g, _ = fundo.ler("2026-12-30", f, self.fonte(("2026-12-29", 704200)))
        self.assertEqual((len(g["serie"]), g["em"]), (4, "2026-12-29"), "ponto antigo que saiu da fonte continua")

    def test_fonte_ruim_mantem_o_publicado_e_avisa(self):
        f, _ = fundo.ler("2026-12-28", None, self.fonte(("2026-12-28", 704299)))
        def cai(u):
            raise OSError("fora do ar")
        for fonte in (cai, self.fonte(("2026-12-29", 7042)), self.fonte(("2026-12-29", 400000)), self.fonte(), lambda u: b"<html>"):
            g, avisos = fundo.ler("2026-12-29", f, fonte)
            self.assertEqual((g["bitcoins"], len(avisos)), (704299, 1))
        self.assertEqual(fundo.ler("2026-12-29", None, cai)[0], None)

    def test_aceite(self):
        d = publicavel(); d["compra"]["fundo"]["bitcoins"] += 1
        self.assertIn("quem compra: série diária do fundo incoerente", aceite.validar(d, CAT, HOJE))


class FormularioDaSecTests(unittest.TestCase):
    HOJE = dt.date(2027, 2, 12)
    L = "https://www.sec.gov/Archives/edgar/data/0001050446/000119312527000001/mstr-20270208.htm"

    def base(self):
        return {"empresa": {"nome": "Strategy", "em": "2026-12-27", "bitcoins": 855000, "custo_total": 64420000000, "custo_medio": 75340, "url": self.L, "fins_de_ano": [["2025-12-31", 672500]], "url_fins_de_ano": self.L},
                "fundos": {"de": "2025-12-31", "ate": "2026-09-30", "itens": [{"nome": n, "antes": 1000, "agora": 1200, "url": self.L} for n in sec.FUNDOS]}}

    def strategy(self, **m):
        d = self.base()
        return d, sec.empresa(d, {"DATA": "07/02/2027", "BITCOINS": "860.000", "CUSTO_TOTAL": "64,80", "CUSTO_MEDIO": "75,349", "LINK": self.L, "FIM_DE_ANO": "856000", "LINK_FIM_DE_ANO": self.L, **m}, self.HOJE)

    def trimestre(self, d, quando, q="1.300", **m):
        return sec.fundos(d, {"DATA": quando, **{k: q for k in sec.FUNDOS}, **{f"LINK_{k}": self.L for k in sec.FUNDOS}, **m}, dt.date(2027, 6, 1))

    def test_numeros_datas_e_links(self):
        self.assertEqual([sec.inteiro(x, "") for x in ("855000", "855.000", "855,000", " US$ 75,340 ")], [855000, 855000, 855000, 75340])
        self.assertEqual((sec.bilhoes("64,42", ""), sec.bilhoes("64.42", "")), (64420000000, 64420000000))
        self.assertEqual(sec.link("https://www.sec.gov/ix?doc=/Archives/edgar/data/1/2/a.htm", ""), "https://www.sec.gov/Archives/edgar/data/1/2/a.htm")
        for f, x in ((sec.inteiro, "855,5"), (sec.inteiro, "85.50"), (sec.inteiro, "0"), (sec.inteiro, "-5"), (sec.bilhoes, "64420000000"), (sec.link, "https://exemplo.com/a"), (sec.link, self.L + '" onclick="x')):
            with self.assertRaises(sec.Recusa, msg=x):
                f(x, "campo")

    def test_strategy(self):
        d, linhas = self.strategy()
        self.assertEqual((d["empresa"]["em"], d["empresa"]["bitcoins"], d["empresa"]["fins_de_ano"][-1]), ("2027-02-07", 860000, ["2026-12-31", 856000])); self.assertEqual(len(linhas), 5)
        for m, trecho in (({"DATA": "27/12/2026"}, "mais novo"), ({"DATA": "20/02/2027"}, "não chegou"), ({"BITCOINS": "680.000"}, "custo médio digitado"), ({"FIM_DE_ANO": ""}, "Falta o fim de 2026"),
                          ({"BITCOINS": "8.600.000", "CUSTO_TOTAL": "648"}, "Confira os zeros")):
            with self.assertRaisesRegex(sec.Recusa, trecho):
                self.strategy(**m)
        self.strategy(BITCOINS="8.600.000", CUSTO_TOTAL="648", CERTO="true")

    def test_fundos_a_comparacao_comeca_no_fim_do_ano_anterior(self):
        d = self.base(); self.trimestre(d, "31/12/2026")
        self.assertEqual((d["fundos"]["de"], d["fundos"]["itens"][0]["antes"], d["fundos"]["itens"][0]["agora"]), ("2025-12-31", 1000, 1300))
        self.trimestre(d, "31/03/2027", "1.400")
        self.assertEqual((d["fundos"]["de"], d["fundos"]["itens"][0]["antes"], d["fundos"]["itens"][0]["agora"]), ("2026-12-31", 1300, 1400))
        for quando, trecho in (("31/03/2027", "Preencha primeiro"), ("15/12/2026", "último dia do trimestre"), ("30/09/2026", "mais novo")):
            with self.assertRaisesRegex(sec.Recusa, trecho):
                self.trimestre(self.base(), quando)

    def test_arquivo_mantem_o_desenho_e_o_resultado_passa_no_aceite(self):
        texto = Path(sec.ARQUIVO).read_text(encoding="utf-8")
        self.assertEqual(sec.escrever(json.loads(texto)), texto)

    def test_formularios_so_abrem_pedido_e_nao_leem_a_sec(self):
        for f in ("sec-strategy.yml", "sec-fundos.yml"):
            y = (RAIZ / ".github/workflows" / f).read_text(encoding="utf-8")
            corpo = y.split("jobs:")[1]
            self.assertNotIn("curl", y); self.assertNotIn("pr merge", y); self.assertIn("gh pr create --base main", y)
            for bloco in corpo.split("run: |")[1:]:
                self.assertNotIn("${{ inputs", bloco.split("- name")[0], "o que foi digitado nunca entra no comando")

    AVISO_STRATEGY = """strategy_data: 10/01/2027
strategy_bitcoins: 856.000
strategy_custo_total: 64,50
strategy_custo_medio: 75.350
strategy_link: https://www.sec.gov/Archives/edgar/data/1050446/1/a.htm
strategy_fim_de_ano: 855.000
strategy_link_fim_de_ano: https://www.sec.gov/Archives/edgar/data/0001050446/1/b.htm"""
    AVISO_FUNDOS = "fundos_data: 31/12/2026\n" + "\n".join(
        f"fundos_{n}: {q}\nfundos_link_{n}: https://www.sec.gov/Archives/edgar/data/{k}/1/c.htm"
        for n, q, k in (("ibit", "704.000", 1980994), ("fbtc", "180.000", 1852317), ("gbtc", "125.000", 1588489), ("mini", "63.000", 2015034)))

    @staticmethod
    def base_aviso():
        """Fixa, para os testes não dependerem dos números que estão no site."""
        return {"empresa": {"nome": "Strategy", "em": "2026-12-27", "bitcoins": 855000, "custo_total": 64420000000, "custo_medio": 75340, "url": "u", "fins_de_ano": [["2025-12-31", 672500]], "url_fins_de_ano": "u"},
                "fundos": {"de": "2025-12-31", "ate": "2026-09-30", "itens": [{"nome": n, "antes": a, "agora": q, "url": "u"} for n, a, q in (("I", 770792, 801033), ("F", 201684, 183167), ("G", 165591, 126988), ("M", 48475, 63087))]}}

    def test_aviso_vale_para_um_ou_para_os_dois(self):
        hoje = dt.date(2027, 3, 12)
        d = self.base_aviso(); linhas = sec.aviso(d, {"CORPO": f"```\r\n{self.AVISO_STRATEGY}\r\n\r\n{self.AVISO_FUNDOS}\r\n```"}, hoje)
        self.assertEqual((d["empresa"]["em"], d["empresa"]["bitcoins"], d["empresa"]["fins_de_ano"][-1]), ("2027-01-10", 856000, ["2026-12-31", 855000]))
        self.assertEqual((d["fundos"]["ate"], [x["agora"] for x in d["fundos"]["itens"]]), ("2026-12-31", [704000, 180000, 125000, 63000]))
        self.assertEqual(len(linhas), 12)
        d = self.base_aviso(); sec.aviso(d, {"CORPO": self.AVISO_STRATEGY}, hoje)
        self.assertEqual(d["fundos"], self.base_aviso()["fundos"])

    def test_aviso_recusa_o_que_foge_do_modelo(self):
        a = self.AVISO_STRATEGY
        for corpo, trecho in (("", "vazio"), (a + "\nobrigado!", "fora do modelo"), (a + "\nstrategy_certo: true", "fora do modelo"), (a + "\nstrategy_data: 11/01/2027", "duas vezes"),
                              (a.replace("strategy_custo_medio: 75.350\n", ""), "strategy_custo_medio"), (a.replace("data/1050446/", "data/1980994/"), "pasta certa"),
                              (a.replace("856.000", "85.600"), "Confira"), (self.AVISO_FUNDOS.replace("63.000", "6.300"), "mudança demais")):
            with self.subTest(trecho), self.assertRaisesRegex(sec.Recusa, trecho):
                sec.aviso(self.base_aviso(), {"CORPO": corpo}, dt.date(2027, 3, 12))

    def test_recusa_do_aviso_leva_aos_formularios_que_existem(self):
        for rotina in re.findall(r"workflows/([\w-]+\.yml)", sec.FORMULARIOS):
            self.assertTrue((RAIZ / ".github/workflows" / rotina).exists())
        self.assertNotIn("actions/workflows", (RAIZ / "monitor/terminal-bitcoin/compra.js").read_text(encoding="utf-8"), "a página pública não leva a formulário que só o dono usa")

    def test_aviso_so_vale_da_conta_do_dono_e_nao_publica(self):
        y = (RAIZ / ".github/workflows/sec-aviso.yml").read_text(encoding="utf-8")
        self.assertIn("if: github.event.issue.user.login == github.repository_owner && startsWith(github.event.issue.title, '[SEC]')", y)
        self.assertNotIn("curl", y); self.assertNotIn("pr merge", y); self.assertIn("gh pr create --base main", y)
        for bloco in y.split("run: |")[1:]:
            self.assertNotIn("${{", bloco.split("- name")[0].split("env:")[0], "o texto da issue nunca entra no comando")


def _zip(*linhas):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("x.csv", "\n".join(linhas))
    return b.getvalue()


class DerivativosTests(unittest.TestCase):
    FIM = c.indice("2021-02-10")

    def fonte(self, pedidos, sem=()):
        cme = [{"report_date_as_yyyy_mm_dd": "2021-02-02T00:00:00.000", "cftc_contract_market_code": k, "open_interest_all": "100", "lev_money_positions_long": "10", "lev_money_positions_short": "40", "asset_mgr_positions_long": "30"} for k in ("133741", "133742")]
        def buscar(u):
            pedidos.append(u)
            if any(x in u for x in sem):
                return None
            if "cftc" in u:
                return json.dumps(cme).encode()
            if "fundingRate" in u:
                return _zip("calc_time,funding_interval_hours,last_funding_rate", *[f"{i},8,0.0001" for i in range(90)])
            if "BVOL" in u:
                return _zip("calc_time,symbol,index_value", *["1,B,60.04"] * 43200)
            return _zip("create_time,symbol,sum_open_interest", *[f"{i // 2},BTCUSDT,{10000 + i // 2}" for i in range(576)])
        return buscar

    def test_leitura_e_contas(self):
        pedidos = []; r = derivativos.coletar(self.FIM, None, self.fonte(pedidos))
        self.assertEqual(r["avisos"], [])
        self.assertEqual((r["taxa"]["em"], r["taxa"]["valor"]), ("2021-01-01", 10.95), "0,01% três vezes por dia são 10,95% ao ano")
        self.assertEqual((r["abertos"]["em"], r["abertos"]["valor"]), ("2021-02-09", 10144), "linha repetida conta uma vez")
        self.assertEqual((r["cme"]["abertos"], r["cme"]["saldo"]["alavancados"], r["cme"]["lados"]["gestores"]["comprado"]), ([510], [-153], 153), "contrato comum vale 5, e o micro, 0,1")
        self.assertEqual(len(pedidos), 2 + 13 + 24); self.assertEqual((r["cme"]["opcoes"], r["esperada"]), (0, None))
        pedidos.clear(); de_novo = derivativos.coletar(self.FIM + 7, r, self.fonte(pedidos))
        self.assertEqual(len(pedidos), 3, "só a CFTC e a terça-feira nova")
        self.assertEqual(de_novo["abertos"]["serie"][:-1], r["abertos"]["serie"])

    def test_arquivo_que_falta_e_fonte_que_cai(self):
        pedidos = []; r = derivativos.coletar(self.FIM, None, self.fonte(pedidos, ("2021-02-09", "2020-10-06")))
        self.assertEqual((r["abertos"]["em"], r["abertos"]["serie"][-1]), ("2021-02-02", None))
        pedidos.clear(); derivativos.coletar(self.FIM, r, self.fonte(pedidos))
        self.assertTrue(any("2021-02-09" in u for u in pedidos)); self.assertFalse(any("2020-10-06" in u for u in pedidos), "furo antigo não é pedido todo dia")
        def cai(u):
            raise OSError("fora do ar")
        q = derivativos.coletar(self.FIM + 1, r, cai)
        self.assertEqual((q["cme"], len(q["avisos"])), (r["cme"], 2), "o que já foi publicado continua até vencer")
        velho = derivativos.coletar(self.FIM + 90, r, self.fonte(pedidos := [], ("daily/metrics",)))
        self.assertEqual(velho["abertos"]["em"], "2021-02-02", "vencida, a série continua no arquivo; a página a esconde")
        pedidos.clear(); derivativos.coletar(self.FIM + 91, velho, self.fonte(pedidos, ("daily/metrics",)))
        self.assertLess(len(pedidos), 12, "e não é baixada de novo")
        self.assertIsNone(derivativos.montar({"cme": None, "taxa": None, "abertos": None, "esperada": None}, 1.0, []))

    def test_rede_lenta_para_no_limite_e_continua_depois(self):
        agora, pedidos = [0.0], []
        def lenta(u):
            agora[0] += 40
            return self.fonte(pedidos)(u)
        r = derivativos.coletar(self.FIM, None, lenta, lambda: agora[0])
        self.assertLessEqual(agora[0], derivativos.LIMITE + 120); self.assertTrue(any("o tempo acabou" in a for a in r["avisos"]))
        feitos = len(r["taxa"]["serie"]); self.assertGreater(feitos, 0)
        q = derivativos.coletar(self.FIM, r, self.fonte(pedidos)); self.assertEqual((len(q["taxa"]["serie"]), q["avisos"]), (13, []))

    def test_valor_absurdo_e_relatorio_de_opcoes_fora_nao_derrubam_a_sala(self):
        def torta(u):
            if "fundingRate-2020-05" in u:
                return _zip("calc_time,funding_interval_hours,last_funding_rate", *[f"{i},8,9" for i in range(90)])
            if "yw9f" in u:
                raise OSError("fora do ar")
            return self.fonte([])(u)
        r = derivativos.coletar(self.FIM, None, torta)
        self.assertEqual((r["taxa"]["serie"][4], r["cme"]["abertos"], r["cme"]["opcoes"], len(r["avisos"])), (None, [510], None, 2))

    def test_semana_sem_um_dos_contratos_nao_entra(self):
        x = lambda d, k: {"report_date_as_yyyy_mm_dd": d, "cftc_contract_market_code": k, "open_interest_all": "100"}  # noqa: E731
        r = derivativos.cme([x("2021-01-05", "133741"), x("2021-01-12", "133741"), x("2021-01-12", "133742"), x("2021-01-19", "133741")], self.FIM)
        self.assertEqual((r["dias"], r["abertos"]), (["2021-01-05", "2021-01-12"], [500, 510]))

    def test_licenca_no_arquivo_publicado(self):
        self.assertIn("CC BY-NC-SA 4.0", AMOSTRA["derivativos"]["licencas"]["taxa"])

    def test_oscilacao_esperada_e_ocorrida(self):
        self.assertEqual(derivativos.esperada_do_dia([{"index_value": "60.04"}] * 43200), 60.0); self.assertIsNone(derivativos.esperada_do_dia([{"index_value": "60"}] * 100))
        p = [100.0 * (1.02 if i % 2 else 1.0) for i in range(100)]; r = math.log(1.02)
        self.assertAlmostEqual(derivativos.ocorrida(p, 50), 100 * r * math.sqrt(30 / 29 * 365), delta=0.06); self.assertIsNone(derivativos.ocorrida(p, 100)); self.assertIsNone(derivativos.ocorrida([None] + p, 30))
        x = derivativos.com_ocorrida({"dias": [c.dia(40), c.dia(60), c.dia(90)], "serie": [90.0, 10.0, 90.0]}, p)
        self.assertEqual((x["semanas"], x["acima"], len(x["ocorrida"])), (2, 1, 3), "a última ainda não tem os 30 dias seguintes")

    def test_aceite_das_duas_salas(self):
        self.assertEqual(aceite.validar(publicavel(), CAT, HOJE), [])
        for mudar, trecho in ((lambda d: d["compra"]["faixas"]["ate_1"].update(moedas=5), "não somam"), (lambda d: d["compra"]["documentos"]["empresa"].update(bitcoins=85500), "custo médio"), (lambda d: d["compra"]["recentes"]["serie"].pop(), "outro tamanho"),
                              (lambda d: d["derivativos"]["cme"]["saldo"]["bancos"].__setitem__(5, 99999), "não se anulam"), (lambda d: d["derivativos"]["taxa"]["serie"].__setitem__(3, 9999), "taxa com buraco"), (lambda d: d["derivativos"]["abertos"].update(serie=[None] * len(d["derivativos"]["abertos"]["serie"])), "abertos com buraco")):
            d = publicavel(); mudar(d)
            self.assertTrue(any(trecho in e for e in aceite.validar(d, CAT, HOJE)), trecho)
            self.assertEqual((len(aceite.tirar_salas_com_erro(d)), aceite.validar(d, CAT, HOJE)), (1, []))

    def test_falha_nos_saldos_nao_para_a_coleta(self):
        with mock.patch("sys.stderr"):
            d = t.montar(CAT, BRUTAS, AGORA, None, {"supply": [1.0]}, None)
        self.assertEqual((d["compra"], d["derivativos"]), (None, None)); self.assertGreater(d["preco"], 0)


class AceiteTests(unittest.TestCase):
    def reprova(self, d, trecho, hoje=HOJE, **k):
        erros = aceite.validar(d, CAT, hoje, **k)
        self.assertTrue(any(trecho in e for e in erros), f"esperava {trecho!r} em {erros}")

    def test_coleta_boa_passa(self):
        self.assertEqual(aceite.validar(publicavel(), CAT, HOJE), [])
        self.assertEqual(aceite.validar(publicavel(), CAT, HOJE, anterior=publicavel()), [])
        self.assertEqual(aceite.validar(AMOSTRA, CAT, HOJE, amostra=True), [])

    def test_amostra_nao_vai_ao_ar(self):
        self.reprova(AMOSTRA, "sintético")

    def test_atraso(self):
        self.assertEqual(aceite.validar(publicavel(), CAT, HOJE + dt.timedelta(days=2)), [])
        self.reprova(publicavel(), "há 4 dia(s)", hoje=HOJE + dt.timedelta(days=3))
        self.reprova(publicavel(), "há 0 dia(s)", hoje=HOJE - dt.timedelta(days=1))

    def test_buraco_faixa_e_serie_a_menos(self):
        d = publicavel(); d["semanal"]["valores"]["sopr"][300] = None
        self.assertEqual(aceite.validar(d, CAT, HOJE), [], "um furo isolado passa, e a página pula o ponto")
        d["semanal"]["valores"]["sopr"][300:308] = [None] * 8
        self.reprova(d, "semanal, sopr: 8 pontos sem valor, o primeiro na posição 300")
        d = publicavel(); d["diario"]["valores"]["sopr"][-1] = None
        self.reprova(d, "diario, sopr: sem dado no último ponto")
        d = publicavel(); d["semanal"]["valores"]["sopr"][300] = "1,2"
        self.reprova(d, "semanal, sopr: ponto 300 não é número")
        d = publicavel(); d["diario"]["valores"]["supply"][-1] = 0.54
        self.reprova(d, "diario, supply: valor 0.54")
        d = publicavel(); d["diario"]["valores"]["supply"][-1] = 5400
        self.reprova(d, "diario, supply: valor 5400")
        d = publicavel(); del d["diario"]["valores"]["puell"]
        self.reprova(d, "diario: séries diferentes")
        d = publicavel(); d["semanal"]["valores"]["mvrv"].pop()
        self.reprova(d, "semanal, mvrv: 781 pontos, esperava 782")
        d = publicavel(); d["semanal"]["valores"]["mvrv"][0] = d["semanal"]["valores"]["mvrv"][-1] = d["diario"]["valores"]["mvrv"][0] = None
        self.assertEqual(aceite.validar(d, CAT, HOJE), [], "um furo isolado na ponta não segura a publicação")
        d["semanal"]["valores"]["mvrv"][:8] = [None] * 8
        self.reprova(d, "semanal, mvrv: sem dado no começo")
        self.assertIsNone(publicavel()["semanal"]["valores"]["p200w"][0], "só a média de 200 semanas começa depois")

    def test_escada_bate_com_os_indicadores(self):
        d = publicavel(); d["niveis"]["lth_mvrv"]["valor"] *= 100
        self.reprova(d, "escada: preço ÷ lth_mvrv dá")
        d = publicavel(); d["niveis"]["sth_mvrv"], d["niveis"]["mvrv"] = d["niveis"]["mvrv"], d["niveis"]["sth_mvrv"]
        self.reprova(d, "escada: preço ÷ sth_mvrv dá")
        d = publicavel(); d["niveis"]["drawdown"]["valor"] *= 1.01
        self.reprova(d, "escada: preço ÷ drawdown dá")
        d = publicavel(); d["niveis"]["p200d"]["valor"] = 0
        self.reprova(d, "escada: preço ou referência sem número")

    def test_referencias_e_ciclos_incoerentes(self):
        def com(mudar):
            d = publicavel(); mudar(d["referencias"], d)
            return d

        def linha(k, **v):
            return com(lambda r, d: r["linhas"][k].update(v))

        self.reprova(linha("cvdd", valor=0), "referência cvdd: preço ÷ 0 fora")
        self.reprova(linha("tmm", valor=1), "referência tmm: preço ÷ 1 fora")
        self.reprova(linha("vaulted", abaixo=999999), "referência vaulted: contagem")
        self.reprova(linha("mvrv", valor=AMOSTRA["niveis"]["mvrv"]["valor"] * 1.02), "referência mvrv: valor diferente do da escada")
        self.reprova(com(lambda r, d: r["linhas"].pop("delta")), "referências diferentes do catálogo: ['delta']")
        self.reprova(com(lambda r, d: r["diario"]["valores"].pop("p50w")), "referências, diario: séries")
        self.reprova(com(lambda r, d: r["diario"]["valores"]["cvdd"].__setitem__(-1, None)), "referências, diario, cvdd: sem dado no último ponto")
        self.reprova(com(lambda r, d: r["semanal"]["valores"]["tmm"].__setitem__(300, 1e8)), "referências, semanal, tmm: preço ÷ linha fora da faixa no ponto 300")
        self.reprova(com(lambda r, d: r["diario"]["valores"]["cvdd"].__setitem__(-1, r["diario"]["valores"]["cvdd"][-2] * 1.4)), "cvdd: salto fora do comum")
        self.reprova(com(lambda r, d: d["ciclos"].reverse()), "ciclos: fora de ordem")
        self.reprova(com(lambda r, d: d["ciclos"].clear()), "ciclos: nenhum")
        self.reprova(com(lambda r, d: d["ciclos"][0].update(volta=1)), "ciclos: topo, menor")
        for errado in ({"dias": 10}, {"volta": 9999}, {"no_dia": 50}):
            self.reprova(com(lambda r, d: d["ciclos"][0].update(errado)), "ciclos: datas e dias")
        self.reprova(linha("tmm", dias=3, abaixo=1), "referência tmm: 3 dias com dado")
        self.reprova(linha("tmm", periodos=[]), "referência tmm: os períodos não somam")

    def test_referencias_ja_publicadas_que_mudam(self):
        antes, d = publicavel(), publicavel()
        v = d["referencias"]["semanal"]["valores"]["balanced"]
        v[200:240] = [x * 1.05 for x in v[200:240]]
        self.reprova(d, "balanced: 40 de 782 semanas já publicadas", anterior=antes)
        del antes["referencias"], antes["ciclos"]
        self.assertEqual(aceite.validar(publicavel(), CAT, HOJE, anterior=antes), [], "o arquivo publicado antes das referências não trava a primeira coleta")

    def test_segunda_fonte_longe_demais(self):
        d = publicavel(); d["conferencia"]["preco"]["ultima"] = 11
        self.reprova(d, "preco: 11% de diferença")
        d = publicavel(); d["conferencia"]["custo"]["ultima"] = 5.1
        self.reprova(d, "custo: 5.1% de diferença")
        d = publicavel(); d["conferencia"] = None
        self.assertEqual(aceite.validar(d, CAT, HOJE), [], "sem a segunda fonte, a coleta segue e a página avisa")

    def test_salto_no_ultimo_dia_espera_um_dia(self):
        d = publicavel(); v = d["diario"]["valores"]["puell"]
        v[-1] = v[-2] * 4
        self.reprova(d, "puell: salto fora do comum no último dia, de")
        self.assertEqual(aceite.validar(d, CAT, HOJE, aceitar_revisao=True), [], "conferido à mão, sai")
        v[-2] = v[-1]
        self.assertEqual(aceite.validar(d, CAT, HOJE), [], "no dia seguinte o valor já se confirmou")
        d = publicavel(); v = d["diario"]["valores"]["nupl"]
        maior = max(abs(b - a) for a, b in zip(v, v[1:]))
        v[-1] = v[-2] - 3.5 * maior
        self.reprova(d, "nupl: salto fora do comum")
        v[-1] = v[-2] - 2.5 * maior
        self.assertEqual(aceite.validar(d, CAT, HOJE), [])

    def test_passado_que_muda_pede_conferencia(self):
        antes, d = publicavel(), publicavel()
        v = d["semanal"]["valores"]["mvrv"]
        v[100:110] = [x * 1.5 for x in v[100:110]]
        self.assertEqual(aceite.validar(d, CAT, HOJE, anterior=antes), [], "poucas semanas corrigidas passam")
        v[200:230] = [x * 1.05 for x in v[200:230]]
        self.reprova(d, "mvrv: 40 de 782 semanas já publicadas", anterior=antes)
        self.assertEqual(aceite.validar(d, CAT, HOJE, anterior=antes, aceitar_revisao=True), [])
        # um erro só nas últimas semanas quase não aparece no histórico inteiro, e aparece nos últimos 12 meses
        d, ontem = publicavel(), publicavel()
        for parte, n in (("semanal", 15), ("diario", 105)):
            d[parte]["valores"]["puell"][-n:] = [2 * x for x in d[parte]["valores"]["puell"][-n:]]
        self.reprova(d, "puell: 104 de 365 dias já publicados", anterior=self.um_dia_antes(ontem))
        self.assertEqual(aceite.validar(publicavel(), CAT, HOJE, anterior=self.um_dia_antes(ontem)), [], "a janela anda um dia, e os pontos se comparam pela data")
        futuro = publicavel(); futuro["ultimo_dia"] = "2026-12-25"
        self.reprova(publicavel(), "andou para trás", anterior=futuro)

    @staticmethod
    def um_dia_antes(d):
        """O arquivo como teria saído na véspera: a janela diária começa e termina um dia antes."""
        s = t.montar(CAT, {k: v[:-1] for k, v in BRUTAS.items()}, AGORA - dt.timedelta(days=1))
        return {**d, "ultimo_dia": "2026-12-23", "diario": s["diario"], "semanal": s["semanal"]}

    def test_lucro_perto_de_zero_nao_acusa_mudanca_a_toa(self):
        antes, d = publicavel(), publicavel()
        d["semanal"]["valores"]["nupl"] = [x + 0.0005 for x in d["semanal"]["valores"]["nupl"]]
        self.assertEqual(aceite.passado_mudou(d, antes), [])

    def test_linha_de_comando(self):
        with tempfile.TemporaryDirectory() as pasta:
            f = Path(pasta) / "a.json"
            f.write_text(json.dumps(AMOSTRA), encoding="utf-8")
            with contextlib.redirect_stdout(io.StringIO()) as saida:
                self.assertEqual(aceite.main([str(f), "--amostra"]), 0)
                self.assertEqual(aceite.main([str(f)]), 1)
                self.assertEqual(aceite.main([str(Path(pasta) / "nao_existe.json")]), 1)
            self.assertIn("APROVADO: 20 indicadores", saida.getvalue())

    def test_linha_de_comando_compara_com_o_anterior_e_avisa_da_segunda_fonte(self):
        with tempfile.TemporaryDirectory() as pasta:
            novo, antes = Path(pasta) / "novo.json", Path(pasta) / "antes.json"
            d, velho = publicavel(), publicavel()
            d["ultimo_dia"], ontem = "2026-12-24", dt.datetime.now(dt.timezone.utc).date() - dt.timedelta(days=1)
            velho["semanal"]["valores"]["mvrv"] = [3 * x for x in velho["semanal"]["valores"]["mvrv"]]
            d["conferencia"]["preco"]["ate"] = "2026-06-28"
            novo.write_text(json.dumps(d), encoding="utf-8"); antes.write_text(json.dumps(velho), encoding="utf-8")
            with mock.patch.object(aceite, "ATRASO_MAXIMO", (ontem - dt.date(2026, 12, 24)).days + 2), contextlib.redirect_stdout(io.StringIO()) as saida:
                self.assertEqual(aceite.main([str(novo)]), 0)
                self.assertIn("::warning::a segunda fonte de preco parou em 2026-06-28, há 179 dias", saida.getvalue())
                self.assertEqual(aceite.main([str(novo), "--anterior", str(antes)]), 1)
                self.assertIn("mvrv: 782 de 782 semanas já publicadas", saida.getvalue())
                self.assertEqual(aceite.main([str(novo), "--anterior", str(antes), "--aceitar-revisao"]), 0)


if __name__ == "__main__":
    unittest.main()
