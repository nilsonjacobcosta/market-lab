"""O maior fundo de bitcoin dos EUA, dia a dia: quantos bitcoins ele tem, pelo arquivo que a CoinBucha monta com a posição que o
próprio fundo divulga. Reúso gratuito, com crédito e a data de cada número (termos lidos em 30/12/2026).

Se a fonte falhar, o que já estava publicado segue até vencer. Os outros fundos ficam só com os documentos da SEC: não localizamos fonte
diária gratuita que permita mostrá-los todo dia.
"""
from __future__ import annotations

import datetime as dt
import json
import urllib.request

UA = "market-lab/1.0 (+https://github.com/nilsonjacobcosta/market-lab)"
FONTE = "https://coinbucha.com/etf-history.json"
SIGLA, NOME = "IBIT", "iShares Bitcoin Trust (IBIT)"
FAIXA = (1e5, 3e6)        # bitcoins; fora disso, a fonte errou ou mudou de unidade
SALTO = 0.25              # mudança entre dois pontos seguidos que não se publica sem conferência
PRAZO = 10                # dias: cobre feriado e fim de semana


def baixar(url: str) -> bytes:
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
        return r.read()


def pontos(lista: list[dict], ate: str) -> dict[str, int]:
    """{dia: bitcoins}. Qualquer ponto estranho recusa a leitura inteira: vale o que já estava publicado."""
    out = {}
    for x in lista:
        dia, q = dt.date.fromisoformat(x["date"]).isoformat(), float(x["btc_held"])
        if not FAIXA[0] < q < FAIXA[1]:
            raise ValueError(f"{SIGLA}: {q} bitcoins em {dia}")
        if dia <= ate:
            out[dia] = round(q)
    return out


def ler(ate: str, anterior: dict | None, buscar=baixar) -> tuple[dict | None, list[str]]:
    """O fundo até o dia `ate`, com os pontos já publicados, e os avisos."""
    antes, avisos = dict((anterior or {}).get("serie") or []), []
    try:
        novos = pontos(json.loads(buscar(FONTE))["funds"][SIGLA], ate)
        if not novos:
            raise ValueError("sem pontos")
        juntos = dict(sorted({**antes, **novos}.items()))
        v = list(juntos.items())
        for (_, a), (dia, b) in zip(v, v[1:]):
            if abs(b / a - 1) > SALTO:
                raise ValueError(f"{SIGLA}: de {a} para {b} em {dia}")
    except Exception as e:  # noqa: BLE001
        avisos.append(f"fundo {SIGLA}: {type(e).__name__}: {e}")
        v = sorted(antes.items())
    if not v:
        return None, avisos
    em, q = v[-1]
    corte = (dt.date.fromisoformat(em) - dt.timedelta(30)).isoformat()
    mes = [x for x in v if x[0] <= corte]
    return {"nome": NOME, "em": em, "bitcoins": q, "mes_antes": list(mes[-1]) if mes else None, "serie": [list(x) for x in v], "prazo": PRAZO,
            "fonte": "CoinBucha (coinbucha.com), com a posição divulgada pelo fundo", "url": "https://coinbucha.com/etfs/ibit"}, avisos
