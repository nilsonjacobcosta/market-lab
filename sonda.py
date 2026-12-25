"""Sonda temporária: o GitHub consegue baixar as séries do Bitview? Mede tempo e tamanho e guarda o histórico diário
para os testes do terminal. Dados: Bitview (bitview.space), CC BY 4.0. Este ramo é apagado no fim do teste."""
import json, sys, time, urllib.request
BASE = "https://bitview.space/api/series/bulk?index=day1&series="
SERIES = """price_close realized_price sth_realized_price lth_realized_price price_sma_200w price_sma_200d
mvrv sth_mvrv lth_mvrv nupl sth_nupl lth_nupl supply_in_profit_share price_drawdown reserve_risk rhodl_ratio
realized_cap sth_realized_cap market_cap thermo_cap liveliness puell_multiple sopr_24h sth_sopr_24h lth_sopr_24h
sell_side_risk_ratio_24h""".split()
saida, medidas = {}, []
for i in range(0, len(SERIES), 4):
    lote = SERIES[i:i + 4]
    t = time.time()
    try:
        req = urllib.request.Request(BASE + ",".join(lote), headers={"User-Agent": "market-lab/1.0 (+https://github.com/nilsonjacobcosta/market-lab)", "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=60) as r:
            corpo, status, tipo = r.read(), r.status, r.headers.get("content-type")
        d = json.loads(corpo)
        for nome, b in zip(lote, d):
            saida[nome] = b
        medidas.append({"lote": lote, "status": status, "tipo": tipo, "bytes": len(corpo), "s": round(time.time() - t, 2)})
    except Exception as e:  # noqa: BLE001
        medidas.append({"lote": lote, "erro": f"{type(e).__name__}: {e}"[:300], "s": round(time.time() - t, 2)})
    print(medidas[-1])
json.dump({"credito": "Bitview (bitview.space), CC BY 4.0", "medidas": medidas, "series": saida}, open("bruto.json", "w"), separators=(",", ":"))
json.dump(medidas, open("medidas.json", "w"), indent=1)
