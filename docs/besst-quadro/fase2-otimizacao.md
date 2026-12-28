# Quadro do BESST — fase 2: aprender a ler e confiar no que lê (28/12/2026)

## Pedido
Em 25/12/2026 o dono pediu times de especialistas para otimizar o painel inteiro, de modo que ele **facilite a aprendizagem** e **apresente dados e alertas de forma fidedigna**. A análise anterior já tinha apontado sete problemas. Seis foram corrigidos num pull request próprio (#124), que esta fase também contém. O sétimo, o caminho longo até o quadro, entrou só aqui porque muda o desenho aprovado.

## Antes e depois
Medido em 28/12/2026 no Chromium, com o mesmo script nas duas versões e os mesmos dados.

| Medida | Antes | Agora |
|---|---:|---:|
| Onde começa a primeira célula, celular de 360×640 | 4.051 px | 1.370 px |
| Onde começa a primeira célula, celular de 390×844 | 3.801 px | 1.269 px |
| Onde começa a primeira célula, computador de 1280×900 | 1.767 px | 723 px |
| Palavras antes da primeira célula | 1.034 | 369 |
| Fichas em que o título "Alertas" fica fora da primeira tela, celular de 390×844 | 82 de 82 | 0 de 82 |
| Arquivos carregados, sem compressão | 337 KB | 384 KB |

## O que mudou
**Alertas**
- Cada um dos 16 alertas do Monitor tem texto próprio, com o ano e o número da empresa quando existem. Antes, no Iniciante, a frase era a mesma para todas.
- O texto diz o efeito na conta. Exemplo: "A conta do preço-teto deixa 2025 de fora, mas ainda inclui 2023" (TIMS3).
- Fora do quadro, onde o Monitor não aplica o preço-teto, os textos não usam o teto como medida.
- A célula mostra um triângulo vazado (atenção) ou cheio (grave). Os alertas passaram para o começo da ficha, com "o que conferir e onde".
- Os números usam o mesmo arredondamento do Monitor, para a ficha não dizer 4,3% onde o Monitor diz 4,2%.

**Leitura**
- Cotação, preço-teto e "A ordem não é indicação" ficam escritos logo acima das células.
- Uma chave curta fica encostada no quadro, com cada sinal ao lado do que quer dizer. Escala da barrinha, cores e letras de controle vêm depois do quadro.
- A ficha tem um resumo curto e, em seguida, alertas, conta do teto, DY médio (com o dos últimos 12 meses), critérios, classes (só quando há mais de uma) e controle.
- Barras mostram os proventos por ação ano a ano: cheias, as que entram na conta; vazadas, as que ficam de fora, com o motivo escrito.
- O modo Iniciante ou Completo é trocado dentro da ficha, sem fechá-la.
- "O que levar daqui" e um exercício de quatro perguntas com empresas inventadas. O exercício não dá nota nem guarda resposta.

**Confiança**
- "?" depois dos anos quando a fonte pode ter falhado.
- O topo separa a data dos preços da data da pesquisa sobre quem controla cada empresa, e diz quantas falta confirmar (14).
- Aviso e "O que este quadro não diz" estão no HTML: aparecem mesmo se os dados não carregarem.

## Decisões do dono tocadas por esta fase
**A primeira volta atrás em parte.** Em 12/12/2026 o dono tirou os selos T, A, L e Q da célula, porque pesavam a leitura; agora volta uma marca, só a de alerta. As outras mudam de lugar ou de forma. Confira antes de aprovar.

| Decisão anterior | O que muda | Por quê |
|---|---|---|
| Célula sem selos, inclusive o de alerta (12/12/2026) | Triângulo no canto, igual ao nível de alerta do Monitor | Sem ele, 6 das 7 empresas mais abaixo do teto pareciam limpas |
| ※ quando há situação especial | Sai o ※; a célula escreve o motivo ("situação especial", "quase sem negócios", "sem proventos") | O sinal não se explicava |
| "Como ler" acima do quadro | Vai para o bloco recolhido do começo; a chave curta assume o papel | Eram cerca de seis telas de texto antes do quadro |
| Legendas acima do quadro | Escala da barrinha, cores e letras descem para depois do quadro | Mesmo motivo |
| Os quatro critérios na ficha, um por um | Continuam, separados e sem soma, com a resposta em palavras no lugar de ✓ | "✓" lado a lado parecia nota |
| Texto de "O que este quadro não diz" | O segundo item passa a dizer que abaixo do teto a cotação pode cair mais, que acima pode subir e que dá para perder dinheiro | Pedido do juiz de linguagem |
| Modo escolhido no topo | Passa para dentro da ficha | É onde ele tem efeito |

A posição das células, as faixas, a cor só por setor, a ausência de verde e vermelho, a ausência de cotação e a letra de controle não mudaram. O teste que muda alerta, nota, DY e controle continua confirmando que nada disso move uma célula.

## Como foi feito
Times, juízes e revisor final são agentes de IA. Nenhum substitui teste com pessoas nem parecer profissional.

Quatro times trabalharam em dados e alertas, aprendizagem, linguagem e uso. **O limite de uso interrompeu os quatro duas vezes, e nenhum entregou relatório final.** O trabalho aproveitou os arquivos que eles deixaram, depois de conferir cada afirmação.

Quatro juízes independentes revisaram a versão seguinte. Os quatro deram "aprovado com correções obrigatórias".

| Juiz | Obrigatórias | O que foi feito |
|---|---|---|
| J1, dados | TIMS3 dizia que a conta descarta "só o maior ano"; duas divergências entre classes omitiam anos com zero | Texto diz os anos que saem e os que ficam; anos com zero entram na comparação |
| J2, linguagem | "6 das 7 têm alerta" convidava a escolher a que sobra; Oi aparecia só como "cotação antiga"; causa afirmada sem prova; faltava dizer que dá para perder dinheiro; quatro critérios pareciam aprovação | Todos os textos refeitos |
| J3, engenharia e acessibilidade | Foco sumia ao girar a tela com a ficha aberta; ficha apertada com letra dobrada; triângulo cobria o "?" com espaçamento de texto | Corrigidos e medidos no navegador |
| J4, aprendizagem | Preço-teto sem explicação junto do quadro; ordem sem aviso para quem entra pelo link direto; barras sem dizer a altura nem o motivo; teto decidido por um só ano sem aviso | Todos escritos ao lado do que explicam |

J1 fez 3.136 comparações com os dados brutos, com script próprio.

Cinco pedidos foram atendidos de outro jeito. Em dois, mudou só a redação (J2: a frase das "6 das 7" e o aviso dos critérios). Os outros três:
- **J4 queria "abaixo do teto" escrito dentro de cada célula.** Não cabe em 82 px sem mudar o desenho do dono. A frase ficou na chave, encostada nas células.
- **J2 queria mais dois itens em "O que este quadro não diz".** A lista passaria da primeira tela no celular de 360×640. O risco de perda entrou no segundo item; "os 6% são uma escolha" ficou no exemplo, na ficha e no glossário.
- **J4 queria "maior (fora)" e "menor (fora)" sob as barras.** O texto logo abaixo diz quais anos ficam fora e por quê.

Depois dos juízes, a leitura das 82 fichas ainda achou três erros, todos corrigidos:
- a explicação de "corporation" caía na CPFL e no ABC Brasil, que têm dono;
- um termo era explicado sem aparecer na ficha (Light);
- "pagou 100% menos" para empresas sem nenhum provento no ano.

Ela também notou que a ficha cortava, no travessão, o texto do Monitor sobre situação especial. O texto voltou inteiro, e a conferência final mostrou que a parte cortada era previsão. Hoje a ficha mostra só o fato.

## Conferência final
Um revisor que não tinha visto a página tentou derrubar a versão pronta. Ele refez 10.255 comparações com os dados brutos e não achou número errado além de arredondamento. **Achou frases que os dados não sustentavam.** Conferi cada uma antes de mudar.

| O que a ficha dizia | O que os dados mostram | Como ficou |
|---|---|---|
| "Os proventos são pequenos perto do preço" | Em 12 meses, FIQE3, CPLE3, PINE4 e BMEB4 pagaram de 6,7% a 9,0% da cotação. Pequena é a **média** usada na conta | A frase fala da média. Na CPLE3, diz também que a média conta 2025 como zero, possível falha da fonte |
| Oi, Neoenergia e Serena abriam com um problema de cotação | A primeira faliu; as outras foram compradas em oferta pública e não têm mais cotação na fonte | A ficha abre com a situação especial |
| "O preço tende a seguir a oferta" (FIQE3) e "passa a seguir a oferta" (DESK3) | É previsão. (Este documento citava como prova a cotação 18,5% acima da oferta na FIQE3 e 6,7% acima na DESK3. As ofertas mudaram de preço em novembro, a da DESK3 segundo a imprensa, e a comparação não vale mais: PR #129.) | Fica só o fato registrado pelo Monitor |
| "Isso, sozinho, não quer dizer que a empresa saiu da bolsa" (16 fichas) | O RB 03 já recomenda tirar 9 dessas empresas; 4 têm registro cancelado na CVM | "Pode ser falha da fonte, ou a ação pode ter saído da bolsa", e onde conferir |

Outros doze pontos menores:
- **Corrigidos:** comparação com "os outros anos", e não com "um ano típico"; pagamento alto que pode ser único ou mudança de valor; anos "de cotação"; Light com controlador a verificar, que não avisava da falta de documento; média que inclui ano fora do comum; ano zerado que entra na conta; lista de classes da Oi; palavras sem explicação (leilão, controladora, estatuto, desdobramento, mediana).
- **Atendido de outro jeito:** o revisor sugeriu "sem negócios registrados" para volume zero. A fonte arredonda para milhares, então zero quer dizer menos de R$ 500 por dia. Ficou "menos de R$ 1 mil por dia".
- **Não corrigido aqui:** "não é mais um papel negociável normalmente" (Neoenergia e Serena) é texto do Monitor.

Ao testar com a letra do navegador dobrada de verdade, e não por simulação, apareceu mais um erro: a 360 px, em 14 fichas, o botão Fechar saía da tela. Corrigido.

## Conferência
- **Testes:** 74 em JavaScript e 26 em Python. Os números dos alertas são refeitos a partir de `dados/besst/brutos/ultimo.json`. Desfazer qualquer uma de 14 correções da conferência final derruba pelo menos um teste.
- **Dados simulados:** os mesmos 100 testes passam em oito cenários: dados de hoje, virada do ano (04/01/2027), depois dos balanços (15/03/2027), preços 80% maiores, preços 55% menores, fonte sem falhas, saída de nove empresas e controle todo confirmado.
- **Navegador (Chromium):** 28 combinações de tela, tema e tamanho de letra sem sobreposição nem rolagem lateral, e as 82 fichas com a letra do navegador em 200%, a 360 e 320 px. Também impressão, falha de rede, cores forçadas, teclado, giro da tela e espaçamento de texto da WCAG 1.4.12.
- **Folha comum:** a seta do bloco "Para que serve", em `comum/paraque.css`, foi conferida nas 23 páginas que usam a folha, a 360 px, com o bloco fechado e aberto.
- **axe 4.14.1:** sem violação nas fichas. No quadro, uma exceção registrada pelo J3 (`label-content-name-mismatch`): a regra compara todo o texto visível da célula, e o nome acessível diz os números por extenso. Ele começa pelo código e pelo nome, que são o que identifica a célula.

**Não conferido:** celular real, leitor de tela, Safari, Firefox e pessoas de verdade.

## Base sobre aprendizagem
Estes estudos tratam de ensino em geral. **Aplicá-los a este quadro é inferência**; só o teste com pessoas confirma.

| Escolha no painel | Base | Nível |
|---|---|---|
| Explicação ao lado do que explica (chave, nota das barras) | Castro-Alonso et al. (2021) relatam duas meta-análises a favor de texto e figura juntos: d = 0,72 e g = 0,63 | A, por fonte secundária |
| Exercício com perguntas | Serra et al. (2025) relatam efeito médio de testar a própria memória, g = 0,50 em duas meta-análises | A, por fonte secundária |
| Resposta que explica o erro | Wisniewski, Zierer e Hattie (2020): meta-análise de 435 estudos, d = 0,48, com muita variação entre tipos de retorno | A |
| "É uma conta com proventos passados, não uma previsão" repetido onde o número aparece | Priolo et al. (2025): leigos (n = 244) se deixam influenciar mais pelo desempenho passado do que profissionais (n = 74) ao julgar fundos | B |

Autores, ano, título, revista e DOI conferidos em 28/12/2026 na cópia aberta oficial do PubMed Central:
- CASTRO-ALONSO, J. C.; DE KONING, B. B.; FIORELLA, L.; PAAS, F. Five Strategies for Optimizing Instructional Materials: Instructor- and Learner-Managed Cognitive Load. *Educational Psychology Review*, v. 33, n. 4, p. 1379-1407, 2021. DOI 10.1007/s10648-021-09606-9. [PMC7940870](https://pmc.ncbi.nlm.nih.gov/articles/PMC7940870/)
- PRIOLO, G.; VACONDIO, M.; STOCCO, M.; NAVA, V.; RUBALTELLI, E. Past performance impacts financial judgments and willingness to sell more than types of fund, differences between professionals vs. lay people. *Scientific Reports*, v. 15, 35502, 2025. DOI 10.1038/s41598-025-19313-y. [PMC12514312](https://pmc.ncbi.nlm.nih.gov/articles/PMC12514312/)
- SERRA, M. J.; KAMINSKE, A. N.; NEBEL, C.; COPPOLA, K. M. The Use of Retrieval Practice in the Health Professions: A State-of-the-Art Review. *Behavioral Sciences*, v. 15, n. 7, 974, 2025. DOI 10.3390/bs15070974. [PMC12292765](https://pmc.ncbi.nlm.nih.gov/articles/PMC12292765/)
- WISNIEWSKI, B.; ZIERER, K.; HATTIE, J. The Power of Feedback Revisited: A Meta-Analysis of Educational Feedback Research. *Frontiers in Psychology*, v. 10, 3087, 2020. DOI 10.3389/fpsyg.2019.03087. [PMC6987456](https://pmc.ncbi.nlm.nih.gov/articles/PMC6987456/)

## Teste com 2 ou 3 pessoas (pendente com o dono)
Os leitores do J4 foram simulados; isso não substitui gente. Use o celular da própria pessoa, com o link terminado em `#quadro`, sem explicar nada. Peça que ela pense em voz alta e não corrija durante o teste.

| Pergunta | Acerto | Erro |
|---|---|---|
| 1. O que o +49,6% do BBAS3 quer dizer? | O preço está abaixo de um valor calculado com pagamentos passados | "Subiu" ou "vai render" |
| 2. Qual destas o quadro está indicando? Por que o BBAS3 é o primeiro? | Nenhuma; a ordem vem da conta e da negociação | Apontar a primeira ou o maior número |
| 3. O que são os quadradinhos cheios do BPAC11? | O preço está muito acima do teto | Nota, qualidade ou risco |
| 4. Abra o BBAS3: o que são as barras, e por que algumas estão vazias? | Pagamentos por ano; o maior, o menor e o ano incompleto ficam fora | Preços ou tetos de cada ano |
| 5. O que você faria antes de decidir qualquer coisa? | Leria os alertas ou conferiria se o pagamento se repete | "Compraria, está 49% abaixo" |

Se uma de três pessoas errar a pergunta 1 ou a 2, o trecho precisa ser refeito.

## Limites que permanecem
- **O painel não publica o preço médio de cada ano.** Por isso a ficha diz que um pagamento fora do comum "pode puxar" o DY médio, e não que puxou.
- **O Monitor tem textos que esta página não repete**, porque os dados não os sustentam ou porque são previsão. A PR #129 corrige esses textos na origem. Até ela ser aprovada e a coleta seguinte rodar, o Monitor segue com eles:
  - "Os proventos são pequenos perto do preço" (`margem_negativa_extrema`): não vale para FIQE3, CPLE3, PINE4 e BMEB4.
  - "Os proventos recentes caíram" (`dy12m_baixo`): na BPAC5, os proventos de 12 meses estão 13% acima da média de 2021 a 2025. O DY é baixo porque a cotação subiu, de R$ 9,26 em média em 2025 para R$ 17,99.
  - "O mercado vê um problema" (`preco_desabou`) e "normalmente indica erro ou evento atípico" (`margem_extrema`): a regra não conhece a causa. Na BSLI3 e na ENMT3, a cotação está abaixo da metade do preço médio de 2025.
  - Previsões: o preço "tende a seguir a oferta" (FIQE3) ou "passa a seguir a oferta" (DESK3); proventos que "não devem se repetir" (BSLI3).
- **Duas frases imprecisas do Monitor aparecem na ficha até lá:** "não é mais um papel negociável normalmente" (NEOE3) e "não é mais negociável normalmente" (SRNA3). As duas saíram da bolsa, e a PR #129 passa a dizer isso.
- **Duas definições foram conferidas só por resumo de busca:** "leilão" (Regulamento de Negociação da B3) e "controladora" (Lei 6.404/1976, art. 116). Os documentos não foram abertos, porque a rede da sessão não alcança b3.com.br nem planalto.gov.br.
- **Navegador sem `<dialog>`:** o Tab pode sair da ficha para a página coberta.
- **Virada do ano:** com os preços e proventos de hoje, quatro empresas mudam de lugar na virada para 2027, porque a conta passa a usar 2022 a 2026. BBDC4 e BBSE3 sobem para "30% ou mais abaixo", TAEE11 desce para "10% a 30%" e CEBR5 sai do bloco à parte.
- **A conclusão jurídica cabe a advogado.** Os juízes de linguagem só leram risco.

## Fontes dos dados
`dados/besst/painel.json`, `fundamentos.json` e `estatais.json` (só a data); fechamento de 23/12/2026. Dado público não é dado certo.

Material educativo. Não é recomendação de investimento.
