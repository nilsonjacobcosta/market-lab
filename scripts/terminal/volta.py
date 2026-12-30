"""Contas da sala Mercado em volta: o bitcoin ao lado de bolsa, ouro, dólar e juros, com as séries já publicadas em mercados.json.
Sem rede.

A semana fecha na sexta-feira, porque é o último dia em que todos esses mercados negociam: o fechamento do bitcoin de sexta, em UTC,
sai três ou quatro horas depois do fechamento da bolsa de Nova York.
"""
from __future__ import annotations

import datetime as dt
import math

import contas as c

DESDE = "2014-01-03"                        # uma sexta-feira
JANELA = 52                                 # semanas de cada correlação
# acima disto (ou abaixo do negativo), a correlação de 52 semanas é maior do que o acaso costuma dar: 1,96 ÷ raiz(52 − 1)
LIMIAR = round(1.96 / math.sqrt(JANELA - 1), 2)
MERCADOS = {"nasdaq": ("idx_nasdaq100", "preco"), "ouro": ("com_ouro", "preco"), "dolar": ("fx_dxy", "preco"), "juro10": ("juros_eua_10a", "juro"),
            "sp500": ("idx_sp500", "preco"), "juro2": ("juros_eua_2a", "juro"), "vix": ("risco_vix", "preco"), "petroleo": ("com_wti", "preco")}
NO_GRAFICO = ("nasdaq", "ouro", "dolar")    # séries de preço que a página põe no mesmo ponto de partida
# id → (série, dias que o dado pode ter sem ser tratado como vencido). O dado mensal é datado no dia 1º do mês; o mais lento, o M2, sai
# na quarta terça-feira do mês seguinte, e o anterior chega a ter 89 dias
QUADRO = {"fed": ("juros_eua_fed", 14), "juro2": ("juros_eua_2a", 14), "juro10": ("juros_eua_10a", 14), "inflacao_eua": ("infl_eua_12m", 100),
          "m2": ("liq_eua_m2_var12m", 100), "balanco": ("liq_fed_balanco_var12m", 21), "selic": ("juros_br_selic", 14), "ipca": ("infl_br_12m", 100)}
ATRASO_SEMANAS, ATRASO_CRIPTO = 21, 7


def pontos(mercados: dict | None, sid: str) -> list[tuple[int, float]]:
    return sorted((c.indice(d), v) for d, v in ((mercados or {}).get("series", {}).get(sid) or {}).get("pontos") or [] if v is not None)


def ultimo_dia_fechado(mercados: dict, sid: str, fim: int) -> int:
    """Último dia que já tinha terminado quando a série foi lida. Uma série que ficou de uma coleta anterior guarda uma cotação
    do meio da semana, que não pode passar por fechamento."""
    lidos = [x[:10] for x in (mercados.get("gerado_utc"), (mercados["series"].get(sid) or {}).get("coletado_utc")) if x]
    return min([fim] + [c.indice(x) - 1 for x in lidos])


def ha_um_ano(p: list[tuple[int, float]]) -> float | None:
    """Valor de um ano antes do último ponto, com até 7 dias de diferença. Sem ele, None: não vale o de outro mês."""
    perto = [(abs(i - p[-1][0] + 365), v) for i, v in p if abs(i - p[-1][0] + 365) <= 7]
    return min(perto)[1] if perto else None


def sextas(p: list[tuple[int, float]], ultima: int) -> dict[int, float]:
    """Último valor de cada semana, na sexta-feira dela. A barra semanal do Yahoo é datada no começo da semana (sábado ou segunda);
    o juro, no dia (sexta, ou quinta quando a sexta é feriado). Nos dois casos, vale a sexta seguinte ou a do próprio dia."""
    out = {}
    for i, v in p:
        s = i + (4 - dt.date.fromisoformat(c.dia(i)).weekday()) % 7
        if s <= ultima:
            out[s] = v
    return out


def mudancas(v: list, tipo: str) -> list:
    """Mudança de uma semana para a outra: em %, na forma de logaritmo, para preço; em pontos percentuais, para juro."""
    return [None if None in (a, b) or (tipo == "preco" and min(a, b) <= 0) else math.log(b / a) if tipo == "preco" else b - a for a, b in zip(v, v[1:])]


def correlacoes(x: list, y: list) -> list:
    """Correlação de postos (Spearman) das últimas JANELA mudanças, em cada semana. None sem pelo menos 90% das semanas."""
    out = []
    for i in range(len(x)):
        pares = [(a, b) for a, b in zip(x[max(0, i + 1 - JANELA):i + 1], y[max(0, i + 1 - JANELA):i + 1]) if None not in (a, b)]
        if i + 1 < JANELA or len(pares) < 0.9 * JANELA:
            out.append(None)
            continue
        a, b = zip(*pares)
        out.append(None if len(set(a)) < 2 or len(set(b)) < 2 else c.pearson(c.postos(list(a)), c.postos(list(b))))
    return out


def mercado(v: list, btc: list, tipo: str, ultima: int) -> dict | None:
    """O que a página mostra de um mercado: valor, um ano antes, correlação agora e no tempo. None sem dado recente."""
    com = [i for i, x in enumerate(v) if x is not None]
    if not com or 7 * (len(v) - 1 - com[-1]) > ATRASO_SEMANAS or len(com) < 3 * JANELA:
        return None
    x, y = mudancas(btc, "preco"), mudancas(v, tipo)
    r = correlacoes(x, y)
    validas = [z for z in r if z is not None]
    if r[-1] is None and r[-2] is None:
        return None
    juntas = [(a, b) for a, b in list(zip(x, y))[-JANELA:] if None not in (a, b) and a and b]
    return {"valor": c.arredondar(v[com[-1]], 6), "em": c.dia(ultima - 7 * (len(v) - 1 - com[-1])),
            "correlacao": round(r[-1] if r[-1] is not None else r[-2], 2), "juntas": sum((a > 0) == (b > 0) for a, b in juntas), "semanas": len(juntas),
            "menor": round(min(validas), 2), "maior": round(max(validas), 2), "tempo_acima": round(100 * sum(z > LIMIAR for z in validas) / len(validas)),
            "tempo_abaixo": round(100 * sum(z < -LIMIAR for z in validas) / len(validas)), "serie": [None] + [None if z is None else round(z, 2) for z in r]}


def quadro(m: dict | None, fim: int) -> dict:
    """Juros, inflação e dinheiro: último valor, a data dele e o de um ano antes. O que passou do prazo não entra."""
    out = {}
    for k, (sid, prazo) in QUADRO.items():
        p = [x for x in pontos(m, sid) if x[0] <= fim]
        if not p or fim - p[-1][0] > prazo:
            continue
        ano = ha_um_ano(p)
        out[k] = {"valor": round(p[-1][1], 2), "em": c.dia(p[-1][0]), "ha_um_ano": None if ano is None else round(ano, 2), "prazo": prazo}
    return out


def dinheiro_e_preco(m: dict | None, preco: list, fim: int) -> dict | None:
    """M2 dos EUA contra o preço médio do mês: a correlação dos níveis e a das mudanças de um mês para o outro."""
    m2 = [(i, v) for i, v in pontos(m, "liq_eua_m2") if i >= c.indice("2014-01-01")]
    pares = []
    for i, v in m2:
        a = dt.date.fromisoformat(c.dia(i))
        dias = range(i, c.indice(dt.date(a.year + a.month // 12, a.month % 12 + 1, 1).isoformat()))
        do_mes = [preco[j] for j in dias if j <= fim and preco[j] is not None]
        if len(do_mes) >= 25:
            pares.append((i, v, sum(do_mes) / len(do_mes)))
    seguidos = [(a, b) for a, b in zip(pares, pares[1:]) if b[0] - a[0] <= 31]
    if len(seguidos) < 60:
        return None
    r = lambda a, b: round(c.pearson(c.postos(a), c.postos(b)), 2)  # noqa: E731
    x, y = [math.log(b[1] / a[1]) for a, b in seguidos], [math.log(b[2] / a[2]) for a, b in seguidos]
    # um mês parecido com o anterior traz menos informação nova: o limite cresce com a autocorrelação das duas séries
    repete = max(0.0, r(x[1:], x[:-1]) * r(y[1:], y[:-1]))
    efetivos = len(x) * (1 - repete) / (1 + repete)
    return {"niveis": r([z[1] for z in pares], [z[2] for z in pares]), "mudancas": r(x, y), "meses": len(pares), "limiar": round(1.96 / math.sqrt(efetivos - 1), 2), "ate": c.dia(pares[-1][0])}


def cripto(m: dict | None, fim: int) -> dict:
    """Ether em bitcoins, por semana, e a parte do bitcoin no valor de todas as criptomoedas."""
    out, eth, dom = {}, pontos(m, "eth_btc"), [x for x in pontos(m, "cripto_dominancia_btc") if x[0] <= fim]
    ate = ultimo_dia_fechado(m, "eth_btc", fim) if eth else fim
    barras = [(i + 6, v) for i, v in eth if dt.date.fromisoformat(c.dia(i)).weekday() == 0 and i + 6 <= ate]   # a barra fecha no domingo
    if len(barras) > 104 and fim - barras[-1][0] <= ATRASO_SEMANAS:
        maior = max((v, i) for i, v in barras)
        out["ether"] = {"valor": c.arredondar(barras[-1][1], 5), "em": c.dia(barras[-1][0]), "maior": c.arredondar(maior[0], 5), "maior_em": c.dia(maior[1]),
                        "serie": [[c.dia(i), c.arredondar(v, 4)] for i, v in barras]}
    if dom and fim - dom[-1][0] <= ATRASO_CRIPTO:
        out["parte"] = {"valor": round(dom[-1][1], 1), "em": c.dia(dom[-1][0]), "desde": c.dia(dom[0][0]), "prazo": ATRASO_CRIPTO}
    return out


def montar(preco: list, mercados: dict | None) -> dict | None:
    """None sem mercados.json ou sem nenhum mercado com dado recente."""
    fim = len(preco) - 1
    if not mercados:
        return None
    # a barra da semana só vale depois que ela fechou: a leitura tem de ser de depois da sexta-feira
    sexta = lambda i: i - (dt.date.fromisoformat(c.dia(i)).weekday() - 4) % 7  # noqa: E731
    ultima = sexta(ultimo_dia_fechado(mercados, "", fim))
    if fim - ultima > ATRASO_SEMANAS:
        return None                         # mercados.json parado: "as últimas 52 semanas" deixaria de ser verdade
    dias = list(range(c.indice(DESDE), ultima + 1, 7))
    btc, brutos = [preco[i] for i in dias], {}
    for k, (sid, tipo) in MERCADOS.items():
        s = sextas(pontos(mercados, sid), min(ultima, sexta(ultimo_dia_fechado(mercados, sid, fim))))
        brutos[k] = [s.get(i) for i in dias]
    lidos = {k: mercado(brutos[k], btc, tipo, ultima) for k, (_, tipo) in MERCADOS.items()}
    lidos = {k: v for k, v in lidos.items() if v}
    if not lidos:
        return None
    curto = lambda v: [None if x is None else c.arredondar(x, 5) for x in v]  # noqa: E731
    return {"de": DESDE, "ate": c.dia(ultima), "janela": JANELA, "limiar": LIMIAR, "mercados": lidos,
            "precos": {"bitcoin": curto(btc), **{k: curto(brutos[k]) for k in NO_GRAFICO if k in lidos}},
            "quadro": quadro(mercados, fim), "dinheiro": dinheiro_e_preco(mercados, preco, fim), "cripto": cripto(mercados, fim)}
