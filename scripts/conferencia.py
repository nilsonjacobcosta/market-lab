"""Conferência temporária (só leitura): LPR por ano, H.10 no endereço do coletor, termos da OCDE. Não vai para o main."""
import html, json, re, sys, os, urllib.request, datetime as dt
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import fontes, coletar_mercados as col
def pegar(u, t=60):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) market-lab"}), timeout=t) as r: b = r.read(); print("OK", r.status, len(b), r.geturl()[:190]); return b
    except Exception as e: print("ERRO", repr(e), u[:190]); return b""
limpo = lambda b: re.sub(r"\s+", " ", html.unescape(re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", " ", b.decode("utf-8", "replace"), flags=re.S)))
bis = fontes.ler_bis(col.baixar("https://data.bis.org/static/bulk/WS_CBPOL_csv_flat.zip"), "D.CN"); nivel = lambda d: [v for a, v in bis if a <= d][-1]
S = {}
for a in range(2019, 2027):
    b = pegar(f"https://www.chinamoney.com.cn/ags/ms/cm-u-bk-currency/LprHis?lang=EN&startDate={a}-01-01&endDate={a}-12-31")
    for x in json.loads(b or b'{"records":[]}')["records"]: S[dt.datetime.strptime(x["showDateEN"], "%d %b %Y").date().isoformat()] = float(x["1Y"])
s = sorted(S.items()); print("LPR", len(s), s); print("LPR mudanças", [q for k, q in enumerate(s) if not k or q[1] != s[k - 1][1]]); print("LPR x BIS diferentes:", [(d, v, nivel(d)) for d, v in s if d >= "2019-08-20" and nivel(d) != v])
for r in ("h10", "H10"):
    b = pegar(f"https://www.federalreserve.gov/releases/{r}/data/FRB_{r}_xml.zip")
    if b[:2] == b"PK":
        q = [x for x in fontes.ler_frb(b, "RXI_N.B.CH", 1) if x[0] >= "2000"]; print("H10 lido", len(q), q[0], q[-2:]); D = [dt.date.fromisoformat(x[0]) for x in q]; print("lacunas > 7 dias", [(str(a), str(b)) for a, b in zip(D, D[1:]) if (b - a).days > 7]); print("saltos", [(a, b) for a, b in zip(q, q[1:]) if abs(b[1] / a[1] - 1) > .012])
for u in ("https://www.oecd.org/en/about/terms-conditions.html", "https://www.oecd.org/termsandconditions/", "https://www.federalreserve.gov/disclaimer.htm", "https://www.federalreserve.gov/releases/h10/about.htm", "https://www.stats.gov.cn/english/PressRelease/202608/t20260810_1965018.html", "https://www.stats.gov.cn/english/PressRelease/202508/t20250811_1960656.html"):
    t = limpo(pegar(u)); print("DOC", [t[max(0, m.start() - 350):m.start() + 450] for m in re.finditer(r"CC BY 4\.0|Creative Commons|public domain|noon buying|year on year", t)][:3] or t[:200])
