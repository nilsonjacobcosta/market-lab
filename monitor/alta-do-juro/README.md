# Antes e depois da alta do juro

**Status:** em teste. Usa a mesma coleta de [Mercados e ciclos](../mercados/README.md) (branch `dados-mercados`); não tem coleta própria.

## Para que existe

[Um mercado por vez](../por-mercado/README.md) mostra o que a bolsa fez enquanto o juro subia. Esta página põe cada alta na ordem do tempo, em três passos:

1. **Antes.** O que o mercado esperava nos seis meses anteriores a cada virada do banco central: no Brasil, a Selic da pesquisa Focus; nos EUA e na zona do euro, o juro de 2 anos. O mercado se antecipa, e às vezes se engana.
2. **Durante.** Bolsa e moeda em cada alta encerrada, comparadas com o normal. O resultado só faz sentido comparado.
3. **Depois.** A inflação contada em meses desde a primeira alta, comparada com um mês qualquer. A demora do efeito vem das pesquisas; o gráfico, sozinho, não a prova.

Cada passo pede um palpite e só então abre o resultado. Não há nota, e nada é guardado. `?ver=tudo` abre os três de uma vez.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `textos.json` | Textos, palpites e pesquisas de cada passo, e a série de expectativa de cada mercado |
| `passos.js` | Contas e frases. Sem DOM e sem rede |
| `desenho.js` | Tabela que compara cada alta com o normal e linhas da inflação |
| `pagina.js` | Escreve a página e abre cada passo |

Mercados, séries e níveis de evidência vêm de `../por-mercado/paineis.json`. O resto (contas, gráfico, perguntas, carga e estilo) também é de `../por-mercado/`.

## Regras das contas

- **Virada.** Primeira mudança do juro do banco central em uma nova direção: a primeira alta ou o primeiro corte.
- **Data.** Vale a da decisão, como em Um mercado por vez. Três viradas têm a data escrita em `decisao_de`, em `../por-mercado/paineis.json`: o corte de 2011 no Brasil, de 31 de agosto ([Comunicado 21.432 do Banco Central](https://www.normasbrasil.com.br/norma/comunicado-21432-2011_11925.html)), que passou a valer em 1º de setembro, o primeiro corte de 2008 na zona do euro, de 8 de outubro ([comunicado](https://www.ecb.europa.eu/press/pr/date/2008/html/pr081008.en.html)), que a série só mostra em novembro, e o corte de 2019 nos EUA, de 31 de julho ([comunicado](https://www.federalreserve.gov/newsevents/pressreleases/monetary20190731a1.htm)), que passou a valer no dia seguinte.
- **Expectativa.** No Brasil, a Selic esperada para um ano depois, calculada das medianas da pesquisa Focus para o fim deste ano e o do próximo (a conta está em [Mercados e ciclos](../mercados/README.md)). Nos EUA e na zona do euro, o juro de 2 anos dos títulos públicos.
- **Antes.** Expectativa na véspera menos a de 26 semanas antes. A véspera é o último dado antes da semana da decisão. Menos de 0,1 ponto percentual conta como quase parado. Virada sem 26 semanas de dados antes dela, ou cujo último dado seja de mais de três semanas antes da semana da decisão, fica de fora.
- **Movimento sem virada.** Mudança de pelo menos 0,5 ponto percentual em 26 semanas, contra o último passo do banco central, sem que a virada venha até 26 semanas depois. Semanas separadas por menos que isso são a mesma vez, e a que ainda está em aberto não conta. A comparação é por semana, e o dado da semana da decisão já conta como posterior a ela. O número depende desses limites; o que ele mostra é que a expectativa também se move sem que a virada venha.
- **Erro da pesquisa.** Só no Brasil, porque só a pesquisa diz um valor para uma data: a distância média entre a Selic esperada e a que valia na semana de 365 dias depois, em todas as semanas da série. Ao lado, o erro de quem supusesse que a Selic não mudaria. As semanas se sobrepõem, e a média é puxada pelos anos de mudança brusca, como 2002 e 2021.
- **Durante.** As mesmas contas de Um mercado por vez (há teste). O normal é a mediana da variação de todos os períodos com o mesmo número de semanas. No Brasil, a moeda é o inverso do preço do dólar.
- **Depois.** O mês zero é o da primeira alta. A linha para quando começa outra sequência de altas, porque o relógio passa a ser dela. O ponto mais alto é o da linha desenhada, que tem até 36 meses. A primeira sequência dos dados fica de fora, porque pode ter começado antes deles.
- **Um mês qualquer.** Em quantos meses de toda a série de inflação dos três mercados, com ou sem alta, ela estava maior 6 e 12 meses depois. É a base para saber se os casos das altas dizem algo.
- **Resposta do palpite.** Sai dos dados, e não do texto: se eles mudarem, ela muda.

## Limites

- São poucas altas: 14 encerradas no passo da inflação e 13 no da bolsa, na coleta de 24/12/2026. Sete dessas 13 coincidiram no tempo com a de outro mercado, e a página diz isso.
- A inflação em 12 meses demora a virar por construção: no sexto mês, metade dela ainda é de antes da alta.
- As duas medidas de expectativa não são iguais. A pesquisa é uma resposta, traz um ano à frente e muda devagar; o juro de 2 anos é um preço. Por isso a página pede para não comparar um mercado com o outro.
- A contagem depende da janela e do limite. No Brasil, são 13 de 16 viradas com 26 semanas e um décimo de ponto; com o limite de meio ponto seriam 10 (coleta de 24/12/2026). Com 13 semanas seriam 14 de 16, mas com janelas maiores a contagem cai: 10 de 15 com 39 semanas e 7 de 15 com 52. A expectativa se mexe meses antes da virada, e não um ano antes. Com um preço no lugar da pesquisa, o Tesouro Prefixado de 2 anos, a direção bate em 9 das 10 viradas que ele cobre, desde 2008 (conferência feita à parte, fora do site).
- Na alta de outubro de 2002, a pesquisa conta como "mesma direção" por pouco: subiu 0,14 ponto, e ainda esperava uma Selic menor do que a daquele dia.
- O juro de 2 anos inclui um prêmio de risco, e não só a expectativa. O dos EUA é a curva do Tesouro; o da zona do euro é a curva estimada pelo BCE com títulos de governos de todas as notas de crédito. Nela, uma crise de dívida pode fazer o juro subir sem que o mercado espere altas.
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
