# Painel de Ativos

Painel de mercado organizado em blocos: índices americanos, europeus e asiáticos, cesta DX, commodities, outros ativos (futuros, juros, cripto), moedas do mundo e emergentes.

## Fonte e atualização

- Cotações: Yahoo Finance (endpoint `chart`), coletadas por `scripts/ativos/coletar_ativos.py`.
- Juros oficiais: Federal Reserve Bank of New York (meta do Fed), US Treasury, Bank of England, Bundesbank, Ministério das Finanças do Japão e ChinaBond (`scripts/ativos/fontes_oficiais.py`). São dados de fechamento, com a data da observação.
- Os dados ficam na branch `dados-ativos` (arquivo `cotacoes.json`), separada da `main`, para não poluir o histórico do código. A página lê o JSON direto dessa branch.
- A página fica na `main` (GitHub Pages).
- Workflow `.github/workflows/atualizar-ativos.yml`: agendado a cada 30 minutos e também acordado por outras rotinas e por mudanças na `main`; coleta feita há menos de 20 minutos não se repete. Sem garantia de horário: o GitHub atrasa ou pula execuções.
- Cada linha mostra a hora da cotação. Itens com **captura** são o valor transcrito da captura de tela de 10/11/2026 (sem fonte automática); **anterior** é a última cotação obtida antes de uma falha; **sem fonte** não tem cotação automática.
- Se a atualização passar de 90 minutos, a página mostra um aviso.

## Limitações

- O endpoint do Yahoo não é oficial e pode mudar ou bloquear sem aviso.
- Sem linha no painel por falta de fonte utilizável: BCOM, minério de ferro, CDS Brasil 5 anos e MOEX. A linha do CME FedWatch virou a meta oficial de juros do Fed.
- A variação é sobre o fechamento do pregão anterior; na meta do Fed, é a mudança em pontos-base.
- Cotações podem ter atraso; não são tempo real.

## Para mudar ativos

Edite `scripts/ativos/catalogo.py`. Para testar localmente: `COTACOES_SAIDA=/tmp/cotacoes.json python3 scripts/ativos/coletar_ativos.py`.

Material educativo. Não é recomendação de investimento.

## Tema claro e escuro

A página segue a aparência do sistema (`prefers-color-scheme`): claro por padrão, escuro quando o sistema está escuro. O escuro mantém as cores de antes. As cores vivem só nas variáveis do `:root` (testes em `tests/test_ativos_tema.py`).
