# Critérios do Monitor Portugal: Dividend Growth Global

Desde 29/12/2026 o Monitor Portugal e as Cotações Dividendos Lisboa avaliam as cotadas pela Skill Dividend Growth Global 1.0.0.

- Regras: `scripts/portugal/dgi/scripts/dgi.py` e `dgi/data/matriz_tributaria.json`, cópias sem alterações da Skill. Atualizar copiando de novo.
- Entradas: `scripts/portugal/selos_pt.py`. Setores, ano inicial e extraordinários: `dados/portugal/dgi_parametros.json`.
- Dividendos: cadastro oficial desde 2021 (data de pagamento; a Skill pede data ex, que difere poucos dias); 2015–2020 da fonte de cotações, a conferir.
- Contas: `dados/portugal/caixa_esef.json` (`scripts/portugal/caixa_esef.py`, semanal).

## Limites conhecidos
- Capital regulatório de bancos não é recolhido: ficam com Dados Insuficientes, salvo Risco de Corte.
- Utilities usam payout sobre lucro contabilístico, não ajustado.
- Dividendos extraordinários anteriores a 2021 não são identificados pela fonte; a ficha avisa quando um ano destoa.
- A matriz tributária não cobre Portugal: projeção bruta.
- A série começa em 2015: os anos de aumento nunca passam de 10.
