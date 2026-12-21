# Price Action — estudos (prévia)

Espaço de estudo das ferramentas de leitura de gráfico. Primeira sessão: Bitcoin. Material de estudo, não é recomendação; descreve o que o preço fez.

**Estado:** prévia com `dados.json` **sintético** (campo `amostra: true`, faixa visível na página). Não são preços do Bitcoin.

## Como funciona
- `index.html` lê `dados.json` (`barras` OHLC diárias e `leitura` com zonas, razões e parâmetros) e desenha em canvas: velas, zonas, razões de Fibonacci, média móvel 50 e pivôs, com botões e cartões explicativos.
- O cálculo (`leitura`) vem do motor privado `setups/leitura-tecnica` (repositório tradingview-setups). O site recebe só o resultado.
- Zonas e razões são recalculadas a cada atualização; pivôs confirmados não mudam.

## Falta para sair da prévia
1. Coletor de OHLC diário do Bitcoin (Yahoo, para estudo; termos restringem coleta e redistribuição) e rotina que roda o motor e grava `dados.json`.
2. Prazos semanal e mensal.
3. Fase 2: linhas de tendência e figuras, com nomes neutros e contagens brutas.
