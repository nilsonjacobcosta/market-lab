# RB 13 — Página Quadro do BESST (setor, faixas do teto robusto, critérios, textos e dependência do ordem.js)

**Última revisão deste runbook:** 2026-12-28 · **Responsável:** Nilson (dono)

## 1. Objetivo
Manter correta a página `carteiras/besst-quadro/`. Toda empresa do Monitor BESST precisa aparecer uma vez, no bloco do setor e na ordem da faixa de distância até o preço-teto robusto (ou no bloco à parte). Todo alerta, toda situação especial e todo tipo de controle precisam ter texto ou letra. A regra de posição continua sem ler nível de alerta, nota, DY, proventos ou controle; esses só viram texto, triângulo ou letra na célula e na ficha. Todo número escrito na ficha precisa ser igual ao dos dados brutos e ao do texto do Monitor.

## 2. Quando fazer (gatilhos)
- **Periódico:** junto do RB 01 (a cada 60 dias), porque a letra de controle da célula vem do controle acionário; e depois de cada revisão pós-balanços, porque a nota de qualidade (critério da ficha) muda.
- **Por evento:**
  - o teste semanal `testes-besst-quadro.yml` falhou;
  - apareceu no `painel.json` um setor, tipo de controle, código de alerta, tipo de situação especial ou valor de `status_robusto` novo;
  - mudaram as faixas de margem de `besst-cotacoes/ordem.js` (o quadro usa os mesmos cortes; um teste compara) ou o `metodo.liquidez_minima_mil` do painel (critério de liquidez da ficha);
  - uma empresa mudou de nome (o quadro agrupa as classes pelo campo `empresa`);
  - mudou o `carteiras/besst-cotacoes/ordem.js`;
  - mudou um limite em `scripts/besst_painel.py` (por exemplo, os 25% da queda ou os R$ 50 mil de negociação): alguns textos da ficha citam esses números, e um teste compara;
  - virou o ano: a conta passa a usar outra janela de cinco anos, e empresas mudam de faixa sem que o preço mude.
- **Sinal na página:**
  - uma letra "?" no canto da célula (controle sem letra);
  - uma seção "Fora do quadro";
  - na ficha, "Alerta novo do Monitor, ainda sem explicação aqui; veja no Monitor BESST" (código de alerta sem texto) ou "a conferir" em tipo de controle.

## 3. Arquivos afetados
| Arquivo | O que muda | Quem lê |
|---|---|---|
| `carteiras/besst-quadro/legenda.json` | Todos os textos: setores, faixas (`linhas`), blocos, letras de controle (`controles_letra`, `controles_curto`), critérios (`criterios`), motivos do teto que não se aplica (`sem_teto_motivos`, `bloco.curto`), alertas (`alertas`, `alertas_partes`), situações (`situacoes`), termos do controle (`controle.termos`), exercício (`treino`) e glossário | Página e testes |
| `carteiras/besst-quadro/leitura.js` | Como os números do painel viram texto: alertas, barras, DY, critérios e controle; limites do Monitor citados nos textos | Página e testes |
| `carteiras/besst-quadro/index.html` | Aviso, "O que este quadro não diz" e "Para que serve", que ficam no HTML para aparecer mesmo sem os dados | Página e testes |
| `carteiras/besst-quadro/quadro.js` | `SETORES`, `LINHAS`, `CONTROLES` (letras), `selos` (respostas dos critérios da ficha), `motivoSemTeto` (mudar a regra de posição ou dos critérios é decisão do dono, com juízes) | Página e testes |
| `dados/besst/fundamentos.json` | Nota de qualidade; gerado pela rotina de fundamentos, **não editar à mão** | Página |
| `dados/besst/estatais.json` | Controle acionário (RB 01); a página só lê a data `atualizado` | Monitor e página |
| `dados/besst/painel.json` | Gerado pelo Monitor BESST; **não editar à mão** | Página |
| `carteiras/besst-cotacoes/ordem.js` | Feriados (RB 04), validação e atraso | Esta página e a de Cotações |

## 4. Fontes, em ordem de confiança
| Ordem | Fonte | O que procurar |
|---|---|---|
| 1 | RB 01 (CVM, FRE/FCA, RI) | Tipo de controle de cada empresa |
| 2 | RB 02 | Situações especiais (OPA, recuperação judicial, falência) |
| 3 | `painel.json` | Campos e códigos novos |

## 5. Passo a passo
1. `cd market-lab && git pull`
2. Rodar os testes (seção 6). A falha diz o que falta, por exemplo "alerta sem texto: X" ou "situação sem rótulo: Y".
3. **Código de alerta novo:** acrescentar em `alertas` de `legenda.json`:
   - `iniciante` e `completo`, com o número e o ano da empresa entre chaves (os campos disponíveis estão em `camposDosAlertas`, em `leitura.js`), e `reserva`, sem número, para quando faltar dado;
   - `fora`, se o texto citar o preço-teto: é a versão para quem está fora da grade, onde o teto não vale. Se o alerta também pode vir da média simples, `simples`;
   - um teste em `tests/quadro_leitura.test.js` que refaça o número a partir de `dados/besst/brutos/ultimo.json`;
   - só o que a regra sabe. Se ela não conhece a causa, o texto diz "pode". Antes de publicar, ler a frase ao lado dos números de **cada** empresa que tem o alerta: uma explicação certa para a maioria pode ser falsa para uma delas. Palavras proibidas estão no teste em Python.
4. **Tipo de situação especial novo:** acrescentar o rótulo em `situacoes`. O texto que aparece vem de `dados/besst/situacoes_especiais.json` (RB 02); a ficha mostra só o fato, até o travessão. O que vem depois costuma prever o preço e não aparece. Termo que o leitor pode não conhecer ganha explicação em `situacoes_termos`.
5. **Tipo de controle novo** (aparece como letra "?"):
   - primeiro decidir no RB 01 se é um dos cinco tipos existentes;
   - criar um tipo novo exige uma letra nova e distinta em `CONTROLES` de `quadro.js` e os rótulos em `controles_letra` e `controles_curto` (um teste confere que as letras são distintas).
6. **Valor novo de `status_robusto`, ou alerta grave novo no Monitor:** cai em "Teto não se aplica" com o motivo genérico, e o teste acusa "motivo não identificado". Tratar em `faixaDe` ou em `motivoSemTeto` (na mesma prioridade de `scripts/besst_painel.py`) e escrever o texto em `sem_teto_motivos`; decidir com os juízes.
7. **Setor novo** (aparece em "Fora do quadro"): o BESST tem cinco setores. Um papel com outro setor é erro do universo (RB 03), não do quadro.
8. Atualizar as contagens do README e de `docs/besst-quadro/` com `node scripts/quadro/contagem.js`, se mudaram de forma relevante.
9. Anotar em `manutencao/registro.md`.

## 6. Como validar
```bash
python3 -m unittest tests/test_besst_quadro.py -v
node --test tests/quadro.test.js tests/quadro_leitura.test.js
npm i --no-save jsdom@26.1.0 && node --test tests/quadro_pagina.test.js
node scripts/quadro/contagem.js
```
Na página, conferir:
- que o endereço com `#quadro` no fim abre no quadro;
- que a ficha de uma empresa do bloco à parte diz o motivo e não mostra barrinha, teto nem margem;
- que a ficha abre e fecha pelo toque e pelo teclado (Esc);
- que o topo mostra "quem controla cada empresa: pesquisa de" com a data do RB 01 e quantas empresas falta confirmar: as marcadas com PENDENTE e as que têm "verificar" no lugar do controlador;
- que a ficha de uma empresa com alerta mostra o mesmo número do Monitor;
- na primeira semana de janeiro, que as barras mudaram de janela (o ano que acabou deixa de ser "em curso").

## 7. Publicação
`git add` só dos arquivos tocados. Commit no formato "Quadro do BESST: <o que mudou>". Abrir PR: o workflow `testes-besst-quadro.yml` roda em PR.

Se `quadro.js` ou `leitura.js` mudou, trocar o número depois de `?v=` no `index.html`. Logo depois de publicar, quem tinha a página aberta pode ver "Houve um erro ao montar o quadro"; recarregar resolve.

## 8. Plano B
- **Se `ordem.js` mudar de forma incompatível:** o teste de contrato em `tests/quadro.test.js` falha. Corrigir a chamada em `index.html`, ou copiar a função para `quadro.js` com teste.
- **Se o formato do `painel.json` mudar:** a página mostra "formato inesperado" e o teste semanal falha. Ajustar `validar` ou os campos em `CAMPOS_POSICAO`.
