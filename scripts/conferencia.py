"""Conferência temporária (só leitura): fontes para o painel da China. Não vai para o main."""
import csv, io, json, time, urllib.request, zipfile, datetime as dt, re
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) market-lab (github.com/nilsonjacobcosta/market-lab)"}
def pegar(u, t=60):
    a = time.time()
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t) as r:
            b = r.read(); print(f"OK {r.status} {len(b)} bytes {time.time()-a:.1f}s mod={r.headers.get('Last-Modified')} | {u[:170]}"); return b
    except Exception as e: print(f"ERRO {e!r} {time.time()-a:.1f}s | {u[:170]}"); return None
def bis(nome):
    b = pegar(f"https://data.bis.org/static/bulk/{nome}_csv_flat.zip"); z = zipfile.ZipFile(io.BytesIO(b)); n = z.namelist()[0]; print("dentro", n, z.getinfo(n).file_size); L = []
    with z.open(n) as f:
        cab = next(f)
        for lin in f:
            if b",CN: China," in lin: L.append(lin)
    return [{k.split(":")[0]: v for k, v in x.items()} for x in csv.DictReader(io.StringIO((cab + b"".join(L)).decode("utf-8-sig")))]
r = bis("WS_CBPOL"); print("META", {k: v[:3000] for k, v in r[0].items()})
print("NOTAS", {k: sorted({x[k] for x in r})[:4] for k in r[0] if k not in ("TIME_PERIOD", "OBS_VALUE") and len({x[k] for x in r}) < 12})
for fr in ("D", "M"):
    s = sorted((x["TIME_PERIOD"], x["OBS_VALUE"]) for x in r if x["FREQ"].startswith(fr)); print("FREQ", fr, len(s), s[:2], s[-2:]); ant = None; m = []
    for d, v in s:
        if v != ant: m.append((d, v))
        ant = v
    print("MUDANCAS", len(m), m)
    if fr == "D":
        k = [dt.date.fromisoformat(d) for d, v in s if v not in ("", "NaN")]; print("LACUNAS", [(str(a), str(b)) for a, b in zip(k, k[1:]) if (b - a).days > 5], "fim de semana", sum(x.weekday() > 4 for x in k))
c = bis("WS_LONG_CPI"); print("CPI META", {k: v[:2500] for k, v in c[0].items()})
for u in sorted({(x["FREQ"], x["UNIT_MEASURE"]) for x in c}):
    s = sorted((x["TIME_PERIOD"], x["OBS_VALUE"]) for x in c if (x["FREQ"], x["UNIT_MEASURE"]) == u); print("CPI", u, len(s), s[:3], s[-26:])
    if u[0].startswith("M") and "771" in u[1]: print("CPI_TUDO", json.dumps(s))
def yahoo(cod, iv, ini="1999-12-01"):
    p1 = int(dt.datetime.fromisoformat(ini + "T00:00:00+00:00").timestamp()); b = pegar(f"https://query1.finance.yahoo.com/v8/finance/chart/{cod}?period1={p1}&period2={int(time.time())}&interval={iv}")
    if not b: return []
    j = json.loads(b)["chart"]["result"][0]; q = j["indicators"]["quote"][0]["close"]; print("  ", {k: j["meta"].get(k) for k in ("symbol", "longName", "shortName", "currency", "instrumentType", "exchangeTimezoneName", "dataGranularity", "regularMarketPrice")})
    return [(dt.datetime.fromtimestamp(t, dt.timezone.utc).date().isoformat(), v) for t, v in zip(j["timestamp"], q)]
for iv in ("1wk", "1d"):
    s = yahoo("CNY=X", iv); ok = [x for x in s if x[1] is not None]; print("CNY", iv, len(s), "nulos", len(s) - len(ok), ok[:3], ok[-3:]); D = [dt.date.fromisoformat(d) for d, _ in ok]
    print("  LACUNAS", [(str(a), str(b)) for a, b in zip(D, D[1:]) if (b - a).days > (10 if iv == "1wk" else 6)]); print("  SALTOS", [(a[0], a[1], b[0], b[1]) for a, b in zip(ok, ok[1:]) if abs(b[1] / a[1] - 1) > .015])
    print("CNYDADOS", iv, json.dumps([(d, round(v, 4)) for d, v in ok]) if iv == "1wk" else json.dumps([(d, round(v, 4)) for d, v in ok if d[8:] < "08"][:900]))
for u in ("https://www.bis.org/statistics/cbpol/cbpol_doc.pdf", "https://data.bis.org/help/legal", "https://data.bis.org/topics/CPI", "http://www.pbc.gov.cn/en/3688110/3688172/index.html", "http://www.pbc.gov.cn/zhengcehuobisi/125207/125213/125440/125838/125888/2943018/index.html", "http://www.pbc.gov.cn/zhengcehuobisi/125207/125213/125440/125835/index.html", "http://www.pbc.gov.cn/zhengcehuobisi/125207/125213/125440/3876551/index.html", "https://www.chinamoney.com.cn/english/bmklpr/", "https://www.stats.gov.cn/english/PressRelease/", "https://www.federalreserve.gov/releases/h10/hist/dat00_ch.htm"):
    b = pegar(u); t = re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>|\s+", " ", (b or b"").decode("utf-8", "replace"), flags=re.S); print("   ", re.sub(r" +", " ", t)[:1500] if not (b or b"").startswith(b"%PDF") else "PDF")
