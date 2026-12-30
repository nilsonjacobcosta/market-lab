"""Contas da sala Hoje: a mudança do dia, o que trocou de lado ou de posição nos últimos 7 dias e a agenda. Sem rede."""
from __future__ import annotations

import datetime as dt
import json
import os
from zoneinfo import ZoneInfo

import contas as c

AGENDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "agenda.json")
DIAS, VEZES = 7, 30                         # dias que a lista cobre, e em quantos se contam as trocas da mesma linha
QUARTO = 25
REPETIDOS = ("nupl", "lth_nupl", "sth_nupl")   # a mesma informação do MVRV correspondente: contar os dois seria contar duas vezes
AVISO_AGENDA = 45                           # dias: agenda que termina antes disso pede revisão


def variacoes(preco: list) -> dict:
    fim = len(preco) - 1
    # a véspera tem de ser a véspera; nos períodos longos, um furo na fonte usa até três dias antes
    antes = lambda n: next((preco[i] for i in range(fim - n, fim - n - (1 if n == 1 else 4), -1) if preco[i] is not None), None)  # noqa: E731
    return {str(n): None if antes(n) is None else round((preco[fim] / antes(n) - 1) * 100, 2) for n in (1, 7, 30, 365)}


def tamanho_do_dia(preco: list) -> dict | None:
    """Em quantos dos 365 dias anteriores a mudança do dia foi menor que a de hoje, para mais ou para menos."""
    fim = len(preco) - 1
    if preco[fim - 1] is None:
        return None
    m = [abs(preco[i] / preco[i - 1] - 1) for i in range(fim - 365, fim + 1) if None not in (preco[i], preco[i - 1])]
    return {"menores": sum(x < m[-1] for x in m[:-1]), "dias": len(m) - 1, "tipico": round(sorted(m[:-1])[(len(m) - 1) // 2] * 100, 2)}


def trocas(estados: list, fim: int) -> tuple[int, object] | None:
    """Última troca de estado nos DIAS mais recentes: (dia, estado novo). `estados` termina no dia `fim`; None é dia sem dado."""
    achou, antes = None, None
    for i, e in zip(range(fim - len(estados) + 1, fim + 1), estados):
        if e is None:
            continue
        if antes is not None and e != antes and i > fim - DIAS:
            achou = (i, e, antes)
        antes = e
    return achou


def quantas(estados: list) -> int:
    v = [e for e in estados if e is not None]
    return sum(a != b for a, b in zip(v, v[1:]))


def mudancas(cat: dict, s: dict[str, list], ind: dict[str, list], desde: int) -> list[dict]:
    """O que mudou de lado (linha), de posição (quarto mais baixo ou mais alto do histórico) e, no preço, de lado de uma referência."""
    preco = s[cat["preco"]]
    fim, janela, out = len(preco) - 1, range(len(preco) - 1 - VEZES, len(preco)), []

    def juntar(k: str, tipo: str, estados: list) -> None:
        t = trocas(estados, fim)
        if t:
            out.append({"id": k, "tipo": tipo, "dia": c.dia(t[0]), "para": t[1], "de": t[2], "vezes": quantas(estados)})

    for item in cat["indicadores"]:
        k, v = item["id"], ind[item["id"]]
        if k in REPETIDOS:
            continue
        if "linha" in item:
            juntar(k, "linha", [None if v[i] is None else "abaixo" if v[i] < item["linha"] else "acima" for i in janela])
        lugar = [None if v[i] is None else c.posicao(v[desde:i + 1], v[i]) for i in janela]
        juntar(k, "posicao", [None if x is None else "baixo" if x <= QUARTO else "alto" if x >= 100 - QUARTO else "meio" for x in lugar])
    for r in cat["referencias"]["itens"]:
        if "indicador" not in r:
            v = c.razao(preco, s[r["serie"]])
            juntar(r["id"], "nivel", [None if v[i] is None else "abaixo" if v[i] < 1 else "acima" for i in janela])
    return sorted(out, key=lambda x: (x["dia"], x["tipo"] != "posicao"), reverse=True)


def agenda(depois_de: int, caminho: str = AGENDA) -> dict:
    """Eventos depois do último dia completo, com a hora em UTC, e quais listas estão perto do fim."""
    with open(caminho, encoding="utf-8") as f:
        a = json.load(f)
    eventos, acabando = [], []
    for k, t in a["tipos"].items():
        for d in t["datas"]:
            quando = dt.datetime.fromisoformat(f"{d}T{t['hora']}").replace(tzinfo=ZoneInfo(t["fuso"])).astimezone(dt.timezone.utc)
            if c.indice(d) > depois_de:
                eventos.append({"tipo": k, "utc": quando.strftime("%Y-%m-%dT%H:%MZ")})
        if c.indice(t["datas"][-1]) - depois_de < AVISO_AGENDA:
            acabando.append(k)
    return {"conferido_em": a["conferido_em"], "fontes": {k: {"nome": t["fonte"], "url": t["url"]} for k, t in a["tipos"].items()},
            "eventos": sorted(eventos, key=lambda x: x["utc"]), "acabando": acabando}


def montar(cat: dict, s: dict[str, list], ind: dict[str, list], desde: int) -> dict:
    preco = s[cat["preco"]]
    return {"variacoes": variacoes(preco), "tamanho": tamanho_do_dia(preco), "dias": DIAS, "vezes_em": VEZES, "mudancas": mudancas(cat, s, ind, desde), "agenda": agenda(len(preco) - 1)}
