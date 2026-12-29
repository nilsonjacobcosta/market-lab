# RB 03 — Universo de papéis (`dados/besst/universo.json`)

**Última revisão deste runbook:** 2026-12-28 · **Responsável:** Nilson (dono)

## 1. Objetivo
Manter a lista dos papéis acompanhados fiel ao que **existe e negocia** na B3: incluir listagens novas, tirar quem saiu
e trocar tickers que mudaram. Papel que não existe mais aparece como `sem_cotacao`, polui as contagens e reduz o
indicador `universo_inteiro_com_nota_pct` da qualidade financeira. Em 28/12/2026 a lista passou de 141 para 109 papéis, com
as saídas (§5.4), e para 116, com as inclusões (§5.5). Para a contagem de hoje, rode o §6.

## 2. Quando fazer (gatilhos)
- **Revisão completa:** anual, em abril (junto com a DFP), e na conferência trimestral (RB 08).
- **Mensal:** checar se algum papel virou `sem_cotacao` ou voltou a ter cotação (§5.2).
- **Por evento:** OPA concluída, incorporação, fechamento de capital, mudança de ticker/denominação, IPO no setor,
  exclusão de ofício pela B3 (ex.: Oi em 16/09/2026).

## 3. Arquivos afetados
| Arquivo | Campos | Quem lê |
|---|---|---|
| `dados/besst/universo.json` | raiz: `descricao`, `atualizado`; `papeis[]`: `ticker`, `empresa`, `setor` | `besst_painel.py` (lista de coleta e cálculo); `fundamentos_cvm.py` lê o `setor` via `painel.json` |
| `dados/besst/universo.json` | `removidos[]`: `ticker`, `empresa`, `setor`, `removido_em`, `motivo`, `fonte` | nenhum script: é o histórico de quem saiu e por quê |
| `dados/besst/estatais.json` | `tickers` do registro da empresa | RB 01 |
| `dados/besst/situacoes_especiais.json` | `tickers` dos casos | RB 02 |
| `dados/besst/mapa_ticker_cvm.csv` | a linha da raiz, quando houver | RB 05 |
| `carteiras/monitor-besst/README.md` | a quantidade de papéis | — |
| `carteiras/besst-cotacoes/conjuntos.json` | `o_que_e`: a descrição do setor, quando entra um tipo de empresa que ele não tinha | página Cotações do BESST |

**Cuidado:** `setor` tem de ser exatamente um de `Bancos`, `Energia`, `Seguros`, `Saneamento`, `Telecomunicações`
(com acento). A qualidade financeira usa esse texto como chave de `FAIXAS` em `scripts/fase2/fundamentos_cvm.py`;
outro valor gera exceção no papel e **reprova o aceite** (`papeis_com_excecao`). `empresa` deve ser igual entre as
classes da mesma empresa (o alerta `divergencia_classes` agrupa por `empresa`).

## 4. Fontes, em ordem de confiança
| Ordem | Fonte | URL | O que procurar |
|---|---|---|---|
| 1a | **CVM — FCA, arquivo `valor_mobiliario`** (semanal) | `https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/FCA/DADOS/fca_cia_aberta_AAAA.zip` — **verificada em 28/12/2026** | `Codigo_Negociacao`, `Valor_Mobiliario`, `Mercado`, `Data_Fim_Negociacao`, `Data_Fim_Listagem`, `Composicao_BDR_Unit` |
| 1b | **CVM — cadastro** (diário) | `https://dados.cvm.gov.br/dados/CIA_ABERTA/CAD/DADOS/cad_cia_aberta.csv` — **verificada em 28/12/2026** | `SIT` (ATIVO/CANCELADA), `CATEG_REG` e `DT_INI_CATEG`, `DT_CANCEL`, `MOTIVO_CANCEL`, `SETOR_ATIV`. Se a empresa tiver duas linhas, vale a ATIVO |
| 1c | **CVM — FRE, arquivos `posicao_acionaria` e `posicao_acionaria_classe_acao`** (semanal) | `https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/FRE/DADOS/fre_cia_aberta_AAAA.zip` — **verificada em 28/12/2026** | quem tem as ações de cada classe |
| 1d | **B3** — ofícios de exclusão/alteração de código; página "Empresas listadas" | https://www.b3.com.br/pt_br/produtos-e-servicos/negociacao/renda-variavel/empresas-listadas.htm — **não verificada** | "códigos de negociação", situação |
| 1e | **B3 — COTAHIST** (arquivo oficial de cotações; prova de que o código negociou) | layout verificado: https://www.b3.com.br:443/data/files/33/67/B9/50/D84057102C784E47AC094EA8/SeriesHistoricas_Layout.pdf | `CODNEG` (pos. 13–24) com negócios na data |
| 2 | **RI da empresa** | fato relevante de alteração de código/incorporação | data efetiva |
| 3 | Imprensa reconhecida | reforço | — |
| 4 | Yahoo Finance | só confirma se **a fonte de preços** tem o código; não prova listagem | — |

**Categoria B na CVM = sem ação em bolsa.** A Serena escreveu isso no fato relevante de 13/11/2025 (protocolo CVM 1445031,
lido): com a passagem do registro da categoria A para a B, as ações deixam de ser negociadas na B3 no fim do pregão do dia.
A regra geral está na Resolução CVM 80/2022 [referência não verificada: o site de normas da CVM não abriu no ambiente da IA].

## 5. Passo a passo

### 5.1 Um papel: registro, código e donos na CVM
```python
import csv, io, urllib.error, urllib.request, zipfile
from datetime import date
RAIZ, NOME = "COCE", ""                          # NOME ajuda quando o código é antigo ou não existe: "COMERC ENERGIA", "SERENA GERA"
CVM, HOJE = "https://dados.cvm.gov.br/dados/CIA_ABERTA/", date.today().year
baixa = lambda u: urllib.request.urlopen(CVM + u, timeout=300).read()
linhas = lambda b: list(csv.DictReader(io.StringIO(b.decode("latin-1")), delimiter=";"))
def tabelas(doc, ano, *nomes):
    try:
        z = zipfile.ZipFile(io.BytesIO(baixa(f"DOC/{doc}/DADOS/{doc.lower()}_cia_aberta_{ano}.zip")))
    except urllib.error.HTTPError as e:          # em janeiro o arquivo do ano novo pode não existir ainda
        print(doc, ano, "sem arquivo:", e.code)
        return [[] for _ in nomes]
    return [linhas(z.read(f"{doc.lower()}_cia_aberta_{n}_{ano}.csv")) for n in nomes]
cnpjs = set()
for ano in (HOJE - 2, HOJE - 1, HOJE):
    for r in tabelas("FCA", ano, "valor_mobiliario")[0]:
        cod, unit = (r["Codigo_Negociacao"] or "").upper(), (r["Composicao_BDR_Unit"] or "").upper()
        if cod.startswith(RAIZ) or RAIZ in unit or (NOME and NOME in r["Nome_Empresarial"].upper()):
            cnpjs.add(r["CNPJ_Companhia"])
            print("FCA", ano, r["Nome_Empresarial"], "|", r["Valor_Mobiliario"], cod or "(sem código)", "|", r["Mercado"],
                  "| fim:", r["Data_Fim_Negociacao"] or r["Data_Fim_Listagem"] or "não consta")
for r in linhas(baixa("CAD/DADOS/cad_cia_aberta.csv")):
    if r["CNPJ_CIA"] in cnpjs or (NOME and NOME in r["DENOM_SOCIAL"].upper()):
        cnpjs.add(r["CNPJ_CIA"])
        print("Cadastro", r["DENOM_SOCIAL"], "|", r["SIT"], r["DT_CANCEL"], r["MOTIVO_CANCEL"], "|",
              r["CATEG_REG"], "desde", r["DT_INI_CATEG"], "|", r["SIT_EMISSOR"])
for ano in (HOJE, HOJE - 1):
    donos, classes = tabelas("FRE", ano, "posicao_acionaria", "posicao_acionaria_classe_acao")
    donos = [r for r in donos if r["CNPJ_Companhia"] in cnpjs and not r["ID_Acionista_Relacionado"]]
    nome = {r["ID_Acionista"]: r["Acionista"] for r in donos if r["ID_Acionista"]}
    for r in donos:
        print("FRE", ano, "versão", r["Versao"], "|", r["Acionista"], "| ON", r["Percentual_Acao_Ordinaria_Circulacao"],
              "| PN", r["Percentual_Acao_Preferencial_Circulacao"])
    for r in classes:
        if r["ID_Acionista"] in nome:
            print("FRE", ano, "versão", r["Versao"], "|", nome[r["ID_Acionista"]], "|", r["Tipo_Classe_Acao_Preferencial"], r["Percentual_Acoes"])
    if donos:
        break
```
Leia nesta ordem: **Cadastro** (cancelada ou categoria B?), **FCA** do ano mais novo (o código aparece, sem data de fim?) e
**FRE** (uma pessoa ou empresa só tem 100% da classe?). A regra está no §5.4. Confira os donos pela lista de acionistas:
o campo de ações em circulação é preenchido pela empresa e às vezes está errado (em 2025, a Auren Operações declarou todas
as ações em circulação e, no mesmo formulário, um dono só com 100%).

### 5.2 Quais papéis estão sem cotação agora
```python
import json
p = json.load(open("dados/besst/painel.json", encoding="utf-8"))
sem = [x["ticker"] for x in p["papeis"] if x["status"] == "sem_cotacao"]
print(p["pregao_referencia"], len(sem), sem)
```
Compare com os papéis sem cotação do §5.4. Papel **novo** no resultado = possível deslistagem, suspensão ou mudança de código → §5.1.
Papel com cotação **parada** também é sinal (a fonte pode devolver o último preço de um papel excluído, como OIBR3/4):
```python
import json
from datetime import date
p = json.load(open("dados/besst/painel.json", encoding="utf-8"))
ref = date.fromisoformat(p["pregao_referencia"])
print([(x["ticker"], x["data"]) for x in p["papeis"] if x.get("data") and (ref - date.fromisoformat(x["data"])).days > 20])
```

### 5.3 Teste rápido: a fonte de preços tem o código?
```bash
curl -s -A "Mozilla/5.0" "https://query1.finance.yahoo.com/v8/finance/chart/BRST3.SA?range=5d&interval=1d" | head -c 400; echo
```
`"result":null` / erro 404 = Yahoo não tem o código (não quer dizer que a B3 não tenha: confira no FCA/COTAHIST).

### 5.4 Quem sai e quem fica
**Regra.** Tire o papel da lista se **uma** destas valer:
1. O registro da empresa está cancelado no cadastro (`SIT` = CANCELADA).
2. A empresa está na categoria B (`CATEG_REG`).
3. O papel está sem cotação **e** o FCA mais novo não traz o código ativo: ele não aparece, ou tem data de fim.
4. O papel está sem cotação **e** um dono só tem 100% das ações da classe no FRE mais novo. Não há o que negociar, mesmo
   com o código ainda ativo no FCA. Critério incluído em 28/12/2026, por causa de AESO3 e CEEB6.
5. A B3 excluiu ou trocou o código por ofício (troca: §5.6).

**Fica**, mesmo sem cotação, se a B3 suspendeu a negociação por um tempo, ou se o código está ativo no FCA e há ações em
outras mãos: aí a falha é da fonte de preços (RB 06 §8), não da lista.

**Código ausente no FCA, sozinho, não tira papel que tem cotação.** O BTG (BPAC3/5/11) aparece com "000000", a Equatorial
Pará (EQPA3/5/6/7) ainda usa os códigos da antiga Celpa, e a Alupar lista só a unit (faltam ALUP3 e ALUP4).

**Saíram em 28/12/2026** (32 papéis; a regra foi aplicada por programa aos 141):
| Regra | Papéis | Prova |
|---|---|---|
| 1. Registro cancelado (14) | BPAN4; BRIV3/4; BRGE3/5/6/8/11/12; CSAB3/4; APER3; UPKP3; BRIT3 | Cadastro |
| 2. Categoria B (11) | NEOE3; SRNA3; CSRN3/5/6; CEPE3/5; ELPL4; EEEL3/4; OMGE3 | Cadastro |
| 3. Sem código ativo (5) | COMR3; IGSN3; PINE11; RNEW11; MEGA3 (código antigo da Serena) | FCA de 2024, 2025 e 2026 |
| 4. Um dono só (2) | AESO3 (Auren Energia); CEEB6 (Neoenergia) | FRE de 2026 |

O motivo e a fonte de cada um estão em `removidos`, no `universo.json`, com os três que saíram em 03/11/2026 (EMAE3, EMAE4
e LIPR3).

**Continuam na lista sem cotação:**
| Papel | Por que fica | O que falta |
|---|---|---|
| COCE6 (Coelce, PNB) | Código ativo no FCA de 2026 e mais de um dono: Axia com 90,75%, Enel com 9,19% e outros com 1.016 ações (FRE de 2026, versão 6). Quase não há o que negociar | Ver no COTAHIST da B3 se houve negócio |
| RIOS3 (Rio Alto; na lista, "Rios") | Registro ativo na categoria A e código ativo no balcão organizado desde 04/11/2025 (FCA de 2026). Mas dois sócios têm 50% cada, e a empresa declara que nenhuma ação está em circulação (FRE de 2026, versão 1, de 15/09/2026) | Decidir o caso no RB 02 e, com ele, se o papel fica |

**Esperam a decisão do dono:** OIBR3 e OIBR4 (Oi). A regra 5 vale desde 17/09/2026: a B3 cancelou a listagem (Ofício
337/2026-DRL, citado em `situacoes_especiais.json`). O registro na CVM segue ativo, e a última cotação na fonte é de
28/09/2026. Recomendação: tirar os dois da lista e encerrar o caso no RB 02. Enquanto ficam, o Monitor mostra alerta grave.

### 5.5 Incluir um papel
**Critério** (decisão do dono, 28/12/2026). O papel pode entrar quando **todas** valem:
1. A atividade principal da empresa é de um dos cinco setores. Numa holding, vale a empresa que é o principal ativo dela: a
   Itaúsa fica em Bancos por causa do Itaú.
2. O registro está ativo na categoria A, e o código está ativo em bolsa no FCA mais novo (§5.1).
3. Há ações com o público no FRE mais novo. Serem poucas não impede: o Monitor avisa quando quase não há negócios.
4. A empresa não está em liquidação.

Gás canalizado conta como Energia. Plano de saúde e administração de benefícios de saúde não contam como Seguros.

**Passo a passo**
1. Confira o critério com o §5.1 e leve a recomendação ao dono. Cumprir o critério não basta: incluir é decisão dele.
2. Acrescente em `papeis`: `{"ticker": "XXXX3", "empresa": "Mesmo nome das outras classes", "setor": "Energia"}`, e acerte
   `atualizado`.
3. Raiz nova? Crie o registro de controle (RB 01). Em situação especial? RB 02. Tipo de empresa que o setor não tinha? Acerte
   a descrição do setor em `carteiras/besst-cotacoes/conjuntos.json`.
4. Acerte a quantidade em `carteiras/monitor-besst/README.md` e rode o §6. Não envie `painel.json`: a coleta refaz o arquivo.
5. Depois de juntar, teste o código na fonte de preços (§5.3) e dispare a coleta (RB 06 §5.3): o papel só ganha preço quando
   `--coletar` roda. A nota de qualidade vem na rotina seguinte (RB 07). Em Cotações, o papel fica "sem teste no widget" até o
   dono testar o símbolo (RB 12).

**Achar candidatas** (revisão anual): empresas ativas dos cinco setores, com ação em bolsa no FCA e fora da lista.
```python
import csv, io, json, re, urllib.request, zipfile
from datetime import date
CVM, ANO = "https://dados.cvm.gov.br/dados/CIA_ABERTA/", date.today().year     # em janeiro, use o ano anterior
baixa = lambda u: urllib.request.urlopen(CVM + u, timeout=300).read()
linhas = lambda b: list(csv.DictReader(io.StringIO(b.decode("latin-1")), delimiter=";"))
u = json.load(open("dados/besst/universo.json", encoding="utf-8"))
lista, saiu = {p["ticker"][:4] for p in u["papeis"]}, {p["ticker"] for p in u["removidos"]}
z, codigos = zipfile.ZipFile(io.BytesIO(baixa(f"DOC/FCA/DADOS/fca_cia_aberta_{ANO}.zip"))), {}
for r in linhas(z.read(f"fca_cia_aberta_valor_mobiliario_{ANO}.csv")):
    c = (r["Codigo_Negociacao"] or "").strip().upper()
    if re.fullmatch(r"[A-Z][A-Z0-9]{3}\d{1,2}", c) and r["Mercado"] == "Bolsa" and not r["Data_Fim_Negociacao"]:
        codigos.setdefault(r["CNPJ_Companhia"], set()).add(c)
SETOR, achadas = re.compile(r"banc|intermedia|energia|segur|saneamento|telecom|sem setor", re.I), set()
for r in linhas(baixa("CAD/DADOS/cad_cia_aberta.csv")):
    c = codigos.get(r["CNPJ_CIA"], set())
    if r["SIT"].startswith("ATIVO") and SETOR.search(r["SETOR_ATIV"]) and c and not {x[:4] for x in c} & lista:
        achadas.add(" | ".join((r["SETOR_ATIV"], r["DENOM_SOCIAL"], " ".join(sorted(c)), "já saiu da lista" if c & saiu else "")))
print(*sorted(achadas), sep="\n")
```
As holdings "Sem Setor Principal" vêm junto para olhar uma a uma, porque o cadastro não diz em que setor elas investem.
O roteiro não acha empresa que o cadastro põe em outro setor, como a Bradsaúde, em serviços médicos.

**Avaliadas em 28/12/2026** (17 papéis de 13 empresas; decisão do dono na mesma data). Fontes: cadastro, FCA de 2026 e FRE de
2026 da CVM, consultados nesse dia. "Público" é a parte do capital em circulação, declarada no FRE da última coluna.
| Papel | Decisão | Motivo | Público | FRE de 2026 |
|---|---|---|---|---|
| IRBR3 (IRB) | Entra, em Seguros | Resseguradora: faz o seguro das seguradoras | 99,04% | versão 10, 17/12/2026, doc. 163176 |
| ITSA3 e ITSA4 (Itaúsa) | Entram, em Bancos | Holding. Cerca de 97% do resultado das participações em 2025 veio do Itaú (conta com a DFP de 2025 das duas) | 65,73% | versão 2, 03/07/2026, doc. 159348 |
| PASS3 (Compass) | Entra, em Energia | Holding de gás; controla a Comgás | 23,43% | versão 8, 15/12/2026, doc. 163115 |
| CGAS3 e CGAS5 (Comgás) | Entram, em Energia | Distribui gás canalizado | 0,86% | versão 3, 02/12/2026, doc. 162948 |
| CEGR3 (CEG) | Entra, em Energia | Distribui gás canalizado | 0,16% | versão 3, 28/08/2026, doc. 161124 |
| QUAL3 (Qualicorp) | Não entra | Administra benefícios de saúde (FCA) | 97,73% | versão 10, 03/11/2026, doc. 161949 |
| SAUD3 (Bradsaúde, antiga Odontoprev) | Não entra | Planos de saúde e odontologia, hospitais e clínicas (FCA). O teto usaria proventos da antiga Odontoprev | 8,61% | versão 9, 03/12/2026, doc. 162960 |
| FIGE3 e FIGE4 (Investimentos Bemge) | Não entram | Não têm banco: 98% do ativo são títulos (DFP de 2025) | 1,80% | versão 1, 27/05/2026, doc. 158038 |
| PEAB3 e PEAB4 (Participações Aliança da Bahia) | Não entram | A maior receita de 2025 foi aluguel, com 43%; a de seguros foi 40% (DFP de 2025) | 35,40% | versão 1, 01/06/2026, doc. 158858 |
| PDTC3 (Padtec) | Não entra | Holding de tecnologia (FCA); a lista de Telecomunicações só tem operadoras | 44,73% | versão 1, 28/05/2026, doc. 158147 |
| DTCY3 (Dtcom) | Não entra | Faz treinamento profissional (FCA), embora o cadastro a ponha em telecomunicações | 2,03% | versão 2, 10/08/2026, doc. 160365 |
| OPTS3 (Sul 116) | Não entra | Em liquidação extrajudicial desde 30/04/2025 (cadastro), com cinco acionistas | nenhuma ação | versão 1, 01/06/2026, doc. 158825 |
| B1003 (B100) | Não entra | Holding de administração de fundos e gestão de recursos (FCA); não é banco | 0,12% | versão 6, 23/12/2026, doc. 163283 |

O roteiro mostra ainda a Equatorial Pará, já na lista com outros códigos; a Auren Operações (AESO3), que já saiu; e 11 holdings
sem setor que não são de nenhum dos cinco (DFP de 2025 e FRE de 2026): CSU Digital, Dexxos, GPS, HMOBI, OSX, Polpar, São
Carlos e Sudeste, e 524, Gama e Prompt, que só têm dinheiro em caixa.

### 5.6 Mudança de ticker (mesma empresa)
1. Fonte primária: fato relevante/comunicado (IPE/RAD) ou ofício da B3 com a data efetiva.
2. Em `universo.json`: troque o `ticker` (mantenha `empresa`/`setor`) e registre o código antigo em `removidos`, com o
   código novo no motivo.
3. Raiz mudou (ex.: BRIT → BRST)? Atualize `tickers` no `estatais.json` e nos casos do `situacoes_especiais.json`;
   se o FCA ainda não tiver o código novo, acrescente a exceção no `mapa_ticker_cvm.csv` (RB 05).
4. Depois da coleta, confira `proventos_ano` do papel: algumas fontes perdem o histórico do código antigo,
   o que aparece como ano zerado (`lacuna_proventos`) ou `historico_curto` → RB 09.

### 5.7 Tirar um papel
1. Rode o §5.1, veja qual regra do §5.4 vale e anote a data e o documento.
2. No `universo.json`: tire o papel de `papeis`, acrescente a linha em `removidos` e acerte `atualizado`. O `motivo` é uma
   frase curta, com data; a `fonte` começa com "CVM," ou "B3,", tem a data do documento ou da consulta e termina com o link.
3. No mesmo commit, tire o código do `estatais.json` e do `situacoes_especiais.json` (o registro ou o caso inteiro, se for a
   última classe da empresa) e a linha da raiz no `mapa_ticker_cvm.csv`, se houver.
4. Acerte a quantidade em `carteiras/monitor-besst/README.md` e rode o §6. Não envie `painel.json`: a coleta refaz o arquivo.

Se o papel voltar à bolsa, apague a linha dele em `removidos` e siga o §5.5.

## 6. Como validar
```bash
python3 -m unittest tests/test_besst_universo.py -v
python3 -c 'import json, collections as c; p = json.load(open("dados/besst/universo.json", encoding="utf-8"))["papeis"]; print(len(p), "papéis de", len({x["ticker"][:4] for x in p}), "empresas:", dict(c.Counter(x["setor"] for x in p)))'
```
O teste confere: nenhum papel repetido, setor escrito certo, nome igual nas classes da mesma empresa, motivo e fonte em cada
saída, ninguém fora da lista sem registro, quem saiu fora dos outros arquivos, um registro de controle por empresa e a
quantidade citada nos READMEs.

Depois da coleta seguinte: `com_cotacao` em `painel.json` coerente com o esperado, e o aceite da qualidade financeira
continua passando.

## 7. Como publicar (commit)
```bash
git switch -c universo-AAAA-MM-DD
git add dados/besst/universo.json dados/besst/estatais.json dados/besst/situacoes_especiais.json dados/besst/mapa_ticker_cvm.csv carteiras/besst-cotacoes/conjuntos.json carteiras/monitor-besst/README.md manutencao/registro.md
git commit -m "Manutenção: universo — remove <tickers> (<motivo>, fonte: cadastro CVM <data>)"
git push -u origin HEAD
```
Abra o pull request: a verificação `testes-besst-universo.yml` roda o §6, recalcula o painel com a lista nova numa cópia e
testa as páginas. Depois de juntar, dispare **Atualizar Monitor BESST** (RB 06 §5.3): até lá as páginas mostram a lista
antiga, e as inclusões só ganham preço com a coleta.

## 8. Se a fonte mudar ou falhar
- FCA sem o código mas a empresa diz que negocia: confira o COTAHIST da B3 (página "Cotações históricas" do
  site da B3, não verificada nesta sessão; o arquivo anual traz `COTAHIST.AAAA.TXT`, layout verificado acima) e o RI.
- Cadastro/FCA fora do ar: use o RAD (FCA da empresa) e o ofício da B3; registre a fonte usada.
- Yahoo sem o código, mas B3 com negócios: **não remova**; é problema de fonte de preços (RB 06 §8).

## 9. Registro de execuções
Em `manutencao/registro.md`.

## 10. Riscos e cuidados
- Remover um papel apaga o histórico dele no `painel.json` (o bruto antigo continua no git). Registre o motivo.
- Uma classe nova com a mesma raiz herda controle (RB 01), mas **não** herda situação especial (RB 02 é por ticker).
- Mudança de ticker com troca de raiz quebra o mapa ticker→CVM se o FCA ainda não refletir o código novo (RB 05).
