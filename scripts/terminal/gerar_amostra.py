"""Gera um terminal.json SINTÉTICO para testar a página localmente, sem rede.

Uso: python3 scripts/terminal/gerar_amostra.py [caminho_de_saida]
Padrão: monitor/terminal-bitcoin/_amostra/terminal.json (fora do repositório)

As séries são um passeio aleatório com semente fixa: NÃO são dados reais e não devem ser publicadas. O arquivo leva o campo
"amostra_sintetica": true, e a página mostra um aviso. As contas são as mesmas da coleta de verdade.
"""
from __future__ import annotations

import datetime as dt
import json
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coletar_terminal as t  # noqa: E402
import contas as c  # noqa: E402

SAIDA_PADRAO = os.path.join(t.RAIZ, "monitor", "terminal-bitcoin", "_amostra", "terminal.json")
AGORA = dt.datetime(2026, 12, 25, 4, 37, tzinfo=dt.timezone.utc)
SEMENTE = 20261225


def _media(v: list, janela: int) -> list:
    out, soma = [], 0.0
    for i, x in enumerate(v):
        soma += x or 0
        if i >= janela:
            soma -= v[i - janela] or 0
        cheia = i + 1 >= janela and v[i + 1 - janela] is not None
        out.append(soma / janela if cheia else None)
    return out


def brutas(agora: dt.datetime = AGORA) -> dict[str, list]:
    """Séries com as mesmas relações das reais (custo que segue o preço devagar, distância do maior preço e assim por diante),
    até o dia em andamento, que a coleta corta."""
    r = random.Random(SEMENTE)
    n, inicio = c.indice(agora.date().isoformat()) + 1, c.indice("2010-08-16")
    nada = [None] * inicio
    preco, custo, novo, antigo, topo, velho = [], [], [], [], [], []
    p, x, y, z, maximo = 0.07, 0.07, 0.07, 0.07, 0.07
    for i in range(n - inicio):
        onda = math.sin(2 * math.pi * i / 1461)
        p *= math.exp(r.gauss(0.0022 * (1 + 1.4 * onda), 0.028))
        x, y, z, maximo = x + (p - x) / 420, y + (p - y) / 75, z + (p - z) / 900, max(maximo, p)
        for lista, v in ((preco, p), (custo, x), (novo, y), (antigo, z), (topo, maximo)):
            lista.append(v)
        velho.append(0.3 + 0.35 * (1 - math.exp(-i / 2500)) + 0.01 * onda)
    preco, custo, novo, antigo, topo, velho = (nada + v for v in (preco, custo, novo, antigo, topo, velho))
    div = c.razao
    ruido = lambda base, forca: [None if b is None else b * math.exp(r.gauss(0, forca)) for b in base]  # noqa: E731
    mvrv, sth, lth = div(preco, custo), div(preco, novo), div(preco, antigo)
    fatia = [None if a is None else min(0.94, max(0.08, 0.35 * a ** 0.7)) for a in mvrv]
    media_ano = _media(preco, 365)
    return {
        "price_close": preco, "realized_price": custo, "sth_realized_price": novo, "lth_realized_price": antigo,
        "price_sma_200w": _media(preco, 1400), "price_sma_200d": _media(preco, 200),
        "mvrv": mvrv, "sth_mvrv": sth, "lth_mvrv": lth, "nupl": c.lucro(mvrv), "sth_nupl": c.lucro(sth), "lth_nupl": c.lucro(lth),
        "supply_in_profit_share": [None if a is None else 100 * min(1, max(0.1, 0.5 + 0.45 * math.log(a))) for a in mvrv],
        "price_drawdown": [None if a is None else 100 * (a / b - 1) for a, b in zip(preco, topo)],
        "reserve_risk": [None if a is None else min(0.09, 0.0011 * a * (1 + 9 * math.exp(-i / 1500))) for i, a in enumerate(lth)],
        "rhodl_ratio": ruido([None if a is None else 420 * a ** 2 for a in mvrv], 0.25),
        "realized_cap": custo, "sth_realized_cap": [None if a is None else a * b for a, b in zip(custo, fatia)],
        "market_cap": preco, "thermo_cap": [None if a is None else a / (4 + 3 * b) for a, b in zip(custo, fatia)],
        "liveliness": velho, "puell_multiple": ruido(div(preco, media_ano), 0.08),
        "sopr_24h": ruido([None if a is None else 1 + 0.03 * math.log(a) for a in sth], 0.012),
        "sth_sopr_24h": ruido([None if a is None else 1 + 0.02 * math.log(a) for a in sth], 0.01),
        "lth_sopr_24h": ruido([None if a is None else max(0.4, a) for a in lth], 0.2),
        "sell_side_risk_ratio_24h": ruido([None if a is None else 0.0018 * (1 + abs(math.log(a))) for a in mvrv], 0.35),
    }


def mercados(s: dict[str, list]) -> dict:
    """Segunda fonte sintética, no formato de mercados.json: as mesmas séries, com um erro pequeno."""
    r = random.Random(SEMENTE + 1)
    dom = c.domingos(c.indice("2014-09-21"), len(s["price_close"]) - 1)
    erro = lambda v: c.arredondar(v * math.exp(r.gauss(0, 0.004)), 4)  # noqa: E731
    return {"series": {"btc_usd": {"pontos": [[c.dia(i - 6), erro(s["price_close"][i])] for i in dom]},
                       "btc_realizado": {"pontos": [[c.dia(i), erro(s["realized_price"][i])] for i in dom]}}}


def gerar(agora: dt.datetime = AGORA) -> dict:
    cat, s = t.ler_json(t.CATALOGO), brutas(agora)
    d = t.montar(cat, s, agora, mercados(s))
    d["amostra_sintetica"] = True
    return d


def main() -> int:
    saida = sys.argv[1] if len(sys.argv) > 1 else SAIDA_PADRAO
    os.makedirs(os.path.dirname(os.path.abspath(saida)), exist_ok=True)
    with open(saida, "w", encoding="utf-8") as f:
        json.dump(gerar(), f, ensure_ascii=False, separators=(",", ":"))
    print(f"amostra sintética em {saida}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
