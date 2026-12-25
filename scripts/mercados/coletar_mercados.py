"""Coleta as séries do painel Mercados e ciclos e grava mercados.json.

Uso: MERCADOS_SAIDA=caminho/mercados.json python3 scripts/mercados/coletar_mercados.py
     MERCADOS_ANTERIOR (opcional): arquivo da execução anterior; padrão = o próprio MERCADOS_SAIDA.
Sem dependências externas (biblioteca padrão).

Regras:
- Uma série por entrada de catalogo_series.json; a leitura de cada fonte está em fontes.py.
- Pontos em ordem crescente, sem datas futuras, a partir do início definido no catálogo.
- Séries diárias são reduzidas a um ponto por semana (último valor da semana ISO).
- Se uma série falhar, o bloco inteiro do arquivo anterior é reaproveitado com status "anterior";
  sem arquivo anterior, a série sai com status "sem dados" e pontos vazios.
- Séries derivadas são recalculadas das séries-base do próprio arquivo e herdam "anterior",
  com anterior_desde igual ao mais antigo das bases "anterior" (ou o dia da coleta, se nenhuma
  base tiver a data).
- Séries compostas (fonte "composta") leem vários componentes e calculam o resultado na hora.
  São atômicas: se qualquer componente falhar, o bloco anterior inteiro é mantido ("anterior"),
  nunca uma mistura de componente novo com componente antigo.
- Séries "opcional" (hoje, só a da Coin Metrics) nunca reaproveitam bloco antigo: se a coleta falhar
  ou o dado estiver velho, saem como "sem dados" e a página não desenha linha nem valor.
- O motivo da falha fica gravado no bloco (campo "motivo") além de ir para o stderr.
- Se TODAS as séries coletadas falharem, o arquivo não é regravado e o código de saída é 1.
"""
from __future__ import annotations

import datetime as dt
import html
import json
import os
import re
import sys
import threading
import time
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fontes  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
CATALOGO = os.path.join(AQUI, "catalogo_series.json")
SAIDA = os.environ.get("MERCADOS_SAIDA") or os.path.join(RAIZ, "monitor", "mercados", "data", "mercados.json")
ANTERIOR = os.environ.get("MERCADOS_ANTERIOR") or SAIDA
BRT = ZoneInfo("America/Sao_Paulo")
UA = "Mozilla/5.0 (X11; Linux x86_64) painel-mercados/1.0"
INICIO_PADRAO = "2000-01-01"
MAX_ENCOLHIMENTO = 0.05  # mesmo limite do aceite (aceite.py) para séries "ok" que encolhem

# period1/period2 em vez de range=max: com range=max o Yahoo devolve barras mensais ou trimestrais
# mesmo pedindo interval=1wk (teste real de 16/11/2026). period1 = 01/01/2000 (UTC).
URL_YAHOO = "https://query1.finance.yahoo.com/v8/finance/chart/{}?period1={}&period2={}&interval=1wk"
PERIOD1_YAHOO = 946684800
# Fontes oficiais dos EUA, todas sem chave nem cadastro.
URL_TESOURO = ("https://home.treasury.gov/resource-center/data-chart-center/interest-rates/"
               "daily-treasury-rates.csv/{0}/all?type=daily_treasury_yield_curve&field_tdr_date_value={0}&page&_format=csv")
# API v1 do BLS (sem cadastro: 25 consultas por dia por IP, 10 anos por consulta). É um POST;
# os anos vão no fragmento do endereço e baixar() os transforma no corpo da requisição.
URL_BLS = "https://api.bls.gov/publicAPI/v1/timeseries/data/"
# Planilha ie_data.xls de Robert Shiller: o endereço do arquivo muda (parâmetro ?ver=), então baixar()
# abre a página e lê dela o link do arquivo.
URL_SHILLER = "https://shillerdata.com/"
ANOS_BLS = 10
URL_FRB = "https://www.federalreserve.gov/releases/{0}/data/FRB_{0}_xml.zip"
URL_SOFR = "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate={}&endDate={}"
URL_EFFR = "https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate={}&endDate={}"
URL_ONRRP = ("https://markets.newyorkfed.org/api/rp/results/search.json?startDate={}&endDate={}"
             "&operationTypes=Reverse%20Repo")
URL_BEA = "https://apps.bea.gov/national/Release/TXT/NipaDataQ.txt"
# Fontes cujo mesmo endereço atende várias séries: a resposta é reaproveitada dentro da coleta.
HOSTS_REAPROVEITADOS = ("https://home.treasury.gov/", "https://www.federalreserve.gov/")
URL_BCB = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.{}/dados?formato=json"
# Pesquisa Focus: a Selic que as instituições esperam para o fim de cada ano. baseCalculo 0 = estatística principal, a que o
# relatório semanal publica (respostas dos últimos 30 dias).
URL_FOCUS = ("https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?$format=json"
             "&$select=Data,DataReferencia,Mediana&$filter=Indicador%20eq%20'Selic'%20and%20baseCalculo%20eq%200"
             "%20and%20Data%20ge%20'{}-01-01'%20and%20Data%20le%20'{}-12-31'")
URL_EUROSTAT = ("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr"
                "?format=JSON&geo={}&unit=RCH_A&coicop18=TOTAL&sinceTimePeriod=2000-01")
URL_BCE = "https://data-api.ecb.europa.eu/service/data/{}?format=csvdata"
BASE_COINMETRICS = "https://community-api.coinmetrics.io/"
URL_COINMETRICS = (BASE_COINMETRICS + "v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD,CapMVRVCur"
                   "&frequency=1d&start_time={}&page_size=10000&paging_from=start")
URL_COINPAPRIKA = "https://api.coinpaprika.com/v1/global"   # plano gratuito, sem chave; só o valor atual
MAX_INSTANTANEOS = 4000   # ~11 anos de instantâneos diários
MAX_PAGINAS = 3           # com page_size=10000, o histórico diário cabe em uma página
PRAZO_COINMETRICS = 120   # segundos, somando todas as páginas e repetições
FOLGA_INICIO_DIAS = 14    # o primeiro ponto tem de cair até aqui depois do "inicio" do catálogo
MIN_COBERTURA = 0.95      # fração mínima das semanas esperadas entre o "inicio" e o último ponto

NOME_FONTE = {
    "yahoo": "Yahoo Finance ({codigo})",
    "bcb": "Banco Central do Brasil (SGS {codigo})",
    "focus": "Cálculo do market-lab com a pesquisa Focus, do Banco Central do Brasil",
    "eurostat": "Eurostat (prc_hicp_minr, geo={geo})",
    "bce": "Banco Central Europeu ({codigo})",
    "tesouro": "U.S. Department of the Treasury (par yield curve, {codigo})",
    "bls": "U.S. Bureau of Labor Statistics ({codigo})",
    "frb": "Federal Reserve Board ({publicacao}, {codigo})",
    "nyfed": "Federal Reserve Bank of New York ({codigo})",
    "bea": "U.S. Bureau of Economic Analysis (NIPA, {codigo})",
    "shiller": "Robert J. Shiller, Yale (U.S. Stock Markets 1871–Present, planilha ie_data.xls)",
    "composta": "{fontes_componentes} ({codigo})",
    "ice": "ICE Data Indices (não coletada: reprodução depende de autorização)",
    "coinmetrics": "Coin Metrics (Community API)",
    "coinpaprika": "CoinPaprika (API gratuita, /global)",
}
PUBLICACOES_FRB = {"h6": "H.6", "h41": "H.4.1", "prates": "Policy Rates"}
CAMPOS_BLOCO = ("nome", "url_fonte", "codigo", "periodicidade", "unidade", "ajuste_sazonal")


def baixar(url: str, tentativas: int = 2, timeout: int = 45) -> str | bytes:
    """Baixa o texto de um endereço (bytes, se for .zip); repete uma vez em caso de falha."""
    corpo, cabecalhos = None, {"User-Agent": UA, "Accept": "*/*"}
    if url.startswith(URL_BLS):
        url, _, filtro = url.partition("#")
        pedido = dict(urllib.parse.parse_qsl(filtro))
        serie = pedido.pop("seriesid")
        corpo = json.dumps({"seriesid": [serie], **pedido}).encode()
        cabecalhos["Content-Type"] = "application/json"
    if url == URL_SHILLER:
        pagina = baixar_url(url, tentativas, timeout, None, cabecalhos).decode("utf-8", "replace")
        url = endereco_shiller(pagina)
    conteudo = baixar_url(url, tentativas, timeout, corpo, cabecalhos)
    return conteudo if url.endswith(".zip") or ".xls" in url else conteudo.decode("utf-8-sig")


def endereco_shiller(pagina: str) -> str:
    """Link do arquivo ie_data.xls na página de dados do Shiller."""
    m = re.search(r"""href=["']([^"']*ie_data\.xls[^"']*)["']""", pagina)
    if not m:
        raise ValueError("Shiller: link do ie_data.xls não encontrado na página")
    link = html.unescape(m.group(1))
    return "https:" + link if link.startswith("//") else link


def baixar_url(url: str, tentativas: int, timeout: int, corpo, cabecalhos) -> bytes:
    erro = None
    for i in range(tentativas):
        try:
            # Na repetição pede ao servidor (e a caches no caminho) uma resposta nova: o BCB devolveu
            # «304 Not Modified» sem que o coletor enviasse validador, e a repetição igual falharia de novo.
            extra = {"Cache-Control": "no-cache", "Pragma": "no-cache"} if i else {}
            req = urllib.request.Request(url, data=corpo, headers={**cabecalhos, **extra})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001 - qualquer falha de rede vale nova tentativa
            erro = e
            if i + 1 < tentativas:
                time.sleep(2)
    raise erro


def carregar_catalogo(caminho: str = CATALOGO) -> list[dict]:
    with open(caminho, encoding="utf-8") as f:
        return json.load(f)["series"]


def enderecos(serie: dict, hoje: dt.date) -> list[str]:
    """Endereços a chamar para uma série (mais de um quando a API exige janelas de datas)."""
    fonte, codigo = serie["fonte"], serie["codigo"]
    if fonte == "yahoo":
        fim = dt.datetime.combine(hoje + dt.timedelta(days=1), dt.time(), dt.timezone.utc)
        return [URL_YAHOO.format(urllib.parse.quote(codigo), PERIOD1_YAHOO, int(fim.timestamp()))]
    if fonte == "tesouro":  # um arquivo por ano
        primeiro = int((serie.get("inicio") or INICIO_PADRAO)[:4])
        return [URL_TESOURO.format(ano) for ano in range(primeiro, hoje.year + 1)]
    if fonte == "bls":
        primeiro = int((serie.get("inicio") or INICIO_PADRAO)[:4])
        return [f"{URL_BLS}#seriesid={codigo}&startyear={ano}&endyear={min(ano + ANOS_BLS - 1, hoje.year)}"
                for ano in range(primeiro, hoje.year + 1, ANOS_BLS)]
    if fonte == "frb":
        return [URL_FRB.format(serie["release"])]
    if fonte == "nyfed":
        modelo = {"SOFR": URL_SOFR, "ONRRP": URL_ONRRP, "EFFR.targetRateTo": URL_EFFR}[codigo]
        return [modelo.format(serie.get("inicio") or INICIO_PADRAO, hoje.isoformat())]
    if fonte == "bea":
        return [URL_BEA]
    if fonte == "shiller":
        return [URL_SHILLER]
    if fonte == "eurostat":
        return [URL_EUROSTAT.format(serie["geo"])]
    if fonte == "bce":
        return [URL_BCE.format(serie["caminho"])]
    if fonte == "coinmetrics":  # só a primeira página; as seguintes vêm na resposta
        return [URL_COINMETRICS.format(serie["inicio"])]
    if fonte == "coinpaprika":
        return [URL_COINPAPRIKA]
    if fonte == "composta":
        return [u for c in serie["componentes"] for u in enderecos(c, hoje)]
    if fonte == "focus":  # em janelas de anos: a resposta com todos passaria de 2 MB
        primeiro, anos = int(serie["inicio"][:4]), serie["janela_anos"]
        return [URL_FOCUS.format(ano, ano + anos - 1) for ano in range(primeiro, hoje.year + 1, anos)]
    if fonte == "bcb":
        base = URL_BCB.format(codigo)
        anos = serie.get("janela_anos")
        if not anos:
            return [base]
        # Séries diárias do SGS: a API exige dataInicial/dataFinal com janela de até 10 anos.
        urls, ano = [], int((serie.get("inicio") or INICIO_PADRAO)[:4])
        while ano <= hoje.year:
            fim = min(dt.date(ano + anos - 1, 12, 31), hoje)
            urls.append(f"{base}&dataInicial=01/01/{ano}&dataFinal={fim.strftime('%d/%m/%Y')}")
            ano += anos
        return urls
    raise ValueError(f"fonte desconhecida: {fonte}")


def ler(serie: dict, conteudo: str | bytes) -> list[tuple[str, float]]:
    """Aplica o leitor da fonte da série (ou componente) a uma resposta."""
    fonte, codigo = serie["fonte"], serie["codigo"]
    if fonte == "tesouro":
        return fontes.ler_tesouro(conteudo, codigo)
    if fonte == "bls":
        return fontes.ler_bls(conteudo)
    if fonte == "frb":
        return fontes.ler_frb(conteudo, codigo, serie["unit_mult"])
    if fonte == "nyfed":
        leitor = {"SOFR": fontes.ler_sofr, "ONRRP": fontes.ler_onrrp, "EFFR.targetRateTo": fontes.ler_teto_fed}[codigo]
        return leitor(conteudo)
    if fonte == "bea":
        return fontes.ler_bea(conteudo, codigo)
    if fonte == "shiller":
        return fontes.ler_shiller(conteudo, codigo)
    return fontes.LEITORES[fonte](conteudo)


def buscar_pontos(serie: dict, buscar, hoje: dt.date, pausa: float = 0.0) -> list[tuple[str, float]]:
    """Chama os endereços da série e junta os pontos lidos, sem limpeza."""
    pontos = []
    for url in enderecos(serie, hoje):
        lidos = ler(serie, buscar(url))
        # Fontes pedidas por janelas de anos: só a janela que começa no ano corrente pode vir vazia
        # (início de janeiro). Janela antiga vazia encurtaria o histórico em silêncio.
        janela = re.search(r"(?:field_tdr_date_value=|startyear=|Data%20ge%20')(\d{4})", url)
        if not lidos and janela and int(janela.group(1)) < hoje.year:
            raise ValueError(f"{serie['fonte']}: sem valores a partir de {janela.group(1)}")
        pontos.extend(lidos)
        if pausa:
            time.sleep(pausa)
    return pontos


def coletar_serie(serie: dict, buscar, hoje: dt.date, pausa: float = 0.0) -> list[list]:
    """Busca, lê, limpa, reduz e arredonda uma série. Levanta exceção se não houver pontos."""
    pontos = buscar_pontos(serie, buscar, hoje, pausa)
    pontos = fontes.limpar(pontos, hoje.isoformat(), serie.get("inicio"))
    if serie.get("reduzir_semanal") or serie["fonte"] == "yahoo":
        pontos = fontes.reduzir_semanal(pontos, bool(serie.get("manter_fim_de_mes")))
    if not pontos:
        raise ValueError("nenhum ponto válido depois da limpeza")
    return fontes.arredondar_pontos(pontos, serie.get("algarismos", 4))


def coletar_pesquisa(serie: dict, buscar, hoje: dt.date, pausa: float = 0.0, n_anterior: int = 0) -> list[list]:
    """Pesquisa Focus: recusa aqui a resposta parada, cortada ou com valor absurdo, pelas mesmas regras do aceite. Assim ela fica
    com o bloco anterior, em vez de reprovar a publicação das outras séries."""
    pontos = coletar_serie(serie, buscar, hoje, pausa)
    idade, (minimo, maximo) = fontes.idade_dias(pontos, hoje.isoformat()), serie["faixa"]
    fora = [p for p in pontos if not minimo <= p[1] <= maximo]
    if idade > serie["defasagem_max_dias"]:
        raise ValueError(f"última pesquisa há {idade} dias, máximo {serie['defasagem_max_dias']}")
    if len(pontos) < max(serie["min_pontos"], n_anterior * (1 - MAX_ENCOLHIMENTO)):
        raise ValueError(f"{len(pontos)} pontos, mínimo {serie['min_pontos']}; na coleta anterior eram {n_anterior} (resposta cortada?)")
    if fora:
        raise ValueError(f"valor {fora[0][1]} em {fora[0][0]} fora da faixa [{minimo}, {maximo}]")
    return pontos


def coletar_instantaneo(serie: dict, buscar, hoje: dt.date, anterior: dict | None) -> list[list]:
    """Série "acumulativa": a fonte só dá o valor de agora, então cada coleta acrescenta o ponto do dia
    (data UTC de last_updated) ao histórico já publicado. Um ponto do mesmo dia é substituído.

    Sem histórico publicado, a série começa na primeira coleta. Levanta exceção se a fonte falhar; quem chama
    mantém então o bloco anterior (status "anterior"), sem perder o histórico."""
    data, total, dominancia = fontes.ler_coinpaprika(buscar(enderecos(serie, hoje)[0]), hoje.isoformat())
    valor = {"market_cap_usd": total / 1e9, "bitcoin_dominance_percentage": dominancia}[serie["codigo"]]
    velho = ((anterior or {}).get("series") or {}).get(serie["id"]) or {}
    historico = [(p[0], p[1]) for p in (velho.get("pontos") or []) if p[0] != data]
    pontos = fontes.limpar(historico + [(data, valor)], hoje.isoformat())[-MAX_INSTANTANEOS:]
    return fontes.arredondar_pontos(pontos, serie.get("algarismos", 4))


def coletar_composta(serie: dict, buscar, hoje: dt.date, pausa: float = 0.0,
                     n_anterior: int = 0) -> tuple[list[list], dict]:
    """Lê cada componente, aplica o fator e calcula a série composta. Devolve (pontos, extras).

    Qualquer falha de um componente (rede, formato, sem pontos, ponto mais velho que
    idade_maxima_dias) levanta exceção com o código do componente: a série inteira falha.
    O resultado também falha se tiver menos que min_pontos ou se o último ponto passar de
    defasagem_max_dias: assim um componente que respondeu incompleto ou parado deixa a série
    em "anterior", em vez de reprovar a publicação inteira no aceite. Pelo mesmo motivo, falha
    se encolher mais que o aceite permite em relação ao bloco anterior (n_anterior pontos).
    extras: campos a mais para o bloco (ex.: pib_trimestre_usado na razão trimestral)."""
    hoje_iso = hoje.isoformat()
    lidos = []
    for comp in serie["componentes"]:
        try:
            pontos = fontes.limpar(buscar_pontos(comp, buscar, hoje, pausa), hoje_iso)
            if not pontos:
                raise ValueError("nenhum ponto válido")
            idade_max = comp.get("idade_maxima_dias")
            idade = fontes.idade_dias(pontos, hoje_iso)
            if idade_max and idade > idade_max:
                raise ValueError(f"último ponto há {idade} dias, máximo {idade_max}")
        except Exception as e:  # noqa: BLE001 - qualquer falha do componente derruba a série inteira
            raise ValueError(f"componente {comp['codigo']}: {type(e).__name__}: {e}") from e
        fator = comp.get("fator", 1)
        lidos.append([(d, v * fator) for d, v in pontos])
    calculo = serie["calculo"]
    extras = {}
    if calculo == "razao_trimestral":
        pontos = fontes.razao_trimestral(lidos[0], lidos[1])
    elif calculo == "diferenca_pb":
        trechos = [(lidos[i], c.get("desde"), c.get("ate")) for i, c in enumerate(serie["componentes"]) if i > 0]
        pontos = fontes.diferenca_pb(lidos[0], fontes.juntar_trechos(trechos))
    else:
        raise ValueError(f"cálculo composto desconhecido: {calculo}")
    pontos = fontes.limpar(pontos, hoje_iso, serie.get("inicio"))
    if serie.get("reduzir_semanal"):
        pontos = fontes.reduzir_semanal(pontos, bool(serie.get("manter_fim_de_mes")))
    if not pontos:
        raise ValueError("nenhum ponto depois do cálculo")
    minimo = serie.get("min_pontos", 0)
    if len(pontos) < minimo:
        raise ValueError(f"resultado com {len(pontos)} pontos, mínimo {minimo} (componente incompleto?)")
    if n_anterior and len(pontos) < n_anterior * (1 - MAX_ENCOLHIMENTO):
        raise ValueError(f"resultado com {len(pontos)} pontos, eram {n_anterior} (encolheu mais de "
                         f"{MAX_ENCOLHIMENTO:.0%}; componente incompleto?)")
    idade = fontes.idade_dias(pontos, hoje_iso)
    if idade > serie["defasagem_max_dias"]:
        raise ValueError(f"último ponto do resultado há {idade} dias, máximo {serie['defasagem_max_dias']} "
                         "(componente parado?)")
    if calculo == "razao_trimestral":
        extras["pib_trimestre_usado"] = fontes.trimestre_usado(pontos[-1][0], lidos[1])
    return fontes.arredondar_pontos(pontos, serie.get("algarismos", 4)), extras


def com_prazo(funcao, segundos: float):
    """Executa funcao() com prazo total. O timeout do urlopen vale por operação de rede, então uma
    resposta lenta poderia segurar a coleta; a linha de execução é "daemon" e é abandonada."""
    saida = {}

    def rodar():
        try:
            saida["valor"] = funcao()
        except BaseException as e:  # noqa: BLE001 - repassada a quem chamou
            saida["erro"] = e
    linha = threading.Thread(target=rodar, daemon=True)
    linha.start()
    linha.join(segundos)
    if linha.is_alive():
        raise TimeoutError(f"prazo de {segundos} s esgotado")
    if "erro" in saida:
        raise saida["erro"]
    return saida["valor"]


def baixar_paginas_coinmetrics(serie: dict, buscar, hoje: dt.date, pausa: float, limite: float) -> list:
    url, linhas, paginas = enderecos(serie, hoje)[0], [], 0
    while url:
        if not url.startswith(BASE_COINMETRICS) or paginas >= MAX_PAGINAS:
            raise ValueError("Coin Metrics: paginação inesperada")
        if time.monotonic() >= limite:
            raise TimeoutError("Coin Metrics: prazo esgotado entre páginas")
        pagina, url = fontes.ler_coinmetrics(buscar(url))
        linhas.extend(pagina)
        paginas += 1
        if pausa:
            time.sleep(pausa)
    return linhas


def coletar_coinmetrics(serie: dict, buscar, hoje: dt.date, pausa: float = 0.0) -> tuple[list[list], dict]:
    """Preço realizado (PriceUSD ÷ CapMVRVCur), um ponto por semana, e o MVRV do último dia.

    Segue as páginas da resposta, com prazo total de PRAZO_COINMETRICS. Falha se uma página apontar
    para outro endereço, se o histórico vier truncado (começo tardio ou semanas faltando), se o último
    dia passar de defasagem_max_dias ou se o resultado sair da faixa."""
    limite = time.monotonic() + PRAZO_COINMETRICS
    linhas = com_prazo(lambda: baixar_paginas_coinmetrics(serie, buscar, hoje, pausa, limite), PRAZO_COINMETRICS)
    mvrv = dict((d, m) for d, _, m in linhas)
    pontos = fontes.limpar([(d, p / m) for d, p, m in linhas], hoje.isoformat(), serie.get("inicio"))
    pontos = fontes.reduzir_semanal(pontos)
    if len(pontos) < 2:
        raise ValueError("Coin Metrics: nenhum ponto válido")
    idade = fontes.idade_dias(pontos, hoje.isoformat())
    if idade > serie["defasagem_max_dias"]:
        raise ValueError(f"último ponto há {idade} dias, máximo {serie['defasagem_max_dias']}")
    inicio = dt.date.fromisoformat(serie["inicio"])
    primeiro, fim = (dt.date.fromisoformat(pontos[i][0]) for i in (0, -1))
    esperadas = (fim - inicio).days // 7 + 1
    if (primeiro - inicio).days > FOLGA_INICIO_DIAS or len(pontos) < esperadas * MIN_COBERTURA:
        raise ValueError(f"Coin Metrics: histórico truncado (começa em {primeiro}, {len(pontos)} "
                         f"de cerca de {esperadas} semanas)")
    minimo, maximo = serie["faixa"]
    if any(not minimo <= v <= maximo for _, v in pontos):
        raise ValueError("Coin Metrics: preço realizado fora da faixa plausível")
    ultimo = pontos[-1][0]
    extras = {"mvrv_ultimo": fontes.arredondar(mvrv[ultimo], 4), "mvrv_data": ultimo,
              "licenca": serie["licenca"], "licenca_url": serie["licenca_url"]}
    return fontes.arredondar_pontos(pontos, serie.get("algarismos", 4)), extras


def nome_fonte(serie: dict, catalogo: list[dict]) -> str:
    if serie["fonte"] == "derivada":
        nomes = {s["id"]: s["nome"] for s in catalogo}
        return "Cálculo do market-lab a partir de: " + "; ".join(nomes[i] for i in serie["derivada_de"])
    campos = dict(serie)
    if serie["fonte"] == "frb":
        campos["publicacao"] = PUBLICACOES_FRB[serie["release"]]
    if serie["fonte"] == "composta":  # nomes das fontes dos componentes, sem repetir
        nomes = [NOME_FONTE[c["fonte"]].split(" (")[0] for c in serie["componentes"]]
        campos["fontes_componentes"] = " e ".join(dict.fromkeys(nomes))
    return NOME_FONTE[serie["fonte"]].format(**campos)


def semana_corrente(data_iso: str | None, hoje: dt.date) -> bool:
    """Verdadeiro se a data cai na mesma semana ISO de hoje."""
    return bool(data_iso) and dt.date.fromisoformat(data_iso).isocalendar()[:2] == hoje.isocalendar()[:2]


def bloco(serie: dict, catalogo: list[dict], pontos: list[list], status: str, coletado: str | None,
          hoje: dt.date | None = None) -> dict:
    b = {k: serie.get(k) for k in CAMPOS_BLOCO}
    b["fonte"] = nome_fonte(serie, catalogo)
    b["ultimo_dado"] = pontos[-1][0] if pontos else None
    b["coletado_utc"] = coletado
    b["status"] = status
    if serie["fonte"] == "yahoo":
        # A barra da semana em andamento traz a cotação mais recente, não um fechamento semanal.
        b["ultimo_parcial"] = bool(hoje and pontos and semana_corrente(pontos[-1][0], hoje))
    if serie.get("observacao"):
        b["nota"] = serie["observacao"]
    contagem = serie.get("contagem_fim_de_mes")
    if contagem and pontos:
        resumo = fontes.contar_fins_de_mes([tuple(p) for p in pontos], contagem["limite"])
        if resumo:
            b["contagem_fim_de_mes"] = resumo
    b["pontos"] = pontos
    return b


def _reaproveitar(serie: dict, catalogo: list[dict], anterior: dict | None, hoje: dt.date | None = None,
                  motivo: str | None = None) -> dict:
    """Bloco do arquivo anterior com status "anterior"; sem anterior, bloco vazio "sem dados".

    Com motivo, grava o motivo da falha no bloco (campo "motivo")."""
    antigo = ((anterior or {}).get("series") or {}).get(serie["id"])
    # Bloco antigo obtido no FRED não é reaproveitado: os termos dele proíbem guardar e republicar.
    if antigo and ("FRED" in str(antigo.get("fonte")) or "stlouisfed" in str(antigo.get("url_fonte"))):
        antigo = None
    if antigo and antigo.get("pontos"):
        novo = dict(antigo)
        novo["status"] = "anterior"
        novo.pop("motivo", None)
        if motivo:
            novo["motivo"] = motivo
        # Dia da primeira falha seguida: mantido enquanto a série seguir em "anterior".
        desde = antigo.get("anterior_desde") if antigo.get("status") == "anterior" else None
        novo["anterior_desde"] = desde or (hoje.isoformat() if hoje else None)
        if "ultimo_parcial" in novo:
            novo["ultimo_parcial"] = bool(hoje and semana_corrente(novo.get("ultimo_dado"), hoje))
        return novo
    vazio = bloco(serie, catalogo, [], "sem dados", None)
    if motivo:
        vazio["motivo"] = motivo
    return vazio


def desde_herdado(bases: list[dict], hoje: dt.date | None) -> str | None:
    """Início do status "anterior" de uma derivada: o mais antigo entre as bases "anterior".

    Sem data nas bases, usa o dia da coleta (como _reaproveitar faz na primeira falha)."""
    datas = [b["anterior_desde"] for b in bases if b.get("status") == "anterior" and b.get("anterior_desde")]
    return min(datas) if datas else (hoje.isoformat() if hoje else None)


def reaproveitando(buscar):
    """Guarda as respostas dos endereços que atendem várias séries (só as bem-sucedidas)."""
    guardadas = {}

    def com_memoria(url: str):
        if url not in guardadas:
            if not url.startswith(HOSTS_REAPROVEITADOS):
                return buscar(url)
            guardadas[url] = buscar(url)
        return guardadas[url]
    return com_memoria


def coletar(catalogo: list[dict], buscar=baixar, anterior: dict | None = None,
            agora_utc: dt.datetime | None = None, pausa: float = 0.0) -> dict | None:
    """Monta o conteúdo de mercados.json. Devolve None se todas as séries coletadas falharem."""
    agora_utc = agora_utc or dt.datetime.now(dt.timezone.utc)
    hoje = agora_utc.date()
    carimbo = agora_utc.isoformat(timespec="minutes")
    series, tentadas, obtidas = {}, 0, 0
    buscar = reaproveitando(buscar)
    for s in catalogo:
        if s["fonte"] == "derivada":
            continue
        if s.get("coletar") is False:  # série desligada no catálogo (ver observação)
            series[s["id"]] = bloco(s, catalogo, [], "sem dados", None)
            continue
        opcional = bool(s.get("opcional"))  # não conta para "todas falharam" nem reaproveita bloco antigo
        tentadas += not opcional
        try:
            extras = {}
            if s["fonte"] == "coinmetrics":
                pontos, extras = coletar_coinmetrics(s, buscar, hoje, pausa)
            elif s["fonte"] == "coinpaprika":
                pontos = coletar_instantaneo(s, buscar, hoje, anterior)
            elif s["fonte"] == "composta":
                velho = ((anterior or {}).get("series") or {}).get(s["id"]) or {}
                n_ant = len(velho.get("pontos") or []) if velho.get("status") == "ok" else 0
                pontos, extras = coletar_composta(s, buscar, hoje, pausa, n_ant)
            elif s["fonte"] == "focus":
                velho = ((anterior or {}).get("series") or {}).get(s["id"]) or {}
                pontos = coletar_pesquisa(s, buscar, hoje, pausa, len(velho.get("pontos") or []))
            else:
                pontos = coletar_serie(s, buscar, hoje, pausa)
            series[s["id"]] = bloco(s, catalogo, pontos, "ok", carimbo, hoje)
            if extras:
                pts = series[s["id"]].pop("pontos")
                series[s["id"]].update(extras)
                series[s["id"]]["pontos"] = pts  # "pontos" fica por último no bloco
            obtidas += not opcional
        except Exception as e:  # noqa: BLE001 - falha de rede/formato vira "anterior" ou "sem dados"
            motivo = f"{type(e).__name__}: {e}"
            print(f"[aviso] {s['id']} ({s['fonte']} {s['codigo']}): {motivo}", file=sys.stderr)
            # Série acumulativa também reaproveita o bloco anterior: perder o histórico não tem volta.
            reaproveita = anterior if (not opcional or s.get("acumulativa")) else None
            series[s["id"]] = _reaproveitar(s, catalogo, reaproveita, hoje, motivo[:300])
    if tentadas and obtidas == 0:
        return None
    for s in catalogo:
        if s["fonte"] != "derivada":
            continue
        bases = [series.get(i) for i in s["derivada_de"]]
        if any(b is None or not b["pontos"] for b in bases):
            series[s["id"]] = _reaproveitar(s, catalogo, anterior, hoje)
            continue
        try:
            pontos = fontes.limpar(fontes.calcular_derivada(s["calculo"], [b["pontos"] for b in bases]),
                                   hoje.isoformat())
            if not pontos:
                raise ValueError("derivada sem pontos")
        except Exception as e:  # noqa: BLE001
            print(f"[aviso] {s['id']} (derivada): {e}", file=sys.stderr)
            series[s["id"]] = _reaproveitar(s, catalogo, anterior, hoje)
            continue
        herdado = "anterior" if any(b["status"] == "anterior" for b in bases) else "ok"
        coletado = min((b["coletado_utc"] for b in bases if b.get("coletado_utc")), default=carimbo)
        series[s["id"]] = bloco(s, catalogo, fontes.arredondar_pontos(pontos, 4), herdado, coletado)
        if herdado == "anterior":  # alimenta o aviso de dado antigo da página (3 dias ou mais)
            series[s["id"]]["anterior_desde"] = desde_herdado(bases, hoje)
    ordenadas = {s["id"]: series[s["id"]] for s in catalogo}
    return {
        "gerado_utc": carimbo,
        "gerado_brt": agora_utc.astimezone(BRT).strftime("%d/%m/%Y %H:%M"),
        "series_ok": sum(1 for b in ordenadas.values() if b["status"] == "ok"),
        "series_total": len(ordenadas),
        "series": ordenadas,
    }


def ler_anterior(caminho: str) -> dict | None:
    try:
        with open(caminho, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def gravar(saida: dict, caminho: str) -> None:
    """Grava em formato compacto, primeiro em arquivo temporário (não deixa arquivo pela metade)."""
    os.makedirs(os.path.dirname(os.path.abspath(caminho)), exist_ok=True)
    tmp = caminho + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(saida, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, caminho)


def main(buscar=baixar, caminho_saida: str | None = None, caminho_anterior: str | None = None,
         pausa: float = 0.4) -> int:
    caminho_saida = caminho_saida or SAIDA
    anterior = ler_anterior(caminho_anterior or (ANTERIOR if caminho_saida == SAIDA else caminho_saida))
    saida = coletar(carregar_catalogo(), buscar, anterior, pausa=pausa)
    if saida is None:
        print("Nenhuma série coletada; arquivo anterior mantido.", file=sys.stderr)
        return 1
    gravar(saida, caminho_saida)
    cont = {}
    for b in saida["series"].values():
        cont[b["status"]] = cont.get(b["status"], 0) + 1
    print(f"ok: {saida['series_ok']}/{saida['series_total']} séries; {cont}; gravado em {caminho_saida}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
