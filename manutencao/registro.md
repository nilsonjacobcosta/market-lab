# Registro de manutenção — Monitor BESST

Uma linha por execução de manutenção (manual ou incidente da rotina automática). Mais recente **embaixo**.
Horários em Brasília (UTC−3); entre parênteses, UTC quando vier dos logs do GitHub.

Formato: `Data hora | Quem | Runbook / tarefa | O que mudou | Fonte / evidência | Commit`

## Reconstituição de 02–03/11/2026
Reconstituído em 03/11/2026 a partir de `git log`, `gh run list` e dos documentos em `docs/monitor-besst/`.
"Sessão" = trabalho do Nilson com assistente de IA (commits com co-autoria); "bot" = `market-lab bot` (GitHub Actions).

| Data hora | Quem | Runbook / tarefa | O que mudou | Fonte / evidência | Commit |
|---|---|---|---|---|---|
| 02/11 17:26–18:24 | Nilson / sessão | — (fora do BESST) | Criação do repositório, página inicial, Rali do Midterm, Termômetro macro | git log | c80590a, 2aaf890, ff3a8b4, dd6fb6d |
| 02/11 22:03 | sessão | RB 03, RB 01 (carga inicial) | `universo.json` com 144 papéis; `estatais.json` com 85 registros (controle acionário revisado manualmente, `atualizado: 2026-11-02`); `monitor-besst.yml`; 1º `painel.json` | fontes registro a registro no próprio `estatais.json` (51 citam a página genérica da B3) | 0e58066 |
| 02/11 22:03 (01:03) | sessão | RB 06 (disparo manual) | 1ª coleta automática via `workflow_dispatch` | gh run list | 7ff7670 |
| 02/11 22:40 | sessão | RB 02 (carga inicial) | `situacoes_especiais.json` criado com 8 casos (AMBP3, OIBR3/4, LIGT3, BSLI3/4, DESK3, EMAE3/4, NEOE3, SRNA3), `atualizado: 2026-11-02`; script v2 com alertas e teto robusto | `docs/monitor-besst/qualidade-dados.md` | f0bd24e |
| 02/11 22:41 (01:41) | sessão | RB 06 (disparo manual) | Coleta para publicar a v2 | gh run list | f6868fd |
| 02/11 22:55–22:57 | sessão / bot | RB 07 (criação do teste) | `fase2-teste.yml` criado e rodado (1ª rodada com dados reais da CVM) | `docs/monitor-besst/parecer-teste-fase2.md` | 6e4273c, e7faea8 |
| 02/11 23:06–23:22 | sessão / bot | RB 07 | 11 correções dos juízes; diagnóstico de mapeamento por nome; 4 execuções do teste (02:16, 02:18, 02:20, 02:22 UTC) | `parecer-teste-fase2.md`, `fase2_teste/diagnostico_mapa.json` | 561364c, 1d40f6b, c438090, 1c2ec4f, 9db7157, a8a4b43, ddc000b |
| 02/11 23:19 | sessão | RB 05 (carga inicial) | `mapa_ticker_cvm.csv` criado com 3 exceções: BPAC→22616, EQPA→18309, BRIT→27693 | observações no próprio CSV; cadastro CVM | 69759ad |
| 02/11 23:21 | sessão | RB 07 | FCF yield retirado (escala de ações inconsistente no `composicao_capital`) | `parecer-teste-fase2-rodada2.md` | af1ad99 |
| 03/11 06:46–06:54 | sessão / bot | RB 07 | 3ª rodada (trava de dado antigo, nota com métrica descartada, LTM coerente, alerta de não recorrente, ROE médio, testes unitários); 2 execuções do teste (09:51 e 09:53 UTC) | `parecer-teste-fase2-rodada3.md` | b59d3d9, ec179c2, 7273c7b, 554429a, b7148a4, 9dcde7f |
| 03/11 07:00–07:06 | sessão / bot | RB 07 | Aprovação "com ressalvas, beta"; integração na página; `fundamentos-besst.yml` criado; 1ª publicação de `fundamentos.json` (dispatch 10:05 UTC), aceite limpo | `parecer-integracao-beta.md` | a5a4cb5, c76215a, 253bde2 |
| 03/11 07:07–07:13 | sessão | — | Ficha de qualidade responsiva e ajustes dos juízes | git log | cb8f6d2, b19999a |
| 03/11 15:01 (18:01) | bot | RB 07 | Rotina agendada de qualidade rodou com **7h18 de atraso**; aceite limpo (mapeados 100%, ≤15 meses 96,9%, com nota 88,1%, payout 93,9%); só `gerado_em` mudou (nenhum ITR 3T26 novo) | `primeiro-pregao-dados.md` §4 | 5453fc9 |
| 03/11 17:06 (20:06) | bot | RB 06 (incidente) | Coleta agendada rodou **1 vez das 9 previstas**; preços intradiários (~16h50) publicados como "fechamento" | `primeiro-pregao-dados.md` §1–2; `parecer-primeiro-pregao.md` | f25f663 |
| 03/11 18:36–18:37 | sessão | RB 06 | P0 dos juízes: faixa de aviso de instabilidade, horários redundantes de coleta, grupos de concorrência separados (`monitor-besst-precos` / `monitor-besst-fundamentos`), `git pull --rebase` | `parecer-primeiro-pregao.md` §3 | 85b86ef, b586584 |
| 03/11 18:36 (21:36) | sessão | RB 06 (disparo manual) | Execução **falhou** no push: `! [rejected] main -> main (fetch first)` (corrida com commit simultâneo) | log da execução 41723313622 | — |
| 03/11 18:45 (21:45) | sessão / bot | RB 06 (disparo manual) | Nova execução ok: fechamento de 03/11 publicado | gh run list | e739b87 |
| 03/11 18:48 | sessão | — | Relatórios de dados/UX e parecer dos juízes do 1º pregão versionados | `docs/monitor-besst/` | 8c214b0 |
| 03/11 19:04 | sessão | RB 04, RB 06, RB 09 | `painel.json` passa a gravar `fase` e `coletado_em_utc`; selo com aviso em texto pelo calendário da B3 (`FERIADOS` 2026 oficial, 2027 provisório); `abaixo_teto_conferir` para teto com anos-lacuna (CPFE3, ISAE3, ISAE4); `painel.json` recalculado (pregão 03/11, `fase: fechamento`) | Ofício Circular B3 054/2025-VNC | 13ab14c |
| 03/11 19:10 | sessão | RB 06 | Coleta **1×/dia após o fechamento** (18h22, 18h47, 19h23, 20h23, 22h09), selo de atraso a partir de 22h30; decisão de não usar agendador externo | commit | 65a84c4 |
| 03/11 ~22h | sessão (time de manutenção) | README da manutenção | Pasta `manutencao/` redigida (commit bbe3395). Achados: (1) o Ofício 054/2025-VNC foi revogado pelo 003/2026-VNC, que por sua vez foi revogado e republicado pela errata 041/2026-VNC (vigente) — datas do Listado inalteradas, lista de 2026 correta, comentário do `index.html` a atualizar; (2) evidência do cadastro/FCA da CVM para 21 dos 35 papéis sem cotação, mais NEOE3 e SRNA3 pela lista de situações especiais (RB 03 §5.4) | PDFs da B3; `fase2_teste/diagnostico_mapa.json` | bbe3395 |

## Pendências abertas (03/11/2026)
| Pendência | Runbook | Prazo sugerido |
|---|---|---|
| Conferir os fechamentos de 03/11 e 04/11 contra B3/corretora (P1-8 dos juízes) | RB 06 §6 | 04–05/11/2026 |
| ~~Decidir e aplicar a limpeza dos 35 papéis sem cotação~~ **Feita em 28/12/2026** (entrada abaixo). Falta decidir OIBR3/4 (Oi): recomendação de tirar | RB 03 §5.4 | decisão do dono |
| Trocar fontes de imprensa/portal das 8 situações especiais por documento primário | RB 02 §5.4 | 01/12/2026 |
| ~~Revisão completa do controle acionário (60 dias) e troca das 51 fontes genéricas da B3~~ **Feita em 28/12/2026** (entrada abaixo) | RB 01 §5.4 | próxima: até 26/02/2027 |
| Feriados 2027 oficiais (ofício da B3 de dezembro) e atualização do comentário de 2026 | RB 04 | até 20/12/2026 |
| Conferir no RI/CVM as lacunas de CPFE3 (2024–25), ISAE3/4 (2024), CPLE3 (2025), BMEB3/4 (2025) | RB 09 | até 23/11/2026 |
| Revisão pós-ITR 3T26 | RB 08 | 23/11/2026 |
| **Planejado:** rotina mensal CVM (`CONTROLE_ACIONARIO`, `SIT`, `SIT_EMISSOR` + posição acionária do FRE) que abre issue com divergências, sem alterar a classificação | RB 01 | a desenvolver |
| **Planejado:** aviso na página quando a revisão manual do controle passar de 60 dias | RB 01 | a desenvolver |
| **Planejado (P2):** `proventos_correcoes.json` para corrigir lacunas confirmadas | RB 09 §8 | a desenvolver |

## Execuções a partir de agora
| Data hora | Quem | Runbook / tarefa | O que mudou | Fonte / evidência | Commit |
|---|---|---|---|---|---|
| | | | | | |
| 03/11/2026 ~23h | time de revisão de fontes (sessão de IA) | RB 02 (1ª execução, revisão de fontes) | Cópia de trabalho de `situacoes_especiais.json` (não aplicada): `atualizado` 2026-11-03; fontes de portal trocadas (RAD: AMBP3; RI: OIBR, NEOE3; CVM: EMAE; B3: SRNA3; imprensa reconhecida: LIGT3, BSLI, DESK3); confiança rebaixada para media em LIGT3, BSLI, DESK3, SRNA3; EMAE3/4 → `incorporacao_concluida` (último pregão 23/10/2026; tirar do universo, RB 03); caso novo proposto FIQE3 (`opa_pendente`, media); 11 lições para o RB 02 | `revisao_fontes/relatorio_situacoes.md`; IPE não baixado (403) | — |
| 03/11 (rev. fontes) | sessão (time de revisão) | RB 01 — revisão de fontes, 1ª etapa | 34 registros (32 não privados + LIGT3, UPKP3): 17 fontes trocadas por RI/CVM, 2 por imprensa, 13 pendentes (confiança baixa); nenhuma categoria alterada; suno/auvp removidas; achado: LIPR3 cancelada na CVM (02/06/2025) → RB 03; `atualizado` 2026-11-03 (rever, ver Lição 6) | relatorio_controle.md (RI: BB, Banrisul, ABC, BRB, Basa, Banese, Banpará, Banestes, Cemig, ISA, Copel, Celesc, Sanepar, Sabesp, Copasa; CVM cad.) | — |
| 03/11/2026 ~23h30 | sessão (orquestrador) | Publicação da revisão de fontes | Juízes aprovaram com ajustes (notas 8,0 / 8,5 / 8,0): `estatais.json` com data mantida em 2026-11-02 (só 34 de 85 revistos), notas sem jargão; `situacoes_especiais.json` em 2026-11-03 com EMAE (incorporação concluída) e FIQE3 (OPA pendente; fonte primária até 10/11). Lições incorporadas aos RB 01 e 02. Pendentes: BRB (% do DF), Taesa (% ISA), Enel (fonte recente), 13 registros sem documento primário, portais em registros privados (próxima etapa) | parecer dos juízes | este commit |
| 03/11/2026 ~23h45 | sessão (orquestrador) | RB 03 — retirada do universo | EMAE3, EMAE4 (incorporadas pela Sabesp, Parecer CVM 71/2026) e LIPR3 (registro cancelado em 02/06/2025): saem de `universo.json` (144 → 141), caso EMAE sai de `situacoes_especiais.json` e registro LIPR3 sai de `estatais.json`; painel recalculado sem coleta. Validação: sem duplicados, nenhum caso fora do universo; PINE11 e AXIA7 seguem sem registro de controle (pendência anterior) | Parecer CVM 71/2026; cadastro CVM | este commit |
| 04/11/2026 ~06h | sessão (orquestrador) | Portugal — publicação v0.1 | Monitor Portugal v0.1 publicado (link não divulgado): cadastro oficial de proventos de 16 papéis, rotina diária, testes J1/J2/J3; correções de Amorim, Mota-Engil e Altri apontadas pelo detector. Runbooks em `manutencao/portugal/`. | comunicados das empresas (links no CSV); BCE; Euronext | 69d6e84, 1810e7f |
| 04/11/2026 ~06h15 | sessão (orquestrador) | Portugal — publicação aberta | Por decisão do dono (estudo, risco assumido): cartão na página inicial, linha no README, página sem `noindex`. Decisão registada no parecer dos juízes. | — | este commit |
| 04/11/2026 ~07h | sessão (orquestrador) | Portugal — qualidade financeira v0.2 | ESEF via filings.xbrl.org: 16/16 relatórios, 14 notas; aceite de lucro 6/6 ≤ 0,1%; página com visual do Monitor BESST. Parecer em docs/monitor-portugal/parecer-juizes-v0.2.md | filings.xbrl.org; comunicados de resultados (imprensa) | este commit |
| 04/11/2026 ~07h40 | sessão (orquestrador) | Portugal — RB 5, 1.ª execução (controlo acionista) | 16 empresas classificadas: 5 com participação estatal relevante (BCP: Sonangol 19,9%; EDP: CTG 22,2%; EGL: CCCC 32,4%; GALP: Parpública 8,4% + Sonangol indireta; REN: State Grid 25% + Parpública 19%), 11 privadas. Confiança média em ALTR, BCP, NOS, NVG, RENE. | páginas de investidores e relatórios de governo 2025; ECO, DN (out/2026) | este commit |
| 06/11/2026 | sessão (orquestrador) | Portugal — universo de 30 emitentes | Núcleo de 16 (alta liquidez) + 14 em observação (faixas Média/Baixa), conforme decisão do dono e parecer dos juízes. Observação sem cadastro de proventos mostra "Em cadastro", sem teto. Filtro Núcleo/Todas, aviso de negociação intermitente (>20% dos dias). Testes: 25 OK. | cotações e lista Euronext (Actions); ISIN da lista Euronext | este commit |
| 06/11/2026 | sessão (orquestrador) | Portugal — cadastro de proventos de 5 pagadoras em observação | RAM, NBA, SNC, SCT, MAR com `cadastro_proventos: completo` (31 eventos; 26 oficiais, 5 coincide). Novo tipo `capital` (redução de capital da Novabase, fora do teto). Pendentes: GLINT, ESON, FLEXD, MCP (sem documento oficial localizado) e as 5 sem dividendos (PHR, IPR, SLBEN, FCP, SCP). Testes: 25 OK. | comunicados da Euronext e das empresas (links no CSV) | este commit |

## 06/11/2026 — Cadastro de FLEXD e MCP fechado
- Flexdeal (6 avisos em admin.flexdeal.pt) e Media Capital (4 avisos em mediacapital.pt; 2022 por agregador, estado "coincide"): cadastro "completo".
- GLINT e ESON: relatórios ESEF só dão o total pago (Glintt 1,5 M€ em 2023, 3,0 M€ em 2024, 3,75 M€ em 2025; Estoril Sol 15,5 M€ em 2023, 6,0 M€ em 2024, 9,85 M€ em 2025), sem dividendo por ação oficial coerente; ficam "Em cadastro" até haver aviso de pagamento.

## 07/11/2026 — Quadro de perfil (passo 4, parte ROIC)
- `scripts/portugal/perfil_esef.py` + workflow manual `portugal-perfil.yml`: séries 2020–2025 (lucro, ROIC aproximado, dívida líquida/EBITDA) dos 30 em `dados/portugal/perfil_series.json`.
- `painel_pt.montar_perfil`: critérios de estudo do dono (lucros todos os anos, dividendos sem quedas > 10%, dívida líquida/EBITDA ≤ 2x ou caixa líquida, ROIC médio ≥ 10%; vantagem competitiva é qualitativa). Bancos: dívida e ROIC não se aplicam. Mostrado na ficha da empresa como BETA.
- Limitação: o relatório eletrónico só dá 6 anos (o pedido era 10); lucros de anos anteriores a 2025 não conferidos à mão (BCP 2021 sai −46 M€, EDPR 2023–2024 sem lucro extraído).

## 17/11/2026 — Mercados e ciclos: 1.ª rodada de juízes
- Painel em `monitor/mercados/` (11 conjuntos, modos Iniciante e Avançado), coleta em `scripts/mercados/`, workflow `atualizar-mercados.yml`, testes em `tests/test_mercados.py`. Status "Em construção" até a 1.ª coleta real.
- Seis bloqueantes de J1, J2 e J3 corrigidos (fuso das barras do Yahoo, tabela de verificação, nomes de plataforma, curva de juros, `min_pontos` de Portugal); pareceres em `docs/monitor-mercados/pareceres-juizes.md`.
- Novo runbook: `manutencao/runbooks/10-falha-coleta-mercados.md`.

## 17/11/2026 — Mercados e ciclos: primeira coleta real e saída de "Em construção"
- 1.ª execução do workflow deixou `infl_br_12m` e `juros_br_real` sem dados: a API do SGS não devolve a série 13522 sem janela de datas (PR #3: `janela_anos: 30`, links de conferência com `ultimos/20`). 2.ª execução: 47 de 48 séries ok; `risco_hy` segue sem coleta por licença.
- 3 pontos por série coletada conferidos com BCB, BCE, Eurostat, FRED e Yahoo; 9 símbolos do Advanced Chart abriram no Chrome.
- Status trocado de "Em construção" para "Atualização automática" (índice, README raiz e README do painel).

## 18/11/2026 — Mercados e ciclos: falha geral da coleta fica visível
- Coletas agendadas de 17/11 (19:46 UTC) e 18/11 (04:14 UTC) rodaram sozinhas e publicaram (47 de 48 séries; `risco_hy` sem coleta por licença).
- Workflow `atualizar-mercados.yml`: removido `continue-on-error` do passo de coleta e as condições `if` dos passos seguintes; falha geral agora deixa o job vermelho e interrompe antes do aceite e da publicação. Runbook RB 10 atualizado.

## 18/11/2026 — Revisão dos textos de `conjuntos.json` contra fontes oficiais

Conferidos e mantidos (fonte primária): Nikkei 225, fechamento de 38.915,87 em 29/12/1989 e superado em 22/02/2024 (Reuters/AP/Nippon.com; nível D, imprensa); WTI de maio de 2020 a −37,63 USD em 20/04/2020 (CFTC, relatório de 23/11/2020; EIA, 27/04/2020; nível B); pesos do DXY (ICE, boletim mensal); EUR/USD como par mais negociado, 21,2% (BIS, Triennial Survey, 30/09/2025; nível B); Euro Stoxx 50 com 11 países (STOXX); PSI renomeado (Euronext, comunicado de 12/08/2021, vigente em março de 2022); resolução do BES em 03/08/2014 (Banco de Portugal); oito reuniões ordinárias do Copom por ano (Banco Central).

Corrigidos: período IPCA acima da Selic (jul/2020 a abr/2022, 20 de 22 meses, dados do painel); halving de 2024 com data e porcentagem; DXY em março de 2020 (alta e queda em semanas seguidas); mínimo dos juros de 2 anos nos EUA (início de 2021); dominância e valor total (sem série própria, episódios retirados) e ETH/BTC (tem série própria, mas episódios retirados por falta de conferência); cobre/China, FTSE 100 (receita no exterior), Xangai (investidores locais) e Euro Stoxx (empresas portuguesas), retirados por falta de fonte oficial; chip CFD removido do USD/BRL.

Ainda não reconferidos nesta rodada (marcados como [referência não verificada]): composição do Ibovespa, regras do Hang Seng e do HKD, MSCI EM, datas de QE/runoff do Fed, referendo do Brexit, BoJ 2022–24, IPCA acima da meta em 2015–16 e 2021–22.
Achado: barras semanais de índices do Yahoo são datadas no sábado (início da semana); o fechamento é o da sexta seguinte.

Reconferência J1 em 19/11/2026 (nota 7, um bloqueante corrigido: ETH/BTC tem série própria `eth_btc`). Conferidos: Nikkei (imprensa; fonte primária JPX/Nikkei não encontrada), WTI −37,63 em 20/04/2020 (CFTC 8315-20), Selic × IPCA (20 de 22 meses, dados do painel), DXY em março de 2020. Não conferidos na fonte primária: calendário do Copom (8 reuniões ordinárias por ano; página do BCB exige JavaScript: https://www.bcb.gov.br/controleinflacao/calendarioreunioes), percentual de EUR/USD na pesquisa do BIS de 2025 (21,2% só por fonte secundária), peso de França e Alemanha no Euro Stoxx 50 (só o top 10 do factsheet de 2023 lido). O verbete `cfd` do glossário ficou sem uso.

19/11/2026 | sessão | RB 11 (criação) | Painel `monitor/tempo-real/` (Fase 1): 4 conjuntos no Iniciante, widget Market Quotes por cartão, faixa Ticker Tape ligada com botão; `testes-tempo-real.yml` e `tests/test_tempo_real.py` (23 testes); símbolos só da matriz testada em 19/11/2026; consulta ao TradingView autorizada, ainda não enviada (formulário pede dados pessoais) | `docs/monitor-tempo-real/fase0.md` | —

19/11/2026 | sessão | RB 11 | Juízes da Fase 1 (J1 7,0; J2 7,0; J3 6,5), correções aplicadas; 32 testes, 7 mutações pegas; runbook passa a pedir troca dos DI em setembro | `docs/monitor-tempo-real/pareceres-fase1.md` | —

19/11/2026 | sessão / Nilson | RB 11 | Teste do dono em `teste-simbolos.html`: 27 símbolos e a faixa abriram com valores; variação do DI (pontos e %) e do FRED (arredondado, só pontos) registrada; cartões em largura total | `docs/monitor-tempo-real/fase0.md` §8.10 | —

19/11/2026 | sessão | RB 12 (criação) | Página `carteiras/besst-cotacoes/` (Cotações do BESST): ordem de leitura em `ordem.js`, widgets só após clique, tabela acessível, `teste-simbolos.html`; testes `tests/test_besst_cotacoes.py` (31) e `tests/ordem.test.js` (14); símbolos ainda sem teste no widget | `docs/besst-cotacoes/fase0.md` | —
| 20/11/2026 ~20h | sessão (orquestrador) | RB 06 — falha na coleta de preços | Diagnóstico: as coletas da madrugada (00h–05h) recebiam do Yahoo uma série diária sem o último pregão e o painel "voltava" um dia (ex.: em 20/11 mostrava 18/11 em vez de 19/11); datas em UTC também geravam pregão de referência "do futuro". Correção no commit 682d55d: datas no fuso da B3 (gmtoffset), uso do preço do meta quando mais novo, regra "nunca voltar no tempo" e testes `tests/test_coleta.py` antes da coleta. Coleta manual confirmou 105 papéis com o fechamento de 19/11 | log do GitHub Actions; histórico de `painel.json` | 682d55d |

## 20/11/2026 — Controlo acionista das 14 em observação (passo 5) e perfil de dividendos
- `controlo.json` passa a ter os 30 emitentes, cada um com fonte e data de referência; novo campo opcional `free_float_pct` e alerta informativo `free_float_baixo` (< 15%): SNC 6,58% (página da empresa), ESON ~9%, SCT ~3,2%, MAR ~14,2% (os três últimos calculados por subtração).
- Pontos fracos: FCP e SCP vêm de prospetos de obrigações de 2024; ESON por imprensa que cita comunicado à CMVM; MAR por imprensa; GLINT pelo relatório de 2023 da Farminveste (76,4%); IPR por comunicado da MFE; SLBEN com venda de 16,38% por concluir (AG até fim de julho) sem desfecho confirmado.
- Critério de dividendos do perfil: ano só reprova se ficar abaixo de 75% da média dos anos pagos anteriores, com pagamento em pelo menos 4 de 5 anos (antes: queda > 10%).

## 20/11/2026 — Glintt cadastrada; revisão após conferência
- GLINT: 4 dividendos (2023–2026) com estado "coincide" (agregador + imprensa), todos confirmados pelo total pago no ESEF (1,5; 3,0; 3,75 M€ ÷ ~87 M ações) e, em 2026, pelo total de 5,8 M€ da imprensa; sem aviso oficial localizado.
- ESON segue pendente: o agregador mostra só 0,168 em 06/2024 e nada em 2025–2026, mas o ESEF regista 9,85 M€ pagos em 2025 (pode incluir minoritários de subsidiárias); contradição por resolver em fonte oficial.
- Free float agora aplicado por igual às 14 (marca "calculado" quando por subtração); alerta `controlo_fonte_antiga` por data_ref > 12 meses; critério de dividendos renomeado "sem cortes relevantes" e linha informativa de evolução (primeiro → último ano pago).
- ESON resolvida: os 15,5 M€ (2023), 6,0 M€ (2024) e 9,85 M€ (2025) de "dividendos pagos" no ESEF são distribuições a minoritários de subsidiárias (membro NoncontrollingInterests; 0 aos acionistas da casa-mãe). Dividendo aos acionistas da Estoril Sol: 0,1676 € por ação em 06/2024 (total ~2,0 M€); nenhum noutros anos de 2021–2025. Cadastro "completo", estado "coincide".
- Cinco sem dividendos: PHR tem por ação 0 em 2022 e 2023 no ESEF; IPR (relatório de 2024 sem xBRL-JSON) e as SAD (FCP, SCP, SLBEN, sem ESEF) não confirmados por documento: continuam "Em cadastro". Prospetos de 2024 de FCP e SCP e o relatório 24/25 da Benfica SAD, nas partes lidas, não mencionam dividendos pagos.
- Benfica SAD (SLBEN), relatório 2024/25, III.VII (p. 46 do PDF, lido no Chrome com pdf.js): resultado líquido de 34.443.580 € aplicado em resultados acumulados (32.721.401 €) e reserva legal (1.722.179 €), ambos para cobrir prejuízos transitados; **sem distribuição de dividendos** em 2024/25. Em 2023/24 houve resultado negativo (−31.360 milhares €). Falta confirmar anos anteriores para tirar a SAD de "Em cadastro" (o cadastro exige pelo menos um pagamento).
- Método para ler PDFs em Chrome: abrir uma página HTML/texto do mesmo domínio e, nela, `fetch` do PDF + pdf.js (cdnjs 4.4.168) a extrair texto por página; não funciona em creditoagricola.pt (redireciona para www e as páginas de erro não deixam anexar script).

## 11/12/2026 — Mercados e ciclos: conjunto "Liquidez bancária dos EUA"
- Três séries novas no catálogo: reservas no Fed em % do PIB e juro de um dia menos juro sobre reservas (séries compostas, atômicas, com campo `motivo` em caso de falha) e recompra reversa de um dia (ON RRP, desde 23/09/2013). Fonte: FRED, sem credenciais. Decisões e pareceres em `docs/monitor-mercados/liquidez-bancaria.md`.
- Runbook RB 10 ganhou o passo 6 (falha de componente). Teste novo confere os limites de 6 gráficos e 4 no Iniciante por conjunto, que a página aplicava cortando o excesso sem aviso.
- Achado registrado e não corrigido aqui: as derivadas que herdam "anterior" não gravam `anterior_desde`, e o aviso de 3 dias da página não aparece para elas.

## 12/12/2026 — Liquidez bancária: primeira coleta real e parâmetros confirmados
- A conferência de 3 pontos das séries `liq_reservas_pib`, `liq_sofr_iorb` e `liq_onrrp` conferiu com o gabarito.
- O dono manteve `min_pontos` (1.200, 2.000 e 650) e o limite de +10 pb. Detalhes em `docs/monitor-mercados/liquidez-bancaria.md`.

## 12/12/2026 — Mercados e ciclos: derivadas "anterior" passam a gravar `anterior_desde`
- Corrige o achado de 11/12/2026: as derivadas que herdavam "anterior" de uma base não gravavam `anterior_desde`, e o aviso de dado antigo da página (3 dias ou mais) nunca aparecia para elas. Agora a derivada usa a data mais antiga entre as bases "anterior" (ou o dia da coleta, se nenhuma base tiver data). Valores das séries não mudam.

## 24/12/2026 — Mercados e ciclos: série com defeito não impede a publicação das outras
- Achado: se uma fonte respondesse com defeito, o aceite reprovava a coleta inteira. Em simulação com sete defeitos (histórico cortado, parado ou com buraco, valor absurdo, unidade mil vezes maior ou menor e um ponto solto errado), 51 das 52 séries coletadas podiam causar isso sozinhas. Agora, nenhuma. Nas 70 coletas desde 17/11/2026, não aconteceu.
- A conferência de cada série virou a função `aceite.defeitos`, que a coleta também usa: a série com defeito fica "anterior", com o motivo, e as outras são publicadas. Se o defeito só aparece na conta de uma série derivada, ficam "anterior" ela e as bases dela. As regras e os limites não mudaram, e o aceite segue como última trava. Runbook RB 10 atualizado.
- Saíram do coletor as cópias da mesma regra que existiam para as séries compostas e para a pesquisa Focus. Com elas foi embora um defeito: depois de duas coletas seguidas com a fonte cortada, a série composta também reprovava tudo.

## 24/12/2026 — Mercados e ciclos: falha da CoinPaprika não apaga mais o histórico de cripto
- Achado: a dominância do Bitcoin e o valor total de cripto só têm histórico no arquivo publicado (a fonte informa apenas o valor de agora). Quando a fonte falhava, a coleta guardava o histórico como "anterior", mas o aceite só aceitava "ok" e esvaziava a série. Uma única falha apagaria tudo. Nas 13 publicações desde 21/12/2026, não aconteceu.
- O aceite passa a publicar o bloco "anterior" das séries acumulativas, e a coleta recusa nelas o valor fora da faixa do catálogo. A série da Coin Metrics continua sem reaproveitar bloco antigo.

## 25/12/2026 — Mercados e ciclos: mais 16 bolsas na coleta
- Entram Canadá, México, França, Espanha, Itália, Suíça, Holanda, Índia, Coreia do Sul, Taiwan, Singapura, Indonésia, Malásia, Austrália, Israel e Turquia: índice de ações do Yahoo Finance, em barras semanais desde 2000, como as bolsas que já existiam. Servem à comparação de crises no mundo todo, e nenhum gráfico de Mercados e ciclos muda.
- Conferência real em 25/12/2026, com o próprio coletor no GitHub Actions, só de leitura: as 16 saíram "ok" e o aceite não apontou erro. Comparadas com os fechamentos diários do próprio Yahoo, a maior diferença foi de 1,7% (Indonésia, semana de 26/04/2008).
- O prazo para uma série ser dada como atrasada passa de 12 para 16 dias na China e no Japão, e nasce com 16 na Coreia do Sul, em Taiwan e na Indonésia: essas bolsas já ficaram uma semana inteira sem pregão por causa de feriado. Com 12, a China apareceria como atrasada todo ano, no Ano Novo Lunar e no feriado nacional de outubro.
- O `mercados.json` passa de 1,5 MB para 1,9 MB (de 0,36 MB para 0,48 MB no download comprimido).

## 25/12/2026 — Quadro do BESST: a ficha deixa de contradizer o Monitor
- Achado: para 7 empresas no modo Iniciante e 19 no Completo, a ficha dizia que o teto não era calculado e, em seguida, mostrava a barrinha de calor ou o teto com a margem (o BRB aparecia com +66,7%). O Monitor calcula esses números, mas não os aplica quando há alerta grave. Agora a ficha diz o motivo, na mesma prioridade do Monitor, e não mostra os números. Nenhuma célula mudou de lugar.
- O aviso do topo dizia que as cores mostram só o setor; a barrinha também tem cor, e o texto passou a dizer isso. O número da nota de qualidade aparecia no Iniciante em 58 fichas e agora só aparece no Completo. Saíram os restos do desenho antigo (letras T, A, L e Q, "selo", "casa" e o texto do cartão da página inicial).
- O endereço com `#quadro` abre no quadro, e a âncora não some mais do endereço.
- `comum/paraque.css`: o resumo "O que mostra, como ler e o que não mostra" não tinha seta nos 22 painéis que usam a folha. Agora tem, fechada e aberta. O workflow do Quadro passa a rodar quando a folha muda.
- Testes que falhavam antes da correção: 4 da página, 2 da posição e 4 textuais. O runbook RB 13 foi atualizado.

## 28/12/2026 — Mercados e ciclos: juro e inflação do Japão na coleta
- Entram `juros_jp_boj`, o juro básico do Banco do Japão pelo BIS, e `infl_jp_12m`, a inflação em 12 meses pelo Statistics Dashboard, do órgão de estatística do Japão. As duas fontes são oficiais, sem chave e sem cadastro, e as séries começam em 2000. Servem ao painel do Japão em Um mercado por vez, e nenhum gráfico de Mercados e ciclos muda.
- Em três épocas o Banco do Japão não fixou um juro, e o BIS não traz valor. O catálogo completa com três pontos lidos em documentos do próprio banco (`pontos_documentados`). Conferência: o juro de um dia medido pelo Banco do Japão fica, em cada época, em média a no máximo 0,06 ponto do valor usado, e acompanha as 16 mudanças desde 2000 em até três dias úteis.
- Conferência real em 28/12/2026, com o próprio coletor no GitHub Actions, só de leitura: 84 das 85 séries saíram "ok" (a outra não é coletada, por licença), e o aceite não apontou erro. A leitura do arquivo do BIS, de mais de 400 MB, levou menos de três segundos. Em uma execução do mesmo dia, o Banco Central do Brasil respondeu "304" ao pedido da Selic; ela ficou "anterior", com os pontos da última coleta, e na execução seguinte voltou.

## 28/12/2026 — Monitor BESST: os alertas dizem só o que a regra sabe
- Só textos mudaram. O painel da main e o novo foram comparados campo a campo, com os mesmos dados, para 2026 e para a virada de 2027: 7.361 campos, e nenhum teto, margem, nível ou alerta mudou.
- Achado: 10 das 16 frases de alerta diziam algo que os dados desmentiam ou que a regra não sabe. "Os proventos são pequenos perto do preço" aparecia para FIQE3 e CPLE3, que pagaram 9% da cotação em 12 meses; "os proventos recentes caíram", para BPAC5, em que ficaram 13% acima da média; "normalmente indica erro", para BSLI e ENMT, em que a cotação está mais de 60% abaixo do preço médio de 2025; "use o teto robusto", para BGIP3, BGIP4 e TIMS3, que têm dois anos fora do comum, e a média robusta só tira um.
- Revisão completa das situações especiais (RB 02), agora com os dados da CVM: 8 casos conferidos e 336 comunicados e fatos relevantes lidos pelo título, de 28/10 a 26/12/2026. O mais sério: em 23/11/2026 a CVM suspendeu o registro do BRB e da Ambipar, e as ações não podem ser negociadas; o texto ainda dizia "só em leilão". A oferta da Unifique subiu de R$ 6,00 para R$ 7,00 por ação. Nenhum texto prevê mais preço ou provento.
- Achado: 16 papéis quase sem negócios tinham o mesmo preço havia seis pregões ou mais, e a fonte trocava só a data. A ficha passa a dizer "Data da cotação na fonte", no lugar de "Último pregão".
- As notas de controle de NEOE3 e SRNA3 diziam "verificar se ainda listada" e agora dizem quando saíram da bolsa. A data da revisão de controle não mudou.
- Travas novas: `tests/test_besst_textos.py` refaz cada frase a partir dos dados brutos, nos papéis do repositório e em cerca de 2.000 inventados; `tests/monitor_ficha.test.js` refaz a média robusta pela explicação da ficha. Os dois pegaram os 26 defeitos repostos de propósito.
- Para o dono decidir (RB 02 §5.4): abrir caso para o Santander (oferta de troca de ações, com leilão em 28/01/2027), a Celgpar (em dissolução) e a Rio Alto (recuperação extrajudicial). Abrir caso muda os alertas, e por isso ficou fora daqui.

## 28/12/2026 — Monitor BESST: casos novos do Santander e da Celgpar
- Decisão do dono: abrir os dois casos. SANB3, SANB4 e SANB11 passam de "abaixo do teto", sem alerta, para "teto não se aplica", com alerta grave. A GPAR3 já tinha alerta grave por outros motivos; agora a ficha diz também que a empresa está em liquidação.
- Santander: o controlador espanhol oferece trocar as ações por BDRs dele, com leilão em 28/01/2027 e prazo dos demais acionistas até 01/03/2027 (edital de 23/12/2026, protocolo CVM 1604218). A empresa continua listada, e por isso a regra foi ampliada: oferta pelas ações abre caso mesmo assim (RB 02 §5.2). As duas datas estão em `calendario.md`.
- Celgpar: a assembleia de 13/03/2026 aprovou encerrar a empresa (protocolo CVM 1490157). O comunicado de 10/12/2026 não desfaz isso: a empresa deu como reprovada a devolução de capital aos acionistas, porque falta a anuência da Aneel (protocolo CVM 1599062). Tipo novo: `liquidacao`.
- A frase "Preço-teto não se aplica" ganhou uma versão para quem tem oferta aberta, porque "situação especial", sozinho, sugere crise. A frase nova aparece também na Desktop e na Unifique, em que nenhum alerta mudou.
- Conferência: o painel de antes e o de depois, com os mesmos dados, para 2026 e para a virada de 2027: 7.381 campos, e só os quatro papéis registrados mudaram de alerta.
- Achado: o script do RB 02 §5.1 não mostrava assembleias nem editais de OPA, e por isso nunca pegaria a Celgpar. Agora mostra os que têm palavra-chave; com os arquivos da CVM de hoje, nada do que aparecia antes sumiu.
- Travas novas em `tests/test_besst_textos.py`: todo tipo tem nome na legenda do Quadro, nenhuma classe da empresa fica sem o alerta, e o motivo fala em oferta só quando há oferta.
- Para o dono decidir (RB 02 §5.4): o caso da Rio Alto (RIOS3). O site da CVM recusou os dois documentos que faltava ler.

## 28/12/2026 — Monitor BESST: revisão completa de quem controla cada empresa
- RB 01 §5.4, nas 84 empresas de `estatais.json`. Antes, 45 citavam a página genérica da B3, 22 citavam imprensa ou portal, 16 citavam documento ou página da própria empresa e uma, a página geral da CVM. Agora as 84 citam o Formulário de Referência entregue à CVM, com versão, data e percentuais: 75 com confiança `alta` e 9 com `media`. `atualizado` passa a 2026-12-28.
- **Uma categoria mudou:** IGSN3 (Iguá), de `privada` para `participacao_estatal_relevante`, porque a BNDESPar tem 10,93% e assina o acordo de acionistas (formulário 2026, versão 4, documento 161578). O papel não tem cotação.
- **Controladores que estavam errados ou vagos:** Alfa Holdings, Alfa Investimento e Alfa Consórcio são do Banco Safra (posição datada de 11/10/2023 nos formulários); a Renova é dos fundos VC Energia II e AP Energias, e a recuperação judicial dela, que a nota citava, acabou em 12/02/2025 (protocolo CVM 1334423); a Wiz é da Integra (Fenae); a Aliança da Bahia, da holding de mesmo nome; a Alper, da WP Itacaré Holdco; a Uptick era do fundo Ennesa. Brisanet, Unifique, Orizon e Rio Alto, que tinham "fundadores" ou "acionistas privados", ganharam nomes. Light e Eneva não têm controlador; o maior acionista das duas é o BTG Pactual.
- **Como foi conferido:** (1) nenhum número foi digitado: um programa gerou os textos a partir das quantidades de ações, e outro, feito em separado, procurou cada percentual, versão, data e documento de novo no arquivo da CVM; (2) a posição mensal dos controladores, até novembro de 2026, não mostra perda de controle depois do formulário; (3) a espécie de controle que a empresa declara no formulário cadastral combina com a categoria em 82 das 84. As duas exceções têm motivo: Taesa (controle compartilhado) e Copasa (cadastral de antes da privatização).
- **Fatos que não estão no formulário, com a fonte lida:** a Eletrobras deixou de ser estatal em 17/06/2022 (protocolo 991583) e a Copel, em 11/08/2023 (1133234); limite de voto e golden share da Axia no estatuto de abril de 2026 (1505426) e da Copel no de 2025 (1464075); golden share da Copasa (1572275); a Casa Civil chama a State Grid de "empresa estatal chinesa" (notícia de 05/06/2024, em gov.br/casacivil). Pelo formulário cadastral, a Sabesp é privada desde 22/07/2024. Só pelo título do fato relevante: a incorporação das ações da EMAE pela Sabesp, em outubro de 2026 (1580870). Só por resumo de busca da página da própria empresa: a Cassa Depositi e Prestiti é do Ministério da Economia da Itália (82,77%).
- **O que não foi lido:** a CVM recusou o acesso ao estatuto da Axia de setembro de 2026 (1571229), ao da Copasa (1572473), ao da Sabesp (1581262), ao decreto da Telebras (1589338), ao aviso da Pine de 17/12 (1602008), ao comunicado da CEB de 27/10 (1580849) e ao da TIM sobre a Poste Italiane (1573995). Os links de `fonte` seguem um padrão confirmado com um documento (Coelce, 163009); os outros não foram abertos um a um pelo mesmo motivo.
- **Para o dono decidir (RB 01 §10):** Coelce, Ampla e Eletropaulo seguem como `estatal_estrangeira`, mas o formulário não aponta o governo italiano como controlador da Enel (ele tem 23,59%). E a mudança da Iguá.
- **Para o RB 03:** seis empresas do universo têm registro cancelado na CVM (Banco Pan, Alfa Investimento, Alfa Consórcio, Alper, Aliança da Bahia e Uptick), e três códigos são de empresas que mudaram: MEGA3 é a Serena desde 01/12/2023, OMGE3 é a Serena Geração desde 01/11/2023 e BRIT3 era a Brisanet Participações, incorporada pela Brisanet Serviços (registro cancelado em 04/12/2024). A AESO3 é a Auren Operações desde 31/10/2024. Nenhum desses tem cotação.
- Trava nova: `tests/test_besst_controle.py`. O RB 01 ganhou um roteiro que confere as 84 empresas em segundos e outro que mostra a cadeia de controle até o topo.

## 28/12/2026 — Monitor BESST: saem da lista as empresas que deixaram a bolsa
- A lista passa de 141 para 109 papéis, e de 83 para 65 empresas. Nenhum dos 32 que saíram tinha cotação. Com os mesmos dados, o painel de antes e o de depois foram comparados campo a campo nos 109 que ficaram: 3.421 campos, nenhuma diferença.
- **Por que saíram:** 14 papéis são de empresas com registro cancelado na CVM (Banco Pan, Alfa Investimento, Alfa Consórcio, Aliança da Bahia, Alper, Uptick e Brisanet Participações); 11, de empresas na categoria B, sem ações em bolsa (Neoenergia, Serena, Cosern, Celpe, Eletropaulo, CPFL Transmissão e Serena Geração); 5 códigos não aparecem no formulário cadastral mais novo (COMR3, IGSN3, PINE11, RNEW11 e MEGA3); e 2 classes têm um dono só (AESO3 e CEEB6). Motivo, data e fonte de cada um estão em `removidos`, no `universo.json`, com os três que tinham saído em 03/11.
- **Critério novo (RB 03 §5.4, regra 4):** papel sem cotação em que um dono só tem 100% da classe também sai, mesmo com o código ativo no formulário cadastral. Só AESO3 e CEEB6 saíram por ele. A regra foi aplicada por programa aos 141 papéis e deu exatamente os 32.
- **Junto com a lista:** 18 registros saíram do `estatais.json`, mais o da EMAE, que tinha sobrado em novembro; os casos da Neoenergia e da Serena, do `situacoes_especiais.json`; e a linha BRIT, do `mapa_ticker_cvm.csv`. Com os arquivos da CVM de 28/12, as 65 empresas continuam ligadas ao código da CVM.
- **Ficam sem cotação:** COCE6 (Axia e Enel têm 99,94% da classe) e RIOS3 (Rio Alto). Dado novo da Rio Alto: pelo Formulário de Referência de 15/09/2026, dois sócios têm 50% cada e nenhuma ação está em circulação. Pesa a favor de tirar o papel quando o caso for decidido (RB 02).
- **Para o dono decidir:** OIBR3 e OIBR4 (Oi). A B3 cancelou a listagem a partir de 17/09/2026, e a recomendação é tirar os dois e encerrar o caso. Ficaram porque o registro na CVM segue ativo e a decisão é do dono.
- **O que não foi lido:** a CVM recusou o fato relevante da Oi sobre o cancelamento (protocolo 1569457) e o da Renova sobre as units (1421790; a ata do conselho com a proposta, 1414733, foi lida). Da Neoenergia (1503173 e 1518204) e da Brisanet (1282250) foi lido só o título. O COTAHIST da B3 não abriu, e por isso não se sabe se COCE6 teve negócio.
- Trava nova: `tests/test_besst_universo.py` (saída sem motivo ou fonte, sobra em outro arquivo, quantidade errada nos textos) e a verificação `testes-besst-universo.yml`, que recalcula o painel com a lista nova e testa as páginas antes de juntar.

## 28/12/2026 — Terminal de estudo do Bitcoin: página e coleta novas
- Página nova, `monitor/terminal-bitcoin/`: 20 indicadores do Bitcoin em seis famílias, com ficha para cada um, o preço diante de seis referências, o mapa de correlação e a conferência com uma segunda fonte. Runbook novo: RB 14.
- Coleta nova, `atualizar-terminal.yml`, na branch `dados-terminal`: 26 séries públicas do Bitview (CC BY 4.0), duas vezes por dia para cobrir uma execução perdida. Conferência real em 28/12/2026, com o próprio coletor no GitHub Actions: os 25.287 valores publicados são iguais aos calculados fora dele, com os dados baixados em separado. A troca da conta de quatro indicadores fez a trava do passado reprovar a primeira tentativa, como devia; o arquivo entrou com "aceitar revisão".
- Revisão independente em duas rodadas antes da publicação: três revisores e, depois das correções, um quarto. O achado mais sério: a média de sete SOPR diários dizia que quem guardava há meses movia moedas com lucro (1,08), e a soma da semana, que a fonte publica, diz que era com prejuízo (0,70). A coleta passou a usar a soma da semana. Também entraram conferências para os dois custos por grupo, para as duas médias, para um dia pela metade, para erro nos últimos meses, para um salto no último dia e para a segunda fonte parada.
- Em 641 semanas, metade das diferenças do custo médio contra a Coin Metrics ficou abaixo de 0,19%, e a maior foi de 2,95%; do preço contra o Yahoo, 0,30% e 16,4% (maio de 2017). Os outros 18 indicadores não têm segunda fonte.
- As peças comuns de `monitor/por-mercado/` servem agora a cinco páginas: `grafico.js` aceita janelas de tempo com outra série, e `comum.js`, outro endereço de dados.

## 28/12/2026 — Quadro do BESST: alertas com número e ano, e um caminho mais curto até o quadro
- Pedido do dono: um painel que ensine a ler e mostre dados e alertas de forma fiel. No celular de 360 px, a primeira célula começa em 1.370 px; antes, em 4.051 px. O título "Alertas" cabe na primeira tela das 82 fichas; antes, em nenhuma.
- Cada alerta do Monitor aparece na ficha com o ano e o número da empresa, refeitos nos testes a partir dos dados brutos. A célula ganhou o triângulo de alerta. A ficha ganhou barras de proventos ano a ano, com o motivo de cada ano que fica fora da conta. O modo Iniciante ou Completo é trocado dentro da ficha.
- Arquivo novo: `carteiras/besst-quadro/leitura.js`. Teste novo: `tests/quadro_leitura.test.js`. Os testes passam em oito cenários de dados, inclusive a virada para 2027; só um ainda confere três empresas pelo código, e apenas com dados de 2026.
- Quatro juízes revisaram e pediram correções; todas foram atendidas, cinco delas de outro jeito, com o motivo escrito. Uma conferência final ainda achou quatro frases que os dados não sustentavam, como "os proventos são pequenos perto do preço" em empresas que pagaram 9% em 12 meses. Corrigidas, com testes. Decisões do dono tocadas (uma volta atrás em parte: a célula volta a ter marca de alerta), limites e roteiro de teste com pessoas: `docs/besst-quadro/fase2-otimizacao.md`.
- O Monitor BESST continua com textos que os dados não sustentam ou que são previsão. Esta página não os repete, com duas exceções (Neoenergia e Serena); a lista e as provas estão nos limites do mesmo documento.
- Falta conferir em celular real, leitor de tela, Safari e com pessoas. Na virada do ano, BBDC4, BBSE3, TAEE11 e CEBR5 mudam de faixa sem que o preço mude.

## 29/12/2026 — Mercados e ciclos: juro, inflação e câmbio da China na coleta
- Entram `juros_cn_1a`, o juro de referência dos empréstimos de 1 ano, pelo BIS; `infl_cn_12m`, a inflação em 12 meses, pela OCDE; e `fx_usdcny`, o dólar em yuans, pela publicação H.10 do Federal Reserve. As três fontes são oficiais, sem chave e sem cadastro. Servem ao painel da China em Um mercado por vez, e nenhum gráfico de Mercados e ciclos muda.
- Duas fontes mais óbvias ficaram de fora depois de comparadas. A inflação do BIS difere em mais de 0,1 ponto do número oficial em 104 de 323 meses (até 1,8 ponto, em 2001). O câmbio do Yahoo Finance difere em mais de 0,5% da H.10 em 45 de 1.301 semanas (até 1,7%) e não tem dados de abril a novembro de 2003.
- As 41 mudanças do juro desde 2000 foram comparadas com páginas do Banco Popular da China e coincidem em nível. O BIS data duas delas em um fim de semana, um e dois dias antes do anúncio.
- Conferência real em 29/12/2026, com o próprio coletor no GitHub Actions, só de leitura: 87 das 88 séries saíram "ok" (a outra não é coletada, por licença), e o aceite não apontou erro.

## 29/12/2026 — Terminal do Bitcoin: salas, modo Mesa e Preço e custos
- A página passa a ter oito salas, das quais duas estão prontas (Preço e custos, e Rede, com os 20 indicadores que já existiam), e um terceiro modo, o Mesa, com mais números por tela. Os endereços antigos continuam valendo.
- A coleta ganha True Market Mean, CVDD, Vaulted, Balanced, Delta e média de 50 semanas, mais a série que serve para refazer essas contas, e os ciclos entre recordes. Cada linha é refeita com séries mais simples e comparada dia a dia desde 2012. O arquivo publicado antes não tem esses campos: até a primeira coleta depois do merge, a sala mostra só a escada e avisa.
- Conferência real em 29/12/2026, só de leitura, no GitHub Actions (tarefa `coleta-de-prova`): coleta e aceite aprovados, com dados até 28/12/2026.
- O aceite deixa de reprovar por um furo isolado no primeiro ou no último domingo; no último dia, o valor continua obrigatório.
- Revisão por dois avaliadores de IA que não viram a construção; as correções estão no pedido. Falta conferir em celular real, em leitor de tela e no Safari.

## 29/12/2026 — Terminal do Bitcoin: sala Mineração e blocos
- Terceira sala pronta: força de mineração, parte das taxas, próximo halving, blocos, dificuldade e quanto rende minerar, com sete fichas. Entram 14 séries do Bitview, contas em `scripts/terminal/mineracao.py` e a conferência delas na coleta.
- A mempool.space ficou de fora: os termos, lidos em 29/12/2026, não proíbem nem autorizam republicar os dados. Sem ela, não há fila de transações ao vivo.
- O eixo em escala logarítmica de `por-mercado/grafico.js` passa a mostrar só potências de 10 quando haveria mais de 18 marcas. As fichas que já existiam no Terminal não mudam: têm no máximo 17.
- Revisão por dois avaliadores de IA que não viram a construção. O achado mais sério, já corrigido: um dia sem valor na fonte podia parar a coleta inteira.
- O arquivo publicado antes não tem os campos novos: até a primeira coleta depois do merge, a sala avisa e as outras seguem.
- Falta conferir em celular real, em leitor de tela e no Safari.

## 29/12/2026 — Terminal do Bitcoin: sala Laboratório
- Quarta sala pronta: 13 regras testadas contra sorteios de datas (duas são placebos), o que veio depois de quedas parecidas e aportes mensais em reais contra a Selic. Contas em `scripts/terminal/laboratorio.py`; os aportes, em `laboratorio.js`. Nenhuma série nova do Bitview; o dólar e a Selic vêm da coleta de Mercados e ciclos.
- O que se testa foi gravado antes dos resultados (commit e3f48db). Mudança entra no fim de `protocolo-laboratorio.md`, com data e motivo.
- Com dados até 29/12/2026, 12 combinações de regra e prazo tinham 10 casos ou mais, e 1 ficou acima de 90% dos sorteios. Só por sorte, se esperaria cerca de 1.
- Revisão por dois avaliadores de IA que não viram a construção, um deles com código próprio para as contas. Nenhum erro grave. Corrigidos: a leitura "acima da maioria" virou "acima de 90%"; dólar ou Selic parados não são mais repetidos; valor inválido nos aportes não deixa o resultado antigo na tela; um erro só desta sala não para a coleta nem a página; o aceite refaz os resumos a partir dos casos.
- O arquivo publicado antes não tem os campos novos: até a primeira coleta depois do merge, a sala avisa e as outras seguem.
- Falta conferir em celular real, em leitor de tela e no Safari.

## 29/12/2026 — Terminal do Bitcoin: salas Hoje e Mercado em volta
- Seis das oito salas prontas. **Hoje**, que passa a abrir primeiro: variação do último dia, o que trocou de lado em 7 dias, agenda e uma linha de cada sala. **Mercado em volta**: correlação de 52 semanas com oito mercados, quadro de juro, inflação e dinheiro, M2 contra o preço e ether em bitcoins. Contas em `scripts/terminal/hoje.py` e `volta.py`; nenhuma fonte nova de dados.
- As datas da agenda são copiadas à mão em `scripts/terminal/agenda.json`, conferidas em 29/12/2026 nos calendários do Fed e do BLS e no Comunicado 45.452 do Banco Central. Revisão todo mês de dezembro.
- Revisão por dois avaliadores de IA que não viram a construção. Os achados mais sérios, já corrigidos: uma série externa parada segurava a publicação do Terminal inteiro, e a sala Hoje abriria vazia até a primeira coleta. Agora, sala com erro sai sozinha, com aviso na rotina, e sem os números de Hoje a página abre em Preço e custos.
- Conferência das correlações, dos retornos e das trocas de quatro indicadores com outro programa.
- Falta conferir em celular real, em leitor de tela e no Safari.

## 30/12/2026 — Terminal do Bitcoin: salas Quem compra e Derivativos
- As oito salas estão prontas. **Quem compra**: moedas por tamanho de endereço, uma empresa e quatro fundos dos EUA, e moedas movidas há pouco. **Derivativos**: taxa dos contratos perpétuos, contratos abertos, posições por grupo na CME e oscilação esperada pelas opções. Contas em `scripts/terminal/compra.py` e `derivativos.py`.
- Fontes novas: Binance Vision (só médias, CC BY-NC-SA 4.0) e CFTC, por rotina; SEC, à mão, em `documentos.json`. Termos lidos em 30/12/2026.
- Fora por falta de permissão para republicar: Deribit, OKX, Bybit, Coinbase, site da CME, Glassnode e CryptoQuant (os termos dela se contradizem).
- Revisão por um avaliador de IA que não viu a construção. Nenhum erro nas contas que ele pôde refazer. O achado mais sério, já corrigido: com a rede lenta, a sala Derivativos podia gastar o tempo da rotina e impedir a publicação das outras. Agora ela tem limite de 5 minutos e continua na coleta seguinte. Também corrigidos: histórico perdido quando uma série vencia, licença da Binance ausente no arquivo publicado e frases que sugeriam compra e venda.
- Sem segunda conferência: os números copiados da SEC e os valores da Binance contra os arquivos originais.
- Falta conferir em celular real, em leitor de tela e no Safari.

## 30/12/2026 — Terminal do Bitcoin: botão para atualizar os números da SEC
- Botões na sala Quem compra abrem um formulário no GitHub. A rotina não lê a SEC, que recusa a rede do GitHub: a pessoa digita, e ela confere, testa e abre um pedido de aprovação.

## 30/12/2026 — Terminal do Bitcoin: IBIT todo dia e quadro dos fundos corrigido
- O quadro dizia que os quatro fundos tinham 12 mil bitcoins a menos que no fim de 2025. Era o retrato de 30/09, já superado: só o IBIT perdeu quase 97 mil entre 30/09 e 28/12. O dono percebeu a defasagem.
- Agora o IBIT tem número diário (CoinBucha), o quadro trimestral diz há quantos dias é, e a soma dos quatro saiu.

## 30/12/2026 — Terminal do Bitcoin: números da SEC a partir de um aviso
- O dono achou o formulário trabalhoso. Agora um assistente que lê a SEC pode abrir uma issue `[SEC]` no modelo do RB 14, e a rotina `sec-aviso.yml` confere, testa e prepara o pedido de aprovação. Só vale issue da conta do dono, e o merge continua com ele.

## 30/12/2026 — Terminal do Bitcoin: botões da SEC saem da página
- O aviso mensal virou o caminho normal (testado na issue 148), e os botões só serviam ao dono num site público. Os dois formulários continuam na aba Actions do GitHub, como reserva.

## 31/12/2026 — Terminal do Bitcoin: Aula prática e roteiros para IAs
- Pedido do dono: uma análise guiada, como de professor, que também sirva de roteiro para uma IA e para um podcast. Entraram a Aula prática, a pasta `roteiros/`, o `AGENTS.md` e, a cada coleta, a leitura das duas salas em texto.
- Dois especialistas (ensino e mercado) orientaram; dois juízes e duas IAs, que só receberam o texto copiado, avaliaram. Corrigido por causa deles: a conta em dólares não separa contrato novo de preço menor; "mais vendidos" não vale para saldo comprado; troca de faixa vem antes de falar em donos; nível alto de taxa é lido mesmo sem mudança; o menor nível de Chicago olha a série inteira.
- Os dados dos painéis pessoais (Deribit) não entram: os termos só permitem uso pessoal.

## 31/12/2026 — Aula prática: comparação que não vira com um dia
- Defeito: a base era um dia só, quatro semanas antes. Depois de um susto, a conclusão mudava de lado de um dia para o outro. Agora a base é a média das leituras de três a cinco semanas antes, e o que muda de lado conforme o dia é dito como "depende do dia de comparação".
