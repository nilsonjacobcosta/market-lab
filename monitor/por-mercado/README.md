# Um mercado por vez

**Status:** em teste. Usa a mesma coleta de [Mercados e ciclos](../mercados/README.md) (branch `dados-mercados`); não tem coleta própria.

## Para que existe

Cada painel do market-lab trata de um tema. Quem queria entender um mercado precisava juntar pedaços de vários deles. Esta seção faz o caminho inverso: abre um mercado de cada vez e põe lado a lado o que estava separado.

- **Brasil, EUA e Europa:** os mesmos quatro números (bolsa, juro, inflação e moeda) e os mesmos três cartões, que ligam o juro a cada um dos outros.
- **Bitcoin:** quatro números e três perguntas próprias, porque não há banco central.
- **Comparar:** as respostas dos três mercados na mesma tabela, com o que se repete e o que muda. Tabela e frases saem dos dados.
- **Para aprofundar:** até cinco ligações por painel para as páginas que já existem.

Endereço direto de cada painel: `?painel=brasil`, `eua`, `europa`, `bitcoin` ou `comparar`.

**Regra para não crescer:** até três cartões e cinco ligações por painel (há teste). Um cartão novo entra no lugar de outro, que desce para Mercados e ciclos.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `paineis.json` | Textos, séries, pesquisa e ligações de cada painel. É aqui que se muda um texto |
| `calculos.js` | Contas puras: semanas, ciclos do juro, períodos, marcas dos eixos |
| `cartoes.js` | Junta textos e dados e monta números, cartões e a comparação. Sem DOM e sem rede |
| `grafico.js` | Desenha o gráfico em canvas e lê o cursor, por toque, mouse ou setas |
| `pagina.js` | Carrega os dados, escreve a página e cuida das abas e do endereço |

A distância do maior fechamento do Bitcoin usa a mesma função de Mercados e ciclos (`../mercados/calculos.js`).

## Regras das contas

- **Semana.** O Yahoo data a barra semanal pelo começo da semana: sábado nos índices, segunda no câmbio e no Bitcoin. A página leva cada barra para o último dia da própria semana, e assim as séries se alinham. A cotação mais recente fica com o dia real; no fim de semana, quando a fonte só traz a barra, o texto diz "na semana até".
- **Juro básico.** Meta Selic; teto da faixa do Fed; taxa de depósito do BCE. As três são reduzidas ao fim de cada semana e de cada mês.
- **Ciclo.** Sequência de mudanças do juro na mesma direção. A variação vai do último fechamento semanal antes da primeira mudança ao fechamento da semana da última, e juro parado não a estica: o número de uma alta não muda quando vem o corte. Uma alta só se encerra, e entra na contagem, no primeiro corte. O resumo traz à parte a variação do começo do último ciclo até hoje. Ciclo que começou antes dos dados aparece no gráfico, sem número e fora da conta.
- **Juro e inflação.** Juro em vigor no último dia do mês menos a inflação em 12 meses daquele mês, desde 2001. É a inflação que já passou, não a esperada.
- **Moeda local.** No Brasil a série é o preço do dólar; quando ela cai, o real ganhou valor. Na tabela Comparar, a variação do real é a do inverso desse preço: se o dólar sobe 100%, o real perde 50%. Nos EUA vale o DXY; na zona do euro, o euro em dólares.
- **Bitcoin e halvings.** A comparação usa a semana com o mesmo número de dias depois de cada halving, enquanto ela cai antes do halving seguinte. As datas são as de `scripts/mercados/eventos.json` (há teste); depois de um halving novo, é preciso acrescentá-lo aqui e lá.
- **Bitcoin abaixo do custo.** Fechamento semanal abaixo do preço realizado; volta acima por até 13 semanas conta como o mesmo período, que só então se encerra. O custo sai com um dia de atraso: na semana em curso, o preço é comparado com o último custo divulgado.
- **Mesmo lado.** Em quantas das últimas 52 semanas o Bitcoin e o Nasdaq 100 subiram ou caíram juntos. O fundo colorido marca 34 ou mais (65%); quedas de até quatro semanas não interrompem a faixa, e períodos de menos de quatro semanas não aparecem. Em uma janela só, o acaso chega a isso em menos de 2,5% das vezes. O gráfico olha centenas de janelas sobrepostas: em 20 mil históricos sorteados de 640 semanas, 48% tiveram ao menos uma faixa. Por isso a legenda só descreve a contagem.
- **Série atrasada.** Quando uma série vem de uma coleta anterior, o número, o cartão e a comparação avisam e dão a data do último dado. Série ausente ou com dado inesperado vira aviso só no cartão dela.

## Fontes

As séries, os endereços e as licenças estão no [README de Mercados e ciclos](../mercados/README.md#séries-e-fontes); cada cartão repete a fonte, o código e a data do último dado. As pesquisas citadas têm autor, ano, periódico e DOI em `paineis.json`, com o nível de evidência por extenso.

## Limites

- Os cartões mostram o que aconteceu ao mesmo tempo, e não a causa. São poucos ciclos: de dois a oito por gráfico na coleta de 24/12/2026.
- Os valores vêm arredondados a quatro algarismos e podem diferir um pouco dos de outros painéis, como o de Ativos.
- O Ibovespa inclui dividendos; S&P 500 e Euro Stoxx 50, não. Nada é descontado da inflação.
- O dólar em reais começa em março de 2006, porque a fonte tem uma falha entre 2004 e 2006. O Euro Stoxx 50 começa em 2007.
- O preço realizado é da Coin Metrics, sob CC BY-NC 4.0 (uso não comercial). Se ele faltar, o cartão avisa e os outros seguem.
- Os números das pesquisas vieram do resumo ou do texto de cada artigo, em 24/12/2026; não foram recalculados.

## Como acrescentar ou trocar um cartão

1. Em `paineis.json`, escolha o painel e escreva o cartão com um dos tipos: `ciclos` (tema `bolsa` ou `moeda`), `inflacao`, `halvings`, `custo` ou `mesmo_lado`. Um tipo novo é uma função em `cartoes.js`, registrada em `TIPOS`.
2. Todo cartão tem pergunta, como ler, o que não diz e regra. Pesquisa citada leva nível e DOI conferido na fonte.
3. Rode os testes abaixo. Eles recusam palavra vetada no site, ligação quebrada, valor atual escrito à mão e cor fora das variáveis.

## Como testar

```
python3 -m unittest tests/test_por_mercado.py
node --test tests/por_mercado.test.js
python3 scripts/mercados/gerar_amostra.py     # dados sintéticos, os mesmos de Mercados e ciclos
python3 -m http.server                        # abrir http://localhost:8000/monitor/por-mercado/
```

Material educativo. Não é recomendação de investimento. Rentabilidade passada não garante resultado futuro.
