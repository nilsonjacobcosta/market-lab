"""Coleta as cotações (Yahoo Finance e fontes oficiais de fechamento) e grava dados/cotacoes.json.

Uso: python3 scripts/ativos/coletar_ativos.py [COTACOES_SAIDA=caminho/cotacoes.json]
Sem dependências externas (biblioteca padrão).

Regras:
- Se a coleta falhar, mantém a última cotação boa ("anterior"); sem ela, a captura ("captura") ou "sem fonte".
- Observação com mais de 10 dias não é mostrada como atual.
- A variação do Yahoo é sobre o último fechamento diário anterior à sessão (não sobre chartPreviousClose).
- Itens de fechamento diário (fontes_oficiais.py) trazem "data" e "fonte", com "hora" nula.
- Se TODAS as coletas falharem, o arquivo anterior é preservado (não sobrescreve com vazio).
- Cada item do Yahoo registra a hora da cotação devolvida pela fonte (regularMarketTime).
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(__file__))
import fontes_oficiais  # noqa: E402
from catalogo import DETALHES, FONTE_OFICIAL, ITENS, SECOES  # noqa: E402

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SAIDA = os.environ.get("COTACOES_SAIDA") or os.path.join(RAIZ, "monitor", "ativos", "dados", "cotacoes.json")
BRT = ZoneInfo("America/Sao_Paulo")
URL = "https://query1.finance.yahoo.com/v8/finance/chart/{}?interval=1h&range=5d"
UA = "Mozilla/5.0 (X11; Linux x86_64) painel-ativos/1.0"


def _fuso(meta):
    try:
        return ZoneInfo(meta["exchangeTimezoneName"])
    except (KeyError, ValueError, OSError):  # ZoneInfoNotFoundError é um KeyError
        return dt.timezone(dt.timedelta(seconds=meta.get("gmtoffset") or 0))


def fechamento_anterior(resultado):
    """Último fechamento não nulo de data anterior à da sessão atual (fuso da bolsa), ou None."""
    meta = resultado["meta"]
    fuso = _fuso(meta)

    def data(epoch):
        return dt.datetime.fromtimestamp(epoch, fuso).date()

    marcas = resultado.get("timestamp") or []
    fechamentos = resultado["indicators"]["quote"][0].get("close") or []
    epoch = meta.get("regularMarketTime") or (marcas[-1] if marcas else None)
    if epoch is None:
        return None
    sessao = data(epoch)
    antes = [(data(t), c) for t, c in zip(marcas, fechamentos) if c and data(t) < sessao]
    if antes:
        dia, fechamento = antes[-1]
        # buraco longo na série: a variação deixaria de ser a do dia
        return fechamento if (sessao - dia).days <= fontes_oficiais.MAX_IDADE_DIAS else None
    # há índices (WIG20, OMXS30, Tadawul) cuja série só traz a sessão atual; aí chartPreviousClose é a véspera
    cpc, preco = meta.get("chartPreviousClose"), meta.get("regularMarketPrice")
    so_hoje = len(marcas) == 1 and data(marcas[0]) == sessao
    # trava: variação de índice acima de 15% num dia indica que o valor não é o da véspera
    return cpc if so_hoje and cpc and preco and abs(preco / cpc - 1) < 0.15 else None


def ler_chart(dados, agora=None):
    """(preco, anterior ou None, epoch) da resposta do endpoint chart."""
    resultado = dados["chart"]["result"][0]
    meta = resultado["meta"]
    preco = meta.get("regularMarketPrice")
    epoch = meta.get("regularMarketTime")
    if preco is None:
        raise ValueError("sem preço")
    if epoch and velho(epoch, agora):
        raise ValueError("cotação parada há mais de 10 dias")
    # previousClose da consulta horária é a véspera que a própria fonte informa; a série diária erra em
    # várias moedas (ex.: USD/SAR) e nos futuros quando o contrato muda de vencimento
    anterior = meta.get("previousClose") or fechamento_anterior(resultado)
    return float(preco), None if anterior is None else float(anterior), epoch


def velho(momento, agora=None):
    """momento: epoch ou data AAAA-MM-DD."""
    agora = agora or dt.datetime.now(dt.timezone.utc)
    if isinstance(momento, str):
        momento = dt.datetime.fromisoformat(momento)
        momento = momento.date() if momento.tzinfo is None else momento.astimezone(dt.timezone.utc).date()
    else:
        momento = dt.datetime.fromtimestamp(momento, dt.timezone.utc).date()
    return (agora.date() - momento).days > fontes_oficiais.MAX_IDADE_DIAS


def buscar(ticker):
    """Retorna (preco, anterior, epoch) ou levanta exceção."""
    req = urllib.request.Request(URL.format(urllib.parse.quote(ticker)), headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        return ler_chart(json.load(r))


def reaproveitar(item, antigo, agora):
    """Copia a última cotação boa (mesmo ticker, ainda recente) para o item."""
    if not antigo or antigo.get("status") not in ("ok", "anterior") or antigo.get("ticker") != item["ticker"]:
        return
    momento = antigo.get("data") or antigo.get("hora")
    if momento and velho(momento, agora):
        return
    item.update({k: antigo[k] for k in ("valor", "var", "var_pb", "hora", "data", "fonte", "faixa") if k in antigo},
                status="anterior")


def carregar_anterior():
    if os.path.exists(SAIDA):
        with open(SAIDA, encoding="utf-8") as f:
            return json.load(f)
    return None


def main():
    agora = dt.datetime.now(dt.timezone.utc)
    anterior_arquivo = carregar_anterior()
    cache = {}
    if anterior_arquivo:
        # os cartões de destaque não estão em "secoes"; sem eles nunca haveria "anterior" para BCOM e Fed
        listas = [anterior_arquivo.get("destaques", [])] + [s["itens"] for s in anterior_arquivo.get("secoes", [])]
        for lista in listas:
            for i in lista:
                cache[i["nome"]] = i

    secoes = {s: [] for s in SECOES}
    destaques = []
    ok = 0

    lidos = {}  # o mesmo ticker no cartão e na tabela usa uma só leitura
    for secao, nome, ticker, captura_v, captura_p, inverter, destaque in ITENS:
        item = {"nome": nome, "ticker": ticker, "detalhe": DETALHES.get(nome, ""), "valor": captura_v, "var": captura_p,
                "hora": None, "status": "captura" if captura_v is not None else "sem fonte"}
        chave = FONTE_OFICIAL.get(nome)
        if chave or ticker:
            try:
                if chave:
                    item.update(fontes_oficiais.coletar(chave, agora.date()))
                else:
                    if ticker not in lidos:
                        lidos[ticker] = buscar(ticker)
                    p, a, epoch = lidos[ticker]
                    if inverter:
                        p, a = 1 / p, None if a is None else 1 / a
                    item.update(valor=p, var=None if a is None else (p / a - 1) * 100,
                                hora=dt.datetime.fromtimestamp(epoch, dt.timezone.utc).isoformat() if epoch else None,
                                status="ok")
                ok += 1
            except Exception as e:  # noqa: BLE001 - qualquer falha de rede/formato cai no fallback
                print(f"[aviso] {nome} ({chave or ticker}): {e}", file=sys.stderr)
                reaproveitar(item, cache.get(nome), agora)
            time.sleep(0.2)
        if item.get("faixa"):
            piso, teto = (f"{v:.2f}".replace(".", ",") for v in item["faixa"])
            item["detalhe"] += f" Faixa atual: {piso}% a {teto}% ao ano."

        if destaque:
            destaques.append(item)
        if secao in secoes:
            secoes[secao].append(item)

    if ok == 0 and anterior_arquivo:
        print("Nenhuma cotação coletada; arquivo anterior mantido.", file=sys.stderr)
        return 1

    saida = {
        "gerado_utc": agora.isoformat(timespec="minutes"),
        "gerado_brt": agora.astimezone(BRT).strftime("%d/%m/%Y %H:%M"),
        "fonte": "Yahoo Finance (endpoint chart), atraso variável; juros em fechamento diário de fontes oficiais; "
                 "captura de 10/11/2026 onde a coleta nunca funcionou",
        "cotacoes_ok": ok,
        "destaques": destaques,
        "secoes": [{"titulo": s, "itens": secoes[s]} for s in SECOES],
    }
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    with open(SAIDA, "w", encoding="utf-8") as f:
        json.dump(saida, f, ensure_ascii=False, indent=1)
    print(f"ok: {ok} cotações atualizadas; gravado em {SAIDA}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
