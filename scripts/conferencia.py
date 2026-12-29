import base64, datetime as dt, html, json, os, re, sys, time, urllib.request, zlib
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import aceite, fontes, coletar_mercados as col
AGORA = dt.datetime.now(dt.timezone.utc); HOJE = AGORA.date(); CAT = col.carregar_catalogo(); PUB = json.load(open("_dados/mercados.json", encoding="utf-8"))
def pegar(u, t=60):
    for i in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) market-lab"}), timeout=t) as r: return r.read()
        except Exception as e: err = e; time.sleep(1)
    print("ERRO", repr(err), u[:190]); return b""
limpo = lambda b: re.sub(r"\s+", " ", html.unescape(re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", " ", b.decode("utf-8", "replace"), flags=re.S)))
a = time.time(); novo = col.coletar(CAT, col.baixar, PUB, AGORA, 0.4); print("COLETA", round(time.time() - a, 1), "s")
print("ACEITE", aceite.isolar_opcionais(novo, CAT, HOJE), aceite.validar(novo, CAT, HOJE, PUB)); print("STATUS", {i: (b["status"], b.get("motivo")) for i, b in novo["series"].items() if b["status"] != "ok"}, len(novo["series"]))
for i in ("juros_cn_1a", "infl_cn_12m", "fx_usdcny"): b = novo["series"][i]; print("SERIE", i, b["status"], b["fonte"], len(b["pontos"]), b["pontos"][0], b["pontos"][-1], b.get("motivo"))
j = novo["series"]["juros_cn_1a"]["pontos"]; j = [q for k, q in enumerate(j) if not k or q[1] != j[k - 1][1]]; print("MUDANCAS", len(j), j)
nivel = lambda d: [v for a, v in j if a <= d][-1]
t = limpo(pegar("http://www.pbc.gov.cn/zhengcehuobisi/125207/125213/125440/125838/125888/2943018/index.html"))
of = {d.replace(".", "-"): float(x if d < "2014.11" else y) for d, y, x in re.findall(r"(\d{4}\.\d\d\.\d\d) (?:\* )?([\d.]+) ([\d.]+)", t)}; print("TABELA PBC x BIS", len([d for d in of if d > "2000"]), [(d, v, of.get(d)) for d, v in j if "2000-01-02" < d < "2015-10" and of.get(d) != v] or "iguais", [d for d in of if d > "2000" and d not in dict(j)])
B = "http://www.pbc.gov.cn"; base = "/zhengcehuobisi/125207/125213/125440/3876551/"; p0 = pegar(B + base + "index.html").decode("utf-8", "replace"); i = p0.find("下一页"); print("PAG", p0[max(0, i - 500):i + 400].replace("\n", " "))
m = re.search(r'tagname="([^"]+)"[^>]*>\s*下一页', p0) or re.search(r'(/[^"\']*?\d+-2\.html|/[^"\']*index2\.html)', p0); print("PROXIMA", m and m[1]); L = {}
def anota(h):
    for u, tt in re.findall(r'<a href="([^"]+)"[^>]*>([^<]*贷款市场报价利率[^<]*公告[^<]*)</a>', h):
        q = re.search(r"(\d{4})年(\d+)月(\d+)日", tt)
        if q: L[f"{q[1]}-{int(q[2]):02d}-{int(q[3]):02d}"] = u
anota(p0)
for k in range(2, 6):
    if m: anota(pegar(B + re.sub(r"2(\.html)$", rf"{k}\1", m[1])).decode("utf-8", "replace"))
print("ANUNCIOS", len(L), min(L), max(L)); S = {}
for d in sorted(L):
    x = limpo(pegar(L[d] if L[d].startswith("http") else B + L[d])); q = re.search(r"1年期LPR为\s*([\d.]+)\s*%", x); S[d] = float(q[1]) if q else None
s = sorted(S.items()); print("LPR", len(s), "sem leitura", [d for d, v in s if v is None], "mudanças", [q for k, q in enumerate(s) if not k or q[1] != s[k - 1][1]]); print("LPR x BIS", [(d, v, nivel(d)) for d, v in s if v is not None and nivel(d) != v] or "iguais")
print("P20151024", limpo(pegar("http://www.pbc.gov.cn/zhengcehuobisi/125207/125213/125440/125835/index.html"))[600:900]); h = pegar("http://www.pbc.gov.cn/zhengcehuobisi/125207/125213/125440/125835/index.html").decode("utf-8", "replace")
for u, tt in re.findall(r'<a href="([^"]+)"[^>]*>([^<]*(?:下调存贷款基准利率并降低存款准备金率|上调金融机构人民币存贷款基准利率)[^<]*)</a>', h)[:7]: x = limpo(pegar(B + u)); q = re.search(r"(?:自|决定)[^。]{0,300}。", x[x.find("文章来源"):]); print("DECISAO", tt, re.search(r"文章来源[：:]\s*([\d :-]+)", x) and re.search(r"文章来源[：:]\s*([\d :-]+)", x)[1], q and q[0][:260])
b64 = base64.b64encode(zlib.compress(json.dumps(novo, ensure_ascii=False, separators=(",", ":")).encode(), 9)).decode()
for i in range(0, len(b64), 3000): print("DADOS|" + b64[i:i + 3000])
