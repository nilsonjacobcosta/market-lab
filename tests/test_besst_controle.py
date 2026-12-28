"""Quem controla cada empresa do Monitor BESST: a fonte prova, a nota se lê e a categoria combina com o texto.

A `nota` e o `controlador` aparecem inteiros na página, por isso as regras são sobre o que o leitor vê (RB 01).
Só biblioteca padrão, sem rede. Rodar: python3 -m unittest tests/test_besst_controle.py -v
"""
import json
import re
import unittest
from datetime import date, timedelta
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
DADOS = json.loads((RAIZ / "dados" / "besst" / "estatais.json").read_text(encoding="utf-8"))
UNIVERSO = json.loads((RAIZ / "dados" / "besst" / "universo.json").read_text(encoding="utf-8"))["papeis"]
MONITOR = (RAIZ / "carteiras" / "monitor-besst" / "index.html").read_text(encoding="utf-8")
CALENDARIO = (RAIZ / "manutencao" / "calendario.md").read_text(encoding="utf-8")
MANUAL = (RAIZ / "manutencao" / "runbooks" / "01-controle-acionario.md").read_text(encoding="utf-8")

EMPRESAS = DADOS["empresas"]
REVISAO = date.fromisoformat(DADOS["atualizado"])
CAMPOS = ["tickers", "nome", "setor", "categoria", "controlador", "nota", "fonte", "confianca"]
ESTATAIS = {"estatal_federal", "estatal_estadual", "estatal_estrangeira"}
CATEGORIAS = ESTATAIS | {"participacao_estatal_relevante", "privada"}

# Documento entregue à CVM: o visualizador do formulário ou o arquivo de um protocolo. Página genérica, portal e imprensa não provam.
DOCUMENTO = re.compile(r"https://www\.rad\.cvm\.gov\.br/ENET(CONSULTA)?/\w+\.aspx\?\S*\b(NumeroSequencialDocumento|numProtocolo)=\d+\b")
ENVIO = re.compile(r"enviad[oa] à CVM em (\d\d)/(\d\d)/(\d{4})\.$")

# Recado de quem mantém os dados, que o leitor não entende nem precisa ler.
JARGAO = re.compile(r"PENDENTE|verificar|conferid|confirmad|runbook|\bRB \d|\.json|\.csv|https?:|www\.|snapshot|critério em revisão|"
                    r"\b(FCA|FRE|IPE|RAD|ITR|RI)\b|\bdoc\. ?\d|\(contexto\)", re.I)
# "Fundadores" ou "Acionistas privados" não dizem quem manda.
VAGO = re.compile(r"(fundador\w*|acionistas? privad\w*|controle privad\w*|sócios?|privad[oa]|governo|verificar)\b", re.I)
PUBLICO = re.compile(r"União|Estado d|Distrito Federal|BNDES|\bgoverno\b|\bestatal\b", re.I)
NOME_DO_ENTE = {
    "estatal_federal": re.compile(r"União"),
    "estatal_estadual": re.compile(r"Estado d|Distrito Federal|Cemig \(Minas Gerais\)"),
    "estatal_estrangeira": re.compile(r"China|Colômbia|Itália|Líbia"),
    "participacao_estatal_relevante": PUBLICO,
}


def envio(e):
    m = ENVIO.search(e["nota"])
    return date(int(m[3]), int(m[2]), int(m[1])) if m else None


def fora(regra):
    """Empresas que não cumprem a regra: lista todas, e não só a primeira."""
    return [e["tickers"][0] for e in EMPRESAS if not regra(e)]


class Controle(unittest.TestCase):
    def test_registro_completo(self):
        self.assertEqual(fora(lambda e: list(e) == CAMPOS and all(e[c] and e[c] == e[c].strip() for c in CAMPOS[1:])), [])
        self.assertEqual(fora(lambda e: e["categoria"] in CATEGORIAS and e["confianca"] in {"alta", "media", "baixa"}), [])

    def test_todo_papel_tem_um_registro_so(self):
        # O painel casa pelo código e, na falta dele, pelas quatro letras: um registro repetido esconderia o outro.
        letras = [x for e in EMPRESAS for x in {t[:4] for t in e["tickers"]}]
        self.assertEqual(sorted(letras), sorted(set(letras)))
        self.assertEqual([p["ticker"] for p in UNIVERSO if p["ticker"][:4] not in letras], [])

    def test_fonte_e_um_documento_da_cvm(self):
        self.assertEqual(fora(lambda e: DOCUMENTO.match(e["fonte"])), [])

    def test_nota_diz_o_documento_e_quando_foi_enviado(self):
        self.assertEqual(fora(lambda e: envio(e) and envio(e) <= REVISAO), [])

    def test_confianca_alta_so_com_documento_de_ate_12_meses(self):
        self.assertEqual(fora(lambda e: e["confianca"] != "alta" or envio(e) and (REVISAO - envio(e)).days <= 366), [])

    def test_texto_se_le_sem_conhecer_os_bastidores(self):
        self.assertEqual(fora(lambda e: not JARGAO.search(e["controlador"] + " " + e["nota"]) and len(e["nota"]) <= 400), [])

    def test_controlador_e_um_nome(self):
        self.assertEqual(fora(lambda e: not VAGO.match(e["controlador"])), [])
        self.assertEqual(fora(lambda e: not e["controlador"].endswith(".")), [])  # a página acrescenta o ponto

    def test_percentual_tem_formato_unico(self):
        # Duas casas, vírgula, até 100. O 10% sem casas é o limite de voto do estatuto da Copel e da Axia.
        certo = re.compile(r"\d{1,2},\d\d|100(,00)?|10")
        texto = lambda e: e["controlador"] + " " + e["nota"]
        self.assertEqual(fora(lambda e: all(certo.fullmatch(n) for n in re.findall(r"([\d.,]+)%", texto(e)))), [])
        self.assertEqual(fora(lambda e: not re.search(r"~|≈|cerca de", texto(e))), [])

    def test_categoria_combina_com_o_controlador(self):
        self.assertEqual(fora(lambda e: e["categoria"] == "privada" or NOME_DO_ENTE[e["categoria"]].search(e["controlador"])), [])
        self.assertEqual(fora(lambda e: e["categoria"] != "privada" or not PUBLICO.search(e["controlador"])), [])
        self.assertEqual(fora(lambda e: not (e["controlador"].startswith("Sem controlador") and e["categoria"] in ESTATAIS)), [])

    def test_participacao_relevante_tem_10_por_cento_ou_golden_share(self):
        def relevante(e):
            fatias = re.findall(r"(?:União|BNDESPar|Estado d)[^;%]*?(\d+,\d\d)%", e["controlador"])
            return "golden share" in e["controlador"] or max((float(n.replace(",", ".")) for n in fatias), default=0) >= 10
        self.assertEqual(fora(lambda e: e["categoria"] != "participacao_estatal_relevante" or relevante(e)), [])

    def test_mesmo_controlador_mesma_categoria(self):
        por_nome = {}
        for e in EMPRESAS:
            por_nome.setdefault(e["controlador"], set()).add(e["categoria"])
        self.assertEqual({k: v for k, v in por_nome.items() if len(v) > 1}, {})

    def test_data_da_revisao_e_a_mesma_em_todo_lugar(self):
        dia, limite = (d.strftime("%d/%m/%Y") for d in (REVISAO, REVISAO + timedelta(days=60)))
        quadro = re.search(r"<h3>Quem manda na empresa</h3><p>(.*?)</p>", MONITOR)[1]
        self.assertEqual(re.findall(r"\d\d/\d\d/\d{4}", quadro), [dia])
        linha = next(l for l in CALENDARIO.splitlines() if "estatais.json" in l)
        self.assertIn(f"**{limite}** (última: {dia})", linha)
        self.assertIn(f"última: {dia} → limite **{limite}**", MANUAL)


if __name__ == "__main__":
    unittest.main()
