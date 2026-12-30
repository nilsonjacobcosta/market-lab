"""Contas da sala Quem compra: moedas por tamanho de endereço e por tempo parado (Bitview) e bitcoins em caixa de uma empresa e de
quatro fundos (documentos da SEC, copiados à mão em documentos.json). O fundo que tem número diário vem de fundo.py. Sem rede.
"""
from __future__ import annotations

import json
import os

import contas as c

DOCUMENTOS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "documentos.json")
# faixa de saldo → séries somadas. A menor sai por diferença: o que existe menos o que está nas outras
FAIXAS = {"ate_1": None, "de_1_a_10": ["balance_1_to_10_btc_supply"], "de_10_a_100": ["balance_10_to_100_btc_supply"], "de_100_a_1mil": ["balance_100_to_1k_btc_supply"],
          "de_1mil_a_10mil": ["balance_1k_to_10k_btc_supply"], "mais_de_10mil": ["balance_10k_to_100k_btc_supply", "balance_over_100k_btc_supply"]}
CONTAGENS = {"mais_de_mil": "balance_over_1k_btc_address_count"}
SERIES = ["supply", "sth_supply", "lth_supply", *[x for v in FAIXAS.values() if v for x in v], *CONTAGENS.values()]
PRAZOS = (30, 365)
FOLGA = 0.001                               # moedas recentes + antigas = todas, com até 0,1% de diferença
VENCE_EMPRESA, VENCE_FUNDOS = 120, 230      # dias. O 10-Q sai até 45 dias depois do trimestre; o 10-K, até 60 a 90 dias depois do ano


def somar(*series: list) -> list:
    return [None if None in x else sum(x) for x in zip(*series)]


def resumo(v: list, total: list, fim: int) -> dict:
    """Quantidade e parte do total no último dia, e a mudança em 30 e 365 dias. Um furo na fonte usa até três dias antes."""
    antes = lambda n: next((v[i] for i in range(fim - n, fim - n - 4, -1) if v[i] is not None), None)  # noqa: E731
    return {"moedas": round(v[fim]), "parte": round(100 * v[fim] / total[fim], 2), "mudou": {str(n): None if antes(n) is None else round(v[fim] - antes(n)) for n in PRAZOS}}


def partes(v: list, total: list, semanas: list[int]) -> list:
    return [None if v[i] is None or not total[i] else round(100 * v[i] / total[i], 2) for i in semanas]


def documentos(preco: float, fim: int, caminho: str = DOCUMENTOS) -> dict:
    """Os documentos, com o que passou do prazo fora da página, e quais precisam de revisão."""
    with open(caminho, encoding="utf-8") as f:
        d = json.load(f)
    e, f_ = d["empresa"], d["fundos"]
    out = {"conferido_em": d["conferido_em"], "empresa": None, "fundos": None, "vencidos": [], "vencendo": [x["nome"] for x, em, p in ((e, e["em"], VENCE_EMPRESA), ({"nome": "fundos"}, f_["ate"], VENCE_FUNDOS)) if p - 30 < fim - c.indice(em) <= p]}
    if fim - c.indice(e["em"]) <= VENCE_EMPRESA:
        out["empresa"] = {**e, "preco_contra_custo": round((preco / e["custo_medio"] - 1) * 100, 1), "prazo": VENCE_EMPRESA}
    else:
        out["vencidos"].append(e["nome"])
    if fim - c.indice(f_["ate"]) <= VENCE_FUNDOS:
        out["fundos"] = {**f_, "prazo": VENCE_FUNDOS}
    else:
        out["vencidos"].append("fundos")
    return out


def montar(preco: list, s: dict[str, list] | None, semanas: list[int], desde: str, fundo: dict | None = None) -> dict | None:
    if not s:
        return None
    fim, total = len(preco) - 1, s["supply"]
    faixas = {k: somar(*[s[x] for x in v]) for k, v in FAIXAS.items() if v}
    faixas = {"ate_1": [None if None in x else x[0] - sum(x[1:]) for x in zip(total, *faixas.values())], **faixas}
    if any(a is not None and b is not None and t and abs(a + b - t) > FOLGA * t for a, b, t in zip(s["sth_supply"], s["lth_supply"], total)):
        raise ValueError("Bitview: moedas recentes e antigas não somam o total")
    return {"de": desde, "total": round(total[fim]), "faixas": {k: {**resumo(v, total, fim), "serie": partes(v, total, semanas)} for k, v in faixas.items()},
            "enderecos": {k: round(s[v][fim]) for k, v in CONTAGENS.items()},
            "recentes": {**resumo(s["sth_supply"], total, fim), "serie": partes(s["sth_supply"], total, semanas)}, "documentos": documentos(preco[fim], fim), "fundo": fundo}
