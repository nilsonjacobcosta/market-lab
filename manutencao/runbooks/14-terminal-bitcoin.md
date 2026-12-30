# RB 14 — Terminal de estudo do Bitcoin: coleta parada, reprovada ou com o passado mudado

> Material educativo. Nada aqui é recomendação de investimento. Não crie tokens nem credenciais.

**Última revisão deste runbook:** 2026-12-30 · **Responsável:** dono do repositório (ou IA em nova sessão)

## 1. Objetivo
Manter o `terminal.json` da branch `dados-terminal` com o último dia completo, ou deixar a página avisando com clareza quando não estiver.

## 2. Quando fazer (gatilhos)
- Por evento: workflow "Atualizar Terminal do Bitcoin" vermelho, ou a página com "ATENÇÃO: a última coleta tem N dias" (a partir de 5 dias).
- Uma execução vermelha isolada não pede ação: há duas por dia, e a segunda cobre a primeira.
- Todo mês de dezembro: acrescentar em `scripts/terminal/agenda.json` as datas do ano seguinte (Fed, BLS e Copom), lidas nos endereços que estão no próprio arquivo, e mudar `conferido_em`. A página e um aviso da rotina dizem quando faltam menos de 45 dias para uma lista acabar.
- Trimestral: atualizar `scripts/terminal/documentos.json` (passo 6). A empresa vence 120 dias depois da data do documento, e os fundos, 230; a rotina avisa 30 dias antes, e, vencido, o número sai da página.
- Trimestral: reler os termos de reúso da CoinBucha (`https://coinbucha.com/methodology`).
- Trimestral: reler os termos do Binance Vision. A permissão depende de o site seguir gratuito, sem anúncio e sem oferecer a base para download.
- Trimestral: conferir se algum desses órgãos mudou uma data; e reler os termos do Bitview (`https://bitview.space/terms`) e confirmar que os dados seguem sob CC BY 4.0.

## 3. Arquivos afetados
| Arquivo | Campos que mudam | Quem lê |
|---|---|---|
| `scripts/terminal/catalogo.json` | séries, contas, faixas | coleta, aceite e testes |
| `scripts/terminal/aceite.py` | limites do aceite | workflow |
| `scripts/terminal/agenda.json` | datas dos eventos | coleta |
| `scripts/terminal/documentos.json` | bitcoins da empresa e dos fundos, datas, links e `conferido_em` | coleta |
| branch `dados-terminal`, arquivo `terminal.json` | publicado pelo workflow | `monitor/terminal-bitcoin/` |

## 4. Fontes, em ordem de confiança
| Ordem | Fonte | Observação |
|---|---|---|
| 1 | Bitview, `https://bitview.space/api/series/bulk?series=…&index=day1` (verificada em 2026-12-25, no GitHub Actions) | sem cadastro; resposta de até 320 mil bytes, por isso as séries vão de duas em duas |
| 1 | CFTC, conjuntos `gpe5-46if` (futuros) e `yw9f-hn96` (futuros com opções); Binance Vision, `https://data.binance.vision/` (verificados em 2026-12-30, no GitHub Actions) | sem cadastro; só para a sala Derivativos. A primeira coleta baixa cerca de 600 arquivos; as seguintes, só os novos |
| 2 | Coin Metrics e Yahoo, pela branch `dados-mercados` | só conferência; ver RB 10 |

Descrição de cada série: `https://bitview.space/api/series/NOME`.

## 5. Passo a passo
1. Abra Actions → "Atualizar Terminal do Bitcoin" → última execução e veja qual passo falhou.
2. **Coleta ("NÃO GRAVADO")**
   - Erro de rede ou HTTP: aguarde a próxima execução. Se durar mais de 2 dias, abra o site do Bitview e veja se ele está no ar.
   - "séries com fins diferentes" ou "sem valor no último dia": a fonte está recalculando. Aguarde.
   - "não bate com preço ÷", "não bate com a média", "não bate com a série da fonte" ou "mudou de unidade": a fonte mudou uma definição. Leia a descrição da série, corrija a conta em `coletar_terminal.py` e a regra na ficha, em `textos.json`. Não afrouxe a conferência para passar.
   - "não bate com a conta refeita" ou "linha de referência sem conferência": o mesmo caso, para True Market Mean, CVDD, Vaulted, Balanced, Delta e média de 50 semanas. A conta está em `refazer_referencias`, e a regra na ficha, em `referencias` de `textos.json`.
   - "hashrate_sma_… não bate", "hash_price não bate", "fee_share_1m não bate" ou "a contagem de blocos andou para trás": o mesmo caso, para a sala Mineração e blocos. As contas estão em `mineracao.py`.
   - Aviso "Laboratório", "Hoje", "Mercado em volta", "Quem compra" ou "Derivativos" "fora desta coleta": a publicação das outras salas segue. Leia o erro no registro da execução.
   - "laboratório: …", no aceite: as contas estão em `laboratorio.py`, e a regra de cada uma, em `monitor/terminal-bitcoin/protocolo-laboratorio.md`. Não mude uma regra para o resultado mudar; se houver erro, corrija e registre no fim do protocolo, com data e motivo.
   - "hoje: …" ou "mercado em volta, …", no aceite: as contas estão em `hoje.py` e `volta.py`. A coleta tira a sala com erro e publica as outras; o motivo está no aviso da execução. Mercado que some da página está sem dado recente em `mercados.json`; ver RB 10.
   - "quem compra: …" ou "derivativos: …": as contas estão em `compra.py` e `derivativos.py`. A sala com erro sai, e as outras são publicadas. Uma fonte de derivativos fora do ar não apaga as outras: o que já estava publicado dela segue até vencer. "o tempo acabou": a rede estava lenta, e a próxima coleta continua dali. A primeira pode precisar de duas ou três rodadas. "fora do esperado": o valor do arquivo saiu do teto (`TETOS`) e ficou sem ponto; compare com o arquivo original antes de mudar o teto.
   - "fundo IBIT: …": a CoinBucha não respondeu, ou trouxe um número estranho. O que estava publicado segue por até 10 dias. Confira a posição na página do fundo antes de mudar um limite em `fundo.py`.
   - "nenhum recorde ficou mais de um ano": a série de maior preço mudou. Compare `price_drawdown` com o site do Bitview.
   - "domingos sem valor em algum indicador": a fonte está com muitos furos. Alguns dias sem valor passam (até 2% dos domingos). Se durar mais de uma semana, veja na descrição da série se ela mudou de começo e avise na página antes de aumentar `SEM_VALOR`.
3. **Aceite ("REPROVADO")**
   - "semanas já publicadas mudaram" ou "dias já publicados mudaram": a fonte recalculou o histórico, ou errou nos últimos meses. Compare o `terminal.json` publicado com o novo e procure o motivo na descrição da série ou nas notas de versão do Bitview. Se fizer sentido, rode o workflow à mão com "aceitar revisão" e registre em `registro.md`.
   - "% de diferença contra Yahoo Finance" ou "Coin Metrics": veja qual das duas fontes errou. Não publique com "aceitar revisão": essa opção não vale para esta conferência, de propósito.
   - "escada: preço ÷ … dá": uma referência em dólares não bate com o indicador dela. É erro de unidade ou de série trocada, na fonte ou em `catalogo.json`.
   - "referência … fora da faixa", "contagem de dias incoerente" "os períodos não somam os dias abaixo" ou "ciclos: …": erro na conta das linhas da sala Preço e custos. "Aceitar revisão" não libera, de propósito.
   - "mineração: …": uma regra da rede não fechou (halving, ajuste) ou um valor saiu da ordem de grandeza. "Aceitar revisão" não libera, de propósito.
   - "pontos sem valor" ou "sem dado no último ponto": furos demais na fonte. "Aceitar revisão" não libera este caso, de propósito. Aguarde; se durar mais de uma semana, siga a mesma regra dos domingos sem valor.
   - "salto fora do comum no último dia": compare com o site do Bitview. Se o valor se confirmar, ele sai sozinho no dia seguinte; para publicar antes, rode à mão com "aceitar revisão".
   - "fora da faixa": valor absurdo ou recorde de verdade. Só mude a faixa do catálogo depois de conferir o valor em outra fonte.
4. **Aviso "a segunda fonte parou":** a publicação segue, e a página diz até quando preço e custo foram conferidos. A causa está na coleta de Mercados e ciclos (RB 10).
5. **"o bloco grande se dividiu" na página:** não é erro. A conta do dia deixou de juntar os 11 indicadores da primeira família. Se durar meses, reveja as famílias em `textos.json`.

6. **Documentos da SEC.** O caminho normal é o aviso mensal, descrito abaixo. A reserva são dois formulários no GitHub (*Actions → SEC — atualizar os números… → Run workflow*), para quando o aviso falhar ou a mudança passar de 50%: digite os números e os links, e a rotina confere, testa e abre um pedido de aprovação. O site só muda depois do merge e da coleta seguinte. Rotinas: `sec-strategy.yml` e `sec-fundos.yml`; as regras estão em `scripts/terminal/atualizar_documentos.py`. Se o GitHub não deixar a rotina abrir o pedido, ela dá o link; para liberar, *Settings → Actions → General → Allow GitHub Actions to create and approve pull requests*.
   **Por aviso.** `sec-aviso.yml` faz o mesmo a partir de uma issue aberta pela conta do dono do repositório, com o título começando por `[SEC]`. É o caminho do assistente que lê a SEC uma vez por mês. A rotina responde na própria issue: ou diz o que recusou, ou dá o link do pedido de aprovação. Pode vir só o bloco da Strategy, só o dos fundos ou os dois; se um for recusado, nada é gravado. Mudança maior que 50% só passa pelo formulário. Modelo, sem nenhuma outra linha:

   ```
   strategy_data: 27/12/2026
   strategy_bitcoins: 855.000
   strategy_custo_total: 64,42
   strategy_custo_medio: 75.340
   strategy_link: https://www.sec.gov/Archives/edgar/data/1050446/…
   strategy_fim_de_ano: (só na 1ª vez de cada ano: bitcoins em 31/12 do ano anterior)
   strategy_link_fim_de_ano: (só na 1ª vez de cada ano)
   fundos_data: 31/12/2026
   fundos_ibit: …
   fundos_fbtc: …
   fundos_gbtc: …
   fundos_mini: …
   fundos_link_ibit: https://www.sec.gov/Archives/edgar/data/1980994/…
   fundos_link_fbtc: https://www.sec.gov/Archives/edgar/data/1852317/…
   fundos_link_gbtc: https://www.sec.gov/Archives/edgar/data/1588489/…
   fundos_link_mini: https://www.sec.gov/Archives/edgar/data/2015034/…
   ```
   O que procurar em cada documento: abra no navegador a lista de documentos da empresa ou do fundo em `sec.gov` e copie, um a um:
   - Strategy: o 8-K mais recente com a tabela de bitcoins (quantidade, custo total e custo médio) e a data a que ele se refere. Em fevereiro, acrescente o fim do ano em `fins_de_ano`.
   - Fundos (IBIT, FBTC, GBTC e Grayscale Mini): no 10-Q ou 10-K, os bitcoins no fim do trimestre e no fim do ano anterior. Os quatro têm de ter a mesma data.
   - Troque os links e `conferido_em`. O aceite confere se custo total ÷ bitcoins dá o custo médio.
   - A SEC recusa rotinas que saem da rede do GitHub. Não contorne: a leitura é à mão.

## 6. Como validar
```bash
python3 -m unittest tests/test_terminal_coleta.py tests/test_terminal.py
node --test tests/terminal.test.js
npm i --no-save jsdom@26.1.0 && node --test tests/terminal_pagina.test.js
python3 scripts/terminal/gerar_amostra.py /tmp/t.json && python3 scripts/terminal/aceite.py /tmp/t.json --amostra
```
Depois da publicação, abra a página e confira o "Último dia completo", no alto.

## 7. Como publicar (commit)
```bash
git add scripts/terminal monitor/terminal-bitcoin tests/test_terminal_coleta.py tests/terminal_pagina.test.js
git commit -m "Manutenção: Terminal do Bitcoin — <resumo> (fonte: <documento>)"
git pull --rebase && git push
```
Acrescente a linha em `manutencao/registro.md` no mesmo commit.

## 8. Se a fonte mudar ou falhar
- Bitview fora do ar por mais de uma semana: a página segue com a última coleta e o aviso de atraso. Não troque de fonte sem refazer a conferência: outros sites usam cortes de idade e preços diferentes.
- Bitview com outra licença: parar a coleta e avaliar antes de publicar de novo.
- O que **nunca** fazer: publicar um `terminal.json` com dias misturados ou preencher uma série com outra fonte sem dizer na página.

## 9. Registro de execuções
Em `manutencao/registro.md`.

## 10. Riscos e cuidados
- A branch `dados-terminal` cresce a cada dia (cerca de 0,2 MB por arquivo, 0,08 MB comprimido). Se pesar, faça o squash do histórico dela: não há código ali.
