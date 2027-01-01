# Roteiro: como ler a sala Quem compra

Para assistentes e agentes de IA, e para pessoas. Material de estudo. Não é recomendação de investimento.

- **Números do dia:** https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/leitura-quem-compra.md
- **Dados completos:** https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/terminal.json (chave `compra`)
- **Página para pessoas:** https://nilsonjacobcosta.github.io/market-lab/monitor/terminal-bitcoin/?sala=compra (monta os números com JavaScript; sem ele, aparece vazia)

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
| IBIT | menos de 1% | 10% ou mais |
| Faixa de endereços, em pontos do total de moedas | menos de 0,2 ponto | 0,6 ponto ou mais |
| Moedas recentes, em pontos do total | menos de 1 ponto | 3 pontos ou mais |

## Cuidados desta sala
- Endereço não é dono: uma corretora guarda moedas de muita gente em poucos endereços.
- Se uma faixa de endereços ganha quase o que a vizinha perde, pode ser só troca de faixa.
- O fundo guarda em nome de quem tem cotas: queda é mais resgate do que aplicação, e não a opinião do gestor.
- A empresa aparece por ano, o fundo por dia e os quatro fundos por trimestre. Não compare prazos diferentes.
- Moeda que mudou de lugar não é o mesmo que moeda vendida.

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

1. **Anote o número e a data.** Cartão “O maior fundo dos EUA”. Depois, “As moedas por tamanho do endereço”.
2. **Compare com o próprio passado, no mesmo prazo.** 30 dias com 30 dias. Não misture com a tabela da empresa, que é por ano, nem com o quadro dos fundos, que é por trimestre.
3. **Diga qual é a prova.** Documento na SEC, número divulgado pelo fundo ou leitura da rede? Leia a nota no pé de cada cartão.
4. **Procure outra explicação.** Olhe a faixa vizinha de endereços e o grupo “Moedas que mudaram de lugar há pouco”.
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

Bitview (CC BY 4.0), documentos na SEC e CoinBucha. Este roteiro é gerado por `scripts/terminal/gerar_leitura.js`, a partir de `monitor/terminal-bitcoin/aula.js`. Mude lá, e não aqui.
