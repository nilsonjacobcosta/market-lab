# Quadro do BESST

> Página didática. Material educativo. Não é recomendação de investimento (Res. CVM 20/2021).

Página: `carteiras/besst-quadro/` · Dados: `dados/besst/painel.json` e `dados/besst/estatais.json` (só a data `atualizado`) · Proposta e pareceres: `docs/besst-quadro/` · Manutenção: `manutencao/runbooks/13-besst-quadro.md`.

## O que é
Um mapa das empresas do Monitor BESST que pega emprestada da tabela periódica **só a forma de ler**: colunas, linhas, uma célula com as mesmas informações nos mesmos lugares, uma célula-chave explicando cada canto e um bloco à parte embaixo.

- **Coluna = setor**, na ordem da sigla (Bancos, Energia, Seguros, Saneamento, Telecomunicações).
- **Linha = tipo de controle** (estatal estadual, estatal estrangeira, estatal federal, participação estatal relevante, privada), em ordem alfabética do rótulo. Controle desconhecido vira a linha "Controle a conferir".
- **Célula = empresa** (uma por empresa, não por papel). O código exibido é o da classe cotada e em dia com maior liquidez média de 3 meses; no empate, o código em ordem alfabética. As outras classes ficam na ficha.
- **Dentro da casa, ordem alfabética pelo código.** Nada de numeração global.
- **Cantos da célula:** código (centro), nome (embaixo), anos com provento "N de 5" (em cima, à esquerda), marca de alerta em texto `!` atenção, `!!` grave, `※` situação especial (em cima, à direita). A faixa colorida no topo é o setor.
- **Bloco à parte:** empresas sem nenhuma classe cotada na fonte usada, ou com a última cotação mais de 5 pregões atrás da data predominante do painel (hoje, a Oi).
- **Ficha** (toque ou Enter na célula): controle e controlador com a data da classificação, classes de ação, anos com provento, alertas e situação especial, links para o Monitor e para Cotações do BESST. Modo **Iniciante**: textos simples, sem valores em R$. Modo **Completo**: acrescenta a data do preço e a liquidez de cada classe e o texto completo dos alertas.
- **Exibição:** "Quadro inteiro" (tabela única; padrão a partir de 900 px) ou "Um setor por vez" (uma tabela por setor, sem rolagem lateral; padrão no celular).

## O que a página não faz (decisões dos juízes, 12/12/2026)
- Posição, cor e ordem **não** dependem de preço-teto, margem, status, DY, nota de qualidade ou nível de alerta. Um teste de mutação confere isso.
- Não mostra preço, preço-teto nem margem em lugar nenhum (preço-teto e margem ficam no Monitor BESST).
- Não tem filtro nem ordenação escolhida pelo leitor.
- Nenhuma cor verde ou vermelha para setor; nada depende só de cor.
- Liquidez **não** é linha: as faixas coincidiriam com os limiares de alerta do Monitor (50 e 500 mil por dia) e mudariam de um dia para o outro.

## Como funciona
- `quadro.js`: função pura `posicionar(papeis, {atraso, limiteAtraso})`, sem DOM nem relógio. Lê só os campos de `CAMPOS_POSICAO` (ticker, empresa, setor, controle, preco, data, liquidez_mil).
- A página carrega `../besst-cotacoes/ordem.js` (validação do painel, data predominante, calendário de pregões da B3 e aviso de atraso). Mudança nesse arquivo dispara os testes desta página.
- Textos, rótulos, glossário e a célula-chave fictícia (`XXXX3`) ficam em `legenda.json`.
- Sem `innerHTML`: os dados do JSON entram na página só como texto.
- Guarda no navegador apenas o modo e a exibição (chaves `besst-quadro-modo` e `besst-quadro-vista`).
- Sem coleta própria nem workflow de dados: acompanha a atualização diária do Monitor BESST.

## Contagens
`node scripts/quadro/contagem.js` gera a tabela setor × controle a partir do `painel.json` com a mesma função da página. Em 11/12/2026 (preços intradiários): 141 papéis, 82 empresas, 63 na grade, 19 no bloco à parte, 9 de 25 casas vazias.

## Testes
- `python3 -m unittest tests/test_besst_quadro.py` (textual: vocabulário proibido, avisos, cores só no `:root`, contraste calculado nos dois temas, sem `innerHTML`, sem domínio externo, sem uso de preço além de "tem cotação?").
- `node --test tests/quadro.test.js` (posição: cada empresa uma vez, embaralhar não muda, ordem alfabética, mutação, classe exibida, bloco à parte, contrato com `ordem.js`).
- `node --test tests/quadro_pagina.test.js` (página em jsdom: ficha com e sem `showModal`, foco e Esc, XSS, painel malformado, atraso, textos antes do quadro). Precisa de `npm i --no-save jsdom@26`; no CI, a falta do jsdom é erro.
- Workflow: `.github/workflows/testes-besst-quadro.yml` (PR, semanal e manual).

## Conferência manual pendente
- Celular real a 360 px, leitor de tela (VoiceOver ou TalkBack) e temas claro e escuro.
- Teste rápido com 2 ou 3 pessoas leigas: "alguma linha vale mais que outra?" e "a página indica o que negociar?". Passa se todos responderem que não.

Material educativo. Não é recomendação de investimento.
