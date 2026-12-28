"""Testes textuais do Quadro do BESST. Só biblioteca padrão, sem rede.
A posição é testada em tests/quadro.test.js e a página executada em tests/quadro_pagina.test.js (jsdom)."""
import json
import re
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
RAIZ = REPO / "carteiras" / "besst-quadro"
HTML = (RAIZ / "index.html").read_text(encoding="utf-8")
JS = (RAIZ / "quadro.js").read_text(encoding="utf-8")
LEITURA = (RAIZ / "leitura.js").read_text(encoding="utf-8")
LEG = json.loads((RAIZ / "legenda.json").read_text(encoding="utf-8"))
README = (RAIZ / "README.md").read_text(encoding="utf-8")
PAINEL = json.loads((REPO / "dados" / "besst" / "painel.json").read_text(encoding="utf-8"))

# Vocabulário proibido (pareceres J2/E3 de 12/12/2026). "comprar/vender/manter" só no aviso, como negação.
PROIBIDAS = re.compile(
    r"\b(barat[oa]s?|car[oa]s?|oportunidade\w*|melhor(es)?|top|destaque\w*|desconto\w*|ranking|p[óo]dio|campe[ãa]\w*|elite|"
    r"blue chip|alvo|sinal|recomendad[oa]s?|recomendamos|aposta\w*|garantid[oa]s?|renda certa|nobre|est[áa]ve(l|is)|inst[áa]ve(l|is)|"
    r"reativ[oa]s?|radioativ[oa]s?|primeira linha|valor justo|potencial)\b", re.I)
AVISO = "O quadro não diz o que comprar, vender ou manter."  # única frase com verbo de operação
OPERAR = re.compile(r"\b(compr(a|as|ar|e|em|o|ou|ando)|vend(a|as|er|e|em|o|eu|endo)|manter|mantenha)\b", re.I)


def visivel(html):
    h = re.sub(r"<style.*?</style>", " ", html, flags=re.S)
    h = re.sub(r"<script.*?</script>", " ", h, flags=re.S)
    return re.sub(r"<[^>]+>", " ", h)


def textos(x, caminho="leg"):
    if isinstance(x, str):
        yield caminho, x
    elif isinstance(x, dict):
        for k, v in x.items():
            yield from textos(v, f"{caminho}.{k}")
    elif isinstance(x, list):
        for i, v in enumerate(x):
            yield from textos(v, f"{caminho}[{i}]")


def literais_js(src):
    """Strings e templates do script da página ou de um .js (o que pode virar texto visível)."""
    script = "\n".join(re.findall(r"<script>(.*?)</script>", src, flags=re.S)) if "<script>" in src else re.sub(r"/\*.*?\*/", " ", src, flags=re.S)
    return re.findall(r'"([^"\\]*(?:\\.[^"\\]*)*)"|`([^`]*)`', script)


def lum(hexa):
    h = hexa.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def contraste(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def variaveis(bloco):
    return dict(re.findall(r"--([\w-]+):\s*(#[0-9a-fA-F]{6})", bloco))


CSS = re.search(r"<style>(.*?)</style>", HTML, flags=re.S).group(1)
CLARO = variaveis(re.search(r":root\{(.*?)\}", CSS, flags=re.S).group(1))
ESCURO = {**CLARO, **variaveis(re.search(r"prefers-color-scheme: dark\)\{:root\{(.*?)\}\}", CSS, flags=re.S).group(1))}


class TestTextos(unittest.TestCase):
    def test_sem_vocabulario_proibido(self):
        for caminho, t in textos(LEG):
            m = PROIBIDAS.search(t) or OPERAR.search(t)
            self.assertIsNone(m, f"{caminho}: {m and m.group(0)}")
        for fonte in (visivel(HTML), README):
            m = PROIBIDAS.search(fonte)
            self.assertIsNone(m, m and m.group(0))
        self.assertEqual(HTML.count(AVISO), 1, "a frase do aviso, uma vez só")
        m = OPERAR.search(visivel(HTML).replace(AVISO, ""))
        self.assertIsNone(m, m and m.group(0) + " (só no aviso, como negação)")
        for fonte in (HTML, LEITURA):
            for a, b in literais_js(fonte):
                m = PROIBIDAS.search(a or b)
                self.assertIsNone(m, f"script: {m and m.group(0)}")

    def test_lista_proibida_pega_variantes_e_poupa_palavras_comuns(self):
        for ruim in ("ação barata", "Oportunidade", "as melhores", "preço-alvo", "sinal de compra", "empresa estável"):
            self.assertIsNotNone(PROIBIDAS.search(ruim), ruim)
        for bom in ("cartão", "carregando", "setor", "conferir", "controle"):
            self.assertIsNone(PROIBIDAS.search(bom), bom)

    def test_avisos_obrigatorios(self):
        aviso = visivel(re.search(r'<div class="aviso" id="aviso">.*?</div>', HTML, flags=re.S).group(0))
        self.assertIn("Material educativo", aviso)
        self.assertIn("Res. CVM 20/2021", aviso)
        self.assertIn(AVISO, aviso)
        nao = self.nao_diz()
        self.assertGreaterEqual(len(nao), 3)
        self.assertTrue(any("não são indicação" in t for t in nao))
        self.assertTrue(any("não são nota" in t for t in nao))
        self.assertTrue(any("não uma previsão" in t for t in nao))
        self.assertTrue(any("sem o triângulo" in t and "não quer dizer ação segura" in t for t in nao))
        for caminho, t in textos(LEG):
            self.assertNotRegex(t, r"\bselo A\b|linha de cima|a linha é a dela", caminho)
        for frase in ("coluna = setor", "coluna é o setor", "linha = distância", "linha é a distância"):
            self.assertNotIn(frase, HTML, frase)
            self.assertNotIn(frase, json.dumps(LEG, ensure_ascii=False), frase)
        self.assertIn("não transforma a ação em recomendação", LEG["criterios"]["aviso"])
        # aviso e "não diz" prontos no HTML (valem sem JavaScript) e antes do quadro
        self.assertLess(HTML.index('id="aviso"'), HTML.index('id="quadro"'))
        self.assertLess(HTML.index('id="naodiz"'), HTML.index('id="quadro"'))
        self.assertLess(HTML.index('id="status"'), HTML.index('id="aviso"'))

    @staticmethod
    def nao_diz():
        bloco = re.search(r'<div class="naodiz" id="naodiz">.*?</div>', HTML, flags=re.S).group(0)
        return re.findall(r"<li>(.*?)</li>", bloco, flags=re.S)

    def test_aviso_das_cores_diz_o_que_a_tela_mostra(self):
        """A barrinha de calor também tem cor: os textos não podem dizer que a cor mostra só o setor."""
        tudo = visivel(HTML) + json.dumps(LEG, ensure_ascii=False)
        self.assertNotRegex(tudo, r"(?i)cor(es)? mostram? (só|apenas) o setor|nenhuma ação de cor diferente")
        cores = [t for t in self.nao_diz() if "cores" in t.lower()]
        self.assertTrue(cores and all("setor" in t and "barrinha" in t for t in cores), cores)

    def test_ordem_das_celulas_dita_como_e(self):
        """As células não estão em ordem de distância: dentro da faixa vale a negociação. Nenhum texto pode dizer o contrário."""
        home = (REPO / "index.html").read_text(encoding="utf-8")
        cartao = re.search(r'<a href="carteiras/besst-quadro/">.*?</li>', home, flags=re.S).group(0)
        for fonte in (visivel(HTML), re.search(r'name="description" content="([^"]+)"', HTML).group(1), json.dumps(LEG, ensure_ascii=False), cartao):
            self.assertNotRegex(fonte, r"na ordem da distância|organiza as empresas pela distância")
        self.assertIn("os números não caem em sequência", LEG["quadro"]["faixas"])
        self.assertEqual("A ordem não é indicação.", LEG["quadro"]["ordem"][0])

    def test_sem_restos_do_desenho_antigo(self):
        """Selos T/A/L/Q e casas da grade saíram da página em 12/12/2026; os textos também."""
        for caminho, t in textos(LEG):
            self.assertNotRegex(t, r"(?i)\bselos?\b|\bcasas?\b|^[TALQ], |\* = nota", caminho)
        home = (REPO / "index.html").read_text(encoding="utf-8")
        cartao = re.search(r'<a href="carteiras/besst-quadro/">.*?</li>', home, flags=re.S).group(0)
        self.assertNotRegex(cartao, r"coluna|linha é", "o cartão da página inicial descreve o desenho atual")
        self.assertIn("setor", cartao)

    def test_sem_nomes_de_pessoas_nem_servicos(self):
        for nome in ("Barsi", "AGF", "Bazin", "YouTube", "Suno", "Empiricus"):
            self.assertNotIn(nome.lower(), (HTML + LEITURA + json.dumps(LEG, ensure_ascii=False) + README).lower(), nome)


class TestSeguranca(unittest.TestCase):
    def test_sem_innerhtml_nem_dominio_externo(self):
        script = "\n".join(re.findall(r"<script>(.*?)</script>", HTML, flags=re.S)) + LEITURA
        self.assertNotIn("innerHTML", script, "use createElement/textContent")
        self.assertNotIn("insertAdjacentHTML", script)
        self.assertNotIn("document.write", script)
        for dom in ("document.", "window.", "fetch(", "Date.now", "new Date"):
            self.assertNotIn(dom, LEITURA, "leitura.js é função pura: " + dom)
        srcs = re.findall(r'<(?:script|link|img|iframe)[^>]+(?:src|href)="([^"]+)"', HTML)
        for s in srcs:
            self.assertFalse(s.startswith("http"), s)

    def test_sem_cotacao_bruta(self):
        """Teto robusto e margem robusta (derivados) podem aparecer na ficha Completa; a cotação bruta, nunca."""
        script = "\n".join(re.findall(r"<script>(.*?)</script>", HTML, flags=re.S))
        for campo in (".preco_teto)", ".preco_teto ", ".margem)", ".margem ", ".dy_12m", "q.preco)", "p.preco)"):
            self.assertNotIn(campo, script, campo)
        self.assertNotRegex(LEITURA, r"\.preco\b|\.preco_teto\b(?!_)|\.margem\b(?!_)", "leitura.js não lê a cotação nem o teto simples")
        usos = re.findall(r".{0,20}\.preco\b(?!_).{0,15}", script)
        self.assertTrue(usos)
        for u in usos:
            self.assertRegex(u, r"typeof \w+\.preco === \"number\"", "preço só pode servir para saber se há cotação: " + u)

    def test_storage_com_prefixo(self):
        self.assertIn('const PREF = "besst-quadro-"', HTML)
        self.assertEqual(len(re.findall(r"localStorage\.(?:set|get)Item\(PREF \+", HTML)), 2)


class TestAparencia(unittest.TestCase):
    def test_cores_so_nas_variaveis(self):
        fora = re.sub(r":root\{.*?\}", "", CSS, flags=re.S)
        fora = re.sub(r"prefers-color-scheme: dark\)\{:root\{.*?\}\}", "", fora, flags=re.S)
        self.assertEqual(re.findall(r"#[0-9a-fA-F]{3,8}\b|rgba?\(", fora), [])
        script = "\n".join(re.findall(r"<script>(.*?)</script>", HTML, flags=re.S))
        self.assertEqual(re.findall(r"#[0-9a-fA-F]{6}\b", script), [])

    def test_contraste_do_texto(self):
        for nome, tema in (("claro", CLARO), ("escuro", ESCURO)):
            for txt in ("txt", "txt-2", "mut"):
                for fundo in ("bg", "card", "card-2", "pop-bg"):
                    self.assertGreaterEqual(contraste(tema[txt], tema[fundo]), 4.5, f"{nome}: {txt} sobre {fundo}")
            self.assertGreaterEqual(contraste(tema["txt"], tema["warn-bg"]), 4.5)
            self.assertGreaterEqual(contraste(tema["acc"], tema["card"]), 4.5, f"{nome}: link")
            self.assertGreaterEqual(contraste(tema["on-acc"], tema["acc"]), 4.5)

    def test_faixa_do_setor_visivel(self):
        """Cor do setor é elemento gráfico: contraste não textual >= 3:1 (WCAG 1.4.11)."""
        for nome, tema in (("claro", CLARO), ("escuro", ESCURO)):
            for s in ("bancos", "energia", "seguros", "saneamento", "telecom"):
                self.assertGreaterEqual(contraste(tema["c-" + s], tema["card"]), 3.0, f"{nome}: {s}")

    def test_barrinha_de_calor_visivel(self):
        """Partes preenchidas da barrinha: contraste não textual >= 3:1 com o fundo da célula (WCAG 1.4.11); tons quentes em ordem."""
        for nome, tema in (("claro", CLARO), ("escuro", ESCURO)):
            lums = []
            for n in range(1, 6):
                cor = tema[f"calor-{n}"]
                self.assertGreaterEqual(contraste(cor, tema["card"]), 3.0, f"{nome}: calor-{n}")
                p = int(re.search(r"color-mix\(in srgb,var\(--cor,var\(--line\)\) (\d+)%", CSS).group(1)) / 100
                for s_ in ("bancos", "energia", "seguros", "saneamento", "telecom"):
                    ha, hb = tema["c-" + s_].lstrip("#"), tema["card"].lstrip("#")
                    fundo = "#" + "".join(f"{round(int(ha[i:i+2],16)*p + int(hb[i:i+2],16)*(1-p)):02x}" for i in (0, 2, 4))
                    self.assertGreaterEqual(contraste(cor, fundo), 3.0, f"{nome}: calor-{n} sobre {s_}")
                h = cor.lstrip("#"); r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
                self.assertFalse(g > r + 40 and g > b + 40, f"{nome}: calor-{n} parece verde")
                lums.append(lum(cor))
            # claro: cada nível mais escuro; escuro: cada nível mais saturado/escuro também (luminância decrescente)
            self.assertEqual(lums, sorted(lums, reverse=True), nome)

    def test_nenhuma_cor_verde_ou_vermelha_para_setor(self):
        for tema in (CLARO, ESCURO):
            for s in ("bancos", "energia", "seguros", "saneamento", "telecom"):
                h = tema["c-" + s].lstrip("#")
                r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
                self.assertFalse(g > r + 40 and g > b + 40, f"{s} parece verde")
                self.assertFalse(r > g + 90 and r > b + 90, f"{s} parece vermelho")

    def test_alvo_de_toque(self):
        m = re.search(r"\.el\{[^}]*min-width:(\d+)px;min-height:(\d+)px", CSS)
        self.assertTrue(m)
        self.assertGreaterEqual(int(m.group(1)), 44)
        self.assertGreaterEqual(int(m.group(2)), 44)
        self.assertIn("min-height:44px", CSS)

    def test_rodape_legivel(self):
        """DY no rodapé e margem: no mínimo 0,7rem (11,2 px) em qualquer largura."""
        for seletor in (r"\.el \.dy\{", r"\.el \.margem\{", r"\.el \.margem\.txt\{", r"\.bloco-nome\{"):
            tamanhos = re.findall(seletor + r"[^}]*font-size:([\d.]+)rem", CSS)
            self.assertTrue(tamanhos, seletor)
            for t in tamanhos:
                self.assertGreaterEqual(float(t), 0.7, seletor)

    def test_contraste_no_fundo_do_setor(self):
        """A célula tem fundo levemente tingido pela cor do setor (color-mix 9%); o texto continua >= 4,5:1."""
        m = re.search(r"color-mix\(in srgb,var\(--cor,var\(--line\)\) (\d+)%,var\(--card\)\)", CSS)
        self.assertTrue(m)
        p = int(m.group(1)) / 100
        def mix(a, b):
            ha, hb = a.lstrip("#"), b.lstrip("#")
            return "#" + "".join(f"{round(int(ha[i:i+2],16)*p + int(hb[i:i+2],16)*(1-p)):02x}" for i in (0, 2, 4))
        for nome, tema in (("claro", CLARO), ("escuro", ESCURO)):
            for s_ in ("bancos", "energia", "seguros", "saneamento", "telecom"):
                fundo = mix(tema["c-" + s_], tema["card"])
                for txt in ("txt", "txt-2"):
                    self.assertGreaterEqual(contraste(tema[txt], fundo), 4.5, f"{nome}: {txt} sobre {s_}")

    def test_resumo_compartilhado_mostra_seta(self):
        """comum/paraque.css: display:flex apaga a seta do navegador, então a folha desenha a dela, fechada e aberta."""
        css = (REPO / "comum" / "paraque.css").read_text(encoding="utf-8")
        self.assertRegex(css, r"section\.pq summary::after\{[^}]*content:")
        self.assertRegex(css, r"section\.pq details\[open\]>summary::after\{[^}]*content:")
        self.assertIn('href="../../comum/paraque.css"', HTML)

    def test_calor_em_alto_contraste(self):
        self.assertRegex(CSS, r"forced-colors: active\)\{\.calor i\.on\{forced-color-adjust:none;background:CanvasText")

    def test_estrutura_acessivel(self):
        self.assertIn("class: `bloco-setor", HTML)
        self.assertIn("Q.arranjo(", HTML)
        self.assertNotIn('scope: "row"}', HTML)
        self.assertNotIn('h("th", {scope: "rowgroup", colspan', HTML, "sem linhas de título de faixa no quadro")
        self.assertNotIn('role="grid"', HTML)
        self.assertNotIn('h("table"', HTML, "as células são listas, não tabela")
        self.assertIn('h("h3", {class: "bloco-nome"', HTML, "nome do setor é título: dá para pular de bloco em bloco")
        self.assertRegex(HTML, r'<a class="pular" href="#quadro">')

    def test_sem_javascript_a_pagina_nao_promete_o_que_nao_faz(self):
        self.assertIn("<noscript><style>.so-js{display:none!important}</style></noscript>", HTML)
        for trecho in ('id="status"', 'id="exibicao"', '<div class="vazio so-js">Carregando'):
            tag = next(t for t in re.findall(r"<[a-z]+[^>]*>[^<]*", HTML) if trecho in t)
            self.assertIn("so-js", tag, trecho)


class TestContrato(unittest.TestCase):
    def test_carrega_ordem_da_irma_e_quadro(self):
        self.assertIn('<script src="../besst-cotacoes/ordem.js"></script>', HTML)
        # o número depois de ?v= evita misturar página nova com script guardado pelo navegador
        for arquivo in ("quadro.js", "leitura.js"):
            self.assertRegex(HTML, rf'<script src="{re.escape(arquivo)}\?v=\d{{8}}"></script>')

    def test_workflow_dispara_com_ordem_js(self):
        wf = (REPO / ".github" / "workflows" / "testes-besst-quadro.yml").read_text(encoding="utf-8")
        for p in ("carteiras/besst-quadro/**", "carteiras/besst-cotacoes/ordem.js", "comum/paraque.css", "tests/quadro.test.js", "tests/quadro_leitura.test.js", "tests/quadro_pagina.test.js", "tests/test_besst_quadro.py", "scripts/besst_painel.py"):
            self.assertIn(p, wf)
        self.assertIn("CI: true", wf.replace('"', ""))
        for t in ("node --test tests/quadro.test.js", "node --test tests/quadro_leitura.test.js", "node --test tests/quadro_pagina.test.js"):
            self.assertIn(t, wf)

    def test_painel_tem_campos_usados(self):
        p = PAINEL["papeis"][0]
        for k in ("ticker", "empresa", "setor", "controle"):
            self.assertIn(k, p)

    def test_home_tem_cartao(self):
        home = (REPO / "index.html").read_text(encoding="utf-8")
        self.assertIn('href="carteiras/besst-quadro/"', home)


if __name__ == "__main__":
    unittest.main()
