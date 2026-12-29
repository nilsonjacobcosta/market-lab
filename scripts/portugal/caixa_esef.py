#!/usr/bin/env python3
"""Monitor Portugal — caixa, investimento, dívida e lucro por ano (relatórios ESEF), para os critérios da Skill
Dividend Growth Global. Reaproveita a leitura de fundamentos_esef.py.

Uso: python3 scripts/portugal/caixa_esef.py [--saida dados/portugal/caixa_esef.json]
"""
import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fundamentos_esef as fe  # noqa: E402

FCO = ["CashFlowsFromUsedInOperatingActivities", "CashFlowsFromUsedInOperatingActivitiesContinuingOperations"]
CAPEX = [["PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities",
          "PurchaseOfPropertyPlantAndEquipmentIntangibleAssetsOtherThanGoodwillInvestmentPropertyAndOtherNoncurrentAssets"],
         ["PurchaseOfIntangibleAssetsClassifiedAsInvestingActivities"]]
# Rubricas de investimento próprias da empresa (extensões ESEF), conferidas nos relatórios. Mapa explícito e auditável.
CAPEX_EXT = {  # várias: a empresa mudou o nome da rubrica ao longo dos anos; usa a primeira presente
    "EDP": ["edp:PagamentosRelativosAActivosFixosTangiveisEIntangiveis"],
    "EDPR": ["edpr:CashPaymentsRelatingToPropertyPlantAndEquipmentAndIntangibleAssets"],
    "EGL": ["egl:PagamentosDeAtivosTangiveisIntangiveisEAtivos",
            "egl:PagamentosDeAtivosTangiveisIntangiveisEAtivosSobDireitoDeUso",
            "egl:PurchaseFromTangibleAssetsIntangibleAssetsAndRightOfUseAssets"],
    "GALP": ["galp:PagamentosPorAquisiçõesDeAtivosTangíveisEIntangíveis",
             "galp:PaymentsForTheAcquisitionOfTangibleAndIntangibleAssets"],
    "JMT": ["Jeronimomartins:PurchaseOfPropertyPlantAndEquipmentAndIntangibleAssetsClassifiedAsInvestingActivities"],
    "SON": ["SON:PurchaseOfPropertyPlantAndEquipmentAndIntangibleAssetsClassifiedAsInvestingActivities",
            "Sonae:PurchaseOfPropertyPlantAndEquipmentAndIntangibleAssetsClassifiedAsInvestingActivities"],
}


def caixa_operacional(idx, dur):
    v = fe.pega(idx, FCO, dur)[0]
    if v is not None:
        return v
    bruto = fe.pega(idx, ["CashFlowsFromUsedInOperations"], dur)[0]
    if bruto is None:
        return None
    liquido = fe.pega(idx, ["IncomeTaxesPaidRefundClassifiedAsOperatingActivities"], dur)[0]  # já com sinal
    if liquido is not None:
        return bruto + liquido
    pago = fe.pega(idx, ["IncomeTaxesPaidClassifiedAsOperatingActivities"], dur)[0]
    return bruto - abs(pago or 0)


def linha_ano(idx, ano, papel):
    d = fe.extrair(idx, ano, papel)
    dur = fe.periodos(ano)[0]
    fco = caixa_operacional(idx, dur)
    partes = [fe.pega(idx, nomes, dur)[0] for nomes in CAPEX]
    propria = next((idx[(c, dur)] for c in CAPEX_EXT.get(papel, []) if (c, dur) in idx), None)
    if propria is not None:
        partes = [propria]  # já inclui tangíveis e intangíveis
    capex = None if all(v is None for v in partes) else sum(abs(v) for v in partes if v is not None)
    dl = None
    if d["emprestimos"] is not None and d["caixa"] is not None:
        dl = d["emprestimos"] + (d["locacoes"] or 0) - d["caixa"]
    op = d["op"]
    if op is None and d["lai"] is not None and d["desp_fin"] is not None:
        op = d["lai"] + abs(d["desp_fin"]) - abs(d["rec_fin"] or 0)
    juros = None
    if op is not None and d["desp_fin"]:
        juros = round(op / abs(d["desp_fin"]), 2)
    return {"ano": ano, "fco": fco, "capex": capex,
            "fcf": None if fco is None or capex is None else fco - capex,
            "div_pagos": None if d["div_pagos"] is None else abs(d["div_pagos"]),
            "divida_liquida": dl, "lucro": d["ll"], "cobertura_juros": juros}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--saida", default=str(fe.DADOS / "caixa_esef.json"))
    a = ap.parse_args()
    universo = json.loads((fe.DADOS / "universo.json").read_text(encoding="utf-8"))
    fund = json.loads((fe.DADOS / "fundamentos.json").read_text(encoding="utf-8"))["papeis"]
    base = fe.todos_relatorios_pt()
    saida = {"gerado_em": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
             "fonte": "Relatórios anuais ESEF (iXBRL) via filings.xbrl.org", "papeis": {}}
    for p in universo["papeis"]:
        t = p["papel"]
        if p.get("setor") == "Banca":  # bancos e sociedades financeiras não usam FCF nem dívida/EBITDA na Skill
            continue
        lei = (fund.get(t) or {}).get("lei")
        rel = (base.get(lei) or {}).get("relatorios") or []
        anos, erros = {}, []
        for ano in sorted({int(r["periodo"][:4]) for r in rel if r.get("periodo")}, reverse=True)[:6]:
            for cand in fe.escolher(rel, ano):
                if not cand.get("json_url"):
                    continue
                try:
                    idx = fe.indexar(fe.get_json(fe.FXO + cand["json_url"]))
                except Exception as e:
                    erros.append(f"{ano}: {str(e)[:80]}")
                    continue
                d = linha_ano(idx, ano, t)
                if d["lucro"] is not None or ano not in anos:
                    d["relatorio_url"] = fe.FXO + (cand.get("viewer_url") or cand.get("report_url") or "")
                    anos[ano] = d
                if d["lucro"] is not None:
                    break
        saida["papeis"][t] = {"anos": [anos[k] for k in sorted(anos)], **({"erros": erros} if erros else {})}
        u = anos[max(anos)] if anos else {}
        print(f"{t:6} anos={sorted(anos)} fcf={u.get('fcf')} div={u.get('div_pagos')} dl={u.get('divida_liquida')} {erros or ''}", flush=True)
    Path(a.saida).write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
