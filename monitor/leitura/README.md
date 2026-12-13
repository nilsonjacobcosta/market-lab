# Mapa de Leitura

**Status:** em teste; ainda não publicado com dados reais. Versão da leitura: 1.3-py.1.

Mostra, para EUR/BRL, USD/BRL, EUR/USD, DXY e Bitcoin/USD, a direção no mês, na semana e no dia, o nível que anula a leitura e um gráfico (próprio ou widget do TradingView). Modos Iniciante e Avançado. Endereço: `?ativo=eurbrl&modo=iniciante&grafico=proprio`.

## Dados

| Arquivo (branch `dados-leitura`) | Quem grava | Frequência |
|---|---|---|
| `leitura.json`, no repositório `market-lab-dados` | rotina em repositório privado | diária |
| `precos.json`, neste repositório | `.github/workflows/atualizar-leitura.yml` | cerca de 30 minutos |

Fonte: Yahoo Finance. Ver a leitura dos termos de uso em `carteiras/besst-cotacoes/README.md`; este painel amplia o uso.

## Exceção aos princípios do market-lab

O cálculo da leitura **não está publicado**. Os números de `leitura.json` não podem ser recalculados a partir deste repositório, e a página avisa isso no rodapé. O nível mostrado não é segredo: quem estudar os dados pode deduzir como ele é obtido.

## Limitações

- A regra não passou por teste histórico; a leitura descreve, não prevê.
- Câmbio não tem volume centralizado.
- O símbolo do DXY no widget não foi definido: só há gráfico próprio.
- O Advanced Chart não foi testado com estes símbolos.

Material educativo. Não é recomendação de investimento.
