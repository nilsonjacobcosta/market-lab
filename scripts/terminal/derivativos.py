"""Contas da sala Derivativos: posições em bitcoin na bolsa de Chicago (CFTC, domínio público) e, da Binance, a média mensal da taxa
dos contratos perpétuos, os contratos abertos e a oscilação esperada pelas opções, em um dia por semana (Binance Vision, CC BY-NC-SA 4.0).

A licença da Binance aceita publicar estatística agregada e gráfico em página gratuita e sem anúncio, e não aceita oferecer a base:
por isso só saem médias. O que já foi publicado é reaproveitado, e cada coleta baixa só o que falta.
"""
from __future__ import annotations

import datetime as dt
import io
import json
import math
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile

import contas as c

UA = "market-lab/1.0 (+https://github.com/nilsonjacobcosta/market-lab)"
_CFTC = "https://publicreporting.cftc.gov/resource/{}.json?" + urllib.parse.urlencode({
    "$where": "cftc_contract_market_code in ('133741','133742')", "$order": "report_date_as_yyyy_mm_dd", "$limit": 5000}).replace("{", "{{").replace("}", "}}")
CFTC, CFTC_OPCOES = _CFTC.format("gpe5-46if"), _CFTC.format("yw9f-hn96")   # só futuros; futuros com opções, pelo equivalente em futuros
CONTRATOS = {"133741": 5.0, "133742": 0.1}  # bitcoins por contrato: o comum e o micro da CME
GRUPOS = {"gestores": ("asset_mgr_positions_long", "asset_mgr_positions_short"), "alavancados": ("lev_money_positions_long", "lev_money_positions_short"),
          "bancos": ("dealer_positions_long_all", "dealer_positions_short_all"), "outros": ("other_rept_positions_long", "other_rept_positions_short"),
          "pequenos": ("nonrept_positions_long_all", "nonrept_positions_short_all")}
VISION = "https://data.binance.vision/data/futures/um/"
TAXA = VISION + "monthly/fundingRate/BTCUSDT/BTCUSDT-fundingRate-{}.zip"
ABERTOS = VISION + "daily/metrics/BTCUSDT/BTCUSDT-metrics-{}.zip"
ESPERADA = "https://data.binance.vision/data/option/daily/BVOLIndex/BTCBVOLUSDT/BTCBVOLUSDT-BVOLIndex-{}.zip"
PRIMEIRO_MES, PRIMEIRA_TERCA, PRIMEIRA_ESPERADA = "2020-01", "2020-09-01", "2023-06-20"   # começo de cada arquivo na fonte
MAIS_NOVOS = 700                            # arquivos por coleta, no máximo
LIMITE = 300                                # segundos para a sala toda: rede lenta aqui não pode custar a publicação das outras
TETOS = {"taxa": (-300, 400), "abertos": (5e3, 2e6), "esperada": (5, 400)}   # fora disso, o arquivo é tratado como sem valor
LICENCAS = {"cme": "CFTC, informação pública", **dict.fromkeys(("taxa", "abertos", "esperada"), "Binance Vision, resumido em médias, CC BY-NC-SA 4.0 (https://creativecommons.org/licenses/by-nc-sa/4.0/)")}
RELER = 3                                   # um arquivo que faltou só é pedido de novo se for dos últimos meses ou das últimas semanas
PRAZOS = {"cme": 21, "taxa": 75, "abertos": 21, "esperada": 21}   # dias; o mês da taxa é datado no dia 1º e sai na primeira segunda-feira do seguinte


def baixar(url: str, tentativas: int = 2) -> bytes | None:
    """None quando o arquivo não existe (404); outra falha se repete e, no fim, para a sala."""
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=20) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if i + 1 == tentativas:
                raise
        except Exception:  # noqa: BLE001
            if i + 1 == tentativas:
                raise
        time.sleep(3 * (i + 1))
    raise AssertionError("inalcançável")


def linhas_do_zip(b: bytes) -> list[dict[str, str]]:
    z = zipfile.ZipFile(io.BytesIO(b))
    linhas = z.read(z.namelist()[0]).decode("utf-8").splitlines()
    campos = linhas[0].split(",")
    return [dict(zip(campos, x.split(","))) for x in linhas[1:] if x]


def taxa_do_mes(linhas: list[dict]) -> float | None:
    """Média do mês, em % ao ano: cada pagamento × quantos cabem em um ano, sem juro composto."""
    v = [float(x["last_funding_rate"]) * 24 / float(x["funding_interval_hours"]) * 365 * 100 for x in linhas]
    return round(sum(v) / len(v), 2) if len(v) >= 28 * 2 else None


def abertos_do_dia(linhas: list[dict]) -> float | None:
    """Média do dia, em bitcoins. O arquivo antigo repete linhas: vale uma por horário."""
    v = {x["create_time"]: float(x["sum_open_interest"]) for x in linhas if x["sum_open_interest"]}
    return round(sum(v.values()) / len(v)) if len(v) >= 200 else None


def esperada_do_dia(linhas: list[dict]) -> float | None:
    """Média do dia do índice de volatilidade, em % ao ano. O arquivo traz um valor por segundo."""
    v = [float(x["index_value"]) for x in linhas if x["index_value"]]
    return round(sum(v) / len(v), 1) if len(v) >= 3600 * 12 else None


def ocorrida(preco: list, i: int, n: int = 30) -> float | None:
    """Oscilação dos últimos `n` dias até o dia i: desvio-padrão das variações diárias, em % ao ano."""
    p = preco[i - n:i + 1] if n <= i < len(preco) else []
    if not p or any(x is None for x in p):
        return None
    r = [math.log(b / a) for a, b in zip(p, p[1:])]
    m = sum(r) / n
    return round(math.sqrt(sum((x - m) ** 2 for x in r) / (n - 1) * 365) * 100, 1)


def com_ocorrida(x: dict, preco: list, n: int = 30) -> dict:
    """Junta à oscilação esperada a que já tinha ocorrido e conta em quantas semanas a dos 30 dias seguintes ficou menor que a esperada."""
    pares = [(v, ocorrida(preco, c.indice(d) + n, n)) for d, v in zip(x["dias"], x["serie"])]
    pares = [(a, b) for a, b in pares if a is not None and b is not None]
    return {**x, "ocorrida": [ocorrida(preco, c.indice(d), n) for d in x["dias"]], "semanas": len(pares), "acima": sum(a > b for a, b in pares)}


def completar(datas: list[str], url: str, conta, antigos: dict[str, float | None], buscar, resta: list[int], teto: tuple, avisos: list[str], acabou=lambda: False) -> dict[str, float | None]:
    """A série com o que faltava. Na primeira queda da rede, ou quando o tempo acaba, para e guarda o que já veio: a coleta seguinte
    continua dali. Valor fora do teto vira um dia sem valor."""
    out, parou = {}, False
    for n, d in enumerate(datas):
        if antigos.get(d) is not None or (d in antigos and n < len(datas) - RELER):
            out[d] = antigos[d]
        elif resta[0] > 0 and not parou:
            if acabou():
                parou = True
                avisos.append(f"derivativos: o tempo acabou em {d}; a próxima coleta continua")
                continue
            resta[0] -= 1
            try:
                b = buscar(url.format(d))
                v = conta(linhas_do_zip(b)) if b else None
            except Exception as e:  # noqa: BLE001
                parou = True
                avisos.append(f"derivativos, arquivo de {d}: {type(e).__name__}: {e}")
                continue
            if v is not None and not teto[0] <= v <= teto[1]:
                avisos.append(f"derivativos, arquivo de {d}: {v} fora do esperado")
                v = None
            out[d] = v
    return out


def cme(linhas: list[dict], fim: int) -> dict:
    """Contratos abertos e saldo (comprado menos vendido) de cada grupo, em bitcoins, somando o contrato comum e o micro."""
    semanas: dict[str, dict] = {}
    for x in linhas:
        d, vezes = x["report_date_as_yyyy_mm_dd"][:10], CONTRATOS[x["cftc_contract_market_code"]]
        if c.indice(d) > fim:
            continue
        s = semanas.setdefault(d, {"abertos": 0.0, **{g: 0.0 for g in GRUPOS}})
        s["abertos"] += vezes * float(x["open_interest_all"])
        for g, (a, b) in GRUPOS.items():
            s[g] += vezes * (float(x.get(a) or 0) - float(x.get(b) or 0))
    # semana em que falta um dos contratos (o micro começou depois) não entra: a soma cairia sem nada ter mudado
    tem = {k: {x["report_date_as_yyyy_mm_dd"][:10] for x in linhas if x["cftc_contract_market_code"] == k} for k in CONTRATOS}
    inicio = {k: min(v, default="9999") for k, v in tem.items()}
    dias = sorted(d for d in semanas if all(d in tem[k] or d < inicio[k] for k in CONTRATOS))
    u = [x for x in linhas if x["report_date_as_yyyy_mm_dd"][:10] == dias[-1]]
    lados = {g: {"comprado": round(sum(CONTRATOS[x["cftc_contract_market_code"]] * float(x.get(a) or 0) for x in u)),
                 "vendido": round(sum(CONTRATOS[x["cftc_contract_market_code"]] * float(x.get(b) or 0) for x in u))} for g, (a, b) in GRUPOS.items()}
    return {"em": dias[-1], "dias": dias, "abertos": [round(semanas[d]["abertos"]) for d in dias], "saldo": {g: [round(semanas[d][g]) for d in dias] for g in GRUPOS}, "lados": lados, "prazo": PRAZOS["cme"]}


def ultimo(serie: dict[str, float | None], prazo: int, dia=lambda d: d) -> dict | None:
    """Série vencida continua no arquivo, para não ser baixada de novo; a página a esconde pelo prazo."""
    com = [(d, v) for d, v in serie.items() if v is not None]
    if not com:
        return None
    v = [x for _, x in com]
    return {"em": dia(com[-1][0]), "valor": v[-1], "posicao": round(c.posicao(v, v[-1]), 1), "menor": min(v), "maior": max(v), "dias": [dia(d) for d in serie], "serie": list(serie.values()), "prazo": prazo}


def com_opcoes(x: dict, linhas: list[dict]) -> dict:
    """Opções da CME no mesmo dia, pelo equivalente em futuros: o relatório que soma as opções menos o que só tem futuros."""
    v = [CONTRATOS[y["cftc_contract_market_code"]] * float(y["open_interest_all"]) for y in linhas if y["report_date_as_yyyy_mm_dd"][:10] == x["em"]]
    return {**x, "opcoes": round(sum(v)) - x["abertos"][-1] if len(v) == len(CONTRATOS) else None}


def coletar(fim: int, anterior: dict | None, buscar=baixar, relogio=time.monotonic) -> dict:
    """Lê as duas fontes. Se uma falhar, a outra segue, e o que já estava publicado dela é mantido até vencer."""
    antes, resta, out, avisos, ate = anterior or {}, [MAIS_NOVOS], {}, [], relogio() + LIMITE
    acabou = lambda: relogio() > ate  # noqa: E731
    hoje = dt.date.fromisoformat(c.dia(fim)) + dt.timedelta(1)
    meses, a, m = [], int(PRIMEIRO_MES[:4]), int(PRIMEIRO_MES[5:])
    while (a, m) < (hoje.year, hoje.month):
        meses.append(f"{a}-{m:02d}")
        a, m = a + m // 12, m % 12 + 1
    tercas, esperadas = ([c.dia(i) for i in range(c.indice(d), fim + 1, 7)] for d in (PRIMEIRA_TERCA, PRIMEIRA_ESPERADA))
    antigos = lambda k, corte: dict(zip([d[:corte] for d in (antes.get(k) or {}).get("dias", [])], (antes.get(k) or {}).get("serie", [])))  # noqa: E731
    tarefas = {"cme": lambda: cme(json.loads(buscar(CFTC)), fim),
               "taxa": lambda: ultimo(completar(meses, TAXA, taxa_do_mes, antigos("taxa", 7), buscar, resta, TETOS["taxa"], avisos, acabou), PRAZOS["taxa"], lambda d: d + "-01"),
               "abertos": lambda: ultimo(completar(tercas, ABERTOS, abertos_do_dia, antigos("abertos", 10), buscar, resta, TETOS["abertos"], avisos, acabou), PRAZOS["abertos"]),
               "esperada": lambda: ultimo(completar(esperadas, ESPERADA, esperada_do_dia, antigos("esperada", 10), buscar, resta, TETOS["esperada"], avisos, acabou), PRAZOS["esperada"])}
    for k, t in tarefas.items():
        try:
            out[k] = t()
        except Exception as e:  # noqa: BLE001
            avisos.append(f"derivativos, {k}: {type(e).__name__}: {e}")
            out[k] = antes.get(k)
    try:   # à parte: sem este relatório, os futuros saem do mesmo jeito
        if out["cme"] and "opcoes" not in out["cme"]:
            out["cme"] = {**out["cme"], "opcoes": None}
            out["cme"] = com_opcoes(out["cme"], json.loads(buscar(CFTC_OPCOES)))
    except Exception as e:  # noqa: BLE001
        avisos.append(f"derivativos, opções da CME: {type(e).__name__}: {e}")
    return {**out, "avisos": avisos}


def montar(lido: dict | None, moedas: float | None, preco: list) -> dict | None:
    if not lido or not any(lido.get(k) for k in PRAZOS):
        return None
    out = {k: lido.get(k) for k in PRAZOS} | {"licencas": LICENCAS}
    if out["esperada"]:
        out["esperada"] = com_ocorrida(out["esperada"], preco)
    if out["cme"] and out["abertos"] and moedas:
        out["parte_das_moedas"] = round(100 * (out["cme"]["abertos"][-1] + out["abertos"]["valor"]) / moedas, 1)
    return out
