# Antes e depois da alta do juro

**Status:** em teste. Usa a mesma coleta de [Mercados e ciclos](../mercados/README.md) (branch `dados-mercados`); não tem coleta própria.

## Para que existe

[Um mercado por vez](../por-mercado/README.md) mostra o que a bolsa fez enquanto o juro subia. Esta página põe cada alta na ordem do tempo, em três passos:

1. **Antes.** O juro de 2 anos nos seis meses anteriores a cada virada do banco central. O mercado se antecipa, e às vezes se engana.
2. **Durante.** Bolsa e moeda em cada alta encerrada, comparadas com o normal. O resultado só faz sentido comparado.
3. **Depois.** A inflação contada em meses desde a primeira alta, comparada com um mês qualquer. A demora do efeito vem das pesquisas; o gráfico, sozinho, não a prova.

Cada passo pede um palpite e só então abre o resultado. Não há nota, e nada é guardado. `?ver=tudo` abre os três de uma vez.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `textos.json` | Textos, palpites e pesquisas de cada passo, e a série do juro de 2 anos |
| `passos.js` | Contas e frases. Sem DOM e sem rede |
| `desenho.js` | Tabela que compara cada alta com o normal e linhas da inflação |
| `pagina.js` | Escreve a página e abre cada passo |

Mercados, séries e níveis de evidência vêm de `../por-mercado/paineis.json`. O resto (contas, gráfico, perguntas, carga e estilo) também é de `../por-mercado/`.

## Regras das contas

- **Virada.** Primeira mudança do juro do banco central em uma nova direção: a primeira alta ou o primeiro corte.
- **Data.** Vale a da decisão, como em Um mercado por vez. Duas viradas têm a data escrita em `decisao_de`, em `../por-mercado/paineis.json`: o primeiro corte de 2008 na zona do euro, de 8 de outubro ([comunicado](https://www.ecb.europa.eu/press/pr/date/2008/html/pr081008.en.html)), que a série só mostra em novembro, e o corte de 2019 nos EUA, de 31 de julho ([comunicado](https://www.federalreserve.gov/newsevents/pressreleases/monetary20190731a1.htm)), que passou a valer no dia seguinte.
- **Antes.** Juro de 2 anos na véspera menos o de 26 semanas antes. A véspera é o último dado antes da semana da decisão. Menos de 0,1 ponto percentual conta como quase parado. Virada sem 26 semanas de dados antes dela fica de fora.
- **Movimento sem virada.** Mudança de pelo menos 0,5 ponto percentual em 26 semanas, contra o último passo do banco central, sem que a virada venha até 26 semanas depois. Semanas separadas por menos que isso são a mesma vez, e a que ainda está em aberto não conta. O número depende desses limites; o que ele mostra é que o juro de 2 anos também se move sem que a virada venha.
- **Durante.** As mesmas contas de Um mercado por vez (há teste). O normal é a mediana da variação de todos os períodos com o mesmo número de semanas. No Brasil, a moeda é o inverso do preço do dólar.
- **Depois.** O mês zero é o da primeira alta. A linha para quando começa outra sequência de altas, porque o relógio passa a ser dela. O ponto mais alto é o da linha desenhada, que tem até 36 meses. A primeira sequência dos dados fica de fora, porque pode ter começado antes deles.
- **Um mês qualquer.** Em quantos meses de toda a série de inflação dos três mercados, com ou sem alta, ela estava maior 6 e 12 meses depois. É a base para saber se os casos das altas dizem algo.
- **Resposta do palpite.** Sai dos dados, e não do texto: se eles mudarem, ela muda.

## Limites

- São poucas altas: 14 encerradas no passo da inflação e 13 no da bolsa, na coleta de 24/12/2026. Sete dessas 13 coincidiram no tempo com a de outro mercado, e a página diz isso.
- A inflação em 12 meses demora a virar por construção: no sexto mês, metade dela ainda é de antes da alta.
- O juro de 2 anos inclui um prêmio de risco, e não só a expectativa. O dos EUA é a curva do Tesouro; o da zona do euro é a curva estimada pelo BCE com títulos de governos de todas as notas de crédito. Nela, uma crise de dívida pode fazer o juro subir sem que o mercado espere altas.
- O Brasil não entra no primeiro passo: a coleta ainda não tem a expectativa para a Selic. Ela existe nos [dados abertos do Banco Central](https://dadosabertos.bcb.gov.br/dataset/expectativas-mercado) (pesquisa Focus) e pede uma coleta nova.
- O CPI dos EUA tem ajuste sazonal, e por isso a variação em 12 meses pode diferir em um décimo da divulgada; IPCA e HICP não têm.
- As pesquisas citadas foram lidas no resumo, em 24/12/2026.

## Como testar

```
python3 -m unittest tests/test_alta_do_juro.py
node --test tests/alta_do_juro.test.js
python3 scripts/mercados/gerar_amostra.py     # dados sintéticos, os mesmos de Mercados e ciclos
python3 -m http.server                        # abrir http://localhost:8000/monitor/alta-do-juro/
```

Material educativo. Não é recomendação de investimento. Rentabilidade passada não garante resultado futuro.
