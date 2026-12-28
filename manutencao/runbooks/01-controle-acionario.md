# RB 01 — Controle acionário (`dados/besst/estatais.json`)

**Última revisão deste runbook:** 2026-12-28 · **Responsável:** Nilson (dono)

## 1. Objetivo
Manter correta, com fonte, a classificação de quem controla cada empresa do universo (estatal federal, estadual,
estrangeira, participação estatal relevante ou privada). Ela alimenta a coluna "Controle", o filtro "Só estatais" e o
texto da ficha. Classificação errada engana o iniciante sobre risco político de dividendos.

## 2. Quando fazer (gatilhos)
- **Revisão completa:** no máximo a cada **60 dias** (última: 28/12/2026 → limite **26/02/2027**; fazer até 15/02/2027).
- **Conferência rápida:** todo mês (roteiro do §5.2).
- **Por evento:** privatização, venda de controle, OPA por alienação de controle, oferta secundária do governo,
  acordo de acionistas novo, incorporação, entrada de papel novo no universo (RB 03).
- **Sinal de atraso:** `"atualizado"` de `estatais.json` com mais de 60 dias.
  **Planejado (ainda não existe):** aviso automático na página quando a revisão passar de 60 dias.

## 3. Arquivos afetados
| Arquivo | Campos | Quem lê |
|---|---|---|
| `dados/besst/estatais.json` | raiz: `atualizado` (AAAA-MM-DD); em `empresas[]`: `tickers`, `nome`, `setor`, `categoria`, `controlador`, `nota`, `fonte`, `confianca` | `scripts/besst_painel.py` (função `calcular`) grava em `painel.json` os campos `controle`, `controlador`, `controle_nota`, `controle_fonte`; o Quadro do BESST lê `atualizado` |
| `carteiras/monitor-besst/index.html` | a data no cartão "Quem manda na empresa" | página |
| `dados/besst/painel.json` | regenerado | páginas |

Como o script casa ticker e empresa: primeiro pelo ticker exato em `tickers`; se não achar, pela **raiz de 4 letras**
(ex.: `AXIA7` herda o registro de `AXIA3/AXIA6`). Logo, uma classe nova da mesma empresa herda a classificação sozinha;
uma empresa com raiz nova precisa de registro novo.

Valores aceitos: `categoria` ∈ {`estatal_federal`, `estatal_estadual`, `estatal_estrangeira`,
`participacao_estatal_relevante`, `privada`}; `confianca` ∈ {`alta`, `media`, `baixa`}.

### Critérios de classificação (convenção do painel)
| Categoria | Regra | Exemplos atuais |
|---|---|---|
| `estatal_federal` | União controla, direta ou indiretamente (BB, Caixa) | BBAS3, BBSE3, CXSE3, BNBR3, BAZA3, TELB3/4 |
| `estatal_estadual` | Estado ou DF controla | BRSR, BSLI (DF), CEBR (DF), CMIG, SAPR, CASN, CLSC, BGIP, BPAR, BEES, GPAR |
| `estatal_estrangeira` | Controlador final é Estado estrangeiro ou empresa controlada por ele | CPFE3 e EEEL (State Grid), GEPA (China Three Gorges), ISAE (ISA/Ecopetrol), TIMS3 (Telecom Italia/Poste Italiane), ABCB4 (Banco Central da Líbia); COCE, CBEE e ELPL (Enel) por critério discutível (§10) |
| `participacao_estatal_relevante` | Sem controle estatal, mas ente público brasileiro com 10% ou mais do capital ou com ação de classe especial (golden share) | AXIA3/6, CPLE3, SBSP3, CSMG3, IGSN3 |
| `privada` | Demais, inclusive quando um Estado estrangeiro é sócio sem controlar (França na Engie, Espanha na Telefónica) | ITUB, BBDC, SANB, EGIE, VIVT … |

Casos que a tabela não resolve:
- **Controle compartilhado entre entes públicos:** use o controlador brasileiro e diga isso na `nota` (Taesa: Cemig e ISA).
- **Quem conta como ente público:** BNDES, BNDESPar, Finep e Caixa contam como União. Fundo de previdência de servidores
  ou de empregados de estatal (Previ, Fachesf) e fundo de pensão estrangeiro (CPP) não contam.
- **Ninguém marcado como controlador:** escreva "Sem controlador" e diga quem são os maiores. Se alguém tem mais de 50%
  sem a marca (Iguá), dê os nomes e diga que nenhum aparece como controlador.
- **Registro cancelado na CVM:** mantenha a classificação do último formulário, diga na `nota` quando foi cancelado e
  acione o RB 03 para tirar o papel do universo.

`confianca`: **alta** = documento entregue à CVM há no máximo 12 meses; **media** = documento mais antigo, número que o
próprio documento já não reflete (BRB: aumento de capital depois da data-base) ou categoria que depende de interpretação
(Enel); **baixa** = o documento não prova o controle, e a `nota` diz o que falta.

### Como escrever
- `controlador`: o nome de quem manda, sem ponto final (a página acrescenta). "Fundadores" ou "acionistas privados" não serve.
- `nota`: o que o documento mostra, com percentuais de duas casas, e no fim o documento: "Dados do Formulário de
  Referência 2026 (versão 9), enviado à CVM em 18/11/2026." Ela aparece inteira na ficha: nada de sigla interna, caminho
  de arquivo, número de runbook, nome de portal ou recado para quem mantém os dados.
- `fonte`: o documento, e não uma página genérica:
  `https://www.rad.cvm.gov.br/ENET/frmGerenciaPaginaFRE.aspx?NumeroSequencialDocumento=<nº>&CodigoTipoInstituicao=1`.

## 4. Fontes, em ordem de confiança
| Ordem | Fonte | URL | O que procurar |
|---|---|---|---|
| 1a | **CVM — Formulário de Referência (FRE), posição acionária** (semanal) | https://dados.cvm.gov.br/dataset/cia_aberta-doc-fre → `https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/FRE/DADOS/fre_cia_aberta_AAAA.zip`, CSV `fre_cia_aberta_posicao_acionaria_AAAA.csv` — **verificada 28/12/2026** | a cadeia inteira, até o controlador final: % das ON, % do total, marca de controlador, acordo de acionistas. Só a versão mais nova de cada ano traz os acionistas |
| 1b | **CVM — Formulário Cadastral (FCA)** (semanal) | `https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/FCA/DADOS/fca_cia_aberta_AAAA.zip`, CSV `fca_cia_aberta_geral_AAAA.csv` — **verificada 28/12/2026** | `Especie_Controle_Acionario` e a data em que mudou (Eletrobras: 17/06/2022) |
| 1c | **CVM — Cadastro de companhias abertas** (diário) | https://dados.cvm.gov.br/dataset/cia_aberta-cad → `https://dados.cvm.gov.br/dados/CIA_ABERTA/CAD/DADOS/cad_cia_aberta.csv` — **verificada 28/12/2026** | `SIT`, `SIT_EMISSOR`, `DT_CANCEL`, `MOTIVO_CANCEL`. O `CONTROLE_ACIONARIO` daqui fica velho: em 28/12/2026 ainda dizia "ESTATAL" para Axia, Sabesp, Copasa, EMAE e CEEE-D |
| 1d | **CVM — IPE** (fatos relevantes, estatutos, acordos; semanal) | https://dados.cvm.gov.br/dataset/cia_aberta-doc-ipe — **verificada 28/12/2026** | venda de controle, privatização, golden share, limite de voto |
| 1e | **CVM — Valores mobiliários negociados e detidos (VLMO)** (semanal) | `https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/VLMO/DADOS/vlmo_cia_aberta_AAAA.zip` — **verificada 28/12/2026** | posição mensal do controlador: mostra se algo mudou depois do formulário |
| 1f | **CVM — RAD / Empresas.NET** (documento original) | `www.rad.cvm.gov.br` | o documento para ler e citar. Recusa muitos pedidos automáticos (403): abra no navegador |
| 2 | **RI da empresa** | site de RI | composição acionária **com data**; reforço da CVM |
| 3 | Imprensa reconhecida | Valor, Estadão, Folha, Reuters… | aviso de que algo mudou; a prova é o documento |

Portal de investimento, Wikipedia e a página genérica de empresas listadas da B3 não provam controle e não entram como `fonte`.

## 5. Passo a passo

### 5.1 Consulta de uma empresa no cadastro da CVM (pelo CNPJ)
Rode na raiz do repositório (`python3 -I`), trocando o CNPJ:
```python
import csv, io, re, urllib.request
URL = "https://dados.cvm.gov.br/dados/CIA_ABERTA/CAD/DADOS/cad_cia_aberta.csv"
txt = urllib.request.urlopen(URL, timeout=300).read().decode("latin-1")
ALVO = "00000000000191"  # CNPJ só com dígitos (exemplo: Banco do Brasil)
for r in csv.DictReader(io.StringIO(txt), delimiter=";"):
    if re.sub(r"\D", "", r["CNPJ_CIA"]) == ALVO:
        print({k: r[k] for k in ("DENOM_SOCIAL", "CD_CVM", "SIT", "SIT_EMISSOR", "CONTROLE_ACIONARIO",
                                 "CATEG_REG", "DT_CANCEL", "MOTIVO_CANCEL")})
```
Não sabe o CNPJ? Descubra pelo ticker no FCA (snippet do RB 03 §5.1) ou na página da empresa na B3.

### 5.2 Conferência do universo inteiro (mensal, e no começo da revisão completa)
Salve como `/tmp/conferir_controle.py` (fora do repositório) e rode `python3 -I /tmp/conferir_controle.py` na raiz do repo.
Leva segundos. Só **lista** o que pede atenção; não altera nada.
```python
import collections, csv, datetime, io, json, re, urllib.error, urllib.request, zipfile
CVM = "https://dados.cvm.gov.br/dados/CIA_ABERTA"
dig = lambda s: re.sub(r"\D", "", s or "")
num = lambda s: round(float((s or "0").replace(",", ".")), 2)
def linhas(dados):
    return csv.DictReader(io.StringIO(dados.decode("latin-1")), delimiter=";")
def baixar(caminho):
    return urllib.request.urlopen(f"{CVM}/{caminho}", timeout=300).read()

form, diretos, especie = {}, collections.defaultdict(dict), {}
for ano in range(datetime.date.today().year, 2022, -1):      # 2023: o formulário mais antigo citado hoje
    try:
        fre = zipfile.ZipFile(io.BytesIO(baixar(f"DOC/FRE/DADOS/fre_cia_aberta_{ano}.zip")))
        fca = zipfile.ZipFile(io.BytesIO(baixar(f"DOC/FCA/DADOS/fca_cia_aberta_{ano}.zip")))
    except urllib.error.HTTPError:                           # em janeiro, o arquivo do ano pode não existir ainda
        continue
    for r in linhas(fre.read(f"fre_cia_aberta_{ano}.csv")):
        form[r["ID_DOC"]] = (dig(r["CNPJ_CIA"]), (r["DT_REFER"], int(r["VERSAO"])), r["DT_RECEB"])
    for r in linhas(fre.read(f"fre_cia_aberta_posicao_acionaria_{ano}.csv")):
        if not r["ID_Acionista_Relacionado"]:                # vazio: acionista direto; preenchido: sócio de um acionista
            diretos[r["ID_Documento"]][r["Acionista"].strip().upper()] = (num(r["Percentual_Acao_Ordinaria_Circulacao"]),
                num(r["Percentual_Total_Acoes_Circulacao"]), r["Acionista_Controlador"])
    declarado = {dig(r["CNPJ_Companhia"]): (r["Especie_Controle_Acionario"], r["Data_Especie_Controle_Acionario"])
                 for r in sorted(linhas(fca.read(f"fca_cia_aberta_geral_{ano}.csv")), key=lambda r: int(r["Versao"]))}
    especie = {**declarado, **especie}                       # vale o ano mais novo
ultimo, cadastro = {}, {}
for doc, (cnpj, versao, recebido) in form.items():
    ultimo[cnpj] = max(ultimo.get(cnpj, (("", 0),)), (versao, doc, recebido))
for r in linhas(baixar("CAD/DADOS/cad_cia_aberta.csv")):
    if dig(r["CNPJ_CIA"]) not in cadastro or r["SIT"] == "ATIVO":
        cadastro[dig(r["CNPJ_CIA"])] = r

for e in json.load(open("dados/besst/estatais.json", encoding="utf-8"))["empresas"]:
    citado, avisos = re.search(r"NumeroSequencialDocumento=(\d+)", e["fonte"])[1], []
    cnpj = form[citado][0]
    (referencia, versao), doc, recebido = ultimo[cnpj]
    if cadastro[cnpj]["SIT"] != "ATIVO":
        avisos.append(f'registro na CVM: {cadastro[cnpj]["SIT"]} {cadastro[cnpj]["DT_CANCEL"]}')
    if especie[cnpj][0].startswith("Estatal") != (e["categoria"] in ("estatal_federal", "estatal_estadual")):
        avisos.append(f"a empresa se declara: {especie[cnpj]}")
    if doc != citado:
        avisos.append(f"formulário novo: {referencia[:4]}, versão {versao}, recebido em {recebido}, documento {doc}")
        avisos += [f"   {nome}: {on}% das ON, {total}% do total{', controlador' if marcado == 'S' else ''}"
                   for nome, (on, total, marcado) in diretos[doc].items() if max(on, total) >= 5 or marcado == "S"]
    if avisos:
        print("\n   ".join([f'{e["tickers"][0]} | {e["nome"]} | {e["categoria"]}', *avisos]))
```
Leitura do resultado:
- **registro na CVM: CANCELADA ou SUSPENSO** → a `nota` diz desde quando? Cancelada: RB 03. Suspensa: RB 02.
- **a empresa se declara** … → a espécie de controle do formulário cadastral não combina com a categoria. Em 28/12/2026
  sobraram duas, com motivo: Taesa (controle compartilhado; ela se declara privada) e Copasa (o cadastral é de antes da
  privatização de junho). Valores do campo: Estatal, Estatal Holding, Privado, Privado Holding, Estrangeiro, Estrangeiro
  Holding. É **autodeclarado** e não separa estatal estrangeira nem participação relevante: serve de indício.
- **formulário novo** → compare os percentuais com a `nota`. A lista traz só os acionistas diretos: para ver se mudou
  alguém mais acima (foi assim com a TIM), rode o §5.3.

### 5.3 Cadeia de controle de uma empresa (prova do controle)
```python
import collections, csv, io, re, urllib.request, zipfile
ALVO, ANO = "02421421000111", 2026         # CNPJ só com dígitos (exemplo: TIM) e ano do formulário
u = f"https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/FRE/DADOS/fre_cia_aberta_{ANO}.zip"
z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(u, timeout=300).read()))
with z.open(f"fre_cia_aberta_posicao_acionaria_{ANO}.csv") as f:
    todas = [r for r in csv.DictReader(io.TextIOWrapper(f, encoding="latin-1"), delimiter=";")
             if re.sub(r"\D", "", r["CNPJ_Companhia"]) == ALVO]
if not todas:
    raise SystemExit(f"sem formulário em {ANO}: tente {ANO - 1}")
versao = max(int(r["Versao"]) for r in todas)
socios = collections.defaultdict(list)
for r in todas:
    if int(r["Versao"]) == versao:
        socios[r["ID_Acionista_Relacionado"]].append(r)
def mostra(de_quem, nivel, vistos):
    for r in sorted(socios[de_quem], key=lambda r: -float(r["Percentual_Total_Acoes_Circulacao"] or 0)):
        if max(float(r["Percentual_Acao_Ordinaria_Circulacao"] or 0), float(r["Percentual_Total_Acoes_Circulacao"] or 0)) < 5:
            continue
        print("    " * nivel + ("* " if r["Acionista_Controlador"] == "S" else "- ") + r["Acionista"],
              "| ON", r["Percentual_Acao_Ordinaria_Circulacao"], "| total", r["Percentual_Total_Acoes_Circulacao"],
              "| acordo", r["Participante_Acordo_Acionistas"], "|", r["Data_Ultima_Alteracao"])
        if r["ID_Acionista"] not in vistos:
            mostra(r["ID_Acionista"], nivel + 1, vistos | {r["ID_Acionista"]})
print("versão", versao, "| documento", socios[""][0]["ID_Documento"])
mostra("", 0, frozenset())
```
`*` marca quem a empresa aponta como controlador. O formulário é entregue até 31/05 e reapresentado a cada mudança: sem o do
ano, use o do ano anterior.

Como ler:
- **ON manda, total recebe.** O Estado de Minas controla a Cemig com 17% do total, porque tem 51% das ON.
- **Some os sócios ligados por acordo** (Porto, Orizon, Brisanet) e diga quantos são.
- **Confira a conta:** quantidade de ações ÷ total. Se o formulário se contradiz, não publique o número: no do BTG, a fatia
  de André Esteves na mesma empresa aparece como 61,55% e como 51,20%.
- **Depois da data do formulário**, procure fato relevante no IPE e compare com a posição mensal (VLMO).

### 5.4 Revisão completa (a cada 60 dias)
1. `git pull`.
2. Rode o §5.2 e anote o que apareceu.
3. Para cada aviso, e para todo registro com `confianca` ≠ `alta`, rode o §5.3 e decida a categoria pela tabela do §3,
   priorizando os papéis **com cotação** e as estatais.
4. Edite o registro: `categoria`, `controlador`, `nota`, `fonte`, `confianca` (§3, "Como escrever"). Mudança de `categoria`
   muda filtro e texto do site: liste no PR com o documento, para o dono decidir.
5. Atualize `"atualizado": "AAAA-MM-DD"` só quando o conjunto inteiro tiver sido revisto. Em revisão por etapas ou correção
   pontual, diga em `registro.md` quais empresas foram vistas e **não** mude a data.
6. Com a data nova, mude também o cartão "Quem manda na empresa" do Monitor, o §2 deste runbook e o `calendario.md`
   (o teste do §6 confere os três).
7. Papel novo de raiz nova → acrescente um objeto novo em `empresas`.

### 5.5 Correção por evento (ex.: privatização)
Mesmo fluxo, só para a empresa afetada: documento do evento (fato relevante no IPE/RAD) + posição acionária
atualizada. Se o evento for OPA/fechamento, faça também o RB 02.

## 6. Como validar
```bash
python3 -m unittest tests/test_besst_controle.py -v
```
O teste confere: todo papel do universo tem um registro só; `fonte` é documento da CVM; a `nota` termina com o documento e a
data; `alta` só com documento de até 12 meses; nada de jargão; categoria e texto combinam; as datas da revisão são iguais em
todo lugar. Ele não sabe se o número está certo: para isso, §5.2 e §5.3.

Depois da publicação, na página: o filtro "Só estatais (qualquer esfera)" e a ficha do papel alterado mostram o controlador novo.

## 7. Como publicar (commit)
Caminho simples (recomendado): commit só do `estatais.json`; a rotina diária recalcula o `painel.json` no fim do dia.
```bash
git add dados/besst/estatais.json manutencao/registro.md
git commit -m "Manutenção: controle acionário — <empresa>: <de> → <para> (fonte: FRE/fato relevante <data>)"
git pull --rebase && git push
```
Numa revisão completa, a data nova aparece na hora, e os textos das fichas só mudam na coleta seguinte. Para não ficarem
desencontrados, inicie à mão a rotina "Atualizar Monitor BESST" (Actions → Run workflow) logo depois de juntar.
Caminho urgente (página atualizada já): depois de editar, rode `python3 scripts/besst_painel.py` (sem `--coletar`:
não usa internet, recalcula a partir de `dados/besst/brutos/ultimo.json`) e inclua `dados/besst/painel.json` no commit.
**Atenção:** o recálculo local regrava `gerado_em`, `coletado_em_utc` e `fase` com a hora atual, e o selo passa a
dizer "atualizado dd/mm às hh:mm" com os preços da última coleta. Use-o só depois das 18h20 e de uma coleta de fechamento
(confira `fase: "fechamento"` em `painel.json` antes); se não for publicar o painel, desfaça com
`git restore dados/besst/painel.json`.

## 8. Se a fonte mudar ou falhar
- **Dados abertos da CVM fora do ar ou com outro endereço:** procure o conjunto em https://dados.cvm.gov.br (busca
  "cia_aberta"). Se mudar o nome de coluna, confira o dicionário na pasta `META` do conjunto e ajuste os roteiros.
- **RAD recusa o documento (403):** os números vêm dos dados abertos, com o mesmo número de documento. Para ler cláusula de
  estatuto ou acordo, abra no navegador. Uma tentativa por documento: insistir ou disfarçar o acesso não é opção.
- **Empresa sem formulário recente** (cancelada, inadimplente, em crise): use o último, diga a data e marque `media`.
- **CVM bloqueada no seu ambiente** (ex.: proxy de IA retorna 403): libere `dados.cvm.gov.br` nas configurações do ambiente
  ou rode os roteiros no computador do dono. Sem isso, não suba `confianca` nem mude `atualizado`.

## 9. Registro de execuções
Em `manutencao/registro.md`.

## 10. Riscos e cuidados
**Classificações que dependem de critério** (o dono decide; hoje estão assim):
| Empresa | O que o documento mostra | Classificação atual |
|---|---|---|
| Enel (COCE, CBEE, ELPL) | O Ministério da Economia da Itália tem 23,59% da Enel S.p.A. e **não** aparece como controlador | `estatal_estrangeira`, `media`, com o critério escrito na `nota` |
| Taesa | Cemig e ISA mandam juntas; a empresa se declara privada | `estatal_estadual` |
| Engie Brasil (EGIE) | A França tem 23,64% da Engie S.A. e não aparece como controladora | `privada` |
| Telefônica (VIVT) | A estatal espanhola SEPI tem 10,00% da Telefónica | `privada` |
| Iguá (IGSN) | A BNDESPar tem 10,93%, por acordo de acionistas | `participacao_estatal_relevante` desde 28/12/2026 |
| Serena (SRNA, MEGA, OMGE) | O fundo NY, da Warrington (Singapura), tem 43,69%. A ligação da Warrington com o fundo soberano GIC só apareceu na imprensa | `privada` |

**Cuidados:**
- Holding × controlada: classifique pelo **controlador final** e diga na `nota` quem é o controlador direto.
- Percentual público muda com oferta de ações: Copel, Axia, Sabesp e Copasa primeiro.
- Estatuto muda sem mudar a composição: limite de voto e golden share se conferem no estatuto. O da Axia de setembro de 2026
  ainda não foi lido (a CVM recusou); a `nota` cita o de abril.
- A rotina mensal automática é **planejada**: quando existir, ela **só abre issue** com divergências; a classificação
  continua sendo decisão manual (nunca alterar `estatais.json` automaticamente).

## Lições
**1ª execução (03/11/2026):** as nove lições daquela rodada já estão nas seções acima.

**2ª execução (28/12/2026):**
- Um arquivo só, o de posição acionária do formulário, resolveu as 84 empresas. As 45 fontes genéricas que restavam eram
  falta de acesso à CVM, não falta de documento.
- "Controle privado" escondia mudança de dono: Alfa era do Banco Safra desde 2023, a Renova tinha outro controlador, e a
  recuperação judicial dela, citada na nota, tinha acabado em fevereiro de 2025. Exija um nome.
- Seis empresas do universo tinham registro cancelado na CVM, quatro delas desde 2024 (saíram da lista no mesmo dia, RB 03). O cadastro entra no roteiro mensal por isso.
- Código velho não acha a empresa: MEGA3 é a Serena, OMGE3 é a Serena Geração, BRIT3 é a Brisanet Serviços. O número do
  documento na `fonte` leva ao CNPJ certo.
