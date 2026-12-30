# Calendário de manutenção — Monitor BESST

Horários em Brasília (UTC−3). "RB" = runbook em `runbooks/`. Ao concluir, registre em `registro.md`.

## Todo dia útil (2 minutos, opcional)
| Quando | O quê | Runbook |
|---|---|---|
| Depois das 22h30 | Abrir o painel e ler o selo do topo. Texto normal = "Fechamento do pregão de dd/mm/aaaa · atualizado …". Se aparecer "⚠ … a atualização automática atrasou" | RB 06 |

## Toda segunda-feira (10 minutos)
| O quê | Runbook |
|---|---|
| Aba **Actions** do GitHub: há execução com ✗ vermelho em "Atualizar Monitor BESST" ou "Atualizar qualidade financeira (BETA)" na semana? | RB 06 / RB 07 |
| `dados/besst/fundamentos.json`: o campo `gerado_em` tem menos de 48 h? (se não, o aceite está reprovando ou a rotina não roda) | RB 07 |
| Novos fatos relevantes de OPA, recuperação judicial, falência, incorporação, mudança de controle (a CVM atualiza o IPE toda semana) | RB 02 / RB 01 |

## Todo mês (1º dia útil)
| O quê | Runbook |
|---|---|
| Revisão completa de `situacoes_especiais.json` (encerrar casos, abrir novos) | RB 02 |
| Conferência rápida do controle acionário contra os dados abertos da CVM (registro cancelado, espécie de controle declarada, formulário novo). **Planejado:** uma rotina mensal fará isso e abrirá uma issue; enquanto não existir, rodar o roteiro do RB 01 §5.2 à mão | RB 01 |
| Conferir se algum papel com cotação passou a "sem cotação" (ou o contrário) | RB 03 |

## A cada 60 dias (no máximo)
| O quê | Próxima data-limite | Runbook |
|---|---|---|
| Revisão manual completa do controle acionário (campo `atualizado` de `estatais.json`). **Planejado:** aviso na página quando a revisão passar de 60 dias | **26/02/2027** (última: 28/12/2026). Fazer até **15/02/2027** | RB 01 |

## Trimestral — depois dos balanços (ITR/DFP)
Prazos legais: ITR até 45 dias após o fim do trimestre; DFP até 3 meses após o fim do exercício. Os arquivos de
Dados Abertos da CVM são atualizados **semanalmente**, por isso a conferência fica ~1 semana depois do prazo.

| Período | Prazo legal | Conferência | Runbook |
|---|---|---|---|
| 3T26 (ITR) | 14/11/2026 | **23/11/2026** | RB 08 (+ RB 03, RB 09) |
| 2026 (DFP) | 31/03/2027 | **07/04/2027** | RB 08 (+ revisão anual das faixas) |
| 1T27 (ITR) | 15/05/2027 | **24/05/2027** | RB 08 |
| 2T27 (ITR) | 14/08/2027 | **23/08/2027** | RB 08 |
| 3T27 (ITR) | 14/11/2027 | **22/11/2027** | RB 08 |

## Anual
| Quando | O quê | Runbook |
|---|---|---|
| **Dezembro** (a B3 publicou o calendário de 2026 em 04/12/2025) — a partir de ~05/12, concluir até 20/12 | Trocar os feriados provisórios do ano seguinte pelos oficiais da B3 e criar os provisórios do ano depois | RB 04 |
| **Dezembro** (próxima vez: até 20/12/2027) | Acrescentar as datas do ano seguinte (Fed, BLS e Copom) à agenda do Terminal do Bitcoin, em `scripts/terminal/agenda.json` | RB 14 |
| **Setembro** | Painel em tempo real: trocar os contratos DI que passam a vencer em menos de 90 dias (o primeiro é o DI1F2028, em 03/10/2027), reconferir símbolos | RB 11 |
| **Dia 1º de cada mês** | Workflow `testes-tempo-real.yml` confere vencimentos DI (> 90 dias) | RB 11 |
| **Trimestral** | Reler os termos do TradingView e registrar a data | RB 11 |
| **Trimestral** | Cotações do BESST: rodar `teste-simbolos.html` para papéis novos do universo e reler os termos do TradingView | RB 12 |
| **Trimestral** | Terminal de estudo do Bitcoin: reler os termos do Bitview e do Binance Vision e confirmar as licenças | RB 14 |
| **Trimestral** (próximas: até 15/02/2027, para a Strategy, e até 15/03/2027, para os fundos) | Terminal de estudo do Bitcoin: copiar dos documentos da SEC os bitcoins da Strategy e dos quatro fundos para `scripts/terminal/documentos.json` | RB 14 |
| Abril (com a DFP) | Revisar faixas do semáforo da qualidade financeira (Selic/custo de capital) — decisão do dono, ver `docs/monitor-besst/fase2-fundamentos.md` §5 | RB 08 §5.6 |
| Abril (com a DFP) | Revisão completa do universo (novas listagens nos 5 setores, deslistagens) | RB 03 |

## Com data marcada
| Data | O quê | Runbook |
|---|---|---|
| **29/01/2027** | Santander (SANB3, SANB4, SANB11): o leilão da oferta de troca é na véspera, às 15h. Escrever o resultado, ou a nova data, no texto do caso | RB 02 §5.3 |
| **02/03/2027** | Santander: o prazo dos demais acionistas acaba em 01/03. Remover o caso, se a empresa continuar listada | RB 02 §5.3 |

## Por evento (sem data)
| Gatilho | Runbook |
|---|---|
| Selo ⚠ de atraso; execução vermelha em "Atualizar Monitor BESST" | RB 06 |
| "NÃO PUBLICADO. Falhas no aceite" na rotina de qualidade | RB 07 |
| `sem_mapeamento` não vazio no aceite ou `"erro": "sem CD_CVM"` em algum papel | RB 05 |
| Alerta `lacuna_proventos` novo, ou status "Abaixo do teto · conferir dados" | RB 09 |
| Execução vermelha em "Atualizar Terminal do Bitcoin" nas duas tentativas do dia, ou aviso de atraso na página | RB 14 |
| Fato relevante de OPA, RJ, falência, incorporação, mudança de ticker | RB 02 + RB 03 (+ RB 01 se mudar o controle) |
| Privatização, venda de controle, mudança de controlador | RB 01 |
| Novo halving do Bitcoin (a cada 210 mil blocos; o próximo é o bloco 1050000) | Sem runbook: acrescentar a data, em UTC, em `scripts/mercados/eventos.json`, em `monitor/mercados/conjuntos.json` (`eventos`), em `monitor/por-mercado/paineis.json` (`halvings`) e na lista fixa de `test_eventos_halvings`, em `tests/test_mercados.py`, que trava a coleta. `tests/test_por_mercado.py` acusa se uma das listas ficar para trás |
