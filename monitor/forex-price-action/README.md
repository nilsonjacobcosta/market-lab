# Forex price action — estudos (prévia)

Página de estudo de leitura de gráfico para pares de câmbio. Material de estudo, não é recomendação. Descreve o que o preço fez. Não prevê nem recomenda.

**Estado:** prévia. A pasta `_amostra/` tem arquivos **sintéticos** (campo `amostra: true`, no formato do índice real do coletor; faixa "AMOSTRA DE TESTE" visível na página), derivados de `monitor/price-action/_amostra/btc.json` com preços reescalados e a leitura recalculada pelo motor privado; **não são cotações reais** e não representam nenhum ativo. Em produção a página lê `price-action/fx/indice.json` e um arquivo por ativo na branch `dados-leitura` do repositório `market-lab-dados`; enquanto o coletor (repositório privado, em PR) não for mesclado e medido, a página mostra "índice de ativos indisponível".

## Como funciona
- Cópia da página leve do Bitcoin (`monitor/price-action/`, que não foi alterada): Modo Simples, frase-resumo, gráfico de velas, gaveta "Ferramentas" (`ferramentas.js`, sob demanda), mira do cursor e aviso fixo.
- **Lista e ativo:** uma linha com dois `<select>` nativos em cascata (Lista, Ativo), 50% da largura cada, inclusive a 360 px. Trocar a Lista mantém o ativo se ele existir e estiver habilitado na nova lista; senão passa para o primeiro item habilitado. Item sem dados fica desabilitado, com o motivo no texto (ex.: "ABCB4 (sem dados)"). O link `#CHAVE` abre a lista que contém o ativo (a primeira, se estiver em mais de uma); chave inválida, ausente da lista ou de item desabilitado abre o ativo padrão.
- **Faixa reservada** (altura fixa, abaixo dos selects): Buscar (só em lista com mais de 40 itens), a linha fixa da lista (quando a lista tem). Vem de `seletor.js` (≤ 4 KB, mesma cópia nas três páginas), carregado só quando preciso; sem ele os selects nativos continuam funcionando. Buscar refiltra o mesmo select; só a tecla Enter escolhe o primeiro resultado habilitado.
- **Janela por data:** 3M, 6M e 1A são 90, 180 e 365 dias de calendário antes da última barra; "topo de 12 meses" é o máximo dos últimos 365 dias. No prazo mensal 3M e 6M ficam desabilitados. Com menos de 365 dias de histórico a frase diz "período disponível (N dias)" e 1A fica desabilitado.
- **Prazos** habilitados pelo conteúdo do arquivo; o motivo aparece em texto sob os botões de prazo na gaveta: "Semanal e mensal: prazo não coletado para este ativo." ou "Mensal: histórico insuficiente para este prazo." (a decisão usa `prazos_motivo` do coletor: `historico_insuficiente` vira "histórico insuficiente"; os demais motivos, como `so_diario_por_tamanho`, `calendario_ausente` e `motor_<status>`, viram "prazo não coletado").
- Os números seguem as `casas` do ativo (eixo, mira, último fechamento e frase). Avisos do ativo aparecem numa linha sob o gráfico, um de cada vez; os demais ficam na gaveta, em "Sobre os dados e a lista".
- **Leveza:** `index.html` ≤ 28 KB, `ferramentas.js` ≤ 40 KB, `seletor.js` ≤ 4 KB, `indice.json` ≤ 60 KB, arquivo por ativo ≤ 200 KB (testes medem).

## Integração com o coletor (PR 18, branch `price-action-coletor`)
- A página lê o `indice.json` real do coletor: `listas` com id em MAIÚSCULAS (`A`, `B`, `C`); chaves do Forex em minúsculas (`usdbrl`) e as demais em maiúsculas (o `#hash` não diferencia maiúsculas); `nota` como OBJETO `{aviso: texto}` (o texto da nota é o texto do aviso); `prazos_motivo`; `situacoes_revisao` (data usada no texto de situação especial); `arquivo` AUSENTE quando não há arquivo (ativo `sem_dados` ou `listagem_cancelada`: item desabilitado, nenhum pedido de rede).
- O coletor não publica `textos`, `serie_texto`, `texto` nem `linha` das listas: esses textos fixos moram na própria página (constante `PG` em `index.html` e `LT` em `ferramentas.js`). Se o índice trouxer algum deles, o do índice prevalece.
- O título da lista C de Lisboa vem do índice (`Principais pagadoras (critérios do painel)`, 42 caracteres); os testes não supõem o tamanho.
- Testes com a saída real: `tests/fixtures_coletor/` (índice real de cada classe e um arquivo de ativo real, gerados sem rede com as fixtures do próprio coletor; origem em `_origem.txt`), usados em jsdom e em Playwright.

## Desvios da especificação (15) e decisões em aberto
1. Nome da pasta de Lisboa: `lisboa-price-action` (a especificação dizia `dividendos-lisboa-price-action`). **Decisão do dono pendente.**
2. Prefixo da mensagem de prazo: "Semanal e mensal: prazo não coletado para este ativo." (minúsculas depois dos dois-pontos); a frase fixa do Adendo D fica contida.
3. A página lê campos extras do índice (`ajuste_texto`, `calendario`, `prazos_motivo`, `situacoes_revisao`, `nota`, `amostra`).
4. Altura da faixa reservada diferente por página (66, 80 e 96 px). Decisão do dono: mantida.
5. Texto da lista A do BESST na gaveta, não na faixa.
6. Fixtures com 400 barras diárias.
7. Índice de amostra pequeno (não 47 nem 141 itens); o pior caso é medido por teste.
8. Marcação de Escalas e Números movida para `ferramentas.js`.
9. Sem verificação de defasagem para `amostra`.
10. `seletor.js` sempre carregado no BESST (por causa de "Vistos há pouco").
11. "Vistos há pouco" só registra seleção feita pelo usuário.
12. Sem `hashchange`: o `#hash` vale na abertura.
13. Cartões de Menkhoff e de Neely reescritos para só dizer o que foi conferido.
14. Osler (2000) fora do cartão de suporte e resistência.
15. Sem link a partir da página inicial.

Rótulo "Principais pagadoras" (Lisboa, lista C): mantido (decisão do dono).

## Folga de tamanho do `index.html`
Limite de 28 KB (28.672 B). Antes da integração a folga era de ~830 B; ao mover para a página os textos fixos que o coletor não publica, ela caiu: `index.html` = 28.227 B no Forex (folga 445 B), 28.429 B no BESST (folga 243 B) e 28.355 B em Lisboa (folga 317 B). Para caber foram retirados os `type="button"` (a página não tem formulário). Qualquer texto novo no `index.html` do BESST precisa ir para `ferramentas.js` (limite 40 KB, uso de ~20 KB).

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
