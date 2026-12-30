"""Aceite do terminal.json: trava da publicação do Terminal de estudo do Bitcoin.

Uso: python3 scripts/terminal/aceite.py caminho/terminal.json [--anterior caminho] [--aceitar-revisao] [--amostra]
Código de saída 0 = aprovado; 1 = reprovado (o workflow não publica).

Critérios:
- os 20 indicadores do catálogo, com valor, posição e séries do tamanho certo, dentro da faixa plausível e com no máximo 1% de
  dias sem valor;
- cada referência em dólares da escada bate com o indicador dela (preço ÷ referência), com folga de 0,5%;
- as linhas de referência do catálogo, cada uma dentro da faixa dela em relação ao preço, com a contagem de dias coerente, e ao
  menos um ciclo entre recordes, em ordem;
- último dia completo com no máximo 3 dias de atraso;
- nenhum salto fora do comum no último dia: mais de 3 vezes a maior mudança diária dos 12 meses anteriores. Em 12 anos de dados
  isso aconteceu 4 vezes nas 20 séries. A publicação espera um dia, e a fonte tem tempo de corrigir; no dia seguinte, se o valor
  se confirmar, ela sai sozinha. Para publicar antes, conferir o valor e usar "aceitar revisão";
- na última semana em comum, preço a até 10% do Yahoo e custo a até 5% da Coin Metrics. Sem a segunda fonte, ou com ela parada há
  mais de 21 dias, avisa e segue; a página mostra até quando vai a comparação;
- com --anterior: o último dia não anda para trás, e o passado não muda, nem nas semanas nem nos últimos 12 meses, dia a dia. Uma
  série reprova se mais de 2% dos pontos já publicados mudarem mais de 2%. A fonte às vezes recalcula o histórico: nesse caso,
  conferir o motivo e, se fizer sentido, rodar o workflow à mão com a opção "aceitar revisão".
--amostra ignora o atraso (arquivo sintético de teste); sem ela, um arquivo marcado como sintético é reprovado.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import os
import statistics
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import contas as c  # noqa: E402
import laboratorio  # noqa: E402
CATALOGO = os.path.join(AQUI, "catalogo.json")
ATRASO_MAXIMO, SEGUNDA_FONTE_VELHA = 3, 21   # dias
SEM_VALOR = 0.01                        # parte dos pontos de uma série que pode faltar
FOLGA_NIVEL = 0.005
SALTO = 3
LIMITE_PRECO, LIMITE_CUSTO = 10, 5      # % de diferença na última semana em comum com a segunda fonte
SEM_PRECO = 0.05                        # parte das semanas que pode faltar em um mercado da sala Mercado em volta
SALTO_DOLAR = 0.2                       # em uma semana; desde 2012, a maior mudança foi de 9,6%
MUDOU, PARTE_QUE_MUDOU = 0.02, 0.02
CAMPOS = ("gerado_utc", "gerado_brt", "ultimo_dia", "fonte", "halvings", "preco", "niveis", "indicadores", "no_quarto_mais_baixo",
          "correlacao", "conferencia", "semanal", "diario", "referencias", "ciclos", "mineracao", "laboratorio", "hoje", "volta", "compra", "derivativos")


def _numero(x) -> bool:
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)


def _serie(nome: str, v, tamanho: int, faixa: tuple[float, float], pode_comecar_vazia: bool, termina_com_valor: bool) -> list[str]:
    """Um furo isolado passa em qualquer ponto, menos no último dia: um domingo sem valor não pode segurar a semana inteira."""
    if not isinstance(v, list) or len(v) != tamanho:
        return [f"{nome}: {len(v) if isinstance(v, list) else 'sem'} pontos, esperava {tamanho}"]
    inicio = next((i for i, x in enumerate(v) if x is not None), tamanho)
    if inicio == tamanho or (inicio > SEM_VALOR * tamanho and not pode_comecar_vazia):
        return [f"{nome}: sem dado no começo"]
    if v[-1] is None and termina_com_valor:
        return [f"{nome}: sem dado no último ponto"]
    furos = [i for i, x in enumerate(v[inicio:], inicio) if x is None]
    if len(furos) > SEM_VALOR * (tamanho - inicio):
        return [f"{nome}: {len(furos)} pontos sem valor, o primeiro na posição {furos[0]}"]
    for i, x in enumerate(v[inicio:], inicio):
        if x is not None and not _numero(x):
            return [f"{nome}: ponto {i} não é número"]
        if x is not None and not faixa[0] <= x <= faixa[1]:
            return [f"{nome}: valor {x} no ponto {i}, fora da faixa {list(faixa)}"]
    return []


def salto_no_ultimo_dia(diario: dict, faixas: dict) -> list[str]:
    """Séries em que a mudança do último dia foge do que ela mesma fez nos 12 meses anteriores. Razão para as que só têm valor
    positivo; diferença para as que passam por zero."""
    erros = []
    for k, v in diario["valores"].items():
        x = [y for y in v if y is not None]
        mudou = [abs(math.log(b / a)) if faixas[k][0] > 0 else abs(b - a) for a, b in zip(x, x[1:])]
        if mudou[-1] > SALTO * max(mudou[:-1]):
            erros.append(f"{k}: salto fora do comum no último dia, de {x[-2]} para {x[-1]}")
    return erros


def _niveis(d: dict, itens: dict) -> list[str]:
    """A escada em dólares contra os indicadores: preço ÷ referência tem de dar o valor do indicador."""
    erros = []
    preco, niveis = d["preco"], d["niveis"]
    if not _numero(preco) or any(k not in itens or not _numero(n.get("valor")) or n["valor"] <= 0 for k, n in niveis.items()):
        return ["escada: preço ou referência sem número"]
    for k, n in niveis.items():
        valor = d["indicadores"][k]["valor"]
        esperado = 1 + valor / 100 if k == "drawdown" else valor
        if abs(preco / n["valor"] / esperado - 1) > FOLGA_NIVEL:
            erros.append(f"escada: preço ÷ {k} dá {preco / n['valor']:.4f}, e o indicador diz {esperado:.4f}")
    return erros


def _referencias(d: dict, cat: dict, tamanhos: dict[str, int], faixas: dict) -> list[str]:
    """As linhas em dólares da sala Preço e custos: valor, contagem de dias e séries, sempre em relação ao preço do mesmo dia."""
    erros, r = [], d["referencias"]
    itens = {i["id"]: i for i in cat["referencias"]["itens"]}
    if set(r["linhas"]) != set(itens):
        return [f"referências diferentes do catálogo: {sorted(set(r['linhas']) ^ set(itens))}"]
    for k, x in r["linhas"].items():
        minimo, maximo = itens[k].get("faixa") or faixas[k]
        if not _numero(x.get("valor")) or x["valor"] <= 0 or not minimo <= d["preco"] / x["valor"] <= maximo:
            erros.append(f"referência {k}: preço ÷ {x.get('valor')} fora da faixa [{minimo}, {maximo}]")
            continue
        if not 0 <= x["abaixo"] <= x["dias"] or (x["abaixo"] > 0) != (x["menor"] < 1) or not x["desde"] <= x["menor_em"] <= d["ultimo_dia"]:
            erros.append(f"referência {k}: contagem de dias incoerente")
        total = (dt.date.fromisoformat(d["ultimo_dia"]) - dt.date.fromisoformat(x["desde"])).days + 1
        if not (1 - SEM_VALOR) * total <= x["dias"] <= total:
            erros.append(f"referência {k}: {x['dias']} dias com dado, em {total} desde {x['desde']}")
        if "indicador" not in itens[k] and sum(p[3] for p in x.get("periodos", [])) != x["abaixo"]:
            erros.append(f"referência {k}: os períodos não somam os dias abaixo")
        if k in d["niveis"] and abs(x["valor"] / d["niveis"][k]["valor"] - 1) > FOLGA_NIVEL:
            erros.append(f"referência {k}: valor diferente do da escada")
    novas = {k for k, i in itens.items() if "indicador" not in i}
    for parte, tamanho in tamanhos.items():
        if set(r[parte]["valores"]) != novas or (r[parte]["de"], r[parte]["passo"]) != (d[parte]["de"], d[parte]["passo"]):
            erros.append(f"referências, {parte}: séries, começo ou passo diferentes do esperado")
            continue
        for k, v in r[parte]["valores"].items():
            ruim = _serie(f"referências, {parte}, {k}", v, tamanho, (1e-6, 1e9), False, parte == "diario")
            minimo, maximo = itens[k]["faixa"]
            if not ruim:
                fora = [i for i, (p, x) in enumerate(zip(d[parte]["valores"]["preco"], v)) if None not in (p, x) and not minimo <= p / x <= maximo]
                ruim = [f"referências, {parte}, {k}: preço ÷ linha fora da faixa no ponto {fora[0]}"] if fora else []
            erros += ruim
    return erros


def _ciclos(d: dict) -> list[str]:
    cic = d["ciclos"]
    if not cic:
        return ["ciclos: nenhum"]
    if [x["topo"] for x in cic] != sorted({x["topo"] for x in cic}) or any(x["volta"] is None for x in cic[:-1]):
        return ["ciclos: fora de ordem ou com um recorde em aberto no meio"]
    if any(not x["topo"] < x["menor"] <= d["ultimo_dia"] or x["dias"] <= 0 or not -100 < x["queda"] < 0 or (x["volta"] is not None and x["volta"] <= x["dias"]) for x in cic):
        return ["ciclos: topo, menor fechamento e novo recorde incoerentes"]
    data = dt.date.fromisoformat
    for x in cic:
        idade = (data(d["ultimo_dia"]) - data(x["topo"])).days
        if (data(x["menor"]) - data(x["topo"])).days != x["dias"] or (x["volta"] or 0) > idade or (x["no_dia"] is not None and not -100 < x["no_dia"] <= 0):
            return [f"ciclos: datas e dias do topo de {x['topo']} não batem"]
    if cic[-1]["volta"] is None and cic[-1]["no_dia"] is None:
        return ["ciclos: sem a queda de hoje no ciclo atual"]
    return []


def _mineracao(d: dict, cat: dict, tamanhos: dict[str, int]) -> list[str]:
    """A sala Mineração e blocos: regras da rede que têm de fechar, ordem de grandeza e séries."""
    erros, m, faixas = [], d["mineracao"], cat["mineracao"]["grafico"]
    h, a, f = m["halving"], m["ajuste"], m["forca"]
    if h["faltam"] != h["bloco"] - m["altura"] or not 1 <= h["faltam"] <= 210_000 or h["bloco"] % 210_000 or abs(h["agora"] - 100 / 2 ** (h["bloco"] // 210_000)) > 1e-9:
        erros.append("mineração: a conta do halving não fecha")
    if not 1 <= a["faltam"] <= 2_016 or (m["altura"] + a["faltam"]) % 2_016 or not a["ultimos"] or any(not -75.1 <= x <= 300.1 for _, x in a["ultimos"]):
        erros.append("mineração: ajuste de dificuldade fora da regra da rede")
    if not 0 < f["valor"] <= f["recorde"] * 1.0001 or not 5 <= m["blocos"]["minutos"] <= 30 or not 0 <= m["receita"]["taxa30"] <= 100:
        erros.append("mineração: força, ritmo dos blocos ou taxa fora do esperado")
    if not 0 <= m["receita"]["taxas_dia"] <= m["receita"]["dia"] or not 10_000 <= m["blocos"]["transacoes_dia"] <= 5_000_000:
        erros.append("mineração: taxas maiores que a receita, ou transações fora da ordem de grandeza")
    cheios = [x for x in m["diario"]["valores"].get("cheios") or [] if x is not None]
    if len(cheios) > 1 and abs(cheios[-1] - cheios[-2]) > 30:   # média de 7 dias: de um dia para o outro, ela muda pouco
        erros.append(f"mineração: o espaço usado foi de {cheios[-2]}% para {cheios[-1]}% em um dia")
    if m["aperto"]["agora"] != (bool(m["aperto"]["periodos"]) and m["aperto"]["periodos"][-1][1] == d["ultimo_dia"]):
        erros.append("mineração: períodos de aperto não batem com o dia de hoje")
    for parte, tamanho in tamanhos.items():
        if set(m[parte]["valores"]) != set(faixas) or (m[parte]["de"], m[parte]["passo"]) != (d[parte]["de"], d[parte]["passo"]):
            erros.append(f"mineração, {parte}: séries, começo ou passo diferentes do esperado")
            continue
        for k, v in m[parte]["valores"].items():
            erros += _serie(f"mineração, {parte}, {k}", v, tamanho, faixas[k], False, parte == "diario")
    return erros


def _laboratorio(d: dict, semanas: int) -> list[str]:
    """A sala Laboratório: resumos que batem com os casos, partes de 0 a 100 e séries em reais do tamanho das semanas. Pode faltar
    (None): a página diz que os números não vieram, e as outras salas seguem."""
    erros, m = [], d["laboratorio"]
    if m is None:
        return []
    if [r["id"] for r in m["regras"]] != list(laboratorio.REGRAS):
        erros.append("laboratório: as regras não são as do protocolo")
    for r in m["regras"]:
        for p, x in r["prazos"].items():
            feitos = [k["prazos"][p] for k in r["casos"] if k["prazos"][p] is not None]
            certo = x["n"] == len(feitos) and _numero(x["base"]["mediana"]) and 0 <= x["base"]["abaixo"] <= 100
            if certo and feitos:            # os casos vêm com uma casa: no limite exato, as duas contagens valem
                fim, fundo = [f[0] for f in feitos], [f[1] for f in feitos]
                certo = (sum(v < 0 for v in fim) <= x["alarmes"] <= sum(v <= 0 for v in fim) and abs(statistics.median(fim) - x["mediana"]) < 0.11
                         and sum(v < laboratorio.SUSTO for v in fundo) <= x["sustos"] <= sum(v <= laboratorio.SUSTO for v in fundo)
                         and _numero(x["sorte"]) and 0 <= x["sorte"] <= 100)
            if not certo:
                erros.append(f"laboratório, {r['id']}, {p} dias: contagem incoerente")
    quantas = [len(m["quedas"].get(str(x), [])) for x in laboratorio.QUEDAS]
    if set(m["quedas"]) != {str(x) for x in laboratorio.QUEDAS} or not quantas[0] or quantas != sorted(quantas, reverse=True) or not -100 < m["queda_hoje"] <= 0.1:
        erros.append("laboratório: quedas fora do esperado")
    reais = m["reais"]
    if reais:
        dolar, selic = reais["dolar"], reais["selic"]
        if (len(dolar) != semanas or len(selic) != semanas or not all(_numero(x) and 0.5 <= x <= 50 for x in dolar) or not all(_numero(x) for x in selic)
                or any(b < a for a, b in zip(selic, selic[1:])) or any(abs(b / a - 1) > SALTO_DOLAR for a, b in zip(dolar, dolar[1:]))):
            erros.append("laboratório: dólar ou Selic com buraco, tamanho ou valor fora do esperado")
    return erros


def _hoje(d: dict) -> list[str]:
    """A sala Hoje: variação do dia que bate com a série diária, mudanças dentro da semana e agenda só com o que vem depois."""
    erros, m = [], d["hoje"]
    if m is None:
        return []
    ontem, fim = d["diario"]["valores"]["preco"][-2], dt.date.fromisoformat(d["ultimo_dia"])
    if ontem is not None and (m["variacoes"]["1"] is None or abs((d["preco"] / ontem - 1) * 100 - m["variacoes"]["1"]) > 0.02):
        erros.append("hoje: a variação do dia não bate com a série diária")
    if any(not 0 <= (fim - dt.date.fromisoformat(x["dia"])).days < m["dias"] or x["para"] == x["de"] or x["vezes"] < 1 for x in m["mudancas"]):
        erros.append("hoje: mudança fora dos últimos dias ou sem troca")
    if any(x["utc"][:10] <= d["ultimo_dia"] for x in m["agenda"]["eventos"]):
        erros.append("hoje: a agenda tem evento que já passou")
    return erros


def _volta(d: dict) -> list[str]:
    """A sala Mercado em volta: correlações entre −1 e 1, séries do mesmo tamanho e preços de verdade."""
    erros, m = [], d["volta"]
    if m is None:
        return []
    n = (dt.date.fromisoformat(m["ate"]) - dt.date.fromisoformat(m["de"])).days // 7 + 1
    for k, x in m["mercados"].items():
        r = [y for y in x["serie"] if y is not None]
        if len(x["serie"]) != n or not r or any(not -1 <= y <= 1 for y in r) or (x["menor"], x["maior"]) != (min(r), max(r)) or not 0 <= x["juntas"] <= x["semanas"] <= m["janela"]:
            erros.append(f"mercado em volta, {k}: correlação incoerente")
    # um mercado pode parar por até três semanas sem sair da sala: os últimos pontos dele ficam vazios
    if any(len(v) != n or sum(x is None for x in v) > SEM_PRECO * n or any(x is not None and not x > 0 for x in v) for v in m["precos"].values()):
        erros.append("mercado em volta: série de preço com tamanho ou valor fora do esperado")
    if any(not _numero(x["valor"]) or not -60 <= x["valor"] <= 100 or x["em"] > d["ultimo_dia"] for x in m["quadro"].values()):
        erros.append("mercado em volta: juro, inflação ou dinheiro fora do esperado")
    return erros


def _compra(d: dict) -> list[str]:
    """A sala Quem compra: faixas que somam o total, séries do tamanho das semanas e documentos com números coerentes."""
    erros, m = [], d["compra"]
    if m is None:
        return []
    n = len(d["semanal"]["valores"]["preco"])
    f = m["faixas"]
    if abs(sum(x["moedas"] for x in f.values()) - m["total"]) > 10 or abs(sum(x["parte"] for x in f.values()) - 100) > 0.1 or not 18e6 < m["total"] < 21e6:
        erros.append("quem compra: as faixas não somam o total de moedas")
    if any(len(x["serie"]) != n or any(y is not None and not 0 <= y <= 100 for y in x["serie"]) or x["moedas"] < 0 for x in [*f.values(), m["recentes"]]):
        erros.append("quem compra: parte fora de 0 a 100 ou série de outro tamanho")
    e, q = m["documentos"]["empresa"], m["documentos"]["fundos"]
    if e and (abs(e["custo_total"] / e["bitcoins"] / e["custo_medio"] - 1) > 0.01 or e["fins_de_ano"][-1][0] >= e["em"] or c.indice(e["em"]) > c.indice(d["ultimo_dia"]) + 5):   # o documento pode sair com o preço atrasado
        erros.append("quem compra: o custo médio da empresa não bate com o total, ou a data está errada")
    if q and (q["de"] >= q["ate"] or any(not 0 < x[k] < 5e6 for x in q["itens"] for k in ("antes", "agora"))):
        erros.append("quem compra: quantidade ou data dos fundos fora do esperado")
    x = m.get("fundo")
    if x and (x["serie"][-1] != [x["em"], x["bitcoins"]] or x["em"] > d["ultimo_dia"] or [y[0] for y in x["serie"]] != sorted({y[0] for y in x["serie"]}) or any(not 1e5 < y[1] < 3e6 for y in x["serie"])):
        erros.append("quem compra: série diária do fundo incoerente")
    return erros


def _derivativos(d: dict) -> list[str]:
    """A sala Derivativos: em cada semana, comprados e vendidos se anulam; taxa e contratos dentro do que já se viu, com folga."""
    erros, m = [], d["derivativos"]
    if m is None:
        return []
    x = m["cme"]
    if x:
        n = len(x["dias"])
        if len(x["abertos"]) != n or any(len(v) != n for v in x["saldo"].values()) or x["dias"] != sorted(set(x["dias"])) or x["em"] > d["ultimo_dia"] or any(v <= 0 for v in x["abertos"]):
            erros.append("derivativos: série da CME incompleta")
        elif any(abs(sum(v[i] for v in x["saldo"].values())) > 0.02 * x["abertos"][i] + 5 for i in range(n)):
            erros.append("derivativos: na CME, comprados e vendidos não se anulam")
    for k, (a, b) in {"taxa": (-300, 400), "abertos": (5e3, 2e6), "esperada": (5, 400)}.items():
        x = m[k]
        if x and (len(x["dias"]) != len(x["serie"]) or x["em"] > d["ultimo_dia"] or any(v is not None and not (_numero(v) and a <= v <= b) for v in x["serie"])
                  or sum(v is None for v in x["serie"]) > SEM_PRECO * len(x["serie"])):
            erros.append(f"derivativos: {k} com buraco ou valor fora do esperado")
    x = m["esperada"]
    if x and (len(x["ocorrida"]) != len(x["dias"]) or not 0 <= x["acima"] <= x["semanas"] <= len(x["dias"]) or any(v is not None and not 0 < v < 500 for v in x["ocorrida"])):
        erros.append("derivativos: oscilação ocorrida incompleta ou fora do esperado")
    return erros


SALAS_SOLTAS = {"laboratorio": ("Laboratório", lambda d: _laboratorio(d, len(d["semanal"]["valores"]["preco"]))), "hoje": ("Hoje", _hoje), "volta": ("Mercado em volta", _volta), "compra": ("Quem compra", _compra),
                "derivativos": ("Derivativos", _derivativos)}


def tirar_salas_com_erro(d: dict) -> list[str]:
    """Tira do arquivo as salas que não passam na própria conferência, para não segurarem as outras. Devolve os avisos."""
    avisos = []
    for k, (nome, conferir) in SALAS_SOLTAS.items():
        try:
            erros = conferir(d)
        except Exception as e:  # noqa: BLE001
            erros = [f"{type(e).__name__}: {e}"]
        if erros and k == "derivativos":   # tira só a série com erro: as outras não precisam ser baixadas de novo
            for q in ("cme", "taxa", "abertos", "esperada"):
                so = {**d, k: {**dict.fromkeys(("cme", "taxa", "abertos", "esperada")), q: d[k].get(q)}}
                try:
                    ruim = conferir(so)
                except Exception:  # noqa: BLE001
                    ruim = True
                if ruim:
                    d[k][q] = None
            d[k].pop("parte_das_moedas", None)
            avisos.append(f"{nome}, série fora desta coleta: {'; '.join(erros[:3])}")
        elif erros:
            d[k] = None
            avisos.append(f"{nome} fora desta coleta: {'; '.join(erros[:3])}")
    return avisos


def casos_que_sumiram(d: dict, anterior: dict) -> list[str]:
    """Regras com caso que já tinha completado um ano no arquivo publicado antes e que não aparece mais (até 7 dias de diferença passam)."""
    antes, agora = anterior.get("laboratorio"), d["laboratorio"]
    if not antes or not agora:
        return []
    dias = {r["id"]: [dt.date.fromisoformat(k["dia"]) for k in r["casos"]] for r in agora["regras"]}
    sumiu = [r["id"] for r in antes["regras"] if any(k["prazos"]["365"] is not None and not any(abs((dt.date.fromisoformat(k["dia"]) - x).days) <= 7 for x in dias.get(r["id"], [])) for k in r["casos"])]
    return [f"laboratório: casos já publicados sumiram em {', '.join(sumiu)}"] if sumiu else []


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
    if not erros:
        erros += _niveis(d, itens)
    faixas = {k: tuple(i["faixa"]) for k, i in itens.items()} | {"preco": (0.01, 1e8)}
    tamanhos = {"semanal": (fim - dt.date.fromisoformat(d["semanal"]["de"])).days // 7 + 1,
                "diario": (fim - dt.date.fromisoformat(d["diario"]["de"])).days + 1}
    for parte, tamanho in tamanhos.items():
        valores = d[parte]["valores"]
        if set(valores) != set(faixas):
            erros.append(f"{parte}: séries diferentes do catálogo")
            continue
        for k, v in valores.items():
            erros += _serie(f"{parte}, {k}", v, tamanho, faixas[k], k == "p200w" and parte == "semanal", parte == "diario")
    if not erros:
        erros += _referencias(d, cat, tamanhos, faixas)
    erros += _ciclos(d) + _mineracao(d, cat, tamanhos) + _laboratorio(d, tamanhos["semanal"]) + _hoje(d) + _volta(d) + _compra(d) + _derivativos(d)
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
            erros += passado_mudou(d, anterior) + casos_que_sumiram(d, anterior)
    if not erros and not aceitar_revisao:
        erros += salto_no_ultimo_dia(d["diario"], faixas)
        erros += salto_no_ultimo_dia(d["referencias"]["diario"], {k: (1e-6, 1e9) for k in d["referencias"]["diario"]["valores"]})
    return erros


def _datas(parte: dict, k: str) -> dict[dt.date, float]:
    de = dt.date.fromisoformat(parte["de"])
    return {de + dt.timedelta(days=i * parte["passo"]): x for i, x in enumerate(parte["valores"].get(k) or []) if x is not None}


def passado_mudou(d: dict, anterior: dict) -> list[str]:
    """Séries em que boa parte dos pontos já publicados mudou: nas semanas desde 2012 e nos dias dos últimos 12 meses, que
    pegam um erro recente."""
    erros = []
    partes = [(nome, unidade, anterior.get(nome) or {}, d[nome], False) for nome, unidade in (("semanal", "semanas já publicadas"), ("diario", "dias já publicados"))]
    for bloco in ("referencias", "mineracao"):   # o arquivo publicado antes de uma sala não tem o bloco dela
        if anterior.get(bloco):
            partes += [(nome, unidade, anterior[bloco][nome], d[bloco][nome], True) for nome, unidade, *_ in partes[:2]]
    for nome, unidade, antes, agora, em_dolares in partes:
        if antes.get("passo") != agora["passo"] or (nome == "semanal" and antes.get("de") != agora["de"]):
            erros.append(f"{nome}: as séries mudaram de começo ou de passo")
            continue
        for k in antes.get("valores") or {}:
            a, b = _datas(antes, k), _datas(agora, k)
            pares = [(a[x], b[x]) for x in a if x in b]
            if not pares:
                continue
            # perto de zero (lucro no papel) a diferença relativa explode; aí vale a escala típica da própria série
            # (em dólares, o preço de 2012 é mil vezes menor que o de hoje, e cada ponto se compara com ele mesmo)
            escala = 0 if em_dolares else sorted(abs(x) for x, _ in pares)[len(pares) // 2]
            mudaram = sum(abs(x - y) > MUDOU * max(abs(x), escala) for x, y in pares)
            if mudaram > PARTE_QUE_MUDOU * len(pares):
                erros.append(f"{k}: {mudaram} de {len(pares)} {unidade} mudaram mais de {MUDOU:.0%}")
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
    conf = dados.get("conferencia")
    if not conf:
        print("::warning::sem a segunda fonte nesta coleta: preço e custo não foram comparados")
    else:
        for k in ("preco", "custo"):
            parada = (dt.date.fromisoformat(dados["ultimo_dia"]) - dt.date.fromisoformat(conf[k]["ate"])).days
            if parada > SEGUNDA_FONTE_VELHA:
                print(f"::warning::a segunda fonte de {k} parou em {conf[k]['ate']}, há {parada} dias")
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
