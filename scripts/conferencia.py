"""Conferência temporária (só leitura). Não vai para o main."""
import sys, json, time, zlib, base64, csv, io, urllib.parse, datetime as dt, collections, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import coletar_mercados as col


def aviso(titulo, texto):
    print(f"::notice title={titulo}::{texto}")


def pacote(titulo, texto):
    b = base64.b64encode(zlib.compress(texto.encode(), 9)).decode()
    partes = [b[i:i + 3900] for i in range(0, len(b), 3900)]
    for i, p in enumerate(partes, 1):
        aviso(f"{titulo} {i}/{len(partes)}", p)


def focus():
    base = "https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?"
    m, n = {}, {}
    for a in range(2000, dt.date.today().year + 1, 5):
        q = {"$filter": f"Indicador eq 'Selic' and baseCalculo eq 0 and Data ge '{a}-01-01' and Data le '{a + 4}-12-31'",
             "$select": "Data,DataReferencia,Mediana,numeroRespondentes", "$format": "json"}
        for r in json.loads(col.baixar(base + "&".join(k + "=" + urllib.parse.quote(v, safe="',") for k, v in q.items())))["value"]:
            m.setdefault((r["Data"], int(r["DataReferencia"])), []).append(r["Mediana"])
            n[r["Data"]] = max(n.get(r["Data"], 0), r["numeroRespondentes"] or 0)
    rep = {k: v for k, v in m.items() if len(v) > 1}
    aviso("focus resumo", f"{len(m)} pares dia e ano; repetidos {len(rep)}: {list(rep.items())[:5]}")
    linhas = []
    for d in sorted({k[0] for k in m}):
        y = int(d[:4])
        linhas.append(d + " " + " ".join("-" if (d, y + i) not in m else f"{m[(d, y + i)][-1]:g}" for i in range(3)))
    pacote("focus diario", "\n".join(linhas))


def tesouro():
    url = ("https://www.tesourotransparente.gov.br/ckan/dataset/df56aa42-484a-4a59-8184-7676580c81e3/resource/"
           "796d2059-14e9-44e3-80c9-2d9e30b405c1/download/precotaxatesourodireto.csv")
    t = time.time()
    try:
        bruto = col.baixar_url(url, 2, 120, None, {"User-Agent": col.UA, "Accept": "*/*"})
    except Exception as e:
        aviso("tesouro falhou", f"{type(e).__name__}: {e}")
        return
    texto = bruto.decode("latin-1")
    linhas = texto.splitlines()
    aviso("tesouro arquivo", f"{len(bruto)} bytes em {time.time() - t:.1f}s; {len(linhas)} linhas; {linhas[0]} || {linhas[1]} || {linhas[-1]}")
    r = list(csv.DictReader(io.StringIO(texto), delimiter=";"))
    c = collections.Counter(x["Tipo Titulo"] for x in r)
    aviso("tesouro tipos", str(dict(c)))
    iso = lambda s: "-".join(reversed(s.split("/")))
    pre = [(iso(x["Data Base"]), iso(x["Data Vencimento"]), x["Taxa Compra Manha"], x["Taxa Venda Manha"]) for x in r if x["Tipo Titulo"] == "Tesouro Prefixado"]
    dias = sorted({p[0] for p in pre})
    aviso("prefixado datas", f"{len(pre)} linhas, {len(dias)} dias, de {dias[0]} a {dias[-1]}; por ano {dict(collections.Counter(d[:4] for d in dias))}")
    # último dia de cada semana, com todos os vencimentos e as duas taxas
    semanas = {}
    for d in dias:
        semanas[dt.date.fromisoformat(d).isocalendar()[:2]] = d
    por = collections.defaultdict(list)
    for d, v, a, b in pre:
        por[d].append((v, a, b))
    pacote("prefixado semanal", "\n".join(d + "|" + "|".join(f"{v} {a} {b}" for v, a, b in sorted(por[d])) for d in sorted(semanas.values())))


def licencas():
    for nome, url in (("bcb expectativas", "https://dadosabertos.bcb.gov.br/api/3/action/package_show?id=expectativas-mercado"),
                      ("tesouro direto", "https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show?id=taxas-dos-titulos-ofertados-pelo-tesouro-direto")):
        try:
            p = json.loads(col.baixar(url))["result"]
            aviso("licenca " + nome, json.dumps({k: p.get(k) for k in ("title", "license_id", "license_title", "license_url", "metadata_modified", "notes")}, ensure_ascii=False).replace("\n", " ")[:3500])
            aviso("recursos " + nome, "; ".join(f"{r.get('name')} [{r.get('format')}] {r.get('url')}" for r in p["resources"])[:3500])
        except Exception as e:
            aviso("licenca " + nome + " falhou", f"{type(e).__name__}: {e}")
    for s in (7806, 7805, 4390):
        try:
            v = json.loads(col.baixar(f"https://api.bcb.gov.br/dados/serie/bcdata.sgs.{s}/dados/ultimos/3?formato=json"))
            aviso(f"sgs {s}", json.dumps(v))
        except Exception as e:
            aviso(f"sgs {s} falhou", f"{type(e).__name__}: {e}")


globals()[sys.argv[1]]()
