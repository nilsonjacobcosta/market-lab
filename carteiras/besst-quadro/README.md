# Quadro do BESST

> Página didática. Material educativo. Não é recomendação de investimento (Res. CVM 20/2021).

Página: `carteiras/besst-quadro/`.
Dados lidos:
- `dados/besst/painel.json`;
- `dados/besst/fundamentos.json` (só a nota de qualidade, beta);
- `dados/besst/estatais.json` (só a data `atualizado`).

Decisões e pareceres: `docs/besst-quadro/`. Manutenção: `manutencao/runbooks/13-besst-quadro.md`.

## O que é
Um mapa das empresas do Monitor BESST que pega emprestada da tabela periódica a **forma de ler**: colunas, linhas, uma célula com as mesmas informações nos mesmos lugares, uma célula-chave que explica cada canto e um bloco à parte embaixo. O objetivo é representar visualmente o que o Monitor BESST já calcula (decisão do dono de 12/12/2026).

**Grade**
- **Coluna = setor**, na ordem da sigla: Bancos, Energia, Seguros, Saneamento, Telecomunicações.
- **Linha = faixa de distância entre a cotação e o preço-teto robusto do Monitor.** São as mesmas faixas de Cotações do BESST, de cima para baixo:
  - 30% ou mais abaixo do teto;
  - 10% a 30% abaixo;
  - até 10% abaixo;
  - acima do teto;
  - abaixo do teto com cálculo a conferir (`abaixo_teto_conferir`).
- **Dentro da casa:** maior liquidez média de 3 meses primeiro; no empate, ordem do código.
- **Célula = empresa**, uma por nome de empresa no `painel.json`, não por papel. Empresas sucessoras com nomes distintos no painel (como Omega/Serena e AES/Auren) aparecem separadas até o universo ser revisto no RB 03.
- **Classe exibida:** a cotada e em dia com maior liquidez, e a linha é a dela. Nunca a de margem mais favorável. As outras classes, com a faixa de cada uma, ficam na ficha.

**Cantos da célula**
- **Código:** no centro.
- **Nome:** embaixo.
- **Margem robusta:** logo abaixo do nome, com a convenção do Monitor (+ cotação abaixo do teto, − acima); "—" no bloco à parte. É ela que define a faixa.
- **Anos com provento** ("N de T", com T = anos completos disponíveis, até 5): em cima, à esquerda.
- **Letra do tipo de controle:** em cima, à direita (P privada, F estatal federal, E estatal estadual, X estatal estrangeira, R participação estatal relevante), seguida de ※ quando há situação especial.
- **Selos:** no rodapé, um por critério, mostrados separados e **sem somar numa cor**:
  - **T:** abaixo do teto robusto;
  - **A:** nenhum alerta automático;
  - **L:** liquidez ≥ `metodo.liquidez_minima_mil` do painel (hoje R$ 500 mil por dia);
  - **Q:** nota de qualidade financeira 2 ou 3 (beta).
  
  Marcas: ✓ cumpre, · não cumpre, ? sem dado ou a conferir.
- **Faixa colorida no topo:** o setor. As cores são as únicas usadas e indicam só o setor.

**Bloco à parte**, como as duas linhas soltas da tabela periódica:
- **"Teto não se aplica":** o Monitor não calcula o teto robusto (alerta grave, sem proventos ou histórico curto).
- **"Sem cotação recente":** nenhuma classe cotada na fonte usada, ou última cotação mais de 5 pregões atrás da data predominante do painel (hoje, a Oi).

**Ficha** (toque ou Enter na célula). Traz:
- faixa, com a explicação do teto robusto;
- selos explicados;
- controle e controlador, com a data da classificação. Quando o Monitor ainda marca o controlador como "verificar", a ficha mostra "a conferir". Quando o controlador é pessoa física, o nome aparece porque é dado público de controle, o mesmo do Monitor;
- classes de ação;
- anos com provento;
- alertas e situação especial;
- links para o Monitor e para Cotações do BESST.

Nos modos:
- **Iniciante:** textos simples, sem valores em R$.
- **Completo:** acrescenta preço-teto robusto, margem robusta, liquidez e data do preço de cada classe, nota de qualidade (com "provisória" quando for o caso) e o texto completo dos alertas do Monitor. Ficam fora só os textos de alerta que citam nome de método, juízo sobre o preço ou "preço mostrado" (`alertas_so_legenda`); nesses casos a ficha usa o texto simples da legenda.

**Sem coluna de rótulos:** cada faixa é um grupo de linhas com o título numa linha própria, de largura total, acima das células (`th scope="rowgroup"`); o leitor de tela ouve a faixa e a margem também no nome de cada célula.

**Exibição:** "Quadro inteiro" (tabela única, padrão a partir de 900 px) ou "Um setor por vez" (uma tabela por setor, sem rolagem lateral, padrão no celular).

## Limites mantidos
- **Sem cotação bruta.** A página não mostra a cotação em lugar nenhum. A margem robusta (derivada, em %) aparece na célula; o teto robusto em R$ aparece só na ficha Completa.
- **Sem marca que some critérios.** Nenhuma célula tem fundo próprio, e nenhuma cor é verde ou vermelha. Os selos ficam separados (decisão do dono de 12/12/2026, entre "selos", "fundo verde" e "os dois").
- **Sem filtro nem ordenação escolhida pelo leitor.**
- **Posição limitada.** A posição só lê `CAMPOS_POSICAO`: ticker, empresa, setor, preco, data, liquidez_mil, status_robusto, margem_robusta e preco_teto_robusto. Alerta, nota, DY, proventos e controle não mudam a posição; um teste de mutação confere isso.
- **Aviso visível.** "O que este quadro não diz" fica acima da dobra a 360×640: a linha de cima não é indicação, o teto olha o passado, os selos não são somados e as cores mostram só o setor.

## Como funciona
- `quadro.js` reúne funções puras, sem DOM e sem relógio:
  - `posicionar(papeis, {atraso, limiteAtraso})`, `faixaDe(papel)` e `selos(papel, fundamento, limiteLiquidez)`;
  - `anosComProvento(papel, anoRef)` e `contarPregoes(data, ref, pregaoAnterior)`.
- A página carrega `../besst-cotacoes/ordem.js`, que faz a validação do painel, calcula a data predominante, traz o calendário de pregões da B3 e gera o aviso de atraso. As faixas são as mesmas da função `faixa` de lá, e um teste confere isso. Mudança nesse arquivo dispara os testes desta página.
- Textos, rótulos, glossário e a célula-chave fictícia (`XXXX3`) ficam em `legenda.json`.
- Sem `innerHTML`: os dados entram na página só como texto.
- O navegador guarda só o modo e a exibição, nas chaves `besst-quadro-modo` e `besst-quadro-vista`.
- Sem coleta própria: a página acompanha a atualização diária do Monitor BESST.

## Contagens
`node scripts/quadro/contagem.js` monta a tabela setor × faixa com a mesma função da página.

Painel de 11/12/2026, com preços intradiários:
- 141 papéis e 82 nomes de empresa;
- 37 empresas na grade (13 de 25 casas vazias);
- 26 em "teto não se aplica" e 19 em "sem cotação recente";
- selos "sim" na grade, cada um separado: T 15, A 12, L 32, Q 29.

## Testes
- `python3 -m unittest tests/test_besst_quadro.py`: teste textual. Cobre vocabulário proibido, avisos, cores só no `:root` e nunca verde ou vermelho para setor, contraste calculado nos dois temas, ausência de `innerHTML`, ausência de domínio externo e ausência de cotação bruta.
- `node --test tests/quadro.test.js`: teste da posição. Cobre:
  - cada empresa aparece uma vez, e embaralhar a entrada não muda nada;
  - faixas iguais às de Cotações e ordem por liquidez;
  - mutação, com controle positivo pela margem;
  - classe exibida pela liquidez;
  - bloco à parte;
  - selos;
  - contrato com `ordem.js`.
- `node --test tests/quadro_pagina.test.js`: página em jsdom. Cobre:
  - ficha com e sem `showModal`, foco e Esc;
  - XSS, painel malformado e fundamentos ausentes;
  - aviso de atraso;
  - ausência de R$ no Iniciante;
  - teto e margem no Completo;
  - selos e letra de controle.
  
  Precisa de `npm i --no-save jsdom@26.1.0`. No CI, a falta do jsdom é erro.
- Workflow `.github/workflows/testes-besst-quadro.yml`: roda em PR, semanalmente e manualmente.

## Conferência manual pendente
- Celular real a 360 px, leitor de tela (VoiceOver ou TalkBack) e temas claro e escuro.
- Teste rápido com 2 ou 3 pessoas leigas. Perguntar: "a linha de cima é uma indicação para negociar?" e "ter os quatro selos quer dizer o quê?". Passa se todos responderem que a linha não é indicação e que os selos são só critérios separados.

Material educativo. Não é recomendação de investimento.
