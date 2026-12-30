# market-lab

Laboratório de painéis e estudos sobre mercado financeiro: sazonalidade, ciclos econômicos e monitores de gráficos. Cada projeto fica numa pasta própria e é publicado pelo GitHub Pages.

**Site:** https://nilsonjacobcosta.github.io/market-lab/

## Projetos

| Projeto | Pasta | Status | Descrição |
|---|---|---|---|
| Rali do Midterm | [`sazonalidade/rali-midterm`](sazonalidade/rali-midterm/) | Publicado, auditado | Sazonalidade do S&P 500 no ano de eleição de meio de mandato nos EUA e nos 12 meses seguintes |
| Termômetro macro do midterm | [`macro/termometro-midterm`](macro/termometro-midterm/) | Publicado | Juros, petróleo, dólar, metais e índices no ciclo presidencial; o que explica outubro de 2026 |
| Monitor BESST | [`carteiras/monitor-besst`](carteiras/monitor-besst/) | Publicado, atualização automática | Preço-teto, DPA médio, DY médio e controle acionário dos papéis dos setores BESST |
| Monitor de Dividendos Lisboa | [`portugal/monitor`](portugal/monitor/) | Publicado (estudo), atualização automática | 16 ações da Euronext Lisbon para residentes em Portugal: proventos do cadastro oficial, selos da Skill Dividend Growth Global (crescimento do dividendo, cobertura, dívida), alertas; manutenção em [`manutencao/portugal`](manutencao/portugal/) |
| Painel de Ativos | [`monitor/ativos`](monitor/ativos/) | Atualização automática várias vezes ao dia, sem horário garantido | Índices, moedas, commodities, juros e cripto organizados como um painel de mercado; cada cotação com hora e fonte, itens sem fonte automática marcados |
| Tendências de mercado (EUA) | [`tendencias`](tendencias/) | Em construção (página pronta; aguardando a primeira coleta automática) | Matriz porte × estilo (9 ETFs Russell) contra o mercado amplo (IWV): retorno relativo em 1, 3, 6 e 12 meses e posição frente à média de 200 dias; modos Iniciante e Completo |
| Um mercado por vez | [`monitor/por-mercado`](monitor/por-mercado/) | Em teste, atualização automática (dias úteis; mesma coleta de Mercados e ciclos) | Brasil, EUA, Europa, Japão, China e Bitcoin, um painel para cada: quatro números com data e três cartões que ligam o juro à inflação, à moeda e à bolsa, com as mesmas perguntas nos cinco mercados, a comparação de cada alta de juro com períodos do mesmo tamanho e uma aba que põe as respostas lado a lado |
| Terminal de estudo do Bitcoin | [`monitor/terminal-bitcoin`](monitor/terminal-bitcoin/) | Em teste, atualização automática (todo dia) | O que mudou desde ontem e a agenda, o preço do Bitcoin diante de dez níveis em dólares, o relógio do ciclo, o bitcoin ao lado de bolsa, ouro, dólar e juros, quem guarda as moedas (endereços, uma empresa e quatro fundos), os derivativos (custo de apostar na alta, contratos abertos e oscilação esperada), a mineração (força, taxas, dificuldade e halving), o Laboratório (13 regras contra datas sorteadas, quedas parecidas e aportes mensais em reais) e 20 indicadores em seis famílias, cada um com ficha (pergunta, gráfico, como ler, o que não diz, nível de evidência e fonte), e um mapa de quais indicadores contam a mesma história |
| Antes e depois da alta do juro | [`monitor/alta-do-juro`](monitor/alta-do-juro/) | Em teste, atualização automática (dias úteis; mesma coleta de Mercados e ciclos) | Três passos, cada um com um palpite antes da resposta: o que o mercado esperava antes de cada virada, a bolsa e a moeda comparadas com o normal durante as altas e a inflação nos meses seguintes |
| Quanto rendeu de verdade? | [`monitor/quanto-rendeu`](monitor/quanto-rendeu/) | Em teste, atualização automática (dias úteis; mesma coleta de Mercados e ciclos) | R$ 100 no Ibovespa medidos com quatro réguas (em reais, sem a inflação, em dólares e ao lado da Selic), com um palpite antes da resposta e o ano de começo à escolha |
| Crises no mundo | [`monitor/crises`](monitor/crises/) | Em teste, atualização automática (dias úteis; mesma coleta de Mercados e ciclos) | Quanto caíram 23 bolsas das Américas, da Europa, da Ásia e do Oriente Médio em seis crises desde 2000 e nos últimos 12 meses, mês a mês, e em quanto tempo voltaram ao topo |
| Mercados e ciclos | [`monitor/mercados`](monitor/mercados/) | Atualização automática (dias úteis; primeira coleta real em 17/11/2026) | Treze conjuntos de gráficos (índices, juros, inflação, liquidez, risco, câmbio, commodities, Bitcoin) com modos Iniciante e Avançado; gráficos próprios com dados de fontes oficiais e widgets do TradingView em forex e cripto |
| Cotações do BESST | [`carteiras/besst-cotacoes`](carteiras/besst-cotacoes/) | No ar (dados do Monitor BESST; widgets do TradingView só por clique; 105 símbolos testados) | Papéis do Monitor BESST por setor, em ordem de leitura explicada (abaixo do preço-teto robusto primeiro, por liquidez), modos Iniciante e Avançado; dados de `dados/besst/painel.json` |
| Quadro do BESST | [`carteiras/besst-quadro`](carteiras/besst-quadro/) | No ar (dados do Monitor BESST) | As empresas do Monitor BESST num quadro inspirado na tabela periódica: uma célula por empresa, em blocos por setor e faixas de distância até o preço-teto robusto; a ficha explica cada alerta com ano e número e mostra os proventos ano a ano; exercício de leitura |
| Mapa de Leitura | [`monitor/leitura`](monitor/leitura/) | Em teste | Leitura descritiva de câmbio, DXY e Bitcoin no mês, semana e dia; regra calculada fora deste repositório |
| Price Action — estudos (Bitcoin) | [`monitor/price-action`](monitor/price-action/) | Em teste · material de estudo | Bitcoin em velas, com as faixas onde o preço já reagiu e uma frase simples; Fibonacci, linhas de tendência e figuras na gaveta "Ferramentas" |
| Price Action — Forex | [`monitor/forex-price-action`](monitor/forex-price-action/) | Em teste · material de estudo, atualização automática (terça a sábado) | Pares de câmbio em velas, com lista suspensa (principais, 7 majores, 47 pares por cesta); dados coletados por rotina privada |
| Price Action — BESST | [`monitor/besst-price-action`](monitor/besst-price-action/) | Em teste · material de estudo, atualização automática (terça a sábado) | Ações dos setores BESST em velas, com a lista do painel e a lista de todos os papéis por setor; dados coletados por rotina privada |
| Price Action — Lisboa | [`monitor/lisboa-price-action`](monitor/lisboa-price-action/) | Em teste · material de estudo, atualização automática (terça a sábado) | Ações do painel Portugal em velas, com a lista do painel e a lista das principais pagadoras (critérios do painel); dados coletados por rotina privada |
| Mercados: cotações ao vivo e com atraso | [`monitor/tempo-real`](monitor/tempo-real/) | Em construção (widgets do TradingView; consulta de licença pendente) | Quatro conjuntos no Iniciante (câmbio, ações, juros do Brasil, commodities) com cotações atrasadas ou de referência, e mais conteúdo no Avançado |

## Estrutura

```
market-lab/
├── index.html          # página inicial com o índice dos painéis
├── sazonalidade/       # estudos de sazonalidade e ciclos
│   └── rali-midterm/
├── carteiras/          # monitores de carteiras de dividendos
│   └── monitor-besst/
├── macro/              # juros, commodities, dólar e índices
│   └── termometro-midterm/
├── dados/              # dados brutos, processados e documentação (ver dados/README.md)
├── scripts/            # código que recalcula todos os números
├── monitor/            # painéis de acompanhamento de mercado
├── tendencias/         # matriz porte × estilo dos EUA (ETFs Russell)
└── README.md
```

## Como adicionar um novo painel

1. Crie uma pasta dentro da categoria certa (`sazonalidade/`, `monitor/` ou uma nova).
2. Coloque o painel como `index.html` dentro dela, com os dados em `data/` e um `README.md` com objetivo, fontes e limitações.
3. Adicione um card na página inicial (`index.html` da raiz) e uma linha na tabela acima.

## Princípios

- Cada número tem fonte citada e verificável.
- Os números são recalculados por scripts versionados a partir dos dados brutos (ver [`dados/README.md`](dados/README.md)).
- Opiniões de terceiros aparecem separadas dos dados.

## Licença dos dados

O código segue a licença MIT ([`LICENSE`](LICENSE)). Exceção: os dados derivados da Coin Metrics (preço realizado, MVRV e a tabela de ciclos do painel Mercados e ciclos, e o cartão de custo do Bitcoin em Um mercado por vez) estão sob [CC BY-NC 4.0](https://raw.githubusercontent.com/coinmetrics/data/master/LICENSE), de uso não comercial. Os dados do Terminal de estudo do Bitcoin, fora a sala Derivativos, vêm do [Bitview](https://bitview.space), sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): ao reutilizar, dê o crédito a ele. Na sala Derivativos, as médias feitas com dados do [Binance Vision](https://data.binance.vision/) estão sob [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): uso não comercial, com crédito e a mesma licença.

## Aviso

Material educativo. Não é recomendação de investimento. Rentabilidade passada não garante resultado futuro.
