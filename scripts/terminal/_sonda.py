"""Sonda temporária da etapa 5: o que cada fonte responde. Não publica nada."""
import json, sys, time, urllib.parse, urllib.request
UA = "market-lab (site de estudo) nilsonjacobcosta@users.noreply.github.com"
out = {}
def pega(nome, url, corta=None, bruto=False):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40); b = r.read(); t = b.decode("utf-8", "replace")
        out[nome] = {"http": r.status, "bytes": len(b), "corpo": (t[:corta] if corta else t) if bruto else json.loads(t)}
    except Exception as e:
        out[nome] = {"erro": f"{type(e).__name__}: {e}"}
    time.sleep(0.3)
    return out[nome]
q = urllib.parse.quote
S = "https://publicreporting.cftc.gov/resource/"
pega("cftc_nomes", S + "gpe5-46if.json?$select=" + q("market_and_exchange_names,cftc_contract_market_code,max(report_date_as_yyyy_mm_dd) as ate,count(*) as n") + "&$where=" + q("upper(market_and_exchange_names) like '%BITCOIN%' or upper(market_and_exchange_names) like '%BTC%'") + "&$group=" + q("market_and_exchange_names,cftc_contract_market_code"))
pega("cftc_ultimo", S + "gpe5-46if.json?cftc_contract_market_code=133741&$order=" + q("report_date_as_yyyy_mm_dd DESC") + "&$limit=2")
D = "https://data.sec.gov/"
f = pega("mstr_fatos", D + "api/xbrl/companyfacts/CIK0001050446.json")
if "corpo" in f:
    c = f["corpo"]["facts"]; f["corpo"] = {f"{n}/{k}": {u: v["units"][u][-2:] for u in v["units"]} for n in c for k, v in c[n].items() if any(z in k.lower() for z in ("crypto", "digital", "bitcoin"))}
s = pega("mstr_envios", D + "submissions/CIK0001050446.json")
if "corpo" in s:
    r = s["corpo"]["filings"]["recent"]; s["corpo"] = [dict(zip(r, x)) for x in zip(*r.values()) if x[list(r).index("form")] == "8-K"][:60]
for u in ("Bitcoin", "bitcoin", "BTC", "Btc", "pure", "shares", "bitcoins", "Bitcoins"):
    for p in ("CY2026Q3I",):
        f = pega(f"frame_{u}_{p}", D + f"api/xbrl/frames/us-gaap/CryptoAssetNumberOfUnits/{u}/{p}.json")
for nome, cik in {"IBIT": 1980994, "FBTC": 1852317, "GBTC": 1588489, "BTC": 2015034, "ARKB": 1869699, "BITB": 1763415, "HODL": 1838028, "BRRR": 1841175, "EZBC": 1992870, "BTCO": 1855781, "BTCW": 1850391, "MARA": 1507605, "RIOT": 1167419, "TSLA": 1318605, "COIN": 1679788, "XYZ": 1512673, "CLSK": 827876, "HUT": 1964789, "GME": 1326380}.items():
    f = pega("fatos_" + nome, D + f"api/xbrl/companyfacts/CIK{cik:010d}.json")
    if "corpo" in f:
        c = f["corpo"]["facts"]; f["corpo"] = {"nome": f["corpo"]["entityName"], **{f"{n}/{k}": {u: v["units"][u][-2:] for u in v["units"]} for n in c for k, v in c[n].items() if any(z in k.lower() for z in ("numberofunits", "bitcoin", "cryptoassetcost", "cryptoassetfair", "investmentowned", "quantity"))}}
V = "https://s3-ap-northeast-1.amazonaws.com/data.binance.vision?delimiter=/&prefix="
pega("bv_funding", V + "data/futures/um/monthly/fundingRate/BTCUSDT/", 3000, True)
pega("bv_metrics", V + "data/futures/um/daily/metrics/BTCUSDT/", 1500, True)
pega("bv_licenca", "https://raw.githubusercontent.com/binance/binance-public-data/master/README.md", None, True)
pega("bv_vision", "https://data.binance.vision/", 3000, True)
json.dump(out, open(sys.argv[1], "w"), ensure_ascii=False)
print({k: v.get("erro") or v["http"] for k, v in out.items()})
