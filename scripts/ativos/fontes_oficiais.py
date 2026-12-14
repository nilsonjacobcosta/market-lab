"""Fontes de fechamento diário (sem chave) para o que o Yahoo não cobre. Só biblioteca padrão.

Cada leitor recebe o texto da resposta e devolve [(AAAA-MM-DD, valor), ...] em ordem de data.
Cada fonte recebe (baixar, hoje) e devolve essa lista; `resumir` escolhe a última observação,
calcula a variação sobre a anterior e recusa série parada.

Nível de conferência em 12/2026 (nenhum destes endereços foi chamado pelo código antes do merge;
rodar a sonda no GitHub Actions):
- Japão (MoF): CSV lido de verdade (cópia armazenada).
- ChinaBond: página historyQuery lida de verdade (colunas e valores).
- Banco da Inglaterra: endereço e parâmetros na ajuda oficial; linhas do CSV não vistas.
- Bundesbank: endereço publicado na página da série; linhas do CSV não vistas.
- Tesouro dos EUA: endereço e colunas vistos em código de terceiros; CSV não visto.
- NY Fed: endereço e campos vistos em código de terceiros; resposta não vista.
- MOEX ISS: endereço e colunas vistos em documentação de terceiros; resposta não vista.
"""
import csv
import datetime as dt
import io
import json
import urllib.request
from html.parser import HTMLParser

MAX_IDADE_DIAS = 10
UA = "Mozilla/5.0 (X11; Linux x86_64) painel-ativos/1.0"
MESES = {m: i for i, m in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split(), 1)}


def baixar(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8-sig", errors="replace")


def _numero(bruto):
    try:
        v = float(str(bruto).strip())
    except ValueError:
        return None
    return v if v == v and abs(v) != float("inf") else None


def _data(bruto):
    """Aceita 2026-12-11, 2026/12/9, 12/11/2026 (mês/dia/ano), 11 Dec 2026 e 11/Dec/2026."""
    t = str(bruto).strip()
    try:
        p = t.replace("/", " ").replace("-", " ").split()
        if len(p) != 3:
            return None
        if len(p[0]) == 4:
            a, m, d = int(p[0]), int(p[1]), int(p[2])
        elif p[1][:3].lower() in MESES:
            a, m, d = int(p[2]), MESES[p[1][:3].lower()], int(p[0])
        else:
            a, m, d = int(p[2]), int(p[0]), int(p[1])
        if a < 100:
            return None
        return dt.date(a, m, d).isoformat()
    except ValueError:
        return None


def _ordenar(pontos):
    unicos = {d: v for d, v in pontos if d and v is not None}
    if not unicos:
        raise ValueError("nenhuma observação reconhecida na resposta")
    return sorted(unicos.items())


def _ler_colunas(texto, col_data, col_valor):
    """CSV com cabeçalho (precedido ou não de linhas de título)."""
    pontos, idx = [], None
    for linha in csv.reader(io.StringIO(texto)):
        campos = [c.strip() for c in linha]
        if idx is None:
            maiusculas = [c.upper() for c in campos]
            if col_data.upper() in maiusculas and col_valor.upper() in maiusculas:
                idx = maiusculas.index(col_data.upper()), maiusculas.index(col_valor.upper())
        elif len(campos) > max(idx):
            pontos.append((_data(campos[idx[0]]), _numero(campos[idx[1]])))
    if idx is None:
        raise ValueError(f"cabeçalho sem as colunas {col_data} e {col_valor}")
    return _ordenar(pontos)


def ler_tesouro(texto, prazo="2 Yr"):
    return _ler_colunas(texto, "Date", prazo)


def ler_mof(texto, prazo="10Y"):
    return _ler_colunas(texto, "Date", prazo)


def ler_boe(texto, serie="IUDMNPY"):
    return _ler_colunas(texto, "DATE", serie)


def ler_bundesbank(texto):
    """CSV da API: linhas de metadados e depois data;valor (ou com vírgula). Ausente vem como '.'."""
    pontos = []
    delimitador = ";" if texto.count(";") > texto.count(",") else ","
    for campos in csv.reader(io.StringIO(texto), delimiter=delimitador):
        if len(campos) >= 2 and len(campos[0].strip()) == 10:
            pontos.append((_data(campos[0]), _numero(campos[1])))
    return _ordenar(pontos)


class _Tabela(HTMLParser):
    def __init__(self):
        super().__init__()
        self.linhas, self._linha, self._celula = [], None, None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self._linha = []
        elif tag in ("td", "th") and self._linha is not None:
            self._celula = []

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self._celula is not None:
            self._linha.append(" ".join("".join(self._celula).split()))
            self._celula = None
        elif tag == "tr" and self._linha is not None:
            self.linhas.append(self._linha)
            self._linha = None

    def handle_data(self, data):
        if self._celula is not None:
            self._celula.append(data)


def ler_chinabond(texto, prazo="10Y"):
    """Tabela 'Yield Curve Name | Date | ... | 10Y | 30Y'; só a curva de títulos do governo."""
    t = _Tabela()
    t.feed(texto)
    pontos, idx = [], None
    for campos in t.linhas:
        if "Date" in campos and prazo in campos:
            idx = campos.index("Date"), campos.index(prazo)
        elif idx and len(campos) > max(idx) and any("Government Bond" in c for c in campos):
            pontos.append((_data(campos[idx[0]]), _numero(campos[idx[1]])))
    return _ordenar(pontos)


def ler_nyfed(texto):
    """Teto da meta dos fed funds. O piso de cada data fica em ler_nyfed_pisos."""
    return _ordenar((_data(r.get("effectiveDate", "")), _numero(r.get("targetRateTo")))
                    for r in json.loads(texto)["refRates"])


def ler_nyfed_pisos(texto):
    return dict(_ordenar((_data(r.get("effectiveDate", "")), _numero(r.get("targetRateFrom")))
                         for r in json.loads(texto)["refRates"]))


def ler_moex(texto):
    h = json.loads(texto)["history"]
    d, c = h["columns"].index("TRADEDATE"), h["columns"].index("CLOSE")
    return _ordenar((_data(r[d]), _numero(r[c])) for r in h["data"])


def url_tesouro(ano):
    return ("https://home.treasury.gov/resource-center/data-chart-center/interest-rates/"
            f"daily-treasury-rates.csv/{ano}/all?type=daily_treasury_yield_curve"
            f"&field_tdr_date_value={ano}&page&_format=csv")


def fonte_us2(baixar, hoje):
    pontos = ler_tesouro(baixar(url_tesouro(hoje.year)))
    if len(pontos) < 2:  # primeiros dias de janeiro
        pontos = _ordenar(ler_tesouro(baixar(url_tesouro(hoje.year - 1))) + pontos)
    return pontos


def fonte_gb10(baixar, hoje):
    ini = hoje - dt.timedelta(days=40)
    mes = list(MESES)[ini.month - 1].title()
    return ler_boe(baixar(
        "https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes"
        f"&Datefrom={ini.day:02d}/{mes}/{ini.year}&Dateto=now&SeriesCodes=IUDMNPY&CSVF=TN&UsingCodes=Y&VPD=Y"))


def fonte_de10(baixar, hoje):
    return ler_bundesbank(baixar(
        "https://api.statistiken.bundesbank.de/rest/data/BBSIS/"
        "D.I.ZST.ZI.EUR.S1311.B.A604.R10XX.R.A.A._Z._Z.A?format=csv&lang=en&lastNObservations=15"))


def fonte_jp10(baixar, hoje):
    base = "https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/"
    try:
        pontos = ler_mof(baixar(base + "jgbcme.csv"))
    except ValueError:  # virada do mês: arquivo do mês ainda sem linhas
        pontos = []
    if len(pontos) < 2:
        pontos = _ordenar(ler_mof(baixar(base + "historical/jgbcme_all.csv"))[-10:] + pontos)
    return pontos


def fonte_cn10(baixar, hoje):
    ini = hoje - dt.timedelta(days=30)
    return ler_chinabond(baixar(
        "https://yield.chinabond.com.cn/cbweb-pbc-web/pbc/historyQuery?"
        f"startDate={ini.isoformat()}&endDate={hoje.isoformat()}&gjqx=10&qxId=hzsylqx&locale=en_US"))


def url_nyfed(hoje):
    ini = hoje - dt.timedelta(days=30)
    return ("https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?"
            f"startDate={ini.isoformat()}&endDate={hoje.isoformat()}")


def fonte_fed(baixar, hoje):
    return ler_nyfed(baixar(url_nyfed(hoje)))


def fonte_moex(baixar, hoje):
    ini = hoje - dt.timedelta(days=30)
    return ler_moex(baixar(
        "https://iss.moex.com/iss/history/engines/stock/markets/index/boards/SNDX/securities/IMOEX.json?"
        f"from={ini.isoformat()}&till={hoje.isoformat()}"))


# chave -> (nome curto da fonte, função)
FONTES = {
    "fed": ("NY Fed", fonte_fed),
    "us2": ("US Treasury", fonte_us2),
    "gb10": ("Bank of England", fonte_gb10),
    "de10": ("Bundesbank", fonte_de10),
    "jp10": ("MoF Japão", fonte_jp10),
    "cn10": ("ChinaBond/CCDC", fonte_cn10),
    "moex": ("MOEX ISS", fonte_moex),
}


def resumir(pontos, hoje):
    """(data, valor, var_pct ou None). Levanta ValueError se a última observação estiver velha."""
    pontos = [p for p in pontos if p[0] <= (hoje + dt.timedelta(days=1)).isoformat()]
    if not pontos:
        raise ValueError("sem observação até hoje")
    data, valor = pontos[-1]
    idade = (hoje - dt.date.fromisoformat(data)).days
    if idade > MAX_IDADE_DIAS:
        raise ValueError(f"série parada: última observação em {data}")
    ant = pontos[-2][1] if len(pontos) > 1 else None
    # divide pelo módulo para o sinal continuar certo com juro negativo
    return data, valor, (valor - ant) / abs(ant) * 100 if ant else None


def coletar(chave, hoje, baixar=baixar):
    """Campos prontos para o item do painel. Qualquer falha levanta exceção."""
    nome, funcao = FONTES[chave]
    textos = []

    def guardar(url):
        textos.append(baixar(url))
        return textos[-1]

    data, valor, var = resumir(funcao(guardar, hoje), hoje)
    campos = {"valor": valor, "var": var, "data": data, "hora": None, "fonte": nome, "status": "ok"}
    if chave == "fed":
        piso = ler_nyfed_pisos(textos[-1]).get(data)
        if piso is not None:
            campos["faixa"] = [piso, valor]
    return campos
