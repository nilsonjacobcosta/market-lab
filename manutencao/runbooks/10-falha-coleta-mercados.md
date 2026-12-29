# RB 10 — Falha na coleta do painel Mercados e ciclos

> Material educativo. Nada aqui é recomendação de investimento. Não crie tokens nem credenciais.

**Última revisão deste runbook:** 2026-12-25 · **Responsável:** dono do repositório (ou IA em nova sessão)

## 1. Objetivo
Manter o `mercados.json` da branch `dados-mercados` atualizado, ou deixar a página avisando com clareza quando não estiver.

## 2. Quando fazer (gatilhos)
- Periódico: nos primeiros dias depois de ligar o painel, conferir a aba Actions → "Atualizar Mercados e ciclos"; depois, a cada semana.
- Por evento: workflow vermelho; faixa de aviso de coleta atrasada na página; muitas séries com a etiqueta "anterior".
- Sinal de atraso: a página mostra "ATENÇÃO: a última coleta tem N dias" (a partir de 5 dias).
- Falha geral (nenhuma série coletada) ou reprovação no aceite deixa o job vermelho e a publicação não roda; o arquivo publicado antes fica como está e a página avisa quando ele passa de 5 dias. Falha de algumas séries não deixa o job vermelho: elas saem com a etiqueta "anterior" (ver o aviso de 3 dias ou mais). Desde 24/12/2026, isso vale também para a série que responde com defeito (cortada, parada ou com valor fora da faixa).

## 3. Arquivos afetados
| Arquivo | Campos que mudam | Quem lê |
|---|---|---|
| `scripts/mercados/catalogo_series.json` | códigos das séries, `min_pontos`, `defasagem_max_dias`, `coletar` | coleta e aceite |
| `scripts/mercados/aceite.py` | regras de aceite | workflow |
| branch `dados-mercados`, arquivo `mercados.json` | publicado pelo workflow | `monitor/mercados/index.html` |

## 4. Fontes, em ordem de confiança
| Ordem | Fonte | Observação |
|---|---|---|
| 1 | BCB (SGS), Eurostat, BCE, Tesouro dos EUA, BLS, Federal Reserve Board, New York Fed, BEA, BIS, OCDE, Statistics Bureau of Japan | oficiais; ver a tabela de verificação em `monitor/mercados/README.md` |
| 2 | Yahoo Finance (endpoint chart) | não é oficial; pode bloquear o IP do Actions ou mudar sem aviso |

## 5. Passo a passo
1. Abra Actions → "Atualizar Mercados e ciclos" → última execução. Veja qual passo falhou: testes, coleta ou aceite.
2. Série "anterior" por defeito na resposta: leia o campo `motivo` do bloco no `mercados.json`. Causas comuns: poucos pontos (ajustar `min_pontos` só se a fonte realmente tem menos histórico), dado velho demais (conferir a fonte; ajustar `defasagem_max_dias` só com justificativa), "encolheu" (a fonte cortou o histórico, ou o catálogo mudou de propósito) e "conta com defeito" (uma das bases da série derivada mudou de unidade ou veio com erro: compare o valor novo com a fonte). A série fica assim até a fonte voltar ao normal ou alguém agir. Se o corte for de propósito (por exemplo, `inicio` mais tarde no catálogo), apague o bloco da série no `mercados.json` da branch `dados-mercados` antes de rodar a coleta: sem bloco anterior, não há com o que comparar. Nunca faça isso com `cripto_dominancia_btc` e `cripto_valor_total`: o histórico delas só existe ali.
   Aceite reprovado: leia a lista de erros no log. Como a coleta já isola a série com defeito, sobram os problemas gerais: menos de 60% das séries com dado (fonte fora do ar ou bloqueio) ou arquivo fora do formato.
3. Coleta com muitas séries "anterior": rode localmente `MERCADOS_SAIDA=/tmp/m.json python3 scripts/mercados/coletar_mercados.py` num computador com acesso às fontes e veja os avisos; ambientes de IA costumam receber 403.
4. Yahoo bloqueando o Actions (429 ou 403 nas 43 séries do Yahoo): aguardar e rodar de novo pelo botão "Run workflow"; se persistir, registrar e avaliar outra fonte (não contornar bloqueio).
5. Se uma série foi descontinuada ou mudou de código: corrigir o catálogo, atualizar o campo `verificado` com a data e a evidência, e rodar os testes.
6. Séries compostas de liquidez bancária (`liq_reservas_pib`, `liq_sofr_iorb`): o campo `motivo` do bloco no `mercados.json` diz qual componente falhou (ex.: "componente A191RC: ..."). Uma falha de qualquer componente mantém a série inteira como "anterior"; não há mistura de componente novo com antigo. "componente A191RC: ... último ponto há N dias, máximo 300" indica atraso de divulgação do PIB: confira o calendário do BEA antes de mudar `idade_maxima_dias`. O spread só ganha o dia na coleta das 23h10 UTC (o SOFR sai por volta das 8h de Nova York).
7. Séries do Japão. `infl_jp_12m` parada por mais de três meses: provável troca da base do índice (a cada cinco anos), que muda o código; procure o novo no [Statistics Dashboard](https://dashboard.e-stat.go.jp/en/). `juros_jp_boj` sem pontos novos: o BIS publica uma vez por semana, e o prazo é de 21 dias. Se houver feriado no Japão entre a decisão do Banco do Japão e o dia em que ela passa a valer, acrescente a data da decisão em `monitor/por-mercado/paineis.json` (`decisao_de`), como explica o README de lá.
8. Séries da China. `juros_cn_1a` "anterior" por "salto maior que 1,2": o BIS pode ter trocado o juro que acompanha, porque o banco central mudou de juro principal em 02/11/2026; leia a [documentação](https://www.bis.org/statistics/cbpol/cbpol_doc.pdf) e, se for isso, não aceite a emenda sem avisar na página. `infl_cn_12m` com "série sem valores": a OCDE pode ter mudado a chave ou o conjunto; procure no [Data Explorer](https://data-explorer.oecd.org/). `fx_usdcny` parada: a H.10 sai às segundas-feiras, e o prazo é de 21 dias.

## 6. Como validar
```bash
python3 -m unittest discover -s tests
python3 scripts/mercados/gerar_amostra.py
python3 scripts/mercados/aceite.py --amostra monitor/mercados/_amostra/mercados.json
```
Depois da publicação, abra a página e confira a data da coleta e a contagem de séries atualizadas.

## 7. Como publicar (commit)
```bash
git add scripts/mercados/catalogo_series.json scripts/mercados/aceite.py tests/test_mercados.py
git commit -m "Manutenção: coleta de Mercados — <resumo> (fonte: <documento>)"
git pull --rebase && git push
```
Acrescente a linha em `manutencao/registro.md` no mesmo commit.

## 8. Se a fonte mudar ou falhar
- Não reprovar o painel inteiro por uma série secundária: marque `coletar: false` no catálogo, registre o motivo em `observacao` e avise na página (a série sai como "sem dados").
- Se uma fonte oficial mudar o formato ou o endereço (o Federal Reserve Board encerra o Data Download Program em 2027; a coleta usa os XML das páginas das publicações), atualize `scripts/mercados/fontes.py` e o teste com uma amostra real da nova resposta.
- A branch `dados-mercados` cresce a cada commit (o arquivo tem cerca de 2 MB); se ficar pesada, faça o squash do histórico da branch de dados (ela não tem código).
