"""Conferência temporária (só leitura): as 16 bolsas novas pelo coletor de verdade, com barra semanal, comparadas com os fechamentos diários. Não vai para o main."""
import base64, datetime as dt, json, os, sys, time, urllib.parse, zlib
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import aceite
import coletar_mercados as col
import fontes
AGORA = dt.datetime.now(dt.timezone.utc); HOJE = AGORA.date(); D = dt.date.fromisoformat
CAT = col.carregar_catalogo(); NOVAS = [s for s in CAT if s["verificado"] == "PENDENTE"]
PUB = json.load(open("_dados/mercados.json", encoding="utf-8"))
memo = {}
def buscar(u):
    memo[u] = memo[u] if u in memo else col.baixar(u); return memo[u]
novo = col.coletar(CAT, buscar, PUB, AGORA, 0.4)
print("ACEITE", aceite.isolar_opcionais(novo, CAT, HOJE), aceite.validar(novo, CAT, HOJE, PUB))
print("STATUS", {i: b["status"] for i, b in novo["series"].items() if b["status"] != "ok"}, len(novo["series"]))
saida = {}
for s in NOVAS:
    u = next(x for x in memo if urllib.parse.quote(s["codigo"], safe="") in x or urllib.parse.quote(s["codigo"]) in x or s["codigo"] in x)
    meta = json.loads(memo[u])["chart"]["result"][0]["meta"]; b = novo["series"][s["id"]]
    t = col.baixar(f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(s['codigo'])}?period1=946684800&period2={int(time.time())}&interval=1d"); diario = sorted(fontes.ler_yahoo(t, "1d")); time.sleep(.4)
    # fechamento da ultima sessao de cada semana (segunda a domingo) contra a barra semanal
    semana = lambda x: (x - dt.timedelta(days=x.weekday())).isoformat(); porsem = {}
    for d, v in diario: porsem[semana(D(d))] = v
    sab = D(b["pontos"][0][0]).weekday() == 5; dif = []; comuns = 0
    for d, v in b["pontos"][:-1]:
        x = D(d); k = semana(x + dt.timedelta(days=2) if x.weekday() == 5 else x + dt.timedelta(days=1) if x.weekday() == 6 else x)
        if k in porsem: comuns += 1; dif.append((round(100 * (v / porsem[k] - 1), 2), d)) if abs(v / porsem[k] - 1) > .0011 else None
    sem_barra = [k for k in porsem if k not in {semana(D(d) + dt.timedelta(days=2) if D(d).weekday() == 5 else D(d) + dt.timedelta(days=1) if D(d).weekday() == 6 else D(d)) for d, _ in b["pontos"]}]
    print("SERIE", json.dumps({"id": s["id"], "codigo": s["codigo"], "longName": meta.get("longName"), "shortName": meta.get("shortName"), "tipo": meta.get("instrumentType"), "moeda": meta.get("currency"), "fuso": meta.get("exchangeTimezoneName"), "gran": meta.get("dataGranularity"),
        "barras": len(b["pontos"]), "ini": b["pontos"][0][0], "dia_ini": D(b["pontos"][0][0]).strftime("%a"), "ult": b["ultimo_dado"], "ultimo": b["pontos"][-1][1], "status": b["status"], "comuns": comuns, "diferentes": len(dif), "maiores": sorted(dif, key=lambda z: -abs(z[0]))[:4], "semanas_sem_barra": len(sem_barra), "ex": sem_barra[:4]}, ensure_ascii=False))
    saida[s["id"]] = b
b64 = base64.b64encode(zlib.compress(json.dumps(novo, ensure_ascii=False, separators=(",", ":")).encode(), 9)).decode()
for i in range(0, len(b64), 3000): print("DADOS|" + b64[i:i + 3000])
print("FIM", len(b64))
