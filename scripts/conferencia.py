"""Conferência temporária (só leitura): o BIS responde ao GitHub Actions? Juros básicos e inflação por país. Não vai para o main."""
import csv, io, os, sys, time, zipfile, collections
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import coletar_mercados as col
for url in ("https://data.bis.org/static/bulk/WS_CBPOL_csv_flat.zip", "https://data.bis.org/static/bulk/WS_LONG_CPI_csv_flat.zip", "https://data.bis.org/static/bulk/WS_EER_csv_flat.zip",
            "https://stats.bis.org/api/v1/data/WS_CBPOL/M.JP/all?format=csv", "https://stats.bis.org/api/v1/data/WS_CBPOL/M.BR+JP+CN+IN+GB+SA/all?format=csv",
            "https://stats.bis.org/api/v2/data/dataflow/BIS/WS_LONG_CPI/1.0/M.JP.771?format=csv"):
    t0 = time.time()
    try:
        b = col.baixar(url)
        if isinstance(b, bytes):
            z = zipfile.ZipFile(io.BytesIO(b)); n = z.namelist()[0]; linhas = csv.DictReader(io.TextIOWrapper(z.open(n), "utf-8-sig"))
        else:
            linhas = csv.DictReader(io.StringIO(b))
        campos = linhas.fieldnames; area = next(c for c in campos if c.upper().startswith("REF_AREA")); per = next(c for c in campos if c.upper().startswith("TIME_PERIOD")); val = next(c for c in campos if c.upper().startswith("OBS_VALUE"))
        freq = next((c for c in campos if c.upper().startswith("FREQ")), None); uni = next((c for c in campos if c.upper().startswith("UNIT_MEASURE")), None); tipo = next((c for c in campos if c.upper().startswith("EER_TYPE")), None); cesta = next((c for c in campos if c.upper().startswith("EER_BASKET")), None)
        r = {}
        for x in linhas:
            if freq and not x[freq].startswith("M"): continue
            if "LONG_CPI" in url and uni and "771" not in x[uni]: continue
            if tipo and not (x[tipo].startswith("N") and x[cesta].startswith("B")): continue
            if x[val] in ("", "NaN"): continue
            y = r.setdefault(x[area], [x[per], x[per], x[val], 0]); y[3] += 1
            if x[per] < y[0]: y[0] = x[per]
            if x[per] >= y[1]: y[1], y[2] = x[per], x[val]
        print("OK", url, f"{len(b)/1e6:.1f} MB {time.time()-t0:.0f}s campos={campos[:12]}")
        print("AREAS", len(r), " | ".join(f"{a}: {v[0]}→{v[1]} ({v[2]})" for a, v in sorted(r.items())))
    except Exception as e:
        print("FALHOU", url, type(e).__name__, str(e)[:160], f"{time.time()-t0:.0f}s")
    time.sleep(1)
