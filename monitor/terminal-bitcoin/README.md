# Terminal de estudo do Bitcoin

**Status:** em teste. Coleta própria, todo dia, em dois horários (o segundo cobre uma execução perdida), na branch `dados-terminal`.

## Para que existe

Os terminais de Bitcoin mostram dezenas de indicadores lado a lado, sem dizer quais repetem a mesma informação, quais já foram testados por alguém e o que cada um não diz. Esta página faz o caminho de quem estuda:

- **Onde o preço está, em dólares:** o preço diante de seis referências (o maior preço já visto, duas médias e três custos), em uma escada com a distância real à esquerda.
- **Os indicadores, por pergunta:** 20 indicadores em seis famílias. Cada linha traz a resposta em palavras, e não só o número. No modo Iniciante, um indicador por família; no Avançado, todos, com a posição de 30 dias antes e o que a pesquisa achou.
- **Ficha de cada indicador:** pergunta, valor, resposta em palavras, lugar no próprio histórico, como ler, o que não diz, gráfico, pesquisa com nível de evidência, quem conta história parecida, pergunta rápida, períodos abaixo da linha, menor e maior de cada época, regra e fonte. O botão do fim leva à pergunta seguinte, até o mapa.
- **20 indicadores não são 20 informações:** o mapa de correlação entre eles.
- **O que já foi conferido com uma segunda fonte.**

Endereços diretos: `?modo=avancado` abre o modo Avançado, e `#mvrv` abre a ficha do MVRV (os nomes estão em `textos.json`).

**Regra para crescer:** indicador sem ficha completa não entra (há teste).

## Arquivos

| Arquivo | O que faz |
|---|---|
| `textos.json` | Famílias, fichas, pesquisas e frases. É aqui que se muda um texto |
| `contas.js` | Junta textos e dados e monta a escada, as famílias, o mapa, a conferência, as fichas e a busca. Sem DOM e sem rede |
| `pagina.js` | Escreve a página, cuida do modo, da busca e das fichas |
| `estilo.css` | Os tons do laranja do Bitcoin e as peças próprias |
| `../por-mercado/` | Peças comuns: `grafico.js`, `cartoes.js`, `calculos.js`, `perguntas.js`, `comum.js`, `estilo.css` e os nomes dos níveis de evidência |
| `../../scripts/terminal/` | A coleta: `catalogo.json` (de que séries sai cada indicador), `contas.py`, `coletar_terminal.py`, `aceite.py` e `gerar_amostra.py` |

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
- **Quase igual.** Na escada, a referência que está a uma distância menor que a diferença entre as duas fontes de preço em 95% das semanas. Na ficha do MVRV e na do NUPL, a mesma margem evita dizer de que lado do empate o preço está.

## Fontes e licenças

| Fonte | O que vem dela | Licença |
|---|---|---|
| [Bitview](https://bitview.space) (Bitcoin Research Kit) | todas as séries, lidas uma vez por dia em `bitview.space/api/series/bulk` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): crédito na página, com o aviso de que há contas próprias sobre os dados |
| Coin Metrics | custo médio, para a conferência; série já publicada em [Mercados e ciclos](../mercados/README.md) | [CC BY-NC 4.0](https://raw.githubusercontent.com/coinmetrics/data/master/LICENSE), uso não comercial |
| Yahoo Finance | preço, para a conferência; idem | não é a fonte oficial das bolsas; ver o README de Mercados e ciclos |

As pesquisas citadas têm autor, ano, periódico e DOI em `textos.json`, com o nível de evidência por extenso. Os números delas vieram do texto ou do resumo de cada artigo, em 25/12/2026, em parte por ferramenta que resume páginas; não foram recalculados.

## Conferência com a segunda fonte

Feita de novo a cada coleta, nos domingos em comum desde 21/09/2014:

- o **custo médio** contra o da Coin Metrics, e o **preço** contra o do Yahoo;
- os **períodos abaixo do custo**, com a regra de Um mercado por vez, pelas duas fontes.

A página mostra a última semana comparada e avisa se ela ficar mais de 21 dias para trás.

A coleta também confere as contas que têm de fechar, dia a dia desde 2012: MVRV = preço ÷ custo (de todos, de quem comprou há pouco e de quem guarda há mais tempo), NUPL = 1 − 1 ÷ MVRV, as duas médias refeitas com os fechamentos e um maior preço que nunca cai. O aceite confere cada referência da escada contra o indicador dela e compara o que já foi publicado, nas semanas desde 2012 e nos dias dos últimos 12 meses. Se uma conta não fechar ou o passado mudar, nada é publicado. Um salto fora do comum no último dia (mais de 3 vezes a maior mudança diária dos 12 meses anteriores) espera até o dia seguinte.

## Limites

- Só o preço e o custo médio têm segunda fonte. As outras séries vêm só do Bitview.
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

## Como testar

```
python3 -m unittest tests/test_terminal_coleta.py tests/test_terminal.py
node --test tests/terminal.test.js
npm i --no-save jsdom@26.1.0 && node --test tests/terminal_pagina.test.js   # abre a página de verdade
python3 scripts/terminal/gerar_amostra.py     # dados sintéticos
python3 -m http.server                        # abrir http://localhost:8000/monitor/terminal-bitcoin/
```

Material educativo. Não é recomendação de investimento. Rentabilidade passada não garante resultado futuro.
