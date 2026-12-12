# Mercados e ciclos — conjunto "Liquidez bancária dos EUA"

Material educativo. Nada aqui é recomendação de investimento.

Data: 11/12/2026. Branch: `liquidez-bancaria`.

## Origem e etapas

1. **Proposta.** Três séries para separar liquidez técnica (o caixa dos bancos no Fed e o custo do dinheiro de um dia) de orientação monetária (juros):
   - reservas bancárias no Fed em % do PIB;
   - recompra reversa de um dia do Fed (ON RRP);
   - juro do dinheiro de um dia menos juro sobre reservas (SOFR − IORB).
2. **Juízes J1, J2 e J3 sobre a proposta.** Rodada 1 com 8 bloqueantes, corrigidos nas versões 2 e 3. Uma reconferência independente concluiu "Bloqueantes resolvidos".
3. **Decisões, com quatro especialistas independentes** (Mercados, Macro e dados, Didática e Engenharia):

| # | Decisão |
|---|---|
| D-L1 | Conjunto novo, logo depois de "Liquidez e moeda", que estava cheio (6 gráficos, 4 no Iniciante). Quatro gráficos: balanço do Fed (repetido, para comparação), reservas/PIB, ON RRP e spread. Iniciante: balanço do Fed e reservas/PIB. |
| D-L2 | Uso da facilidade de repo do Fed (SRF): adiado. As séries candidatas do FRED (`RPONTTLD`, `RPONTSYD`) se referem a operações temporárias e não citam a facilidade. |
| D-L3 | Spread desde 03/04/2018, para incluir setembro de 2019. |
| D-L4 | Contagem de fins de mês com spread de +10 pb ou mais. O limite é um parâmetro do catálogo e o texto diz que o critério é do painel. |
| D-L5 | Sem API do FRED com chave: a regra do projeto proíbe criar credenciais. |
| D-L6 | Spread diário; ON RRP semanal com o último dia útil de cada mês. Com redução semanal, o pico de terça-feira 17/09/2019 sumiria. |
| D-L7 | Derivadas atuais sem mudança. As séries novas entram como fonte composta, atômica por construção. |
| D-L8 | Na construção: o "Como ler" das reservas/PIB ficou com um exemplo fixo ("Um valor de 9% quer dizer…") em vez da frase gerada a cada coleta prevista na v3. Motivo (parecer de Didática): frase e linha nunca divergem. O trimestre do PIB usado no último ponto vem da coleta (`pib_trimestre_usado`) e aparece na nota do gráfico. |

## Gabarito para a conferência de 3 pontos

Valores lidos dos CSVs do FRED entre 09 e 11/12/2026 e reconferidos por juiz independente. A conferência formal é feita depois da primeira coleta real; para reservas/PIB, aceita-se diferença de até ±0,05 ponto percentual por revisão do PIB.

| Série | Primeiro | Controle | Último |
|---|---|---|---|
| Reservas/PIB | 18/12/2002: 0,08% | 18/09/2019: 6,42%; 29/10/2025: 9,05% | 09/12/2026: 9,05% (PIB do 3º tri de 2026, versão de 25/11/2026) |
| SOFR − IORB | 03/04/2018: +8 pb (SOFR 1,83 − IOER 1,75) | 17/09/2019: +315 pb (5,25 − 2,10) | 09/12/2026: +1 pb (3,91 − 3,90) |
| ON RRP | 23/09/2013: US$ 11,809 bi (dado diário) | 30/12/2022: US$ 2.553,716 bi | 10/12/2026: US$ 2,645 bi |

No painel, o ON RRP é semanal. O ponto de 23/09/2013 (segunda-feira) não aparece no gráfico; o primeiro ponto exibido é o de 27/09/2013.

## Fontes

- FRED, séries `WRESBAL`, `GDP`, `SOFR`, `IOER`, `IORB` e `RRPONTSYD`.
- NY Fed, "Statement Regarding Overnight Fixed-Rate Reverse Repurchase Agreement Operational Exercise", 20/09/2013: https://www.newyorkfed.org/markets/opolicy/operating_policy_130920
- Federal Reserve, nota de implementação de 16/12/2015 (ON RRP como instrumento desde 17/12/2015): https://www.federalreserve.gov/newsevents/pressreleases/20151216a1.htm
- Federal Reserve, FEDS Notes, "What Happened in Money Markets in September 2019?", 27/02/2020: https://www.federalreserve.gov/econres/notes/feds-notes/what-happened-in-money-markets-in-september-2019-20200227.html
- NY Fed, The Teller Window, 13/04/2026: https://tellerwindow.newyorkfed.org/?p=4768
- NY Fed, página de referência do SOFR: https://www.newyorkfed.org/markets/reference-rates/sofr

## Pareceres dos juízes sobre o código (PR #40)

Cada juiz avaliou de forma independente, sem participar da construção. Commit avaliado: 59cbd9a.

| Juiz | Nota | Veredito | Bloqueantes | Situação |
|---|---|---|---|---|
| J1 dados e fontes | 7,0 | Reprovado | 2 | Corrigidos em 2b1f8ac; resolvidos na reconferência |
| J2 regulatório e comunicação | 7,0 | Reprovado | 4 | Corrigidos em 2b1f8ac; resolvidos na reconferência |
| J3 engenharia e operabilidade | 8,0 | Aprovado com ressalvas | 0 | Ressalva prioritária R1 tratada (resíduo corrigido no commit seguinte) |

**Bloqueantes e correções**
- **J1-1.** O trimestre do PIB usado não aparecia. Agora o bloco grava `pib_trimestre_usado` e a nota do gráfico o exibe. O "Como ler" fixo virou a decisão D-L8.
- **J1-2.** Afirmações sem fonte visível. As notas do conjunto ganharam links para a nota do Fed de 27/02/2020, o Teller Window de 13/04/2026 e a série IORB, e a referência passou a ser a taxa efetiva dos fed funds.
- **J2-1.** O período de redução do balanço estava em aberto. Foi datado nos dois cartões, conferido no FOMC: outubro de 2017 a julho de 2019 e junho de 2022 a novembro de 2025.
- **J2-2.** O "não diz" não tinha data e atribuía o texto a quem não o escreveu. Agora diz "Em 13/04/2026, um texto do Fed de Nova York…".
- **J2-3.** O "não diz" e a nota tinham jargão no Iniciante. Os termos foram explicados, e o que é do modo Avançado foi marcado como tal.
- **J2-4.** O README dizia "Doze conjuntos", mas a lista tinha 11 itens. O item 8 foi incluído, e a contagem de "Risco e crédito" foi corrigida para 6.
- **J3-R1.** Um componente incompleto, parado ou encolhido mais de 5% em relação ao bloco anterior agora leva a série composta a "anterior", em vez de reprovar a publicação inteira. Há testes para os três casos.

**Reconferência independente (commit 2b1f8ac): "Bloqueantes resolvidos".**
- O revisor conferiu na fonte as datas do FOMC (20/09/2017, 31/07/2019, 04/05/2022 e 29/10/2025), o Teller Window (repo acima da EFFR) e a troca de IOER e IORR pelo IORB em 29/07/2021.
- Ele achou três resíduos não bloqueantes, corrigidos depois pelo coordenador sem nova rodada:
  - o encolhimento acima de 5% não era conferido na coleta;
  - o IOER era citado no "não diz" visível no Iniciante;
  - "taxa média" foi trocada por "taxa efetiva".

**Limites desta rodada**
- Nesta rodada, os valores do FRED não foram relidos na fonte: o acesso foi negado ao juiz J1 e o FRED recusa a nuvem. Eles tinham sido conferidos na avaliação da proposta.
- A coleta real ainda não rodou. A conferência formal de 3 pontos (gabarito acima) fica para a primeira coleta depois do merge.

## Primeira coleta real e confirmação dos parâmetros (12/12/2026)

- **Coleta:** feita depois do merge (squash 380e5af), por disparo manual. Resultado: 54 de 55 séries "ok", aceite aprovado, dados em `dados-mercados` (40e59a2).
- **Conferência de 3 pontos:** todos conferem com o gabarito acima.
  - Reservas/PIB: 0,08162%, 6,419%, 9,052% e 9,052%.
  - Spread: +8, +315 e +1 pb.
  - ON RRP: 16,62 em 27/09/2013 e 2.554 em 30/12/2022.
- **`min_pontos` mantidos** (decisão do dono, 11/12/2026). As séries reais têm 1.252, 2.170 e 778 pontos, acima dos mínimos de 1.200, 2.000 e 650. A regra de encolhimento de 5% já barra coletas incompletas.
- **Limite de +10 pb mantido** (decisão do dono, 11/12/2026).
  - Na primeira coleta, 16 dos 104 fins de mês (de 04/2018 a 11/2026) ficaram em +10 pb ou mais. São 12 entre 06/2018 e 11/2019 e 4 entre 10/2025 e 11/2026; nenhum entre 2020 e 09/2025.
  - Para comparação: com 0 pb seriam 44 meses; com +5 pb, 25; com +20 pb, 9; com +30 pb, 4.
  - O limite foi definido antes da coleta e não foi trocado depois de ver o resultado. Uma revisão futura precisa de motivo documentado.
