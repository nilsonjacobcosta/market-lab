# Quadro do BESST

> Página didática. Material educativo. Não é recomendação de investimento (Res. CVM 20/2021).

Página: `carteiras/besst-quadro/`.
Dados lidos:
- `dados/besst/painel.json`;
- `dados/besst/fundamentos.json` (só a nota de qualidade, beta);
- `dados/besst/estatais.json` (só a data `atualizado`).

Decisões e pareceres: `docs/besst-quadro/`. Manutenção: `manutencao/runbooks/13-besst-quadro.md`.

## O que é
Um mapa das empresas do Monitor BESST que pega emprestada da tabela periódica a **forma de ler**: uma célula com as mesmas informações nos mesmos lugares, uma célula-chave que explica cada canto e um bloco à parte embaixo. O objetivo é representar visualmente o que o Monitor BESST já calcula (decisão do dono de 12/12/2026), de um jeito que ensine a ler e não esconda os alertas (pedido do dono de 25/12/2026).

**Ordem da página**
1. Título, data dos preços e data da pesquisa sobre quem controla cada empresa.
2. Aviso e "O que este quadro não diz", escritos no HTML: aparecem mesmo sem os dados.
3. "Para que serve", com a explicação completa recolhida.
4. Cotação, preço-teto e "A ordem não é indicação", em três linhas; depois a chave curta, encostada nas células.
5. O quadro. Abaixo dele: ordem das faixas, letras de controle, cores e escala da barrinha.
6. "O que levar daqui" e o exercício de quatro perguntas, com empresas inventadas.
7. Bloco à parte e glossário.

**Grade** (células encostadas, como na tabela periódica; decisão do dono de 12/12/2026)
- **Blocos de setor encostados**, na ordem da sigla (Bancos, Energia, Seguros, Saneamento, Telecomunicações), sem faixa de títulos: cada setor é um bloco retangular com borda e cor próprias (faixa fina no topo e fundo leve `color-mix` 9% em cada célula) e o nome pequeno sobre a borda. A legenda de cores fica abaixo do quadro. O número de colunas de cada bloco vem de `Q.arranjo`, que escolhe a forma mais compacta para a largura da tela (14 células lado a lado num desktop de 1280 px dá Bancos 4, Energia 6, Seguros 2, Saneamento 1 e Telecom 1 colunas); os blocos quebram de linha quando não cabem, sem rolagem lateral.
- **Ordem dentro do setor** (`Q.sequencia`): as faixas de distância até o preço-teto robusto do Monitor, as mesmas de Cotações do BESST (30% ou mais abaixo · 10% a 30% · até 10% · acima do teto · cálculo a conferir) e, dentro da faixa, maior liquidez média de 3 meses primeiro (empate pelo código). Leitura da esquerda para a direita, de cima para baixo. Não há linhas de título de faixa: a margem está em cada célula.
- **Célula = empresa**, uma por nome de empresa no `painel.json`, não por papel. Empresas sucessoras com nomes distintos no painel (como Omega/Serena e AES/Auren) aparecem separadas até o universo ser revisto no RB 03.
- **Classe exibida:** a cotada e em dia com maior liquidez, e a faixa é a dela (nunca a de margem mais favorável). Um "+" depois do código indica outras classes da empresa em outra faixa; a ficha lista todas.

**Cantos da célula**
- **Código** no centro e **nome** embaixo.
- **Margem robusta** abaixo do nome: número quando a cotação está abaixo do teto (+); quando está acima (margem negativa), o número dá lugar a uma **barrinha de calor** de 5 partes (`Q.nivelCalor`: até 10%, 10–30%, 30–60%, 60–100% e mais de 100% acima), com tons quentes que escurecem a cada nível (decisão do dono de 12/12/2026). O valor exato fica na ficha Completa e no nome acessível da célula. " ?" depois da margem quando o cálculo está a conferir. No bloco à parte, o motivo ("situação especial", "quase sem negócios", "sem proventos", "cotação antiga"). Situação especial vale mais que os outros motivos.
- **DY médio (até 5 anos)** no rodapé (proventos de cada ano completo sobre o preço médio daquele ano, em média). Substituiu os selos T/A/L/Q, que pesavam a leitura (decisão do dono); os quatro critérios continuam na ficha, um por um.
- **Anos com provento** ("N de T", com T = anos completos disponíveis, até 5) em cima, à esquerda. "?" depois do número quando um ano zerado pode ser falha da fonte.
- **Triângulo de alerta** em cima, à direita: vazado para atenção, cheio para grave, igual ao `nivel_alerta` do Monitor.
- **Letra do tipo de controle** ao lado do triângulo (P privada, F estatal federal, E estatal estadual, X estatal estrangeira, R participação estatal relevante).

**Bloco à parte**, como as duas linhas soltas da tabela periódica, com as células também encostadas: em cada setor, primeiro "teto não se aplica" (alerta grave, sem proventos ou histórico curto) e depois "sem cotação recente" (nenhuma classe com negócio na fonte, ou último negócio mais de 5 pregões atrás da data predominante do painel). Desde 29/12/2026, a data de cada papel é a do último dia com negócio (RB 06 §3.1): entram aqui também as ações suspensas, como as do BRB e a da Ambipar, e as que passam mais de uma semana sem negócio.

**Ficha** (toque ou Enter na célula), nesta ordem:
- **resumo**: distância até o teto, anos com provento e DY médio, com ressalva quando um ano fora do comum entra na média. No bloco à parte, o motivo de o teto não se aplicar (`motivoSemTeto`, com a mesma prioridade do Monitor), sem barrinha, teto nem margem: o Monitor calcula esses números, mas não os aplica;
- **alertas do Monitor**: um item por alerta, com o ano e o número da empresa, os graves primeiro, e onde conferir;
- **de onde vem o preço-teto robusto**: barras dos proventos por ação ano a ano, cheias para os anos que entram na conta e vazadas para os que ficam fora, com o motivo por escrito. No bloco à parte, só os valores de cada ano;
- **DY médio**, com o dos últimos 12 meses;
- **critérios do Monitor**, um por um (abaixo do teto, alerta, liquidez, qualidade beta), sem somar;
- **classes de ação**, quando há mais de uma;
- **tipo de controle** e controlador, com a data da pesquisa. "Verificar" no Monitor vira "a conferir". Nesse caso, e quando `controle_nota` traz `PENDENTE`, a ficha diz "Falta confirmar em documento oficial". Quando o controlador é pessoa física, o nome aparece porque é dado público de controle, o mesmo do Monitor;
- links para o Monitor e para Cotações do BESST.

Nos modos, trocados dentro da própria ficha:
- **Iniciante:** sem valores em R$ e sem o número da nota de qualidade.
- **Completo:** acrescenta valores por ação, preço-teto robusto, margem robusta, liquidez, data do preço de cada classe e o número da nota de qualidade (com "provisória" quando for o caso).

**Textos dos alertas:** cada código tem em `legenda.json` um texto para cada modo e uma `reserva`, usada quando falta número. `fora` é o texto para quem está fora da grade, onde o preço-teto não pode servir de medida; `zero`, para o ano sem nenhum provento; `simples`, para quando o alerta veio da média simples e a margem robusta está dentro do limite. Os textos nunca citam nome de método nem juízo sobre o preço, mesmo quando o texto do Monitor cita.

**Exibição:** "Quadro inteiro" (blocos encostados; padrão em qualquer largura, refeito ao girar ou redimensionar a tela) ou "Um setor por vez" (uma lista por setor).

## Limites mantidos
- **Sem cotação bruta.** A página não mostra a cotação em lugar nenhum. A margem robusta (derivada, em %) aparece na célula; o teto robusto em R$ aparece só na ficha Completa.
- **Sem marca que some critérios.** O fundo da célula é só a cor leve do setor; nenhuma cor é verde ou vermelha. Os critérios do Monitor aparecem só na ficha, um por um.
- **Sem filtro nem ordenação escolhida pelo leitor.**
- **Posição limitada.** A posição só lê `CAMPOS_POSICAO`: ticker, empresa, setor, preco, data, liquidez_mil, status_robusto, margem_robusta e preco_teto_robusto. Alerta, nota, DY, proventos e controle não mudam a posição; um teste de mutação confere isso.
- **Aviso visível.** "O que este quadro não diz" fica acima da dobra a 360×640 (termina em 580 px): as primeiras células não são indicação; o teto é conta com proventos passados, a cotação pode cair mais ou subir, e dá para perder dinheiro; os números não são nota, e célula sem triângulo não é ação segura; as cores mostram o setor e, na barrinha, quanto a cotação passa do teto.
- **O que a página não sabe, ela não afirma.** O painel não publica o preço médio de cada ano; por isso um pagamento fora do comum "pode puxar" o DY médio. Um pagamento alto "pode ter sido único ou uma mudança no valor". Sem cotação recente, talvez ninguém tenha negociado a ação, a negociação esteja suspensa, a ação tenha saído da bolsa ou a fonte tenha falhado: a ficha diz as quatro possibilidades.
- **Sem previsão.** Do texto do Monitor sobre situação especial, a ficha mostra só o fato, antes do travessão. O que vem depois costuma ser previsão e não aparece.

## Como funciona
- `quadro.js` reúne funções puras, sem DOM e sem relógio:
  - `posicionar(papeis, {atraso, limiteAtraso})`, `faixaDe(papel)`, `sequencia(r, setor)`, `sequenciaBloco(r, setor)`, `arranjo(contagens, largura)`, `selos(papel, fundamento, limiteLiquidez)` (critérios da ficha) e `motivoSemTeto(papel)` (texto da ficha no bloco à parte);
  - `anosComProvento(papel, anoRef)` e `contarPregoes(data, ref, pregaoAnterior)`.
- `leitura.js` transforma os campos do painel nos textos da ficha, também sem DOM e sem relógio: `alertas`, `barras`, `explicaBarras`, `contaDoTeto`, `resumo`, `dyMedio`, `criterios` e `controle`. `arredondar` repete o arredondamento do Python, para os números ficarem iguais aos do Monitor.
- A página carrega `../besst-cotacoes/ordem.js`, que faz a validação do painel, calcula a data predominante, traz o calendário de pregões da B3 e gera o aviso de atraso. As faixas são as mesmas da função `faixa` de lá, e um teste confere isso. Mudança nesse arquivo dispara os testes desta página.
- Textos, rótulos, glossário, exercício e a célula-chave fictícia (`XXXX3`) ficam em `legenda.json`. Só o topo da página fica no HTML.
- Sem `innerHTML`: os dados entram na página só como texto.
- O navegador guarda só o modo e a exibição, nas chaves `besst-quadro-modo` e `besst-quadro-vista`.
- Link direto: `?modo=iniciante&vista=quadro#quadro` abre no quadro. Como a página é montada depois de carregar os dados, ela mesma rola até a âncora no fim (`irParaAncora`).
- Sem coleta própria: a página acompanha a atualização diária do Monitor BESST.

## Contagens
`node scripts/quadro/contagem.js` monta a tabela setor × faixa com a mesma função da página.

Painel de 23/12/2026, no fechamento:
- 141 papéis e 82 nomes de empresa;
- 37 empresas na grade;
- 26 em "teto não se aplica" e 19 em "sem cotação recente";
- critérios "sim" na grade, cada um separado: abaixo do teto 15, sem alerta 11, liquidez 32, qualidade 29.

## Testes
- `python3 -m unittest tests/test_besst_quadro.py`: teste textual. Cobre vocabulário proibido, avisos, cores só no `:root` e nunca verde ou vermelho para setor, contraste calculado nos dois temas, ausência de `innerHTML`, ausência de domínio externo e ausência de cotação bruta.
- `node --test tests/quadro.test.js`: teste da posição. Cobre:
  - cada empresa aparece uma vez, e embaralhar a entrada não muda nada;
  - faixas iguais às de Cotações e ordem por liquidez;
  - mutação, com controle positivo pela margem;
  - classe exibida pela liquidez;
  - bloco à parte;
  - sequência de leitura e critérios da ficha;
  - contrato com `ordem.js`.
- `node --test tests/quadro_leitura.test.js`: textos da ficha. Refaz as contas a partir de `dados/besst/brutos/ultimo.json` e confere cada número e cada ano citado nos alertas, nas barras, no DY e no resumo, nos dois modos. Também confere que os limites citados são os de `scripts/besst_painel.py`, que os números são os mesmos do texto do Monitor e que dado malformado cai no texto reserva.
- `node --test tests/quadro_pagina.test.js`: página em jsdom. Cobre:
  - ficha com e sem `showModal`, foco, Esc e giro da tela com a ficha aberta;
  - triângulo igual ao nível do Monitor e um item por alerta;
  - modo trocado dentro da ficha, sem fechar;
  - chave antes das células e exercício que não guarda nada;
  - XSS, painel malformado e fundamentos ausentes;
  - aviso de atraso;
  - ausência de R$ no Iniciante;
  - teto e margem no Completo;
  - teto que não se aplica: motivo na ficha, sem barrinha, teto nem margem;
  - número da nota de qualidade só no Completo;
  - link direto com `#quadro`;
  - célula com letra de controle, margem e DY médio iguais ao painel, sem selos;
  - ordem de leitura de cada setor igual a `Q.sequencia`.
  
  Precisa de `npm i --no-save jsdom@26.1.0`. No CI, a falta do jsdom é erro.
- As empresas de exemplo são escolhidas pela situação, não pelo código. Assim, a atualização diária dos dados não derruba os testes.
- Workflow `.github/workflows/testes-besst-quadro.yml`: roda em PR, semanalmente e manualmente.

## Conferência manual pendente
- Celular real a 360 px e leitor de tela (VoiceOver ou TalkBack), nos temas claro e escuro.
- Teste com 2 ou 3 pessoas leigas: o roteiro de cinco perguntas, com o que conta como acerto, está em `docs/besst-quadro/fase2-otimizacao.md`.

Material educativo. Não é recomendação de investimento.
