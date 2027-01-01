"""Testes do Terminal de estudo do Bitcoin (monitor/terminal-bitcoin/): fichas, textos, fontes, cores e regras do site. Sem rede.

As contas da página ficam em tests/terminal.test.js, e a coleta, em tests/test_terminal_coleta.py.
Rodar: python3 -m unittest tests/test_terminal.py
"""
import json
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_por_mercado import CFG as BASE, RAIZ, VETADAS, textos, visivel  # noqa: E402

PASTA = RAIZ / "monitor" / "terminal-bitcoin"
HTML = (PASTA / "index.html").read_text(encoding="utf-8")
CSS = "\n".join((PASTA / f).read_text(encoding="utf-8") for f in ("estilo.css", "salas.css"))
CSS_BASE = (RAIZ / "monitor" / "por-mercado" / "estilo.css").read_text(encoding="utf-8")
LEIA = (PASTA / "README.md").read_text(encoding="utf-8")
T = json.loads((PASTA / "textos.json").read_text(encoding="utf-8"))
SCRIPTS = {p.name: p.read_text(encoding="utf-8") for p in PASTA.glob("*.js")}
CATALOGO = json.loads((RAIZ / "scripts" / "terminal" / "catalogo.json").read_text(encoding="utf-8"))
ITENS = {i["id"]: i for i in CATALOGO["indicadores"]}
FICHAS = T["indicadores"]
REFERENCIAS = {i["id"]: i for i in CATALOGO["referencias"]["itens"]}
MINAS = T["mineracao"]["fichas"]
NIVEIS = T["referencias"]["fichas"]   # as linhas em dólares que não vêm de um indicador
WORKFLOW = (RAIZ / ".github" / "workflows" / "atualizar-terminal.yml").read_text(encoding="utf-8")


def temas(css):
    """Variáveis de cor do tema claro e do escuro."""
    return [dict(re.findall(r"--([a-z0-9-]+):([^;}]+)", bloco)) for bloco in re.findall(r":root\{([^}]*)\}", css)]


def luz(cor):
    c = [int(cor[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def contraste(a, b):
    a, b = sorted((luz(a), luz(b)), reverse=True)
    return (a + 0.05) / (b + 0.05)


class FichasTests(unittest.TestCase):
    def test_as_familias_cobrem_o_catalogo_sem_repetir(self):
        nas_familias = [i for f in T["familias"] for i in f["indicadores"]]
        self.assertEqual(len(nas_familias), len(set(nas_familias)))
        self.assertEqual(set(nas_familias), set(ITENS))
        self.assertEqual(set(FICHAS), set(ITENS), "indicador sem ficha não entra, e ficha sem dado também não")
        self.assertEqual(set(T["niveis"]["nomes"]), set(CATALOGO["niveis"]) | {"drawdown"})
        for f in T["familias"]:
            self.assertTrue(f["pergunta"].endswith("?"))

    def test_toda_ficha_esta_completa(self):
        for k, f in FICHAS.items():
            for campo in ("nome", "termo", "curto", "busca", "pergunta", "como_ler", "nao_diz", "regra", "formato", "escala", "pesquisa", "rapida"):
                self.assertTrue(f.get(campo), f"{k}: {campo}")
            self.assertTrue(f["pergunta"].endswith("?"), k)
            for texto in (f["como_ler"], f["regra"], *f["nao_diz"]):
                self.assertTrue(texto.endswith("."), f"{k}: {texto}")
            self.assertLessEqual(len(f["curto"]), 14, "tem de caber ao lado do mapa no celular")
            self.assertIn(f["formato"], ("0", "1", "2", "3", "5", "%", "%2"), k)
            self.assertIn(f["escala"], ("log", "linear"), k)

    def test_toda_linha_de_referencia_tem_ficha(self):
        com_indicador = {k for k, i in REFERENCIAS.items() if "indicador" in i}
        self.assertEqual(set(NIVEIS), set(REFERENCIAS) - com_indicador - {"p50w"}, "a média de 50 semanas é só uma linha do gráfico")
        self.assertEqual((set(T["referencias"]["oque"]), set(T["referencias"]["termos"])), (com_indicador, com_indicador))
        self.assertFalse(set(NIVEIS) & set(FICHAS), "o endereço da ficha é um só")
        js = SCRIPTS["precos.js"]
        self.assertEqual(set(re.findall(r'\["(\w+)", "(?:Custos|Médias|Modelos)"', js)), set(REFERENCIAS))
        self.assertEqual(set(re.findall(r'"(\w+)"', re.search(r"NA_TABELA = \[(.*?)\]", js).group(1))), set(REFERENCIAS) - {"p50w"})
        for k, f in NIVEIS.items():
            for campo in ("nome", "termo", "busca", "pergunta", "oque", "como", "nao", "regra", "origens", "pesquisa", "rapida"):
                self.assertTrue(f.get(campo), f"{k}: {campo}")
            self.assertTrue(f["pergunta"].endswith("?"), k)
            self.assertEqual(set(f["nao"]), {"nunca", "ja"}, k)
            for texto in (f["oque"], f["como"], f["regra"], *f["nao"].values(), f["rapida"]["explica"]):
                self.assertTrue(texto.endswith("."), f"{k}: {texto}")
            self.assertNotIn("{", f["nao"]["nunca"], k)
            self.assertLessEqual(set(re.findall(r"{(\w+)}", f["nao"]["ja"])), {"abaixo", "ficaram", "parte", "casos", "vespera", "maior"}, k)
            self.assertLessEqual(set(f["origens"]), set(T["referencias"]["origens"]), k)
            self.assertIn(f["pesquisa"]["nivel"], BASE["niveis"], k)
            self.assertEqual(f["pesquisa"]["nivel"] != "C", bool(f["pesquisa"].get("texto") and f["pesquisa"].get("refs")), k)
        certas = {"tmm": "tira as moedas paradas há muitos anos", "cvdd": "o passado não garante a regra", "vaulted": "sobe", "balanced": "poucas para virar regra", "delta": "uma descrição do passado"}
        self.assertEqual({k: f["rapida"]["opcoes"][f["rapida"]["certa"]] for k, f in NIVEIS.items()}, certas)

    def test_fichas_da_sala_de_mineracao(self):
        self.assertFalse(set(MINAS) & (set(FICHAS) | set(NIVEIS)), "o endereço da ficha é um só")
        self.assertTrue(T["mineracao"]["pergunta"].endswith("?"))
        for k, f in MINAS.items():
            for campo in ("nome", "termo", "busca", "serie", "pergunta", "oque", "como", "nao", "regra", "pesquisa", "rapida"):
                self.assertTrue(f.get(campo), f"{k}: {campo}")
            self.assertTrue(f["pergunta"].endswith("?"), k)
            for texto in (f["oque"], f["como"], f["nao"], f["regra"], f["pesquisa"]["texto"], f["rapida"]["explica"]):
                self.assertTrue(texto.endswith("."), f"{k}: {texto}")
            nivel = f["pesquisa"]["nivel"]
            self.assertIn(nivel, [*BASE["niveis"], None], k)
            self.assertTrue(nivel in ("C", None) or f["pesquisa"].get("refs"), f"{k}: nível sem estudo citado")
            self.assertGreaterEqual(len(f["pesquisa"].get("refs", [])), 2 if nivel == "controverso" else 0, f"{k}: os dois lados")
            self.assertLessEqual(set(f.get("origens", [])), set(T["mineracao"]["origens"]), k)
        certas = {"forca": "a força de mineração aumentava", "aperto": "A rede perdeu força há pouco tempo", "dificuldade": "Demoram mais, até o próximo ajuste", "hashprice": "Perto da metade",
                  "taxas": "Que diminuam", "halving": "as moedas novas de cada bloco", "blocos": "espaço preenchido por transações sem pressa"}
        self.assertEqual({k: f["rapida"]["opcoes"][f["rapida"]["certa"]] for k, f in MINAS.items()}, certas)

    def test_textos_do_laboratorio(self):
        lab = T["laboratorio"]
        protocolo = (PASTA / "protocolo-laboratorio.md").read_text(encoding="utf-8")
        self.assertEqual(list(lab["regras"]), re.findall(r"^\| `(\w+)` \|", protocolo, flags=re.M), "as mesmas regras do protocolo, na mesma ordem")
        for k, r in lab["regras"].items():
            self.assertEqual(set(r), {"nome", "condicao", "porque"}, k)
            self.assertTrue(r["condicao"].endswith(".") and r["porque"].endswith("."), k)
            self.assertEqual("placebo" in k, r["nome"].startswith("Placebo"), k)
        for p in lab["pesquisa"]:
            self.assertTrue(p["nivel"] in BASE["niveis"] and p["refs"] and p["texto"].endswith("."))
        self.assertIn("MINIMO = 10, CORTE = 10", SCRIPTS["laboratorio.js"])
        for trecho in ("Menos de 10 casos completos", "até 10% dos sorteios"):
            self.assertIn(trecho, protocolo)
        for trecho in ("não prova que a regra funciona", "não uma sugestão de aporte", "não formam regra", "esperaria cerca de"):
            self.assertIn(trecho, SCRIPTS["laboratorio.js"])

    def test_a_linha_do_grafico_e_a_mesma_da_conta(self):
        for k, f in FICHAS.items():
            self.assertEqual((f.get("linha") or [None])[0], ITENS[k].get("linha"), k)
            self.assertEqual("faixa" in f, ITENS[k].get("periodos", False), f"{k}: o fundo colorido marca os períodos da coleta")
            if f["escala"] == "log":
                self.assertGreater(ITENS[k]["faixa"][0], 0, k)

    def test_pergunta_rapida(self):
        certas = []
        for k, f in FICHAS.items():
            q = f["rapida"]
            self.assertEqual(set(q), {"pergunta", "opcoes", "certa", "explica"}, k)
            self.assertRegex(q["pergunta"], r"[?:]$", k)
            self.assertEqual(len(set(q["opcoes"])), 2, k)
            self.assertIn(q["certa"], (0, 1), k)
            self.assertTrue(q["explica"].endswith("."), k)
            certas.append(q["certa"])
        self.assertTrue(6 <= sum(certas) <= 14, "a resposta certa não fica sempre no mesmo lugar")

    def test_gabarito_das_perguntas_rapidas(self):
        # escrito de novo aqui, de propósito: trocar a opção certa em textos.json tem de parar o teste
        certas = {"mvrv": "Que em poucos dias ele foi menor", "nupl": "É a mesma informação contada duas vezes", "lth_mvrv": "No de quem guarda há mais tempo", "lth_nupl": "LTH MVRV e Liveliness",
                  "supply": "Só com isso, não dá para saber", "p200w": "cai", "drawdown": "150%", "reserve": "cai", "rhodl": "Dinheiro recente", "sth_share": "cairia quase a zero",
                  "lth_sopr": "as moedas movidas valiam o triplo do custo", "sth_mvrv": "O de quem comprou há pouco", "sth_nupl": "Puell Multiple", "p200d": "Volta para perto de 1, sem o preço subir",
                  "sopr": "Conta como moeda movida", "sth_sopr": "O custo das moedas recentes está mais perto do preço", "puell": "cai perto da metade", "thermo": "Cai um pouco", "liveliness": "cai", "sellside": "é igual nos dois"}
        self.assertEqual({k: f["rapida"]["opcoes"][f["rapida"]["certa"]] for k, f in FICHAS.items()}, certas)

    def test_lacunas_dos_textos_sao_preenchidas_pela_conta(self):
        conhecidas = {"inicio", "encerrados", "menor", "maior", "menos_abaixo", "mais_abaixo", "maior_de", "maior_ate", "maior_abaixo"}
        for k, f in FICHAS.items():
            usadas = set(re.findall(r"{(\w+)}", " ".join(f["nao_diz"])))
            self.assertLessEqual(usadas, conhecidas, k)
            self.assertTrue(not usadas or ITENS[k].get("periodos"), k)
        for onde, t in textos({k: v for k, v in FICHAS.items()}):
            if "nao_diz" not in onde and "resposta" not in onde:
                self.assertNotIn("{", t, onde)

    def test_resposta_em_palavras_cobre_todos_os_casos(self):
        for k, f in FICHAS.items():
            r, linha = f["resposta"], ITENS[k].get("linha")
            casos = {"sempre"} if "sempre" in r else {"abaixo", "acima"} if linha in (0, 1) else next(x for x in ({"subiu", "caiu", "parado"}, {"menos", "mais"}, {"baixo", "meio", "alto"}) if x & set(r))
            self.assertEqual(set(r) - {"igual"}, casos, k)
            self.assertEqual("igual" in r, k in ("mvrv", "nupl"), f"{k}: a margem é a da segunda fonte, que só preço e custo médio têm")
            for caso, texto in r.items():
                self.assertTrue(texto[0].isupper() or texto.startswith("{valor}"), f"{k}, {caso}")
                self.assertTrue(texto.endswith("."), f"{k}, {caso}")
                self.assertLessEqual(set(re.findall(r"{(\w+)}", texto)), {"valor", "inteiro", "dif", "modulo"}, k)


class PesquisaTests(unittest.TestCase):
    def test_nivel_sempre_com_o_significado_e_com_o_que_o_estudo_achou(self):
        for k, f in FICHAS.items():
            p = f["pesquisa"]
            if p["nivel"] is None:
                self.assertTrue(p["texto"] and p["achado"] and not p.get("refs"), k)
                continue
            self.assertIn(p["nivel"], BASE["niveis"], k)
            if p["nivel"] == "C":
                self.assertNotIn("achado", p, f"{k}: sem estudo, não há o que o estudo achou")
                self.assertTrue("texto" in p or not p.get("refs"), k)
            else:
                self.assertTrue(p["texto"] and p["achado"] and p["refs"], k)
        # as frases são montadas em um lugar só, sempre com o parêntese depois da letra
        self.assertIn("`Nível ${p.nivel} (${base.niveis[p.nivel]})`", SCRIPTS["contas.js"])
        curtos = dict(re.findall(r'(\w+): "(Nível [^"]+)"', SCRIPTS["contas.js"] + SCRIPTS["precos.js"] + SCRIPTS["mineracao.js"] + SCRIPTS["laboratorio.js"] + SCRIPTS["volta.js"] + SCRIPTS["hoje.js"] + SCRIPTS["compra.js"] + SCRIPTS["derivativos.js"] + SCRIPTS["aula.js"]))
        self.assertLessEqual(set(BASE["niveis"]), set(curtos))
        for n in BASE["niveis"]:
            self.assertRegex(curtos[n], rf"^Nível {n} \(.+\)$")
        self.assertRegex(T["sem_estudo"], r"Em busca de \d\d/\d\d/\d{4}, não localizamos estudo revisado por pares")

    def test_referencias(self):
        citadas = {r for f in FICHAS.values() for r in f["pesquisa"].get("refs", [])}
        citadas |= {r for sala in ("laboratorio", "hoje", "volta", "compra", "derivativos") for p in T[sala]["pesquisa"] for r in p["refs"]}
        citadas |= {r for f in [*NIVEIS.values(), *MINAS.values()] for r in f["pesquisa"].get("refs", [])}
        self.assertEqual(citadas, set(T["refs"]))
        for k, r in T["refs"].items():
            self.assertRegex(r["texto"], r"\((19|20)\d{2}\), \S", k)
            self.assertRegex(r.get("doi") or r["url"], r"^10\.\d{4,9}/\S+$|^https://\S+$", k)
            self.assertEqual("doi" in r, not re.search("preprint|blog oficial|documento oficial", r["texto"]), f"{k}: preprint não passa por estudo publicado")


class RedacaoTests(unittest.TestCase):
    def test_sem_palavras_vetadas(self):
        for onde, t in textos({**T, "indicadores": {k: {c: v for c, v in f.items() if c != "busca"} for k, f in FICHAS.items()}}):  # em NIVEIS, a busca também passa
            self.assertIsNone(VETADAS.search(t), f"{onde}: {t}")
        pagina = re.sub(r"[Nn]ão é recomendação de investimento|Não prevê nem recomenda", "", visivel(HTML))
        self.assertIsNone(VETADAS.search(pagina), VETADAS.search(pagina))
        leia = re.sub(r"[Nn]ão é recomendação de investimento|https?://\S+", "", LEIA)
        self.assertIsNone(VETADAS.search(leia), VETADAS.search(leia))
        na_tela = " ".join(re.findall(r'"[^"\n]*"|`[^`]*`', SCRIPTS["pagina.js"] + SCRIPTS["precos.js"] + SCRIPTS["mineracao.js"] + SCRIPTS["laboratorio.js"] + SCRIPTS["hoje.js"] + SCRIPTS["volta.js"] + SCRIPTS["compra.js"] + SCRIPTS["derivativos.js"] + SCRIPTS["aula.js"] + SCRIPTS["linhas.js"]))
        self.assertIsNone(VETADAS.search(re.sub(r"[Nn]ão é recomendação de investimento|<[^>]*>|\$\{[^{}]*\}", " ", na_tela)))

    def test_nenhum_valor_de_hoje_escrito_a_mao(self):
        # ficam as constantes das regras, os exemplos de leitura, os períodos já fechados e os números de cada estudo
        livres = {"como_ler": r"150 dias|1\.400 dias|200 dias|7 dias|desde 2009|há 1 dia a 1 semana|há 1 a 2 anos|\b[Ee]m 1\b|[Aa]baixo de 1|[Pp]erto de 1\b|Em (0,[567]|2|10)\b|Em −?0?50%|\b0%|30%|40%|−0,10|10%",
                  "nao_diz": r"NUPL = 1 − 1 ÷ MVRV|50 mil|50%|100%|1%", "resposta": r"150 dias|30 dias|desde 2009|100 moedas", "regra": r"150 dias|1\.400|\b200\b|7 dias|365 dias|1 dia a 1 semana|1 a 2 anos|1 − 1 ÷|− 1\b|2009"}
        for k, f in FICHAS.items():
            for campo, r in livres.items():
                for t in [f[campo]] if isinstance(f[campo], str) else f[campo].values() if isinstance(f[campo], dict) else f[campo]:
                    self.assertIsNone(re.search(r"\d", re.sub(r, "", t)), f"{k}, {campo}: {t}")
        # nas linhas de referência ficam as constantes das regras, o começo da contagem e as datas da amostra de cada estudo
        for k, f in NIVEIS.items():
            for t in (f["oque"], f["como"], *f["nao"].values(), f["regra"]):
                self.assertIsNone(re.search(r"\d", re.sub(r"{\w+}|\b2012\b|6 milhões|1 − Liveliness", "", t)), f"{k}: {t}")
        for parte in ("mapa", "conferencia", "niveis", "modos"):
            for onde, t in textos(T[parte]):
                self.assertIsNone(re.search(r"\d", re.sub(r"\b(30 dias|150 dias|25%|90%|200 (dias|semanas)|uma de cada 20 semanas|em 2018|em 2020|Desde 2015)", "", re.sub(r"{\w+}", "", t))), f"{parte}{onde}: {t}")

    def test_o_que_a_pagina_nao_diz(self):
        self.assertIn("O que o preço fará", HTML)
        self.assertIn("não garante que o preço pare ali", T["niveis"]["limite"])
        self.assertIn("não são várias confirmações", T["mapa"]["quarto"])
        self.assertIn("não diz que a queda acabou, nem posição alta, que a alta acabou", T["modos"]["cuidado"])
        for k in ("mvrv", "nupl"):
            self.assertIn("Isso não diz o que fazer hoje.", FICHAS[k]["pesquisa"]["texto"])
        self.assertIn("não são uma lei da rede", T["mapa"]["grupos"])
        self.assertIn("inclusive os dados que ainda não existiam em cada data", T["mapa"]["limite"])


class PaginaTests(unittest.TestCase):
    def test_blocos_comuns_e_creditos(self):
        for trecho in ("../../comum/tema.js", "../../comum/coleta.js", "../../comum/selo.js", 'data-rotina="atualizar-terminal.yml"', 'id="selo-dados" data-painel="terminal"', 'class="pq"', "Para que serve:",
                       '<a href="../../">market-lab</a>', "Não é recomendação de investimento", "Rentabilidade passada não garante resultado futuro",
                       '<a href="https://bitview.space" rel="noopener">Bitview (bitview.space)</a>, sob <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener">CC BY 4.0</a>', "são contas do market-lab sobre esses dados", "CC BY-NC 4.0"):
            self.assertIn(trecho, HTML)
        self.assertIn('"terminal": {fonte:', (RAIZ / "comum" / "selo.js").read_text(encoding="utf-8"))

    def test_cores_so_nas_variaveis_com_par_no_escuro(self):
        fora = re.sub(r":root\{[^}]*\}|/\*.*?\*/", "", CSS, flags=re.S)
        self.assertEqual(re.findall(r"#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)", fora), [])
        for nome, t in {"index.html": HTML, **SCRIPTS}.items():
            self.assertEqual(re.findall(r"""["':]#[0-9a-fA-F]{3,8}\b|rgba?\(""", t), [], nome)
        claro, escuro = temas(CSS)
        self.assertEqual(set(claro), set(escuro))
        definidas = {f"--{v}" for v in set(claro) | set(temas(CSS_BASE)[0])}
        usadas = set(re.findall(r"var\((--[a-z0-9-]+)\)", CSS + HTML + " ".join(SCRIPTS.values()))) | set(re.findall(r'"(--[a-z0-9-]+)"', SCRIPTS["contas.js"] + SCRIPTS["precos.js"] + SCRIPTS["mineracao.js"] + SCRIPTS["laboratorio.js"] + SCRIPTS["volta.js"] + SCRIPTS["hoje.js"] + SCRIPTS["compra.js"] + SCRIPTS["derivativos.js"] + SCRIPTS["aula.js"]))
        self.assertLessEqual({v for v in usadas if v not in ("--q", "--hoje")}, definidas)

    def test_laranja_do_bitcoin_com_contraste(self):
        for nome, t in zip(("claro", "escuro"), temas(CSS)):
            self.assertEqual(t["btc"], "#f7931a")
            for fundo in ("bg", "card", "card-2"):
                for tinta in ("txt", "txt-2", "mut", "acc"):
                    self.assertGreaterEqual(contraste(t[tinta], t[fundo]), 4.5, f"{nome}: {tinta} sobre {fundo}")
            for tinta in ("tinta", "tinta-2"):
                self.assertGreaterEqual(contraste(t[tinta], t["btc"]), 4.5, f"{nome}: {tinta} na faixa laranja")
            self.assertGreaterEqual(contraste(t["na-caixa"], t["caixa"]), 7, nome)
            for marca in ("marca", "eixo", "txt-2"):
                self.assertGreaterEqual(contraste(t[marca], t["card"]), 3, f"{nome}: {marca} no gráfico")
            tons = [luz(t[f"q{i}"]) for i in range(5)]
            self.assertEqual(tons, sorted(tons, reverse=nome == "claro"), "do que não tem nada em comum à mesma história, um tom só")

    def test_arquivos_e_ligacoes_existem(self):
        for src in re.findall(r'<script src="([^"]+)"', HTML) + re.findall(r'<link rel="stylesheet" href="([^"]+)"', HTML) + re.findall(r'<a href="(\.\./[^"?]+|README\.md)', HTML):
            self.assertTrue((PASTA / src).resolve().exists(), src)

    def test_so_le_dados_do_projeto_e_nada_fica_no_aparelho(self):
        js = " ".join(SCRIPTS.values())
        self.assertEqual(set(re.findall(r"https?://[^\s\"'`<$]+", js)), {"https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/terminal.json", "https://doi.org/", "http://www.w3.org/2000/svg",
                          "https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br", "https://data.binance.vision/", "https://nilsonjacobcosta.github.io/market-lab/monitor/terminal-bitcoin/", "https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/",
                          "https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/main/roteiros/", "https://github.com/nilsonjacobcosta/market-lab/tree/main/roteiros", "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm"}, "o do SVG é só um nome, e os outros são links para o leitor")
        self.assertNotRegex(js, r"localStorage|sessionStorage|document\.cookie|eval\(")
        for proibido in ("document.", "window.", "fetch(", "Date.now", "Math.random"):
            self.assertNotIn(proibido, SCRIPTS["contas.js"])

    def test_o_site_leva_ao_terminal(self):
        self.assertIn('<a class="card" href="monitor/terminal-bitcoin/">', (RAIZ / "index.html").read_text(encoding="utf-8"))
        bitcoin = next(p for p in BASE["paineis"] if p["id"] == "bitcoin")
        self.assertIn("monitor/terminal-bitcoin/", [x[1] for x in bitcoin["aprofundar"]])
        raiz = (RAIZ / "README.md").read_text(encoding="utf-8")
        self.assertRegex(raiz, r"(?m)^\| Terminal de estudo do Bitcoin \| \[`monitor/terminal-bitcoin`\]\(monitor/terminal-bitcoin/\) \|[^|\\]+\|[^|\\]+\|$")
        self.assertIn("Bitview", raiz[raiz.index("## Licença dos dados"):])


class RotinaTests(unittest.TestCase):
    def test_a_coleta_so_publica_depois_dos_testes_e_do_aceite(self):
        passos = [WORKFLOW.index(x) for x in ("tests/test_terminal_coleta.py", "scripts/terminal/coletar_terminal.py", "scripts/terminal/aceite.py", "git push origin HEAD:dados-terminal")]
        self.assertEqual(passos, sorted(passos))
        self.assertNotIn("continue-on-error", WORKFLOW)
        self.assertIn('textos(".") == textos("../_novo")', WORKFLOW, "regra nova com números iguais também regrava a leitura das IAs")
        self.assertIn("scripts/terminal/aceite.py _novo/terminal.json --anterior _dados/terminal.json", WORKFLOW, "sem o anterior, um passado reescrito passaria")
        self.assertIn("TERMINAL_MERCADOS: ${{ github.workspace }}/_mercados/mercados.json", WORKFLOW, "sem ela, não há segunda fonte")
        self.assertNotIn("tests/test_terminal.py", WORKFLOW, "um texto da página não pode segurar os dados")
        self.assertNotIn("branches: [terminal-bitcoin]", WORKFLOW, "o gatilho da prova sai antes do merge")

    def test_os_testes_rodam_nos_pedidos(self):
        w = (RAIZ / ".github" / "workflows" / "testes-terminal.yml").read_text(encoding="utf-8")
        for trecho in ("pull_request:", '"monitor/terminal-bitcoin/**"', '"scripts/terminal/**"', '"monitor/por-mercado/**"', "tests/test_terminal_coleta.py", "tests/test_terminal.py", "tests/terminal.test.js", "node --test tests/terminal_pagina.test.js"):
            self.assertIn(trecho, w)

    def test_a_manutencao_sabe_o_que_fazer(self):
        rb = "runbooks/14-terminal-bitcoin.md"
        self.assertTrue((RAIZ / "manutencao" / rb).is_file())
        self.assertIn(rb, (RAIZ / "manutencao" / "README.md").read_text(encoding="utf-8"))
        self.assertIn("RB 14", (RAIZ / "manutencao" / "calendario.md").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
