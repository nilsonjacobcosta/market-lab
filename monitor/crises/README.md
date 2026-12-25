# Crises no mundo

**Status:** em teste. Usa a mesma coleta de [Mercados e ciclos](../mercados/README.md) (branch `dados-mercados`); não tem coleta própria.

## Para que existe

Mostrar que uma crise não atinge todos os países do mesmo jeito, nem pelo mesmo tempo. A página responde a uma pergunta, **quem caiu, quanto e quando voltou?**, com as mesmas 23 bolsas e a mesma regra em sete períodos: seis crises desde 2000 e os últimos 12 meses.

Cada bolsa é uma linha, cada mês é uma coluna, e a cor diz quanto a bolsa estava abaixo do topo no pior momento do mês. As linhas podem ficar por região ou da maior queda à menor. Não há ranking de "quem caiu primeiro": em teste de 25/12/2026, a ordem mudava muito com o corte escolhido (na crise de 2008, os EUA eram a 19ª bolsa a cair 20%, mas a 8ª a cair 15%).

## Arquivos

| Arquivo | O que faz |
|---|---|
| `textos.json` | Bolsas por região, períodos, frases com chaves, lição, limites, regra e pesquisa |
| `contas.js` | Contas e frases. Sem DOM e sem rede |
| `pagina.js` | Escreve a página, desenha o mapa e liga os controles |

Os níveis de evidência vêm de `../por-mercado/paineis.json`. Carga, perguntas e estilo também são de `../por-mercado/`.

## Regras das contas

- **Topo.** Maior fechamento semanal desde o começo do período escolhido, e não o recorde da história.
- **Queda.** Distância até esse topo. Cada semana conta no mês da sexta-feira dela, e o mês fica com a pior queda.
- **Porcentagem cortada.** 19,9% aparece como 19% e não conta como 20%. Há uma folga de 0,05 ponto, que é o erro trazido pela coleta: ela guarda os preços com quatro algarismos.
- **Volta ao topo.** Primeira semana, depois do pior momento, com fechamento igual ou maior que o topo. O tempo é contado do topo até ela.
- **Metade.** O valor da bolsa do meio, com todas em ordem. Com 23 bolsas, é a 12ª.
- **Últimos 12 meses.** Do mês do dado mais recente para trás. A janela anda com o tempo, e as crises têm datas fixas.
- **Frases.** Os números entre chaves de `textos.json` são calculados. Se faltar a série de que uma frase depende, a frase não aparece.
- **Série ausente, cortada ou atrasada.** A bolsa sem dado, ou com histórico que não chega a janeiro de 2000, sai das contas, e a página diz qual é. A que vem de uma coleta anterior continua, com aviso. Se faltar mais da metade, a página não mostra números.

## Limites

- Cada bolsa está na própria moeda e sem descontar a inflação. Na Turquia e no Brasil isso pesa: a bolsa pode voltar ao topo e o dinheiro ainda comprar menos.
- Alguns índices incluem dividendos (Ibovespa e DAX), e outros, não. Quem inclui volta ao topo mais cedo do que voltaria sem eles.
- Os períodos foram escolhidos pelo calendário, de janeiro a dezembro. Com outras datas, os números mudam. Eles têm durações diferentes, de 12 a 48 meses, e em menos tempo a queda tende a ser menor.
- São 23 bolsas, e não o mundo inteiro. A crise do euro aparece sem Grécia e Portugal.
- Com fechamentos semanais, quedas que começaram e acabaram na mesma semana não aparecem.
- Emirados Árabes, Arábia Saudita e Argentina ficaram fora: em 25/12/2026, o Yahoo só devolveu a cotação do dia dos índices deles. Áustria e Grécia têm histórico e ficaram fora por serem bolsas pequenas. O de Portugal só começa em 2013 nessa fonte.
- A página descreve o que aconteceu. Não diz por que cada bolsa caiu nem o que vem depois.
- Os estudos citados foram lidos no resumo, em 25/12/2026; o de Rose e Spiegel, na versão do NBER.

## Como testar

```
python3 -m unittest tests/test_crises.py
node --test tests/crises.test.js
python3 scripts/mercados/gerar_amostra.py     # dados sintéticos, os mesmos de Mercados e ciclos
python3 -m http.server                        # abrir http://localhost:8000/monitor/crises/
```

Material educativo. Não é recomendação de investimento. Rentabilidade passada não garante resultado futuro.
