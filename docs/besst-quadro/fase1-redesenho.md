# Quadro do BESST — fase 1: redesenho pedido pelo dono (12/12/2026)

## Pedido
O dono revisou a versão da fase 0, em que as linhas eram o tipo de controle. Ele explicou que o quadro deve ser uma **representação visual fiel do que o Monitor BESST já mostra**.

O pedido:
- o tipo de controle vira uma anotação;
- a linha passa a mostrar a distância até o preço-teto, com quem está mais abaixo do teto mais ao topo;
- as ações com bons indicadores ganham destaque.

## Pontos levantados antes de construir
1. **O Monitor não calcula teto "projetivo".** Os dois tetos dele, o clássico e o robusto, usam proventos passados ÷ 6%.
2. **Destaque somando critérios.** Um fundo verde que junte vários indicadores numa marca automática fica perto do que o Ofício-Circular CVM/SIN 02/2019 descreve como algoritmo que indica oportunidades. Foi por esse motivo que o Monitor bloqueou a ordenação por qualidade. Com os dados de 11/12, o critério estrito (abaixo do teto, sem alerta, liquidez ≥ R$ 500 mil/dia e qualidade ≥ 2) marcaria 10 papéis de 7 empresas.
3. **Precedente:** a página Cotações do BESST já ordena por "abaixo do teto robusto primeiro" e já usa faixas de margem (decisão do dono de 19/11/2026).

## Decisões do dono
| Tema | Decisão |
|---|---|
| Teto | **Robusto**, o mesmo de Cotações do BESST |
| Linhas | **Faixas de margem**: 30% ou mais abaixo · 10% a 30% · até 10% · acima do teto · cálculo a conferir. Dentro da casa, maior liquidez primeiro |
| Destaque | **Selos por critério** (T teto, A alerta, L liquidez, Q qualidade), sem somar numa cor |
| Controle | **Letra no canto** da célula (P, F, E, X, R), com legenda |

## O que se manteve da fase 0
- Uma célula por empresa, com a classe exibida pela liquidez (nunca pela margem mais favorável).
- Coluna = setor e cor só por setor.
- Célula-chave fictícia, bloco à parte e "O que este quadro não diz" acima da dobra.
- Ficha nos modos Iniciante e Completo; a página não mostra cotação bruta.
- Sem coleta nova; a página reaproveita `besst-cotacoes/ordem.js`.

## Contagem (gerada por `node scripts/quadro/contagem.js`)
Painel de 11/12/2026, com preços intradiários das 13h19.

| Faixa | Bancos | Energia | Seguros | Saneamento | Telecomunicações | Total |
|---|---:|---:|---:|---:|---:|---:|
| 30% ou mais abaixo do teto | 2 | 4 | 0 | 0 | 0 | 6 |
| 10% a 30% abaixo do teto | 5 | 1 | 2 | 0 | 0 | 8 |
| Até 10% abaixo do teto | 1 | 0 | 0 | 0 | 0 | 1 |
| Acima do teto | 4 | 9 | 2 | 3 | 2 | 20 |
| Abaixo do teto, cálculo a conferir | 0 | 2 | 0 | 0 | 0 | 2 |
| **Grade (soma)** | 12 | 16 | 4 | 3 | 2 | 37 |
| Bloco à parte: teto não se aplica | 7 | 12 | 0 | 3 | 4 | 26 |
| Bloco à parte: sem cotação recente | 2 | 12 | 3 | 1 | 1 | 19 |

Os selos "sim" entre as 37 empresas da grade, cada critério contado separadamente: T 15 · A 12 · L 32 · Q 29.

## Riscos que permanecem (registrados para os juízes)
- **A posição agora segue um cálculo de preço.** O texto "O que este quadro não diz" afirma que a linha de cima não é indicação e que o preço pode ter caído por um problema que a conta não vê.
- **Selos lado a lado podem ser lidos como um "4 de 4".** Por isso o aviso dos selos e o glossário dizem que eles não são somados.
- **A conclusão jurídica cabe a advogado.** O dono assume a decisão de publicar, como fez no Monitor Portugal.

## Fontes
- Ofício-Circular CVM/SIN 02/2019 e Res. CVM 20/2021: os mesmos da fase 0 [referência não verificada quanto à redação literal].
- Dados: `dados/besst/painel.json`, `fundamentos.json` e `estatais.json`, contados pelo script versionado. Dado público não é dado certo.

## Revisão dos juízes (commit 1b9c421) e ajustes
- **J1 (dados) 8,5, aprovado.** `faixaDe` coincide com `ordem.js faixa` em todos os papéis cotados com teto. Teto robusto e margem na ficha conferem com o painel (BBAS3, CMIG4, SBSP3, ISAE4). Os selos de seis empresas conferem com `painel.json` e `fundamentos.json`.
- **J2 (regulatório) 8,5, aprovado.** Não encontrou termo proibido. Os avisos explicam os limites, e o arranjo não vai além do que o dono decidiu.
- **J3 (engenharia) 7,0, com duas correções obrigatórias:**
  - selos com 8,96 px no celular;
  - meta description com o desenho antigo.
  
  As duas foram aplicadas: os selos agora têm 0,72rem em duas linhas, com teste de tamanho mínimo, e a descrição foi atualizada.
- **Opcionais aplicados:**
  - texto do teto robusto igual ao método do Monitor (média sem o maior e o menor ano; mediana com 3 ou 4 anos);
  - selo A sem dupla negativa ("Alerta automático: não há / há");
  - `*` no Q quando a nota é provisória;
  - `+` depois do código quando outras classes da empresa estão em outra faixa, também no aria-label. Hoje são 11 empresas, como Cemig e Banrisul;
  - teste do Completo conferindo o teto exato do painel;
  - título do RB 13 atualizado.
- **Conferência:** 360 px sem rolagem lateral nas duas vistas e nos dois temas. Aviso e "não diz" acima da dobra (617 px a 360×640). Nenhum erro no console. Testes: Python 18/18, posição 15/15, jsdom 12/12.

## Ajuste pedido pelo dono (12/12/2026, manhã)
- A **margem robusta** passou a aparecer dentro de cada célula, logo abaixo do nome, com a convenção do Monitor (+ abaixo do teto, − acima).
- A **coluna branca de rótulos à esquerda** foi retirada. Cada faixa virou um grupo de linhas, com o título numa linha própria de largura total (`th scope="rowgroup"`), e o nome acessível da célula também traz a faixa e a margem.
- **Efeitos:** o quadro ganha largura (mínimo de 760 px no "Quadro inteiro") e, no celular, cabem 3 a 4 células por linha. Os testes foram atualizados: margem da célula igual ao painel (BBAS3 +46,7%; SBSP3 com −) e nenhuma coluna de rótulos.

## Segundo ajuste pedido pelo dono (12/12/2026, manhã)
- **Células encostadas, "tipo a tabela periódica":** saíram as linhas de título de faixa. Em cada setor, as células seguem a ordem das faixas de margem e, dentro da faixa, a liquidez (`Q.sequencia`), lidas da esquerda para a direita e de cima para baixo. A cor do setor aparece numa faixa fina no topo e num fundo leve (9%) em cada célula, com contraste ≥ 4,5:1 calculado por teste.
- **Selos T/A/L/Q saíram da célula** (pesavam a leitura). O **DY médio de 5 anos** ocupa o rodapé. Os quatro critérios continuam na ficha, um por um.
- **Cálculo a conferir:** a margem leva " ?" (por exemplo ISAE4 e CPFE3, que aparecem depois das "acima do teto" com margem positiva).
- **Testes:** a ordem na tela é igual a `Q.sequencia` em cada setor; o DY e a margem da célula são iguais ao painel; não há selos nem linhas de título de faixa.
- **Revisão dos juízes (commit 27f773b):**
  - **J1 9, aprovado:** conferiu as 82 células (margem e DY) e a ordem de leitura dos 5 setores.
  - **J3 9, aprovado:** 360 px sem rolagem lateral, contraste mínimo de 7,8:1 sobre o fundo tingido, foco visível.
  - **J2 7, com correções obrigatórias de texto:** havia restos do desenho anterior ("linha de cima", "a linha é a dela", "selo A", meta description e README). **Aplicadas:**
    - o aviso agora diz "as primeiras células de cada setor não são indicação";
    - a célula-chave volta a explicar o "+";
    - o DY passou a "até 5 anos";
    - `.margem.txt` subiu para 0,7rem;
    - um teste novo impede os textos antigos.

## Terceiro ajuste pedido pelo dono (12/12/2026): arranjo de tabela periódica
- Saiu a faixa fixa com o nome dos setores no alto das colunas. Cada setor virou um **bloco retangular de células encostadas**, com borda e cor próprias e o nome pequeno sobre a borda. Os blocos ficam lado a lado na ordem B-E-S-S-T, como os blocos da tabela periódica.
- `Q.arranjo(contagens, largura)` (função pura, testada) escolhe quantas colunas cada bloco tem para que o conjunto fique o mais compacto possível na largura da tela.
  - Desktop de 1280 px: blocos de 4, 6, 2, 1 e 1 colunas, com 3 linhas de altura.
  - Celular de 360 px: 4 células por linha, com os blocos um abaixo do outro.
- Uma **legenda de cores** acima do quadro dá nome a cada cor. A cor não é o único sinal do setor: cada bloco também tem nome na borda, rótulo acessível ("Bancos, 12 empresas") e posição fixa na ordem BESST.
- "Quadro inteiro" passou a ser a vista padrão também no celular, porque não há mais rolagem lateral: a largura rolável é igual à da tela em 1280, 1024, 768, 412 e 360 px.
- **Revisão dos juízes (commit 6c63c61):** J1 deu 9,0 e aprovou. J2 e J3 deram 7,5 cada, com correções obrigatórias, todas aplicadas:
  - **J2:** dois textos ainda diziam "coluna = setor" (descrição da página e subtítulo). Foram trocados, e um teste agora barra essas frases.
  - **J3:** com a ficha aberta durante um redimensionamento, o arranjo não era refeito ao fechá-la. Agora é refeito antes de devolver o foco. Conferido no Playwright: 1024 px com a ficha aberta → 360 px → Esc deixa a largura rolável em 360 e o foco volta para a célula.
  - **Também aplicados:** etiqueta do setor com 0,7rem e reticências quando o bloco é estreito, e 8 px de espaço entre as linhas de blocos.

## Quarto ajuste pedido pelo dono (12/12/2026): barrinha de calor
- Quando a margem é negativa (cotação acima do teto robusto), a célula mostra uma barrinha de 5 partes no lugar do número.
- Níveis (`Q.nivelCalor`): até 10% · 10–30% · 30–60% · 60–100% · mais de 100% acima do teto.
- A informação não depende só da cor: o nível está no número de partes preenchidas, e os tons quentes escurecem a cada nível.
  - Teste: contraste ≥ 3:1 com o fundo da célula nos dois temas; nenhum tom verde.
- Uma legenda da barrinha fica acima do quadro, com a nota: "mostra só quanto a cotação passa do teto calculado; não é indicação".
- O valor exato continua na ficha (modo Completo) e no nome acessível da célula ("barra de calor N de 5").
- Com o painel de 11/12/2026: 20 empresas da grade estão acima do teto. A SBSP3 (−601,6%) fica no nível 5, e a CXSE3 (−6,1%) no nível 1.
- **Revisão dos juízes (commit 6ab6cd5):**
  - J1 deu 9,5 e aprovou. Conferiu o nível da barrinha das 20 células acima do teto.
  - J2 deu 8 e aprovou com uma correção: a nota da legenda dizia que o valor exato está na ficha. Agora diz "o nível aparece na ficha, e o valor exato, na ficha do modo Completo".
  - J3 deu 7 e não aprovou. No alto contraste do Windows, as partes preenchidas e as vazias ficavam iguais. Corrigido com `forced-color-adjust:none` e preenchimento `CanvasText`, e conferido no Chromium em modo forced-colors: preenchida em preto, vazia transparente.
  - **Também aplicados:**
    - legenda da barrinha também na vista "Um setor por vez";
    - teste de contraste das partes contra o fundo tingido de cada setor (mínimo de 3:1).
