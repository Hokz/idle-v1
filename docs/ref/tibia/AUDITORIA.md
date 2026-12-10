# Auditoria da pesquisa (Fase 5)

Revisão adversarial do próprio material: o que está fraco, o que não foi coberto e por quê.

## Critérios de aceite do prompt

| Critério | Situação |
|---|---|
| Diretórios do Canary e categorias da wiki mapeados | Cumprido: 165 arquivos do Canary (apêndice do LOTE_00) e 151 páginas de Category:Game Elements (apêndice de lacunas_e_conflitos.md), 0 sem destino. |
| Nenhuma fórmula sem arredondamento e exemplo | **Parcial.** 58 oráculos numéricos gerados por código cobrem 30 fórmulas centrais. Fórmulas de magias pós-15.25, mitigação pós-15.25 e hit chance não têm exemplo porque não são públicas (L-03, L-04, L-10). |
| Todo [INFERIDO]/[DESCONHECIDO] nas lacunas | Cumprido (lacunas_e_conflitos.md, gerado automaticamente das fichas). |
| Roadmap sem dependência circular | Cumprido: grafo acíclico verificado por código; nenhuma dependência aponta para milestone posterior. |
| Declarar o que não foi coberto | Ver abaixo. |

## Pontos fracos conhecidos

- **50 fichas F1/F2 sem caso de teste numérico**: SYS-03.05, SYS-03.07, SYS-03.08, SYS-03.09, SYS-04.04, SYS-04.05, SYS-04.07, SYS-04.08, SYS-04.09, SYS-05.03, SYS-05.08, SYS-05.09, SYS-05.10, SYS-05.11, SYS-05.13, SYS-05.14, SYS-06.02, SYS-06.05, SYS-06.06, SYS-06.09, SYS-06.10, SYS-06.11, SYS-07.06, SYS-07.08, SYS-07.09, SYS-08.01, SYS-08.03, SYS-08.04, SYS-08.05, SYS-08.06, SYS-08.07, SYS-09.01, SYS-09.02, SYS-09.03, SYS-09.04, SYS-09.05, SYS-09.06, SYS-09.07, SYS-09.08, SYS-10.06, SYS-10.07, SYS-11.01, SYS-11.02, SYS-11.03, SYS-11.05, SYS-11.06, SYS-11.07, SYS-12.01, SYS-12.06, SYS-12.07. São sistemas de conteúdo/UI cuja regra é qualitativa ou cuja tabela está nos .txt da wiki; o teste deve ser escrito quando o milestone começar, a partir da tabela.
- **Fichas curtas por desenho**: sistemas de mundo, social e UI (08.04–08.08, 10.x, 11.x) têm ficha resumida e apontam para o texto completo da wiki. Detalhar antes do milestone correspondente (M34–M36) evita trabalho que pode mudar com os patches.
- **Canary como fonte de valores**: intervalos/chances de ataques de criaturas, condições e IA vêm do Canary, que não é o servidor da CipSoft. Estão marcados [CANARY]. Onde a wiki tem valor (HP, XP, resistências, loot), a wiki prevalece.
- **Métrica de fidelidade**: pesos e frações são estimativas (L-05). Servem para acompanhar progresso relativo, não como verdade absoluta.
- **Dados de 15.40**: as criaturas e itens novos do Winter Update 2026 podem não estar completos na wiki na data da coleta. Recoletar com o pipeline do M25.

## Fora de escopo declarado

- Cliente Flash/Linux/Tibia 10, TibiCam, livestream, torneios, DDoS, golpes (scam): sem efeito em mecânica de jogo.
- Assets da CipSoft (sprites, sons, textos, mapa): só uso local; ver SYS-12.04.
- Store paga e Tibia Coins como dinheiro real (SYS-06.07): regra de jogo documentada, modelo de negócio é decisão do projeto.

## Conflitos entre fontes registrados

- Imbuements: preços wiki × Canary (L-09, decidido: wiki).
- Skill distance: constante A = 30 (wiki) × 25 (idle-v1 atual).
- Combat modes: removidos no global 15.25, presentes no Canary main (L-04).
- Hit chance de distância: tabela da wiki × valores fixos por munição do Canary (registrado no BACKLOG do idle-v1).