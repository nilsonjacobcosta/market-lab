"""Sonda temporária: o GitHub consegue baixar as séries do Bitview? Mede tempo e tamanho e guarda o histórico diário
para os testes do terminal. Dados: Bitview (bitview.space), CC BY 4.0. Este ramo é apagado no fim do teste."""
import json, sys, time, urllib.request
BASE = "https://bitview.space/api/series/bulk?index=day1&series="
SERIES = """price_close realized_price sth_realized_price lth_realized_price price_sma_200w price_sma_200d
mvrv sth_mvrv lth_mvrv nupl sth_nupl lth_nupl supply_in_profit_share price_drawdown reserve_risk rhodl_ratio
realized_cap sth_realized_cap market_cap thermo_cap liveliness puell_multiple sopr_24h sth_sopr_24h lth_sopr_24h
sell_side_risk_ratio_24h sopr_1w sth_sopr_1w lth_sopr_1w sell_side_risk_ratio_1w""".split()
saida, medidas = {}, []
for i in range(0, len(SERIES), 2):
    lote = SERIES[i:i + 2]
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
def ler(url):
    t = time.time()
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "market-lab/1.0", "Accept": "application/json"}), timeout=60) as r:
            return {"status": r.status, "cabecalhos": dict(r.headers), "corpo": r.read().decode()[:4000], "s": round(time.time() - t, 2)}
    except Exception as e:  # noqa: BLE001
        return {"erro": f"{type(e).__name__}: {e}"[:300], "s": round(time.time() - t, 2)}


json.dump({n: ler(f"https://bitview.space/api/series/{n}") for n in SERIES} | {
    "_um": ler("https://bitview.space/api/series/mvrv/day1?start=-3"), "_um_inteiro": ler("https://bitview.space/api/series/mvrv/day1"),
    "_b1": ler("https://bitview.space/api/series/search?q=lth_sopr"), "_b2": ler("https://bitview.space/api/series/search/lth_sopr"), "_b3": ler("https://bitview.space/api/series/lth_sopr_7d"),
    "_versao": ler("https://bitview.space/version"), "_saude": ler("https://bitview.space/health")}, open("descricoes.json", "w"), indent=1, ensure_ascii=False)
json.dump({"credito": "Bitview (bitview.space), CC BY 4.0", "medidas": medidas, "series": saida}, open("bruto.json", "w"), separators=(",", ":"))
json.dump(medidas, open("medidas.json", "w"), indent=1)
