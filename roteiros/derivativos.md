# Roteiro: como ler a sala Derivativos

Para assistentes e agentes de IA, e para pessoas. Material de estudo. Não é recomendação de investimento.

- **Números do dia:** https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/leitura-derivativos.md
- **Dados completos:** https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/terminal.json (chave `derivativos`)
- **Página para pessoas:** https://nilsonjacobcosta.github.io/market-lab/monitor/terminal-bitcoin/?sala=derivativos (monta os números com JavaScript; sem ele, aparece vazia)

Abra primeiro os números do dia. Se não conseguir e ninguém tiver passado uma cópia, diga isso e pare: não use números de memória.

## O que fazer
1. Se o número mais novo tiver mais de 7 dias, avise que a leitura está velha. Se uma pista for de outro mês, diga isso nela.
2. Escolha de 2 a 3 pistas, a começar pela de mudança mais rara. Para cada uma, responda às quatro perguntas: qual é o número, e de que data? comparado com quando? qual é a prova? que outra explicação cabe?
3. Na quarta pergunta, dê duas explicações possíveis e o dado que separaria uma da outra. Use as que estão no material, se houver, e diga se a sala tem esse dado.
4. Se o campo "Tamanho" disser "depende do dia", não diga que subiu nem que caiu: explique por que a resposta muda. Se a mudança for menor que o mínimo da tabela, diga "pequena demais para ler" e não a interprete. Esse campo já traz a conta.
5. Diga se as pistas contam a mesma história. Se não contam, explique sem tirar média nem escolher a maior.
6. Diga o que não dá para saber.

## Mínimos para ler, contra a média em volta de quatro semanas antes, ou em 30 dias
| Pista | Pequena demais | Rara |
|---|---|---|
| Contratos na Binance | menos de 6% | 15% ou mais |
| Contratos em Chicago | menos de 6% | 16% ou mais |
| Saldo dos fundos alavancados | menos de 7.000 bitcoins | 17.000 bitcoins ou mais |
| Taxa, de um mês para o outro | menos de 3 pontos | 20 pontos ou mais |
| Oscilação embutida nas opções | menos de 4 pontos | 12 pontos ou mais |

Entre um e outro, a mudança tem tamanho comum: dá para ler, sem exagero.

## Cuidados desta sala
- Para cada contrato comprado há um vendido: o total não mostra direção.
- Fundo vendido em contrato pode ter o bitcoin do outro lado (operação casada).
- A taxa da Binance já embute um juro fixo de cerca de 11% ao ano: positiva não basta para indicar pressa.
- A taxa é de um mês fechado. Não a use para explicar números mais novos.
- Um susto no período de comparação engana: um dia só não serve de base.
- Oscilação não tem direção, e a embutida nas opções inclui o que se paga a mais por proteção.
- Quando a mudança é pequena demais, o nível pode ser citado como fato, com a data, mas a mudança não se interpreta.

## Exemplo, com números inventados
- **Leitura ruim:** “Os fundos estão vendidos em 10 mil bitcoins, então esperam queda.” Por quê: lê o contrato como opinião, não diz de quanto foi a mudança e não cabe outra explicação.
- **Leitura boa:** “De 1 a 29 de março, o saldo vendido dos fundos passou de 2 mil para 10 mil bitcoins. A prova é o relatório da CFTC, que só mostra o contrato. Pode ser aposta na queda, ou operação casada. Saber se eles têm bitcoin do outro lado separaria as duas, e o relatório não mostra.”

Siga o raciocínio do exemplo, e não os números dele.

## Como escrever
- Português simples, para quem está começando. Frases curtas. No máximo 400 palavras, sem contar as fontes e o aviso, que vêm antes da última pergunta.
- Separe o que é fato (número, data e prova) do que é interpretação ("pode ser").
- Comece com uma pergunta para eu pensar, e siga com a leitura sem esperar. Antes do fecho, retome a pergunta e responda.
- Inclua um diálogo curto: um aluno diz um erro comum sobre um destes dados, e o professor corrige com o número.
- A última linha é uma pergunta para eu conferir se entendi.
- Não me diga para comprar, vender nem esperar. Não diga para onde o preço caminha. Não invente número: se faltar, diga que falta.

## Antes de entregar, confira
- Todo número está no material, com a mesma data e a mesma unidade?
- Cada mudança lida passou do mínimo?
- Cada explicação vem com "pode ser" e tem uma concorrente de verdade, e não a mesma ideia com outras palavras?
- Alguma frase conta a intenção de alguém ou o futuro do preço? Tire.
- Um iniciante entenderia cada termo na primeira vez que ele aparece?
- Quem leu ou ouviu sabe repetir o método com outro número?
Se algum item falhar, corrija antes de responder. Não mostre esta lista.

## Modelo de frase

> De [início] a [fim], [quem] [aumentou ou diminuiu] [quanto]. A prova é [documento, relatório, rede ou bolsa]. Pode ser [explicação 1], ou [explicação 2]. Não dá para saber [limite].

## Palavras difíceis, em uma frase

- **Contrato aberto:** um acordo sobre o preço do bitcoin que ainda não foi encerrado.
- **Comprado e vendido:** os dois lados de cada contrato. O comprado ganha se o preço sobe; o vendido, se cai.
- **Fundo alavancado:** fundo que assume posições maiores que o dinheiro que tem.
- **Contrato perpétuo:** contrato sem data para acabar. Um lado paga uma taxa ao outro para o preço dele ficar perto do bitcoin.
- **Opção:** o direito de comprar ou vender por um preço combinado. Funciona parecido com um seguro.
- **Oscilação embutida:** quanto balanço o preço das opções supõe daqui para a frente, sem dizer a direção.
- **CFTC:** o órgão que regula os contratos futuros dos EUA.
- **Operação casada:** ter o bitcoin, ou cotas de um fundo, e vender o contrato ao mesmo tempo, para ganhar a diferença entre os dois preços.

## Para pessoas: onde olhar na página

1. **Anote o número e a data.** Cartão “Contratos abertos”: uma linha para a Binance e outra para Chicago.
2. **Compare com o próprio passado, no mesmo prazo.** Use o gráfico e compare com a média das semanas em volta de quatro semanas antes, e não com um dia só. A taxa é de um mês fechado: não a junte com números mais novos. Mudou menos que o mínimo? Escreva “pequena demais para ler” e pare. Mínimos: 6% nos contratos, 7 mil bitcoins no saldo dos fundos, 4 pontos na oscilação e 3 na taxa. Se a resposta muda conforme o dia escolhido, escreva “depende do dia” e pare.
3. **Diga qual é a prova.** Relatório da CFTC ou média da Binance? Leia a nota no pé de cada cartão.
4. **Procure outra explicação.** Em “Quem está de cada lado em Chicago”, pergunte o que o fundo pode ter fora do contrato.
5. **Escreva a sua leitura em uma frase.** Use o modelo abaixo, com o que dá e o que não dá para saber.

## Se o pedido for um podcast

Use os mesmos números e as mesmas regras, no formato abaixo. O limite de 400 palavras e o diálogo único não valem aqui.

### Formato: um episódio de podcast que conduz a análise
- **Duas vozes.** O professor é calmo, experiente e usa exemplos do dia a dia. O aluno é curioso e não usa termo que ainda não foi explicado. São personagens: não use nome de pessoa real.
- **O aluno melhora de verdade:** na primeira pista, cai no erro comum. Na segunda, erra uma vez, e o professor corrige com o dado. Na terceira, tira uma conclusão apressada, e o professor pergunta ao ouvinte: "O que há de errado nessa conclusão?" [pausa de 5 segundos]. Depois, o próprio aluno se corrige. Não repita a mesma fala de erro.
- **Falas curtas:** até cerca de 40 palavras. Se passar disso, divida entre uma pergunta e outra, sem cortar um raciocínio. A fala do outro pergunta ou resume, e não só concorda. Ninguém fala três vezes seguidas.
- **Duração:** de 8 a 10 minutos, cerca de 1.200 a 1.500 palavras, com três pistas. Se só duas passarem do mínimo, use duas: a segunda segue a regra de erro da terceira.
- **Para ouvir, não para ler:** nada de tabela, lista ou link na fala. Arredonde ao falar ("cerca de 35 mil bitcoins"). Diga as datas por extenso, uma vez por pista. No máximo dois números por fala, sem contar datas e prazos. Nas comparações, se houver os dois números, diga primeiro quanto era e depois quanto é: "eram 50, agora são 45". A diferença, se fizer falta, fica para a fala seguinte.
- **Sem aula antes da aula:** não explique o método antes da primeira pista, nem entregue a conclusão antes do aluno. Não fale dos bastidores, como "o material" ou "o roteiro".
- **Possível continua possível:** uma explicação que entrou com "pode ser" não vira certeza no resumo nem na conclusão.
- **Pausas:** onde aparece [pausa], deixe silêncio. Se você gera áudio, não leia marcações nem o nome das vozes.
- **Um fio só:** a manchete, o palpite e a primeira pista tratam do mesmo dado, o de mudança mais rara. No fim, o aluno reescreve a manchete.

Siga esta ordem:
1. **Gancho (30 segundos).** O aluno chega com uma manchete apressada. O professor pergunta: "Como você sabe?"
2. **Palpite.** O professor faz uma pergunta sobre esse dado e pede ao ouvinte que responda antes de continuar [pausa de 5 segundos].
3. **Primeira pista, com o professor.** Ele pergunta e responde em voz alta as três primeiras: qual é o número, e de que data; comparado com quando; qual é a prova. A quarta segue a regra do passo 4.
4. **Segunda e terceira pistas, com o aluno.** Agora é o aluno quem faz e responde as três primeiras perguntas. O erro é na prova ou na explicação, e não no número.
   A quarta pergunta, em toda pista, o professor faz ao ouvinte: "Que outra explicação cabe?" [pausa de 5 segundos]. Faça essa pergunta uma vez por pista. Antes da pausa, ninguém dá uma explicação nem uma dica. Depois, dê só duas explicações e o dado que separaria uma da outra.
5. **Juntando as pistas.** Os dois dizem se elas contam a mesma história, sem repetir as explicações já dadas. Cada um defende uma leitura possível, e os dois dizem qual dado separaria uma da outra. Nenhum dos dois ganha a discussão.
6. **Limite.** O professor diz o que não dá para saber, e por quê.
7. **Para fixar.** O professor pede ao ouvinte que diga as quatro perguntas de memória [pausa de 15 segundos]. O aluno as repete, retoma o palpite do começo e o responde, reescreve a manchete e resume o que sabe e o que não sabe. O professor deixa uma pergunta para a próxima semana, e ninguém a responde.
8. **Aviso final.** O professor cita só as fontes dos números que apareceram no episódio, e todas elas, e termina: "Este é um material de estudo. Não é recomendação de investimento."

## Se pedirem o podcast com notícias

Só quando o pedido disser isso. Sem esse pedido, o episódio não usa a internet além dos números do dia.

### Parte extra deste episódio: as notícias
Entre o **Limite** e o **Para fixar**, abra um bloco de até 1 minuto, chamado "O que aconteceu no período". O episódio pode passar de 10 minutos por causa dele.
- **Só neste bloco use a internet,** fora o link dos números do dia. O resto do episódio continua só com o material.
- **Escolha:** de 1 a 3 notícias do período das pistas que você leu, ligadas ao bitcoin ou à economia. Prefira o documento oficial; depois, um jornal reconhecido. Rede social, blog e página que promete ganho não servem.
- **Abra cada notícia antes de citar.** Na fala, diga o veículo, o dia em que o fato aconteceu, o que aconteceu, em palavras simples, e por que o assunto interessa a quem estuda bitcoin, sem dizer que mexeu com o preço ou com as pistas. Se não couber em duas frases, escolha outra notícia. Não cite notícia de memória.
- **Mesma época não é causa.** O aluno pergunta: "Então foi isso que mexeu com o número?" O professor responde que aconteceu na mesma época, e que os dados não mostram a causa.
- **Uma explicação a mais, se houver:** quando uma corretora ou um fundo anunciou que trocou moedas de endereço no período, diga isso como explicação possível de parte do movimento, e que a sala não mostra quanto. Trocar de cofre não é vender.
- **Sem número de mercado tirado da notícia,** e sem opinião de ninguém sobre o rumo do preço.
- **Se não conseguir pesquisar, ou não achar fonte confiável,** o professor diz isso em uma frase e segue. Não preencha com suposição.
- **Fora da fala,** depois do episódio, liste título, veículo, data e link de cada notícia, para eu conferir.

## Fontes

CFTC e Binance Vision. As médias da Binance seguem a licença CC BY-NC-SA 4.0: uso não comercial, com crédito. Este roteiro é gerado por `scripts/terminal/gerar_leitura.js`, a partir de `monitor/terminal-bitcoin/aula.js`. Mude lá, e não aqui.
