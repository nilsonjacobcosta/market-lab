"""Testes da seção "Um mercado por vez" (monitor/por-mercado/): textos, ligações, fontes e regras do site. Sem rede.

As contas ficam em tests/por_mercado.test.js. Rodar: python3 -m unittest tests/test_por_mercado.py
"""
import json
import re
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

RAIZ = Path(__file__).resolve().parents[1]
PASTA = RAIZ / "monitor" / "por-mercado"
HTML = (PASTA / "index.html").read_text(encoding="utf-8")
CFG = json.loads((PASTA / "paineis.json").read_text(encoding="utf-8"))
SCRIPTS = {p.name: p.read_text(encoding="utf-8") for p in PASTA.glob("*.js")}
CONJUNTOS = json.loads((RAIZ / "monitor" / "mercados" / "conjuntos.json").read_text(encoding="utf-8"))["conjuntos"]
CATALOGO = {s["id"]: s for s in json.loads((RAIZ / "scripts" / "mercados" / "catalogo_series.json").read_text(encoding="utf-8"))["series"]}
CARTOES = [(p, c) for p in CFG["paineis"] for c in p["cartoes"]]
PAISES = [p for p in CFG["paineis"] if "juro" in p]

# União das listas já usadas em Mercados e ciclos, nas velas e nas cotações do BESST.
VETADAS = re.compile(r"\b(vai|vão|deve|devem|sinal|sinais|oportunidade\w*|barat[oa]s?|alvos?|alertas?|cenários?|previs\w*|fortes?|projeç\w*|"
                     r"objetivos?|melhores|top|destaque\w*|descontos?|metas?|compre|venda|recomend\w*)\b", re.I)


def textos(x, onde=""):
    if isinstance(x, str):
        yield onde, x
    elif isinstance(x, list):
        for i, y in enumerate(x):
            yield from textos(y, f"{onde}[{i}]")
    elif isinstance(x, dict):
        for k, y in x.items():
            yield from textos(y, f"{onde}.{k}")


def visivel(html):
    """Texto que a pessoa lê, sem estilo, scripts e avisos em inglês."""
    html = re.sub(r"<(style|script)\b.*?</\1>", " ", html, flags=re.S)
    html = re.sub(r'<span lang="en">.*?</span></p>', " ", html, flags=re.S)
    return re.sub(r"<[^>]+>", " ", html)


class EstruturaTests(unittest.TestCase):
    def test_tetos_da_secao(self):
        # A seção existe para enxugar: um cartão novo entra no lugar de outro, que desce para Mercados e ciclos.
        self.assertEqual([p["id"] for p in CFG["paineis"]], ["brasil", "eua", "europa", "japao", "china", "bitcoin"])
        for p in CFG["paineis"]:
            self.assertLessEqual(len(p["cartoes"]), 3, p["id"])
            self.assertLessEqual(len(p["aprofundar"]), 5, p["id"])
        ids = [c["id"] for _, c in CARTOES]
        self.assertEqual(len(ids), len(set(ids)))

    def test_as_mesmas_perguntas_em_todos_os_paises(self):
        formato = [[(c["tipo"], c.get("tema"), c["titulo"].split(":")[0]) for c in p["cartoes"]] for p in PAISES]
        self.assertEqual(len(formato), 5)
        # a inflação vem primeiro porque é o motivo do juro
        self.assertEqual(formato[0], [("inflacao", None, "Juro e inflação"), ("ciclos", "moeda", "Juro e moeda"), ("ciclos", "bolsa", "Juro e bolsa")])
        self.assertEqual(formato[1:], [formato[0]] * 4)

    def test_todo_cartao_tem_os_textos(self):
        comuns = CFG["comuns"]
        for _, c in CARTOES:
            comum = comuns.get(c["tipo"], {})
            self.assertTrue(c.get("titulo"), c["id"])
            # só fica sem "completas" o cartão cujas séries não têm gráfico em outra página
            self.assertEqual(bool(c.get("completas")), c["id"] not in ("jp2", "cn2", "cn3"), c["id"])
            for campo in ("pergunta", "como_ler", "nao_diz", "regra"):
                self.assertTrue(c.get(campo) or comum.get(campo), f"{c['id']}: {campo}")
            self.assertTrue((c.get("pergunta") or comum["pergunta"]).endswith("?"), c["id"])

    def test_todo_cartao_tem_uma_pergunta_rapida(self):
        for _, c in CARTOES:
            q = c["rapida"]
            self.assertEqual(set(q), {"pergunta", "opcoes", "certa", "explica"}, c["id"])
            self.assertTrue(q["pergunta"].endswith("?") and q["explica"].endswith("."), c["id"])
            self.assertIn(len(set(q["opcoes"])), (2, 3), c["id"])
            self.assertIn(q["certa"], range(len(q["opcoes"])), c["id"])
        certas = [c["rapida"]["certa"] for _, c in CARTOES]
        self.assertLessEqual(max(certas.count(i) for i in set(certas)), len(certas) * 0.6, "a resposta certa não fica sempre no mesmo lugar")

    def test_cartao_com_o_normal_explica_a_linha_tracejada(self):
        for _, c in CARTOES:
            self.assertEqual("tracejada é o normal" in c.get("como_ler", ""), c.get("normal", False), c["id"])
        for p in PAISES:
            self.assertFalse(p["cartoes"][1]["como_ler"].startswith("Mesma leitura"), "o primeiro cartão de ciclos traz a leitura inteira")
            self.assertTrue(p["cartoes"][2]["como_ler"].startswith("Mesma leitura do cartão anterior"), p["id"])

    def test_series_existem_no_catalogo(self):
        usadas = {p[k]["serie"] for p in PAISES for k in ("bolsa", "juro", "inflacao", "moeda")}
        usadas |= {p["inflacao"]["serie_base"] for p in PAISES if "serie_base" in p["inflacao"]}
        usadas |= {p[k] for p in CFG["paineis"] if "juro" not in p for k in ("preco", "custo", "bolsa_americana")}
        self.assertEqual(usadas - set(CATALOGO), set())
        self.assertEqual({CATALOGO[p["juro"]["serie"]]["unidade"] for p in PAISES}, {"% a.a."})

    def test_halvings_iguais_aos_eventos_conferidos(self):
        eventos = json.loads((RAIZ / "scripts" / "mercados" / "eventos.json").read_text(encoding="utf-8"))["halvings"]
        self.assertEqual(CFG["halvings"], [e["data"] for e in eventos])
        em_mercados = json.loads((RAIZ / "monitor" / "mercados" / "conjuntos.json").read_text(encoding="utf-8"))["eventos"]["halvings"]["itens"]
        self.assertEqual([e["data"] for e in em_mercados], [e["data"] for e in eventos], "a página de Mercados e ciclos tem a própria cópia")


class LigacoesTests(unittest.TestCase):
    def test_toda_ligacao_leva_a_uma_pagina_do_site(self):
        ids = {c["id"] for c in CONJUNTOS}
        seguir = [("comparar", [x[1] for x in CFG["comuns"]["comparar"]["aprofundar"]])]
        for p, itens in seguir + [(p["id"], [x[1] for x in p["aprofundar"]] + [x[1] for c in p["cartoes"] for x in c.get("completas", [])]) for p in CFG["paineis"]]:
            for url in itens:
                u = urlsplit(url)
                self.assertEqual((u.scheme, u.netloc), ("", ""), url)
                self.assertTrue((RAIZ / u.path / "index.html").is_file(), f"{p}: {url}")
                for conjunto in parse_qs(u.query).get("conjunto", []):
                    self.assertIn(conjunto, ids, f"{p}: {url}")

    def test_enderecos_com_ancora_e_ativo_existem_na_pagina_de_destino(self):
        pares = json.loads((RAIZ / "monitor" / "forex-price-action" / "_amostra" / "indice.json").read_text(encoding="utf-8"))["ativos"]
        leitura = (RAIZ / "monitor" / "leitura" / "index.html").read_text(encoding="utf-8")
        for _, texto in textos(CFG["paineis"]):
            u = urlsplit(texto)
            if u.path == "monitor/forex-price-action/" and u.fragment:
                self.assertIn(u.fragment, pares, texto)
            for ativo in parse_qs(u.query).get("ativo", []):
                self.assertIn(f'id: "{ativo}"', leitura, texto)

    def test_a_pagina_volta_para_o_inicio(self):
        self.assertIn('<a href="../../">market-lab</a>', HTML)
        self.assertIn('<a href="../mercados/">Mercados e ciclos</a>', HTML)


class MenuTests(unittest.TestCase):
    """O menu de Mercados e ciclos depois da retirada dos repetidos. Fica aqui, e não em test_mercados.py, para não travar a coleta."""
    POR_ID = {c["id"]: c for c in CONJUNTOS}
    MENU = [c for c in CONJUNTOS if "fora_do_menu" not in c]
    FORA = [c for c in CONJUNTOS if "fora_do_menu" in c]

    def test_todos_os_enderecos_antigos_continuam_valendo(self):
        self.assertLessEqual({"visao-geral", "eua-europa", "dividendos-eua", "brasil-portugal-asia", "juros-eua", "juros-brasil", "juros-zona-euro", "inflacao",
                              "liquidez-moeda", "liquidez-bancaria-eua", "risco-credito", "tensao-financeira", "forex", "commodities", "bitcoin-ciclos"}, set(self.POR_ID))
        self.assertEqual([c["id"] for c in self.FORA], ["visao-geral", "risco-credito"])

    def test_nada_do_que_saiu_do_menu_se_perde(self):
        no_menu = {s for c in self.MENU for g in c["graficos"] for s in g["series"]}
        for c in self.FORA:
            self.assertEqual({s for g in c["graficos"] for s in g["series"]} - no_menu, set(), c["id"])

    def test_aviso_de_quem_saiu_diz_onde_esta_cada_grafico(self):
        no_menu = {c["id"]: {s for g in c["graficos"] for s in g["series"]} for c in self.MENU}
        for c in self.FORA:
            aviso, achadas = c["fora_do_menu"], set()
            self.assertIsNone(VETADAS.search(aviso["texto"]), c["id"])
            for rotulo, url in aviso["ligacoes"]:
                u = urlsplit(url)
                if u.query:
                    destino = parse_qs(u.query)["conjunto"][0]
                    self.assertIn(destino, no_menu, f"{c['id']}: {rotulo}")
                    achadas |= no_menu[destino]
                else:
                    self.assertTrue((RAIZ / "monitor" / "mercados" / u.path / "index.html").is_file(), url)
            self.assertEqual({s for g in c["graficos"] for s in g["series"]} - achadas, set(), c["id"])

    def test_a_secao_nao_leva_a_conjunto_fora_do_menu(self):
        fora = {c["id"] for c in self.FORA}
        for _, t in textos(CFG["paineis"]):
            self.assertEqual(set(parse_qs(urlsplit(t).query).get("conjunto", [])) & fora, set(), t)

    def test_as_paginas_dizem_quantos_conjuntos_ha_no_menu(self):
        n = len(self.MENU)
        por_extenso = {11: "onze", 12: "doze", 13: "treze", 14: "quatorze", 15: "quinze"}[n]
        for caminho in ("index.html", "README.md", "monitor/mercados/README.md", "monitor/mercados/index.html"):
            texto = (RAIZ / caminho).read_text(encoding="utf-8")
            citados = {x.lower() for x in re.findall(r"\b(onze|doze|treze|quatorze|quinze|\d+) conjuntos de gráficos", texto, re.I)}
            self.assertEqual(citados - {str(n)}, {por_extenso}, caminho)

    def test_a_pagina_inicial_abre_cada_painel(self):
        inicial = (RAIZ / "index.html").read_text(encoding="utf-8")
        for p in CFG["paineis"]:
            self.assertIn(f'<a href="monitor/por-mercado/?painel={p["id"]}">{p["nome"]}</a>', inicial)


class RedacaoTests(unittest.TestCase):
    def test_sem_palavras_vetadas(self):
        for onde, t in textos({"comuns": CFG["comuns"], "paineis": CFG["paineis"]}):
            self.assertIsNone(VETADAS.search(t), f"{onde}: {t}")
        # passam os avisos em forma de negação e o nome oficial da série do Banco Central
        pagina = re.sub(r"Não é recomendação de investimento|Não prevê nem recomenda|meta Selic", "", visivel(HTML))
        self.assertIsNone(VETADAS.search(pagina), VETADAS.search(pagina))

    def test_readme_sem_palavras_vetadas(self):
        texto = re.sub(r"[Nn]ão é recomendação de investimento|[Mm]eta Selic|https?://\S+", "", (PASTA / "README.md").read_text(encoding="utf-8"))
        self.assertIsNone(VETADAS.search(texto), VETADAS.search(texto))

    def test_detector_pega_exemplos_ruins(self):
        for ruim in ("o preço deve subir", "sinal de compra", "Oportunidade única", "previsão de alta", "o top 10"):
            self.assertIsNotNone(VETADAS.search(ruim), ruim)
        for bom in ("os valores não descontam a inflação", "o que a pesquisa diz", "cara ou coroa"):
            self.assertIsNone(VETADAS.search(bom), bom)

    def test_nenhum_valor_atual_escrito_a_mao(self):
        # Preço, juro e data de hoje saem dos dados. Aqui só passam constantes da conta, tamanhos de amostra e períodos já fechados.
        permitido = [r"doi|10\.\d{4,}/\S+", r"\b(19|20)\d{2}\b", r"S&P 500|Stoxx 50|Nasdaq 100|Nikkei 225|\b225 grandes empresas", r"\b\d+\(\d+\), \d+–\d+|\b\d+, \d+(–\d+)?\b|2022/001",
                     r"\b(12|52) (meses|semanas)", r"13 semanas", r"\b200 semanas", r"\b(2|10) anos", r"de 2 e de 10 anos", r"\b50 grandes empresas", r"\b0%|\babaixo de 0\b",
                     r"\b50%|\b65%", r"34 ou mais|2,5% das vezes|20 mil históricos sorteados"]
        for p, c in CARTOES:
            for onde, t in textos({k: v for k, v in c.items() if k not in ("id", "completas", "pesquisa")}, c["id"]):
                for r in permitido:
                    t = re.sub(r, "", t)
                self.assertIsNone(re.search(r"\d", t), f"{onde}: {t}")
        for p in CFG["paineis"]:   # o sinal da moeda não se separa do número no fim da linha
            self.assertNotIn(" ", p.get("moeda", {}).get("prefixo", ""), p["id"])
        for p in CFG["paineis"]:   # a abertura só fala de período já fechado
            self.assertIsNone(re.search(r"\d", re.sub(r"Entre 2001 e 2024|\b0,5%", "", p.get("abertura", ""))), p["id"])
        for onde, t in textos(CFG["comuns"]):
            self.assertIsNone(re.search(r"\d", re.sub(r"\b12 meses|\babaixo de 0\b", "", t)), f"{onde}: {t}")
        self.assertNotRegex(json.dumps(CFG, ensure_ascii=False), r"(R|US)\$\s*\d")

    def test_pesquisa_com_nivel_explicado_e_referencia(self):
        for _, c in CARTOES:
            p = c.get("pesquisa")
            if not p:
                continue
            self.assertIn(p["nivel"], CFG["niveis"], c["id"])
            self.assertTrue(p["refs"], c["id"])
            for r in p["refs"]:
                self.assertRegex(r["doi"], r"^10\.\d{4,9}/\S+$", c["id"])
                self.assertRegex(r["texto"], r"\((19|20)\d{2}\), \S", c["id"])
        # o nível nunca aparece sem o significado: a frase é montada em um lugar só
        self.assertIn("`Nível ${c.pesquisa.nivel} (${cfg.niveis[c.pesquisa.nivel]})`", SCRIPTS["cartoes.js"])


class PaginaTests(unittest.TestCase):
    def test_avisos_das_fontes_junto_dos_dados(self):
        for trecho in ("Effective Federal Funds Rate (EFFR) data is subject to the Terms of Use posted at newyorkfed.org", "market-lab is not affiliated with the New York Fed",
                       "BLS.gov cannot vouch for the data", "Source: Eurostat", "Source: ECB statistics", "CC BY-NC 4.0",
                       "Source: BIS", "Banco do Japão e do Banco Popular da China", "Source: OECD", "Source: Board of Governors of the Federal Reserve System", 'href="https://data.bis.org/help/legal"', "não uma tradução oficial do BIS", "Source: Statistics Dashboard",
                       "This service uses the API feature of Statistics Dashboard, but the contents of this service are not guaranteed by the Statistics Bureau of Japan.", "Não é recomendação de investimento",
                       "Rentabilidade passada não garante resultado futuro"):
            self.assertIn(trecho, HTML)

    def test_blocos_comuns_a_todos_os_paineis(self):
        for trecho in ("../../comum/tema.js", "../../comum/coleta.js", "../../comum/selo.js", 'id="selo-dados"', 'class="pq"', "Para que serve:"):
            self.assertIn(trecho, HTML)

    def test_cores_so_nas_variaveis(self):
        css = (PASTA / "estilo.css").read_text(encoding="utf-8")
        self.assertIn('<link rel="stylesheet" href="./estilo.css">', HTML)
        fora = re.sub(r":root\{[^}]*\}", "", css)
        self.assertEqual(re.findall(r"#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)", fora), [])
        for nome, js in SCRIPTS.items():
            self.assertEqual(re.findall(r"""["']#[0-9a-fA-F]{3,8}["']|rgba?\(""", js), [], nome)
        usadas = set(re.findall(r'"(--[a-z0-9-]+)"', " ".join(SCRIPTS.values()))) | set(re.findall(r"var\((--[a-z0-9-]+)\)", css + HTML + " ".join(SCRIPTS.values())))
        claro, escuro = re.findall(r":root\{([^}]*)\}", css)
        self.assertEqual({v for v in usadas if v + ":" not in claro}, set())
        cores = {v for v in re.findall(r"(--[a-z0-9-]+):(?:#|rgba)", claro) if not v.startswith("--am-")}
        self.assertEqual({v for v in cores if v + ":" not in escuro}, set(), "toda cor tem par no tema escuro")

    def test_comparar_no_celular_tem_o_nome_do_mercado_em_cada_resposta(self):
        self.assertIn('<td><span class="qual">${esc(t.colunas[i])}</span>', SCRIPTS["pagina.js"])
        antes, celular = (PASTA / "estilo.css").read_text(encoding="utf-8").split("@media (max-width:899px){")
        self.assertIn(".lado .qual{display:none}", antes)
        self.assertIn(".lado thead{display:none}", celular)
        self.assertIn(".lado .qual{display:block", celular)

    def test_juro_que_nao_e_de_um_dia_avisa_em_todo_lugar_em_que_e_comparado(self):
        china = next(p for p in PAISES if p["id"] == "china")
        self.assertEqual([p["id"] for p in PAISES if "nota_comparar" in p["juro"]], ["china"])
        for t in (china["abertura"], china["juro"]["rotulo"], china["juro"]["o_que_e"], china["juro"]["nota_comparar"], china["cartoes"][0]["pergunta"], CFG["comuns"]["comparar"]["nao_diz"]):
            self.assertRegex(t, r"empréstimos?\b")
        self.assertIn("quem poupa costuma receber menos", china["cartoes"][0]["nao_diz"])

    def test_textos_que_contam_os_mercados_a_mao(self):
        n = {4: "quatro", 5: "cinco", 6: "seis"}[len(PAISES)]
        for trecho in (f"Nos {n}, laranja é juro", f"as respostas dos {n} mercados lado a lado"):
            self.assertIn(trecho, HTML)
        self.assertIn(f"as respostas dos {n} mercados na mesma tabela", (PASTA / "README.md").read_text(encoding="utf-8"))
        for p in PAISES:   # todo mercado é citado na abertura da página e no "O que mostra"
            self.assertGreaterEqual(visivel(HTML).count(p["nome"]), 2, p["id"])

    def test_no_celular_as_abas_cabem_em_duas_linhas(self):
        # cinco países em uma linha e Bitcoin e Comparar na outra: 5 × 6 = 30 colunas e 2 × 15 = 30
        celular = (PASTA / "estilo.css").read_text(encoding="utf-8").split("@media (max-width:640px){")[1]
        self.assertIn("#abas{display:grid;grid-template-columns:repeat(30,minmax(0,1fr))", celular)
        self.assertEqual(len(PAISES), 5)
        self.assertIn("#abas button:nth-child(n+6){grid-column:span 15}", celular)

    def test_numeros_cabem_na_tela_mais_estreita(self):
        # em 320 px, "US$ 48.280" passava 10 px da coluna; conferido em navegador de 320 a 1180 px, também com US$ 188.888
        estreita = (PASTA / "estilo.css").read_text(encoding="utf-8").split("@media (max-width:374px){")[1]
        self.assertIn("#paineis .numeros div{padding:12px 8px}", estreita)
        self.assertIn("#paineis .numeros dd b{font-size:1.2rem}", estreita)

    def test_a_pagina_declara_o_icone(self):
        # sem isto, o navegador pede /favicon.ico, que não existe, e registra um erro 404 no console
        self.assertIn('<link rel="icon" href="data:,">', HTML)

    def test_cartao_sem_grafico_em_outra_pagina_nao_quebra_a_escrita(self):
        self.assertRegex(SCRIPTS["pagina.js"], r"\$\{c\.completas \? `.*c\.completas\.map\(.*` : \"\"\}")

    def test_so_le_dados_do_proprio_projeto(self):
        enderecos = set(re.findall(r"https?://[^\s\"'`<$]+", " ".join(SCRIPTS.values())))
        self.assertEqual(enderecos, {"https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-mercados/mercados.json", "https://doi.org/"})
        self.assertEqual(re.findall(r'<script[^>]+src="https?://', HTML), [])
        self.assertNotRegex(" ".join(SCRIPTS.values()), r"localStorage|sessionStorage|document\.cookie|eval\(")

    def test_contas_e_textos_sem_dom_nem_rede(self):
        for nome in ("calculos.js", "cartoes.js"):
            for proibido in ("document.", "window.", "fetch(", "Date.now", "Math.random"):
                self.assertNotIn(proibido, SCRIPTS[nome], nome)


if __name__ == "__main__":
    unittest.main()
