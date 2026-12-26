"""Conferência temporária (só leitura): fontes para o juro básico e a inflação do Japão. Não vai para o main."""
import csv, io, json, re, time, urllib.parse, urllib.request, zipfile, datetime as dt
UA = {"User-Agent": "market-lab (github.com/nilsonjacobcosta/market-lab)", "Accept-Encoding": "identity"}
def pegar(u, h={}, t=90):
    a = time.time()
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={**UA, **h}), timeout=t) as r:
            b = r.read(); print(f"OK {r.status} {len(b)} bytes {time.time()-a:.1f}s {r.headers.get('Content-Type')} mod={r.headers.get('Last-Modified')} | {u[:170]}"); return b
    except Exception as e:
        c = e.read()[:300] if hasattr(e, "read") else b""; print(f"ERRO {e!r} {c!r} {time.time()-a:.1f}s | {u[:170]}"); return None
def bis(nome, filtro):
    b = pegar(f"https://data.bis.org/static/bulk/{nome}_csv_flat.zip")
    if not b: return []
    z = zipfile.ZipFile(io.BytesIO(b)); n = z.namelist()[0]; print("  dentro:", n, z.getinfo(n).file_size)
    L = csv.DictReader(io.TextIOWrapper(z.open(n), encoding="utf-8")); print("  colunas:", L.fieldnames); return [l for l in L if filtro(l)]
r = bis("WS_CBPOL", lambda l: any(str(v).startswith("JP") for k, v in l.items() if k.startswith("REF_AREA")))
if r:
    f = next(k for k in r[0] if k.startswith("FREQ")); tp = next(k for k in r[0] if k.startswith("TIME_PERIOD")); ov = next(k for k in r[0] if k.startswith("OBS_VALUE"))
    print("  meta:", {k: v[:500] for k, v in r[0].items() if v and k not in (tp, ov)})
    for fr in ("D", "M"):
        s = sorted((l[tp], l[ov]) for l in r if l[f].startswith(fr)); print("  freq", fr, len(s), s[0], s[-1])
        ant = None; tr = []
        for d, v in s:
            if d < "1998-01": continue
            if v != ant: tr.append((d, v))
            ant = v
        print("   mudanças desde 1998:", len(tr)); print("   ", tr[:140])
    print("  status diferentes:", {l.get(next((k for k in l if k.startswith("OBS_STATUS")), ""), "") for l in r})
c = bis("WS_LONG_CPI", lambda l: any(str(v).startswith("JP") for k, v in l.items() if k.startswith("REF_AREA")))
if c:
    f = next(k for k in c[0] if k.startswith("FREQ")); un = next(k for k in c[0] if k.startswith("UNIT_MEASURE")); tp = next(k for k in c[0] if k.startswith("TIME_PERIOD")); ov = next(k for k in c[0] if k.startswith("OBS_VALUE"))
    print("  meta:", {k: v[:400] for k, v in c[0].items() if v})
    for fr in ("M", "A"):
        for u in sorted({l[un] for l in c}):
            s = sorted((l[tp], l[ov]) for l in c if l[f].startswith(fr) and l[un] == u); print("  ", fr, u, len(s), s[0] if s else "", s[-6:])
for u in ("https://stats.bis.org/api/v2/data/dataflow/BIS/WS_CBPOL/1.0/D.JP?startPeriod=1999-01-01&format=csv", "https://stats.bis.org/api/v1/data/WS_CBPOL/D.JP/all?startPeriod=1999-01-01&detail=dataonly&format=csv", "https://stats.bis.org/api/v1/data/WS_LONG_CPI/M.JP.771/all?startPeriod=2000-01&format=csv", "https://stats.bis.org/api/v2/data/dataflow/BIS/WS_LONG_CPI/1.0/M.JP.771?startPeriod=2000-01&format=csv"):
    b = pegar(u, {"Accept": "application/vnd.sdmx.data+csv;version=1.0.0"}); print("   ", (b or b"")[:260], (b or b"")[-160:]); time.sleep(1)
D = "https://dashboard.e-stat.go.jp/api/1.0/Json/"
b = pegar(D + "getIndicatorInfo?Lang=EN&SearchIndicatorWord=" + urllib.parse.quote("Consumer Price Index"))
if b:
    j = json.loads(b); print("  chaves:", list(j), str(j)[:700])
    def anda(x, out):
        if isinstance(x, dict):
            if any(k.lower().endswith("indicatorcode") or k == "@code" for k in x): out.append(x)
            for v in x.values(): anda(v, out)
        elif isinstance(x, list):
            for v in x: anda(v, out)
        return out
    vistos = set()
    for x in anda(j, []):
        t = json.dumps(x, ensure_ascii=False)
        if re.search(r"all items|Consumer Price Index", t, re.I) and t[:200] not in vistos: vistos.add(t[:200]); print("   IND", t[:420])
        if len(vistos) > 40: break
for u in ("https://www.stat-search.boj.or.jp/api/v1/getMetadata?format=json&lang=en&db=FM01", "https://www.stat-search.boj.or.jp/api/v1/getDataCode?format=json&lang=en&db=FM01&code=STRDCLUCON&startDate=202601&endDate=202612"):
    b = pegar(u); print("   ", (b or b"")[:900], "...", (b or b"")[-500:])
