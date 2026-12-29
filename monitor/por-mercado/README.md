# Um mercado por vez

**Status:** em teste. Usa a mesma coleta de [Mercados e ciclos](../mercados/README.md) (branch `dados-mercados`); não tem coleta própria.

## Para que existe

Cada painel do market-lab trata de um tema. Quem queria entender um mercado precisava juntar pedaços de vários deles. Esta seção faz o caminho inverso: abre um mercado de cada vez e põe lado a lado o que estava separado.

- **Brasil, EUA, Europa, Japão e China:** os mesmos quatro números (inflação, juro, moeda e bolsa) e os mesmos três cartões, que ligam o juro a cada um dos outros. A inflação vem primeiro porque é o motivo do juro.
- **Bitcoin:** quatro números e três perguntas próprias, porque não há banco central.
- **Pergunta rápida:** uma por cartão, para conferir a leitura. A explicação aparece na hora; não há nota, e nada é guardado.
- **Comparar:** as respostas dos cinco mercados na mesma tabela, com o que se repete e o que muda. Tabela e frases saem dos dados. No fim, ela leva às páginas que seguem uma pergunta.
- **Para aprofundar:** até cinco ligações por painel para as páginas que já existem.

Endereço direto de cada painel: `?painel=brasil`, `eua`, `europa`, `japao`, `china`, `bitcoin` ou `comparar`.

**Regra para não crescer:** até três cartões e cinco ligações por painel (há teste). Um cartão novo entra no lugar de outro, que desce para Mercados e ciclos.

**Um país novo** só entra se passar em quatro perguntas: ensina algo que nenhum painel mostra? Tem dado gratuito com pelo menos 20 anos? Cabe no mesmo molde, sem regra nova? Um leigo acha a resposta em um minuto, sem ajuda? O Japão entrou em dezembro de 2026 pelo que só ele mostra: juro perto de zero por mais de 20 anos e preços em queda. A China entrou no mesmo mês, pelo câmbio que o banco central administra e pelo juro que é de empréstimo, e não de um dia.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `paineis.json` | Textos, séries, pesquisa e ligações de cada painel. É aqui que se muda um texto |
| `calculos.js` | Contas puras: semanas, ciclos do juro, períodos, marcas dos eixos |
| `cartoes.js` | Junta textos e dados e monta números, cartões e a comparação. Sem DOM e sem rede |
| `grafico.js` | Desenha o gráfico em canvas e lê o cursor, por toque, mouse ou setas |
| `perguntas.js` | Pergunta com resposta na hora |
| `comum.js` | Carga dos dados, data da coleta e textos de fonte e pesquisa |
| `estilo.css` | Cores e medidas |
| `pagina.js` | Carrega os dados, escreve a página e cuida das abas e do endereço |

`calculos.js`, `cartoes.js`, `grafico.js`, `perguntas.js`, `comum.js` e `estilo.css` também servem a [Antes e depois da alta do juro](../alta-do-juro/README.md), a [Quanto rendeu de verdade?](../quanto-rendeu/README.md), a [Crises no mundo](../crises/README.md) e o [Terminal de estudo do Bitcoin](../terminal-bitcoin/README.md): uma mudança neles pede os testes das cinco páginas.

A distância do maior fechamento do Bitcoin usa a mesma função de Mercados e ciclos (`../mercados/calculos.js`).

## Regras das contas

- **Semana.** O Yahoo data a barra semanal pelo começo da semana: sábado nos índices, segunda no câmbio e no Bitcoin. A página leva cada barra para o último dia da própria semana, e assim as séries se alinham. A cotação mais recente fica com o dia real; no fim de semana, quando a fonte só traz a barra, o texto diz "na semana até".
- **Juro básico.** Meta Selic; teto da faixa do Fed; taxa de depósito do BCE; juro de um dia do Banco do Japão; na China, o juro de referência dos empréstimos de um ano. As cinco são reduzidas ao fim de cada semana e de cada mês. "Há um ano" é o juro que valia no fim daquela semana.
- **Japão sem juro fixado.** Em três épocas o Banco do Japão controlou a quantidade de dinheiro, e não o juro. A série completa essas épocas com o que os documentos dele dizem: zero até ago/2000 e de mar/2001 a mar/2006; de abr/2013 a set/2016, o último valor fixado e, desde fev/2016, a taxa negativa. Os documentos e a conferência estão no [README de Mercados e ciclos](../mercados/README.md#séries-e-fontes).
- **China: juro de empréstimo.** O BIS acompanha, até 19/08/2019, a taxa dos empréstimos de um ano fixada pelo banco central e, desde 20/08/2019, a LPR, a média informada pelos bancos. As duas costumam ficar acima do juro de um dia do mesmo país. Por isso a diferença para a inflação e a contagem de meses não têm a mesma régua dos outros mercados, e `nota_comparar` escreve isso em cada resposta da aba Comparar e em "O que muda". O banco central mudou de juro principal em 02/11/2026, para o de um dia; com tão pouca história, ele só é citado na regra.
- **China: câmbio.** O dólar ficou parado perto de 8,28 yuans até [21/07/2005](https://www.frbsf.org/research-and-insights/publications/economic-letter/2005/09/a-look-at-china-new-exchange-rate-regime) e perto de 6,83 de meados de 2008 a [19/06/2010](https://nanjing.pbc.gov.cn/english/130724/2025080815071230234/index.html). A alta de juro de 2004 a 2007 começou nove meses antes do fim da primeira época. Ela fica na conta, porque a variação aconteceu, com o aviso no resumo, em "Como ler" e na regra.
- **Ciclo.** Sequência de mudanças do juro na mesma direção. A variação compara o último fechamento semanal antes da primeira decisão com o da semana da última, e juro parado não a estica: o número de uma alta não muda quando vem o corte. Uma alta só se encerra, e entra na contagem, no primeiro corte. O resumo traz à parte a variação do começo do último ciclo até hoje. Ciclo que começou antes dos dados aparece no gráfico, sem número e fora da conta.
- **Normal.** Nos cartões de bolsa e no do dólar em reais, cada alta é comparada com a mediana da variação de todos os períodos com o mesmo número de semanas que cabem na série. Esses períodos se sobrepõem e incluem as próprias altas, e o normal muda um pouco a cada coleta. No DXY, no euro e no dólar em ienes e em yuans ele fica perto de zero e não é mostrado. É uma comparação, e não uma prova: são poucas altas.
- **Data da decisão.** Os preços reagem à decisão, e não ao dia em que o juro novo passa a valer. No Fed e no Banco Central do Brasil os dois caem na mesma semana. O BCE, desde março de 2004, decide na quinta-feira e o juro novo só vale na quarta seguinte; por isso as contas de ciclo usam a quinta-feira anterior (`decide_antes_desde`). O corte de 8/10/2008 não aparece na série: no dia seguinte, o BCE estreitou o corredor e a taxa de depósito voltou ao nível anterior ([comunicado do corte](https://www.ecb.europa.eu/press/pr/date/2008/html/pr081008.en.html), [comunicado do corredor](https://www.ecb.europa.eu/press/pr/date/2008/html/pr081008_2.en.html)). Isso não muda nenhuma alta. No Banco do Japão, desde 2024, o juro novo vale no dia útil seguinte. A série guarda esse dia, e o que passa a valer em uma segunda conta como decidido na sexta anterior (`vale_no_dia_util_seguinte_desde`). Só um feriado no Japão entre os dois dias pede uma linha à mão em `decisao_de`, no formato `"AAAA-MM": "AAAA-MM-DD"`, com o mês em que a mudança aparece na série e o dia da decisão ([comunicados](https://www.boj.or.jp/en/mopo/mpmdeci/index.htm)), como em set/2026. Sem ela, a conta termina uma semana depois. Na China, as mudanças que abriram e fecharam as altas valeram na mesma semana do anúncio, feito na véspera, à noite; o BIS data duas mudanças do meio da queda atual (ago/2022 e ago/2023) no fim de semana anterior ao anúncio, o que não muda nenhum número.
- **Mesmo tempo.** Com uma alta em andamento, o resumo diz onde estavam, com o mesmo número de semanas, as anteriores que chegaram a durar isso.
- **Alta de uma decisão só.** Depois de encerrada, aparece no gráfico, sem número e fora da conta: não há um "enquanto o juro subia" para medir. É o caso da alta do Japão em ago/2000. Entre a decisão e o primeiro corte, sete meses depois, o Nikkei 225 caiu 24%; a semana da decisão, sozinha, diria +3%.
- **Altas ao mesmo tempo.** A soma dos cinco mercados diz quantas altas coincidiram no tempo com a de outro. Elas valem como menos casos.
- **Juro e inflação.** Juro em vigor no último dia do mês menos a inflação em 12 meses daquele mês, desde 2001. É a inflação que já passou, não a esperada.
- **Moeda local.** No Brasil, no Japão e na China a série é o preço do dólar; quando ela cai, a moeda local ganhou valor. Na tabela Comparar, a variação da moeda local é a do inverso desse preço: se o dólar sobe 100%, o real perde 50%. Nos EUA vale o DXY; na zona do euro, o euro em dólares.
- **Bitcoin e halvings.** A comparação usa a semana com o mesmo número de dias depois de cada halving, enquanto ela cai antes do halving seguinte. As datas são as de `scripts/mercados/eventos.json` (há teste); depois de um halving novo, é preciso acrescentá-lo aqui e lá.
- **Bitcoin abaixo do custo.** Fechamento semanal abaixo do preço realizado; volta acima por até 13 semanas conta como o mesmo período, que só então se encerra. O custo sai com um dia de atraso: na semana em curso, o preço é comparado com o último custo divulgado.
- **Mesmo lado.** Em quantas das últimas 52 semanas o Bitcoin e o Nasdaq 100 subiram ou caíram juntos. O fundo colorido marca 34 ou mais (65%); quedas de até quatro semanas não interrompem a faixa, e períodos de menos de quatro semanas não aparecem. Em uma janela só, o acaso chega a isso em menos de 2,5% das vezes. O gráfico olha centenas de janelas sobrepostas: em 20 mil históricos sorteados de 640 semanas, 48% tiveram ao menos uma faixa. Por isso a legenda só descreve a contagem.
- **Uma casa abaixo de 1%.** As variações dos ciclos saem em número inteiro; as menores que 1%, com uma casa. Sem isso, uma queda de 0,1% apareceria como "caiu 0%".
- **Série atrasada.** Quando uma série vem de uma coleta anterior, o número, o cartão e a comparação avisam e dão a data do último dado. Série ausente ou com dado inesperado vira aviso só no cartão dela.

## Fontes

As séries, os endereços e as licenças estão no [README de Mercados e ciclos](../mercados/README.md#séries-e-fontes); cada cartão repete a fonte, o código e a data do último dado. As pesquisas citadas têm autor, ano, periódico e DOI em `paineis.json`, com o nível de evidência por extenso.

## Limites

- Os cartões mostram o que aconteceu ao mesmo tempo, e não a causa. São poucos ciclos: de um a oito por gráfico na coleta de 29/12/2026, e dez das 16 altas somadas em Comparar coincidiram no tempo com outra.
- Os valores vêm arredondados a quatro algarismos e podem diferir um pouco dos de outros painéis, como o de Ativos.
- O Ibovespa inclui dividendos; S&P 500, Euro Stoxx 50, Nikkei 225 e Xangai Composto, não. Nada é descontado da inflação.
- O dólar em reais começa em março de 2006, porque a fonte tem uma falha entre 2004 e 2006. O Euro Stoxx 50 começa em 2007.
- O preço realizado é da Coin Metrics, sob CC BY-NC 4.0 (uso não comercial). Se ele faltar, o cartão avisa e os outros seguem.
- Os números das pesquisas vieram do resumo ou do texto de cada artigo, em 24, 25 e 29/12/2026; não foram recalculados.
- Quatro frases do painel do Japão falam de períodos já fechados e foram contadas nos dados de 28/12/2026: o juro não passou de 0,5% de 2001 a 2024; nesses anos, 119 de 288 meses tiveram inflação negativa; o Nikkei 225 caiu 43% da primeira semana de 2000 à última de 2012 e subiu 287% daí até a última de 2024.
- No painel da China, uma frase fala de período já fechado e foi contada nos dados de 29/12/2026: na última semana de 2025, o Xangai Composto estava 33% abaixo do maior fechamento semanal, o de out/2007 (35% abaixo do maior fechamento diário).
- A pergunta rápida do Xangai Composto diz que a economia da China cresceu em todos os anos de 2008 a 2025: é o PIB oficial, a preços constantes; o menor crescimento foi o de 2020, pouco acima de 2% ([OCDE, pelo FRED](https://fred.stlouisfed.org/data/CHNGDPRAPSMEI)).
- O dólar em yuans é o da publicação H.10 do Federal Reserve, que sai uma vez por semana: pode ter mais de uma semana de atraso.

## Como acrescentar ou trocar um cartão

1. Em `paineis.json`, escolha o painel e escreva o cartão com um dos tipos: `ciclos` (tema `bolsa` ou `moeda`), `inflacao`, `halvings`, `custo` ou `mesmo_lado`. Um tipo novo é uma função em `cartoes.js`, registrada em `TIPOS`.
2. Todo cartão tem pergunta, como ler, o que não diz, regra e uma pergunta rápida (`rapida`). `completas` leva aos gráficos inteiros em outra página, quando eles existem. Com `"normal": true`, um cartão de ciclos ganha a comparação com o normal. Pesquisa citada leva nível e DOI conferido na fonte.
3. Rode os testes abaixo. Eles recusam palavra vetada no site, ligação quebrada, valor atual escrito à mão e cor fora das variáveis.

## Como testar

```
python3 -m unittest tests/test_por_mercado.py
node --test tests/por_mercado.test.js
python3 scripts/mercados/gerar_amostra.py     # dados sintéticos, os mesmos de Mercados e ciclos
python3 -m http.server                        # abrir http://localhost:8000/monitor/por-mercado/
```

Material educativo. Não é recomendação de investimento. Rentabilidade passada não garante resultado futuro.
