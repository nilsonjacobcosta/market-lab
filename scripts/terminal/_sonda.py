"""Sonda temporária da etapa 5: por que a SEC recusou, e o formato dos arquivos do Binance Vision."""
import io, json, sys, time, urllib.error, urllib.request, zipfile
out = {}
# formato pedido pela própria SEC: nome e contato
SEC = {"User-Agent": "market-lab nilsonjacobcosta@users.noreply.github.com", "Accept-Encoding": "identity"}
try:
    r = urllib.request.urlopen(urllib.request.Request("https://data.sec.gov/submissions/CIK0001050446.json", headers=SEC), timeout=40); out["sec"] = {"http": r.status, "corpo": r.read()[:600].decode()}
except urllib.error.HTTPError as e:
    out["sec"] = {"http": e.code, "corpo": e.read()[:3500].decode("utf-8", "replace")}
V = "https://data.binance.vision/data/futures/um/"
for n, u in {"funding": "monthly/fundingRate/BTCUSDT/BTCUSDT-fundingRate-2026-11.zip", "metrics": "daily/metrics/BTCUSDT/BTCUSDT-metrics-2026-12-28.zip", "metrics_velho": "daily/metrics/BTCUSDT/BTCUSDT-metrics-2020-09-01.zip"}.items():
    try:
        z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(V + u, timeout=40).read())); t = z.read(z.namelist()[0]).decode().splitlines(); out[n] = [len(t)] + t[:3] + t[-2:]
    except Exception as e:
        out[n] = str(e)
S = "https://publicreporting.cftc.gov/resource/gpe5-46if.json?cftc_contract_market_code="
for c in ("133741", "133742", "133LM1"):
    d = json.load(urllib.request.urlopen(S + c + "&$order=report_date_as_yyyy_mm_dd%20DESC&$limit=600", timeout=60)); out["cftc_" + c] = d if c != "133LM1" else d[:2]; time.sleep(0.5)
json.dump(out, open(sys.argv[1], "w"))
