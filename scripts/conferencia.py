"""Conferência temporária (só leitura): formato real das duas respostas do Japão e juro do BIS contra o juro de um dia do Banco do Japão. Não vai para o main."""
import datetime as dt, io, json, os, sys, time, urllib.request, zipfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import aceite, fontes
import coletar_mercados as col
AGORA = dt.datetime.now(dt.timezone.utc); HOJE = AGORA.date(); CAT = [s for s in col.carregar_catalogo() if s["id"] in ("juros_jp_boj", "infl_jp_12m")]
novo = col.coletar(CAT, col.baixar, None, AGORA, 0.4)
for i, b in novo["series"].items(): print("BLOCO", i, b["status"], b["nome"], "|", b["fonte"], "|", len(b["pontos"]), b["pontos"][0], b["pontos"][-1])
bis, estat = CAT if CAT[0]["fonte"] == "bis" else CAT[::-1]
z = zipfile.ZipFile(io.BytesIO(col.baixar(col.enderecos(bis, HOJE)[0]))); print("ZIP", z.namelist())
with z.open(z.namelist()[0]) as f:
    print("CAB", f.readline()); n = 0
    for l in f:
        if b",JP: " in l and (b",D: " in l or b",M: " in l) and (b",2026-12-1" in l or b",2026-12-2" in l or b",2026-11," in l or b",1946-01," in l): print("LIN", l); n += 1
        if n > 9: break
t = col.baixar(col.enderecos(estat, HOJE)[0]); x = json.loads(t)["GET_STATS"]; x["STATISTICAL_DATA"]["DATA_INF"]["DATA_OBJ"] = x["STATISTICAL_DATA"]["DATA_INF"]["DATA_OBJ"][:2]; print("ESTAT", json.dumps(x, ensure_ascii=False)[:2500])
try: print("ESTAT erro", col.baixar(col.enderecos(estat, HOJE)[0].replace("0703010601010030000", "0703010601010039999"))[:600])
except Exception as e: print("ESTAT erro", repr(e))
v = []
for a in range(2000, 2027, 3):
    with urllib.request.urlopen(urllib.request.Request(f"https://www.stat-search.boj.or.jp/api/v1/getDataCode?format=json&lang=en&db=FM01&code=STRDCLUCON&startDate={a}01&endDate={min(a+2,2026)}12", headers={"User-Agent": col.UA}), timeout=60) as r: x = json.loads(r.read())
    r = x["RESULTSET"][0]["VALUES"]; v += [(f"{str(d)[:4]}-{str(d)[4:6]}-{str(d)[6:]}", float(q)) for d, q in zip(r["SURVEY_DATES"], r["VALUES"]) if q is not None]; time.sleep(.5)
p = col.ler(bis, col.baixar(col.enderecos(bis, HOJE)[0])); m = [q for k, q in enumerate(p) if q[0] >= "2000" and (q[0] == "2000-01-01" or q[1] != p[k - 1][1])] + [("9999", None)]
print("CALL", len(v), v[0], v[-1])
for (a, j), (b, _) in zip(m, m[1:]):
    k = [q for d, q in v if a <= d < b]; antes = [q for d, q in v if d < a][-5:]; depois = [q for d, q in v if d >= a][:5]
    print("NIVEL", a, j, "| dias", len(k), "| média do juro de um dia", round(sum(k) / len(k), 3) if k else None, "min/max", (min(k), max(k)) if k else None, "| 5 dias antes", antes, "| 5 primeiros", depois)
