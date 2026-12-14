# Como o preço se moveu (BESST)

> Mapa de Leitura das ações do BESST. Material educativo, não é recomendação de investimento. **Em teste.**

Página: `carteiras/besst-movimento/`.

- **Dados:** `market-lab-dados`, branch `dados-leitura`, pasta `besst/`: `leitura.json` (um estado por ação) e `precos/<TICKER>.json` (2 anos de fechamentos, datas ex de proventos e estados dos últimos 12 meses).
- **Cálculo:** privado. O site recebe só o resultado. A regra não passou por teste histórico.
- **Preços:** Yahoo Finance, ajustados por proventos e desdobramentos, atualizados uma vez por dia depois do fechamento.
- **Lista:** uma ação por empresa, a mais líquida entre as cotadas sem baixa liquidez no Monitor BESST.
- **Modos:** Iniciante e Avançado, com gráfico próprio ou widget do TradingView (não ajustado como o gráfico próprio).
- Separada do preço-teto, para não sugerir compra, venda ou espera.
- `?ativo=BBAS3&modo=avancado&grafico=tv` pré-seleciona.
