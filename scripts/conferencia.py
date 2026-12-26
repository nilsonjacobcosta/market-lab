"""Conferência temporária (só leitura): inflação oficial do Japão, lacunas do juro no BIS e juro efetivo do Banco do Japão. Não vai para o main."""
import csv, io, json, time, urllib.parse, urllib.request, zipfile, datetime as dt, statistics as st
UA = {"User-Agent": "market-lab (github.com/nilsonjacobcosta/market-lab)"}; D = dt.date.fromisoformat
def pegar(u, t=90):
    a = time.time()
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t) as r: b = r.read()
    print(f"OK {len(b)} bytes {time.time()-a:.1f}s | {u[:200]}"); return b
B = "https://dashboard.e-stat.go.jp/api/1.0/Json/"
j = json.loads(pegar(B + "getIndicatorInfo?Lang=EN&SearchIndicatorWord=" + urllib.parse.quote("Consumer Price Index")))
cs = j["GET_META_INDICATOR_INF"]["METADATA_INF"]["CLASS_INF"]["CLASS_OBJ"]; anos = []
for c in cs:
    n = c["@name"]
    if "previous year" in n and "(All items)" in n:
        print("IND", c["@code"], n, json.dumps(c["CLASS"], ensure_ascii=False)[:900]); anos.append(c["@code"])
    if "2025 base" in n: print("  2025:", c["@code"], n)
serie = {}
for cod in anos:
    try:
        b = pegar(f"{B}getData?Lang=EN&IndicatorCode={cod}&RegionCode=00000"); x = json.loads(b); print("  ", b[:1100].decode("utf-8", "replace"))
        obs = []
        def anda(o):
            if isinstance(o, dict):
                if "@time" in o and "$" in o: obs.append(o)
                for v in o.values(): anda(v)
            elif isinstance(o, list):
                for v in o: anda(v)
        anda(x); ex = [k for k in (obs[0] if obs else {})]; print("   obs", len(obs), ex, obs[:1], obs[-1:])
        s = {o["@time"]: o["$"] for o in obs if o["@time"][4:6].isdigit() and o["@time"][6:] == "00"}; serie[cod] = s; k = sorted(s); print("   meses", len(k), k[:1], k[-1:], [(q, s[q]) for q in k[-14:]])
    except Exception as e: print("ERRO", cod, repr(e))
# compara as bases nos meses em comum
ks = list(serie)
for a, b in zip(ks, ks[1:]):
    c = [m for m in serie[a] if m in serie[b] and m >= "20000100"]; d = [(m, serie[a][m], serie[b][m]) for m in c if serie[a][m] != serie[b][m]]; print("BASES", a, b, "comuns", len(c), "diferentes", len(d), d[:6], d[-4:])
# BIS: leitura em fluxo por linha, com tempo
t0 = time.time(); z = zipfile.ZipFile(io.BytesIO(pegar("https://data.bis.org/static/bulk/WS_CBPOL_csv_flat.zip"))); l = []
with z.open(z.namelist()[0]) as f:
    cab = next(f)
    for lin in f:
        if b",D: Daily,JP: Japan," in lin: l.append(lin)
L = list(csv.DictReader(io.StringIO((cab + b"".join(l)).decode("utf-8")))); s = sorted((x["TIME_PERIOD:Time period or range"], x["OBS_VALUE:Observation Value"]) for x in L); print("BIS em fluxo:", len(s), f"{time.time()-t0:.1f}s")
ant = None
for d, v in s:
    if d >= "1998-12-20":
        if ant and (D(d) - D(ant)).days > 5: print("  LACUNA de", ant, "a", d, "valores", dict(s)[ant], v)
        ant = d
print("  2026-09:", [(d, D(d).strftime("%a"), v) for d, v in s if "2026-09-14" <= d <= "2026-09-28"]); print("  2015?:", [x for x in s if x[0].startswith("2015-0")][:3], " fim de semana desde 2020:", sum(D(d).weekday() > 4 for d, _ in s if d >= "2020"))
nan = [x for x in s if x[1].strip().lower() in ("", "nan")]; print("  vazios:", len(nan), nan[:2], nan[-2:])
# Banco do Japão: juro efetivo de um dia
v = []
for a in range(1998, 2027, 3):
    x = json.loads(pegar(f"https://www.stat-search.boj.or.jp/api/v1/getDataCode?format=json&lang=en&db=FM01&code=STRDCLUCON&startDate={a}01&endDate={min(a+2,2026)}12")); r = x["RESULTSET"][0]["VALUES"]; v += [(str(d), q) for d, q in zip(r["SURVEY_DATES"], r["VALUES"]) if q is not None]; time.sleep(.5)
print("CALL", len(v), v[:2], v[-2:])
for a, b in (("19990212", "20000810"), ("20000811", "20010227"), ("20010228", "20010318"), ("20010319", "20060308"), ("20060309", "20060713"), ("20060714", "20070220"), ("20070221", "20081030"), ("20081031", "20081218"), ("20081219", "20101004"), ("20101005", "20130403"), ("20130404", "20160215"), ("20160216", "20160920"), ("20160921", "20240320"), ("20240321", "20240731"), ("20240801", "20250126"), ("20250127", "20251221"), ("20251222", "20260616"), ("20260617", "20260923"), ("20260924", "20261220"), ("20261221", "20261231")):
    q = [y for d, y in v if a <= d <= b]; print("  ", a, b, len(q), "média", round(st.mean(q), 3), "mediana", round(st.median(q), 3), "faixa", min(q), max(q))
