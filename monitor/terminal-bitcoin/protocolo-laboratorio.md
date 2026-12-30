# Protocolo do Laboratório

**Gravado em 29/12/2026, antes de calcular qualquer resultado.** O histórico no GitHub mostra a ordem: este arquivo entrou no [commit e3f48db](https://github.com/nilsonjacobcosta/market-lab/commit/e3f48db5), anterior ao do código que faz as contas. Isso prova a ordem dos registros, não o que se calculou fora dele. Mudança depois disso entra no fim, com data e motivo.

## Para que serve

Com três ou quatro ciclos de preço, quase toda regra parece boa quando se olha para trás, porque quem escolhe a regra já viu o gráfico. Fixar antes o que será testado, e como, tira essa liberdade.

## O teste de regras

1. **Dados.** Fechamentos diários em UTC, de 01/01/2012 (ou do primeiro dia em que a medida existe) até o último dia completo.
2. **Quando a regra acontece.** No primeiro dia em que a condição vale depois de pelo menos 91 dias seguidos sem valer. Condição que já valia no começo da amostra não conta.
3. **Entrada.** No fechamento do dia seguinte: no dia em que a condição aparece, o fechamento ainda não era conhecido.
4. **Prazos.** 365 dias é o principal. Também aparecem 182 e 730 dias. Caso que ainda não completou o prazo é mostrado, mas não entra na conta.
5. **Primeiro, o que deu errado.**
   - *Alarme falso:* no fim do prazo, o preço estava abaixo do preço de entrada.
   - *Susto:* em algum fechamento dentro do prazo, o preço esteve 20% ou mais abaixo do preço de entrada.
6. **Comparação com a sorte.** 10.000 sorteios. Cada um escolhe tantos dias quantos foram os casos completos da regra, entre todos os dias da mesma amostra que completam o prazo, com pelo menos 91 dias entre um e outro. O número que se compara é a mediana dos retornos. O resultado é a parte dos sorteios que foi igual ou melhor que a regra. A semente é fixa, para o número não mudar a cada visita.
7. **Também aparece** o que aconteceu em todos os dias possíveis: retorno mediano e parte dos dias que terminou abaixo da entrada.
8. **Como o resultado é descrito.**
   - Menos de 10 casos completos: "poucos casos para concluir", qualquer que seja o número.
   - 10 ou mais, e até 10% dos sorteios iguais ou melhores: "melhor que a maioria dos sorteios".
   - 10 ou mais, e mais de 10%: "não se distingue da sorte".
   - Com muitas regras testadas, algumas passam por sorte: cerca de uma em cada dez. A página diz isso ao lado da tabela.
9. **Sem custos.** Não entram taxas, impostos nem diferença entre compra e venda.

## As regras, fixadas aqui

| id | Condição |
|---|---|
| `custo_todos` | preço abaixo do custo médio de todos (MVRV < 1) |
| `custo_recente` | preço abaixo do custo de quem comprou há pouco (STH MVRV < 1) |
| `custo_ativas` | preço abaixo do custo das moedas mais ativas (True Market Mean) |
| `cvdd` | preço abaixo do CVDD |
| `abaixo_200s` | preço abaixo da média de 200 semanas |
| `abaixo_200d` | preço abaixo da média de 200 dias |
| `acima_200d` | preço acima da média de 200 dias |
| `queda_50` | preço 50% ou mais abaixo do maior preço já visto |
| `puell_05` | Puell Multiple abaixo de 0,5. O limite 0,5 é usado no setor e foi escolhido por quem já conhecia o histórico: é um caso de regra feita olhando para trás |
| `mineracao_volta` | a média de 30 dias da força de mineração volta a ficar igual ou acima da de 60, depois de um período abaixo de 14 dias ou mais; casos a menos de 91 dias do anterior não contam |
| `halving` | o dia de cada halving |
| `placebo_marco` | todo 1º de março. Não tem razão nenhuma para funcionar |
| `placebo_sexta13` | a primeira sexta-feira 13 de cada ano. Idem |

Os dois placebos estão aqui para mostrar que tamanho de resultado aparece sem motivo.

## Quedas parecidas

Para cada tamanho de queda (30%, 40%, 50%, 60%, 70% e 80% abaixo do maior preço já visto), cada intervalo entre dois recordes desde 2012 em que o preço chegou lá. De cada um: o dia em que chegou, quanto ainda caiu até o menor fechamento antes do novo recorde, quantos dias levou, quanto o preço rendeu 365 dias depois e quantos dias até o novo recorde. A página abre no maior tamanho que a queda de hoje já passou.

## Aportes mensais em reais

- Um aporte fixo no primeiro domingo de cada mês, do mês escolhido até o último domingo, ao preço do Bitcoin em dólares × o dólar em reais daquela semana.
- Comparação com o mesmo dinheiro rendendo a taxa Selic meta, sem imposto.
- Aparecem o pior momento e a parte das semanas em que o valor esteve abaixo do total aportado.
- Para o resultado não depender do mês escolhido, a página mostra também todos os começos possíveis com 3 anos de aportes: quantos terminaram abaixo do total aportado e quantos abaixo da Selic.
- Valores nominais, sem inflação, custos nem imposto.

## Mudanças depois do registro

**29/12/2026, na revisão independente, com os resultados já conhecidos.** Nenhuma regra, prazo, corte ou forma de sorteio mudou, e nenhum resultado mudou.

- **Nome da leitura.** "Melhor que a maioria dos sorteios" virou "Acima de 90% dos sorteios", que é o que o corte de 10% mede. Perto do corte (de 8% a 12%), a página avisa que a leitura pode mudar de um dia para o outro.
- **Dia sem preço na fonte.** Usa o fechamento seguinte, para um furo não apagar um caso. Um dia sem dado da condição conta como dia sem ela. Nenhum caso atual depende disso.
- **Detalhes que não estavam escritos.** Nas quedas parecidas, o ano conta do fechamento seguinte ao dia em que o preço chegou lá, e o maior preço é o do pregão, não o do fechamento. Nos começos de 3 anos, os 36 aportes são olhados no mês seguinte ao último. Dólar ou Selic com mais de 21 dias de atraso deixam os aportes fora da página.
- **O que não mudou, de propósito.** Os sorteios incluem os primeiros 91 dias da amostra, em que uma condição de preço não pode dar caso novo. Tirá-los levaria uma regra que está logo acima do corte para o lado de dentro dele. Mudar isso depois de ver o resultado a favoreceria.
