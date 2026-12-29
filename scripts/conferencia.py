"""Conferência temporária (só leitura): inflação da China em outras fontes oficiais, H.10 em XML, LPR e documentos. Não vai para o main."""
import csv, datetime as dt, html, io, json, re, sys, os, time, urllib.request, zipfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import fontes, coletar_mercados as col
def pegar(u, t=90, h={}):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) market-lab", **h}), timeout=t) as r: b = r.read(); print("OK", r.status, len(b), u[:190]); return b
    except Exception as e: print("ERRO", repr(e), (e.read()[:300] if hasattr(e, "read") else b""), u[:190]); return b""
limpo = lambda b: re.sub(r"\s+", " ", html.unescape(re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", " ", b.decode("utf-8", "replace"), flags=re.S)))
bis = dict(fontes.ler_bis(col.baixar("https://data.bis.org/static/bulk/WS_LONG_CPI_csv_flat.zip"), "M.CN.771"))
oc = {}
for u in ("https://sdmx.oecd.org/public/rest/data/OECD.SDD.TPS,DSD_G20_PRICES@DF_G20_PRICES,1.0/CHN.M.......?startPeriod=2000-01&format=csvfilewithlabels",
          "https://sdmx.oecd.org/public/rest/data/OECD.SDD.TPS,DSD_G20_PRICES@DF_G20_PRICES/CHN.M.N.CPI.PA._T.N.GY?startPeriod=2000-01&format=csvfile",
          "https://sdmx.oecd.org/public/rest/data/OECD.SDD.TPS,DSD_PRICES@DF_PRICES_ALL/CHN.M.N.CPI.PA._T.N.GY?startPeriod=2000-01&format=csvfile"):
    b = pegar(u); L = list(csv.DictReader(io.StringIO(b.decode("utf-8-sig", "replace")))) if b else []
    if L:
        print("  colunas", list(L[0])[:40]); print("  1a", dict(list(L[0].items())[:40])); g = {}
        for x in L: g.setdefault(tuple(x.get(k, "") for k in ("MEASURE", "UNIT_MEASURE", "EXPENDITURE", "TRANSFORMATION", "METHODOLOGY")), {})[x["TIME_PERIOD"]] = x["OBS_VALUE"]
        for k, v in g.items(): s = sorted(v.items()); print("  ", k, len(s), s[:2], s[-3:]); 
        y = [v for k, v in g.items() if "GY" in k and "PA" in k]
        if y and not oc: oc = {d + "-01": float(v) for d, v in y[0].items() if v}
if oc:
    print("OCDE", json.dumps(sorted(oc.items())))
    dif = sorted(((round(bis[d] - v, 2), d, round(bis[d], 2), round(v, 2)) for d, v in oc.items() if d in bis), key=lambda x: -abs(x[0])); print("BIS-OCDE", len(dif), dif[:40], "acima de 0,1:", sum(abs(x[0]) > .1 for x in dif), "desde 2010:", [x for x in dif if x[1] >= "2010" and abs(x[0]) > .1])
# comunicados oficiais do órgão de estatística, um a um
of, B = {}, "https://www.stats.gov.cn/english/PressRelease/"; M = {m: k for k, m in enumerate("January February March April May June July August September October November December".split(), 1)}
for k in range(0, 45):
    h = pegar(B + (f"index_{k}.html" if k else ""), 40).decode("utf-8", "replace")
    if not h: break
    for x, tt in re.findall(r'href="([^"]+)"[^>]*>\s*(?:\d+\.)?\s*([^<]*Consumer Price[^<]*)', h):
        m = re.search(r"(January|February|March|April|May|June|July|August|September|October|November|December),?\s+(\d{4})", tt)
        if m and f"{m[2]}-{M[m[1]]:02d}-01" not in of:
            t = limpo(pegar(x if x.startswith("http") else B + x.lstrip("./"), 40)); v = re.search(r"(?:CPI\)?|consumer price index[^.]{0,40}?)[^.]{0,60}?(increased|decreased|rose|went up|grew|up|declined|dropped|fell|went down)(?: by)? ([\d.]+) ?(?:%|percent)[^.]{0,30}?year[- ]on[- ]year", t, re.I) or re.search(r"(increased|decreased|rose|went up|grew|up|declined|dropped|fell|went down)(?: by)? ([\d.]+) ?(?:%|percent)", t); f = re.search(r"unchanged|remained at the same|flat", t[300:900])
            of[f"{m[2]}-{M[m[1]]:02d}-01"] = (-1 if v and v[1] in ("decreased", "declined", "dropped", "fell", "went down") else 1) * float(v[2]) if v else None; print("  NBS", tt.strip(), of[f"{m[2]}-{M[m[1]]:02d}-01"], t[600:760] if not v else "")
print("NBS", len(of), sorted(of.items())); print("NBS x OCDE x BIS", [(d, v, oc.get(d), round(bis.get(d, 99), 2)) for d, v in sorted(of.items()) if v is None or abs(v - bis.get(d, 99)) > .05 or abs(v - oc.get(d, v)) > .001])
# H.10 em XML, como as outras séries do Federal Reserve
z = pegar("https://www.federalreserve.gov/datadownload/Output.aspx?rel=H10&filetype=zip")
if z[:2] == b"PK":
    Z = zipfile.ZipFile(io.BytesIO(z)); print("H10 zip", [(i.filename, i.file_size) for i in Z.infolist()]); x = Z.read(next(n for n in Z.namelist() if "data" in n.lower())).decode("utf-8", "replace"); print("  CNY:", [x[m.start() - 700:m.start() + 500] for m in re.finditer(r"RXI_N\.B\.CH", x)][:1])
    try: s = fontes.ler_frb(z, "RXI_N.B.CH", "1"); print("  lido", len(s), s[:2], s[-3:])
    except Exception as e: print("  leitor", repr(e))
# LPR
b = pegar("https://www.chinamoney.com.cn/ags/ms/cm-u-bk-currency/LprHis?lang=EN&startDate=2019-08-01&endDate=2026-12-29"); print("LPRHIS", b[:300]); 
try:
    r = json.loads(b)["records"]; s = sorted((x["showDateEN"], x["1Y"]) for x in r); print("LPR oficial", s)
except Exception as e: print(repr(e))
t = limpo(pegar("http://www.pbc.gov.cn/zhengcehuobisi/125207/125213/125440/125838/125888/2943018/index.html")); i = t.find("2012.07.06"); print("PBC cauda", t[i:i + 700])
h = pegar("http://www.pbc.gov.cn/zhengcehuobisi/125207/125213/125431/index.html").decode("utf-8", "replace"); x = re.search(r'href="([^"]+)"[^>]*>[^<]*2026］第13号', h); print("AVISO 13", x and x[1])
if x: u = x[1] if x[1].startswith("http") else "http://www.pbc.gov.cn" + x[1]; t = limpo(pegar(u)); i = t.find("第13号"); print(u, t[i:i + 900])
h = pegar("http://www.pbc.gov.cn/en/3688110/3688172/index.html").decode("utf-8", "replace"); print("EN", [(a, c.strip()) for a, c in re.findall(r'href="([^"]+)"[^>]*>([^<]*(?:vernight|LPR|Loan Prime|everse)[^<]*)<', h)][:12])
for u in ("https://nanjing.pbc.gov.cn/english/130724/2025080815071230234/index.html", "http://www.pbc.gov.cn/en/3688110/3688181/3688255/index.html", "http://www.pbc.gov.cn/en/3688229/3688335/3730276/index.html"):
    t = limpo(pegar(u)); print("DOC", [t[max(0, m.start() - 300):m.start() + 300] for m in re.finditer(r"8\.3 yuan|8\.28|pegged", t)][:3])
