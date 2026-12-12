# Quadro do BESST — pareceres da fase 0 (12/12/2026)

Resumo dos pareceres. Os times são sessões de IA com papéis definidos. A decisão de publicar é do dono.

## Especialistas
- **E1 — Dados e método.** A analogia é viável. Propôs as linhas por faixa de liquidez (cortes em 5×10^k), o controle como família de cor, uma célula por empresa e o bloco à parte para quem não tem cotação. Rejeitou como linha o DY médio (9 dos 10 papéis com DY ≥ 12% têm alerta grave ou liquidez irrisória), a constância (70% das empresas cairiam numa só linha) e a nota BETA. Pediu que a função de layout não leia status, teto nem margem.
- **E2 — Didática e visualização.** A analogia só vale se linha e coluna forem classificações factuais e estáveis. Propôs coluna = setor, linha = controle, ordem alfabética, a célula-chave com uma empresa fictícia e o bloco obrigatório "O que esta tabela não diz", além de setores empilhados no celular. Citou críticas de design (Few, Peltier) e estudos sobre metáforas e analogias (Ziemkiewicz e Kosara; modelo TWA).
- **E3 — Regulatório.** A página deve ser um mapa descritivo, não um ordenamento. O ponto mais sensível é o Ofício-Circular CVM/SIN 02/2019: algoritmo que destaca oportunidades. Recomendou cor só por setor, nada de verde ou vermelho, nenhum preço bruto, vocabulário proibido e textos obrigatórios acima da dobra.
- **E4 — Engenharia.** Recomendou tabela HTML semântica (não `role=grid`), ficha em `<dialog>` com alternativa para quando o `showModal` não existe e nenhum `innerHTML` com dado. Sugeriu reaproveitar o `ordem.js` da página irmã, com teste de contrato, e fazer o CI falhar quando faltar o jsdom.

## Juízes
| Juiz | Nota | Decisões |
|---|---:|---|
| J1 — dados e fontes | 7,0 | Empresa (82); linha = controle (liquidez rejeitada porque codifica o nível de alerta e é instável); "Quadro do BESST"; Iniciante mostra tudo. Recontou os números e corrigiu três deles. |
| J2 — regulatório e comunicação | 7,5 | Empresa; linha = controle ("P1 no topo" é lido como "melhor", e linha + teto vira filtro de dois critérios); "Quadro do BESST"; sem filtro nem ordenação do leitor; "4 de 5" no lugar de "4/5", que parece nota. |
| J3 — engenharia e operabilidade | 7,0 | Empresa; linha = controle (layout estável); uma tabela por setor no celular; contrato com `ordem.js`; v1 enxuta, sem teto e sem margem. |

**Ressalva registrada (J2):** a conclusão jurídica cabe a advogado. O parecer é uma leitura de risco.

## Critérios de aceite antes do merge
| # | Critério | Como se confere | Situação |
|---|---|---|---|
| 1 | Cada empresa exatamente uma vez; classes somam 141; embaralhar não muda | `tests/quadro.test.js` | ok |
| 2 | Classe exibida determinística (empates CEED, Oi; Brisanet com duas raízes) | `tests/quadro.test.js` | ok |
| 3 | Mutação de teto, margem, status, DY, alerta e nota não muda a posição; o código não lê esses campos | `tests/quadro.test.js` | ok |
| 4 | Bloco à parte: sem cotação ou mais de 5 pregões de atraso (Oi); 19 hoje | `tests/quadro.test.js` | ok |
| 5 | `anos_com_provento` nulo aparece como "sem dado", nunca "0 de 5" | `index.html` (`anosTexto`) | ok |
| 6 | Data e fase do painel e "controle conferido em" visíveis antes do quadro | `tests/quadro_pagina.test.js` | ok |
| 7 | Ficha com e sem `showModal`; foco e Esc; XSS; painel malformado; atraso | `tests/quadro_pagina.test.js` | ok |
| 8 | Sem jsdom no CI = erro | `tests/quadro_pagina.test.js` + `CI: true` no workflow | ok |
| 9 | Vocabulário proibido; avisos; cores só no `:root`; contraste ≥ 4,5:1 nos dois temas; sem `innerHTML`; sem domínio externo; sem preço | `tests/test_besst_quadro.py` | ok |
| 10 | Workflow dispara com mudança em `besst-cotacoes/ordem.js` | `tests/test_besst_quadro.py` | ok |
| 11 | 360 px sem rolagem lateral; aviso, "não diz" e data acima da dobra (360×640) | Playwright (Chromium), registrado em `revisao-pr.md` | ok |
| 12 | Celular real, leitor de tela e teste com 2–3 leigos | Dono | pendente |
