import json
import os
import re
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timezone

RAIZ = os.path.join(os.path.dirname(__file__), "..")
SCRIPT = os.path.join(RAIZ, "scripts", "agenda", "dados_frescos.py")
sys.path.insert(0, os.path.dirname(SCRIPT))
from dados_frescos import recente  # noqa: E402

AGORA = datetime(2026, 12, 14, 12, 0, tzinfo=timezone.utc)


def ler(nome):
    with open(os.path.join(RAIZ, ".github", "workflows", nome), encoding="utf-8") as f:
        return f.read()


class DadosFrescos(unittest.TestCase):
    def arquivo(self, conteudo):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        caminho = os.path.join(d.name, "x.json")
        with open(caminho, "w", encoding="utf-8") as f:
            f.write(conteudo)
        return caminho

    def test_formatos_das_duas_coletas(self):
        for data in ("2026-12-14T11:50+00:00", "2026-12-14T11:50:00Z"):
            self.assertTrue(recente(self.arquivo(json.dumps({"g": data})), "g", 20, AGORA), data)

    def test_velho_futuro_ou_invalido_manda_coletar(self):
        for conteudo in ('{"g":"2026-12-14T11:40:00Z"}', '{"g":"2026-12-14T13:00:00Z"}',
                         '{"g":"2026-12-14T11:59:00"}', '{"g":null}', '{}', '[]', 'lixo'):
            self.assertFalse(recente(self.arquivo(conteudo), "g", 20, AGORA), conteudo)
        self.assertFalse(recente("/nao/existe.json", "g", 20, AGORA))

    def test_codigo_de_saida(self):
        novo = self.arquivo(json.dumps({"g": datetime.now(timezone.utc).isoformat()}))
        self.assertEqual(subprocess.run([sys.executable, SCRIPT, novo, "g", "20"]).returncode, 0)
        self.assertEqual(subprocess.run([sys.executable, SCRIPT, "/nao/existe", "g", "20"]).returncode, 1)


class Gatilhos(unittest.TestCase):
    NOMES = ("atualizar-ativos.yml", "atualizar-leitura.yml")

    def despertadores(self, nome):
        lista = re.search(r"workflow_run:\n\s+workflows:\n((?:\s+- .*\n)+)", ler(nome)).group(1)
        return re.findall(r'- "(.*)"', lista)

    def test_nomes_de_workflow_run_existem(self):
        pasta = os.path.join(RAIZ, ".github", "workflows")
        nomes = {re.search(r"^name: (.*)$", ler(n), re.M).group(1) for n in os.listdir(pasta)}
        for nome in self.NOMES:
            self.assertLessEqual(set(self.despertadores(nome)), nomes, nome)

    def test_sem_ciclo_entre_as_coletas(self):
        self.assertIn("Atualizar Mapa de Leitura (preços)", self.despertadores("atualizar-ativos.yml"))
        self.assertNotIn("Atualizar Painel de Ativos", self.despertadores("atualizar-leitura.yml"))

    def test_guarda_de_dados_recentes(self):
        for nome in self.NOMES:
            self.assertIn("scripts/agenda/dados_frescos.py", ler(nome))
            self.assertNotRegex(ler(nome), r"\bsleep\b")


if __name__ == "__main__":
    unittest.main()
