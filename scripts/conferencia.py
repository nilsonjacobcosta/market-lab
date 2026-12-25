"""Conferência temporária (só leitura). Não vai para o main."""
import sys, json, time, zlib, base64, datetime as dt, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import coletar_mercados as col


def aviso(titulo, texto, nivel="notice"):
    print(f"::{nivel} title={titulo}::{texto}")


try:
    serie = next(s for s in col.carregar_catalogo() if s["id"] == "juros_br_focus")
    chamadas = []

    def buscar(url):
        t = time.time(); r = col.baixar(url); chamadas.append(f"{len(r) // 1000} KB em {time.time() - t:.1f}s"); return r
    hoje = dt.datetime.now(dt.timezone.utc).date()
    p = col.coletar_serie(serie, buscar, hoje, 0.4)
    aviso("coleta", f"{hoje}: {len(p)} pontos, {p[0]} a {p[-1]}; chamadas: {'; '.join(chamadas)}")
    b = base64.b64encode(zlib.compress(json.dumps(p).encode(), 9)).decode()
    partes = [b[i:i + 3900] for i in range(0, len(b), 3900)]
    for i, x in enumerate(partes, 1):
        aviso(f"pontos {i}/{len(partes)}", x)
except Exception as e:
    aviso("falhou", f"{type(e).__name__}: {e}", "error")
