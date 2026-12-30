"""Põe em documentos.json os números que a pessoa leu nos documentos da SEC e digitou no formulário do GitHub (Actions).

Não lê a SEC: ela recusa rotinas que saem da rede do GitHub. Só confere o que foi digitado, grava e escreve um resumo do que mudou.
Uso: python3 atualizar_documentos.py empresa|fundos  (os campos vêm em variáveis de ambiente, com os nomes do formulário)
     python3 atualizar_documentos.py aviso           (os campos vêm no texto de uma issue, em CORPO, uma linha "campo: valor" para cada um)
"""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys

ARQUIVO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "documentos.json")
SEC = re.compile(r"^https://www\.sec\.gov/Archives/edgar/data/\d+/[\w./-]+$")
FUNDOS = ("IBIT", "FBTC", "GBTC", "MINI")     # na ordem de documentos.json
SALTO = 0.5                                   # mudança maior que esta pede a caixa "é isso mesmo"

CAMPOS_EMPRESA = ("DATA", "BITCOINS", "CUSTO_TOTAL", "CUSTO_MEDIO", "LINK")
_ACOES = "https://github.com/nilsonjacobcosta/market-lab/actions/workflows/"
FORMULARIOS = f"[Strategy]({_ACOES}sec-strategy.yml) ou [quatro fundos]({_ACOES}sec-fundos.yml)"
FIM_DE_ANO = ("FIM_DE_ANO", "LINK_FIM_DE_ANO")
CAMPOS_FUNDOS = ("DATA", *FUNDOS, *(f"LINK_{x}" for x in FUNDOS))
CIK = {"STRATEGY_LINK": 1050446, "STRATEGY_LINK_FIM_DE_ANO": 1050446,
       "FUNDOS_LINK_IBIT": 1980994, "FUNDOS_LINK_FBTC": 1852317, "FUNDOS_LINK_GBTC": 1588489, "FUNDOS_LINK_MINI": 2015034}


class Recusa(ValueError):
    """Erro de digitação ou de coerência, dito em português para quem preencheu."""


def inteiro(texto: str, nome: str) -> int:
    """855000, 855.000 ou 855,000. Recusa casa decimal, para 855,5 não virar 8.555."""
    t = re.sub(r"[\s$]|US", "", texto)
    if not re.fullmatch(r"\d+|\d{1,3}(\.\d{3})+|\d{1,3}(,\d{3})+", t) or int(re.sub(r"\D", "", t)) == 0:
        raise Recusa(f"{nome}: escreva só o número inteiro, como 855.000. Veio “{texto}”.")
    return int(re.sub(r"\D", "", t))


def bilhoes(texto: str, nome: str) -> int:
    t = re.sub(r"[\s$]|US|bilhões|billion", "", texto).replace(",", ".")
    if not re.fullmatch(r"\d{1,4}(\.\d{1,3})?", t) or float(t) == 0:
        raise Recusa(f"{nome}: escreva em bilhões de dólares, como 64,42. Veio “{texto}”.")
    return round(float(t) * 1e9)


def data(texto: str, nome: str, hoje: dt.date) -> str:
    m = re.fullmatch(r"\s*(\d{1,2})/(\d{1,2})/(\d{4})\s*", texto)
    try:
        d = dt.date(int(m[3]), int(m[2]), int(m[1])) if m else dt.date.fromisoformat(texto.strip())
    except ValueError:
        raise Recusa(f"{nome}: escreva dia/mês/ano, como 27/12/2026. Veio “{texto}”.") from None
    if d > hoje:
        raise Recusa(f"{nome}: {d:%d/%m/%Y} ainda não chegou.")
    return d.isoformat()


def link(texto: str, nome: str) -> str:
    t = texto.strip()
    t = re.sub(r"^https://www\.sec\.gov/ix\?doc=/", "https://www.sec.gov/", t)   # o leitor da SEC embrulha o endereço do documento
    if not SEC.match(t):
        raise Recusa(f"{nome}: cole o endereço do documento, que começa com https://www.sec.gov/Archives/edgar/data/")
    return t


def br(x: float) -> str:
    return f"{x:,.0f}".replace(",", ".")


def dia(iso: str) -> str:
    return "/".join(reversed(iso.split("-")))


def salto(antes: int, agora: int, nome: str, certo: bool) -> None:
    if abs(agora / antes - 1) > SALTO and not certo:
        raise Recusa(f"{nome}: de {br(antes)} para {br(agora)} é mudança demais. Confira os zeros. Se estiver certo, marque a caixa “é isso mesmo”.")


def empresa(d: dict, c: dict, hoje: dt.date) -> list[list[str]]:
    e = d["empresa"]
    em, q = data(c["DATA"], "Data", hoje), inteiro(c["BITCOINS"], "Bitcoins")
    total, medio, url = bilhoes(c["CUSTO_TOTAL"], "Custo total"), inteiro(c["CUSTO_MEDIO"], "Custo médio"), link(c["LINK"], "Link")
    if em <= e["em"]:
        raise Recusa(f"Data: o Terminal já tem o número de {dia(e['em'])}. Use um documento mais novo.")
    if abs(total / q / medio - 1) > 0.01:
        raise Recusa(f"US$ {br(total)} ÷ {br(q)} bitcoins dá US$ {br(total / q)}, e o custo médio digitado foi US$ {br(medio)}. Confira os três números.")
    salto(e["bitcoins"], q, "Bitcoins", c.get("CERTO") == "true")
    ano, fins, fim = int(em[:4]) - 1, [x[0] for x in e["fins_de_ano"]], (c.get("FIM_DE_ANO") or "").strip()
    linhas = [["Data", dia(e["em"]), dia(em)], ["Bitcoins", br(e["bitcoins"]), br(q)], ["Custo total, em US$", br(e["custo_total"]), br(total)], ["Custo médio, em US$", br(e["custo_medio"]), br(medio)]]
    if f"{ano}-12-31" not in fins:
        if not fim or not (c.get("LINK_FIM_DE_ANO") or "").strip():
            raise Recusa(f"Falta o fim de {ano}: preencha os bitcoins em 31/12/{ano} e o link do documento (o 10-K traz os dois). A tabela da página precisa dele.")
        q_fim = inteiro(fim, "Bitcoins no fim do ano")
        salto(e["bitcoins"], q_fim, "Bitcoins no fim do ano", c.get("CERTO") == "true")
        e["fins_de_ano"].append([f"{ano}-12-31", q_fim])
        e["url_fins_de_ano"] = link(c["LINK_FIM_DE_ANO"], "Link do fim do ano")
        linhas.append([f"Fim de {ano}", "–", br(q_fim)])
    elif fim:
        raise Recusa(f"O fim de {ano} já está no Terminal. Deixe esse campo em branco.")
    e.update(em=em, bitcoins=q, custo_total=total, custo_medio=medio, url=url)
    return linhas


def fundos(d: dict, c: dict, hoje: dt.date) -> list[list[str]]:
    f = d["fundos"]
    ate = data(c["DATA"], "Data", hoje)
    if ate[5:] not in ("03-31", "06-30", "09-30", "12-31"):
        raise Recusa("Data: use o último dia do trimestre (31/03, 30/06, 30/09 ou 31/12).")
    if ate <= f["ate"]:
        raise Recusa(f"Data: o Terminal já tem os números de {dia(f['ate'])}. Use um trimestre mais novo.")
    de = f"{int(ate[:4]) - 1}-12-31"
    if de not in (f["de"], f["ate"]):
        raise Recusa(f"A comparação começa em {dia(de)}, e esse número ainda não está no Terminal. Preencha primeiro o trimestre que terminou em {dia(de)}.")
    linhas = [["Data", dia(f["ate"]), dia(ate)]]
    for sigla, x in zip(FUNDOS, f["itens"], strict=True):
        q, url = inteiro(c[sigla], sigla), link(c[f"LINK_{sigla}"], f"Link {sigla}")
        salto(x["agora"], q, x["nome"], c.get("CERTO") == "true")
        linhas.append([x["nome"], br(x["agora"]), br(q)])
        x.update(antes=x["antes"] if de == f["de"] else x["agora"], agora=q, url=url)
    f.update(de=de, ate=ate)
    return linhas


def ler_aviso(corpo: str) -> dict[str, dict]:
    """O texto da issue vira os mesmos campos dos formulários. Linha fora do modelo é recusada, nunca adivinhada."""
    modelo = {f"{g}_{x}": (g, x) for g, xs in (("STRATEGY", CAMPOS_EMPRESA + FIM_DE_ANO), ("FUNDOS", CAMPOS_FUNDOS)) for x in xs}
    grupos: dict[str, dict] = {}
    for bruta in corpo.splitlines():
        linha = bruta.strip()
        if not linha or linha.startswith("```"):
            continue
        campo, dois_pontos, valor = linha.partition(":")
        campo, valor = campo.strip().upper(), valor.strip()
        if not dois_pontos or campo not in modelo:
            raise Recusa(f"Linha fora do modelo: “{linha[:80]}”.")
        g, x = modelo[campo]
        if x in grupos.setdefault(g, {}):
            raise Recusa(f"O campo {campo.lower()} aparece duas vezes.")
        if campo in CIK and valor and not re.search(rf"/data/0*{CIK[campo]}/", valor):
            raise Recusa(f"{campo.lower()}: o endereço não é da pasta certa na SEC (código {CIK[campo]}).")
        grupos[g][x] = valor
    if not grupos:
        raise Recusa("O aviso está vazio.")
    for g, xs in (("STRATEGY", CAMPOS_EMPRESA), ("FUNDOS", CAMPOS_FUNDOS)):
        faltam = [f"{g}_{x}".lower() for x in xs if g in grupos and not grupos[g].get(x)]
        if faltam:
            raise Recusa(f"Faltam campos: {', '.join(faltam)}.")
    return grupos


def aviso(d: dict, c: dict, hoje: dt.date) -> list[list[str]]:
    """Empresa, fundos ou os dois. Se um for recusado, nada é gravado. A caixa "é isso mesmo" só existe no formulário."""
    grupos, linhas = ler_aviso(c.get("CORPO", "")), []
    if "STRATEGY" in grupos:
        linhas += [["**Strategy**", "", ""], *empresa(d, grupos["STRATEGY"], hoje)]
    if "FUNDOS" in grupos:
        linhas += [["**Quatro fundos**", "", ""], *fundos(d, grupos["FUNDOS"], hoje)]
    return linhas


def escrever(d: dict) -> str:
    """O mesmo desenho do arquivo de antes, para a revisão mostrar só o que mudou."""
    j = lambda x: json.dumps(x, ensure_ascii=False)  # noqa: E731
    e, f = d["empresa"], d["fundos"]
    itens = ",\n".join("  " + j(x) for x in f["itens"])
    return (f'{{\n "descricao": {j(d["descricao"])},\n "conferido_em": {j(d["conferido_em"])},\n'
            f' "empresa": {{"nome": {j(e["nome"])}, "em": {j(e["em"])}, "bitcoins": {e["bitcoins"]}, "custo_total": {e["custo_total"]}, "custo_medio": {e["custo_medio"]},\n'
            f'  "url": {j(e["url"])},\n  "fins_de_ano": {j(e["fins_de_ano"])},\n  "url_fins_de_ano": {j(e["url_fins_de_ano"])}}},\n'
            f' "fundos": {{"de": {j(f["de"])}, "ate": {j(f["ate"])}, "itens": [\n{itens}]}}\n}}\n')


def main() -> int:
    qual = sys.argv[1] if len(sys.argv) == 2 else ""
    if qual not in ("empresa", "fundos", "aviso"):
        print("uso: python3 atualizar_documentos.py empresa|fundos|aviso", file=sys.stderr)
        return 2
    hoje = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=3)).date()
    with open(ARQUIVO, encoding="utf-8") as x:
        d = json.load(x)
    try:
        linhas = {"empresa": empresa, "fundos": fundos, "aviso": aviso}[qual](d, dict(os.environ), hoje)
    except Recusa as e:
        print(f"::error::{e}")
        volta = f"Abra outro aviso com a correção, ou preencha o formulário: {FORMULARIOS}." if qual == "aviso" else "Corrija e rode de novo."
        resumo = f"### Nada foi mudado\n\n{e}\n\n{volta}\n"
        codigo = 1
    else:
        d["conferido_em"] = hoje.isoformat()
        with open(ARQUIVO, "w", encoding="utf-8") as x:
            x.write(escrever(d))
        resumo = "| | Antes | Agora |\n|---|---|---|\n" + "".join(f"| {' | '.join(x)} |\n" for x in linhas)
        codigo = 0
    print(resumo)
    if os.environ.get("RESUMO"):
        with open(os.environ["RESUMO"], "w", encoding="utf-8") as x:
            x.write(resumo)
    return codigo


if __name__ == "__main__":
    sys.exit(main())
