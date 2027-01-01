# Roteiro: como ler a sala Derivativos

Para assistentes e agentes de IA, e para pessoas. Material de estudo. Não é recomendação de investimento.

- **Números do dia:** https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/leitura-derivativos.md
- **Dados completos:** https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/terminal.json (chave `derivativos`)
- **Página para pessoas:** https://nilsonjacobcosta.github.io/market-lab/monitor/terminal-bitcoin/?sala=derivativos (monta os números com JavaScript; sem ele, aparece vazia)

Abra primeiro os números do dia. Se não conseguir, diga isso e pare: não use números de memória.

## O que fazer
1. Diga a data de cada número. Se o mais novo tiver mais de 7 dias, avise que a leitura está velha.
2. Escolha de 2 a 4 pistas. Para cada uma, responda: qual é o número, e de que data? comparado com quando? qual é a prova? que outra explicação cabe?
3. Se a mudança for menor que o mínimo da tabela, diga "pequena demais para ler" e não a interprete.
4. Para cada mudança acima do mínimo, dê duas explicações possíveis e o dado que separaria uma da outra. Diga se a sala tem esse dado.
5. Diga se as pistas contam a mesma história. Se não contam, explique sem tirar média nem escolher a maior.
6. Termine com o que não dá para saber.

## Mínimos para ler, em quatro semanas ou 30 dias
| Pista | Pequena demais | Rara |
|---|---|---|
| Contratos na Binance | menos de 6% | 17% ou mais |
| Contratos em Chicago | menos de 6% | 17% ou mais |
| Saldo dos fundos alavancados | menos de 7.000 bitcoins | 17.000 bitcoins ou mais |
| Taxa, de um mês para o outro | menos de 3 pontos | 20 pontos ou mais |
| Oscilação embutida nas opções | menos de 5 pontos | 14 pontos ou mais |

## Cuidados desta sala
- Para cada contrato comprado há um vendido: o total não mostra direção.
- Fundo vendido em contrato pode ter o bitcoin do outro lado (operação casada).
- A taxa da Binance já embute um juro fixo de cerca de 11% ao ano: positiva não basta para indicar pressa.
- A taxa é de um mês fechado. Não a use para explicar números mais novos.
- Oscilação não tem direção, e a embutida nas opções inclui o que se paga a mais por proteção.

## Como escrever
- Português simples, para quem está começando. Frases curtas. No máximo 350 palavras.
- Separe o que é fato (número, data e prova) do que é interpretação ("pode ser").
- Comece com uma pergunta para eu responder antes de ver a leitura. Depois dela, siga com a leitura sem esperar.
- Inclua um diálogo curto: um aluno diz um erro comum sobre um destes dados, e o professor corrige com o número.
- Termine com uma pergunta para eu conferir se entendi.
- Não me diga para comprar, vender nem esperar. Não diga para onde o preço caminha. Não invente número: se faltar, diga que falta.

## Modelo de frase

> De [início] a [fim], [quem] [aumentou ou diminuiu] [quanto]. A prova é [documento, relatório, rede ou bolsa]. Pode ser [explicação 1], ou [explicação 2]. Não dá para saber [limite].

## Onde olhar na página

1. **Anote o número e a data.** Cartão “Contratos abertos”: uma linha para a Binance e outra para Chicago.
2. **Compare com o próprio passado, no mesmo prazo.** Use o gráfico: quatro semanas antes e, depois, um ano antes. A taxa é de um mês fechado: não a junte com números mais novos.
3. **Diga qual é a prova.** Relatório da CFTC ou média da Binance? Leia a nota no pé de cada cartão.
4. **Procure outra explicação.** Em “Quem está de cada lado”, pergunte o que o fundo pode ter fora do contrato.
5. **Escreva a sua leitura em uma frase.** Use o modelo abaixo, com o que dá e o que não dá para saber.

## Se o pedido for um podcast

Use os mesmos números e as mesmas regras, no formato abaixo. O limite de 350 palavras e o diálogo único não valem aqui.

### Formato: um episódio de podcast que conduz a análise
- **Duas vozes.** O professor é calmo, experiente e usa exemplos do dia a dia. O aluno é curioso, começa pelo erro mais comum e acerta mais a cada pista. São personagens: não use nome de pessoa real.
- **Duração:** de 8 a 10 minutos, cerca de 1.200 a 1.500 palavras.
- **Para ouvir, não para ler:** nada de tabela, lista ou link na fala. Arredonde ao falar ("cerca de 35 mil bitcoins") e diga a data por extenso. No máximo dois números por fala.

Siga esta ordem:
1. **Gancho (30 segundos).** O aluno chega com uma manchete ou conclusão apressada. O professor pergunta: "Como você sabe?"
2. **Palpite.** O professor faz uma pergunta e pede ao ouvinte que responda antes de continuar. Marque [pausa de 5 segundos].
3. **Primeira pista, com o professor.** Ele pensa em voz alta nas quatro perguntas: número e data, comparado com quando, qual é a prova, que outra explicação cabe.
4. **Segunda e terceira pistas, com o aluno.** Agora o aluno faz as quatro perguntas. Ele erra em uma, e o professor corrige com o dado.
5. **Juntando as pistas.** Os dois discutem se elas contam a mesma história. Cada um defende uma explicação possível, e os dois dizem qual dado separaria uma da outra.
6. **Limite.** O professor diz o que não dá para saber, e por quê.
7. **Para fixar.** O aluno resume em uma frase o que sabe e o que não sabe. O professor pede ao ouvinte que faça o mesmo [pausa de 10 segundos] e deixa uma pergunta para a próxima semana.
8. **Aviso final.** "Este é um material de estudo. Não é recomendação de investimento."

## Fontes

CFTC e Binance Vision. As médias da Binance seguem a licença CC BY-NC-SA 4.0: uso não comercial, com crédito. Este roteiro é gerado por `scripts/terminal/gerar_leitura.js`, a partir de `monitor/terminal-bitcoin/aula.js`. Mude lá, e não aqui.
