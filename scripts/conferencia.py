"""Conferência temporária (só leitura): coletor de verdade com a China e documentos oficiais. Não vai para o main."""
import base64, datetime as dt, html, json, os, re, sys, time, urllib.request, zlib
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import aceite, fontes
import coletar_mercados as col
AGORA = dt.datetime.now(dt.timezone.utc); HOJE = AGORA.date(); CAT = col.carregar_catalogo(); PUB = json.load(open("_dados/mercados.json", encoding="utf-8"))
def pegar(u, t=60, n=2):
    for i in range(n):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) market-lab"}), timeout=t) as r: return r.read()
        except Exception as e: err = e; time.sleep(2)
    print("ERRO", u, repr(err)); return b""
limpo = lambda b: re.sub(r"\s+", " ", html.unescape(re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", " ", b.decode("utf-8", "replace"), flags=re.S)))
tempos = {}
def buscar(u):
    a = time.time(); r = col.baixar(u); tempos[u[:90]] = (round(time.time() - a, 1), len(r)); return r
a = time.time(); novo = col.coletar(CAT, buscar, PUB, AGORA, 0.4); print("COLETA", round(time.time() - a, 1), "s")
print("ACEITE", aceite.isolar_opcionais(novo, CAT, HOJE), aceite.validar(novo, CAT, HOJE, PUB)); print("STATUS", {i: (b["status"], b.get("motivo")) for i, b in novo["series"].items() if b["status"] != "ok"}, len(novo["series"]))
br = {}
for i in ("juros_cn_1a", "infl_cn_12m", "fx_usdcny"):
    s = next(x for x in CAT if x["id"] == i); b = novo["series"][i]
    if b["status"] != "ok": print("FALHOU", i, b); continue
    br[i] = col.ler(s, buscar(col.enderecos(s, HOJE)[0])); print("SERIE", i, b["fonte"], "| brutos", len(br[i]), br[i][0], br[i][-1], "| pontos", len(b["pontos"]), b["pontos"][0], b["pontos"][-1])
# 1. juro: tabela oficial do banco central até 2015 e cada anúncio da LPR em que houve mudança
j = [q for k, q in enumerate(br["juros_cn_1a"]) if q[0] >= "2000" and (not k or q[1] != br["juros_cn_1a"][k - 1][1])]; print("MUDANCAS", len(j), j)
t = limpo(pegar("http://www.pbc.gov.cn/zhengcehuobisi/125207/125213/125440/125838/125888/2943018/index.html"))
of = {d.replace(".", "-"): float(v) for d, v in re.findall(r"(\d{4}\.\d\d\.\d\d)\s+[\d.]+\s+([\d.]+)", t)}; print("TABELA PBC", len(of), sorted(of.items())); print("ANTES DA TABELA/CAUDA", t[-1500:][:900])
print("JURO ATE 2015 x PBC:", [(d, v, of.get(d)) for d, v in j if d < "2019" and of.get(d) != v] or "iguais", "| na tabela e não no BIS:", [x for x in of.items() if x[0] >= "2000" and x[0] not in dict(j)])
B = "http://www.pbc.gov.cn"; L = {}; base = "/zhengcehuobisi/125207/125213/125440/3876551/"
p0 = pegar(B + base + "index.html").decode("utf-8", "replace"); pags = set(re.findall(r'(?:href|tagname)="([^"]*3876551[^"]*index\d+\.html)"', p0)); print("PAGINAS", pags)
pref = next(iter(pags), "").rsplit("index", 1)[0]
for k in range(1, 6):
    h = p0 if k == 1 else pegar(B + pref + f"index{k}.html").decode("utf-8", "replace")
    for u, tt in re.findall(r'<a href="([^"]+)"[^>]*title="([^"]*贷款市场报价利率[^"]*)"', h) + re.findall(r'<a href="([^"]+)"[^>]*>([^<]*受权公布贷款市场报价利率[^<]*)</a>', h):
        m = re.search(r"(\d{4})年(\d+)月(\d+)日", tt)
        if m: L[f"{m[1]}-{int(m[2]):02d}-{int(m[3]):02d}"] = u
print("LPR anúncios achados", len(L), sorted(L)[:3], sorted(L)[-3:])
seg = {}
for d in sorted(L):
    x = limpo(pegar(L[d] if L[d].startswith("http") else B + L[d])); m = re.search(r"1年期LPR为\s*([\d.]+)\s*%", x); seg[d] = float(m[1]) if m else None
    time.sleep(.2)
s = sorted(seg.items()); print("LPR NIVEIS", s); print("LPR MUDANCAS", [q for k, q in enumerate(s) if not k or q[1] != s[k - 1][1]])
def nivel(d): r = [v for a, v in br["juros_cn_1a"] if a <= d]; return r[-1]
print("LPR x BIS no dia do anúncio:", [(d, v, nivel(d)) for d, v in s if v is not None and nivel(d) != v] or "iguais em todos", len([1 for _, v in s if v is not None]))
# 2. inflação
for u in ("https://www.stats.gov.cn/english/PressRelease/",):
    h = pegar(u).decode("utf-8", "replace"); m = re.findall(r'href="([^"]+)"[^>]*>\s*(?:\d+\.)?\s*(Consumer Price[^<]*)', h); print("NBS", m[:4])
    for x, tt in m[:1]:
        x = x if x.startswith("http") else u + x.lstrip("./"); print("NBS PAGINA", x, limpo(pegar(x))[:2500])
print("INFL", [q for q in novo["series"]["infl_cn_12m"]["pontos"]])
# 3. câmbio: Federal Reserve H.10 contra a série semanal
h = limpo(pegar("https://www.federalreserve.gov/releases/h10/hist/dat00_ch.htm")); M = {x: k for k, x in enumerate("JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(), 1)}
H = {}
for d, m, y, v in re.findall(r"(\d{1,2})-([A-Z]{3})-(\d\d)\s+([\d.]+)", h): H[dt.date(2000 + int(y), M[m], int(d))] = float(v)
print("H10", len(H), min(H), max(H)); dif = []
for d, v in novo["series"]["fx_usdcny"]["pontos"][:-1]:
    a = dt.date.fromisoformat(d); a -= dt.timedelta(days=a.weekday()); c = [H[a + dt.timedelta(days=k)] for k in range(4, -1, -1) if a + dt.timedelta(days=k) in H]
    if c: dif.append((round(100 * (v / c[0] - 1), 3), d, v, c[0]))
dif.sort(key=lambda x: -abs(x[0])); print("FX dif% maiores", dif[:12], "n", len(dif), "acima de 0,5%:", sum(abs(x[0]) > .5 for x in dif))
for a, b in (("2004-10-22", "2007-12-21"), ("2010-10-15", "2011-07-08"), ("2012-06-01", max(H).isoformat())): A, Z = H.get(dt.date.fromisoformat(a)), H.get(dt.date.fromisoformat(b)); print("H10 ciclo", a, b, A, Z, 100 * (Z / A - 1) if A and Z else None)
print("H10 preso", [(str(min(x)), str(max(x)), min(H[d] for d in x), max(H[d] for d in x)) for x in ([d for d in H if d < dt.date(2005, 7, 21)], [d for d in H if dt.date(2008, 8, 1) <= d < dt.date(2010, 6, 19)])])
# 4. bolsa: fechamentos diários do Yahoo nas pontas
r = json.loads(col.baixar(f"https://query1.finance.yahoo.com/v8/finance/chart/000001.SS?period1=946684800&period2={int(time.time())}&interval=1d"))["chart"]["result"][0]; S = {dt.datetime.fromtimestamp(t + 8 * 3600, dt.timezone.utc).date().isoformat(): v for t, v in zip(r["timestamp"], r["indicators"]["quote"][0]["close"]) if v}
def ult(d): k = max(x for x in S if x <= d); return k, round(S[k], 2)
print("SSE", {d: ult(d) for d in ("2004-10-22", "2007-12-21", "2010-10-15", "2011-07-08", "2012-06-01", "2025-12-26")}, "maior", max(S.items(), key=lambda x: x[1]), "ultimo", max(S.items()))
# 5. referências e documentos
for doi in ("10.1257/mac.20150074", "10.1111/jofi.13178", "10.1111/jofi.13312"):
    m = json.loads(pegar("https://api.crossref.org/works/" + doi) or b'{"message":{}}')["message"]; print("CROSSREF", doi, m.get("title"), m.get("container-title"), m.get("volume"), m.get("issue"), m.get("page"), [a.get("family") for a in m.get("author", [])], m.get("published"), m.get("published-print"))
for u in ("https://nanjing.pbc.gov.cn/english/130724/2025080815071230234/index.html", "http://www.pbc.gov.cn/en/3688110/3688181/index.html", "http://www.pbc.gov.cn/zhengcehuobisi/125207/125213/125431/index.html", "https://www.chinamoney.com.cn/english/bmklpr/", "https://english.sse.com.cn/markets/indices/overview/", "https://data.bis.org/topics/CPI/BIS,WS_LONG_CPI,1.0/M.CN.771", "https://data.bis.org/topics/CBPOL/BIS,WS_CBPOL,1.0/D.CN"):
    x = limpo(pegar(u)); k = [m.start() for m in re.finditer(r"8\.28|July 2008|June 19, 2010|20 banks|SSE Composite Index|隔夜|2026-10-30", x)][:8]; print("DOC", u, len(x), [x[max(0, i - 250):i + 350] for i in k[:6]] or x[:300])
print("TEMPOS", sorted(tempos.items(), key=lambda x: -x[1][0])[:4])
b64 = base64.b64encode(zlib.compress(json.dumps(novo, ensure_ascii=False, separators=(",", ":")).encode(), 9)).decode()
for i in range(0, len(b64), 3000): print("DADOS|" + b64[i:i + 3000])
