"""Conferência temporária (só leitura). Não vai para o main."""
import sys, json, re, zlib, base64, csv, io, html, datetime as dt, collections, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import coletar_mercados as col


def aviso(titulo, texto, nivel="notice"):
    print(f"::{nivel} title={titulo}::{texto}")


def pacote(titulo, texto):
    b = base64.b64encode(zlib.compress(texto.encode(), 9)).decode()
    partes = [b[i:i + 3900] for i in range(0, len(b), 3900)]
    for i, p in enumerate(partes, 1):
        aviso(f"{titulo} {i}/{len(partes)}", p, "notice" if i <= 8 else "warning")


def documentacao():
    for nome, url in (("doc", "https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/documentacao"),
                      ("historico", "https://www.bcb.gov.br/conteudo/dadosabertos/BCBDeinf/historicos_alteracoes_api_conjuntos_dados_abertos/historico_alteracoes_expectativas.csv")):
        try:
            b = col.baixar_url(url, 2, 60, None, {"User-Agent": col.UA, "Accept": "*/*"})
            t = b.decode("utf-8", "replace")
            if "\ufffd" in t:
                t = b.decode("latin-1")
            if nome == "doc":
                t = re.sub(r"(?is)<(script|style).*?</\1>", " ", t)
                t = re.sub(r"[ \t]+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t)))
                t = re.sub(r"\s*\n\s*", "\n", t)
            pacote("texto " + nome, t[:60000])
        except Exception as e:
            aviso(nome + " falhou", f"{type(e).__name__}: {e}")


def tesouro():
    url = ("https://www.tesourotransparente.gov.br/ckan/dataset/df56aa42-484a-4a59-8184-7676580c81e3/resource/"
           "796d2059-14e9-44e3-80c9-2d9e30b405c1/download/precotaxatesourodireto.csv")
    r = csv.DictReader(io.StringIO(col.baixar_url(url, 2, 120, None, {"User-Agent": col.UA, "Accept": "*/*"}).decode("latin-1")), delimiter=";")
    data = lambda s: dt.date(*map(int, reversed(s.split("/"))))
    por = collections.defaultdict(list)
    for x in r:
        if x["Tipo Titulo"] == "Tesouro Prefixado":
            t = [float(x[c].replace(",", ".")) for c in ("Taxa Venda Manha", "Taxa Compra Manha") if x.get(c) not in (None, "", "0,00", "0")]
            if t:
                por[data(x["Data Base"])].append((data(x["Data Vencimento"]), t[0]))
    sem = {}
    for d in sorted(por):
        sem[d.isocalendar()[:2]] = d
    linhas = []
    for d in sorted(sem.values()):
        alvo = d + dt.timedelta(days=730)
        l = sorted(por[d]); a = [x for x in l if x[0] <= alvo]; b = [x for x in l if x[0] > alvo]
        if a and b:
            (va, ta), (vb, tb) = a[-1], b[0]
            t = ta + (tb - ta) * (alvo - va).days / (vb - va).days
            linhas.append(f"{d} {t:.3f} {(va - d).days} {(vb - d).days}")
        else:
            linhas.append(f"{d} - {(l[0][0] - d).days} {(l[-1][0] - d).days}")
    pacote("prefixado dois", "\n".join(linhas))


try:
    globals()[sys.argv[1]]()
except Exception as e:
    import traceback
    aviso("falhou", traceback.format_exc()[-1500:].replace("\n", " / "), "warning")
