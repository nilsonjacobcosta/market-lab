"""Conferência temporária (só leitura): o coletor inteiro com as fontes de verdade, sem publicar nada. Não vai para o main."""
import collections, contextlib, datetime as dt, io, json, os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercados"))
import aceite
import coletar_mercados as col

INICIO, AGORA = time.time(), dt.datetime.now(dt.timezone.utc)
HOJE, CAT = AGORA.date(), col.carregar_catalogo()
PUBLICADO = json.load(open(os.environ.get("PUBLICADO", "_dados/mercados.json"), encoding="utf-8"))
CRIPTO = ("cripto_dominancia_btc", "cripto_valor_total")
memo, lidos, ler = {}, {}, col.buscar_pontos


def aviso(titulo, texto, nivel="notice"):
    print(f"::{nivel} title={titulo}::{str(texto)[:3900]}", flush=True)


def buscar(url):  # cada endereço é pedido uma vez só; os outros testes reaproveitam a resposta
    if url not in memo:
        try:
            memo[url] = (True, col.baixar(url))
        except Exception as e:
            memo[url] = (False, e)
    bom, r = memo[url]
    if not bom:
        raise r
    return r


def coletar(antes, fonte=buscar, estrago=None, pausa=0.0):
    def pontos(serie, b, hoje, p=0.0):
        k = json.dumps(serie, sort_keys=True)
        if k not in lidos:
            lidos[k] = ler(serie, b, hoje, p)
        return estrago(serie, sorted(lidos[k])) if estrago else list(lidos[k])
    col.buscar_pontos = pontos
    try:
        with contextlib.redirect_stderr(io.StringIO()):
            d = col.coletar(CAT, fonte, antes, AGORA, pausa)
    finally:
        col.buscar_pontos = ler
    return d, aceite.isolar_opcionais(d, CAT, HOJE), aceite.validar(d, CAT, HOJE, antes)


def absurdo(p):
    i = len(p) // 2
    return p[:i] + [(d, -9e14) for d, _ in p[i:i + 9]] + p[i + 9:]


def vezes(k):
    return lambda p: p[:len(p) - max(1, len(p) // 8)] + [(d, v * k) for d, v in p[len(p) - max(1, len(p) // 8):]]


def buraco(p):
    n = int(len(p) * .045); i = len(p) - 2 * n - 1
    return p[:i] + p[i + n:]


LIMITE = (HOJE - dt.timedelta(days=420)).isoformat()
DEFEITOS = {"cortado": lambda p: p[len(p) // 8:], "parado": lambda p: [x for x in p if x[0] <= LIMITE], "absurdo": absurdo,
            "x1000": vezes(1000), "dividido por 1000": vezes(.001), "ponto solto": lambda p: p[:-1] + [(p[-1][0], p[-1][1] * 1000)], "buraco": buraco}

try:
    novo, avisos, erros = coletar(PUBLICADO, pausa=0.4)
    S, P = novo["series"], PUBLICADO["series"]
    resumo = lambda b: (b["status"], len(b["pontos"]), b["ultimo_dado"])
    mudou = [(i, resumo(P[i]), resumo(S[i])) for i in S if i in P and resumo(P[i]) != resumo(S[i])]
    aviso("1 coleta normal", f"{HOJE}: {dict(collections.Counter(b['status'] for b in S.values()))}; reprovações {erros}; avisos {avisos}; "
          f"não ok: {[(i, b['status'], b.get('motivo')) for i, b in S.items() if b['status'] != 'ok']}; {len(memo)} endereços em {time.time() - INICIO:.0f}s")
    aviso("1b diferenças do publicado", f"{len(mudou)}: {mudou}")

    def sem_paprika(url):
        if "coinpaprika" in url:
            raise OSError("falha simulada")
        return buscar(url)
    fora, av, er = coletar(novo, sem_paprika)
    aviso("2 CoinPaprika fora do ar", f"{[(i, *resumo(fora['series'][i]), 'pontos iguais' if fora['series'][i]['pontos'] == S[i]['pontos'] else 'PONTOS DIFERENTES') for i in CRIPTO]}; reprovações {er}; avisos {av}")

    alvo = [s for s in CAT if s["fonte"] != "derivada" and s.get("coletar") is not False and not s.get("opcional")]
    r = {n: collections.Counter() for n in DEFEITOS}; exemplos, feitos = [], 0
    for nome, f in DEFEITOS.items():
        for s in alvo:
            if time.time() - INICIO > 1500:
                break
            comp = s["componentes"][0]["codigo"] if s["fonte"] == "composta" else None
            est = lambda serie, p: f(p) if serie.get("id") == s["id"] or (comp and serie["codigo"] == comp and not serie.get("id")) else p
            antes = novo
            for vez in ((1, 2) if nome == "cortado" else (1,)):
                d, av, er = coletar(antes, estrago=est)
                presas = [i for i, b in d["series"].items() if b["status"] != S[i]["status"]]
                r[nome][f"coleta {vez}: tudo parado" if er else f"coleta {vez}: publica"] += 1
                r[nome][f"presas {len(presas)}"] += 1
                if er or any(d["series"][i]["pontos"] != S[i]["pontos"] for i in presas):
                    exemplos.append((nome, s["id"], vez, er[:1], presas))
                antes = d
            feitos += 1
    aviso("3 defeitos com dado real", f"{len(alvo)} séries, {feitos} combinações; {({k: dict(v) for k, v in r.items()})}; problemas: {exemplos[:8]}; {time.time() - INICIO:.0f}s")
except Exception as e:
    import traceback
    aviso("falhou", f"{type(e).__name__}: {e} | {traceback.format_exc()[-1500:]}".replace("\n", " "), "error")
    raise
