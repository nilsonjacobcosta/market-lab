# Price Action — estudos (prévia)

Espaço de estudo das ferramentas de leitura de gráfico. Primeira sessão: Bitcoin. Material de estudo, não é recomendação; descreve o que o preço fez.

**Estado:** prévia local com `_amostra/btc.json` **sintético** (campo `amostra: true`, faixa visível na página). Não são preços do Bitcoin.

## Como funciona
- `index.html` lê `btc.json` (em produção, `price-action/btc.json` da branch `dados-leitura` do market-lab-dados; em localhost, `_amostra/btc.json`) (`barras` OHLC diárias e `leitura` com zonas, razões e parâmetros) e desenha em canvas: velas, zonas, razões de Fibonacci, média móvel 50 e pivôs, com botões e cartões explicativos.
- O cálculo (`leitura`) vem do motor privado `setups/leitura-tecnica` (repositório tradingview-setups). O site recebe só o resultado.
- Zonas, razões, linhas e figuras são recalculadas a cada atualização (janela móvel); pivôs confirmados não mudam.

## Falta para sair da prévia
1. Fazer o merge do PR do coletor no repositório privado (tradingview-setups), que publica o `btc.json` real todo dia (Yahoo, para estudo).
2. Prazos semanal e mensal.
3. Fase 2 feita na página (linhas de tendência e figuras, nomes neutros, contagens brutas); falta só a revisão final e o merge.
