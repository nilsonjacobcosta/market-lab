#!/usr/bin/env python3
"""Motor da Skill Dividend Growth Global.
Uso: python3 dgi.py entrada.json [--md]    (sem dependencias externas)
Os limiares sao heuristicas ajustaveis, sem calibracao historica."""
import json, math, sys, unicodedata
from datetime import date
from pathlib import Path

# setor: (cobertura verde ate, amarelo ate), (divida verde ate, amarelo ate), metrica
FAIXAS = {
    "geral":      ((65, 85), (2.5, 4.0), "FCF payout"),
    "defensivo":  ((75, 90), (3.0, 4.5), "FCF payout"),
    "ciclico":    ((50, 75), (1.5, 3.0), "FCF payout (média de 5 anos)"),
    "utility":    ((75, 90), (5.0, 6.5), "Payout sobre lucro ajustado"),
    "reit":       ((80, 95), (6.0, 8.0), "Payout sobre AFFO"),
    "financeira": ((50, 70), None,       "Payout sobre lucro"),
}
INFLACAO_PADRAO = {"EUA": 3.0, "EUROPA": 2.5}
NOME_RES = {"BR": "Brasil", "PT": "Portugal", "US": "EUA"}
MATRIZ = Path(__file__).resolve().parent.parent / "data" / "matriz_tributaria.json"
EPS = 1e-9

class EntradaInvalida(ValueError): pass

def norm(s): return "".join(c for c in unicodedata.normalize("NFD", str(s)) if unicodedata.category(c) != "Mn").strip().lower()
def pct(v, n=2): return "não calculado" if v is None else f"{v:.{n}f}%".replace(".", ",")
def num(v, n=2): return "não calculado" if v is None else f"{v:.{n}f}".replace(".", ",")

def dgr(s, n):
    if len(s) <= n or s[-1 - n] <= 0: return None
    return ((s[-1] / s[-1 - n]) ** (1 / n) - 1) * 100
def real(g, i): return None if g is None else ((1 + g / 100) / (1 + i / 100) - 1) * 100
def seguidos(s, teste):
    k = 0
    for i in range(len(s) - 1, 0, -1):
        if not teste(s[i - 1], s[i]): break
        k += 1
    return k
def faixa(v, f): return "verde" if v <= f[0] + EPS else "amarelo" if v <= f[1] + EPS else "vermelho"

def projetar(y0, g0, infl, tau=0.0, N=15, modo="base", payout=None, teto=None, g_lpa=None):
    """Percentuais na entrada e na saida. modo: conservador | base | extrapolacao | estresse"""
    if modo == "conservador": g0 = g0 / 2
    gT, D, P, S, pay, out = min(g0, infl + 1), y0, 1.0, 1.0, payout, []
    for t in range(1, N + 1):
        g = g0 if modo == "extrapolacao" else g0 + (gT - g0) * min(t - 1, 9) / 9
        if pay is not None and teto is not None and g_lpa is not None and pay > teto: g = min(g, max(g_lpa, 0.0))  # P3
        if modo == "estresse" and t == 3: g = -30.0
        if pay is not None and g_lpa is not None: pay *= (1 + g / 100) / (1 + g_lpa / 100)
        D *= 1 + g / 100; P *= 1 + g / 100
        out.append({"ano": t, "yoc": D, "yoc_reinv": S * D, "yoc_real": D / (1 + infl / 100) ** t})
        S *= 1 + (D / 100) * (1 - tau) / P
    return out

def validar(e):
    for k in ("ticker", "pais", "setor", "dividendos", "preco"):
        if e.get(k) in (None, "", {}): raise EntradaInvalida(f"Falta o dado obrigatório: {k}")
    if e["preco"] <= 0: raise EntradaInvalida("O preço precisa ser maior que zero")
    if norm(e["setor"]) not in FAIXAS: raise EntradaInvalida("Setor deve ser um de: " + ", ".join(FAIXAS))
    d = {int(k): float(v) for k, v in e["dividendos"].items()}
    avisos, hoje = [], int(str(e.get("data", date.today()))[:4])
    fora = [a for a in d if a >= hoje]
    if fora:
        avisos.append(f"Ano(s) ainda aberto(s) excluído(s) da série: {sorted(fora)}")
        d = {a: v for a, v in d.items() if a < hoje}
    if not d: raise EntradaInvalida("Nenhum ano-calendário fechado na série de dividendos")
    anos = sorted(d)
    if anos != list(range(anos[0], anos[-1] + 1)): raise EntradaInvalida("A série de dividendos tem anos faltando")
    if any(v < 0 for v in d.values()): raise EntradaInvalida("Há dividendo negativo na série")
    if anos[-1] < hoje - 1: avisos.append(f"Série desatualizada: o último ano é {anos[-1]}")
    m1, m2 = e.get("moeda_dividendo"), e.get("moeda_preco")
    if m1 and m2 and norm(m1) != norm(m2) and not e.get("cambio"):
        raise EntradaInvalida("Moedas diferentes: informe 'cambio' (unidades da moeda do preço por 1 da moeda do dividendo)")
    return anos, [d[a] for a in anos], avisos

def tributar(pais, res, hoje, setor):
    m = json.loads(MATRIZ.read_text(encoding="utf-8"))
    r = {"versao": m["versao"], "avisos": []}
    cod = {"br": "BR", "brasil": "BR", "pt": "PT", "portugal": "PT", "us": "US", "eua": "US", "usa": "US"}.get(norm(res)) if res else "BR"
    if not res: r["avisos"].append("Residência não informada: usado Brasil")
    linha = next((v for k, v in m["paises"].items() if norm(k) == norm(pais)), None)
    r["residencia"] = NOME_RES.get(cod, str(res))
    if linha is None:
        r["avisos"].append("País da empresa não coberto pela matriz. Nenhuma alíquota foi estimada"); return r
    r.update(geral=linha["geral"], revisao=linha["revisao"], url=linha["url"])
    if (hoje - date.fromisoformat(linha["revisao"])).days > 365: r["avisos"].append("Alíquota revisada há mais de 12 meses: reconferir")
    if cod is None:
        r["avisos"].append("Residência sem perfil: mostrada só a retenção geral. Consultar o tratado"); return r
    w, g, t = linha[cod], linha["geral"], m["imposto_residencia_pct"][cod]["aliquota"]
    if cod == "US" and norm(pais) == "eua": g = 0
    extra = max(0, t - w)  # credito limitado a aliquota final da fonte
    r.update(final=w, imposto_residencia=t, liquido=100 - w - extra, liquido_sem_devolucao=100 - g - extra,
             nota=m["imposto_residencia_pct"][cod]["nota"])
    if g > w: r["avisos"].append(f"A retenção pode vir cheia ({pct(g, 1)}): pedir a alíquota do tratado ou a devolução")
    if w > t: r["avisos"].append(f"A retenção final ({pct(w, 1)}) supera o imposto da residência ({pct(t, 0)}): o excedente se perde")
    if setor == "reit": r["avisos"].append("REIT tem regra própria: confirmar a alíquota")
    if norm(pais) == "eua":
        r["avisos"].append({"BR": "ETF irlandês que distribui deixa 72,3 de cada 100, contra 70 da ação direta. O que acumula adia o imposto, com regra local a confirmar",
            "PT": "ETF irlandês que distribui deixa 61,2 de cada 100, contra 72 da ação direta. O que acumula adia o imposto, com regra local a confirmar",
            "US": "ETF irlandês não é alternativa para residente nos EUA: em geral cai no regime PFIC"}[cod])
        if cod != "US": r["avisos"].append("Acima de US$ 60 mil em ativos situados nos EUA, há risco de imposto americano sobre herança")
    return r

def analisar(e):
    anos, s, avisos = validar(e)
    hoje = date.fromisoformat(e["data"]) if e.get("data") else date.today()
    setor, modo = norm(e["setor"]), "EUA" if norm(e["pais"]) in ("eua", "estados unidos", "us", "usa") else "EUROPA"
    pais = "EUA" if modo == "EUA" else e["pais"]
    fc, fd, metrica = FAIXAS[setor]
    faltas, motivos, alertas = [], [], []
    infl = e.get("inflacao")
    if infl is None:
        infl = INFLACAO_PADRAO[modo]; avisos.append(f"Inflação não informada: premissa de {pct(infl, 1)} ao ano"); faltas.append("inflação")
    # trajetoria
    up, nc = seguidos(s, lambda a, b: b > a * (1 + EPS)), seguidos(s, lambda a, b: b >= a * (1 - EPS))
    decl = e.get("anos_aumento_declarados")
    if decl:
        if up < len(s) - 1: 
            if decl > up: alertas.append(f"Contradição: {decl} anos declarados, mas a série mostra só {up}. Vale a série; confirmar")
        elif not e.get("fonte_anos"): avisos.append("Anos declarados sem fonte: contados só os anos visíveis")
        elif decl > up: up, nc = decl, max(nc, decl)
    g = {n: dgr(s, n) for n in (1, 3, 5, 10)}
    r3, r5 = real(g[3], infl), real(g[5], infl)
    R = g[3] / g[10] if g[3] is not None and g[10] is not None and g[10] >= 3 - EPS else None
    if len(s) < 11: avisos.append("Menos de 11 anos de dados: DGR de 10 anos omitido e selo Elite bloqueado")
    # chowder
    y = e.get("dividend_yield")
    if y is None: y = s[-1] * (e.get("cambio") or 1) / e["preco"] * 100; avisos.append("Yield calculado com o dividendo do último ano fechado")
    corte = 8 if setor == "utility" else 12 if y >= 3 - EPS else 15
    chow = None if g[5] is None else y + g[5]
    # cobertura e divida
    cob, div = e.get("cobertura_pct"), e.get("divida_ebitda")
    cor_c = None if cob is None else "vermelho" if cob == "nao_coberto" or cob < 0 else faixa(cob, fc)
    if setor == "financeira":
        cap = e.get("capital_adequado"); cor_d = None if cap is None else "verde" if cap else "vermelho"
    else: cor_d = None if div is None else faixa(div, fd)
    juros = e.get("cobertura_juros")
    if juros is None and setor != "financeira": faltas.append("cobertura de juros")
    # D1-D4
    D3 = None; ruins = 0
    if setor in ("utility", "reit", "financeira"): D3 = False
    else:
        dp, fcf, dl, rec = (e.get(k) or [] for k in ("dividendos_pagos", "fcf", "divida_liquida", "recompras"))
        n = min(len(dp), len(fcf), len(dl) - 1, 3)
        if n >= 2:
            ruins = sum(dp[-i] > fcf[-i] and dl[-i] > dl[-i - 1] for i in range(1, n + 1)); D3 = ruins >= 2
            if len(rec) >= 1 and dp[-1] <= fcf[-1] < dp[-1] + rec[-1]: alertas.append("Recompra, e não dividendo, excede o caixa livre do último ano")
        else: faltas.append("séries de FCF, dividendos pagos e dívida líquida (teste de dívida não realizado)")
    # sinais
    F1 = g[3] is not None and g[3] < 1; F2 = r3 is not None and r3 < 0; F3 = R is not None and R < 0.5
    if F1: alertas.append(f"Aumento simbólico: DGR de 3 anos de {pct(g[3])}")
    if F2: alertas.append(f"O dividendo perde da inflação: DGR real de 3 anos de {pct(r3)}")
    if F3: alertas.append(f"Desaceleração: o DGR de 3 anos é {pct(R * 100, 0)} do DGR de 10 anos")
    if D3: alertas.append(f"Dividendo financiado por dívida em {ruins} dos últimos anos analisados")
    if infl > 5 and r5 is not None: alertas.append(f"Inflação alta: leitura adicional com 5 anos, DGR real de {pct(r5)}")
    if g[1] is not None and g[3] and g[3] > 0 and g[1] >= 2 * g[3]: alertas.append("Possível reaceleração no último ano")
    p0, lpa = e.get("payout_5_anos_atras"), e.get("crescimento_lpa")
    if isinstance(cob, (int, float)) and p0 is not None and cob - p0 > 10: alertas.append(f"Payout subiu {num(cob - p0, 0)} pontos em 5 anos")
    if isinstance(cob, (int, float)) and 0 < cob < 100 and lpa is not None and g[5] is not None and g[5] > lpa:
        alertas.append(f"Nesse ritmo, o payout chega a 100% em cerca de {num(math.log(100 / cob) / math.log((1 + g[5] / 100) / (1 + lpa / 100)), 0)} anos")
    if modo == "EUROPA" and e.get("corte_regulatorio"): alertas.append("Corte anterior imposto por regulador; o contador zerou mesmo assim")
    # selo
    altas10 = sum(b > a * (1 + EPS) for a, b in zip(s[-11:], s[-10:])) if len(s) >= 11 else 0
    entrada = up >= 10 or (modo == "EUROPA" and nc >= 10 and altas10 >= 7)
    risco = [m for c, m in ((e.get("corte_anunciado"), "corte ou suspensão anunciados"), (s[-1] == 0, "nenhum dividendo no último ano fechado"), (e.get("prejuizo_2_anos"), "prejuízo em 2 anos seguidos"),
        (D3 and (cor_d == "vermelho" or (juros is not None and juros < 3)), "dívida paga dividendo, com agravante"),
        (cor_c == cor_d == "vermelho", "cobertura e dívida (ou capital) no vermelho"),
        (setor == "financeira" and cor_d == "vermelho", "capital abaixo da exigência")) if c]
    if risco: selo, motivos = "RISCO DE CORTE", risco
    elif len(s) < 6 or cor_c is None or cor_d is None:
        selo = "DADOS INSUFICIENTES"
        motivos = [m for c, m in ((len(s) < 6, "menos de 6 anos de dividendos"), (cor_c is None, "cobertura não informada"),
                                  (cor_d is None, "dívida ou capital regulatório não informado")) if c]
    elif up >= 10 and F2 and (F1 or F3): selo, motivos = "FALSO ARISTOCRATA / ALERTA", ["perda real com aumento simbólico ou desaceleração"]
    elif up >= (25 if modo == "EUA" else 10) and r3 > 0 and r5 > 0 and not F3 and cor_c == cor_d == "verde" and D3 is False and len(s) >= 11:
        selo, motivos = "ARISTOCRATA DE ELITE", [f"{up} anos de aumento, crescimento real, cobertura e dívida verdes"]
    elif entrada and r3 >= 0 and r5 >= 0 and "vermelho" not in (cor_c, cor_d) and not D3:
        selo, motivos = "CRESCIMENTO SÓLIDO", ["histórico mínimo atendido, crescimento real e nenhum vermelho"]
    else:
        selo = "EM OBSERVAÇÃO"
        motivos = [m for c, m in ((not entrada, "histórico mínimo não atendido"), (r3 is None or r3 < 0 or r5 is None or r5 < 0, "sem crescimento real"),
            (cor_c == "vermelho", "cobertura vermelha"), (cor_d == "vermelho", "dívida vermelha"), (D3, "dividendo financiado por dívida")) if c]
    if chow is not None:
        if selo in ("ARISTOCRATA DE ELITE", "CRESCIMENTO SÓLIDO") and chow < corte: alertas.append("Chowder não passa: o preço atual exige crescimento maior")
        if selo in ("RISCO DE CORTE", "FALSO ARISTOCRATA / ALERTA") and chow >= corte: alertas.append("Chowder passa, mas o número pode vir de queda no preço")
    no_ind = e.get("membro_indice_confirmado")
    if modo == "EUA":
        hier = "Compatível com Dividend King (lista independente)" if up >= 50 else ("S&P 500 Dividend Aristocrat" if no_ind else "Compatível com Dividend Champion; presença no índice S&P não confirmada") if up >= 25 \
            else "Compatível com Dividend Contender (lista independente)" if up >= 10 else "Compatível com Dividend Challenger (lista independente)" if up >= 5 else "Sem enquadramento"
    else: hier = ("S&P Europe 350 Dividend Aristocrat" if no_ind else "Compatível com o critério de 10 anos do S&P Europe 350 Dividend Aristocrats") if up >= 10 else "Em formação" if up >= 5 else "Sem enquadramento"
    # tributos e projecao
    trib = tributar(pais, e.get("residencia"), hoje, setor)
    tau = 1 - trib["liquido"] / 100 if "liquido" in trib else 0.0
    if "liquido" not in trib: avisos.append("Projeção com reinvestimento sem imposto, por falta de alíquota")
    disp = [v for n, v in g.items() if n != 1 and v is not None]
    proj = None
    H = sorted({5, 10, 15, int(e.get("horizonte") or 15)})
    if disp:
        g0 = min(disp + [10.0])
        if g0 < 0: avisos.append("DGR negativo: sem projeção de crescimento; só renda estável e estresse"); 
        base = max(g0, 0.0); kw = dict(tau=tau, N=max(H), payout=cob if isinstance(cob, (int, float)) else None, teto=fc[1], g_lpa=lpa)
        nomes = ("base", "estresse") if g0 < 0 else ("conservador", "base", "extrapolacao", "estresse")
        if selo == "RISCO DE CORTE": nomes = ("estresse",) + tuple(n for n in nomes if n != "estresse")
        proj = {"g0": base, "gT": min(base, infl + 1), "tau": tau, "cenarios": {n: [p for p in projetar(y, base, infl, modo=n, **kw) if p["ano"] in H] for n in nomes}}
    else: avisos.append("Projeção não calculada: faltam dados de DGR")
    conf = "Baixa" if selo == "DADOS INSUFICIENTES" or len(faltas) >= 3 else "Média" if faltas or len(s) < 11 else "Alta"
    return dict(ticker=e["ticker"], pais=pais, modo=modo, setor=setor, periodo=f"{anos[0]}-{anos[-1]}", inflacao=infl, selo=selo, motivos=motivos, confianca=conf,
        hierarquia=hier, anos_aumento=up, anos_sem_corte=nc, dgr=g, dgr_real={n: real(v, infl) for n, v in g.items()}, razao_R=R, dividend_yield=y, chowder=chow, chowder_corte=corte,
        metrica_cobertura=metrica, cobertura=cob, cor_cobertura=cor_c, divida_ebitda=div, cor_divida=cor_d, cobertura_juros=juros,
        divida_paga_dividendo=D3, projecao=proj, tributacao=trib, alertas=alertas, avisos=avisos, faltas=faltas)

ROT = {"conservador": "Conservador", "base": "Base", "extrapolacao": "Extrapolação (só referência)", "estresse": "Estresse (corte de 30% no ano 3)"}
def relatorio(r):
    o = [f"# {r['ticker']} — análise de dividend growth", "", f"**Selo: {r['selo']}** · confiança dos dados: {r['confianca'].lower()} · Modo {r['modo'].title() if r['modo'] != 'EUA' else 'EUA'} · dados de {r['periodo']}", "",
         "Motivo: " + "; ".join(r["motivos"]) + ".", "", "## 1. Scorecard", "", "| Critério | Resultado | Situação |", "| --- | --- | --- |"]
    passa = "não calculado" if r["chowder"] is None else "passa" if r["chowder"] >= r["chowder_corte"] - EPS else "não passa"
    cob = "não coberto" if r["cobertura"] == "nao_coberto" else pct(r["cobertura"], 0) if r["cobertura"] is not None else "não informado"
    o += [f"| Enquadramento | {r['hierarquia']} | {r['anos_aumento']} anos de aumento; {r['anos_sem_corte']} sem corte |", f"| {r['metrica_cobertura']} | {cob} | {r['cor_cobertura'] or 'não testado'} |"]
    if r["setor"] == "financeira": o.append(f"| Capital regulatório | {'—' if r['cor_divida'] is None else 'acima da exigência' if r['cor_divida'] == 'verde' else 'abaixo da exigência'} | {r['cor_divida'] or 'não testado'} |")
    else: o.append(f"| Dívida líquida / EBITDA | {num(r['divida_ebitda'], 1) if r['divida_ebitda'] is not None else 'não informado'} | {r['cor_divida'] or 'não testado'} |")
    o.append(f"| Dividendo pago com dívida | {'não testado' if r['divida_paga_dividendo'] is None else 'sim' if r['divida_paga_dividendo'] else 'não se aplica ao setor' if r['setor'] in ('utility', 'reit', 'financeira') else 'não'} | 2 de 3 anos |")
    o += ["", "## 2. Trajetória do dividendo", "", f"Inflação usada: {pct(r['inflacao'], 1)} ao ano.", "", "| Janela | DGR nominal | DGR real |", "| --- | --- | --- |"]
    o += [f"| {n} ano{'s' if n > 1 else ''} | {pct(r['dgr'][n])} | {pct(r['dgr_real'][n])} |" for n in (1, 3, 5, 10)]
    o += ["", f"Chowder Number: {num(r['chowder'], 1)} (yield de {pct(r['dividend_yield'])} + DGR de 5 anos). Corte aplicável: {r['chowder_corte']}. Resultado: {passa}. Ele não altera o selo.", "", "## 3. Projeção de Yield on Cost", ""]
    p = r["projecao"]
    if p:
        o += [f"Crescimento inicial de {pct(p['g0'], 1)}, reduzido até {pct(p['gT'], 1)} no ano 10. Reinvestimento líquido de imposto efetivo de {pct(p['tau'] * 100, 1)}.", "", "| Cenário | Ano | YoC bruto | YoC bruto com reinvestimento líquido | YoC em poder de compra |", "| --- | --- | --- | --- | --- |"]
        o += [f"| {ROT[n]} | {x['ano']} | {pct(x['yoc'])} | {pct(x['yoc_reinv'])} | {pct(x['yoc_real'])} |" for n, l in p["cenarios"].items() for x in l]
        o += ["", "Yield on Cost não é retorno e não serve para comparar ações. A projeção supõe que o preço acompanhe o dividendo."]
    else: o.append("Não calculada por falta de dados.")
    t = r["tributacao"]; o += ["", "## 4. Alerta tributário", ""]
    if "liquido" in t:
        o += [f"Empresa: {r['pais']}. Residência do investidor: {t['residencia']}.", "", "| Item | Valor |", "| --- | --- |", f"| Retenção geral no país da empresa | {pct(t['geral'], 1)} |", f"| Retenção final para a residência | {pct(t['final'], 1)} |",
              f"| Imposto na residência | {pct(t['imposto_residencia'], 0)} |", f"| Sobra de cada 100 | {num(t['liquido'], 1)} |"]
        if t["liquido_sem_devolucao"] < t["liquido"] - EPS: o.append(f"| Sobra sem pedir a devolução | {num(t['liquido_sem_devolucao'], 1)} |")
        o += ["", f"{t['nota']} Alíquota revisada em {t['revisao']} ([PwC]({t['url']})), fonte secundária."]
    elif "geral" in t: o.append(f"Retenção geral em {r['pais']}: {pct(t['geral'], 1)} (revisão de {t['revisao']}).")
    if t["avisos"]: o += [""] + [f"- {a}." for a in t["avisos"]]
    o += ["", "## 5. Alertas e limites", ""] + ([f"- {a}." for a in r["alertas"]] or ["- Nenhum alerta das regras automáticas."])
    o += [f"- {a}." for a in r["avisos"]]
    if r["faltas"]: o.append("- Dados ausentes: " + "; ".join(r["faltas"]) + ".")
    o += ["", "Análise educativa, sem recomendação de compra ou venda. Crescimento passado de dividendos não garante crescimento futuro. Os limiares são regras práticas, sem calibração histórica. Para imposto, consulte um contador."]
    return "\n".join(o)

if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    if len(a) != 1: sys.exit(__doc__)
    try: res = analisar(json.loads(Path(a[0]).read_text(encoding="utf-8")))
    except EntradaInvalida as x: sys.exit(f"ENTRADA INVÁLIDA: {x}")
    print(relatorio(res) if "--md" in sys.argv else json.dumps(res, ensure_ascii=False, indent=2))
