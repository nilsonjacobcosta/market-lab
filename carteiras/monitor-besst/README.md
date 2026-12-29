# Monitor BESST

Painel com 116 papéis da B3 nos cinco setores perenes (Bancos, Energia, Seguros, Saneamento e Telecomunicações).

**Abrir:** https://nilsonjacobcosta.github.io/market-lab/carteiras/monitor-besst/

## O que mostra

- Preço, **DPA médio**, **DY médio**, **DY 12 meses**, **preço-teto** (Bazin, 6%) e **margem** em relação ao teto.
- **Tendência**: provento do último ano completo comparado com a média dos 5 anos.
- **Liquidez** média diária dos últimos 3 meses e alerta abaixo de R$ 500 mil/dia.
- **Controle acionário**: estatal federal, estadual, estatal estrangeira, participação estatal relevante ou privada, com controlador e fonte.

## Alertas e preço-teto robusto

- **Preço-teto robusto**: média dos 5 anos sem o maior e o menor ano (mediana com 3–4 anos), excluindo anos com lacuna na fonte. O teto clássico (média simples) aparece no modo Completo.
- **Alertas automáticos** (`alertas`, `nivel_alerta`): provento extraordinário, queda de proventos, proventos de 12 meses muito acima da média, DY 12m abaixo da metade da média, baixa liquidez, sem negociação, histórico curto, lacuna na fonte, margem extrema e situação especial (recuperação judicial, falência, liquidação, OPA), esta a partir de `dados/besst/situacoes_especiais.json`, revisada manualmente.
- Papéis com alerta **grave** ficam com situação "não se aplica": o teto não é calculado como referência.
- **Os textos dizem só o que a regra sabe**: sem previsão, sem causa que a regra não conhece e com "a fonte registra", porque a fonte falha em alguns anos. `tests/test_besst_textos.py` refaz cada frase a partir dos dados brutos, e `tests/monitor_ficha.test.js` refaz a média robusta pela explicação da ficha.

Pareceres e documentação dos times em [`docs/monitor-besst/`](../../docs/monitor-besst/).

## Atualização

A rotina `.github/workflows/monitor-besst.yml` roda uma vez por dia útil, depois do fechamento do pregão (tentativas às 18h22, 18h47, 19h23, 20h23 e 22h09, horário de Brasília, porque o GitHub pode atrasar ou descartar execuções agendadas). Ela executa `scripts/besst_painel.py --coletar` e publica `dados/besst/painel.json`. Se o fechamento do dia não estiver publicado até as 22h30, o selo da página mostra um aviso em texto. A qualidade financeira (beta) é atualizada por `.github/workflows/fundamentos-besst.yml`, que só publica se os testes e o aceite passarem.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `dados/besst/universo.json` | Lista dos papéis por setor e, em `removidos`, os que saíram, com data, motivo e fonte |
| `dados/besst/estatais.json` | Controle acionário de cada empresa, com o formulário da CVM que o comprova; a data da revisão está no campo `atualizado` |
| `dados/besst/brutos/` | Preços e proventos agregados (Yahoo Finance) |
| `dados/besst/painel.json` | Resultado consumido pelo painel |

## Limitações

- Proventos brutos (JCP antes do IR), pela data-ex; extraordinários elevam a média.
- Em 28/12/2026, dois papéis da lista não têm cotação na fonte pública: COCE6 (Coelce), em que dois sócios têm 99,94% das ações da classe, e RIOS3 (Rio Alto), em que dois sócios têm 50% cada e nenhuma ação está em circulação (Formulários de Referência de 2026, CVM).
- OIBR3 e OIBR4 (Oi) continuam na lista, com alerta grave, embora a B3 tenha cancelado a listagem a partir de 17/09/2026. Tirá-las é decisão do dono (`manutencao/runbooks/03-universo-papeis.md`, §5.4).
- O setor é escolha do Monitor: distribuidoras de gás canalizado contam como Energia, e planos de saúde não contam como Seguros. A Itaúsa está em Bancos porque o principal ativo dela é o Itaú Unibanco, que também está na lista.
- A classificação de controle deve ser revisada periodicamente (privatizações e OPAs).

Material educativo. Não é recomendação de investimento.
