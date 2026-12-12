# RB 13 — Página Quadro do BESST (setor, controle, textos e dependência do ordem.js)

**Última revisão deste runbook:** 2026-12-12 · **Responsável:** Nilson (dono)

## 1. Objetivo
Manter correta a página `carteiras/besst-quadro/`. Toda empresa do Monitor BESST precisa aparecer uma vez, na coluna do setor e na linha do tipo de controle. Todo alerta e toda situação especial precisam ter texto. A regra de posição continua sem ler preço-teto, margem, status, DY, nota ou nível de alerta.

## 2. Quando fazer (gatilhos)
- **Periódico:** junto do RB 01 (a cada 60 dias), porque a linha do quadro é o controle acionário.
- **Por evento:**
  - o teste semanal `testes-besst-quadro.yml` falhou;
  - apareceu no `painel.json` um setor, tipo de controle, código de alerta ou tipo de situação especial novo;
  - uma empresa mudou de nome (o quadro agrupa as classes pelo campo `empresa`);
  - mudou o `carteiras/besst-cotacoes/ordem.js`.
- **Sinal na página:**
  - uma linha "Controle a conferir";
  - uma seção "Fora do quadro";
  - na ficha, "Alerta de dados; veja o Monitor BESST" ou "A conferir".

## 3. Arquivos afetados
| Arquivo | O que muda | Quem lê |
|---|---|---|
| `carteiras/besst-quadro/legenda.json` | Rótulos de setor e controle, textos de alerta (`alertas_iniciante`), situações (`situacoes`), glossário, avisos | Página e testes |
| `carteiras/besst-quadro/quadro.js` | `SETORES`, `CONTROLES` (mudar a regra de posição é decisão do dono, com juízes) | Página e testes |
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
3. **Código de alerta novo:**
   - acrescentar o texto simples em `alertas_iniciante` de `legenda.json`;
   - o texto não pode mencionar preço, teto ou margem, nem usar as palavras proibidas do teste.
4. **Tipo de situação especial novo:** acrescentar o rótulo em `situacoes`.
5. **Tipo de controle novo** (aparece como "Controle a conferir"):
   - primeiro decidir no RB 01 se é um dos cinco tipos existentes;
   - criar um tipo novo exige rótulo em `controles`, entrada em `CONTROLES` de `quadro.js` em ordem alfabética do rótulo (um teste confere) e parecer dos juízes.
6. **Setor novo** (aparece em "Fora do quadro"): o BESST tem cinco setores. Um papel com outro setor é erro do universo (RB 03), não do quadro.
7. Atualizar as contagens do README e de `docs/besst-quadro/` com `node scripts/quadro/contagem.js`, se mudaram de forma relevante.
8. Anotar em `manutencao/registro.md`.

## 6. Como validar
```bash
python3 -m unittest tests/test_besst_quadro.py -v
node --test tests/quadro.test.js
npm i --no-save jsdom@26 && node --test tests/quadro_pagina.test.js
node scripts/quadro/contagem.js
```
Na página, conferir:
- o número de empresas no cabeçalho de cada setor;
- que a ficha abre e fecha pelo toque e pelo teclado (Esc);
- que o selo de data mostra "controle conferido em" com a data do RB 01.

## 7. Publicação
`git add` só dos arquivos tocados. Commit no formato "Quadro do BESST: <o que mudou>". Abrir PR: o workflow `testes-besst-quadro.yml` roda em PR.

## 8. Plano B
- **Se `ordem.js` mudar de forma incompatível:** o teste de contrato em `tests/quadro.test.js` falha. Corrigir a chamada em `index.html`, ou copiar a função para `quadro.js` com teste.
- **Se o formato do `painel.json` mudar:** a página mostra "formato inesperado" e o teste semanal falha. Ajustar `validar` ou os campos em `CAMPOS_POSICAO`.
