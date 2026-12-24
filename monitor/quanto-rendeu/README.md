# Quanto rendeu de verdade?

**Status:** em teste. Usa a mesma coleta de [Mercados e ciclos](../mercados/README.md) (branch `dados-mercados`); não tem coleta própria.

## Para que existe

Vários painéis do market-lab avisam que os valores não descontam a inflação, que o câmbio muda o resultado e que a data de começo pesa. Esta página transforma esses avisos em uma conta que se pode mexer: R$ 100 no Ibovespa, medidos com quatro réguas.

- **Em reais:** o valor que costuma aparecer nas notícias.
- **Sem a inflação:** o que o dinheiro ainda compra.
- **Em dólares:** a conta de quem trocou dólares por reais.
- **Ao lado da Selic:** o que o juro básico teria rendido.

Primeiro vem um palpite; depois, as réguas e o ano de começo à escolha. Não há nota, e nada é guardado. `?ver=tudo` abre sem palpite.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `textos.json` | Textos das réguas, lição, limites, regra e pesquisa |
| `contas.js` | Contas e frases. Sem DOM e sem rede |
| `desenho.js` | Linhas do dinheiro ano a ano e barras de cada começo |
| `pagina.js` | Escreve a página e liga os controles |

As séries do Brasil e os níveis de evidência vêm de `../por-mercado/paineis.json`. Carga, perguntas e estilo também são de `../por-mercado/`.

## Regras das contas

- **Mês da conta.** O do último IPCA publicado. Todo ano é medido no fim desse mesmo mês, e por isso a data muda quando sai um IPCA novo.
- **Ibovespa e dólar.** Último fechamento semanal até o fim do mês. Dado com mais de duas semanas não vale, e o ano sai da conta.
- **Inflação.** IPCA em 12 meses do mesmo mês, encadeado ano a ano. De um ano para o outro a conta é exata, a menos do arredondamento da fonte (duas casas).
- **Selic.** Meta em vigor em cada dia, em base anual, com 365 dias corridos. É a taxa fixada pelo Banco Central, e não o rendimento de uma aplicação.
- **Ganho por ano.** Taxa que, repetida todo ano, leva do começo ao fim. Na Selic, as barras mostram a diferença entre as duas taxas, em pontos percentuais; o texto subtrai as taxas já arredondadas, para bater com a conta de quem lê.
- **Prazo curto.** Começos com menos de 5 anos aparecem em barras vazadas: quanto menor o prazo, mais o acaso pesa.
- **Mês final.** A contagem de começos que ganharam é refeita com o fim em cada um dos 12 últimos meses, e a página diz a menor e a maior proporção. Alguns meses têm um começo a menos, porque a série do dólar começa em março de 2006. Na coleta de 24/12/2026, o Ibovespa passou a Selic em 5 dos 20 começos; conforme o mês final, seriam de 3 a 12.
- **Dez anos.** Todos os períodos de dez anos com começo no fim de cada mês, desde 2000. Eles se sobrepõem.

## Limites

- Impostos, taxas e o risco de cada aplicação ficam de fora. A página não diz qual aplicação rende mais: mostra como a régua, o começo e o fim mudam a resposta.
- O IPCA é a média do país; a inflação de cada família é outra.
- Só o Brasil: o Ibovespa já inclui os dividendos, e o S&P 500 e o Euro Stoxx 50 desta coleta não incluem.
- As linhas têm um ponto por ano, sempre no mesmo mês, e não mostram as quedas no meio do caminho.
- Os começos partem de 2006, porque a série do dólar em reais começa em março daquele ano.
- A pesquisa citada foi lida no resumo, em 24/12/2026.

## Como testar

```
python3 -m unittest tests/test_quanto_rendeu.py
node --test tests/quanto_rendeu.test.js
python3 scripts/mercados/gerar_amostra.py     # dados sintéticos, os mesmos de Mercados e ciclos
python3 -m http.server                        # abrir http://localhost:8000/monitor/quanto-rendeu/
```

Material educativo. Não é recomendação de investimento. Rentabilidade passada não garante resultado futuro.
