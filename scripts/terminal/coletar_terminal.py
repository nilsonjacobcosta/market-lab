"""Coleta as séries do Terminal de estudo do Bitcoin no Bitview e grava terminal.json.

Uso: TERMINAL_SAIDA=caminho/terminal.json python3 scripts/terminal/coletar_terminal.py
     TERMINAL_MERCADOS (opcional): mercados.json da branch dados-mercados, para a conferência com a segunda fonte.
Sem dependências externas (biblioteca padrão).

Regras:
- As contas ficam em contas.py; de que séries sai cada indicador, em catalogo.json.
- Só entram dias completos, em UTC. O último dia que a fonte entrega é sempre cortado, porque ele pode estar pela metade: ela
  publica o dia em andamento e, se parar, o último dela fica incompleto.
- A coleta é tudo ou nada. Os 20 indicadores são comparados entre si, e uma mistura de dias diferentes daria correlações
  erradas. Se uma série falhar, nada é gravado, o código de saída é 1 e a página segue com a coleta anterior e a data dela.
- As identidades são conferidas na própria coleta: MVRV = preço ÷ custo (de todos, de quem comprou há pouco e de quem guarda há
  mais tempo), NUPL = 1 − 1 ÷ MVRV, as duas médias refeitas com os fechamentos e maior preço que nunca cai. Elas pegam uma troca
  de unidade ou de definição na fonte.
- As linhas de referência em dólares que não vêm de um indicador (True Market Mean, CVDD, Vaulted, Balanced, Delta e média de 50
  semanas) são refeitas com séries mais simples e comparadas com as da fonte, dia a dia.
- Um dia isolado sem valor na fonte não para a coleta: ele fica sem ponto no gráfico e fora da correlação. O aceite limita
  quantos podem faltar.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import sys
import time
import urllib.request
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import aceite  # noqa: E402
import compra  # noqa: E402
import contas as c  # noqa: E402
import derivativos  # noqa: E402
import fundo  # noqa: E402
import hoje  # noqa: E402
import laboratorio  # noqa: E402
import mineracao  # noqa: E402
import volta  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
CATALOGO = os.path.join(AQUI, "catalogo.json")
EVENTOS = os.path.join(RAIZ, "scripts", "mercados", "eventos.json")   # datas dos halvings, as mesmas das outras páginas
SAIDA = os.environ.get("TERMINAL_SAIDA") or os.path.join(RAIZ, "monitor", "terminal-bitcoin", "data", "terminal.json")
MERCADOS = os.environ.get("TERMINAL_MERCADOS")
ANTERIOR = os.environ.get("TERMINAL_ANTERIOR")   # o arquivo publicado: dele vêm os meses e as semanas da Binance que já foram lidos
BRT = ZoneInfo("America/Sao_Paulo")
UA = "market-lab/1.0 (+https://github.com/nilsonjacobcosta/market-lab)"
URL = "https://bitview.space/api/series/bulk?index=day1&series="
LOTE = 2                       # a resposta do Bitview tem teto de 320 mil bytes: duas séries inteiras cabem com folga
DESDE_GRAFICO = "2012-01-01"   # um domingo; antes disso o mercado era pequeno demais para o gráfico ajudar
DESDE_POSICAO = "2014-01-01"
DESDE_CORRELACAO = "2014-06-15"  # primeiro dia com a média de 200 semanas, também um domingo
DIAS_RECENTES = 365
CORTE = 0.70                   # correlação média para dois grupos virarem um
OUTROS_CORTES = (0.60, 0.65, 0.75, 0.80)
OUTROS_COMECOS = ("2018-01-01", "2020-01-01")
SEM_VALOR = 0.02               # parte dos domingos que pode faltar na correlação
QUARTO = 25                    # quarto mais baixo do histórico, em %
MEDIAS = {"price_sma_200d": 200, "price_sma_200w": 1400}   # dias de cada média, para refazer e conferir
FOLGA_REFERENCIA = 0.015       # as linhas refeitas; em 2012 o preço de centavos arredondado explica até 1,1%
FICHA = 7                      # algarismos dos números que a página arredonda de novo; nas séries dos gráficos bastam 5


def baixar(url: str, tentativas: int = 3, timeout: int = 60) -> str:
    """Baixa o texto de um endereço; repete duas vezes, com pausa, em caso de falha."""
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8")
        except Exception:  # noqa: BLE001 - qualquer falha de rede vale nova tentativa
            if i + 1 == tentativas:
                raise
            time.sleep(5 * (i + 1))
    raise AssertionError("inalcançável")


def series_do_catalogo(cat: dict) -> list[str]:
    """Todas as séries do Bitview de que o catálogo precisa, sem repetir."""
    nomes = [cat["preco"], cat["custo"], *cat["niveis"].values()]
    for i in cat["indicadores"]:
        nomes += i["series"] + ([i["confere_com"]] if "confere_com" in i else [])
    nomes += [r["serie"] for r in cat["referencias"]["itens"]] + cat["referencias"]["apoio"]
    nomes += cat["mineracao"]["series"]
    return list(dict.fromkeys(nomes))


def ler_lote(nomes: list[str], texto: str) -> dict[str, list]:
    """Resposta de /api/series/bulk: uma lista de blocos {index, start, end, data}, na ordem pedida."""
    blocos = json.loads(texto)
    if not isinstance(blocos, list) or len(blocos) != len(nomes):
        raise ValueError(f"Bitview: esperava {len(nomes)} séries na resposta de {', '.join(nomes)}")
    out = {}
    for nome, b in zip(nomes, blocos):
        if b.get("index") != "day1" or b.get("start") != 0 or b.get("end") != len(b.get("data") or []):
            raise ValueError(f"Bitview: {nome} veio com outro índice, outro começo ou incompleta")
        if any(v is not None and (isinstance(v, bool) or not isinstance(v, (int, float))) for v in b["data"]):
            raise ValueError(f"Bitview: {nome} tem valor que não é número")
        out[nome] = b["data"]
    return out


def coletar(cat: dict, buscar=baixar, nomes: list[str] | None = None) -> dict[str, list]:
    nomes, out = nomes or series_do_catalogo(cat), {}
    for i in range(0, len(nomes), LOTE):
        lote = nomes[i:i + LOTE]
        out.update(ler_lote(lote, buscar(URL + ",".join(lote))))
    return out


def dias_completos(series: dict[str, list], hoje: dt.date) -> dict[str, list]:
    """Corta o último dia da fonte, que pode estar pela metade, e o que passar de ontem. `hoje` é a data de quando a coleta
    começou. Todas as séries têm de terminar no mesmo dia."""
    fins = {len(v) for v in series.values()}
    if len(fins) != 1:
        raise ValueError(f"Bitview: séries com fins diferentes ({sorted(fins)})")
    n = min(fins.pop() - 1, c.indice(hoje.isoformat()))
    cortadas = {k: v[:n] for k, v in series.items()}
    vazias = [k for k, v in cortadas.items() if not v or v[-1] is None]
    if vazias:
        raise ValueError(f"Bitview: sem valor no último dia em {', '.join(vazias)}")
    return cortadas


def calcular(item: dict, s: dict[str, list]) -> list:
    """Série diária de um indicador, pela conta do catálogo."""
    a = s[item["series"][0]]
    if item["conta"] == "serie":
        return a
    if item["conta"] == "razao":
        return c.razao(a, s[item["series"][1]], item.get("fator", 1))
    if item["conta"] == "lucro":
        return c.lucro(a)
    raise ValueError(f"conta desconhecida: {item['conta']}")


def topos(s: dict[str, list]) -> list:
    """Maior preço já visto até cada dia, pela distância que a fonte publica."""
    return [None if p is None or d is None else p / (1 + d / 100) for p, d in zip(s["price_close"], s["price_drawdown"])]


def conferir_identidades(cat: dict, s: dict[str, list], ind: dict[str, list]) -> None:
    """Levanta erro se uma conta que tem de fechar não fechar, em qualquer dia desde 2012. Dia sem valor é pulado."""
    de = c.indice(DESDE_GRAFICO)
    preco = s[cat["preco"]]
    for item in cat["indicadores"]:
        k = item["id"]
        if k in cat["niveis"]:
            conta = c.razao(preco, s[cat["niveis"][k]])
            for i in range(de, len(preco)):
                if None not in (conta[i], ind[k][i]) and abs(conta[i] / ind[k][i] - 1) > 0.005:
                    raise ValueError(f"{k} não bate com preço ÷ {cat['niveis'][k]} em {c.dia(i)}")
        if "confere_com" in item:
            deles = s[item["confere_com"]]
            for i in range(de, len(deles)):
                if None not in (ind[k][i], deles[i]) and abs(ind[k][i] - deles[i]) > 0.002:
                    raise ValueError(f"{k} não bate com a série da fonte em {c.dia(i)}")
    for nome, janela in MEDIAS.items():
        for i, (nossa, deles) in enumerate(zip(c.media(preco, janela), s[nome])):
            if i >= de and None not in (nossa, deles) and abs(nossa / deles - 1) > 0.005:
                raise ValueError(f"{nome} não bate com a média dos últimos {janela} fechamentos em {c.dia(i)}")
    maior = 0.0
    for i, x in enumerate(topos(s)[de:], de):
        if x is None:
            continue
        if x < maior * 0.999:
            raise ValueError(f"o maior preço já visto caiu em {c.dia(i)}: a distância do maior preço mudou de unidade?")
        maior = max(maior, x)


def refazer_referencias(s: dict[str, list]) -> dict[str, list]:
    """As linhas de referência sem indicador próprio, refeitas a partir de séries mais simples, em dólares por moeda."""
    preco, custo, valor = s["price_close"], s["realized_price"], s["market_cap"]
    media, soma, n = [], 0.0, 0   # média de todos os valores de mercado desde o primeiro dia com preço
    for p, v in zip(preco, valor):
        if p and v is not None:
            soma, n = soma + v, n + 1
        media.append(soma / n if n else None)

    def dia_a_dia(conta, *nomes: str) -> list:
        colunas = [s[k] for k in nomes]
        return [None if not p or not v or None in x else conta(v / p, *x) for p, v, *x in zip(preco, valor, *colunas)]

    return {
        "tmm": dia_a_dia(lambda oferta, real, minerado, viva: (real - minerado) / (oferta * viva) if viva else None, "realized_cap", "thermo_cap", "liveliness"),
        "cvdd": dia_a_dia(lambda oferta, transferido: transferido * oferta / 6e6, "transferred_price"),
        "vaulted": dia_a_dia(lambda oferta, c_, viva: c_ / (1 - viva) if viva < 1 else None, "realized_price", "liveliness"),
        "balanced": dia_a_dia(lambda oferta, c_, transferido: c_ - transferido, "realized_price", "transferred_price"),
        "delta": [None if not p or not v or r is None else r - m * p / v for p, v, r, m in zip(preco, valor, custo, media)],
        "p50w": c.media(preco, 350),
    }


def conferir_referencias(cat: dict, s: dict[str, list]) -> None:
    """Levanta erro se uma linha refeita se afastar da série da fonte em qualquer dia desde 2012."""
    refeitas, de = refazer_referencias(s), c.indice(DESDE_GRAFICO)
    sem_conta = {r["id"] for r in cat["referencias"]["itens"] if "indicador" not in r} ^ set(refeitas)
    if sem_conta:
        raise ValueError(f"linha de referência sem conferência: {sorted(sem_conta)}")
    for r in cat["referencias"]["itens"]:
        for i, (nossa, deles) in enumerate(zip(refeitas.get(r["id"], []), s[r["serie"]])):
            if i >= de and None not in (nossa, deles) and abs(nossa - deles) > FOLGA_REFERENCIA * abs(deles):
                raise ValueError(f"{r['id']} não bate com a conta refeita em {c.dia(i)}")


def referencias(cat: dict, s: dict[str, list], ind: dict[str, list], semanas: list[int], recentes: list[int]) -> dict:
    """Cada linha em dólares: valor, dias com o preço abaixo dela, maior distância e as séries do gráfico. As séries das
    que têm indicador saem dele, na página (preço ÷ razão), e não se repetem aqui."""
    preco, de = s[cat["preco"]], c.indice(DESDE_GRAFICO)
    linhas, novas = {}, {}
    for r in cat["referencias"]["itens"]:
        v = s[r["serie"]]
        razao = ind[r["indicador"]] if "indicador" in r else c.razao(preco, v)
        a = c.abaixo(razao, de)
        linhas[r["id"]] = {"valor": c.arredondar(v[-1], FICHA), "desde": c.dia(a["desde"]), "dias": a["dias"], "abaixo": a["abaixo"],
                           "menor": c.arredondar(a["menor"], FICHA), "menor_em": c.dia(a["menor_em"])}
        if "indicador" not in r:
            novas[r["id"]] = v
            linhas[r["id"]]["periodos"] = [[c.dia(x), c.dia(y), y - x + 1, n] for x, y, n in c.periodos_abaixo([None] * de + razao[de:], 1)]   # só desde 2012, como a contagem de dias
    curto = lambda dias: {k: [None if v[i] is None else c.arredondar(v[i]) for i in dias] for k, v in novas.items()}  # noqa: E731
    return {"linhas": linhas, "semanal": {"de": DESDE_GRAFICO, "passo": 7, "valores": curto(semanas)},
            "diario": {"de": c.dia(recentes[0]), "passo": 1, "valores": curto(recentes)}}


def ciclos(cat: dict, s: dict[str, list]) -> list[dict]:
    """Os ciclos entre recordes desde 2012, com a queda no mesmo dia em que o atual está hoje."""
    preco, maximos = s[cat["preco"]], topos(s)
    fim, cic = len(preco) - 1, c.ciclos(preco, maximos, c.indice(DESDE_GRAFICO))
    if not cic:
        raise ValueError("nenhum recorde ficou mais de um ano sem ser superado: a página não tem ciclo a mostrar")
    hoje, out = fim - cic[-1]["topo"], []
    for x in cic:
        # a queda é sempre contra o topo do próprio ciclo; depois do novo recorde, ela já seria a de outro
        queda = lambda i: None if preco[i] is None else c.arredondar((preco[i] / maximos[x["topo"]] - 1) * 100)  # noqa: B023, E731
        igual = x["topo"] + hoje
        out.append({"topo": c.dia(x["topo"]), "menor": c.dia(x["menor"]), "dias": x["menor"] - x["topo"], "queda": queda(x["menor"]),
                    "volta": None if x["volta"] is None else x["volta"] - x["topo"], "no_dia": queda(igual) if igual <= fim and (x["volta"] is None or igual < x["volta"]) else None})
    return out


def epocas(v: list, halvings: list[str]) -> list[list]:
    """Menor e maior valor de cada época entre halvings: [[primeiro dia com dado, menor, maior], ...]. Mostra que os extremos
    encolheram com o tempo, coisa que a posição no histórico inteiro esconde."""
    cortes, out = [c.indice(h) for h in halvings] + [len(v)], []
    for a, b in zip(cortes, cortes[1:]):
        x = [(i, y) for i, y in enumerate(v[a:b], a) if y is not None]
        if x:
            out.append([c.dia(x[0][0]), c.arredondar(min(y for _, y in x), FICHA), c.arredondar(max(y for _, y in x), FICHA)])
    return out


def resumo(item: dict, v: list, halvings: list[str]) -> dict:
    """O que a ficha mostra de um indicador: valor, posição no histórico, desde quando está neste nível, épocas e períodos."""
    hist = v[c.indice(DESDE_POSICAO):]
    primeiro = next(i for i, x in enumerate(hist) if x is not None)
    pos = c.posicao(hist, v[-1])
    desde, dias, antes = c.neste_nivel(v, pos <= 50)
    ha_30_dias = next(x for x in reversed(v[:-30]) if x is not None)
    out = {"valor": c.arredondar(v[-1], FICHA), "posicao": round(pos, 2), "posicao_30d": round(c.posicao(hist, ha_30_dias), 2),
           "desde": c.dia(c.indice(DESDE_POSICAO) + primeiro), "nivel": {"desde": c.dia(desde), "dias": dias, "antes": None if antes is None else c.dia(antes)},
           "extremo": "maior" if pos == 100 else "menor" if not any(x < v[-1] for x in hist if x is not None) else None,
           "epocas": epocas(v, halvings)}
    if item.get("periodos"):
        de = c.indice(DESDE_GRAFICO)
        out["periodos"] = [[c.dia(a), c.dia(b), b - a + 1, n] for a, b, n in c.periodos_abaixo(v, item["linha"]) if b >= de]
    return out


def correlacao(ordem: list[str], ind: dict[str, list]) -> tuple[dict, dict]:
    """Correlação de postos nos domingos e o que sai dela: grupos, informação somada e o quarto mais baixo."""
    n = len(ind[ordem[0]])

    def amostra(de: str) -> tuple[list[int], list[list[float]]]:
        """Só os domingos em que todos têm valor: a comparação é entre as mesmas datas."""
        todos = c.domingos(c.indice(de), n - 1)
        dias = [i for i in todos if all(ind[k][i] is not None for k in ordem)]
        if len(dias) < (1 - SEM_VALOR) * len(todos):
            raise ValueError(f"correlação: {len(todos) - len(dias)} de {len(todos)} domingos sem valor em algum indicador")
        return dias, [[ind[k][i] for i in dias] for k in ordem]

    dias, linhas = amostra(DESDE_CORRELACAO)
    m = c.spearman(linhas)
    auto = c.autovalores(m)
    quantos = c.quantos_no_quarto(linhas)
    corr = {"ordem": ordem, "matriz": [[round(100 * x) for x in linha] for linha in m], "de": c.dia(dias[0]), "ate": c.dia(dias[-1]),
            "semanas": len(dias), "corte": CORTE, "grupos": [[ordem[i] for i in g] for g in c.grupos(m, CORTE)],
            "outros_cortes": {f"{x:.2f}": len(c.grupos(m, x)) for x in OUTROS_CORTES},
            "outros_comecos": {x[:4]: len(c.grupos(c.spearman(amostra(x)[1]), CORTE)) for x in OUTROS_COMECOS},
            "independentes": round(c.independentes(auto), 2), "componentes_90": c.componentes(auto)}
    muitos = len(ordem) // 2 + 1   # mais da metade dos indicadores ao mesmo tempo
    raro = {"muitos": muitos, "semanas_pct": round(100 * sum(x >= muitos for x in quantos) / len(quantos), 1),
            "acaso_pct": round(100 * c.ao_menos(len(ordem), muitos, QUARTO / 100), 3)}
    return corr, raro


def segunda_fonte(cat: dict, s: dict[str, list], mercados: dict | None) -> dict | None:
    """Preço contra o Yahoo e custo contra a Coin Metrics, com as séries semanais já publicadas em mercados.json. None se
    elas não vierem. O Yahoo data a barra da semana na segunda-feira; aqui vale o domingo em que ela fecha."""
    series = (mercados or {}).get("series") or {}
    fim = len(s[cat["preco"]]) - 1

    def pontos(sid: str, soma: int, dia_da_semana: int) -> dict[int, float]:
        out = {}
        for d, v in (series.get(sid) or {}).get("pontos") or []:
            data = dt.date.fromisoformat(d)
            i = c.indice(d) + soma
            if data.weekday() == dia_da_semana and i <= fim:
                out[i] = v
        return out

    yahoo, metrics = pontos("btc_usd", 6, 0), pontos("btc_realizado", 0, 6)
    if len(yahoo) < 100 or len(metrics) < 100:
        return None
    tem = lambda i: None not in (s[cat["preco"]][i], s[cat["custo"]][i])  # noqa: E731
    preco = [(c.dia(i), s[cat["preco"]][i], yahoo[i]) for i in sorted(yahoo) if tem(i)]
    custo = [(c.dia(i), s[cat["custo"]][i], metrics[i]) for i in sorted(metrics) if tem(i)]
    juntas = sorted(i for i in set(yahoo) & set(metrics) if tem(i))
    return {"preco": {"fonte": "Yahoo Finance", **c.comparar(preco), "ultima": round(abs(preco[-1][1] / preco[-1][2] - 1) * 100, 2)},
            "custo": {"fonte": "Coin Metrics", **c.comparar(custo), "ultima": round(abs(custo[-1][1] / custo[-1][2] - 1) * 100, 2)},
            "semanas_abaixo": {"bitview": c.duracoes_em_semanas([(c.dia(i), s[cat["preco"]][i], s[cat["custo"]][i]) for i in juntas]),
                               "outras": c.duracoes_em_semanas([(c.dia(i), yahoo[i], metrics[i]) for i in juntas]),
                               "de": c.dia(juntas[0])}}


def sala(nome: str, conta) -> dict | None:
    """Salas que só reaproveitam o que as outras já conferiram: se a conta de uma falhar, as outras são publicadas sem ela."""
    try:
        return conta()
    except Exception as e:  # noqa: BLE001
        print(f"::warning::{nome} fora desta coleta: {type(e).__name__}: {e}", file=sys.stderr)
        return None


def cortar(saldos: dict[str, list] | None, fim: int) -> dict[str, list] | None:
    """As séries de saldos até o mesmo último dia das outras. Lidas à parte: uma falha nelas não para a coleta."""
    if not saldos:
        return None
    curtas = [k for k, v in saldos.items() if len(v) <= fim or v[fim] is None]
    if curtas:
        raise ValueError(f"Bitview: sem valor no último dia em {', '.join(curtas)}")
    return {k: v[:fim + 1] for k, v in saldos.items()}


def montar(cat: dict, brutas: dict[str, list], agora_utc: dt.datetime, mercados: dict | None = None, saldos: dict[str, list] | None = None, ler_derivativos=None, ler_fundo=None) -> dict:
    """Monta o conteúdo de terminal.json a partir das séries baixadas. `saldos` são as séries de compra.py; `ler_derivativos` recebe o
    último dia completo e devolve o que derivativos.coletar leu."""
    s = dias_completos(brutas, agora_utc.date())
    fim = len(s[cat["preco"]]) - 1
    halvings = [h["data"] for h in ler_json(EVENTOS)["halvings"] if c.indice(h["data"]) <= fim]   # um halving futuro ainda não abriu época
    ind = {i["id"]: calcular(i, s) for i in cat["indicadores"]}
    conferir_identidades(cat, s, ind)
    conferir_referencias(cat, s)
    ordem = [i["id"] for i in cat["indicadores"]]
    resumos = {i["id"]: resumo(i, ind[i["id"]], halvings) for i in cat["indicadores"]}
    corr, raro = correlacao(ordem, ind)
    topo = topos(s)
    todas = {"preco": s[cat["preco"]], **ind}
    casas = lambda k: FICHA if k == "preco" else 5  # noqa: E731
    curto = lambda dias: {k: [None if v[i] is None else c.arredondar(v[i], casas(k)) for i in dias] for k, v in todas.items()}  # noqa: E731
    semanas, recentes = c.domingos(c.indice(DESDE_GRAFICO), fim), list(range(fim - DIAS_RECENTES, fim + 1))
    return {
        "gerado_utc": agora_utc.isoformat(timespec="minutes"),
        "gerado_brt": agora_utc.astimezone(BRT).strftime("%d/%m/%Y %H:%M"),
        "ultimo_dia": c.dia(fim),
        "fonte": cat["fonte"],
        "halvings": halvings,
        "preco": c.arredondar(s[cat["preco"]][-1], FICHA),
        "niveis": {"drawdown": {"valor": c.arredondar(topo[-1], FICHA), "em": c.dia(next(i for i, x in enumerate(topo) if x and x >= topo[-1] * 0.9999))},
                   **{k: {"valor": c.arredondar(s[v][-1], FICHA)} for k, v in cat["niveis"].items()}},
        "indicadores": resumos,
        "no_quarto_mais_baixo": {"hoje": sum(r["posicao"] <= QUARTO for r in resumos.values()), "total": len(resumos), **raro},
        "correlacao": corr,
        "conferencia": segunda_fonte(cat, s, mercados),
        "semanal": {"de": DESDE_GRAFICO, "passo": 7, "valores": curto(semanas)},
        "diario": {"de": c.dia(recentes[0]), "passo": 1, "valores": curto(recentes)},
        "referencias": referencias(cat, s, ind, semanas, recentes),
        "ciclos": ciclos(cat, s),
        "mineracao": mineracao.montar(s, c.indice(DESDE_GRAFICO), semanas, recentes, DESDE_GRAFICO),
        "laboratorio": sala("Laboratório", lambda: laboratorio.montar(s, topo, c.indice(DESDE_GRAFICO), halvings, semanas, mercados)),
        "hoje": sala("Hoje", lambda: hoje.montar(cat, s, ind, c.indice(DESDE_POSICAO))),
        "volta": sala("Mercado em volta", lambda: volta.montar(s[cat["preco"]], mercados)),
        "compra": sala("Quem compra", lambda: compra.montar(s[cat["preco"]], cortar(saldos, fim), semanas, DESDE_GRAFICO, ler_fundo(c.dia(fim)) if ler_fundo else None)),
        "derivativos": sala("Derivativos", lambda: derivativos.montar(ler_derivativos(fim) if ler_derivativos else None, ((saldos or {}).get("supply") or [None] * (fim + 1))[fim], s[cat["preco"]])),
    }


def ler_json(caminho: str | None) -> dict | None:
    try:
        with open(caminho or "", encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def ler_derivativos(fim: int) -> dict:
    lido = derivativos.coletar(fim, (ler_json(ANTERIOR) or {}).get("derivativos"))
    for aviso in lido["avisos"]:
        print(f"::warning::{aviso}", file=sys.stderr)
    return lido


def ler_fundo(ate: str) -> dict | None:
    lido, avisos = fundo.ler(ate, ((ler_json(ANTERIOR) or {}).get("compra") or {}).get("fundo"))
    for aviso in avisos:
        print(f"::warning::{aviso}", file=sys.stderr)
    return lido


def main() -> int:
    cat = ler_json(CATALOGO)
    mercados = ler_json(MERCADOS)
    if MERCADOS and mercados is None:
        print(f"[aviso] segunda fonte ilegível: {MERCADOS}", file=sys.stderr)
    agora = dt.datetime.now(dt.timezone.utc)   # antes de baixar: se o dia virar no meio da coleta, vale o de quando ela começou
    try:
        brutas = coletar(cat)
        saldos = sala("Quem compra", lambda: coletar(cat, nomes=compra.SERIES))
        dados = montar(cat, brutas, agora, mercados, saldos, ler_derivativos, ler_fundo)
    except Exception as e:  # noqa: BLE001 - tudo ou nada: o arquivo publicado antes continua valendo
        print(f"NÃO GRAVADO: {type(e).__name__}: {e}", file=sys.stderr)
        return 1
    for aviso in aceite.tirar_salas_com_erro(dados):
        print(f"::warning::{aviso}", file=sys.stderr)
    if dados["hoje"] and dados["hoje"]["agenda"]["acabando"]:
        print(f"::warning::agenda perto do fim ({', '.join(dados['hoje']['agenda']['acabando'])}): ver o RB 14", file=sys.stderr)
    if dados["compra"] and dados["compra"]["documentos"]["vencidos"]:
        print(f"::warning::documentos da SEC vencidos ({', '.join(dados['compra']['documentos']['vencidos'])}): ver o RB 14", file=sys.stderr)
    if dados["compra"] and dados["compra"]["documentos"]["vencendo"]:
        print(f"::warning::documentos da SEC vencem em menos de 30 dias ({', '.join(dados['compra']['documentos']['vencendo'])}): ver o RB 14", file=sys.stderr)
    os.makedirs(os.path.dirname(os.path.abspath(SAIDA)), exist_ok=True)
    with open(SAIDA, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))
    print(f"gravado {SAIDA}: {len(dados['indicadores'])} indicadores até {dados['ultimo_dia']}, {os.path.getsize(SAIDA)} bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
