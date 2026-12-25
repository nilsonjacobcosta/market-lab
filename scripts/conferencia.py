"""Conferência temporária (só leitura): que bolsas, juros, inflações e índices de estresse têm dado gratuito, e desde quando. Não vai para o main."""
import base64, csv, datetime as dt, io, json, os, sys, time, urllib.parse, zlib
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import coletar_mercados as col
import fontes

BOLSAS = {
 "Américas": [("^GSPC", "EUA"), ("^GSPTSE", "Canadá"), ("^MXX", "México"), ("^BVSP", "Brasil"), ("^MERV", "Argentina"), ("^SPIPSA", "Chile"), ("^IPSA", "Chile (outro código)"),
              ("^SPBLPGPT", "Peru"), ("ICOLCAP.CL", "Colômbia (fundo)")],
 "Europa": [("^STOXX50E", "Zona do euro"), ("^FTSE", "Reino Unido"), ("^GDAXI", "Alemanha"), ("^FCHI", "França"), ("^IBEX", "Espanha"), ("FTSEMIB.MI", "Itália"), ("^SSMI", "Suíça"),
            ("^AEX", "Holanda"), ("^OMX", "Suécia"), ("PSI20.LS", "Portugal"), ("^ATX", "Áustria"), ("WIG20.WA", "Polônia"), ("GD.AT", "Grécia"), ("IMOEX.ME", "Rússia (rublos)"),
            ("RTSI.ME", "Rússia (RTS, dólares)"), ("^OMXIPI", "Islândia"), ("^OMXI15", "Islândia (outro código)")],
 "Ásia-Pacífico": [("^N225", "Japão"), ("000001.SS", "China"), ("^HSI", "Hong Kong"), ("^BSESN", "Índia"), ("^NSEI", "Índia (Nifty)"), ("^KS11", "Coreia do Sul"), ("^TWII", "Taiwan"),
                   ("^STI", "Singapura"), ("^JKSE", "Indonésia"), ("^KLSE", "Malásia"), ("^SET.BK", "Tailândia"), ("PSEI.PS", "Filipinas"), ("^VNINDEX.VN", "Vietnã"), ("^AXJO", "Austrália"),
                   ("^NZ50", "Nova Zelândia")],
 "Oriente Médio e África": [("DFMGI.AE", "Dubai"), ("^DFMGI", "Dubai (outro código)"), ("FADGI.FGI", "Abu Dhabi"), ("^TASI.SR", "Arábia Saudita"), ("^TA125.TA", "Israel"), ("XU100.IS", "Turquia"),
                            ("^J203.JO", "África do Sul"), ("^CASE30", "Egito"), ("UAE", "Emirados (fundo nos EUA)"), ("KSA", "Arábia Saudita (fundo nos EUA)"), ("QAT", "Catar (fundo nos EUA)")],
 "Mundo": [("ACWI", "Mundo (fundo nos EUA)"), ("EEM", "Emergentes (fundo nos EUA)")],
}
agora = int(time.time()); D = dt.date.fromisoformat
sig = lambda v: float(f"{v:.5g}")
saida = {"bolsas": {}, "falhas": {}, "tabelas": {}}

for regiao, lista in BOLSAS.items():
    for codigo, nome in lista:
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(codigo)}?period1=946684800&period2={agora}&interval=1d"
        try:
            texto = col.baixar(url); meta = json.loads(texto)["chart"]["result"][0]["meta"]
            p = sorted(fontes.ler_yahoo(texto, "1d"))
            buracos = sorted(((D(b[0]) - D(a[0])).days, a[0], b[0]) for a, b in zip(p, p[1:]))[-3:]
            semanal = {}
            for d, v in p:
                x = D(d); semanal[(x + dt.timedelta(days=(4 - x.weekday()) % 7 if x.weekday() < 5 else 4 - x.weekday())).isoformat()] = v
            saida["bolsas"][codigo] = {"nome": nome, "regiao": regiao, "moeda": meta.get("currency"), "nome_yahoo": meta.get("longName") or meta.get("shortName"), "n": len(p),
                                       "ini": p[0], "fim": p[-1], "buracos": buracos, "semanal": [[d, sig(v)] for d, v in sorted(semanal.items())],
                                       "diario_2008": [[d, sig(v)] for d, v in p if "2007-01-01" <= d <= "2008-09-30"]}
        except Exception as e:
            saida["falhas"][codigo] = f"{nome}: {type(e).__name__}: {str(e)[:120]}"
        time.sleep(0.5)

def tabela(nome, urls, resumir):
    for url in urls:
        try:
            saida["tabelas"][nome] = {"url": url, "dado": resumir(col.baixar(url))}
            return
        except Exception as e:
            saida["falhas"][f"{nome} {url[:90]}"] = f"{type(e).__name__}: {str(e)[:160]}"

def ofr(t):
    l = list(csv.DictReader(io.StringIO(t))); semanas = {}
    for r in l:
        x = D(r["Date"][:10]); semanas[(x + dt.timedelta(days=4 - x.weekday())).isoformat()] = r
    return {"colunas": list(l[0]), "n": len(l), "ini": l[0]["Date"], "fim": l[-1]["Date"], "semanal": [[d, *[r[c] for c in l[0] if c != "Date"]] for d, r in sorted(semanas.items())]}

def sdmx(area, valor="OBS_VALUE", guardar=()):
    def f(t):
        r, total = {}, 0
        for x in csv.DictReader(io.StringIO(t)):
            total += 1; a, d, v = x[area], x["TIME_PERIOD"], x[valor]
            if v in ("", "NaN"): continue
            y = r.setdefault(a, {"n": 0, "ini": d, "fim": d, "ultimo": v, "pontos": {}}); y["n"] += 1
            if d <= y["ini"]: y["ini"] = d
            if d >= y["fim"]: y["fim"], y["ultimo"] = d, v
            if a in guardar:
                k = d if len(d) < 10 else (D(d) + dt.timedelta(days=4 - D(d).weekday())).isoformat()
                y["pontos"][k] = v
        if not r: raise ValueError(f"sem linhas úteis ({total}): {t[:120]!r}")
        for y in r.values(): y["pontos"] = sorted(y["pontos"].items())
        return r
    return f

tabela("OFR FSI", ["https://www.financialresearch.gov/financial-stress-index/data/fsi.csv"], ofr)
tabela("CISS (BCE)", ["https://data-api.ecb.europa.eu/service/data/CISS/D..Z0Z.4F.EC.SS_CIN.IDX?format=csvdata&startPeriod=2000-01-01"], sdmx("REF_AREA", guardar=("U2", "US", "GB", "CN")))
tabela("BIS juros", ["https://stats.bis.org/api/v1/data/WS_CBPOL/M./all?format=csv", "https://stats.bis.org/api/v2/data/dataflow/BIS/WS_CBPOL/1.0/M.*?format=csv", "https://stats.bis.org/api/v1/data/WS_CBPOL_M/M./all?format=csv"], sdmx("REF_AREA"))
tabela("BIS inflação 12m", ["https://stats.bis.org/api/v1/data/WS_LONG_CPI/M..771/all?format=csv", "https://stats.bis.org/api/v2/data/dataflow/BIS/WS_LONG_CPI/1.0/M.*.771?format=csv"], sdmx("REF_AREA"))
tabela("BIS câmbio efetivo", ["https://stats.bis.org/api/v1/data/WS_EER/M.N.B./all?format=csv", "https://stats.bis.org/api/v2/data/dataflow/BIS/WS_EER/1.0/M.N.B.*?format=csv"], sdmx("REF_AREA"))
print("FALHAS", json.dumps(saida["falhas"], ensure_ascii=False))
b = base64.b64encode(zlib.compress(json.dumps(saida, ensure_ascii=False, separators=(",", ":")).encode(), 9)).decode()
print("TAMANHO", len(b))
for i in range(0, len(b), 3000):
    print("DADOS|" + b[i:i + 3000])
print("FIM")
