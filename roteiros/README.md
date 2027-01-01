# Roteiros de leitura

Para quem quer ler o momento do mercado com as salas do [Terminal de estudo do Bitcoin](https://nilsonjacobcosta.github.io/market-lab/monitor/terminal-bitcoin/), com a ajuda de uma IA ou sem ela. Material de estudo. Não é recomendação de investimento.

| Roteiro | Números do dia, em texto |
|---|---|
| [Quem compra](quem-compra.md) | https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/leitura-quem-compra.md |
| [Derivativos](derivativos.md) | https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-terminal/leitura-derivativos.md |

## Como usar com uma IA

- **Na página:** abra a sala, toque em *Aula prática* e depois em *Levar para a minha IA*. O texto copiado já leva os números.
- **Um agente que lê repositórios:** peça "siga o roteiro `roteiros/quem-compra.md` do market-lab e faça a leitura de hoje".

- **Para ouvir:** a mesma tela tem *Copiar para podcast*, em que um professor e um aluno conduzem a análise. Cada roteiro daqui também traz esse formato.
- **Para ouvir com notícias:** *Copiar com notícias* acrescenta um bloco de até 1 minuto sobre o que aconteceu no período. É a única parte em que a IA sai dos números da sala, e por isso fica em um botão separado. Confira os links que ela listar: notícia da mesma época não prova causa.

A IA pode errar. Confira cada número que ela citar com a sala.

## De onde vêm os mínimos para ler

Uma mudança só é lida se passar da mudança típica daquele dado (a mediana). "Rara" quer dizer perto das 10% maiores. Nos contratos, no saldo dos fundos e na oscilação, a comparação é com a média das leituras de três a cinco semanas antes, e não com um dia só. Se o número subiu contra um dia desse período e caiu contra outro, sempre acima do mínimo, a aula diz "depende do dia de comparação" e não conclui.

Essa regra nasceu de um erro: depois do susto de dezembro de 2026, a leitura das opções virou de "mais" para "menos" de um dia para o outro, com o número quase parado. Nas séries usadas aqui e no índice DVOL, as viradas diretas caíram de 20 para 6 no histórico medido.

Contas feitas em 31/12/2026, sobre seis anos nas faixas de endereços e nas moedas recentes, três anos nos contratos, no saldo dos fundos e na oscilação, e todo o histórico na taxa. Para os endereços há dois mínimos: 0,3 ponto para a faixa que mais mudou e 0,2 ponto para a soma dos que têm mais de mil bitcoins. Os números foram arredondados. O limite do IBIT é uma escolha didática, porque a série diária só tem dois meses. São réguas para estudo, e não fronteiras do mercado.

## Como a aula foi pensada

Cada técnica tem apoio em pesquisa, mas nenhum destes estudos testou leitura de mercado: aplicá-los aqui é uma inferência.

| Na aula | Nível | Estudo | Limite |
|---|---|---|---|
| Palpite antes do número | B (estudo empírico revisado por pares) | Richland, Kornell e Kao (2009), Journal of Experimental Psychology: Applied, 15(3), 243–257, DOI 10.1037/a0016496 | Um só texto de estudo |
| Lembrar das quatro perguntas sem olhar | B (estudo empírico revisado por pares) | Roediger e Karpicke (2006), Psychological Science, 17(3), 249–255, DOI 10.1111/j.1467-9280.2006.01693.x | Textos curtos em prosa |
| Ver um exemplo resolvido e depois fazer | A (meta-análise) | Barbieri, Miller-Cotto, Clerjuste e Chawla (2023), Educational Psychology Review, 35, 11, DOI 10.1007/s10648-023-09745-1 | Só matemática |
| Explicar com as próprias palavras | A (meta-análise) | Bisra, Liu, Nesbit, Salimi e Winne (2018), Educational Psychology Review, 30, 703–725, DOI 10.1007/s10648-018-9434-x | O efeito muda com o tipo de pedido |
| Voltar outro dia | A (meta-análise) | Cepeda, Pashler, Vul, Wixted e Rohrer (2006), Psychological Bulletin, 132(3), 354–380, DOI 10.1037/0033-2909.132.3.354 | Tarefas verbais; não diz o intervalo ideal para esta aula |
| Diálogo entre aluno e professor | B (estudo empírico revisado por pares) | Chi, Kang e Yaghmourian (2017), Journal of the Learning Sciences, 26(1), 10–50, DOI 10.1080/10508406.2016.1204546 | Vídeo, visto em dupla. Em texto e sozinho, o ganho é incerto. Por isso, na página, são dois diálogos curtos por sala, e a pessoa tenta responder antes. No podcast, o episódio pede pausas para o ouvinte responder |

Foram lidos os resumos, e não os textos completos. Os autores de Richland e de Roediger não aparecem na página consultada do PubMed: vieram da busca.

## O que mudou depois dos primeiros episódios

Em 01/01/2027, dois episódios de Quem compra foram ouvidos e revisados, com um especialista em ensino por áudio e um em mercado (ambos IA). O aluno passou a melhorar de uma pista para a outra, as falas ficaram curtas, o ouvinte também procura o erro e as pausas cresceram. O limite de 40 palavras e o tempo das pausas são escolhas, e não resultado de pesquisa.

A revisão achou um erro na página: ela dizia que um salto espalhado por várias semanas era "menos típico de uma transferência única". Em dezembro de 2026, corretoras trocaram centenas de milhares de bitcoins de endereço, em lotes, e a frase empurrava o leitor para a conclusão errada. Agora a página diz que isso não decide.

## Manutenção

Os roteiros são gerados por `node scripts/terminal/gerar_leitura.js --roteiros`, a partir de `monitor/terminal-bitcoin/aula.js`. Mude lá. Um teste acusa se o arquivo daqui ficar diferente.
