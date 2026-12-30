# Terminal de estudo do Bitcoin

**Status:** em teste. Coleta própria, todo dia, em dois horários (o segundo cobre uma execução perdida), na branch `dados-terminal`.

## Para que existe

Os terminais de Bitcoin mostram dezenas de indicadores lado a lado, sem dizer quais repetem a mesma informação, quais já foram testados por alguém e o que cada um não diz. Esta página faz o caminho de quem estuda:

A página tem oito salas, uma por pergunta. Quatro estão prontas; as outras aparecem em itálico, com a lista do que está planejado.

**Sala Preço e custos**

- **Preço e linhas de referência:** até 11 linhas em dólares que se ligam e desligam (quatro custos, três médias e quatro modelos), em 12 meses, 5 anos ou tudo.
- **Os níveis, do mais alto ao mais baixo:** dez deles, com a distância até o preço, em quantos dias desde 2012 o preço fechou abaixo e a maior distância. No modo Iniciante, no lugar da tabela, a escada com seis referências.
- **Relógio do ciclo:** há quantos dias foi o topo, e em que dia vieram o menor fechamento e o novo recorde nos ciclos anteriores.
- **As quedas, uma sobre a outra:** a distância do maior preço, dia a dia depois de cada topo.
- **Ficha das cinco linhas que não vêm de um indicador:** True Market Mean, CVDD, Vaulted, Balanced e Delta.

**Sala Mineração e blocos**

- **Força de mineração:** a média de 7 dias, a distância do recorde e as médias de 30 e de 60 dias.
- **Quem paga os mineradores:** a parte das taxas em 30 dias e a receita por dia.
- **Próximo corte pela metade:** blocos que faltam e a data, com um bloco a cada 10 minutos.
- **Os blocos:** tempo entre eles, espaço usado e transações por dia.
- **Dificuldade** e **Quanto rende minerar**, nos modos Avançado e Mesa: os últimos 12 ajustes e a receita por PH/s.
- **Sete fichas,** uma para cada medida.

**Sala Laboratório**

- **Teste uma regra:** 13 regras, entre elas dois placebos, em 6 meses, 1 ano e 2 anos. Primeiro os alarmes falsos e os sustos; depois, a comparação com 10.000 sorteios de datas.
- **Quando a regra apareceu:** cada caso no gráfico e na tabela, inclusive os que ainda não completaram o prazo.
- **Todas as regras de uma vez,** nos modos Avançado e Mesa, com quantas passariam só por sorte.
- **Quedas parecidas:** o que veio depois de quedas de 30% a 80%.
- **Aportes mensais, em reais,** contra a Selic, com todos os começos possíveis de 3 anos.

O que se testa foi fixado antes dos resultados, em [`protocolo-laboratorio.md`](protocolo-laboratorio.md).

**Sala Rede**

- **Os indicadores, por pergunta:** 20 indicadores em seis famílias. Cada linha traz a resposta em palavras, e não só o número. No modo Iniciante, um indicador por família; no Avançado, todos, com a posição de 30 dias antes e o que a pesquisa achou; no Mesa, os 20 em uma grade, com os últimos 12 meses e um filtro para os que estão nos extremos.
- **Ficha de cada indicador:** pergunta, valor, resposta em palavras, lugar no próprio histórico, como ler, o que não diz, gráfico, pesquisa com nível de evidência, quem conta história parecida, pergunta rápida, períodos abaixo da linha, menor e maior de cada época, regra e fonte. O botão do fim leva à pergunta seguinte, até o mapa.
- **20 indicadores não são 20 informações:** o mapa de correlação entre eles.
- **O que já foi conferido com uma segunda fonte.**

Endereços diretos: `?sala=rede` abre uma sala, `?modo=avancado` e `?modo=mesa` abrem um modo, e `#mvrv` abre a ficha do MVRV (os nomes estão em `textos.json`). Os endereços de antes das salas continuam valendo: `?modo=avancado` sem sala abre a Rede. No teclado, 1 a 8 trocam de sala, e `/` leva à busca; um botão no fim da página desliga os atalhos.

**Regra para crescer:** nível ou indicador sem ficha completa não entra (há teste).

## Arquivos

| Arquivo | O que faz |
|---|---|
| `textos.json` | Famílias, fichas, pesquisas e frases. É aqui que se muda um texto |
| `contas.js` | Junta textos e dados e monta a escada, as famílias, o mapa, a conferência, as fichas e a busca. Sem DOM e sem rede |
| `precos.js` | A sala Preço e custos: tabela, relógio, quedas e fichas das linhas de referência |
| `mineracao.js` | A sala Mineração e blocos: cartões, gráficos e fichas |
| `laboratorio.js` | A sala Laboratório: textos do teste, quedas e a conta dos aportes, que depende do que a pessoa escolhe |
| `protocolo-laboratorio.md` | O que o Laboratório testa e como, fixado antes dos resultados. Mudança entra no fim, com data e motivo |
| `linhas.js` | Gráfico de várias linhas em SVG, com o nome na ponta e leitura pelo teclado |
| `pagina.js` | Escreve a página, cuida das salas, do modo, da busca e das fichas |
| `estilo.css` e `salas.css` | Os tons do laranja do Bitcoin e as peças próprias; as salas e os modos |
| `../por-mercado/` | Peças comuns: `grafico.js`, `cartoes.js`, `calculos.js`, `perguntas.js`, `comum.js`, `estilo.css` e os nomes dos níveis de evidência |
| `../../scripts/terminal/` | A coleta: `catalogo.json` (de que séries sai cada indicador), `contas.py`, `mineracao.py` e `laboratorio.py` (contas dessas duas salas), `coletar_terminal.py`, `aceite.py` e `gerar_amostra.py` |

Uma mudança nas peças de `../por-mercado/` pede os testes das cinco páginas que as usam.

## Regras das contas

- **Dia.** Das 0h às 0h, em UTC (das 21h às 21h, em Brasília). O último dia que a fonte entrega é sempre cortado, porque pode estar pela metade.
- **Preço ÷ custo e afins.** Saem das séries do Bitview: preço ÷ médias de 200 dias e de 1.400 dias; valor realizado das moedas com menos de 150 dias ÷ valor realizado total; valor de mercado ÷ o que os mineradores já receberam. NUPL é calculado como 1 − 1 ÷ MVRV.
- **Janela de 7 dias.** SOPR, STH SOPR, LTH SOPR e sell-side risk usam as séries da fonte que somam os últimos 7 dias (`_1w`). Não é a média de sete razões diárias, que dá a um dia de pouco movimento o mesmo peso de um dia cheio: em 25/12/2026, ela daria 1,08 para o LTH SOPR (lucro), e a conta certa dá 0,70 (prejuízo).
- **Posição no histórico.** Em quantos por cento dos dias, desde 01/01/2014, o valor foi menor ou igual ao de hoje. A média de 200 semanas só existe desde 15/06/2014.
- **Resposta em palavras.** Onde há linha (1, ou zero), o lado e a distância dela. Onde não há, a posição no histórico: abaixo de 25, baixo; acima de 75, alto (no RHODL, menos ou mais que na maioria dos dias). A Liveliness compara com 30 dias antes.
- **Desde quando está neste nível.** O primeiro dia do trecho atual com valor igual ou mais extremo que o de hoje, e a última vez antes dele, na série inteira. Uma pausa de até 91 dias seguidos fora do nível não interrompe o trecho.
- **Períodos abaixo da linha.** Contados dia a dia. Volta de até 91 dias conta como o mesmo período; por isso a tabela traz a duração e, ao lado, os dias que ficaram de fato abaixo. Entram os que terminaram de 2012 em diante.
- **Épocas.** Menor e maior resultado da conta entre um halving e o seguinte. As datas são as de `scripts/mercados/eventos.json`.
- **Correlação.** De postos (Spearman), nos domingos desde 15/06/2014. Os grupos saem de um agrupamento por ligação média, que olha só o tamanho da correlação, positiva ou negativa. As famílias da página são uma forma de organizar perguntas e não mudam com a conta do dia; se o bloco grande se dividir, a página avisa.
- **Cerca de 2 indicadores.** Razão de participação: a soma dos autovalores da matriz de correlação, ao quadrado, dividida pela soma dos quadrados. Outras fórmulas dão números maiores. A correlação é entre níveis; entre variações de uma semana para a outra ela é menor.
- **Quarto mais baixo.** Usa o histórico inteiro da amostra, inclusive o que ainda não existia em cada data. A comparação com o acaso supõe 20 indicadores independentes, cada um com 25% de chance (binomial).
- **Linhas de referência.** A coleta refaz cada uma com séries mais simples da mesma fonte e só publica se a diferença ficar abaixo de 1,5% em todos os dias desde 2012 (a partir de 2014, ela não passou de 0,21% em 28/12/2026):
  - True Market Mean = (valor realizado − o que os mineradores receberam) ÷ (oferta × Liveliness);
  - CVDD = preço transferido × oferta ÷ 6 milhões, e preço transferido = soma de (dias destruídos × preço) ÷ (oferta × idade do mercado). Os 6 milhões são um ajuste escolhido pelo autor;
  - Vaulted = custo médio ÷ (1 − Liveliness); Balanced = custo médio − preço transferido;
  - Delta = (valor realizado − média do valor de mercado desde o primeiro dia com preço) ÷ oferta;
  - média de 50 semanas = média dos últimos 350 fechamentos.
- **Dias abaixo de um nível.** Fechamentos diários desde 01/01/2012 com preço ÷ nível menor que 1, sobre os dias em que o nível existe.
- **Topo de um ciclo.** O maior preço já visto, dentro do dia, que ficou mais de 365 dias sem ser superado, de 2012 em diante. O menor é o menor fechamento diário depois dele. Por essa regra, um recorde novo só vira topo de ciclo um ano depois.
- **Força de mineração.** As médias de 7, 30 e 60 dias são as da fonte. A coleta refaz cada uma só com a contagem de blocos e a dificuldade (tentativas por bloco = dificuldade × 2⁴⁸ ÷ 65.535) e aceita até 6% de diferença: desde 2012, a mediana é de 0,1%, e a maior foi de 4,6%, em 2013.
- **Força em queda recente.** Dias com a média de 30 abaixo da de 60, o mesmo que dizer que os últimos 30 dias tiveram menos força que os 30 anteriores; volta de até 14 dias conta como o mesmo período. A versão conhecida como Hash Ribbons também usa o preço; esta, não.
- **Parte das taxas.** Taxas ÷ tudo o que os mineradores receberam, em bitcoins, em 30 dias.
- **Quanto rende minerar (hashprice).** Média de 7 dias da receita em dólares ÷ força média de 7 dias, em PH/s. A fonte publica o valor de cada dia, que oscila mais. Até dois dias sem valor em uma semana não apagam a média dela.
- **Halving e ajuste.** Regras da rede: a cada 210.000 e a cada 2.016 blocos. A altura é a do último bloco do dia completo, e a data usa 10 minutos por bloco.
- **Teste de regras.** A condição só conta depois de 91 dias seguidos sem valer, e a entrada é no fechamento do dia seguinte. Alarme falso: preço abaixo da entrada no fim do prazo. Susto: 20% ou mais abaixo dela em algum fechamento do caminho. A regra completa está no protocolo. Se a conta desta sala falhar, as outras são publicadas sem ela, e a página avisa.
- **Sorteios.** Cada um tem tantas datas quantos foram os casos completos, com pelo menos 91 dias entre elas, na mesma amostra. Compara-se a mediana dos retornos. A semente é fixa; o número pode mudar um pouco de um dia para o outro, porque a amostra cresce.
- **Aportes.** Um por mês, no primeiro domingo, ao preço do Bitcoin em dólares × o dólar em reais no fechamento daquela semana. A Selic é a taxa definida pelo Copom, rendendo por dia corrido. Sem imposto, custos nem inflação.
- **Leitura do gráfico.** Em 5 anos e em Tudo, há um ponto por semana, e o cursor para no fechamento mais próximo, sem inventar preço entre dois pontos. Em 12 meses, um ponto por dia.
- **Quase igual.** Na escada e na tabela de níveis, a referência que está a uma distância menor que a diferença entre as duas fontes de preço em 95% das semanas. Na ficha do MVRV e na do NUPL, a mesma margem evita dizer de que lado do empate o preço está.

## Fontes e licenças

| Fonte | O que vem dela | Licença |
|---|---|---|
| [Bitview](https://bitview.space) (Bitcoin Research Kit) | todas as séries, lidas uma vez por dia em `bitview.space/api/series/bulk` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): crédito na página, com o aviso de que há contas próprias sobre os dados |
| Coin Metrics | custo médio, para a conferência; série já publicada em [Mercados e ciclos](../mercados/README.md) | [CC BY-NC 4.0](https://raw.githubusercontent.com/coinmetrics/data/master/LICENSE), uso não comercial |
| Yahoo Finance | preço, para a conferência, e o dólar em reais dos aportes; idem | não é a fonte oficial das bolsas; ver o README de Mercados e ciclos |
| Banco Central do Brasil (SGS 432) | taxa Selic definida pelo Copom, para os aportes; idem | ver o README de Mercados e ciclos |

As pesquisas citadas têm autor, ano, periódico e DOI em `textos.json`, com o nível de evidência por extenso. Os números delas vieram do texto ou do resumo de cada artigo, em 25/12/2026 (os do CVDD e os da mineração, em 29/12/2026), em parte por ferramenta que resume páginas; não foram recalculados.

## Conferência com a segunda fonte

Feita de novo a cada coleta, nos domingos em comum desde 21/09/2014:

- o **custo médio** contra o da Coin Metrics, e o **preço** contra o do Yahoo;
- os **períodos abaixo do custo**, com a regra de Um mercado por vez, pelas duas fontes.

A página mostra a última semana comparada e avisa se ela ficar mais de 21 dias para trás.

A coleta também confere as contas que têm de fechar, dia a dia desde 2012: MVRV = preço ÷ custo (de todos, de quem comprou há pouco e de quem guarda há mais tempo), NUPL = 1 − 1 ÷ MVRV, as duas médias refeitas com os fechamentos e um maior preço que nunca cai. O aceite confere cada referência da escada contra o indicador dela e compara o que já foi publicado, nas semanas desde 2012 e nos dias dos últimos 12 meses. Se uma conta não fechar ou o passado mudar, nada é publicado. Um salto fora do comum no último dia (mais de 3 vezes a maior mudança diária dos 12 meses anteriores) espera até o dia seguinte.

Na sala Mineração e blocos, um número tem comparação de fora: o [relatório do Cambridge Centre for Alternative Finance](https://www.jbs.cam.ac.uk/faculty-research/centres/alternative-finance/publications/funding-bitcoins-future-paying-for-security-as-the-block-subsidy-fades/) traz 0,67% de taxas nos 90 dias até 04/10/2026, e a mesma conta com os dados do Bitview dá 0,67%. Foi feita uma vez, em 29/12/2026, e não se repete na coleta.

## Limites

- A força de mineração é uma estimativa: a rede não informa quantas máquinas existem, e o valor de poucos dias oscila com a sorte.
- A fila de transações ao vivo ficou de fora. Os termos do explorador mempool.space, lidos em 29/12/2026, não dizem se os dados podem ser republicados.
- O Laboratório olha para trás, com poucos ciclos: das 13 regras, várias têm menos de 10 casos completos, e a página não conclui nada sobre elas. Quem escolheu as regras já conhecia a história do preço. O protocolo impede mudar a regra depois do resultado, não esse conhecimento.
- Só o preço e o custo médio têm segunda fonte. As outras séries vêm só do Bitview. Refazer as linhas de referência confere a conta, não os dados de origem.
- CVDD, Vaulted, Balanced e Delta são modelos: ninguém pagou esses preços. Dos cinco níveis com ficha própria, só o CVDD aparece em estudo revisado por pares que localizamos (busca de 29/12/2026), com três entradas.
- O Bitview estima o preço pela própria rede desde 2015, em vez de usar o de uma corretora. A maior diferença semanal contra o Yahoo passou de 16%, em maio de 2017.
- “Quem comprou há pouco” são moedas movidas há menos de 150 dias, não pessoas. Outros sites usam cortes diferentes, e os números deles podem não bater com estes.
- A rede não vê negócio dentro de corretora, e transferência entre carteiras do mesmo dono parece negócio.
- A posição no histórico compara épocas em que o mercado tinha tamanhos muito diferentes. A maioria dos picos encolheu de uma época para outra; por isso cada ficha traz o menor e o maior de cada uma.
- Um dia isolado sem valor na fonte não para a coleta: ele fica sem ponto no gráfico, e o domingo sem valor em um indicador sai da correlação de todos.
- Um erro pequeno da fonte, em poucos dias e em uma série sem segunda fonte, pode passar: as travas pegam o que foge muito do comum.
- São poucos ciclos. Os indicadores descrevem o passado e não dizem o que vem depois.

## Como acrescentar um indicador

1. Em `scripts/terminal/catalogo.json`, a série do Bitview, a conta, a linha de referência e a faixa de valores aceitos.
2. Em `textos.json`, a ficha completa e a família. A pesquisa pede busca de verdade: o estudo com autor, ano e DOI conferidos na fonte, ou a data da busca em que nada foi achado.
3. Rode os testes. Eles recusam ficha incompleta, palavra vetada no site, valor de hoje escrito à mão, nível de evidência sem o significado e cor fora das variáveis.

## Como acrescentar uma linha de referência

1. Em `scripts/terminal/catalogo.json`, em `referencias`, a série e a faixa de preço ÷ linha.
2. Em `coletar_terminal.py`, a conta que a refaz (`refazer_referencias`). Sem ela, a coleta para.
3. Em `textos.json`, em `referencias`, a ficha completa; em `precos.js`, a linha do gráfico e o lugar na tabela.

## Como testar

```
python3 -m unittest tests/test_terminal_coleta.py tests/test_terminal.py
node --test tests/terminal.test.js
npm i --no-save jsdom@26.1.0 && node --test tests/terminal_pagina.test.js   # abre a página de verdade
python3 scripts/terminal/gerar_amostra.py     # dados sintéticos
python3 -m http.server                        # abrir http://localhost:8000/monitor/terminal-bitcoin/
```

Material educativo. Não é recomendação de investimento. Rentabilidade passada não garante resultado futuro.
