"""Contas da sala Mineração e blocos: força de mineração, ajustes de dificuldade, receita, taxas e halving. Sem rede.

Unidades na saída: força em EH/s (quintilhões de tentativas por segundo), dificuldade em trilhões, receita em dólares por dia
(média de 7 dias), hashprice em dólares por dia para cada PH/s e taxas em % do que os mineradores receberam em 30 dias.
"""
from __future__ import annotations

import contas as c

HALVING, AJUSTE = 210_000, 2_016            # regras da rede, em blocos
POR_BLOCO = 2 ** 48 / 65_535                # tentativas esperadas por bloco, para cada unidade de dificuldade
EH, PH, TRILHAO = 1e18, 1e15, 1e12
FOLGA_FORCA, FOLGA_TAXA = 0.06, 0.08        # desde 2012, a maior diferença foi de 4,6% na força e 6,6% na taxa, as duas em 2012 e 2013
FOLGA_APERTO = 14                           # dias de volta que não interrompem um período
ULTIMOS_AJUSTES = 12


def moedas_por_bloco(altura: int) -> float:
    return 50 / 2 ** (altura // HALVING)


def media_com_furos(v: list, n: int, faltas: int = 2) -> list:
    """Média dos últimos n dias com valor; None se faltarem mais que `faltas`. Um dia sem dado não apaga a semana dele."""
    out = []
    for i in range(len(v)):
        x = [y for y in v[max(0, i - n + 1):i + 1] if y is not None]
        out.append(sum(x) / len(x) if i + 1 >= n and len(x) >= n - faltas else None)
    return out


def soma(v: list, n: int) -> list:
    m = c.media(v, n)
    return [None if x is None else x * n for x in m]


def refazer_forca(blocos: list, dificuldade: list, dias: int) -> list:
    """Força média de N dias, em tentativas por segundo, só com a contagem de blocos e a dificuldade."""
    trabalho = [None] + [None if None in (a, b, d) else (b - a) * d * POR_BLOCO for a, b, d in zip(blocos, blocos[1:], dificuldade[1:])]
    return [None if x is None else x / 86_400 for x in c.media(trabalho, dias)]


def conferir(s: dict[str, list], de: int) -> None:
    """Levanta erro se um número da fonte não bater com a conta refeita, em qualquer dia desde a posição `de`."""
    def comparar(nome: str, nossa: list, deles: list, folga: float) -> None:
        for i in range(de, len(deles)):
            if None not in (nossa[i], deles[i]) and abs(nossa[i] - deles[i]) > folga * abs(deles[i]):
                raise ValueError(f"{nome} não bate com a conta refeita em {c.dia(i)}")

    blocos = s["block_count_cumulative"]
    if any(None not in (a, b) and b < a for a, b in zip(blocos[de:], blocos[de + 1:])):
        raise ValueError("a contagem de blocos andou para trás")
    for nome, dias in (("hashrate_sma_1w", 7), ("hashrate_sma_1m", 30), ("hashrate_sma_2m", 60)):
        comparar(nome, refazer_forca(blocos, s["difficulty"], dias), s[nome], FOLGA_FORCA)
    comparar("hash_price", c.razao(s["coinbase_sum_24h_usd"], s["hashrate"], PH), s["hash_price"], 0.005)
    comparar("fee_share_1m", c.razao(soma(s["fees_sum_24h"], 30), soma(s["coinbase_sum_24h"], 30), 100), s["fee_share_1m"], FOLGA_TAXA)


def ajustes(dificuldade: list, de: int) -> list[tuple[int, float]]:
    """Cada mudança de dificuldade: (posição do dia, variação em %)."""
    out, antes = [], None
    for i, x in enumerate(dificuldade):
        if x is None:
            continue
        if antes is not None and x != antes and i >= de:
            out.append((i, (x / antes - 1) * 100))
        antes = x
    return out


def series(s: dict[str, list]) -> dict[str, list]:
    escala = lambda v, k: [None if x is None else x / k for x in v]  # noqa: E731
    forca7, receita = escala(s["hashrate_sma_1w"], EH), media_com_furos(s["coinbase_sum_24h_usd"], 7)
    return {"forca7": forca7, "forca30": escala(s["hashrate_sma_1m"], EH), "forca60": escala(s["hashrate_sma_2m"], EH),
            "dificuldade": escala(s["difficulty"], TRILHAO), "receita": receita, "taxa30": s["fee_share_1m"],
            "hashprice": c.razao(receita, forca7, PH / EH), "cheios": s["block_fullness_avg_1w"]}


def montar(s: dict[str, list], de: int, semanas: list[int], recentes: list[int], de_grafico: str) -> dict:
    """O que a sala mostra, com os últimos números no último dia completo."""
    conferir(s, de)
    v = series(s)
    fim, blocos = len(s["difficulty"]) - 1, s["block_count_cumulative"]
    altura = blocos[fim] - 1                 # o bloco inicial tem altura 0
    recorde = max((x, -i) for i, x in enumerate(v["forca7"]) if x is not None)
    menor = min((x, i) for i, x in enumerate(v["hashprice"]) if x is not None and i >= de)
    aj = ajustes(s["difficulty"], de)
    aperto = c.periodos_abaixo([None] * de + c.razao(v["forca30"], v["forca60"])[de:], 1, FOLGA_APERTO)
    taxa = [x for x in v["taxa30"][de:] if x is not None]
    antes = next(i for i in range(fim - 7, 0, -1) if blocos[i] is not None)   # sem valor há 7 dias, vale o dia anterior com valor
    por_dia = (blocos[fim] - blocos[antes]) / (fim - antes)
    media7 = lambda k: media_com_furos(s[k][fim - 6:], 7)[-1]  # noqa: E731
    ajuste = lambda x: [c.dia(x[0]), round(x[1], 2)]  # noqa: E731
    curto = lambda dias: {k: [None if x[i] is None else c.arredondar(x[i]) for i in dias] for k, x in v.items()}  # noqa: E731
    return {
        "altura": altura,
        "halving": {"faltam": HALVING - altura % HALVING, "bloco": (altura // HALVING + 1) * HALVING, "agora": moedas_por_bloco(altura), "depois": moedas_por_bloco(altura) / 2},
        "ajuste": {"faltam": AJUSTE - altura % AJUSTE, "ultimos": [ajuste(x) for x in aj[-ULTIMOS_AJUSTES:]], "total": len(aj),
                   "maior_queda": ajuste(min(aj, key=lambda x: x[1])), "maior_alta": ajuste(max(aj, key=lambda x: x[1]))},
        "forca": {"valor": c.arredondar(v["forca7"][fim], 7), "recorde": c.arredondar(recorde[0], 7), "recorde_em": c.dia(-recorde[1])},
        "aperto": {"agora": v["forca30"][fim] < v["forca60"][fim], "periodos": [[c.dia(a), c.dia(b), b - a + 1, n] for a, b, n in aperto]},
        "receita": {"dia": c.arredondar(v["receita"][fim], 7), "taxas_dia": c.arredondar(media7("fees_sum_24h_usd"), 7), "taxa30": round(v["taxa30"][fim], 3),
                    "acima_de_5": sum(x > 5 for x in taxa), "dias": len(taxa)},
        "hashprice": {"valor": c.arredondar(v["hashprice"][fim], 7), "menor": c.arredondar(menor[0], 7), "menor_em": c.dia(menor[1])},
        "blocos": {"por_dia": round(por_dia, 2), "minutos": round(1_440 / por_dia, 2), "cheios": round(v["cheios"][fim], 2), "transacoes_dia": round(media7("tx_count_sum_24h"))},
        "semanal": {"de": de_grafico, "passo": 7, "valores": curto(semanas)},
        "diario": {"de": c.dia(recentes[0]), "passo": 1, "valores": curto(recentes)},
    }
