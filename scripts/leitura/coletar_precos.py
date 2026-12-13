"""Coleta os fechamentos de 1 ano e o preço atual do Mapa de Leitura e grava precos.json.

As médias de 50 e 200 dias e o RSI 14 são calculados sobre 2 anos; só o último ano de preços é gravado.

A leitura (leitura.json) é calculada em outro repositório; aqui só entram preços para o gráfico.
Uso: PRECOS_SAIDA=precos.json [PRECOS_ANTERIOR=antigo.json] python3 scripts/leitura/coletar_precos.py
"""
from __future__ import annotations

import datetime as dt
import json
import os
import sys
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

ATIVOS = {
    "eurbrl": {"codigo": "EURBRL=X", "dias_uteis": True, "fecha_no_seguinte": True, "volume": False},
    "usdbrl": {"codigo": "BRL=X", "dias_uteis": True, "fecha_no_seguinte": True, "volume": False},
    "eurusd": {"codigo": "EURUSD=X", "dias_uteis": True, "fecha_no_seguinte": True, "volume": False},
    "dxy": {"codigo": "DX-Y.NYB", "dias_uteis": True, "volume": False},
    "btcusd": {"codigo": "BTC-USD", "dias_uteis": False, "volume": True},
}
URL = "https://query1.finance.yahoo.com/v8/finance/chart/{}?interval=1d&range=2y"


def media_movel(v: list[float], n: int) -> list[float | None]:
    return [round(sum(v[i - n + 1:i + 1]) / n, 5) if i >= n - 1 else None for i in range(len(v))]


def rsi_wilder(v: list[float], n: int = 14) -> list[float | None]:
    """Mesma conta de rsiWilder em monitor/mercados/calculos.js."""
    saida: list[float | None] = [None] * len(v)
    altas = baixas = 0.0
    for i in range(1, len(v)):
        d = v[i] - v[i - 1]
        a, b = max(d, 0), max(-d, 0)
        if i <= n:
            altas += a / n
            baixas += b / n
        else:
            altas = (altas * (n - 1) + a) / n
            baixas = (baixas * (n - 1) + b) / n
        if i >= n:
            rsi = (50 if altas == 0 else 100) if baixas == 0 else 100 - 100 / (1 + altas / baixas)
            saida[i] = round(rsi, 2)
    return saida


def interpretar(resposta: dict, ativo: dict, agora: dt.datetime) -> dict:
    r = resposta["chart"]["result"][0]
    meta, q = r["meta"], r["indicators"]["quote"][0]
    if meta.get("dataGranularity", "1d") != "1d":
        raise ValueError(f"granularidade {meta['dataGranularity']!r}, esperada '1d'")
    try:  # fuso com o horário de verão de cada data
        fuso = ZoneInfo(meta["exchangeTimezoneName"])
    except Exception:  # noqa: BLE001
        fuso = dt.timezone(dt.timedelta(seconds=meta.get("gmtoffset") or 0))
    barras = {}
    for i, t in enumerate(r.get("timestamp") or []):
        c = q["close"][i]
        d = dt.datetime.fromtimestamp(t, fuso).date()
        if c is None or c <= 0 or (ativo["dias_uteis"] and d.weekday() >= 5) or d in barras:
            continue
        barras[d] = (c, (q.get("open") or q["close"])[i] or c, int((q.get("volume") or [0] * (i + 1))[i] or 0))
    datas = sorted(barras)
    pontos = {}
    for k, d in enumerate(datas):
        if d >= agora.date():
            continue
        c, _, volume = barras[d]
        if ativo.get("fecha_no_seguinte"):
            # no câmbio o 'close' do Yahoo é o preço do começo do dia: o fechamento vem do candle seguinte
            if k + 1 < len(datas):
                seguinte = barras[datas[k + 1]]
                c = seguinte[1] if datas[k + 1] >= agora.date() else seguinte[0]
            elif meta.get("regularMarketPrice"):
                c = meta["regularMarketPrice"]
            else:
                continue
        ponto = [d.isoformat(), round(c, 5)]
        if ativo["volume"]:
            ponto.append(volume)
        pontos[d] = ponto
    preco, hora = meta.get("regularMarketPrice"), meta.get("regularMarketTime")
    ordenados = [pontos[d] for d in sorted(pontos)]
    fechamentos = [p[1] for p in ordenados]
    indicadores = {"mm50": media_movel(fechamentos, 50), "mm200": media_movel(fechamentos, 200),
                   "rsi14": rsi_wilder(fechamentos)}
    # publica só o último ano (os indicadores já foram calculados com o histórico inteiro)
    corte = (agora.date() - dt.timedelta(days=365)).isoformat()
    inicio = next((i for i, p in enumerate(ordenados) if p[0] >= corte), len(ordenados))
    if not ordenados[inicio:] or preco is None or not hora:
        raise ValueError("resposta sem preço ou sem fechamentos")
    return {"preco": round(preco, 5),
            "hora": dt.datetime.fromtimestamp(hora, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "fechamentos": ordenados[inicio:], "indicadores": {k: v[inicio:] for k, v in indicadores.items()},
            "situacao_dado": "ok"}


def baixar(ativo: dict) -> dict:
    req = urllib.request.Request(URL.format(urllib.parse.quote(ativo["codigo"])),
                                 headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) mapa-leitura/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def gerar(agora: dt.datetime, anterior: dict | None, buscar=baixar) -> tuple[dict, int]:
    antigos = (anterior or {}).get("ativos", {})
    saida, certos = {}, 0
    for chave, ativo in ATIVOS.items():
        try:
            saida[chave] = interpretar(buscar(ativo), ativo, agora)
            certos += 1
        except Exception as e:  # noqa: BLE001
            print(f"[{chave}] falhou: {e}", file=sys.stderr)
            if chave in antigos:
                saida[chave] = {**antigos[chave], "situacao_dado": "anterior"}
    return {"gerado_em": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), "fonte": "Yahoo Finance", "ativos": saida}, certos


def main() -> int:
    destino = os.environ.get("PRECOS_SAIDA", "precos.json")
    antigo = os.environ.get("PRECOS_ANTERIOR", destino)
    anterior = None
    if os.path.exists(antigo):
        with open(antigo, encoding="utf-8") as f:
            anterior = json.load(f)
    saida, certos = gerar(dt.datetime.now(dt.timezone.utc), anterior)
    if not certos:
        return 1
    if anterior and anterior.get("ativos") == saida["ativos"]:
        print("Sem mudança de preço; arquivo mantido.")
        return 0
    with open(destino, "w", encoding="utf-8") as f:
        json.dump(saida, f, separators=(",", ":"))
    print(f"{certos} de {len(ATIVOS)} ativos")
    return 0


if __name__ == "__main__":
    sys.exit(main())
