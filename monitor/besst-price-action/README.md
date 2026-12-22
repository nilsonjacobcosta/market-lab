# BESST price action — estudos (prévia)

Página de estudo de leitura de gráfico para papéis do Monitor BESST. Material de estudo, não é recomendação. Descreve o que o preço fez. Não prevê nem recomenda.

**Estado:** prévia. A pasta `_amostra/` tem arquivos **sintéticos** (campo `amostra: true`, faixa "AMOSTRA DE TESTE" visível na página), derivados de `monitor/price-action/_amostra/btc.json` com preços reescalados e a leitura recalculada pelo motor privado; **não são cotações reais** e não representam nenhum ativo. Em produção a página lê `price-action/besst/indice.json` e um arquivo por ativo na branch `dados-leitura` do repositório `market-lab-dados`; enquanto o coletor (repositório privado, em PR) não for mesclado e medido, a página mostra "índice de ativos indisponível".

## Como funciona
- Cópia da página leve do Bitcoin (`monitor/price-action/`, que não foi alterada): Modo Simples, frase-resumo, gráfico de velas, gaveta "Ferramentas" (`ferramentas.js`, sob demanda), mira do cursor e aviso fixo.
- **Lista e ativo:** uma linha com dois `<select>` nativos em cascata (Lista, Ativo), 50% da largura cada, inclusive a 360 px. Trocar a Lista mantém o ativo se ele existir e estiver habilitado na nova lista; senão vai para o primeiro item habilitado. Item sem dados fica desabilitado, com o motivo no texto (ex.: "ABCB4 (sem dados)"). O link `#CHAVE` abre a lista que contém o ativo (a primeira, se estiver em mais de uma); chave inválida, ausente da lista ou de item desabilitado abre o ativo padrão.
- **Faixa reservada** (altura fixa, abaixo dos selects): Buscar (só em lista com mais de 40 itens), "Vistos há pouco" (até 5 papéis, em uma linha, só depois do primeiro uso, guardados em `localStorage` e filtrados contra a lista atual). Vem de `seletor.js` (≤ 4 KB, mesma cópia nas três páginas), carregado só quando preciso; sem ele os selects nativos continuam funcionando. Buscar refiltra o mesmo select; só a tecla Enter escolhe o primeiro resultado habilitado.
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
- **Universo:** o Monitor BESST traz 141 papéis hoje (o README do Monitor ainda cita 144). Cerca de um quarto da lista "Todos por setor" (34 papéis) fica desabilitado como "sem dados", por falta de cotação no painel.
- **Lista do painel (A):** vem da ordem calculada pelo painel Cotações do BESST na coleta (42 papéis hoje), exibida em ordem alfabética. A participação depende de critérios de proventos e de liquidez e pode mudar entre coletas.
- **Liquidez:** o aviso de poucos negócios aparece em cerca de metade dos papéis com preço (57 de 107, 53%), o que é frequente. `dias_sem_negocio_pct` é a fração das últimas 252 barras com abertura, máxima, mínima e fechamento iguais: inferência não verificada (o Yahoo pode omitir dias sem negócio).
- **Situação especial:** o tipo vindo do painel nunca é exibido cru; a página mostra só o texto genérico da tabela (revisão de 03/11/2026, possivelmente desatualizada). Listagem cancelada pela B3 desabilita o papel.
- **Ajuste:** o texto "ajustados por proventos" do conjunto de dados do Monitor diverge do `close` lido pelo código; a CI deve medir `adjclose` contra `close`.
- **Histórico:** papéis com poucos anos de dados (ex.: AURE3, CASN3) recebem `historico_curto` ou `historico_insuficiente` só pela medição de barras na CI; o mensal pode faltar em papéis com menos de cerca de 8,3 anos.
- **Evidência:** o cartão de médias cita de Souza e outros (2018) e Miralles-Quirós e outros (2019) com as limitações de cada um; nada afirma que médias móveis superam comprar e manter na B3.

## Pendências do dono (não executáveis no ambiente de desenvolvimento)
- Teste manual em iPhone e Android reais e com leitor de tela (VoiceOver, TalkBack, NVDA): leitura de `<optgroup>` e do `aria-live` não foi verificada.
- Confirmar a lista A como está: a seleção dos 42 papéis não é neutra (entram só papéis com teto de preço calculado a partir de dividendos, hoje 17 e 25 de cada lado do teto), embora a ordem alfabética tire o ranking implícito da ordem.
- Confirmar que o aviso de poucos negócios, em cerca de metade dos papéis, não vira ruído.
- Confirmar que o ticker, sem nome de empresa, é aceitável nos rótulos públicos.

## Testes
- `python3 -m unittest tests/test_price_action_paineis.py tests/test_price_action.py` (orçamentos, ids, palavras proibidas, esquema das fixtures, Bitcoin inalterado).
- `node --test tests/paineis.jsdom.test.js` (jsdom 26.1.0; falha se jsdom faltar).
- `node tests/linha_unica_360.mjs` (Playwright com o Chrome do sistema, `playwright-core` 1.63.0; falha se o Chrome faltar).
- Workflow `.github/workflows/testes-price-action.yml`.
