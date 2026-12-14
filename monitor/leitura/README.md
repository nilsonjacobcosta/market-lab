# Mapa de Leitura

**Status:** em teste. Versão da leitura: 1.3-py.1.

Mostra, para EUR/BRL, USD/BRL, EUR/USD, DXY e Bitcoin/USD, a direção no mês, na semana e no dia, o nível da leitura e um gráfico (próprio ou widget do TradingView). Modos Iniciante e Avançado. Endereço: `?ativo=eurbrl&modo=iniciante&grafico=proprio`.

## Dados

| Arquivo (branch `dados-leitura`) | Quem grava | Frequência |
|---|---|---|
| `leitura.json`, no repositório `market-lab-dados` | rotina em repositório privado | diária |
| `precos.json`, neste repositório | `.github/workflows/atualizar-leitura.yml` | várias vezes ao dia, sem horário garantido |

Fonte: Yahoo Finance. Ver a leitura dos termos de uso em `carteiras/besst-cotacoes/README.md`; este painel amplia o uso.

## Gráfico próprio e quadro

- `precos.json` traz só 1 ano de fechamentos. A página calcula dele as médias de 50 e 200 dias e o RSI 14 (`rsiWilder` de `../mercados/calculos.js`). Cada linha começa quando há janela: a média de 200 dias só aparece a partir do 200º dia do período.
- Os indicadores aparecem só no modo Avançado, desligados por padrão, e não fazem parte da leitura.
- O quadro "O que os preços mostram até agora" usa só preços públicos. No Bitcoin, lê também `mercados.json` (branch `dados-mercados`) e usa `../mercados/calculos.js`: média de 200 semanas, preço realizado e MVRV. Os dois últimos vêm da Coin Metrics, sob [CC BY-NC 4.0](https://raw.githubusercontent.com/coinmetrics/data/master/LICENSE) (uso não comercial, fora da licença MIT). Sem esse arquivo, o cartão não é afetado. No CI, os testes da página (npm e jsdom) rodam só em pull request.
- O dia do Bitcoin fecha às 00h UTC (21h de Brasília), conforme a coleta de preços.

## Testes

```
python3 -m unittest tests/test_leitura.py
npm i --no-save jsdom@26.1.0 && node --test tests/leitura_pagina.test.js
```

## Exceção aos princípios do market-lab

O cálculo da leitura **não está publicado**. Os números de `leitura.json` não podem ser recalculados a partir deste repositório, e a página avisa isso no rodapé. O nível mostrado não é segredo: quem estudar os dados pode deduzir como ele é obtido.

## Limitações

- A regra não passou por teste histórico; a leitura descreve, não prevê.
- Câmbio não tem volume centralizado.
- O símbolo do DXY no widget não foi definido: só há gráfico próprio.
- O Advanced Chart não foi testado com estes símbolos.

Material educativo. Não é recomendação de investimento.
