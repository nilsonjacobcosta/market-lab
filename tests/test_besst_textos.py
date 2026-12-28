"""O que os alertas do Monitor BESST dizem tem de ser verdade para cada papel.

Cada frase é refeita a partir dos dados brutos, por contas próprias deste arquivo: primeiro com os dados do repositório,
depois com cerca de 2.000 papéis inventados (semente fixa), para uma frase falsa aparecer aqui antes de aparecer na página.
Rodar: python3 -m unittest tests/test_besst_textos.py -v
"""
import importlib.util
import json
import random
import re
import statistics
import unittest
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
BESST = RAIZ / "dados" / "besst"
_spec = importlib.util.spec_from_file_location("besst_painel", RAIZ / "scripts" / "besst_painel.py")
M = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(M)


def ler(caminho):
    return json.loads(Path(caminho).read_text(encoding="utf-8"))


SITUACOES = ler(BESST / "situacoes_especiais.json")
PAGINA = (RAIZ / "carteiras" / "monitor-besst" / "index.html").read_text(encoding="utf-8")
COTACOES = ler(RAIZ / "carteiras" / "besst-cotacoes" / "conjuntos.json")["alertas_iniciante"]
NOMES_NO_QUADRO = ler(RAIZ / "carteiras" / "besst-quadro" / "legenda.json")["situacoes"]

# Outra frase para um alerta que já existe; não são códigos de alerta.
SO_FRASES = {"historico_sem_media", "tendencia_zero"}

# Previsão, causa que a regra não conhece e ordem para o leitor.
NAO_SABE = re.compile(r"\b(vai|vão|irá|irão|deverá|deverão|dev(e|em) (subir|cair|se repetir|pagar)|tende(m)? a|passa a seguir|"
                      r"seguirá|voltará|o mercado vê|normalmente|sinal de erro|indica erro|pechincha|use o)\b", re.I)


def numero(txt):
    return float(txt.replace(".", "").replace(",", "."))


def verdade(l, r, cod, txt, ano_ref):
    """Devolve None se a frase é verdadeira para o papel; senão, o motivo."""
    preco, _data, pm, dy, d12, _spl, vol = r
    anos = [str(a) for a in range(ano_ref - 5, ano_ref)]
    com_preco = [a for a in anos if a in pm]
    simples = [dy.get(a, 0.0) for a in com_preco]
    media = sum(simples) / len(simples) if len(simples) >= 3 else None
    serie = sorted(pm)
    completos = [a for a in com_preco if not (a == serie[0] and int(serie[0]) > 2019)]
    citados = re.findall(r"\b20\d\d\b", txt)
    lac = (l.get("alertas_detalhe") or {}).get("anos_lacuna", [])
    uteis = sorted(dy.get(a, 0.0) for a in completos if a not in lac)
    if len(uteis) < 3:
        uteis = sorted(dy.get(a, 0.0) for a in completos)
    robusta = (0 if len(uteis) < 3 else statistics.median(uteis) if len(uteis) < 5 else sum(uteis[1:-1]) / (len(uteis) - 2))
    teto = {"robusto": robusta / 0.06, "da média simples": (media or 0) / 0.06}

    if cod == "extraordinario":
        for a in citados:
            outros = [dy.get(b, 0.0) for b in completos if b != a and b not in lac]
            if not dy.get(a, 0.0) > 2 * statistics.median(outros):
                return f"{a} não passa do dobro do comum nos outros anos"
        return None if citados else "sem o ano"
    if cod == "lacuna_proventos":
        base = statistics.median([dy[a] for a in completos if dy.get(a, 0) > 0])
        for a in citados:
            antes = any(dy.get(b, 0) >= 0.1 * base for b in pm if b < a)
            depois = any(dy.get(b, 0) >= 0.1 * base for b in pm if b > a)
            if not (dy.get(a, 0.0) < 0.1 * base and antes and depois):
                return f"{a} não está quase zerado entre anos pagadores"
    if cod == "dy12m_atipico":
        dito, vezes = re.search(r"são (mais de 10|[\d,]+) vezes a média usada no teto robusto", txt)[1], d12 / robusta
        if vezes <= 10 if dito == "mais de 10" else abs(numero(dito) - vezes) > 0.051 or not 1.75 < vezes <= 10:
            return f"são {vezes:.2f} vezes"
        if "DY" in txt:
            return "a regra compara proventos, não DY"
    if cod == "historico_curto":
        if not re.search(rf"\({len(completos)} de 5 anos completos\)", txt):
            return "conta de anos errada"
        if ("não dá para calcular" in txt) != (media is None):
            return "fala de uma média que não existe, ou nega uma que existe"
    if cod == "proventos_esporadicos":
        pagos = sum(1 for a in completos if dy.get(a, 0) > 0)
        if f"({pagos} de {len(completos)})" not in txt:
            return "conta de anos pagadores errada"
    if cod == "margem_extrema":
        m, nome = re.search(r"está ([\d.,]+)% abaixo do teto (robusto|da média simples)", txt).groups()
        if abs(numero(m) - (teto[nome] - preco) / teto[nome] * 100) > 0.2:
            return f"margem não é a do teto {nome}"
    if cod == "margem_negativa_extrema":
        nome, m = re.search(r"dobro do teto (robusto|da média simples) \(margem de -([\d.,]+)%\)", txt).groups()
        if teto[nome] > 0 and not (preco > 2 * teto[nome] * 0.999 and teto[nome] * 0.06 < 0.0301 * preco):
            return f"cotação não passa do dobro do teto {nome}"
    if cod == "tendencia_queda":
        pago = dy.get(anos[-1], 0.0)
        if citados != [anos[-1]]:
            return "ano errado"
        if "não registra nenhum" in txt or pago == 0:
            return None if "não registra nenhum" in txt and pago == 0 else "há provento no ano, ou a frase não diz que não há"
        t, n = re.search(r"ficaram ([\d.,]+)% abaixo da média de (\d) anos", txt).groups()
        if abs(numero(t) - (1 - pago / media) * 100) > 0.06 or int(n) != len(com_preco):
            return "percentual ou número de anos errado"
    if cod == "dy12m_baixo":
        d, m = map(numero, re.search(r"\(([\d.,]+)%\).*\(([\d.,]+)%\)", txt).groups())
        if abs(d - d12 / preco * 100) > 0.06 or not re.search(r"proventos diminuíram, a cotação subiu ou as duas", txt):
            return "número errado ou causa única"
        if not any(d12 < dy.get(a, 0.0) or preco > pm[a] for a in com_preco):
            return "nem os proventos diminuíram nem a cotação subiu"
    if cod == "preco_desabou" and not (citados == [anos[-1]] and preco < 0.5 * pm[anos[-1]]):
        return "ano errado, ou cotação acima da metade"
    if cod == "sem_proventos_12m" and d12 != 0:
        return "há provento em 12 meses"
    if cod == "baixa_liquidez" and not vol < 500:
        return "volume acima do limite"
    return None


def sortear(n, ano_ref=2026, semente=7):
    """Empresas inventadas: estreia no meio da série, anos zerados, picos, quedas de preço, duas classes, desdobramento."""
    rd, brutos, papeis = random.Random(semente), {}, []
    for i in range(n):
        base = f"{chr(65 + i // 676 % 26)}{chr(65 + i // 26 % 26)}{chr(65 + i % 26)}X"
        inicio = rd.choice([2019] * 6 + [2020, 2021, 2022, 2023, 2024, 2025])
        preco, pm, dy = rd.uniform(1, 80), {}, {}
        pago = preco * rd.choice([0, 0.002, 0.03, 0.08, 0.2])
        for a in range(inicio, ano_ref + 1):
            preco = max(0.05, preco * rd.uniform(0.4, 1.8))
            pm[str(a)] = round(preco, 2)
            pago_ano = pago * rd.uniform(0.6, 1.5) * rd.choice([1] * 7 + [0, 0.02, 3, 9])
            if pago_ano > 0:
                dy[str(a)] = round(pago_ano, 4)
        d12 = round(rd.choice([0, 1, 1, 1, 3]) * pago * rd.uniform(0.3, 1.5), 4)
        r = [round(max(0.05, preco * rd.uniform(0.3, 1.6)), 2), f"{ano_ref}-12-23", pm, dy, d12, "",
             rd.choice([0, 20, 49, 50, 300, 499, 500, 9000])]
        for final in ("3", "4")[:rd.choice([1, 1, 2])]:
            r2 = json.loads(json.dumps(r))
            if final == "4" and rd.random() < 0.5:
                r2[3] = {a: round(v * rd.choice([1, 1, 1.6]), 4) for a, v in dy.items()}
            brutos[base + final] = r2
            papeis.append({"ticker": base + final, "empresa": base, "setor": "Bancos"})
    return {"papeis": papeis}, brutos, ano_ref


class FrasesVerdadeiras(unittest.TestCase):
    def conferir(self, universo, brutos, estatais, ano, situacoes):
        linhas = M.qualidade(M.calcular(universo, brutos, estatais, ano), brutos, ano, situacoes)
        vistos, erros = Counter(), []
        for l in linhas:
            alertas, textos = l.get("alertas") or [], l.get("alertas_texto") or []
            self.assertEqual(len(alertas), len(textos), l["ticker"])
            for cod, txt in zip(alertas, textos):
                vistos[cod] += 1
                self.assertNotRegex(txt, r"[{}]|None|nan", f"{l['ticker']}: {txt}")
                if brutos.get(l["ticker"]):
                    motivo = verdade(l, brutos[l["ticker"]], cod, txt, ano)
                    if motivo:
                        erros.append(f"{l['ticker']} {cod}: {motivo} | {txt}")
        self.assertEqual(erros, [], "\n".join(erros[:15]))
        return vistos

    def test_dados_do_repositorio(self):
        ano = int(ler(BESST / "painel.json")["pregao_referencia"][:4])
        dados = (ler(BESST / "universo.json"), ler(BESST / "brutos" / "ultimo.json"), ler(BESST / "estatais.json"))
        for a in (ano, ano + 1):  # o ano seguinte simula a virada, quando a janela de cinco anos anda
            self.assertGreater(sum(self.conferir(*dados, a, SITUACOES).values()), 50)

    def test_historicos_sorteados(self):
        universo, brutos, ano = sortear(1500)
        self.assertGreater(len(brutos), 1900)
        vistos = self.conferir(universo, brutos, {}, ano, {})
        # Sem isto, um alerta que nunca dispara no sorteio passaria sem conferência nenhuma.
        for cod in set(M.TEXTOS) - SO_FRASES - {"situacao_especial", "ajuste_suspeito"}:
            self.assertGreater(vistos[cod], 20, cod)


class NadaDePrevisao(unittest.TestCase):
    def test_textos_das_regras(self):
        for onde, textos in {"alerta": M.TEXTOS, "teto não se aplica": M.TEXTO_NAO_SE_APLICA, "Cotações": COTACOES}.items():
            for cod, txt in textos.items():
                self.assertNotRegex(txt, NAO_SABE, f"{onde}: {cod}")
                self.assertNotRegex(txt, r"(?i)\bpagou\b", f"{onde}: {cod} (a regra só conhece o que a fonte registra)")

    def test_situacoes_especiais(self):
        campos = {"tickers", "empresa", "tipo", "data", "descricao", "texto_iniciante", "fonte", "confianca"}
        universo = {p["ticker"] for p in ler(BESST / "universo.json")["papeis"]}
        for c in SITUACOES["casos"]:
            txt = c["texto_iniciante"]
            self.assertFalse(campos - set(c), c["empresa"])
            self.assertIn(c["tipo"], SITUACOES["tipos"], c["empresa"])
            self.assertIn(c["tipo"], NOMES_NO_QUADRO, f"{c['empresa']}: tipo sem nome na legenda do Quadro do BESST")
            classes = {t for t in universo if t[:4] in {x[:4] for x in c["tickers"]}}
            self.assertTrue(classes, f"{c['empresa']}: fora do universo")
            self.assertLessEqual(classes, set(c["tickers"]), f"{c['empresa']}: classe sem o alerta (o Monitor casa o código exato)")
            self.assertIn(c["confianca"], {"alta", "media"}, c["empresa"])
            self.assertNotRegex(txt, NAO_SABE, c["empresa"])
            self.assertTrue(txt[0].islower() and txt.endswith("."), f"{c['empresa']}: a página põe 'Situação especial: ' na frente")

    def test_motivo_diz_que_ha_oferta(self):
        """Em Cotações do BESST, o motivo é a única frase que aparece. "Situação especial", sozinho, sugere crise numa empresa
        que só recebeu uma oferta pelas ações."""
        dados = (ler(BESST / "universo.json"), ler(BESST / "brutos" / "ultimo.json"), ler(BESST / "estatais.json"))
        linhas = M.qualidade(M.calcular(*dados, 2026), dados[1], 2026, SITUACOES)
        motivos = {l["ticker"]: (l["situacao_especial"]["tipo"], l["motivo_sem_teto"]) for l in linhas
                   if l.get("situacao_especial") and l.get("motivo_sem_teto")}
        self.assertTrue(motivos)
        for ticker, (tipo, motivo) in motivos.items():
            self.assertIn("situação especial", motivo, ticker)
            self.assertEqual("oferta pública" in motivo, tipo == "opa_pendente", ticker)

    def test_mesmos_alertas_na_pagina_de_cotacoes(self):
        self.assertEqual(set(COTACOES), set(M.TEXTOS) - SO_FRASES)


class FormatosLidosPorOutrasPaginas(unittest.TestCase):
    """O Quadro do BESST lê pedaços destes textos."""

    def test_formatos(self):
        self.assertRegex(M.TEXTOS["ajuste_suspeito"].format(data="2021-10-18"), r"\b\d{4}-\d{2}-\d{2}\b")
        self.assertRegex(M.TEXTOS["divergencia_classes"].format(outros="AAAA3, AAAA4"), r"\(AAAA3, AAAA4\)")
        self.assertTrue(M.TEXTOS["situacao_especial"].startswith("Situação especial: {txt}"))


class TextoFixoDaPagina(unittest.TestCase):
    def test_media_robusta(self):
        """Com dois anos altos, a média robusta ainda carrega um: ela tira o maior e o menor ano, não 'os anos fora da curva'.
        A explicação de cada ficha é conferida em tests/monitor_ficha.test.js."""
        self.assertNotRegex(PAGINA, r"[Ss]em (os )?anos fora da curva")

    def test_o_que_a_fonte_nao_registra(self):
        """A fonte falha em alguns anos (alerta lacuna_proventos): a página não pode afirmar que a empresa pagou, ou não pagou."""
        self.assertNotRegex(PAGINA, r"pagou em média|não pagou proventos|(indica|mostra) que (naquele ano )?a empresa (pagou|está pagando)")

    def test_alerta_de_12_meses_compara_proventos(self):
        self.assertNotIn("muito acima do normal", PAGINA)


if __name__ == "__main__":
    unittest.main()
