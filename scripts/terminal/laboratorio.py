"""Contas da sala Laboratório: o teste de regras, as quedas parecidas e as séries em reais. Sem rede.

O que se testa, e como, foi fixado antes de qualquer resultado em monitor/terminal-bitcoin/protocolo-laboratorio.md. Mudou uma
regra aqui? Registre lá, com data e motivo.
"""
from __future__ import annotations

import datetime as dt
import random
import statistics

import contas as c

DISTANCIA = 91                              # dias seguidos sem a condição antes de um caso novo, e entre dois dias sorteados
PRAZOS = (182, 365, 730)
SORTEIOS = 10_000
SEMENTE = 20261229
SUSTO = -20.0                               # % abaixo da entrada
QUEDAS = (30, 40, 50, 60, 70, 80)
PERIODO_MINERACAO = 14
ATRASO_REAIS = 21                           # dias que o dólar e a Selic podem ficar para trás do último domingo
REGRAS = ("custo_todos", "custo_recente", "custo_ativas", "cvdd", "abaixo_200s", "abaixo_200d", "acima_200d", "queda_50", "puell_05",
          "mineracao_volta", "halving", "placebo_marco", "placebo_sexta13")


# ---------------------------------------------------------------- quando cada regra acontece


def casos_da_condicao(vale: list, de: int) -> tuple[int | None, list[int]]:
    """Primeiro dia com dado a partir de `de` e os dias em que a condição passa a valer depois de DISTANCIA dias sem valer.
    `vale` traz True, False ou None (sem dado). Um dia sem dado não conta como dia com a condição."""
    inicio = next((i for i in range(de, len(vale)) if vale[i] is not None), None)
    if inicio is None:
        return None, []
    out, ultimo = [], inicio - 1            # como se a véspera da amostra valesse: o que já vinha de antes não é caso novo
    for i in range(inicio, len(vale)):
        if vale[i]:
            if i - ultimo > DISTANCIA:
                out.append(i)
            ultimo = i
    return inicio, out


def casos_da_mineracao(razao: list, de: int) -> tuple[int | None, list[int]]:
    """Dias em que a média curta volta a ficar igual ou acima da longa, depois de PERIODO_MINERACAO dias seguidos ou mais abaixo."""
    inicio = next((i for i in range(de, len(razao)) if razao[i] is not None), None)
    out, abaixo = [], 0
    for i in range(inicio if inicio is not None else len(razao), len(razao)):
        if razao[i] is None:
            continue
        if razao[i] < 1:
            abaixo += 1
            continue
        if abaixo >= PERIODO_MINERACAO and (not out or i - out[-1] >= DISTANCIA):
            out.append(i)
        abaixo = 0
    return inicio, out


def datas_fixas(de: int, fim: int, halvings: list[str]) -> dict[str, list[int]]:
    anos = range(int(c.dia(de)[:4]), int(c.dia(fim)[:4]) + 1)
    sextas = [next(c.indice(f"{a}-{m:02d}-13") for m in range(1, 13) if dt.date(a, m, 13).weekday() == 4) for a in anos]
    dentro = lambda v: [i for i in v if de <= i <= fim]  # noqa: E731
    return {"halving": dentro([c.indice(h) for h in halvings]), "placebo_marco": dentro([c.indice(f"{a}-03-01") for a in anos]), "placebo_sexta13": dentro(sextas)}


def casos(s: dict[str, list], de: int, halvings: list[str]) -> dict[str, tuple[int | None, list[int]]]:
    preco, fim = s["price_close"], len(s["price_close"]) - 1
    menor = lambda v, x: [None if y is None else y < x for y in v]  # noqa: E731
    razao = lambda k: c.razao(preco, s[k])  # noqa: E731
    conta = lambda v: casos_da_condicao(v, de)  # noqa: E731
    media200 = razao("price_sma_200d")
    out = {
        "custo_todos": conta(menor(s["mvrv"], 1)), "custo_recente": conta(menor(s["sth_mvrv"], 1)), "custo_ativas": conta(menor(razao("true_market_mean"), 1)),
        "cvdd": conta(menor(razao("cvdd"), 1)), "abaixo_200s": conta(menor(razao("price_sma_200w"), 1)), "abaixo_200d": conta(menor(media200, 1)),
        "acima_200d": conta([None if x is None else x > 1 for x in media200]), "queda_50": conta([None if x is None else x <= -50 for x in s["price_drawdown"]]),
        "puell_05": conta(menor(s["puell_multiple"], 0.5)), "mineracao_volta": casos_da_mineracao(c.razao(s["hashrate_sma_1m"], s["hashrate_sma_2m"]), de),
    }
    return {**out, **{k: (de, v) for k, v in datas_fixas(de, fim, halvings).items()}}


# ---------------------------------------------------------------- o que veio depois


def sem_buracos(preco: list) -> list:
    """Dia sem preço na fonte usa o fechamento seguinte: sem isso, um furo na entrada ou no vencimento apagaria o caso para sempre."""
    out, seguinte = [], None
    for x in reversed(preco):
        seguinte = x if x is not None else seguinte
        out.append(seguinte)
    return out[::-1]


def retornos(preco: list, prazo: int) -> list:
    """Para cada dia de sinal i: retorno, em %, de quem entra no fechamento de i+1 e olha o preço `prazo` dias depois."""
    n = len(preco)
    return [None if i + 1 + prazo >= n or None in (preco[i + 1], preco[i + 1 + prazo]) else (preco[i + 1 + prazo] / preco[i + 1] - 1) * 100 for i in range(n)]


def pior(preco: list, i: int, prazo: int) -> float:
    """Quanto o preço chegou a ficar abaixo da entrada, em %, dentro do prazo (0 se nunca ficou)."""
    entrada = preco[i + 1]
    return min(0.0, (min(x for x in preco[i + 1:i + 2 + prazo] if x is not None) / entrada - 1) * 100)


def sortear(validos: list[float], n: int, r: random.Random, vezes: int) -> list[float]:
    """Medianas de `vezes` sorteios de n dias, com pelo menos DISTANCIA dias entre um e outro. Sorteia em um calendário encurtado
    e devolve os espaços depois: cada conjunto possível tem a mesma chance."""
    folga = DISTANCIA - 1
    curto = range(len(validos) - (n - 1) * folga)
    if len(curto) < n:
        return []
    return [statistics.median(validos[d + k * folga] for k, d in enumerate(sorted(r.sample(curto, n)))) for _ in range(vezes)]


def testar(preco: list, inicio: int, dias: list[int], prazo: int, ret: list, r: random.Random, vezes: int) -> dict:
    todos = [x for x in ret[inicio:len(preco) - 1 - prazo] if x is not None]
    meus = [ret[i] for i in dias if ret[i] is not None]
    base = {"dias": len(todos), "mediana": round(statistics.median(todos), 1), "abaixo": round(100 * sum(x < 0 for x in todos) / len(todos), 1)}
    if not meus:
        return {"n": 0, "base": base}
    med = statistics.median(meus)
    sorteios = sortear(todos, len(meus), r, vezes)
    return {"n": len(meus), "alarmes": sum(x < 0 for x in meus), "sustos": sum(pior(preco, i, prazo) <= SUSTO for i in dias if ret[i] is not None),
            "mediana": round(med, 1), "sorte": round(100 * sum(x >= med for x in sorteios) / len(sorteios), 1) if sorteios else None, "base": base}


def regras(s: dict[str, list], de: int, halvings: list[str], vezes: int | None = None) -> list[dict]:
    preco, vezes = sem_buracos(s["price_close"]), vezes or SORTEIOS
    ret = {p: retornos(preco, p) for p in PRAZOS}
    out = []
    for k, (inicio, dias) in casos(s, de, halvings).items():
        r = random.Random(f"{SEMENTE}-{k}")
        out.append({"id": k, "desde": c.dia(inicio),
                    "casos": [{"dia": c.dia(i), "prazos": {str(p): None if ret[p][i] is None else [round(ret[p][i], 1), round(pior(preco, i, p), 1)] for p in PRAZOS}} for i in dias],
                    "prazos": {str(p): testar(preco, inicio, dias, p, ret[p], r, vezes) for p in PRAZOS}})
    return out


# ---------------------------------------------------------------- quedas parecidas


def quedas(preco: list, maximos: list, de: int) -> dict[str, list[dict]]:
    """Para cada tamanho de queda, os intervalos entre recordes, a partir de `de`, em que o preço chegou lá."""
    recordes, topo = [], None
    for i, m in enumerate(maximos):
        if m is not None and (topo is None or m > topo * 1.0001):
            topo = m
            recordes.append(i)
    n, ret, out = len(preco), retornos(sem_buracos(preco), 365), {str(x): [] for x in QUEDAS}
    for a, b in zip(recordes, recordes[1:] + [None]):
        if a < de:
            continue
        ate = n if b is None else b
        caiu = [None if preco[i] is None else (preco[i] / maximos[a] - 1) * 100 for i in range(a, ate)]
        for x in QUEDAS:
            chegou = next((a + j for j, y in enumerate(caiu) if y is not None and y <= -x), None)
            if chegou is None:
                continue
            valor, menor = min((preco[i], i) for i in range(chegou, ate) if preco[i] is not None)
            out[str(x)].append({"topo": c.dia(a), "chegou": c.dia(chegou), "caiu_mais": round((valor / preco[chegou] - 1) * 100, 1), "dias_ate_menor": menor - chegou,
                                "um_ano": None if ret[chegou] is None else round(ret[chegou], 1), "dias_ate_recorde": None if b is None else b - chegou})
    return out


# ---------------------------------------------------------------- em reais


def em_reais(mercados: dict | None, semanas: list[int]) -> dict | None:
    """Dólar em reais no fim de cada semana e o acumulado da taxa Selic meta, nos mesmos domingos do gráfico. None sem mercados.json.
    O Yahoo data a barra na segunda-feira; aqui vale o domingo em que ela fecha."""
    series = (mercados or {}).get("series") or {}
    dolar = {c.indice(d) + 6: v for d, v in (series.get("fx_usdbrl") or {}).get("pontos") or [] if v is not None and dt.date.fromisoformat(d).weekday() == 0}
    selic = sorted((c.indice(d), v) for d, v in (series.get("juros_br_selic") or {}).get("pontos") or [] if v is not None)
    if not any(i <= semanas[-1] for i in dolar) or not selic or selic[0][0] > semanas[0]:
        return None
    if semanas[-1] - min(max(i for i in dolar if i <= semanas[-1]), selic[-1][0]) > ATRASO_REAIS:
        return None                         # parado: melhor a página dizer que não veio do que repetir o último valor
    cambio, indice, acumulado, j, ultimo = [], [], 1.0, 0, None
    for n, i in enumerate(semanas):
        ultimo = dolar.get(i, ultimo)
        cambio.append(None if ultimo is None else c.arredondar(ultimo, 5))
        while j + 1 < len(selic) and selic[j + 1][0] <= i:
            j += 1
        if n:
            acumulado *= (1 + selic[j][1] / 100) ** (7 / 365.25)
        indice.append(c.arredondar(acumulado, 7))
    if cambio[0] is None:
        return None
    return {"dolar": cambio, "selic": indice, "dolar_ate": c.dia(max(i for i in dolar if i <= semanas[-1])), "selic_ate": c.dia(min(selic[-1][0], semanas[-1]))}


def montar(s: dict[str, list], maximos: list, de: int, halvings: list[str], semanas: list[int], mercados: dict | None) -> dict:
    preco, fim = s["price_close"], len(s["price_close"]) - 1
    return {"protocolo": "2026-12-29", "distancia": DISTANCIA, "sorteios": SORTEIOS, "regras": regras(s, de, halvings), "quedas": quedas(preco, maximos, de),
            "queda_hoje": round((preco[fim] / maximos[fim] - 1) * 100, 1), "reais": em_reais(mercados, semanas)}
