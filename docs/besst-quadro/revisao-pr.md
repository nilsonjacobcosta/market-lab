# Quadro do BESST — revisão do PR #42 pelos juízes (12/12/2026)

## 1ª rodada: notas e decisão
J1 deu 7,0, J2 deu 7,0 e J3 deu 7,0. Os três **não aprovaram** o merge e listaram correções obrigatórias. Todas foram aplicadas no mesmo PR.

| Juiz | Correção obrigatória | O que foi feito |
|---|---|---|
| J1 | "Anos com provento" misturava denominadores e gerava "4 de 3" (AURE3) e "5 de 4" (CXSE3, FIQE3) | Nova função pura `anosComProvento` em `quadro.js`: conta só os anos completos antes do ano dos preços, sem o ano de estreia, até 5. Se o total não confere com `anos_completos`, a página mostra "sem dado". Hoje dá AURE3 3 de 3 e CXSE3 4 de 4. Há testes com o painel real e com casos sintéticos. |
| J1 | Os textos diziam sempre "5 anos" | Legenda, glossário e README passam a dizer "anos completos disponíveis (até 5)". |
| J1, J3 | O rótulo "sem cotação" valia também para a Oi, que tem cotação atrasada | Bloco renomeado para "sem cotação recente", com a linha "Sem cotação recente". |
| J1 | "Isso quer dizer só que faltou o dado" era falso para Oi, Neoenergia e Serena | O texto agora diz que estar no bloco, "por si só", indica falta de cotação recente. Quando há situação especial, a ficha remete a ela. |
| J1 | "82 empresas" esconde sucessões (Omega → Serena, AES → Auren) | README e fase0 dizem "82 nomes de empresa do painel" e citam as sucessões. Juntá-las é tarefa do RB 03. |
| J1 | Números do fase0 sem script ("~59", "16", "4 de 64") | O texto foi corrigido: são 39 empresas com mais de uma classe, ou seja, 59 células a mais, e 12 a 14 empresas com classes em faixas diferentes. O "4 de 64" foi marcado como recontagem da fase 0, não gerada pelo script. |
| J1, J3 | `revisao-pr.md` citado e inexistente | Este arquivo. |
| J2 | No Completo, os alertas mostravam teto, margem e o nome de um método | Os códigos ligados a teto e margem (`alertas_so_legenda`) e qualquer texto que fale disso usam o texto simples da legenda. Um teste em jsdom abre todas as 82 fichas no modo Completo e proíbe esses termos. |
| J2 | O controlador aparecia cru ("verificar: …") | Agora aparece "a conferir". O README registra que o nome de controlador pessoa física é dado público de controle. |
| J2 | Faltava dizer que "sem marca" não é "segura" e que "5 de 5" não é nota | Quinta linha em "O que este quadro não diz". A 360×640 o bloco termina a 618 px e continua acima da dobra. |
| J2 | "Pelo preço mostrado" não faz sentido numa página sem preço | O texto passou a ser "pode ser difícil negociar sem afetar o preço". |
| J3 | Rolagem lateral da página a 360 px na vista "Quadro inteiro" (largura de 828 px) | `.rolar{position:relative}` e o padrão `.sr` com `clip-path`. Medido: 360 px nas duas vistas e nos dois temas. |
| J3 | `Object.hasOwn` quebrava a alternativa para navegadores sem `showModal` | Troca por `hasOwnProperty.call`. O CSS ganhou `dialog:not([open]){display:none}`. O teste "sem showModal" agora também apaga `Object.hasOwn` e abre uma ficha com situação especial. |

Opcionais também aplicados:
- limite da analogia no próprio parágrafo ("o que não vale da química");
- texto do bloco próprio para a vista por setor;
- sufixos 7, 8 e 12 no glossário;
- texto de `preco_desabou` alinhado à regra do Monitor;
- horário do dado intradiário no selo;
- célula identificada pela posição (um código repetido em duas empresas não abre a ficha errada);
- "?" fora do título;
- sem `aria-label` redundante nas seções por setor;
- teste de ordem dos avisos pela posição no DOM;
- evento `close` assíncrono no teste;
- workflow com `index.html` e `estatais.json` nos `paths` e jsdom fixado em 26.1.0.

## Conferência no navegador (Chromium, Playwright, 12/12/2026)
| Verificação | Resultado |
|---|---|
| Largura rolável a 360 px: vistas Setores e Quadro, temas claro e escuro | 360 px nos quatro casos |
| Base de status, aviso e "não diz" a 360×640 | 141, 304 e 618 px (acima da dobra) |
| Teclado: Enter na célula abre a ficha com foco em "Fechar"; Esc fecha e devolve o foco à célula | ok |
| Erros no console | nenhum |
| Testes | Python 17/17 · posição 13/13 · jsdom 11/11 (`CI=true`) · testes da página irmã sem regressão |

## Pendente com o dono
- Celular real, leitor de tela (VoiceOver ou TalkBack) e teste rápido com 2 ou 3 leigos.
- A conclusão jurídica cabe a advogado (ressalva do J2).

## 2ª rodada (commit 2d7c407)
- **J1 — 9,0, aprovado.** Confirmou AURE3 3 de 3, CXSE3 e FIQE3 4 de 4 e as contagens do fase0. Os 38 papéis com "sem dado" não têm `proventos_ano`: não é regressão.
- **J2 — 8,0, uma pendência.** No modo Completo, 26 fichas ainda traziam o texto do Monitor com "pelo preço mostrado" ou "cotação exibida". **Aplicado:** `baixa_liquidez` e `sem_negociacao` entraram em `alertas_so_legenda`, e `RE_SO_MONITOR` passou a cobrir esses termos. O teste que abre as 82 fichas no modo Completo também verifica esse padrão agora. Com isso, fica atendida exatamente a correção que o J2 pediu.
- **J3 — 9,0, aprovado.** Largura de 360 px confirmada nas oito combinações (2 vistas × 2 temas × 2 modos). O workflow e a alternativa sem `showModal` estão ok.
- **Opcional aplicado:** o teste do código-fonte da posição agora lê todo o `quadro.js`, menos a função de texto `anosComProvento`. Assim, um helper novo que leia um campo proibido também é pego.
