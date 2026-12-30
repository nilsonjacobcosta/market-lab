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
import derivativos  # noqa: E402
import fundo  # noqa: E402
import mineracao  # noqa: E402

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
    minerado = [None if a is None else a / (4 + 3 * b) for a, b in zip(custo, fatia)]
    oferta = nada + [2e7 * (1 - math.exp(-(i + 200) / 1100)) for i in range(n - inicio)]   # cresce depressa no começo, como a real
    em_caixa = lambda v: [None if a is None else a * b for a, b in zip(v, oferta)]  # noqa: E731
    transferido, soma = [], 0.0
    for a, b in zip(custo, antigo):
        soma = None if a is None else max(soma or 0, 0.3 * min(a, b))
        transferido.append(soma)
    media_tudo, soma, dias = [], 0.0, 0
    for a, q in zip(preco, oferta):
        soma, dias = soma + (0 if a is None else a * q), dias + (a is not None)
        media_tudo.append(None if a is None else soma / dias / q)
    # mineração: a força cresce com solavancos, os blocos saem conforme ela, e a dificuldade se ajusta a cada 2.016 blocos
    blocos, dificuldade, forca, por_dia, novas, taxas, contagem, dif, h = [], [], [], [], [], [], 74_000.0, 5e5, 5e5 * mineracao.POR_BLOCO / 600
    desde, ritmo = [74_000.0, 0], []
    for i in range(n - inicio):
        h *= math.exp(r.gauss(0.0024 + 0.004 * math.sin(i / 90), 0.01))
        do_dia = round(max(60, r.gauss(144 * h * 600 / (dif * mineracao.POR_BLOCO), 11)))
        contagem += do_dia
        if contagem // 2016 > desde[0] // 2016:
            dif *= min(4, max(0.25, (contagem - desde[0]) / 144 / max(1, i - desde[1])))
            desde = [contagem, i]
        ritmo.append(do_dia * dif * mineracao.POR_BLOCO / 86_400)
        moedas, parte = do_dia * mineracao.moedas_por_bloco(int(contagem)), 0.03 * math.exp(r.gauss(0, 0.4))
        for lista, v in ((blocos, int(contagem)), (dificuldade, dif), (por_dia, do_dia), (novas, moedas * (1 + parte)), (taxas, moedas * parte)):
            lista.append(v)
    forca = nada + ritmo
    blocos, dificuldade, novas, taxas = nada + blocos, nada + dificuldade, nada + novas, nada + taxas
    vezes = lambda a, b: [None if None in x else x[0] * x[1] for x in zip(a, b)]  # noqa: E731
    novas_usd, taxas_usd = vezes(novas, preco), vezes(taxas, preco)
    minas = {
        "hashrate": forca, "hashrate_sma_1w": _media(forca, 7), "hashrate_sma_1m": _media(forca, 30), "hashrate_sma_2m": _media(forca, 60),
        "difficulty": dificuldade, "block_count_cumulative": blocos, "coinbase_sum_24h": novas, "coinbase_sum_24h_usd": novas_usd,
        "fees_sum_24h": taxas, "fees_sum_24h_usd": taxas_usd, "fee_share_1m": div(_media(taxas, 30), _media(novas, 30), 100),
        "hash_price": div(novas_usd, forca, mineracao.PH), "block_fullness_avg_1w": nada + [min(100, 60 + 39 * i / (n - inicio)) for i in range(n - inicio)],
        "tx_count_sum_24h": nada + [int(400_000 * (0.2 + i / (n - inicio))) for i in range(n - inicio)],
    }
    conta = lambda f, *v: [None if None in x else f(*x) for x in zip(*v)]  # noqa: E731
    return {**minas,
        "true_market_mean": conta(lambda a, b, e: (a - b) / e, custo, minerado, velho), "transferred_price": transferido,
        "cvdd": conta(lambda a, q: a * q / 6e6, transferido, oferta), "vaulted_price": conta(lambda a, b: a / (1 - b), custo, velho),
        "balanced_price": conta(lambda a, b: a - b, custo, transferido), "delta_price": conta(lambda a, b: a - b, custo, media_tudo),
        "price_sma_350d": _media(preco, 350),
        "price_close": preco, "realized_price": custo, "sth_realized_price": novo, "lth_realized_price": antigo,
        "price_sma_200w": _media(preco, 1400), "price_sma_200d": _media(preco, 200),
        "mvrv": mvrv, "sth_mvrv": sth, "lth_mvrv": lth, "nupl": c.lucro(mvrv), "sth_nupl": c.lucro(sth), "lth_nupl": c.lucro(lth),
        "supply_in_profit_share": [None if a is None else 100 * min(1, max(0.1, 0.5 + 0.45 * math.log(a))) for a in mvrv],
        "price_drawdown": [None if a is None else 100 * (a / b - 1) for a, b in zip(preco, topo)],
        "reserve_risk": [None if a is None else min(0.09, 0.0011 * a * (1 + 9 * math.exp(-i / 1500))) for i, a in enumerate(lth)],
        "rhodl_ratio": ruido([None if a is None else 420 * a ** 2 for a in mvrv], 0.25),
        "realized_cap": em_caixa(custo), "sth_realized_cap": em_caixa([None if a is None else a * b for a, b in zip(custo, fatia)]),
        "market_cap": em_caixa(preco), "thermo_cap": em_caixa(minerado),
        "liveliness": velho, "puell_multiple": ruido(div(preco, media_ano), 0.08),
        "sopr_1w": ruido([None if a is None else 1 + 0.03 * math.log(a) for a in sth], 0.012),
        "sth_sopr_1w": ruido([None if a is None else 1 + 0.02 * math.log(a) for a in sth], 0.01),
        "lth_sopr_1w": ruido([None if a is None else max(0.4, a) for a in lth], 0.2),
        "sell_side_risk_ratio_1w": ruido([None if a is None else 0.0126 * (1 + abs(math.log(a))) for a in mvrv], 0.35),
    }


def mercados(s: dict[str, list]) -> dict:
    """Segunda fonte sintética, no formato de mercados.json: as mesmas séries, com um erro pequeno."""
    r = random.Random(SEMENTE + 1)
    dom = c.domingos(c.indice("2014-09-21"), len(s["price_close"]) - 1)
    erro = lambda v: c.arredondar(v * math.exp(r.gauss(0, 0.004)), 4)  # noqa: E731
    sab = [i for i in c.domingos(c.indice("2012-01-01"), dom[-1])]

    def passeio(inicio: float, passo: float, soma: float = 0.0) -> list[list]:
        """Um mercado qualquer, com a barra datada no sábado, como nos índices."""
        out, x = [], inicio
        for i in sab:
            x *= math.exp(r.gauss(soma, passo))
            out.append([c.dia(i - 8), c.arredondar(x, 5)])
        return out

    def juro(base: float, amplitude: float, dia: int = -2) -> list[list]:
        return [[c.dia(i + dia), round(base + amplitude * math.sin(i / 300) + r.gauss(0, 0.05), 3)] for i in sab]

    fim = dt.date.fromisoformat(c.dia(dom[-1]))
    meses = [f"{a}-{m:02d}-01" for a in range(2012, fim.year + 1) for m in range(1, 13) if (a, m) < (fim.year, fim.month)]
    mes = lambda base, amp: [[d, round(base + amp * math.sin(j / 9), 3)] for j, d in enumerate(meses)]  # noqa: E731
    volta = {"idx_nasdaq100": passeio(2300, 0.024, 0.003), "idx_sp500": passeio(1260, 0.02, 0.002), "fx_dxy": passeio(80, 0.009), "risco_vix": passeio(18, 0.05),
             "com_ouro": [[c.dia(c.indice(d) + 2), v] for d, v in passeio(1600, 0.02, 0.001)], "com_wti": [[c.dia(c.indice(d) + 2), v] for d, v in passeio(99, 0.03)],
             "eth_btc": [[c.dia(i - 6), round(0.05 + 0.03 * math.sin(i / 250), 5)] for i in sab if i >= c.indice("2017-11-12")],
             "juros_eua_2a": juro(2.5, 2), "juros_eua_10a": juro(3, 1.5), "juros_eua_fed": juro(2.5, 2), "liq_fed_balanco_var12m": juro(3, 9, -4),
             "infl_eua_12m": mes(3, 2), "infl_br_12m": mes(5, 2), "liq_eua_m2_var12m": mes(6, 4), "liq_eua_m2": [[d, round(9700 * 1.005 ** j * math.exp(r.gauss(0, 0.002)), 1)] for j, d in enumerate(meses)],
             "cripto_dominancia_btc": [[c.dia(dom[-1] - j), 52.0 + j / 10] for j in range(5, -1, -1)]}
    return {"gerado_utc": c.dia(len(s["price_close"])) + "T12:00+00:00",
            "series": {**{k: {"pontos": v} for k, v in volta.items()}, "btc_usd": {"pontos": [[c.dia(i - 6), erro(s["price_close"][i])] for i in dom]},
                       "btc_realizado": {"pontos": [[c.dia(i), erro(s["realized_price"][i])] for i in dom]},
                       "fx_usdbrl": {"pontos": [[c.dia(i - 6), round(1.7 + 4 * i / dom[-1] + 0.4 * math.sin(i / 200), 4)] for i in c.domingos(c.indice("2011-12-04"), dom[-1])]},
                       "juros_br_selic": {"pontos": [[c.dia(i), 11.0 if i % 1400 < 700 else 6.5] for i in c.domingos(c.indice("2011-12-04"), dom[-1])]}}}


def saldos(s: dict[str, list]) -> dict[str, list]:
    """Moedas por tamanho de endereço e por tempo parado, com partes que mudam devagar e somam o total."""
    n, total = len(s["price_close"]), [min(20.1e6, 1000.0 + 3600.0 * i) for i in range(len(s["price_close"]))]
    parte = lambda base, fase: [t_ * (base + 0.02 * math.sin(i / 500 + fase)) for i, t_ in enumerate(total)]  # noqa: E731
    novas = parte(0.3, 0)
    return {"supply": total, "sth_supply": novas, "lth_supply": [a - b for a, b in zip(total, novas)], "balance_1_to_10_btc_supply": parte(0.1, 1), "balance_10_to_100_btc_supply": parte(0.21, 2),
            "balance_100_to_1k_btc_supply": parte(0.25, 3), "balance_1k_to_10k_btc_supply": parte(0.21, 4), "balance_10k_to_100k_btc_supply": parte(0.13, 5), "balance_over_100k_btc_supply": parte(0.03, 6),
            "balance_over_1k_btc_address_count": [2000.0] * n}


def contratos(fim: int) -> dict:
    """O que derivativos.coletar devolveria, com séries inventadas: na CME, os vendidos são os comprados do outro lado."""
    linhas = []
    for j, i in enumerate(range(c.indice("2018-04-10"), fim + 1, 7)):
        a = 9000 + int(4000 * math.sin(j / 40))
        x = {"report_date_as_yyyy_mm_dd": c.dia(i) + "T00:00:00.000", "cftc_contract_market_code": "133741", "open_interest_all": str(a)}
        for g, (compra_, venda) in derivativos.GRUPOS.items():
            q = {"gestores": (0.4, 0.1), "alavancados": (0.2, 0.6), "bancos": (0.3, 0.1), "outros": (0.05, 0.1), "pequenos": (0.05, 0.1)}[g]
            x[compra_], x[venda] = str(a * q[0]), str(a * q[1])
        linhas.append(x)
    meses = [f"{y}-{m:02d}" for y in range(2020, 2027) for m in range(1, 13) if c.indice(f"{y}-{m:02d}-28") < fim - 3]
    tercas = [c.dia(i) for i in range(c.indice("2020-09-01"), fim + 1, 7)]
    return {"cme": {**derivativos.cme(linhas, fim), "opcoes": 700}, "taxa": derivativos.ultimo({d: round(9 + 12 * math.sin(j / 5), 2) for j, d in enumerate(meses)}, derivativos.PRAZOS["taxa"], lambda d: d + "-01"),
            "abertos": derivativos.ultimo({d: round(80000 + 30000 * math.sin(j / 30)) for j, d in enumerate(tercas)}, derivativos.PRAZOS["abertos"]),
            "esperada": derivativos.ultimo({d: round(55 + 15 * math.sin(j / 9), 1) for j, d in enumerate(tercas[146:])}, derivativos.PRAZOS["esperada"]), "avisos": []}


def gerar(agora: dt.datetime = AGORA) -> dict:
    cat, s = t.ler_json(t.CATALOGO), brutas(agora)
    d = t.montar(cat, s, agora, mercados(s), saldos(s), contratos, lambda ate: fundo.ler(ate, None, lambda _: json.dumps({"funds": {"IBIT": [{"date": c.dia(c.indice(ate) - 60 + i), "btc_held": 800000 - 1500 * i} for i in range(0, 60, 2)]}}))[0])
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
