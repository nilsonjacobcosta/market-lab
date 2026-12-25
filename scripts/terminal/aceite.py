"""Aceite do terminal.json: trava da publicação do Terminal de estudo do Bitcoin.

Uso: python3 scripts/terminal/aceite.py caminho/terminal.json [--anterior caminho] [--aceitar-revisao] [--amostra]
Código de saída 0 = aprovado; 1 = reprovado (o workflow não publica).

Critérios:
- os 20 indicadores do catálogo, com valor, posição e séries do tamanho certo, sem buraco e dentro da faixa plausível;
- último dia completo com no máximo 3 dias de atraso;
- na última semana em comum, preço a até 10% do Yahoo e custo a até 5% da Coin Metrics. Sem a segunda fonte, avisa e segue;
- com --anterior: o último dia não anda para trás, e o passado não muda. Uma série reprova se mais de 2% dos pontos semanais
  já publicados mudarem mais de 2%. A fonte às vezes recalcula o histórico: nesse caso, conferir o motivo e, se fizer
  sentido, rodar o workflow à mão com a opção "aceitar revisão".
--amostra ignora o atraso (arquivo sintético de teste); sem ela, um arquivo marcado como sintético é reprovado.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
CATALOGO = os.path.join(AQUI, "catalogo.json")
ATRASO_MAXIMO = 3
LIMITE_PRECO, LIMITE_CUSTO = 10, 5      # % de diferença na última semana em comum com a segunda fonte
MUDOU, PARTE_QUE_MUDOU = 0.02, 0.02
CAMPOS = ("gerado_utc", "gerado_brt", "ultimo_dia", "fonte", "halvings", "preco", "niveis", "indicadores", "no_quarto_mais_baixo",
          "correlacao", "conferencia", "semanal", "diario")


def _numero(x) -> bool:
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)


def _serie(nome: str, v, tamanho: int, faixa: tuple[float, float], pode_comecar_vazia: bool) -> list[str]:
    if not isinstance(v, list) or len(v) != tamanho:
        return [f"{nome}: {len(v) if isinstance(v, list) else 'sem'} pontos, esperava {tamanho}"]
    inicio = next((i for i, x in enumerate(v) if x is not None), tamanho)
    if inicio == tamanho or (inicio and not pode_comecar_vazia):
        return [f"{nome}: sem dado no começo"]
    for i, x in enumerate(v[inicio:], inicio):
        if not _numero(x):
            return [f"{nome}: ponto {i} sem número"]
        if not faixa[0] <= x <= faixa[1]:
            return [f"{nome}: valor {x} no ponto {i}, fora da faixa {list(faixa)}"]
    return []


def validar(d: dict, cat: dict, hoje: dt.date, anterior: dict | None = None, amostra: bool = False,
            aceitar_revisao: bool = False) -> list[str]:
    """Motivos de reprovação (vazia = aprovado)."""
    faltam = [x for x in CAMPOS if x not in d]
    if faltam:
        return [f"campos ausentes: {faltam}"]
    erros = []
    if bool(d.get("amostra_sintetica")) != amostra:
        erros.append("arquivo sintético não pode ser publicado" if not amostra else "--amostra exige amostra_sintetica: true")
    fim = dt.date.fromisoformat(d["ultimo_dia"])
    atraso = (hoje - fim).days
    if not amostra and not 1 <= atraso <= ATRASO_MAXIMO:
        erros.append(f"último dia completo é {d['ultimo_dia']}, há {atraso} dia(s); aceito de 1 a {ATRASO_MAXIMO}")
    itens = {i["id"]: i for i in cat["indicadores"]}
    if set(d["indicadores"]) != set(itens):
        erros.append(f"indicadores diferentes do catálogo: {sorted(set(d['indicadores']) ^ set(itens))}")
        return erros
    for k, r in d["indicadores"].items():
        minimo, maximo = itens[k]["faixa"]
        if not _numero(r.get("valor")) or not minimo <= r["valor"] <= maximo:
            erros.append(f"{k}: valor {r.get('valor')} fora da faixa [{minimo}, {maximo}]")
        if not all(_numero(r.get(x)) and 0 <= r[x] <= 100 for x in ("posicao", "posicao_30d")):
            erros.append(f"{k}: posição fora de 0 a 100")
        if not r.get("epocas") or any(not minimo <= a <= b <= maximo for _, a, b in r["epocas"]):
            erros.append(f"{k}: menor e maior por época ausentes ou fora da faixa")
    faixas = {k: tuple(i["faixa"]) for k, i in itens.items()} | {"preco": (0.01, 1e8)}
    for parte, tamanho in (("semanal", (fim - dt.date.fromisoformat(d["semanal"]["de"])).days // 7 + 1),
                           ("diario", (fim - dt.date.fromisoformat(d["diario"]["de"])).days + 1)):
        valores = d[parte]["valores"]
        if set(valores) != set(faixas):
            erros.append(f"{parte}: séries diferentes do catálogo")
            continue
        for k, v in valores.items():
            erros += _serie(f"{parte}, {k}", v, tamanho, faixas[k], k == "p200w" and parte == "semanal")
    n = len(itens)
    corr = d["correlacao"]
    if sorted(corr["ordem"]) != sorted(itens) or sorted(x for g in corr["grupos"] for x in g) != sorted(itens):
        erros.append("correlação: ordem ou grupos não cobrem os indicadores")
    if len(corr["matriz"]) != n or any(len(x) != n or any(not -100 <= y <= 100 for y in x) for x in corr["matriz"]):
        erros.append("correlação: matriz com tamanho ou valor inválido")
    conf = d["conferencia"]
    if conf:
        for k, limite in (("preco", LIMITE_PRECO), ("custo", LIMITE_CUSTO)):
            if conf[k]["ultima"] > limite:
                erros.append(f"{k}: {conf[k]['ultima']}% de diferença contra {conf[k]['fonte']} em {conf[k]['ate']}, máximo {limite}%")
    if anterior and not amostra:
        if anterior.get("ultimo_dia", "") > d["ultimo_dia"]:
            erros.append(f"o último dia andou para trás: de {anterior['ultimo_dia']} para {d['ultimo_dia']}")
        if not aceitar_revisao:
            erros += passado_mudou(d, anterior)
    return erros


def passado_mudou(d: dict, anterior: dict) -> list[str]:
    """Séries em que boa parte dos pontos semanais já publicados mudou."""
    antes, agora = anterior.get("semanal") or {}, d["semanal"]
    if (antes.get("de"), antes.get("passo")) != (agora["de"], agora["passo"]):
        return ["as séries semanais mudaram de começo ou de passo"]
    erros = []
    for k, v in (antes.get("valores") or {}).items():
        novo = agora["valores"].get(k) or []
        pares = [(a, b) for a, b in zip(v, novo) if a is not None and b is not None]
        if not pares:
            continue
        # perto de zero (lucro no papel) a diferença relativa explode; aí vale a escala típica da própria série
        escala = sorted(abs(a) for a, _ in pares)[len(pares) // 2]
        mudaram = sum(abs(a - b) > MUDOU * max(abs(a), escala) for a, b in pares)
        if mudaram > PARTE_QUE_MUDOU * len(pares):
            erros.append(f"{k}: {mudaram} de {len(pares)} semanas já publicadas mudaram mais de {MUDOU:.0%}")
    return erros


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Aceite do terminal.json")
    ap.add_argument("arquivo")
    ap.add_argument("--anterior", help="arquivo publicado antes; reprova se o passado tiver mudado")
    ap.add_argument("--aceitar-revisao", action="store_true", help="aceita um histórico recalculado pela fonte")
    ap.add_argument("--amostra", action="store_true", help="arquivo sintético: ignora o atraso")
    args = ap.parse_args(argv)
    try:
        with open(args.arquivo, encoding="utf-8") as f:
            dados = json.load(f)
    except (OSError, ValueError) as e:
        print(f"REPROVADO: não foi possível ler {args.arquivo}: {e}")
        return 1
    anterior = None
    if args.anterior and os.path.exists(args.anterior):
        try:
            with open(args.anterior, encoding="utf-8") as f:
                anterior = json.load(f)
        except ValueError:
            print(f"[aviso] arquivo anterior ilegível, comparação ignorada: {args.anterior}")
    with open(CATALOGO, encoding="utf-8") as f:
        cat = json.load(f)
    if not dados.get("conferencia"):
        print("[aviso] sem a segunda fonte nesta coleta: preço e custo não foram comparados")
    erros = validar(dados, cat, dt.datetime.now(dt.timezone.utc).date(), anterior, args.amostra, args.aceitar_revisao)
    if erros:
        print(f"REPROVADO: {len(erros)} problema(s)")
        for e in erros:
            print(" -", e)
        return 1
    print(f"APROVADO: {len(dados['indicadores'])} indicadores até {dados['ultimo_dia']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
