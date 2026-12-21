# Price Action — estudos (prévia)

Espaço de estudo das ferramentas de leitura de gráfico. Primeira sessão: Bitcoin. Material de estudo, não é recomendação; descreve o que o preço fez.

**Estado:** prévia local com `_amostra/btc.json` **sintético** (campo `amostra: true`, faixa "DADOS SINTÉTICOS" visível na página). Não são preços do Bitcoin.

## Como funciona
- **Modo Simples (padrão):** título, último fechamento, janela (3M / 6M / 1A / Tudo), uma frase-resumo calculada no navegador (só passado: preço, % abaixo do topo de 12 meses e a faixa de reação mais próxima), gráfico de velas com 2 zonas (a mais próxima acima, traço contínuo, e a mais próxima abaixo, tracejado) e a linha do preço atual, tela cheia, botão "Ferramentas", aviso fixo e chave de tema.
- **Gaveta "Ferramentas" (recolhida):** prazo diário/semanal/mensal, mais zonas (até 3 de cada lado), Média 50, Fibonacci, linhas de tendência, figuras (só a mais recente por padrão), pivôs confirmados, escalas, tabelas e cartões "o que é" com nível de evidência. Foco preso, `Esc` e toque fora fecham. Painel lateral no desktop, gaveta inferior no celular.
- **Leveza:** `index.html` (HTML+CSS+JS iniciais) ≤ 24 KB; `ferramentas.js` (≤ 40 KB) só é baixado ao abrir a gaveta pela primeira vez. O teste `tests/test_price_action.py` mede os dois.
- `index.html` lê `btc.json` (em produção, `price-action/btc.json` da branch `dados-leitura` do market-lab-dados; em localhost, `_amostra/btc.json`) e desenha em canvas.
- O cálculo (`leitura`) vem do motor privado `setups/leitura-tecnica` (repositório tradingview-setups); o site recebe só o resultado. O motor continua gerando `leitura.prolongamentos`, mas a interface não os usa mais.
- Zonas, razões, linhas e figuras são recalculadas a cada atualização (janela móvel); pivôs confirmados não mudam.

## Removido da interface nesta versão
Prolongamentos (retas, pescoços, medida da figura, extensões de Fibonacci), candles ilustrativos, selos P e faixa "à frente".

## Falta para sair da prévia
1. Fazer o merge do PR do coletor no repositório privado (tradingview-setups), que publica o `btc.json` real todo dia (Yahoo, para estudo).
2. Revisão final do dono e merge desta reconstrução.
3. Referências marcadas "não reverificado nesta revisão" nos cartões (Park e Irwin 2007; Lo, Mamaysky e Wang 2000; Osler 2000) e "[referência não verificada]" (linhas e figuras em cripto).
