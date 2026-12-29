"""Funções puras do painel Mercados e ciclos: leitura das respostas de cada fonte,
limpeza, redução de frequência e séries derivadas. Nenhuma função aqui usa rede.

Cada leitor recebe a resposta bruta (texto; zip em bytes no Federal Reserve Board e no BIS) e devolve [(data_iso, valor)] em ordem
crescente de data. Sem dependências externas (biblioteca padrão).
"""
from __future__ import annotations

import bisect
import calendar
import csv
import datetime as dt
import io
import json
import math
import re
import struct
import xml.etree.ElementTree as ET
import zipfile
from zoneinfo import ZoneInfo

# ---------------------------------------------------------------- utilidades


def _numero(bruto) -> float | None:
    """Converte para float; devolve None para vazio, ".", nulo ou não numérico."""
    if bruto is None:
        return None
    if isinstance(bruto, (int, float)):
        v = float(bruto)
    else:
        txt = str(bruto).strip()
        if txt in ("", ".", "-", "NaN", "null"):
            return None
        try:
            v = float(txt)
        except ValueError:
            return None
    return v if math.isfinite(v) else None


def _ordenar(pontos: list[tuple[str, float]]) -> list[tuple[str, float]]:
    """Ordena por data e elimina datas repetidas (fica o último valor recebido)."""
    return sorted(dict(pontos).items())


def data_do_periodo(periodo: str, fim_do_mes: bool = False) -> str:
    """Normaliza o período da fonte para AAAA-MM-DD.

    Aceita AAAA-MM-DD, AAAA-MM (vira dia 1, ou o último dia com fim_do_mes) e AAAA-Wss (semana ISO; vira a sexta-feira,
    dia de referência do balanço semanal do Eurosistema)."""
    p = periodo.strip()
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", p):
        return dt.date.fromisoformat(p).isoformat()
    if re.fullmatch(r"\d{4}-\d{2}", p):
        ano, mes = int(p[:4]), int(p[5:])
        return dt.date(ano, mes, calendar.monthrange(ano, mes)[1] if fim_do_mes else 1).isoformat()
    m = re.fullmatch(r"(\d{4})-W(\d{1,2})", p)
    if m:
        return dt.date.fromisocalendar(int(m.group(1)), int(m.group(2)), 5).isoformat()
    raise ValueError(f"período não reconhecido: {periodo!r}")


# ---------------------------------------------------------------- leitores por fonte


def ler_yahoo(texto: str, granularidade: str | None = "1wk") -> list[tuple[str, float]]:
    """Endpoint chart do Yahoo Finance: preço de fechamento (sem ajuste por dividendos).

    Fechamentos nulos são descartados. Se a resposta informar granularidade diferente da
    pedida (o Yahoo troca semanal por mensal/trimestral em certos pedidos), a leitura falha.

    A data é calculada no fuso da bolsa (meta.exchangeTimezoneName, que respeita o horário
    de verão de cada data). Só se não houver nome de fuso usa-se meta.gmtoffset, que é o
    deslocamento do momento da coleta e erra uma hora metade do ano; sem isso, a barra
    semanal de Nova York ou Lisboa cairia no domingo da semana anterior."""
    dados = json.loads(texto)
    res = dados["chart"]["result"][0]
    meta = res.get("meta") or {}
    recebida = meta.get("dataGranularity")
    if granularidade and recebida and recebida != granularidade:
        raise ValueError(f"Yahoo: granularidade {recebida!r}, esperada {granularidade!r}")
    desloc = int(meta.get("gmtoffset") or 0)
    fuso = None
    nome_fuso = meta.get("exchangeTimezoneName")
    if nome_fuso:
        try:
            fuso = ZoneInfo(nome_fuso)
        except Exception:  # noqa: BLE001 - nome desconhecido: cai no deslocamento fixo
            fuso = None
    fechamentos = res["indicators"]["quote"][0]["close"]
    pontos = []
    for t, p in zip(res["timestamp"], fechamentos):
        v = _numero(p)
        if v is None:
            continue
        if fuso is not None:
            data = dt.datetime.fromtimestamp(t, fuso).date().isoformat()
        else:
            data = dt.datetime.fromtimestamp(t + desloc, dt.timezone.utc).date().isoformat()
        pontos.append((data, v))
    if not pontos:
        raise ValueError("Yahoo: resposta sem preços")
    return _ordenar(pontos)


def ler_tesouro(texto: str, coluna: str) -> list[tuple[str, float]]:
    """CSV anual das taxas "Daily Treasury Par Yield Curve Rates" (Date em mm/dd/aaaa).

    `coluna` é o nome no cabeçalho ("2 Yr", "10 Yr") ou a diferença entre duas colunas
    ("10 Yr - 2 Yr", só nas datas com as duas). As colunas mudam de um ano para outro, por
    isso são localizadas pelo nome. Ano ainda sem dados devolve lista vazia (quem chama decide)."""
    if not texto.strip():
        return []
    leitor = csv.DictReader(io.StringIO(texto.strip()))
    colunas = coluna.split(" - ")
    if not leitor.fieldnames or any(c not in leitor.fieldnames for c in ["Date"] + colunas):
        raise ValueError("Tesouro: cabeçalho inesperado")
    pontos = []
    for lin in leitor:
        valores = [_numero(lin[c]) for c in colunas]
        if any(v is None for v in valores):
            continue
        m, d, a = lin["Date"].split("/")
        valor = valores[0] if len(valores) == 1 else round(valores[0] - valores[1], 2)
        pontos.append((dt.date(int(a), int(m), int(d)).isoformat(), valor))
    return _ordenar(pontos)


def ler_bls(texto: str) -> list[tuple[str, float]]:
    """JSON da API pública do BLS (uma série mensal). Mês sem valor ("-") fica de fora.

    Janela ainda sem dados devolve lista vazia (quem chama decide)."""
    dados = json.loads(texto)
    if dados.get("status") != "REQUEST_SUCCEEDED":  # ex.: limite diário da API sem cadastro
        raise ValueError(f"BLS: {dados.get('status')}: {' '.join(dados.get('message') or [])[:200]}")
    pontos = []
    for item in dados["Results"]["series"][0]["data"]:
        mes = re.fullmatch(r"M(0[1-9]|1[0-2])", item.get("period", ""))  # M13 é a média anual
        v = _numero(item.get("value"))
        if mes and v is not None:
            pontos.append((dt.date(int(item["year"]), int(mes.group(1)), 1).isoformat(), v))
    return _ordenar(pontos)


def ler_frb(conteudo: bytes, codigo: str, unit_mult: float) -> list[tuple[str, float]]:
    """Zip com o XML (SDMX) de uma publicação do Federal Reserve Board; lê a série `codigo`.

    Confere o multiplicador da unidade (UNIT_MULT). Observações sem dado (OBS_STATUS "N...")
    ficam de fora. Séries mensais vêm datadas no último dia do mês e passam ao dia 1.
    O XML é lido em fluxo (o do H.4.1 passa de 100 MB descompactado)."""
    with zipfile.ZipFile(io.BytesIO(conteudo)) as z:
        nomes = [n for n in z.namelist() if n.endswith("_data.xml")]
        if len(nomes) != 1:
            raise ValueError("Federal Reserve Board: zip sem o arquivo de dados esperado")
        with z.open(nomes[0]) as f:
            for _, el in ET.iterparse(f):
                if el.tag.rsplit("}", 1)[-1] != "Series":
                    continue
                if el.get("SERIES_NAME") != codigo:
                    el.clear()
                    continue
                if float(el.get("UNIT_MULT")) != float(unit_mult):
                    raise ValueError(f"Federal Reserve Board: {codigo} com multiplicador {el.get('UNIT_MULT')}")
                mensal = codigo.endswith(".M")
                pontos = []
                for obs in el:
                    if obs.tag.rsplit("}", 1)[-1] != "Obs" or obs.get("OBS_STATUS", "").startswith("N"):
                        continue
                    v = _numero(obs.get("OBS_VALUE"))
                    if v is None:
                        continue
                    data = data_do_periodo(obs.get("TIME_PERIOD"))
                    pontos.append((data[:8] + "01" if mensal else data, v))
                if not pontos:
                    raise ValueError(f"Federal Reserve Board: {codigo} sem valores")
                return _ordenar(pontos)
    raise ValueError(f"Federal Reserve Board: série {codigo} não encontrada")


def ler_sofr(texto: str) -> list[tuple[str, float]]:
    """JSON da API de mercados do New York Fed (rates/secured/sofr)."""
    pontos = []
    for item in json.loads(texto)["refRates"]:
        v = _numero(item.get("percentRate"))
        if item.get("type") == "SOFR" and v is not None:
            pontos.append((data_do_periodo(item["effectiveDate"]), v))
    if not pontos:
        raise ValueError("New York Fed: SOFR sem valores")
    return _ordenar(pontos)


def ler_teto_fed(texto: str) -> list[tuple[str, float]]:
    """Juro básico dos EUA: teto da faixa do Fed (API de mercados do New York Fed, rates/unsecured/effr).

    Cada dia útil da taxa efetiva traz a faixa em vigor: targetRateFrom (piso) e targetRateTo (teto). Até 15/12/2008
    o Fed fixava um valor só, que vem em targetRateFrom. Depois disso, um dia sem teto é ignorado: usar o piso no lugar
    dele criaria uma queda de juro que não houve."""
    pontos = []
    for item in json.loads(texto)["refRates"]:
        data = data_do_periodo(item["effectiveDate"])
        v = _numero(item.get("targetRateTo"))
        if v is None and data <= "2008-12-15":
            v = _numero(item.get("targetRateFrom"))
        if item.get("type") == "EFFR" and v is not None:
            pontos.append((data, v))
    if not pontos:
        raise ValueError("New York Fed: juro básico sem valores")
    return _ordenar(pontos)


def ler_onrrp(texto: str) -> list[tuple[str, float]]:
    """Recompra reversa de um dia (API de mercados do New York Fed, rp/results), em US$ bilhões.

    Soma, por dia, o valor aceito em títulos do Tesouro nas operações de um dia da facilidade:
    taxa fixa ou leilão de preço único (usado em 30/09/2014, quando o limite foi atingido).
    Exercícios de pequeno valor (outros métodos) e operações a prazo ficam de fora."""
    soma: dict[str, float] = {}
    for op in json.loads(texto)["repo"]["operations"]:
        if ((op.get("operationType"), op.get("term"), op.get("auctionStatus")) != ("Reverse Repo", "Overnight", "Results")
                or op.get("operationMethod") not in ("Fixed Rate", "Single Price")):
            continue
        for det in op.get("details") or []:
            v = _numero(det.get("amtAccepted"))
            if det.get("securityType") == "Treasury" and v is not None:
                data = data_do_periodo(op["operationDate"])
                soma[data] = soma.get(data, 0.0) + v
    if not soma:
        raise ValueError("New York Fed: recompra reversa sem valores")
    return _ordenar([(d, v / 1e9) for d, v in soma.items()])


def ler_bea(texto: str, codigo: str) -> list[tuple[str, float]]:
    """Arquivo NipaDataQ.txt do BEA ("%SeriesCode,Period,Value"; valor com vírgula de milhar).

    Devolve a série `codigo` na unidade do arquivo, datada no primeiro dia do trimestre."""
    linhas = io.StringIO(texto)
    if not linhas.readline().startswith("%SeriesCode,Period,Value"):
        raise ValueError("BEA: cabeçalho inesperado")
    pontos = []
    for lin in csv.reader(linhas):
        if len(lin) < 3 or lin[0] != codigo:
            continue
        m = re.fullmatch(r"(\d{4})Q([1-4])", lin[1])
        v = _numero(lin[2].replace(",", ""))
        if m and v is not None:
            pontos.append((dt.date(int(m.group(1)), 3 * int(m.group(2)) - 2, 1).isoformat(), v))
    if not pontos:
        raise ValueError(f"BEA: série {codigo} sem valores")
    return _ordenar(pontos)


def ler_bcb(texto: str) -> list[tuple[str, float]]:
    """SGS do Banco Central: [{"data": "dd/mm/aaaa", "valor": "1.23"}]; valor pode ser nulo.

    A ordem recebida não é confiável (SGS 27810) e podem vir datas futuras (SGS 432);
    aqui só se ordena, o corte de datas futuras é feito em limpar()."""
    dados = json.loads(texto)
    if not isinstance(dados, list):
        raise ValueError("BCB: resposta não é uma lista")
    pontos = []
    for item in dados:
        v = _numero(item.get("valor"))
        if v is None:
            continue
        d, m, a = item["data"].split("/")
        pontos.append((dt.date(int(a), int(m), int(d)).isoformat(), v))
    if not pontos:
        raise ValueError("BCB: resposta sem valores")
    return _ordenar(pontos)


def ler_focus(texto: str) -> list[tuple[str, float]]:
    """Selic esperada para um ano depois, a partir da pesquisa Focus (dados abertos do Banco Central, expectativas anuais).

    Em cada dia útil a pesquisa traz a mediana das respostas para a Selic no fim de cada ano (DataReferencia). Um ano depois
    do dia da pesquisa cai entre o fim deste ano e o do próximo; o valor é a média das duas medianas, em que a deste ano
    pesa a parte do ano que ainda falta. Depois da última reunião do Copom no ano, a pesquisa deixa de trazer o ano
    corrente, e vale a última mediana dele. Janela ainda sem dados devolve lista vazia (quem chama decide)."""
    medianas: dict[str, dict[int, float]] = {}
    for item in json.loads(texto)["value"]:
        v, ano = _numero(item["Mediana"]), int(item["DataReferencia"])
        if v is not None and medianas.setdefault(data_do_periodo(item["Data"]), {}).setdefault(ano, v) != v:
            raise ValueError(f"Focus: duas medianas para {ano} em {item['Data']}")
    pontos, deste_ano = [], {}
    for data, m in sorted(medianas.items()):
        ano = int(data[:4])
        if ano in m:
            deste_ano[ano] = m[ano]
        if ano in deste_ano and ano + 1 in m:
            falta = (dt.date(ano, 12, 31) - dt.date.fromisoformat(data)).days / 365
            pontos.append((data, falta * deste_ano[ano] + (1 - falta) * m[ano + 1]))
    return pontos


def ler_eurostat(texto: str) -> list[tuple[str, float]]:
    """JSON-stat do Eurostat com uma única série (todas as dimensões fixas, menos o tempo).

    'value' é um dicionário posição -> valor; a posição vem de dimension.time.category.index."""
    dados = json.loads(texto)
    tamanhos = dados.get("size") or []
    ids = dados.get("id") or []
    if "time" not in ids or any(n != 1 for i, n in zip(ids, tamanhos) if i != "time"):
        raise ValueError("Eurostat: esperava uma única série por chamada")
    indice = dados["dimension"]["time"]["category"]["index"]
    valores = dados.get("value") or {}
    if isinstance(valores, list):
        valores = {str(i): v for i, v in enumerate(valores)}
    pontos = []
    for periodo, pos in indice.items():
        v = _numero(valores.get(str(pos)))
        if v is None:
            continue
        pontos.append((data_do_periodo(periodo), v))
    if not pontos:
        raise ValueError("Eurostat: resposta sem valores")
    return _ordenar(pontos)


def ler_bce(texto: str) -> list[tuple[str, float]]:
    """CSV (format=csvdata) do portal de dados do BCE.

    As colunas TIME_PERIOD e OBS_VALUE são localizadas pelo nome do cabeçalho (a posição muda
    de um fluxo para outro e há campos entre aspas com vírgulas). Mensal "2026-08" vira o
    último dia do mês (estoque de fim de mês); semanal "2026-W45" vira a sexta-feira da semana ISO."""
    pontos = []
    for lin in csv.DictReader(io.StringIO(texto, newline="")):
        v = _numero(lin.get("OBS_VALUE"))
        if v is None or not lin.get("TIME_PERIOD"):
            continue
        pontos.append((data_do_periodo(lin["TIME_PERIOD"], fim_do_mes=True), v))
    if not pontos:
        raise ValueError("BCE: resposta sem valores")
    return _ordenar(pontos)


def ler_bis(conteudo: bytes, codigo: str, documentados: list | None = None) -> list[tuple[str, float]]:
    """Zip com o CSV "flat" de um conjunto do BIS; lê a série `codigo`, escrita como FREQUÊNCIA.PAÍS ("D.JP").

    O arquivo traz todos os países e passa de 400 MB descompactado: é lido em fluxo, e só as linhas que podem ser da
    série são interpretadas. As colunas vêm como "FREQ:Frequency", e os valores delas como "D: Daily".

    `documentados`: [[data, valor], ...] do catálogo, lidos em documento do banco central, para as épocas em que ele não fixou
    um juro e o BIS não traz valor. Cada um entra como um ponto e vale até o próximo; data que o BIS já tem não é trocada."""
    frequencia, pais = codigo.split(".")
    marcas, pontos = (f",{frequencia}: ".encode(), f",{pais}: ".encode()), []
    with zipfile.ZipFile(io.BytesIO(conteudo)) as z, z.open(z.namelist()[0]) as f:
        cabecalho = [c.split(":")[0] for c in next(csv.reader([f.readline().decode("utf-8-sig")]), [])]
        campos = ("FREQ", "REF_AREA", "TIME_PERIOD", "OBS_VALUE")
        if any(c not in cabecalho for c in campos):
            raise ValueError("BIS: cabeçalho inesperado")
        i_freq, i_pais, i_data, i_valor = map(cabecalho.index, campos)
        for bruta in f:
            if marcas[0] not in bruta or marcas[1] not in bruta:
                continue
            lin = next(csv.reader([bruta.decode("utf-8")]))
            v = _numero(lin[i_valor])
            if v is not None and lin[i_freq].startswith(frequencia + ":") and lin[i_pais].startswith(pais + ":"):
                pontos.append((data_do_periodo(lin[i_data]), v))
    if not pontos:
        raise ValueError(f"BIS: série {codigo} sem valores")
    return _ordenar([(d, float(v)) for d, v in documentados or []] + pontos)


def ler_estat(texto: str) -> list[tuple[str, float]]:
    """JSON do Statistics Dashboard (Statistics Bureau of Japan): uma série mensal do país inteiro, sem ajuste sazonal.

    O período vem como AAAAMM00; trimestre, ano, cidade e série ajustada ficam de fora mesmo que a resposta os traga."""
    dados = json.loads(texto)["GET_STATS"]
    if str(dados["RESULT"]["status"]) != "0":
        raise ValueError(f"Statistics Dashboard: {dados['RESULT'].get('errorMsg')}")
    pontos = []
    for item in dados["STATISTICAL_DATA"]["DATA_INF"]["DATA_OBJ"]:
        x = item["VALUE"]
        v = _numero(x.get("$"))
        if v is not None and (x["@cycle"], x["@regionCode"], x["@isSeasonal"]) == ("1", "00000", "1"):
            pontos.append((data_do_periodo(f"{x['@time'][:4]}-{x['@time'][4:6]}"), v))
    if not pontos:
        raise ValueError("Statistics Dashboard: série sem valores")
    return _ordenar(pontos)


def ler_ocde(texto: str, codigo: str) -> list[tuple[str, float]]:
    """CSV (format=csvfile) da API da OCDE: uma série mensal, em ordem qualquer. `codigo` é a chave inteira da série, e linha de
    outra série (o índice, a variação no mês) fica de fora mesmo que a resposta a traga."""
    colunas = ("REF_AREA", "FREQ", "METHODOLOGY", "MEASURE", "UNIT_MEASURE", "EXPENDITURE", "ADJUSTMENT", "TRANSFORMATION")
    pontos = []
    for lin in csv.DictReader(io.StringIO(texto, newline="")):
        v = _numero(lin.get("OBS_VALUE"))
        if v is not None and ".".join(lin.get(c) or "" for c in colunas) == codigo:
            pontos.append((data_do_periodo(lin["TIME_PERIOD"]), v))
    if not pontos:
        raise ValueError(f"OCDE: série {codigo} sem valores")
    return _ordenar(pontos)


def ler_coinmetrics(texto: str) -> tuple[list[tuple[str, float, float]], str | None]:
    """Uma página de /v4/timeseries/asset-metrics (PriceUSD e CapMVRVCur, diárias).

    Devolve ([(data_iso, preço, mvrv)], endereço da próxima página ou None). Dias sem uma das duas
    métricas, ou com valor não positivo, são descartados."""
    dados = json.loads(texto)
    linhas = dados.get("data") if isinstance(dados, dict) else None
    if not isinstance(linhas, list):
        raise ValueError("Coin Metrics: resposta sem a lista 'data'")
    out = []
    for item in linhas:
        preco, mvrv = _numero(item.get("PriceUSD")), _numero(item.get("CapMVRVCur"))
        if preco is None or mvrv is None or preco <= 0 or mvrv <= 0:
            continue
        out.append((data_do_periodo(str(item["time"])[:10]), preco, mvrv))
    return out, dados.get("next_page_url")


def ler_coinpaprika(texto: str, hoje_iso: str, tolerancia_dias: int = 2) -> tuple[str, float, float]:
    """Instantâneo do /global do CoinPaprika: (data UTC de last_updated, valor de mercado total em US$,
    dominância do Bitcoin em %). Falha se faltar campo, se o valor não for plausível ou se o dado for velho.

    O endpoint devolve só o valor atual (não há histórico): o histórico é formado pela coleta diária."""
    dados = json.loads(texto)
    if not isinstance(dados, dict):
        raise ValueError("CoinPaprika: resposta não é um objeto")
    total, dom, quando = (_numero(dados.get("market_cap_usd")), _numero(dados.get("bitcoin_dominance_percentage")),
                          _numero(dados.get("last_updated")))
    if total is None or dom is None or quando is None:
        raise ValueError("CoinPaprika: faltam market_cap_usd, bitcoin_dominance_percentage ou last_updated")
    if not total > 1e10 or not 0 < dom < 100:
        raise ValueError(f"CoinPaprika: valores implausíveis (total={total}, dominância={dom})")
    data = dt.datetime.fromtimestamp(quando, dt.timezone.utc).date()
    if not 0 <= (dt.date.fromisoformat(hoje_iso) - data).days <= tolerancia_dias:
        raise ValueError(f"CoinPaprika: last_updated de {data.isoformat()} fora da tolerância")
    return data.isoformat(), total, dom


# ---------------------------------------------------------------- Shiller (planilha .xls, formato BIFF8)


def _fluxo_ole2(conteudo: bytes, nomes: tuple[str, ...]) -> bytes:
    """Extrai de um arquivo OLE2 (o contêiner do .xls) o fluxo com um dos nomes dados (só fluxos grandes)."""
    if conteudo[:8] != b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
        raise ValueError("Shiller: o arquivo não é uma planilha .xls (OLE2)")
    tam = 1 << struct.unpack_from("<H", conteudo, 30)[0]
    dir_ini, = struct.unpack_from("<I", conteudo, 48)
    corte, = struct.unpack_from("<I", conteudo, 56)
    difat_ini, n_difat = struct.unpack_from("<II", conteudo, 68)
    difat = list(struct.unpack_from("<109I", conteudo, 76))
    por_setor = tam // 4

    def setor(i: int) -> bytes:
        return conteudo[(i + 1) * tam:(i + 2) * tam]

    for _ in range(n_difat):
        bloco = struct.unpack("<%dI" % por_setor, setor(difat_ini))
        difat.extend(bloco[:-1])
        difat_ini = bloco[-1]
    fat: list[int] = []
    for i in difat:
        if i < 0xFFFFFFFA:
            fat.extend(struct.unpack("<%dI" % por_setor, setor(i)))

    def cadeia(ini: int) -> bytes:
        partes, vistos = [], set()
        while ini < 0xFFFFFFFA:
            if ini in vistos or ini >= len(fat):
                raise ValueError("Shiller: cadeia de setores inválida")
            vistos.add(ini)
            partes.append(setor(ini))
            ini = fat[ini]
        return b"".join(partes)

    diretorio = cadeia(dir_ini)
    for k in range(0, len(diretorio) - 127, 128):
        reg = diretorio[k:k + 128]
        n, = struct.unpack_from("<H", reg, 64)
        nome = reg[:max(n - 2, 0)].decode("utf-16-le", "replace")
        if reg[66] == 2 and nome in nomes:
            ini, tamanho = struct.unpack_from("<IQ", reg, 116)
            if tamanho < corte:
                raise ValueError("Shiller: fluxo pequeno demais (mini fluxo não tratado)")
            return cadeia(ini)[:tamanho]
    raise ValueError("Shiller: fluxo da planilha não encontrado")


def _rk(bruto: int) -> float:
    if bruto & 2:
        v = float(bruto >> 2 if bruto < 0x80000000 else (bruto >> 2) - (1 << 30))
    else:
        v = struct.unpack("<d", struct.pack("<Q", (bruto & 0xFFFFFFFC) << 32))[0]
    return v / 100 if bruto & 1 else v


def celulas_xls(conteudo: bytes, aba: str) -> dict[tuple[int, int], float]:
    """Células numéricas (linha, coluna) -> valor de uma aba de planilha .xls (BIFF8). Texto e vazio são ignorados."""
    fluxo = _fluxo_ole2(conteudo, ("Workbook", "Book"))

    def registros(inicio: int):
        pos = inicio
        while pos + 4 <= len(fluxo):
            tipo, n = struct.unpack_from("<HH", fluxo, pos)
            yield tipo, fluxo[pos + 4:pos + 4 + n]
            pos += 4 + n

    inicio_aba = None
    for tipo, dados in registros(0):
        if tipo == 0x85:  # BOUNDSHEET
            deslocamento, = struct.unpack_from("<I", dados, 0)
            n, opcoes = dados[6], dados[7]
            nome = dados[8:8 + n * (2 if opcoes & 1 else 1)].decode("utf-16-le" if opcoes & 1 else "latin-1")
            if nome == aba:
                inicio_aba = deslocamento
        if tipo == 0x0A:  # EOF das globais
            break
    if inicio_aba is None:
        raise ValueError(f"Shiller: aba {aba!r} não encontrada")
    out: dict[tuple[int, int], float] = {}
    profundidade = 0
    for tipo, dados in registros(inicio_aba):
        if tipo == 0x809:  # BOF
            profundidade += 1
        elif tipo == 0x0A:
            profundidade -= 1
            if profundidade <= 0:
                break
        elif tipo == 0x203 and len(dados) >= 14:  # NUMBER
            lin, col = struct.unpack_from("<HH", dados, 0)
            out[(lin, col)] = struct.unpack_from("<d", dados, 6)[0]
        elif tipo == 0x27E and len(dados) >= 10:  # RK
            lin, col = struct.unpack_from("<HH", dados, 0)
            out[(lin, col)] = _rk(struct.unpack_from("<I", dados, 6)[0])
        elif tipo == 0xBD and len(dados) >= 6:  # MULRK
            lin, col = struct.unpack_from("<HH", dados, 0)
            for k in range((len(dados) - 6) // 6):
                out[(lin, col + k)] = _rk(struct.unpack_from("<I", dados, 4 + 6 * k + 2)[0])
        elif tipo == 0x06 and len(dados) >= 14 and dados[12:14] != b"\xff\xff":  # FORMULA com resultado numérico
            lin, col = struct.unpack_from("<HH", dados, 0)
            out[(lin, col)] = struct.unpack_from("<d", dados, 6)[0]
    return out


def ler_shiller(conteudo: bytes, codigo: str) -> list[tuple[str, float]]:
    """Planilha ie_data.xls de Robert Shiller (aba Data; mensal desde 1871).

    Colunas: A data (AAAA.MM; outubro vem como AAAA.1), B preço do S&P (média mensal), C dividendo por ação
    (anualizado, soma dos quatro trimestres do S&P), F fração do ano. `codigo` "D/P" devolve o rendimento em
    dividendos em % a.a. (C ÷ B × 100), datado no dia 1 do mês; meses sem dividendo ainda publicado ficam de fora."""
    if codigo != "D/P":
        raise ValueError(f"Shiller: código desconhecido {codigo!r}")
    cel = celulas_xls(conteudo, "Data")
    # O cabeçalho é texto (não lido); confere a estrutura pelo padrão das colunas A e F e pelo primeiro mês.
    linhas = sorted({lin for lin, col in cel if col == 0})
    if not linhas or abs(cel[(linhas[0], 0)] - 1871.01) > 1e-6:
        raise ValueError("Shiller: a primeira linha de dados não é janeiro de 1871 (estrutura mudou?)")
    pontos = []
    for lin in linhas:
        x = cel[(lin, 0)]
        ano = int(x)
        mes = round((x - ano) * 100)
        fracao = cel.get((lin, 5))
        if not 1 <= mes <= 12 or fracao is None or abs(fracao - (ano + (mes - 0.5) / 12)) > 0.05:
            raise ValueError(f"Shiller: data fora do padrão na linha {lin + 1}: {x}")
        preco, dividendo = cel.get((lin, 1)), cel.get((lin, 2))
        if preco is None or dividendo is None or preco <= 0:
            continue
        pontos.append((dt.date(ano, mes, 1).isoformat(), dividendo / preco * 100))
    if not pontos:
        raise ValueError("Shiller: sem valores")
    return _ordenar(pontos)


LEITORES = {"yahoo": ler_yahoo, "bcb": ler_bcb, "focus": ler_focus, "eurostat": ler_eurostat, "bce": ler_bce, "estat": ler_estat}

# ---------------------------------------------------------------- limpeza e redução


def limpar(pontos, hoje_iso: str, inicio_iso: str | None = None) -> list[tuple[str, float]]:
    """Ordena, elimina repetidas, corta datas futuras e anteriores ao início pedido."""
    return [(d, v) for d, v in _ordenar([(d, v) for d, v in pontos])
            if d <= hoje_iso and (inicio_iso is None or d >= inicio_iso)]


def reduzir_semanal(pontos, manter_fim_de_mes: bool = False, manter_mudancas: bool = False) -> list[tuple[str, float]]:
    """Fica com o último ponto de cada semana ISO; a data é a data real desse ponto.

    Com manter_fim_de_mes, o último ponto de cada mês também é mantido; com manter_mudancas, o primeiro dia de cada valor novo."""
    pontos = _ordenar(pontos)
    manter, anterior = {}, None
    for d, v in pontos:
        if manter_mudancas and v != anterior:
            manter[("v", d)] = (d, v)
        anterior = v
        data = dt.date.fromisoformat(d)
        manter[("s",) + tuple(data.isocalendar()[:2])] = (d, v)
        if manter_fim_de_mes:
            manter[("m", data.year, data.month)] = (d, v)
    return _ordenar(list(manter.values()))


def arredondar(valor: float, algarismos: int = 4) -> float | int:
    """Arredonda para N algarismos significativos (reduz o tamanho do arquivo)."""
    if valor == 0 or not math.isfinite(valor):
        return 0
    casas = algarismos - 1 - int(math.floor(math.log10(abs(valor))))
    r = round(valor, casas)
    return int(r) if casas <= 0 else r


def arredondar_pontos(pontos, algarismos: int = 4) -> list[list]:
    return [[d, arredondar(v, algarismos)] for d, v in pontos]


# ---------------------------------------------------------------- séries derivadas


def _um_ano_antes(data: dt.date) -> dt.date:
    try:
        return data.replace(year=data.year - 1)
    except ValueError:  # 29 de fevereiro
        return data.replace(year=data.year - 1, day=28)


def variacao_12m(pontos, tolerancia_dias: int = 6) -> list[tuple[str, float]]:
    """Variação % frente ao ponto de um ano antes.

    Usa o ponto mais próximo da mesma data do ano anterior; se ele estiver a mais de
    tolerancia_dias do alvo (buraco na série), não calcula."""
    pontos = _ordenar(pontos)
    datas = [d for d, _ in pontos]
    saida = []
    for d, v in pontos:
        alvo = _um_ano_antes(dt.date.fromisoformat(d))
        i = bisect.bisect_right(datas, alvo.isoformat())
        vizinhos = [pontos[j] for j in (i - 1, i) if 0 <= j < len(pontos) and pontos[j][0] < d]
        if not vizinhos:
            continue
        d0, v0 = min(vizinhos, key=lambda p: abs((dt.date.fromisoformat(p[0]) - alvo).days))
        if abs((dt.date.fromisoformat(d0) - alvo).days) > tolerancia_dias or v0 <= 0:
            continue
        saida.append((d, (v / v0 - 1) * 100))
    return saida


def fim_de_mes(pontos) -> dict[str, float]:
    """Último valor de cada mês: {"AAAA-MM": valor}."""
    return {d[:7]: v for d, v in _ordenar(pontos)}


def juro_real(taxa, inflacao_12m) -> list[tuple[str, float]]:
    """Juro real ex-post aproximado: taxa no fim do mês menos inflação em 12 meses do mesmo mês.

    Diferença simples (não a fórmula de Fisher). Data do ponto = data do ponto de inflação."""
    taxa_mes = fim_de_mes(taxa)
    return [(d, taxa_mes[d[:7]] - v) for d, v in _ordenar(inflacao_12m) if d[:7] in taxa_mes]


def razao(numerador, denominador) -> list[tuple[str, float]]:
    """Razão entre duas séries, nas datas em que as duas têm ponto (mesma data exata).

    Usada para comparar dois preços de ativos (ex.: setor defensivo sobre setor de
    crescimento): valor > 1 significa que o numerador custa mais que o denominador."""
    den = dict(_ordenar(denominador))
    saida = []
    for d, v in _ordenar(numerador):
        w = den.get(d)
        if w is None or w <= 0:
            continue
        saida.append((d, v / w))
    return saida


def media_movel(pontos, janela: int = 200) -> list[tuple[str, float]]:
    """Média simples dos últimos `janela` pontos, emitida só quando a janela está completa.

    Para dados semanais, janela=200 é a média de 200 semanas. Data do ponto = data do
    fechamento da última semana da janela."""
    pontos = _ordenar(pontos)
    saida = []
    soma = 0.0
    for i, (d, v) in enumerate(pontos):
        soma += v
        if i >= janela:
            soma -= pontos[i - janela][1]
        if i >= janela - 1:
            saida.append((d, soma / janela))
    return saida


# ---------------------------------------------------------------- séries compostas (várias leituras de fonte)


def inicio_do_trimestre(data_iso: str) -> str:
    """Primeiro dia do trimestre da data (o PIB trimestral é datado por esse dia)."""
    d = dt.date.fromisoformat(data_iso)
    return dt.date(d.year, 3 * ((d.month - 1) // 3) + 1, 1).isoformat()


def razao_trimestral(numerador, denominador, fator: float = 1.0) -> list[tuple[str, float]]:
    """Razão de uma série semanal ou diária por uma trimestral, em % (× 100).

    Para cada ponto do numerador usa o denominador do trimestre da data do ponto; se esse
    trimestre ainda não foi publicado, usa o último trimestre publicado anterior a ele.
    Sem interpolação nem projeção. `fator` converte a unidade do numerador para a do
    denominador (ex.: US$ milhões ÷ US$ bilhões → fator 0,001)."""
    den = _ordenar(denominador)
    datas_den = [d for d, _ in den]
    saida = []
    for d, v in _ordenar(numerador):
        i = bisect.bisect_right(datas_den, inicio_do_trimestre(d)) - 1
        if i < 0 or den[i][1] <= 0:
            continue
        saida.append((d, v * fator / den[i][1] * 100))
    return saida


def trimestre_usado(data_iso: str, denominador) -> str | None:
    """Data (dia 1 do trimestre) do ponto do denominador que razao_trimestral usa para data_iso."""
    datas = [d for d, _ in _ordenar(denominador)]
    i = bisect.bisect_right(datas, inicio_do_trimestre(data_iso)) - 1
    return datas[i] if i >= 0 else None


def juntar_trechos(trechos) -> list[tuple[str, float]]:
    """Emenda séries que se sucedem no tempo: [(pontos, desde_iso|None, ate_iso|None)].

    Cada trecho só contribui com as datas dentro de [desde, ate]. Datas cobertas por mais
    de um trecho são erro de catálogo."""
    vistos: dict[str, float] = {}
    for pontos, desde, ate in trechos:
        for d, v in _ordenar(pontos):
            if (desde and d < desde) or (ate and d > ate):
                continue
            if d in vistos:
                raise ValueError(f"trechos sobrepostos em {d}")
            vistos[d] = v
    return sorted(vistos.items())


def diferenca_pb(a, b) -> list[tuple[str, float]]:
    """(a − b) em pontos-base (× 100), só nas datas em que as duas séries têm ponto.

    Não repete valores para datas sem dado: num dia de mudança de b sem ponto de a, não há
    ponto (evita misturar a taxa de um dia com a de outro)."""
    bb = dict(_ordenar(b))
    return [(d, (v - bb[d]) * 100) for d, v in _ordenar(a) if d in bb]


def diferenca_pp(a, b) -> list[tuple[str, float]]:
    """(a − b) em pontos percentuais, só nas datas em que as duas séries têm ponto.

    Usada para a diferença entre dois prazos de juros da mesma fonte e da mesma data; não repete
    o valor de um dia para outro (evita misturar a taxa de um dia com a de outro)."""
    bb = dict(_ordenar(b))
    return [(d, v - bb[d]) for d, v in _ordenar(a) if d in bb]


def contar_fins_de_mes(pontos, limite: float) -> dict | None:
    """Conta em quantos meses o último ponto do mês ficou em `limite` ou acima.

    Usa só meses completos: o mês do último ponto fica de fora (pode estar em andamento).
    Devolve {"limite", "desde", "ate", "meses", "acima"} ou None se não houver mês completo."""
    p = _ordenar(pontos)
    if not p:
        return None
    fins = {d[:7]: (d, v) for d, v in p}
    fins.pop(p[-1][0][:7], None)
    vals = sorted(fins.values())
    if not vals:
        return None
    return {"limite": limite, "desde": p[0][0], "ate": vals[-1][0], "meses": len(vals),
            "acima": sum(1 for _, v in vals if v >= limite)}


def idade_dias(pontos, hoje_iso: str) -> int | None:
    """Dias corridos entre o último ponto e hoje (None se não houver pontos)."""
    if not pontos:
        return None
    return (dt.date.fromisoformat(hoje_iso) - dt.date.fromisoformat(_ordenar(pontos)[-1][0])).days


def calcular_derivada(calculo: str, bases: list[list]) -> list[tuple[str, float]]:
    """Aplica o cálculo do catálogo às séries-base (na ordem de derivada_de)."""
    bases = [[(d, v) for d, v in b] for b in bases]
    if calculo == "variacao_12m":
        return variacao_12m(bases[0])
    if calculo == "juro_real":
        return juro_real(bases[0], bases[1])
    if calculo == "razao":
        return razao(bases[0], bases[1])
    if calculo == "diferenca_pp":
        return diferenca_pp(bases[0], bases[1])
    if calculo == "media_movel_200":
        return media_movel(bases[0], 200)
    raise ValueError(f"cálculo desconhecido: {calculo}")
