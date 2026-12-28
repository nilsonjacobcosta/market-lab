"""Lista de papéis do Monitor BESST: quem está, quem saiu (com motivo e fonte) e se os outros arquivos acompanham.
Passo a passo em manutencao/runbooks/03-universo-papeis.md. Só biblioteca padrão, sem rede."""
import csv
import json
import re
import unittest
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
DADOS = REPO / "dados" / "besst"
UNIVERSO = json.loads((DADOS / "universo.json").read_text(encoding="utf-8"))
CONTROLE = json.loads((DADOS / "estatais.json").read_text(encoding="utf-8"))["empresas"]
CASOS = json.loads((DADOS / "situacoes_especiais.json").read_text(encoding="utf-8"))["casos"]
MAPA = list(csv.DictReader((DADOS / "mapa_ticker_cvm.csv").read_text(encoding="utf-8").splitlines(), delimiter=";"))
CODIGOS = [p["ticker"] for p in UNIVERSO["papeis"]]
RAIZES = {t[:4] for t in CODIGOS}
SAIU = {r["ticker"] for r in UNIVERSO["removidos"]}
SETORES = {"Bancos", "Energia", "Seguros", "Saneamento", "Telecomunicações"}
FONTE = re.compile(r"^(CVM|B3), .*\b\d{2}/\d{2}/\d{4}\b.*: "
                   r"https://(dados\.cvm\.gov\.br|www\.rad\.cvm\.gov\.br|www\.b3\.com\.br)/\S+$")


class Lista(unittest.TestCase):
    def test_papeis(self):
        por_raiz = defaultdict(set)
        for p in UNIVERSO["papeis"]:
            with self.subTest(papel=p.get("ticker")):
                self.assertEqual(set(p), {"ticker", "empresa", "setor"})
                self.assertRegex(p["ticker"], r"^[A-Z]{4}([3-8]|11|12)$")
                self.assertIn(p["setor"], SETORES)
                por_raiz[p["ticker"][:4]].add((p["empresa"], p["setor"]))
        self.assertEqual([t for t, n in Counter(CODIGOS).items() if n > 1], [], "papel repetido")
        self.assertEqual({r: v for r, v in por_raiz.items() if len(v) > 1}, {}, "nome ou setor diferente na mesma empresa")

    def test_removidos_com_motivo_e_fonte(self):
        for r in UNIVERSO["removidos"]:
            with self.subTest(papel=r.get("ticker")):
                self.assertEqual(set(r), {"ticker", "empresa", "setor", "removido_em", "motivo", "fonte"})
                self.assertNotIn(r["ticker"], CODIGOS, "está na lista e entre os removidos")
                self.assertIn(r["setor"], SETORES)
                self.assertLessEqual(date.fromisoformat(r["removido_em"]), date.fromisoformat(UNIVERSO["atualizado"]))
                self.assertRegex(r["motivo"], r"^[A-ZÀ-Ú].{30,}\.$")
                self.assertRegex(r["fonte"], FONTE)
        self.assertEqual(len(SAIU), len(UNIVERSO["removidos"]), "papel removido duas vezes")

    def test_ninguem_sai_sem_registro(self):
        """O painel publicado guarda a lista da última coleta: quem estava lá e saiu precisa estar em `removidos`."""
        painel = json.loads((DADOS / "painel.json").read_text(encoding="utf-8"))["papeis"]
        self.assertEqual([p["ticker"] for p in painel if p["ticker"] not in CODIGOS and p["ticker"] not in SAIU], [])


class OutrosArquivos(unittest.TestCase):
    def test_quem_saiu_nao_ficou_em_outro_arquivo(self):
        self.assertEqual([t for e in CONTROLE for t in e["tickers"] if t in SAIU], [], "estatais.json")
        self.assertEqual([t for c in CASOS for t in c["tickers"] if t in SAIU], [], "situacoes_especiais.json")

    def test_nada_aponta_para_fora_da_lista(self):
        self.assertEqual([e["tickers"] for e in CONTROLE if not {t[:4] for t in e["tickers"]} & RAIZES], [], "estatais.json")
        self.assertEqual([t for c in CASOS for t in c["tickers"] if t not in CODIGOS], [], "situacoes_especiais.json")
        self.assertEqual([m["raiz"] for m in MAPA if m["raiz"] not in RAIZES], [], "mapa_ticker_cvm.csv")

    def test_toda_empresa_tem_um_registro_de_controle(self):
        registros = Counter(raiz for e in CONTROLE for raiz in {t[:4] for t in e["tickers"]})
        self.assertEqual({r: registros[r] for r in RAIZES if registros[r] != 1}, {})

    def test_quantidade_nos_textos(self):
        """Frase com data é retrato de um dia; sem data, a quantidade tem de ser a da lista."""
        for nome in ("README.md", "carteiras/monitor-besst/README.md", "carteiras/monitor-besst/index.html"):
            for linha in (REPO / nome).read_text(encoding="utf-8").splitlines():
                if "BESST" in linha or "monitor-besst" in nome:
                    if not re.search(r"\d{2}/\d{2}/\d{4}", linha):
                        for n in re.findall(r"(\d+) papéis", linha):
                            self.assertEqual(int(n), len(CODIGOS), f"{nome}: {linha[:120]}")


if __name__ == "__main__":
    unittest.main()
