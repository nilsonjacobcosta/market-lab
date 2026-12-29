"""Testes da coleta de preços, sem rede: fuso da B3, preço da madrugada e data do último dia com negócio.

Rodam antes de cada coleta (monitor-besst.yml) e, se falharem, nada é publicado: por isso usam só respostas simuladas e datas
fixas, nunca os dados nem a lista de feriados do dia.
"""
import contextlib, importlib.util, io, itertools, json, random, tempfile, unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

spec = importlib.util.spec_from_file_location("bp", Path(__file__).resolve().parents[1] / "scripts/besst_painel.py")
bp = importlib.util.module_from_spec(spec); spec.loader.exec_module(bp)
ts = lambda s: int(datetime.fromisoformat(s).replace(tzinfo=timezone.utc).timestamp())
SEM_PREGAO = {"2026-11-02", "2026-11-20", "2026-12-24", "2026-12-25"}


def resposta(barras, meta_preco=None, meta_hora=None):
    """Resposta da fonte. barras: (hora UTC, fechamento) ou (hora UTC, fechamento, volume); sem dizer, o volume é 1000."""
    barras = [b if len(b) == 3 else (*b, 1000) for b in barras]
    meta = {"gmtoffset": -10800}
    if meta_preco:
        meta.update(regularMarketPrice=meta_preco, regularMarketTime=ts(meta_hora))
    j = {"chart": {"result": [{"meta": meta, "timestamp": [ts(h) for h, _, _ in barras],
                               "indicators": {"quote": [{"close": [c for _, c, _ in barras], "volume": [v for _, _, v in barras]}]},
                               "events": {}}]}}
    return io.BytesIO(json.dumps(j).encode())


def pregoes(de, ate):
    """Dias de pregão de uma data a outra, inclusive."""
    d, fim, out = date.fromisoformat(de), date.fromisoformat(ate), []
    while d <= fim:
        if d.weekday() < 5 and d.isoformat() not in SEM_PREGAO:
            out.append(d.isoformat())
        d += timedelta(days=1)
    return out


def todo_dia(ate, preco=10.0):
    """Barras de um papel que negocia em todos os pregões, de 03/11/2026 até a data dada."""
    return [(d + "T13:00:00", preco, 1000) for d in pregoes("2026-11-03", ate)]


def linha(preco, dia, liq=1):
    """Um papel no arquivo bruto."""
    return [preco, dia, {"2026": preco}, {}, 0, "", liq]


class Base(unittest.TestCase):
    def setUp(self):
        for p in (mock.patch.object(bp, "FERIADOS", SEM_PREGAO), mock.patch.object(bp.time, "sleep")):
            p.start()
            self.addCleanup(p.stop)

    def rodar(self, resp, outros_ate="2026-12-28"):
        """coletar() de TESTE3 com nove papéis que negociam todo dia até a data dada: são eles que mostram se o volume do dia já saiu."""
        outros = [resposta(todo_dia(outros_ate)) for _ in range(9)]
        with mock.patch.object(bp.urllib.request, "urlopen", side_effect=[resp, *outros]), contextlib.redirect_stdout(io.StringIO()):
            return bp.coletar(["TESTE3", *(f"L{i}3" for i in range(9))])["TESTE3"]

    def regredir(self, gravado, novos, *barras):
        """sem_regressao com o arquivo anterior numa pasta temporária. Devolve os dados e o que saiu no log."""
        with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(io.StringIO()) as log:
            arq = Path(d) / "ultimo.json"
            arq.write_text(json.dumps(gravado))
            return bp.sem_regressao(novos, arq, *barras), log.getvalue()

    def rotina(self, respostas, gravado):
        """main() --coletar inteiro, numa pasta temporária. respostas: {papel: argumentos de resposta()}."""
        with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(io.StringIO()) as log:
            base = Path(d)
            (base / "brutos").mkdir()
            (base / "brutos" / "ultimo.json").write_text(json.dumps(gravado))
            (base / "universo.json").write_text(json.dumps({"papeis": [dict(ticker=t, empresa=t, setor="Bancos") for t in respostas]}))
            abrir = lambda req, timeout: resposta(*respostas[req.full_url.split("/chart/")[1].split(".SA")[0]])
            with mock.patch.multiple(bp, BASE=base, BRUTOS=base / "brutos"), mock.patch.object(bp.sys, "argv", ["x", "--coletar"]), \
                    mock.patch.object(bp.urllib.request, "urlopen", side_effect=abrir):
                bp.main()
            return json.loads((base / "painel.json").read_text()), json.loads((base / "brutos" / "ultimo.json").read_text()), log.getvalue()


class Coleta(Base):
    def test_fuso_da_b3(self):
        # barra às 01:30 UTC de 19/11 = 22:30 de 18/11 em Brasília
        r = self.rodar(resposta([("2026-11-17T13:00:00", 10.0), ("2026-11-19T01:30:00", 11.0)]))
        self.assertEqual(r[1], "2026-11-18")

    def test_meta_mais_novo_que_a_serie(self):
        # madrugada: a série perdeu o pregão de 19/11, mas o meta tem o fechamento das 18h de 19/11 (21:00 UTC)
        r = self.rodar(resposta([("2026-11-18T13:00:00", 10.0)], 12.5, "2026-11-19T21:00:00"))
        self.assertEqual((r[0], r[1]), (12.5, "2026-11-19"))

    def test_nunca_volta_no_tempo(self):
        gravado = {"A3": [20.0, "2026-11-19", {}, {}, 0, "", 1], "B3X": [5.0, "2026-11-19", {}, {}, 0, "", 1]}
        out, _ = self.regredir(gravado, {"A3": [19.0, "2026-11-18", {"2026": 18}, {}, 0, "", 1]})
        self.assertEqual(out["A3"][:2], [20.0, "2026-11-19"])
        self.assertEqual(out["A3"][2], {"2026": 18})   # demais campos vêm da coleta nova
        self.assertIn("B3X", out)                       # papel que faltou na coleta não some


class DataDoUltimoNegocio(Base):
    """Em dia sem negócio, a fonte repete o último preço com data nova e volume zero ou nulo. A data mostrada é a do último negócio.

    Visto em 28/12/2026: 13 papéis com data de domingo; BSLI3, suspensa pela CVM, com 25 datas para o mesmo preço."""

    def test_barra_sem_volume_nao_muda_a_data(self):
        for volume in (0, None):
            with self.subTest(volume=volume):
                r = self.rodar(resposta([("2026-11-19T13:00:00", 1.89, 500), ("2026-11-23T13:00:00", 1.89, volume),
                                         ("2026-12-28T13:00:00", 1.89, volume)]))
                self.assertEqual((r[0], r[1]), (1.89, "2026-11-19"))

    def test_preco_e_data_sao_do_mesmo_negocio(self):
        r = self.rodar(resposta([("2026-12-22T13:00:00", 10.0, 300), ("2026-12-23T13:00:00", 10.5, 0)]))
        self.assertEqual((r[0], r[1]), (10.0, "2026-12-22"))

    def test_barra_de_domingo(self):
        # 02:00 UTC de segunda, 28/12 = 23:00 de domingo em Brasília
        for volume in (0, None, 1000):
            with self.subTest(volume=volume):
                r = self.rodar(resposta([("2026-12-23T13:00:00", 180.0), ("2026-12-28T02:00:00", 180.0, volume)]))
                self.assertEqual((r[0], r[1]), (180.0, "2026-12-23"))

    def test_barra_das_21h_nao_apaga_o_negocio_do_dia(self):
        # 00:00 UTC de 29/12 = 21:00 de 28/12: a fonte repete o fechamento, sem volume, depois do pregão
        r = self.rodar(resposta([("2026-12-23T13:00:00", 9.0), ("2026-12-28T13:00:00", 9.5), ("2026-12-29T00:00:00", 9.5, 0)]))
        self.assertEqual((r[0], r[1]), (9.5, "2026-12-28"))

    def test_horario_do_meta_em_dia_sem_pregao(self):
        # domingo à noite, domingo de dia, sábado, véspera de Natal e Natal; nem com preço diferente
        for hora in ("2026-12-28T02:00:00", "2026-12-27T15:00:00", "2026-12-26T15:00:00", "2026-12-24T21:00:00", "2026-12-25T21:00:00"):
            for preco in (180.0, 181.0):
                with self.subTest(hora=hora, preco=preco):
                    r = self.rodar(resposta([("2026-12-22T13:00:00", 180.0), ("2026-12-23T13:00:00", 180.0)], preco, hora))
                    self.assertEqual((r[0], r[1]), (180.0, "2026-12-23"))

    def test_horario_do_meta_em_dia_sem_volume(self):
        for volume, preco in itertools.product((0, None), (180.0, 181.0)):
            with self.subTest(volume=volume, preco=preco):
                r = self.rodar(resposta([("2026-12-22T13:00:00", 180.0), ("2026-12-23T13:00:00", 180.0, volume)],
                                        preco, "2026-12-23T21:00:00"))
                self.assertEqual((r[0], r[1]), (180.0, "2026-12-22"))

    def test_meta_com_o_mesmo_preco_nao_prova_negocio(self):
        # de madrugada, a série de todos para em 23/12 e o meta traz hora de 28/12 com o preço do último negócio ou da última barra:
        # num papel que não negocia todo dia, isso não prova nada
        for hora, (ultima, meta) in itertools.product(("2026-12-28T21:00:00", "2026-12-29T02:00:00"),
                                                      ((180.0, 180.0), (181.0, 180.0), (181.0, 181.0))):
            with self.subTest(hora=hora, ultima=ultima, meta=meta):
                barras = [("2026-12-21T13:00:00", 180.0), ("2026-12-22T13:00:00", 180.0, 0), ("2026-12-23T13:00:00", ultima, 0)]
                r = self.rodar(resposta(barras, meta, hora), outros_ate="2026-12-23")
                self.assertEqual((r[0], r[1]), (180.0, "2026-12-21"))
        r = self.rodar(resposta([("2026-12-21T13:00:00", 180.0), ("2026-12-22T13:00:00", 180.0, 0), ("2026-12-23T13:00:00", 180.0)],
                                180.0, "2026-12-28T21:00:00"), outros_ate="2026-12-23")
        self.assertEqual((r[0], r[1]), (180.0, "2026-12-23"))

    def test_nenhuma_barra_com_volume_fica_sem_data(self):
        for volume, meta in itertools.product((0, None), (None, "2026-12-28T21:00:00")):
            with self.subTest(volume=volume, meta=meta):
                r = self.rodar(resposta([("2026-12-22T13:00:00", 5.01, volume), ("2026-12-23T13:00:00", 5.01, volume)],
                                        5.01 if meta else None, meta))
                self.assertEqual((r[0], r[1]), (5.01, None))

    def test_medias_e_liquidez_continuam_iguais(self):
        # o teto e os alertas saem do preço médio do ano e da liquidez: os dias sem volume continuam entrando nos dois
        r = self.rodar(resposta([("2026-12-21T13:00:00", 10.0, 3000), ("2026-12-22T13:00:00", 10.0, 0), ("2026-12-23T13:00:00", 10.0, 0)]))
        self.assertEqual((r[2], r[6]), ({"2026": 10.0}, 10))


class PapelQueNegociaTodoDia(Base):
    """Perto das 23h a fonte zera o volume do dia de quase todos os papéis (12 noites entre 03/11 e 22/12/2026) e, de madrugada, tira
    a barra do dia. O papel líquido não pode voltar um pregão por causa disso, nem ganhar data de dia em que não negociou."""

    def test_volume_do_dia_zerado_a_noite(self):
        # zerado para todos ou só para ele; barra de feriado não conta contra
        for volume, natal, outros_ate in itertools.product((0, None), ([], [("2026-12-25T13:00:00", 10.0, 0)]), ("2026-12-23", "2026-12-28")):
            with self.subTest(volume=volume, natal=bool(natal), outros_ate=outros_ate):
                barras = todo_dia("2026-12-23") + natal + [("2026-12-28T13:00:00", 10.5, volume)]
                r = self.rodar(resposta(barras, 10.5, "2026-12-28T21:00:00"), outros_ate)
                self.assertEqual((r[0], r[1]), (10.5, "2026-12-28"))

    def test_barra_do_dia_sumiu_e_o_preco_e_o_mesmo(self):
        r = self.rodar(resposta(todo_dia("2026-12-23") + [("2026-12-28T13:00:00", None, None)], 10.0, "2026-12-28T21:00:00"))
        self.assertEqual((r[0], r[1]), (10.0, "2026-12-28"))

    def test_primeiro_dia_de_suspensao(self):
        # negociava todo dia e parou: o preço se repete, com volume zero ou só no meta, com hora da noite ou da madrugada
        repetida = resposta(todo_dia("2026-12-23") + [("2026-12-28T13:00:00", 10.0, 0)], 10.0, "2026-12-28T21:00:00")
        so_no_meta = [resposta(todo_dia("2026-12-23"), 10.0, h) for h in ("2026-12-29T00:00:00", "2026-12-29T02:00:00", "2026-12-29T04:00:00")]
        for r in map(self.rodar, [repetida, *so_no_meta]):
            self.assertEqual((r[0], r[1]), (10.0, "2026-12-23"))
        # no segundo dia já não é um papel que negocia todo dia: nem a hora de pregão no meta conta
        r = self.rodar(resposta(todo_dia("2026-12-22") + [("2026-12-23T13:00:00", 10.0, 0)], 10.0, "2026-12-28T21:00:00"))
        self.assertEqual((r[0], r[1]), (10.0, "2026-12-22"))

    def test_zero_no_meio_da_serie_nao_e_a_noite(self):
        # volume zerado só se perdoa na última barra: um dia já encerrado sem volume é dia sem negócio
        r = self.rodar(resposta(todo_dia("2026-12-21") + [("2026-12-22T13:00:00", 10.5, 0), ("2026-12-23T13:00:00", 10.5, 0)]))
        self.assertEqual((r[0], r[1]), (10.0, "2026-12-21"))


def serie(ate, parou=None, preco=10.0, zerar=()):
    """Barras de um papel como coletar() entrega, {dia: (fechamento, volume)}: sem volume depois de `parou` e nos dias de `zerar`."""
    return {d: (preco, 0 if (parou and d > parou) or d in zerar else 1000) for d in pregoes("2026-11-03", ate)}


class PertoDas23h(Base):
    """Com o volume do dia zerado para quase todos, um papel que quase não negocia só ganha a data do dia se o preço for novo:
    diferente do preço do último negócio e do preço da véspera."""

    def test_preco_novo(self):
        dia = "2026-12-28"
        liquidos = {f"L{i}3": serie(dia, zerar=[dia] if i else []) for i in range(9)}     # um deles continua com volume
        for vespera, hoje, esperado in ((10.0, 10.5, (10.5, dia)), (10.0, 10.0, (10.0, "2026-12-22")),
                                        (10.5, 10.5, (10.0, "2026-12-22")), (10.5, 10.0, (10.0, "2026-12-22"))):
            with self.subTest(vespera=vespera, hoje=hoje):
                x = {"2026-12-22": (10.0, 300), "2026-12-23": (vespera, 0), dia: (hoje, 0)}
                self.assertEqual(bp.ultimo_negocio({**liquidos, "X3": x}, "X3", None, None), esperado)

    def test_volume_do_dia_informado(self):
        # com volume em mais da metade dos papéis, o do dia já saiu: preço novo sem volume deixa de contar
        dia = "2026-12-28"
        x = {"2026-12-22": (10.0, 300), "2026-12-23": (10.0, 0), dia: (10.5, 0)}
        for n, esperado in ((0, (10.5, dia)), (5, (10.5, dia)), (6, (10.0, "2026-12-22")), (10, (10.0, "2026-12-22"))):
            with self.subTest(com_volume=n):
                outros = {f"L{i}3": serie(dia, zerar=[] if i < n else [dia]) for i in range(10)}
                self.assertEqual(bp.ultimo_negocio({**outros, "X3": x}, "X3", None, None), esperado)


class DataGravada(Base):
    """A coleta trouxe data mais antiga que a publicada: ou a fonte falhou (fica a publicada), ou a publicada estava errada (corrige)."""
    outros = {f"L{i}3": serie("2026-12-28") for i in range(9)}      # negociam todo dia

    def test_data_errada_e_corrigida_na_coleta_seguinte(self):
        barras = {**self.outros, "BSLI3": serie("2026-12-28", parou="2026-11-19", preco=1.89)}
        for gravada in ("2026-12-27", "2026-12-25", "2026-12-23", "2026-12-28"):   # domingo, Natal e dias de pregão sem negócio
            for extra in ((), (barras,)):
                with self.subTest(gravada=gravada, com_barras=bool(extra)):
                    out, log = self.regredir({"BSLI3": linha(1.89, gravada)}, {"BSLI3": linha(1.89, "2026-11-19")}, *extra)
                    self.assertEqual(out["BSLI3"][:2], [1.89, "2026-11-19"])
                    self.assertIn(f"BSLI3 {gravada} -> 2026-11-19", log)

    def test_papel_que_saiu_da_bolsa(self):
        # OIBR3: a série termina semanas depois do último negócio, e a data publicada, tirada do meta, era de mais tarde ainda
        barras = {**self.outros, "OIBR3": serie("2026-11-13", parou="2026-11-06", preco=0.1)}
        out, _ = self.regredir({"OIBR3": linha(0.1, "2026-11-19")}, {"OIBR3": linha(0.1, "2026-11-06")}, barras)
        self.assertEqual(out["OIBR3"][:2], [0.1, "2026-11-06"])

    def test_falha_passageira_nao_volta_a_data(self):
        ontem, dia = "2026-12-23", "2026-12-28"
        sem_o_dia = {t: serie(ontem) for t in self.outros}
        casos = {
            "série cortada": {**self.outros, "X3": serie("2026-12-22", zerar=["2026-12-16"])},
            "de madrugada, a barra do dia sumiu para todos": {**sem_o_dia, "X3": serie(ontem, parou="2026-12-22")},
            "de madrugada, com o preço repetido às 21h": {**sem_o_dia, "X3": serie(dia, parou="2026-12-22")},
            "perto das 23h, o volume do dia veio zerado para todos": {**{t: serie(dia, zerar=[dia]) for t in self.outros},
                                                                     "X3": serie(dia, parou="2026-12-22")},
            "só um papel que negocia todo dia veio com o volume do dia zerado": {**self.outros, "X3": serie(dia, zerar=[dia])},
            "papel sem nenhuma barra na coleta": self.outros,
        }
        for nome, barras in casos.items():
            with self.subTest(nome):
                out, log = self.regredir({"X3": linha(10.0, dia)}, {"X3": linha(10.0, "2026-12-22")}, barras)
                self.assertEqual(out["X3"][:2], [10.0, dia])
                self.assertIn("X3", log)

    def test_preco_diferente(self):
        # publicado: 10,50 num dia de pregão. A coleta traz 10,00, de 22/12, que é o último dia com volume. Se o preço mudou, pode ter
        # havido negócio: a publicação fica enquanto faltar só o volume, e cai quando a fonte a desmente. Visto em CEED3: a fonte
        # mostrou 8,50 no pregão de 16/12/2026 e, no dia seguinte, 9,00 de novo para o mesmo pregão.
        dia, ontem = "2026-12-28", "2026-12-23"
        x3 = lambda **dias: {"X3": {**serie(dia, parou="2026-12-22"), **{d.replace("_", "-")[1:]: v for d, v in dias.items()}}}
        casos = (
            ("o preço continua lá, só falta o volume", dia, x3(_2026_12_28=(10.5, 0)), False),
            ("a fonte trocou o preço do dia", dia, x3(), True),
            ("a fonte trocou o preço de um dia anterior", ontem, x3(), True),
            ("o preço continua lá, mas outro pregão já passou e o volume não veio", ontem, x3(_2026_12_23=(10.5, 0)), True),
            ("a série do papel foi cortada antes do dia publicado", ontem, {"X3": serie("2026-12-22")}, False),
        )
        for nome, publicada, barras, corrige in casos:
            with self.subTest(nome):
                out, log = self.regredir({"X3": linha(10.5, publicada)}, {"X3": linha(10.0, "2026-12-22")}, {**self.outros, **barras})
                self.assertEqual(out["X3"][:2], [10.0, "2026-12-22"] if corrige else [10.5, publicada])
                self.assertIn(f"X3 {publicada} -> 2026-12-22 (preço 10.5 -> 10.0)" if corrige else "mantiveram o preço anterior", log)

    def test_sem_nenhum_volume_perde_a_data_errada(self):
        barras = {**self.outros, "CASN4": serie("2026-12-28", parou="2026-01-01", preco=5.01)}
        for gravada in ("2026-12-27", "2026-12-28"):
            with self.subTest(gravada=gravada):
                out, _ = self.regredir({"CASN4": linha(5.01, gravada)}, {"CASN4": linha(5.01, None)}, barras)
                self.assertEqual(out["CASN4"][:2], [5.01, None])

    def test_papel_que_faltou_na_coleta(self):
        # não some; se a data gravada era de dia sem pregão, fica o preço sem data até a próxima coleta
        gravado = {"A3": linha(5.0, "2026-12-23"), "BSLI3": linha(1.89, "2026-12-27")}
        for novos in ({}, {"A3": linha(None, None), "BSLI3": linha(None, None)}):
            with self.subTest(faltou=not novos):
                out, _ = self.regredir(gravado, dict(novos))
                self.assertEqual((out["A3"][:2], out["BSLI3"][:2]), ([5.0, "2026-12-23"], [1.89, None]))


class RotinaCompleta(Base):
    """A rotina inteira na segunda-feira, 28/12/2026, a partir do arquivo com as datas erradas de hoje."""

    def setUp(self):
        super().setUp()
        dias = pregoes("2026-11-23", "2026-12-23")
        parado = [("2026-11-18T13:00:00", 1.94, 900), ("2026-11-19T13:00:00", 1.89, 900)] + [(d + "T13:00:00", 1.89, 0) for d in dias]
        domingo = ("2026-12-28T00:00:00", 1.89, 0)
        raro = [("2026-12-15T13:00:00", 7.0, 100)] + [(d + "T13:00:00", 7.0, 0) for d in pregoes("2026-12-16", "2026-12-23")]
        self.gravado = {"PARA3": linha(1.89, "2026-12-27"), "PARA4": linha(1.89, "2026-12-23"), "NUNC4": linha(5.01, "2026-12-27"),
                        "RARO3": linha(7.0, "2026-12-23"), **{f"LQ{i:02}3": linha(10.0, "2026-12-23", 9000) for i in range(56)}}
        self.fonte = {
            "PARA3": (parado + [domingo], 1.89, domingo[0]),
            "PARA4": (parado, 1.89, "2026-12-29T02:00:00"),
            "NUNC4": ([(d + "T13:00:00", 5.01, 0) for d in dias], 5.01, "2026-12-28T00:00:00"),
            "RARO3": (raro + [("2026-12-28T13:00:00", 7.5, 100)], 7.5, "2026-12-28T15:00:00"),
            **{f"LQ{i:02}3": (todo_dia("2026-12-23") + [("2026-12-28T13:00:00", 10.5, 1000)], 10.5, "2026-12-28T21:00:00") for i in range(56)},
        }

    def conferir(self, volume_do_dia):
        """Refaz a última barra de quem negociou em 28/12 com este volume (None = a barra sumiu) e roda a rotina."""
        for t, (barras, *meta) in self.fonte.items():
            if barras[-1][0] == "2026-12-28T13:00:00":
                ultima = (barras[-1][0], None, None) if volume_do_dia is None else (*barras[-1][:2], volume_do_dia)
                self.fonte[t] = (barras[:-1] + [ultima], *meta)
        painel, brutos, log = self.rotina(self.fonte, self.gravado)
        p = {x["ticker"]: (x["preco"], x["data"]) for x in painel["papeis"]}
        self.assertEqual({t: p[t] for t in ("PARA3", "PARA4", "NUNC4", "RARO3", "LQ003")},
                         {"PARA3": (1.89, "2026-11-19"), "PARA4": (1.89, "2026-11-19"), "NUNC4": (5.01, None),
                          "RARO3": (7.5, "2026-12-28"), "LQ003": (10.5, "2026-12-28")})
        self.assertEqual(painel["pregao_referencia"], "2026-12-28")
        self.assertEqual({len(r) for r in brutos.values()}, {7})    # o formato do arquivo bruto não muda
        return log

    def test_depois_do_pregao(self):
        log = self.conferir(1000)
        for t in ("PARA3 2026-12-27 -> 2026-11-19", "PARA4 2026-12-23 -> 2026-11-19", "NUNC4 2026-12-27 -> sem data"):
            self.assertIn(t, log)
        for t in ("LQ003", "RARO3", "aviso"):
            self.assertNotIn(t, log)

    def test_perto_das_23h(self):
        self.assertIn("não informou o volume de 2026-12-28", self.conferir(0))

    def test_de_madrugada(self):
        self.conferir(None)


class VolumeQueNaoVem(Base):
    """A fonte passa dias sem informar o volume de ninguém, ou perde para sempre o de um pregão. Isso não foi visto no histórico, mas
    o painel não pode voltar no tempo se acontecer: vale o preço que mudou, e o que já foi publicado fica."""

    def test_o_painel_nao_volta(self):
        dias = pregoes("2026-11-03", "2026-12-28")
        dois = ("L003", "L013")     # papéis que continuam com volume: a fonte zera o de quase todos, e não o de todos
        casos = {
            "um pregão ficou sem volume": ({"2026-12-22"}, dois),
            "um pregão ficou sem volume, e a coleta de hoje é perto das 23h": ({"2026-12-22", "2026-12-28"}, dois),
            "a fonte parou de informar o volume": ({"2026-12-22", "2026-12-23", "2026-12-28"}, dois),
            "a fonte parou há duas semanas": ({d for d in dias if d > "2026-12-11"}, dois),
            "a fonte parou há mais de 30 dias": ({d for d in dias if d > "2026-11-23"}, ()),
            "a fonte não informa o volume de dia nenhum": (set(dias), ()),
        }
        # L..3 muda de preço todo dia; UMA3 mudou pela última vez em 22/12; PAR3 repete o preço e parou em 21/12
        preco = {**{f"L{i:02}3": lambda d: round(10 + dias.index(d) / 100, 2) for i in range(58)},
                 "UMA3": lambda d: 11.0 if d >= "2026-12-22" else 10.0, "PAR3": lambda d: 10.0}
        fim = {"UMA3": "2026-12-22", "PAR3": "2026-12-21"}
        for nome, (perdidos, salvos) in casos.items():
            brutos = {}
            for hoje in ("2026-12-22", "2026-12-23", "2026-12-28"):
                volume = lambda t, d: 0 if (d in perdidos and t not in salvos) or d > fim.get(t, d) else 1000
                fonte = {t: ([(d + "T13:00:00", p(d), volume(t, d)) for d in dias if d <= hoje], p(hoje), hoje + "T21:00:00")
                         for t, p in preco.items()}
                _, brutos, _ = self.rotina(fonte, brutos)
                with self.subTest(nome, hoje=hoje):
                    self.assertEqual({tuple(r[:2]) for t, r in brutos.items() if t[0] == "L"}, {(preco["L003"](hoje), hoje)})
                    self.assertEqual(brutos["UMA3"][:2], [11.0, "2026-12-22"])
                    self.assertEqual(brutos["PAR3"][:2], [10.0, max({d for d in dias if d <= fim["PAR3"]} - perdidos, default=None)])


class FonteEmTodosOsEstados(Base):
    """Prova geral: 60 papéis sorteados (semente fixa), dos que negociam todo dia aos que nunca negociam, acompanhados por nove
    pregões, com a fonte passando a cada dia pelos quatro estados vistos no histórico. Depois do pregão e de manhã, o preço e a data
    são exatamente os do último negócio. Perto das 23h e de madrugada, a data é de um dia com negócio e não volta no tempo; a única
    exceção é o preço que a própria fonte mostra naquela noite e depois retira, e ele não passa da coleta do pregão seguinte."""
    DIAS = pregoes("2026-11-03", "2026-12-28")
    ESTADOS = ("noite", "23h", "madrugada", "manhã")

    def setUp(self):
        super().setUp()
        rnd = random.Random(28122026)
        self.papeis, self.retirados = {}, {}
        for i in range(60):
            chance = 1 if i < 36 else rnd.choice((0, 0.03, 0.2, 0.5, 0.8, 0.95))
            preco, h = round(rnd.uniform(1, 60), 2), {}
            for d in self.DIAS:
                negociou = rnd.random() < chance
                if negociou and rnd.random() < 0.7:      # 30% dos negócios repetem o preço
                    preco = round(preco * rnd.uniform(0.95, 1.05) + 0.01, 2)
                h[d] = (preco, negociou)
            self.papeis[f"P{i:03}"] = h
            self.retirados[f"P{i:03}"] = {d: round(p * 0.9 - 0.01, 2) for d, (p, n) in h.items() if not n and rnd.random() < 0.3}
        self.sem_volume = lambda: rnd.choice((0, None))

    def fonte(self, t, dia, estado):
        """O que a fonte devolve no pregão `dia`: à noite; perto das 23h, com o volume do dia zerado; de madrugada, sem a barra do dia;
        na manhã seguinte, com tudo no lugar. Sem negócio, ela repete o preço à 00:00 UTC (21h da véspera em Brasília) ou mostra
        outro, sem volume, e de manhã volta ao de antes."""
        barra = lambda d, c, v: (f"{d}T13:00:00", c, v)
        h, (preco, negociou) = self.papeis[t], self.papeis[t][dia]
        mudou = negociou or (estado != "manhã" and dia in self.retirados[t])
        preco = preco if negociou or not mudou else self.retirados[t][dia]
        barras = [barra(d, c, 1000 if n else self.sem_volume()) for d, (c, n) in h.items() if d < dia]
        amanha = (date.fromisoformat(dia) + timedelta(days=1)).isoformat()
        repetida = f"{dia if estado == 'noite' else amanha}T00:00:00"
        if estado in ("23h", "madrugada"):
            barras.append(barra(dia, preco, self.sem_volume()) if estado == "23h" else barra(dia, None, None))
        elif mudou or estado == "manhã":
            barras.append(barra(dia, preco, 1000 if negociou else self.sem_volume()))
        if not mudou or estado == "manhã":
            barras.append((repetida, preco, self.sem_volume()))
        return barras, preco, f"{dia}T20:30:00" if mudou else repetida

    def conferir(self, brutos, antes, dia, estado):
        for t, h in self.papeis.items():
            mostrado = self.retirados[t].get(dia) if estado != "manhã" else None
            aceitos = {d: h[d][0] for d in h if d <= dia and h[d][1]}
            aceitos = aceitos or {None: mostrado or h[dia][0]}      # nunca negociou: o preço da última barra, sem data
            ultimo = list(aceitos)[-1]
            if mostrado and estado != "noite":
                aceitos[dia] = mostrado
            preco, data = brutos[t][:2]
            with self.subTest(papel=t, dia=dia, estado=estado):
                self.assertIn((data, preco), aceitos.items())
                if t in antes and antes[t] in aceitos:
                    self.assertGreaterEqual(data or "", antes[t] or "")
                if estado in ("noite", "manhã"):
                    self.assertEqual(data, ultimo)

    def test_acompanhando_nove_pregoes(self):
        # a rotina pode rodar nos quatro estados ou só em alguns: a correção não pode depender de uma coleta de manhã
        for estados in (self.ESTADOS, ("noite",), ("23h",), ("madrugada",), ("noite", "23h"), ("23h", "madrugada")):
            brutos = {t: linha(h[self.DIAS[-10]][0], "2026-12-13") for t, h in self.papeis.items()}    # data de domingo em todos
            antes = {}
            for dia, estado in itertools.product(self.DIAS[-9:], estados):
                _, brutos, _ = self.rotina({t: self.fonte(t, dia, estado) for t in self.papeis}, brutos)
                self.conferir(brutos, antes, dia, estado)
                antes = {t: r[1] for t, r in brutos.items()}

    def test_primeira_coleta_corrige_em_qualquer_estado(self):
        # data errada de domingo, de feriado e do pregão anterior, com o preço que a fonte repete
        for estado, errada in itertools.product(self.ESTADOS, ("2026-12-27", "2026-12-25", "2026-12-23")):
            gravado = {t: linha(h["2026-12-23"][0], errada) for t, h in self.papeis.items()}
            _, brutos, _ = self.rotina({t: self.fonte(t, "2026-12-28", estado) for t in self.papeis}, gravado)
            self.conferir(brutos, {}, "2026-12-28", estado)


if __name__ == "__main__":
    unittest.main()
