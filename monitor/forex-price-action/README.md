# Forex price action — estudos (prévia)

Página de estudo de leitura de gráfico para pares de câmbio. Material de estudo, não é recomendação. Descreve o que o preço fez. Não prevê nem recomenda.

**Estado:** prévia. A pasta `_amostra/` tem arquivos **sintéticos** (campo `amostra: true`, faixa "AMOSTRA DE TESTE" visível na página), derivados de `monitor/price-action/_amostra/btc.json` com preços reescalados e a leitura recalculada pelo motor privado; **não são cotações reais** e não representam nenhum ativo. Em produção a página lê `price-action/forex/indice.json` e um arquivo por ativo na branch `dados-leitura` do repositório `market-lab-dados`; enquanto o coletor (repositório privado, em PR) não for mesclado e medido, a página mostra "índice de ativos indisponível".

## Como funciona
- Cópia da página leve do Bitcoin (`monitor/price-action/`, que não foi alterada): Modo Simples, frase-resumo, gráfico de velas, gaveta "Ferramentas" (`ferramentas.js`, sob demanda), mira do cursor e aviso fixo.
- **Lista e ativo:** uma linha com dois `<select>` nativos em cascata (Lista, Ativo), 50% da largura cada, inclusive a 360 px. Trocar a Lista mantém o ativo se ele existir e estiver habilitado na nova lista; senão passa para o primeiro item habilitado. Item sem dados fica desabilitado, com o motivo no texto (ex.: "ABCB4 (sem dados)"). O link `#CHAVE` abre a lista que contém o ativo (a primeira, se estiver em mais de uma); chave inválida, ausente da lista ou de item desabilitado abre o ativo padrão.
- **Faixa reservada** (altura fixa, abaixo dos selects): Buscar (só em lista com mais de 40 itens), a linha fixa da lista (quando a lista tem). Vem de `seletor.js` (≤ 4 KB, mesma cópia nas três páginas), carregado só quando preciso; sem ele os selects nativos continuam funcionando. Buscar refiltra o mesmo select; só a tecla Enter escolhe o primeiro resultado habilitado.
- **Janela por data:** 3M, 6M e 1A são 90, 180 e 365 dias de calendário antes da última barra; "topo de 12 meses" é o máximo dos últimos 365 dias. No prazo mensal 3M e 6M ficam desabilitados. Com menos de 365 dias de histórico a frase diz "período disponível (N dias)" e 1A fica desabilitado.
- **Prazos** habilitados pelo conteúdo do arquivo; o motivo aparece em texto sob os botões de prazo na gaveta: "Prazo não coletado para este ativo" ou "Histórico insuficiente para este prazo".
- Os números seguem as `casas` do ativo (eixo, mira, último fechamento e frase). Avisos do ativo aparecem numa linha sob o gráfico, um de cada vez; os demais ficam na gaveta, em "Sobre os dados e a lista".
- **Leveza:** `index.html` ≤ 28 KB, `ferramentas.js` ≤ 40 KB, `seletor.js` ≤ 4 KB, `indice.json` ≤ 60 KB, arquivo por ativo ≤ 200 KB (testes medem).

## Corrigido nesta cópia (o Bitcoin continua como está)
Rótulo da mira sem arredondar para inteiro, eixo sem `toPrecision(3)`, janela por data (e não por número de barras), prazo mensal sem mínimo de 12 barras, nenhum "Bitcoin", "US$" ou "UTC" em texto visível, rodapé "Fontes" reescrito (esta página publica barras OHLC) e cartões de evidência refeitos só com estudos conferidos. O `timeZone:"UTC"` do eixo de datas permanece de propósito: as datas das barras são lidas como `T00:00:00Z`.

## Riscos e limites
- **Termos do Yahoo:** os termos do Yahoo Finance restringem a coleta automatizada e a redistribuição. Publicar as barras OHLC aqui é decisão do dono (21/12/2026), com o risco ciente e aceito.
- **Código duplicado:** as três páginas novas são cópias do Bitcoin; o código se repete (risco aceito). Uma falha corrigida em uma cópia precisa ser levada às outras.
- **Bitcoin inalterado:** `tests/test_price_action_paineis.py` compara o sha256 de `index.html`, `ferramentas.js`, `README.md` e `_amostra/btc.json` de `monitor/price-action/` e exige `git diff origin/main` vazio nessa pasta. Esse teste quebra de propósito se o dono alterar o Bitcoin; nesse caso os valores fixados no teste são atualizados junto.
- **Fuso e corte diário:** o fuso das barras vem do arquivo; a hora exata do corte diário não foi verificada, e os números podem divergir dos de outros gráficos.
- **Ajuste:** o texto de ajuste da classe fica em `indice.json` (`ajuste_texto`) e aparece na gaveta.
- **Barras com campo nulo** são descartadas pela página (e pelo coletor); nunca há preenchimento nem interpolação.
- **iOS/Safari:** `<option hidden>` não filtra select nativo; por isso Buscar reconstrói as `<option>`.
- **Faixas de barras diferentes:** pares só da lista "Cestas" têm 400 barras diárias e só diário; os das listas "Principais" e "7 majores" têm até 730 barras diárias, semanal e mensal. Zonas do mesmo tipo de par não são comparáveis entre as duas faixas.
- **Símbolos:** só 5 dos 47 pares (BRL=X, EURBRL=X, EURUSD=X, JPY=X, GBPUSD=X) têm verificação registrada, e foi em barras semanais; os outros 42 ficam "não verificado" até o ensaio da CI.
- **Regime cambial:** par com cotação administrada ou atrelada (não verificado par a par) tem faixas estreitas que refletem o regime; em pares de moedas emergentes a variação é lida em % e não em pips.
- **Fechamento do câmbio:** o fechamento diário do Yahoo em câmbio é o do começo do dia segundo o código do coletor; a última barra segue a regra de dois caminhos descrita na especificação. Não há teste contra o Yahoo real.
- **Evidência:** o cartão de médias cita Neely, Weller e Ulrich (2009) e há um cartão de regras técnicas e câmbio (Menkhoff e Taylor, 2007), cada um com suas limitações. Suporte e resistência não citam estudo: Osler (2000) foi retirado por padrão (nível fora da definição estrita de B).
- Link de tela cheia no TradingView: não incluído (não verificado).

## Pendências do dono (não executáveis no ambiente de desenvolvimento)
- Teste manual em iPhone e Android reais e com leitor de tela (VoiceOver, TalkBack, NVDA): leitura de `<optgroup>` e do `aria-live` não foi verificada.
- Decidir se Osler (2000) volta ao cartão de suporte e resistência, com a ressalva "estudo empírico de instituição oficial (Fed de Nova York); revisão por pares não demonstrada" e o texto "dados intradiários antigos de seis firmas; não vale para o gráfico diário sem teste".

## Testes
- `python3 -m unittest tests/test_price_action_paineis.py tests/test_price_action.py` (orçamentos, ids, palavras proibidas, esquema das fixtures, Bitcoin inalterado).
- `node --test tests/paineis.jsdom.test.js` (jsdom 26.1.0; falha se jsdom faltar).
- `node tests/linha_unica_360.mjs` (Playwright com o Chrome do sistema, `playwright-core` 1.63.0; falha se o Chrome faltar).
- Workflow `.github/workflows/testes-price-action.yml`.
