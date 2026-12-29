"""Contas puras do Terminal de estudo do Bitcoin: séries diárias, posição no histórico, períodos, correlação e grupos.

Uma série é uma lista com um valor por dia, em que a posição 0 é 01/01/2009 (a contagem "day1" do Bitview); None é dia
sem dado. Nenhuma função aqui usa rede. Sem dependências externas (biblioteca padrão).
"""
from __future__ import annotations

import datetime as dt
import math

EPOCA = dt.date(2009, 1, 1)


def dia(i: int) -> str:
    """Data (AAAA-MM-DD) da posição i."""
    return (EPOCA + dt.timedelta(days=i)).isoformat()


def indice(iso: str) -> int:
    """Posição da data na série."""
    return (dt.date.fromisoformat(iso) - EPOCA).days


# ---------------------------------------------------------------- séries


def media(v: list, janela: int) -> list:
    """Média simples dos últimos `janela` dias; None enquanto a janela não estiver completa."""
    out, soma, faltam = [], 0.0, 0
    for i, x in enumerate(v):
        sai = v[i - janela] if i >= janela else 0
        soma += (x or 0) - (sai or 0)
        faltam += (x is None) - (sai is None)
        out.append(soma / janela if i + 1 >= janela and not faltam else None)
    return out


def razao(a: list, b: list, fator: float = 1.0) -> list:
    """a ÷ b × fator, dia a dia; None onde falta um dos dois ou b é zero."""
    return [None if x is None or not y else fator * x / y for x, y in zip(a, b)]


def lucro(multiplo: list) -> list:
    """1 − 1 ÷ x: transforma preço ÷ custo (MVRV) em lucro como parte do valor (NUPL)."""
    return [None if not x else 1 - 1 / x for x in multiplo]


def arredondar(x: float, algarismos: int = 5) -> float | int:
    """Arredonda para N algarismos significativos (reduz o tamanho do arquivo)."""
    if x == 0 or not math.isfinite(x):
        return 0
    casas = algarismos - 1 - math.floor(math.log10(abs(x)))
    r = round(x, casas)
    return int(r) if casas <= 0 else r


# ---------------------------------------------------------------- posição no próprio histórico


def posicao(historico: list, valor: float) -> float:
    """Em quantos % dos dias do histórico o valor foi menor ou igual a este (100 = o maior já visto)."""
    h = [x for x in historico if x is not None]
    return 100 * sum(x <= valor for x in h) / len(h)


def neste_nivel(v: list, baixo: bool, folga: int = 91) -> tuple[int, int, int | None]:
    """Desde quando a série está tão baixa (ou tão alta) quanto hoje, quantos dias esteve nesse nível desde então e a última
    vez antes disso (None se nunca esteve). Uma pausa de até `folga` dias não interrompe a contagem."""
    hoje, desde, dias = v[-1], len(v) - 1, 1
    for i in range(len(v) - 2, -1, -1):
        if v[i] is not None and (v[i] <= hoje if baixo else v[i] >= hoje):
            if desde - i > folga:
                return desde, dias, i
            desde, dias = i, dias + 1
    return desde, dias, None


def periodos_abaixo(v: list, linha: float, folga: int = 91) -> list[tuple[int, int, int]]:
    """Períodos (primeiro dia, último dia, dias de fato abaixo da linha). Uma volta de até `folga` dias conta como o mesmo
    período, e por isso ele pode ter dias acima da linha."""
    out: list[tuple[int, int, int]] = []
    for i, x in enumerate(v):
        if x is None or x >= linha:
            continue
        if out and i - out[-1][1] <= folga:
            out[-1] = (out[-1][0], i, out[-1][2] + 1)
        else:
            out.append((i, i, 1))
    return out


def domingos(de: int, ate: int) -> list[int]:
    """Posições dos domingos entre duas posições, incluídas as pontas. O domingo fecha a semana, em UTC."""
    return [i for i in range(de, ate + 1) if (EPOCA + dt.timedelta(days=i)).weekday() == 6]


def abaixo(razao: list, de: int) -> dict:
    """Quantos dias a série (preço ÷ linha) passou abaixo de 1 a partir da posição `de`, em quantos dias com dado, e o menor
    valor com a posição dele. Quem está em cima da linha não está abaixo."""
    x = [(v, i) for i, v in enumerate(razao[de:], de) if v is not None]
    menor, onde = min(x)
    return {"desde": x[0][1], "dias": len(x), "abaixo": sum(v < 1 for v, _ in x), "menor": menor, "menor_em": onde}


def ciclos(preco: list, maximos: list, de: int, espera: int = 365) -> list[dict]:
    """Ciclos entre recordes: cada maior preço, a partir da posição `de`, que ficou mais de `espera` dias sem ser superado.
    `maximos` é o maior preço já visto até cada dia. Devolve posições: topo, menor fechamento depois dele e o novo recorde
    (None se ainda não veio)."""
    out, topo = [], None
    validos = [(i, m) for i, m in enumerate(maximos) if m is not None and preco[i] is not None]
    fim = validos[-1][0] + 1
    recordes = []
    for i, m in validos:
        if topo is None or m > topo * 1.0001:   # a folga cobre o arredondamento da fonte
            topo = m
            recordes.append(i)
    for a, b in zip(recordes, recordes[1:] + [None]):
        ate = fim if b is None else b
        if a < de or ate - 1 - a < espera:
            continue
        menor = min((preco[i], i) for i in range(a + 1, ate) if preco[i] is not None)[1]
        out.append({"topo": a, "menor": menor, "volta": b})
    return out


# ---------------------------------------------------------------- correlação e grupos


def postos(x: list[float]) -> list[float]:
    """Posto de cada valor, do menor ao maior; empatados dividem a média dos postos."""
    ordem = sorted(range(len(x)), key=lambda i: x[i])
    out = [0.0] * len(x)
    i = 0
    while i < len(ordem):
        j = i
        while j + 1 < len(ordem) and x[ordem[j + 1]] == x[ordem[i]]:
            j += 1
        for k in range(i, j + 1):
            out[ordem[k]] = (i + j) / 2 + 1
        i = j + 1
    return out


def pearson(x: list[float], y: list[float]) -> float:
    n, mx, my = len(x), sum(x) / len(x), sum(y) / len(y)
    sxy = sum((a - mx) * (b - my) for a, b in zip(x, y))
    sxx, syy = sum((a - mx) ** 2 for a in x), sum((b - my) ** 2 for b in y)
    if n < 3 or sxx <= 0 or syy <= 0:
        raise ValueError("série sem variação: não há correlação a calcular")
    return sxy / math.sqrt(sxx * syy)


def spearman(series: list[list[float]]) -> list[list[float]]:
    """Matriz de correlação de postos entre todas as séries."""
    p = [postos(s) for s in series]
    n = len(p)
    m = [[1.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(i):
            m[i][j] = m[j][i] = pearson(p[i], p[j])
    return m


def grupos(m: list[list[float]], corte: float = 0.70) -> list[list[int]]:
    """Agrupamento por ligação média: junta, a cada passo, os dois grupos com a maior correlação média (sem sinal), até que
    nenhum par chegue ao corte. Devolve os grupos do maior ao menor; dentro deles, na ordem recebida."""
    g = [[i] for i in range(len(m))]

    def media(a: list[int], b: list[int]) -> float:
        return sum(abs(m[i][j]) for i in a for j in b) / (len(a) * len(b))

    while len(g) > 1:
        r, i, j = max((media(g[i], g[j]), i, j) for i in range(len(g)) for j in range(i))
        if r < corte:
            break
        g[j] = sorted(g[i] + g[j])
        del g[i]
    return sorted(g, key=lambda x: (-len(x), x[0]))


def autovalores(m: list[list[float]], voltas: int = 60) -> list[float]:
    """Autovalores de uma matriz simétrica, do maior ao menor (método de Jacobi)."""
    a, n = [linha[:] for linha in m], len(m)
    for _ in range(voltas):
        if sum(a[i][j] ** 2 for i in range(n) for j in range(i)) < 1e-18:
            break
        for p in range(n):
            for q in range(p + 1, n):
                if abs(a[p][q]) < 1e-15:
                    continue
                t = (a[q][q] - a[p][p]) / (2 * a[p][q])
                t = math.copysign(1, t) / (abs(t) + math.sqrt(t * t + 1))
                c = 1 / math.sqrt(t * t + 1)
                s = t * c
                for k in range(n):
                    a[k][p], a[k][q] = c * a[k][p] - s * a[k][q], s * a[k][p] + c * a[k][q]
                for k in range(n):
                    a[p][k], a[q][k] = c * a[p][k] - s * a[q][k], s * a[p][k] + c * a[q][k]
    return sorted((a[i][i] for i in range(n)), reverse=True)


def independentes(valores: list[float]) -> float:
    """Quantos indicadores independentes variariam tanto quanto estes (razão de participação dos autovalores)."""
    return sum(valores) ** 2 / sum(x * x for x in valores)


def componentes(valores: list[float], parte: float = 0.90) -> int:
    """Quantos componentes bastam para explicar essa parte da variação."""
    total, soma = sum(valores), 0.0
    for n, x in enumerate(valores, 1):
        soma += x
        if soma >= parte * total:
            return n
    return len(valores)


def ao_menos(n: int, k: int, p: float) -> float:
    """Chance de k ou mais acertos em n tentativas independentes, cada uma com chance p."""
    return sum(math.comb(n, i) * p ** i * (1 - p) ** (n - i) for i in range(k, n + 1))


def quantos_no_quarto(series: list[list[float]]) -> list[int]:
    """Para cada data, quantas séries estão no quarto mais baixo do próprio histórico (o histórico inteiro da amostra)."""
    limites = [sorted(s)[math.ceil(len(s) / 4) - 1] for s in series]
    return [sum(s[t] <= x for s, x in zip(series, limites)) for t in range(len(series[0]))]


# ---------------------------------------------------------------- comparação com outra fonte


def comparar(pares: list[tuple[str, float, float]]) -> dict:
    """Diferença, em %, entre duas fontes nas mesmas datas: [(data, nossa, outra)]. Percentil pelo posto mais próximo."""
    dif = sorted((abs(a / b - 1) * 100, d) for d, a, b in pares)
    n = len(dif)
    if not n:
        raise ValueError("nenhuma data em comum entre as duas fontes")
    meio = dif[n // 2][0] if n % 2 else (dif[n // 2 - 1][0] + dif[n // 2][0]) / 2
    return {"semanas": n, "mediana": round(meio, 2), "em_95": round(dif[math.ceil(0.95 * n) - 1][0], 2),
            "maior": round(dif[-1][0], 2), "maior_em": dif[-1][1], "de": pares[0][0], "ate": pares[-1][0]}


def duracoes_em_semanas(pares: list[tuple[str, float, float]], folga: int = 91) -> list[int]:
    """Quantas semanas durou cada período já encerrado com o preço abaixo do custo: [(domingo, preço, custo)]. É a regra de
    "Um mercado por vez": volta de até 13 semanas conta como o mesmo período."""
    dias = [indice(d) for d, _, _ in pares]
    abaixo: list[list[int]] = []
    for i, (_, preco, custo) in zip(dias, pares):
        if preco >= custo:
            continue
        if abaixo and i - abaixo[-1][1] <= folga:
            abaixo[-1][1] = i
        else:
            abaixo.append([i, i])
    return [(b - a) // 7 + 1 for a, b in abaixo if dias[-1] - b > folga]
