# Como usar este pacote no idle-v1

## O que tem aqui
| Arquivo | Para que serve |
|---|---|
| `RELATORIO_SISTEMAS.md` / `.pdf` | 118 fichas técnicas (uma por sistema do Tibia), no formato fixo de 13 itens. É a especificação. |
| `ROADMAP.md` | Milestones M25–M36 em ordem de dependência, com métrica de fidelidade projetada (27% hoje → ~97%). |
| `PROMPTS_MILESTONES.md` | Um prompt completo por milestone, pronto para colar no Claude Code. |
| `arvore_sistemas.json` | Taxonomia: ID, categoria, dependências, estado no idle-v1, fidelidade, peso, milestone. |
| `matriz_cobertura.csv` | A mesma árvore em planilha, para acompanhar o progresso. |
| `oraculos_testes.json` | 58 casos numéricos (entrada → saída esperada, com fonte) que viram testes automáticos. |
| `tools/formulas_referencia.py` | Implementação de referência das fórmulas que geraram os oráculos. |
| `dados/` | Catálogos: criaturas (2.228) e loot, magias (218), armas/munições, preços de loot, vocações, imbuements, charms, dificuldades do bestiary, config do Canary, slots da Wheel. |
| `fontes/wiki_txt/` | Texto limpo de 425 páginas da TibiaWiki usadas nas fichas. |
| `lacunas_e_conflitos.md` | O que não tem fonte, conflitos entre fontes e a decisão tomada. |
| `AUDITORIA.md` | Autoauditoria: pontos fracos e o que ficou fora. |
| `grafo_dependencias.mmd` / `.json` | Grafo dos sistemas (abre em qualquer visualizador Mermaid, ex.: mermaid.live). |
| `LOTE_00_inventario.md` | Inventário inicial com o mapeamento de 165 arquivos do Canary. |

## Passo a passo
1. **Aplique antes os prompts M21–M24** (já entregues). O M25 parte desse estado.
2. **Copie o pacote para o repositório**: descompacte em `idle-v1/docs/ref/tibia/` e faça commit (`docs: referência Tibia 15.40`). Os prompts apontam para esse caminho.
   - Os assets e textos da CipSoft continuam só para uso local. Se o repositório for público, coloque `docs/ref/tibia/fontes/` e `docs/ref/tibia/dados/` no `.gitignore` e mantenha só no seu computador.
3. **Rode um milestone por vez** no Claude Code: abra `PROMPTS_MILESTONES.md`, copie o bloco do M25, cole e deixe terminar. Revise o PR, rode `npm test`, faça merge. Depois M26, e assim por diante.
4. **Atualize a matriz** ao fim de cada milestone (o prompt já pede isso). A coluna `fidelidade` + `peso` dá a porcentagem do ROADMAP.
5. **Quando sair patch novo do Tibia**: peça a recoleta (mesmo processo deste pacote) e o M25 gera o diff dos dados.

## Ordem recomendada
MVP de fidelidade: **M25 → M26 → M27 → M28 → M29 → M31** (combate, progressão, criaturas e loot iguais ao global). Depois M30, M32, M33, M34, M35. **M36 (online)** só quando decidir colocar o jogo no ar.

## Decisões que ficam com você
- **L-03 (dano das magias pós-15.25)**: a CipSoft não publicou a fórmula. O prompt usa um valor provisório marcado [INFERIDO]; quando houver medições, troque a constante.
- **Regras próprias do idle** já registradas: mini boss ×10, fiendish por sala, caça offline. Ficam documentadas como [REGRA DO JOGO], separadas do Tibia.
