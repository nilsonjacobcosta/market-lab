#!/usr/bin/env python3
"""Monitor Portugal — selo, DGR, cobertura, Chowder e Yield on Cost pela Skill Dividend Growth Global.

As regras são as de dgi/scripts/dgi.py (cópia sem alterações da Skill). Este módulo só monta as entradas.
Material educativo. Não é recomendação de investimento.
"""
import statistics
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "dgi" / "scripts"))
import dgi  # noqa: E402

PADRAO_UTILITY = "Payout sobre o lucro contabilístico do relatório anual (a Skill pede lucro ajustado, que o relatório eletrónico não traz)"


def serie_dividendos(linha, fonte, par):
    """{ano: {valor, fonte, ...}} em anos-calendário fechados. 2021 em diante: cadastro oficial; antes: fonte de cotações."""
    t, ano_fim = linha["papel"], int(max(linha["proventos_por_ano"]))
    por_ano = {}
    for d, v in fonte.get("divs_fonte", []):
        por_ano[d[:4]] = por_ano.get(d[:4], 0) + v
    meses = fonte.get("precos_mes") or {}
    inicio = max(par["ano_inicial"], int(min(meses)[:4]) if meses else ano_fim)
    out = {}
    for a in map(str, range(inicio, ano_fim + 1)):
        cad = linha["proventos_por_ano"].get(a) if linha.get("cadastro_completo") else None
        if cad is None:
            item = {"valor": por_ano.get(a, 0), "fonte": "cotacoes"}
        else:
            estados = linha["estado_por_ano"].get(a) or []
            item = {"valor": cad, "fonte": "a_conferir" if "a_conferir" in estados else "cadastro"}
            y = por_ano.get(a, 0)
            if abs(y - cad) > max(0.005, 0.05 * max(y, cad)):
                item["valor_cotacoes"] = round(y, 6)
        for x in par["extraordinarios"]:
            if x["papel"] == t and x["ano"] == a:
                item["extraordinario_excluido"] = x["valor"]
                item["valor"] -= x["valor"]
        item["valor"] = round(item["valor"], 6)
        out[a] = item
    return out


def cobertura(setor, caixa, qualidade):
    """Percentual, "nao_coberto" ou None, conforme a métrica de cada setor na Skill."""
    if setor in ("financeira", "utility"):
        q = qualidade or {}
        semaforo_ok = (q.get("semaforo") or {}).get("payout") != "cinza"
        return q.get("payout") if semaforo_ok else None
    anos = [a for a in caixa if a.get("fcf") is not None and a.get("div_pagos") is not None]
    if not anos or not caixa or anos[-1]["ano"] != caixa[-1]["ano"]:
        return None
    janela = anos[-5:] if setor == "ciclico" else anos[-1:]
    if setor == "ciclico" and len(janela) < 3:
        return None
    fcf, div = sum(a["fcf"] for a in janela), sum(a["div_pagos"] for a in janela)
    if fcf <= 0:
        return "nao_coberto"
    return round(100 * div / fcf, 1)


def series_divida(caixa):
    """Listas alinhadas para o teste D3: os últimos anos seguidos com FCF, dividendos pagos e dívida líquida."""
    ok = []
    for a in reversed(caixa):
        if any(a.get(k) is None for k in ("fcf", "div_pagos", "divida_liquida")) or (ok and ok[0]["ano"] != a["ano"] + 1):
            break
        ok.insert(0, a)
    ok = ok[-4:]
    return {"dividendos_pagos": [a["div_pagos"] for a in ok], "fcf": [a["fcf"] for a in ok],
            "divida_liquida": [a["divida_liquida"] for a in ok]}


def avaliar(linha, fonte, caixa, par, data):
    t = linha["papel"]
    setor = par["setores"].get(t, "geral")
    serie = serie_dividendos(linha, fonte, par)
    if not linha.get("preco") or not serie:
        return None
    q = linha.get("qualidade") or {}
    e = {"ticker": t, "pais": "Portugal", "setor": setor, "data": data, "preco": linha["preco"],
         "moeda_preco": "EUR", "moeda_dividendo": "EUR", "residencia": par["residencia"], "horizonte": par["horizonte"],
         "dividendos": {a: v["valor"] for a, v in serie.items()}}
    cob = cobertura(setor, caixa, q)
    if cob is not None:
        e["cobertura_pct"] = cob
    if setor != "financeira":
        if (q.get("semaforo") or {}).get("div_liq_ebitda") != "cinza" and q.get("div_liq_ebitda") is not None:
            e["divida_ebitda"] = q["div_liq_ebitda"]
        e.update(series_divida(caixa))
    if caixa and caixa[-1].get("cobertura_juros") is not None and setor != "financeira":
        e["cobertura_juros"] = caixa[-1]["cobertura_juros"]
    lucros = [a["lucro"] for a in caixa if a.get("lucro") is not None]
    if len(lucros) >= 2 and lucros[-1] < 0 and lucros[-2] < 0:
        e["prejuizo_2_anos"] = True
    r = dgi.analisar(e)

    pagos = [v["valor"] for v in serie.values() if v["valor"] > 0]
    if len(pagos) >= 4:
        med = statistics.median(pagos)
        altos = [a for a, v in serie.items() if v["valor"] > 2 * med]
        if altos:
            r["alertas"].append(f"Ano(s) com mais do dobro do dividendo típico ({', '.join(altos)}): pode haver dividendo extraordinário na série, que a Skill manda excluir")
    fora = [a for a, v in serie.items() if v["fonte"] != "cadastro"]
    if fora:
        r["avisos"].append(f"Dividendos sem documento oficial em {', '.join(fora)}: fonte de cotações, a conferir")
        if r["confianca"] == "Alta":
            r["confianca"] = "Média"
    div = [a for a, v in serie.items() if "valor_cotacoes" in v]
    if div:
        r["avisos"].append(f"Cadastro e fonte de cotações divergem em {', '.join(div)}; a conta usa o cadastro")
    if setor == "utility" and cob is not None:
        r["avisos"].append(PADRAO_UTILITY)
    r["serie"] = serie
    return r


def aplicar(painel_linhas, precos, caixa, par, data):
    for l in painel_linhas:
        l["dgi"] = avaliar(l, precos.get(l["papel"]) or {}, ((caixa.get("papeis") or {}).get(l["papel"]) or {}).get("anos") or [], par, data)
