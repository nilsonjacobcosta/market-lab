"""Conferência temporária (só leitura): as duas séries do Japão pelo coletor de verdade. Não vai para o main."""
import base64, datetime as dt, json, os, sys, time, urllib.request, zlib
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import aceite, fontes
import coletar_mercados as col
AGORA = dt.datetime.now(dt.timezone.utc); HOJE = AGORA.date(); CAT = col.carregar_catalogo(); PUB = json.load(open("_dados/mercados.json", encoding="utf-8"))
tempos = {}
def buscar(u):
    a = time.time(); r = col.baixar(u); tempos[u[:90]] = (round(time.time() - a, 1), len(r)); return r
a = time.time(); novo = col.coletar(CAT, buscar, PUB, AGORA, 0.4); print("COLETA", round(time.time() - a, 1), "s")
print("ACEITE", aceite.isolar_opcionais(novo, CAT, HOJE), aceite.validar(novo, CAT, HOJE, PUB)); print("STATUS", {i: (b["status"], b.get("motivo")) for i, b in novo["series"].items() if b["status"] != "ok"}, len(novo["series"]))
for i in ("juros_jp_boj", "infl_jp_12m"):
    s = next(x for x in CAT if x["id"] == i); u = col.enderecos(s, HOJE)[0]; b = novo["series"][i]; c = buscar(u); a = time.time(); br = col.ler(s, c)
    print("SERIE", i, b["fonte"], "| url", u, "| resposta", len(c), "| leitura", round(time.time() - a, 1), "s | brutos", len(br), br[0], br[-1], "| pontos", len(b["pontos"]), b["pontos"][0], b["pontos"][-1], b["status"])
    if i == "juros_jp_boj":
        m = [q for k, q in enumerate(br) if q[0] >= "2000" and (not k or q[1] != br[k - 1][1])]; print("MUDANCAS brutas", m); p = b["pontos"]; print("MUDANCAS semanais", [q for k, q in enumerate(p) if not k or q[1] != p[k - 1][1]])
        # sem_meta: a fonte não pode ter valor nas épocas preenchidas
        puros = dict(fontes.ler_bis(c, "D.JP")); print("DOCUMENTADOS na fonte:", [(d, puros.get(d)) for d, _ in s["pontos_documentados"]], "dias da fonte nas lacunas:", sum("2000-01-01" <= d < "2000-08-11" or "2001-03-19" <= d < "2006-03-09" or "2013-04-04" <= d < "2016-09-21" for d in puros))
    else: print("AMOSTRA", [q for q in b["pontos"] if q[0][:4] in ("2000", "2009", "2014", "2026")])
for u in (next(s for s in CAT if s["id"] == i)["url_fonte"] for i in ("juros_jp_boj", "infl_jp_12m")):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": col.UA}), timeout=40) as r: t = r.read().decode("utf-8", "replace"); print("PAGINA", r.status, r.geturl(), len(t), t[:120].replace("\n", " "), "| JP" , "Japan" in t)
    except Exception as e: print("PAGINA ERRO", u, repr(e))
print("TEMPOS", sorted(tempos.items(), key=lambda x: -x[1][0])[:5])
b64 = base64.b64encode(zlib.compress(json.dumps(novo, ensure_ascii=False, separators=(",", ":")).encode(), 9)).decode()
for i in range(0, len(b64), 3000): print("DADOS|" + b64[i:i + 3000])
