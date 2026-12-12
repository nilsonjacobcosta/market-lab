# Quadro do BESST — fase 0 (proposta e decisões), 12/12/2026

Pedido do dono: usar a forma de ler a tabela periódica como inspiração para uma tabela das ações do Monitor BESST que facilite a leitura, com times de especialistas e de juízes definindo a viabilidade e o nome. Material educativo.

## 1. A analogia é viável? Sim, como mapa descritivo
A tabela periódica ensina porque a posição tem significado: grupos (colunas) reúnem elementos com propriedades semelhantes e períodos (linhas) são as faixas da tabela; a célula traz número, símbolo e nome em lugares fixos (IUPAC e Royal Society of Chemistry). Fora da química, a metáfora é criticada quando vira só enfeite, uma grade sem organização útil (críticas de design de informação a "tabelas periódicas de qualquer coisa"). A metáfora também molda o que o leitor conclui (Ziemkiewicz e Kosara, 2008), e analogias geram concepções erradas justamente nos atributos que não são comuns às duas coisas. Por isso o ensino por analogia recomenda declarar os limites dela.

Conclusão dos times: o quadro usa **só a forma de ler** (coluna, linha, célula com cantos fixos, célula-chave, bloco à parte). Ele **não promete** leis, tendências nem previsões. O bloco "O que este quadro não diz" fica visível, acima da dobra.

## 2. Decisões (especialistas E1–E4 e juízes J1–J3)
| Tema | Decisão | Por quê |
|---|---|---|
| Unidade | Uma célula por empresa (82 nomes de empresa do painel) | Com 141 células, as 39 empresas que têm mais de uma classe ocupariam 59 células a mais. A classe exibida é a de maior liquidez, com desempate pelo código, e as outras ficam na ficha. |
| Coluna | Setor, na ordem da sigla BESST | Empresas do mesmo setor dividem regulação e modelo de negócio: é o paralelo honesto com "propriedades semelhantes". |
| Linha | Tipo de controle, em ordem alfabética | Fato categórico e estável (`estatais.json`, conferido em 02/11/2026). |
| Linha por liquidez | Rejeitada (J1, J2, J3) | Os cortes de 50 e 500 mil por dia são os limiares de alerta: a faixa de baixo seria 100% "grave" por construção, e "P1 no topo" seria lido como "melhor". Além disso, 4 de 64 empresas mudaram de faixa entre 02/11 e 11/12 (recontagem do J1 na fase 0, comparando o arquivo bruto de 02/11 com o painel de 11/12; não gerada pelo script). |
| Ordem na casa | Alfabética pelo código | É o "número atômico" do quadro, declarado arbitrário. Não há numeração global. |
| Cor | Só setor, sem verde nem vermelho | Uma cor ligada ao teto ou ao alerta viraria um semáforo de compra. |
| Preço | Não exibido; teto e margem só no Monitor | Os termos da fonte de cotações proíbem redistribuir dados (README de Cotações do BESST, opção b). Também reduz a leitura como recomendação. |
| Iniciante | Mostra todas as células | Um corte reabriria a leitura "não aparecer = pior". |
| Bloco à parte | Sem cotação na fonte usada, ou cotação com mais de 5 pregões de atraso | Funciona como as duas linhas soltas da tabela periódica. O rótulo não afirma deslistagem. |
| Nome | **Quadro do BESST** (`carteiras/besst-quadro/`) | "Tabela" se confundiria com as tabelas do Monitor e das Cotações. "Periódica" prometeria periodicidade que não existe. |

## 3. Contagem (gerada por `node scripts/quadro/contagem.js`)
Painel de 11/12/2026, preços intradiários, gerado às 13h19. São 141 papéis e 82 empresas.

| Tipo de controle | Bancos | Energia | Seguros | Saneamento | Telecomunicações | Total |
|---|---:|---:|---:|---:|---:|---:|
| Estatal estadual | 5 | 5 | 0 | 2 | 0 | 12 |
| Estatal estrangeira | 1 | 5 | 0 | 0 | 1 | 7 |
| Estatal federal | 3 | 0 | 2 | 0 | 1 | 6 |
| Participação estatal relevante | 0 | 2 | 0 | 2 | 0 | 4 |
| Privada | 10 | 16 | 2 | 2 | 4 | 34 |
| **Grade (soma)** | 19 | 28 | 4 | 6 | 6 | 63 |
| Bloco à parte | 2 | 12 | 3 | 1 | 1 | 19 |

- 9 de 25 casas vazias, que aparecem com "—".
- O bloco à parte tem 18 empresas sem nenhuma classe cotada, mais a Oi (última cotação em 28/09/2026).
- Correções de J1 aos números da proposta: o bloco tem 19 empresas (e não 18); as empresas com classes em faixas de liquidez diferentes são 12 a 14, conforme se contem ou não as classes sem cotação (a proposta dizia 17); "sem_cotacao" está no campo `status`, e não em `status_robusto`.
- "82" conta nomes de empresa do `painel.json`. O próprio `estatais.json` registra sucessões que o painel mantém com nomes distintos (Omega → Serena; AES incorporada pela Auren). Juntar essas linhas é tarefa do universo (RB 03), não do quadro.

## 4. Fora da v1 (possível v2, decisão do dono)
- Modo com preço-teto e margem na ficha.
- "Isótopos": classes empilhadas na célula.
- Destaque visual das classes divergentes.

Nada disso entra sem passar de novo pelos juízes.

## Fontes
- IUPAC, Periodic Table of Elements: https://iupac.org/what-we-do/periodic-table-of-elements/. Nível B (documento de organismo científico internacional).
- Royal Society of Chemistry, glossário da tabela periódica: https://periodic-table.rsc.org/Help/FactBox. Nível C (especialista sem dados), material didático.
- Ziemkiewicz, C. e Kosara, R. (2008). The Shaping of Information by Visual Metaphors. IEEE TVCG 14(6), 1269–1276: https://www.tableau.com/research/publications/shaping-information-visual-metaphors. Nível B (estudo revisado por pares).
- Few, S., crítica à "periodic table of visualization methods": https://www.perceptualedge.com/blog/?p=81. Nível C (especialista sem dados).
- Glynn, Duit e Thiele (1995), modelo TWA de ensino por analogias, cujo último passo é indicar os limites da analogia: https://www.csun.edu/science/books/sourcebook/chapters/10-analogies/teaching-analogies.html. Nível C (especialista sem dados).
- Res. CVM 20/2021 (relatório de análise) e Ofício-Circular CVM/SIN 02/2019 (estratégias automatizadas que indicam oportunidades): lidos por resumo na fase 0, sem transcrição literal [referência não verificada quanto à redação literal]. A conclusão jurídica cabe a advogado.
- Dados: `dados/besst/painel.json` e `estatais.json`, contados por script versionado. A origem é uma fonte pública de cotações e a CVM; dado público não é dado certo.
