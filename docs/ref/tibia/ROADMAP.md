# Roadmap de fidelidade (M25 em diante)

Base: Tibia global 15.40.bc14e9 — Winter Update 2026 (30/11/2026) [WIKI Version 15 Updates]. Os milestones M21–M24 (prompts já entregues) devem estar aplicados antes do M25.

## Métrica de fidelidade

Fidelidade(%) = Σ(peso × fração implementada) / Σ(peso), peso = impacto × frequência. Ao concluir um milestone, cada sistema dele conta como 1,0 (F1/F3), 0,9 (F2, dado estimado) ou 0 (F4, bloqueado).

| Ponto | Fidelidade total | Fidelidade offline (F1+F2) |
|---|---|---|
| atual | 27% | 28% |
| M25 | 29% | 31% |
| M26 | 36% | 39% |
| M27 | 48% | 51% |
| M28 | 54% | 58% |
| M29 | 59% | 64% |
| M30 | 63% | 68% |
| M31 | 69% | 74% |
| M32 | 75% | 81% |
| M33 | 81% | 88% |
| M34 | 86% | 93% |
| M35 | 90% | 97% |
| M36 | 97% | 99% |

**MVP de fidelidade:** M25 → M29 + M31. Com isso o jogo já tem combate, progressão, criaturas e loot do global (~69% offline estimado).

**Caminho crítico:** M25 (dados) → M26 (personagem) → M27 (itens base + combate) → M28 (magias/condições) → M29 (criaturas) → M31 (loot) → M32 (caça) → M33 (progressão longa).

**Pode ir em paralelo:** M30 (itens restantes) com M29; M35 (UI) a qualquer momento depois do M27; transversais (TR) em todos.

**Antes de ir online:** M36 inteiro + SYS-12.04 (troca de assets da CipSoft) + auditoria de anti-cheat (servidor autoritativo).

## M25 — Pipeline de dados e referência

**Objetivo:** Importadores docs/ref → src/data; oráculos viram testes; nada de dado escrito à mão.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-12.01 | Pipeline de dados por patch (coleta, normalização, diff) | parcial | F1 | G | — |
| SYS-12.05 | Suíte de testes oráculo e simulação Monte Carlo | parcial | F1 | M | — |
| SYS-12.06 | Localização PT/EN | parcial | F1 | M | — |

**Pré-requisitos:** nenhum

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## M26 — Núcleo do personagem fiel

**Objetivo:** XP, skills, HP/mana/cap, regeneração em combate, stamina, morte e blessings como no global.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-01.01 | Vocações (knight, paladin, sorcerer, druid, monk) e promoção | parcial | F1 | M | — |
| SYS-01.02 | Level e fórmula de XP por level | completo | F1 | P | OR-001, OR-002, OR-003, OR-004, OR-005, OR-006 |
| SYS-01.03 | Ganho de XP (bônus de level baixo, stamina, boosted, prey, eventos, VIP) | divergente | F1 | P | OR-007, OR-008, OR-009, OR-010 |
| SYS-01.04 | Skills (fist, club, sword, axe, distance, shielding, fishing, magic level) e treino | parcial | F1 | M | OR-011, OR-012, OR-013, OR-014, OR-015, OR-016 |
| SYS-01.05 | HP, mana, capacity, speed por level/vocação | parcial | F1 | P | OR-017, OR-018, OR-019, OR-020, OR-021 |
| SYS-01.06 | Regeneração (HP/mana por tick, fome, regeneração em combate) | divergente | F1 | P | — |
| SYS-01.07 | Stamina (42h, bônus/penalidade, recuperação offline) | ausente | F1 | M | OR-049, OR-050, OR-051, OR-052, OR-053, OR-054, OR-055 |
| SYS-01.10 | Morte, penalidade de XP/skill e perda de itens | parcial | F1 | M | OR-031, OR-032, OR-033 |
| SYS-01.11 | Blessings (regulares, twist of fate, inquisition) e amulet of loss | ausente | F1 | M | — |
| SYS-05.12 | Comida e efeitos | parcial | F1 | P | — |
| SYS-01.08 | Soul points | ausente | F1 | P | — |

**Pré-requisitos:** nenhum

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## M27 — Combate 15.25

**Objetivo:** Ataque, defesa, armadura, mitigação, elementos, crítico/leech e munição pela 15.25.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-05.01 | Slots de equipamento e regras de uso (level, vocação) | parcial | F1 | P | — |
| SYS-05.02 | Atributos de itens (attack, defense, armor, elementos, skill bonus, proteção %) | divergente | F1 | G | — |
| SYS-05.03 | Classificação e tier de itens | completo | F1 | P | — |
| SYS-05.07 | Exaltation Forge (fusion, transfer, dust, slivers, cores) | completo | F1 | P | — |
| SYS-04.01 | Atributos de criatura (HP, XP, speed, armor, defense, mitigação, elementos) | divergente | F1 | M | — |
| SYS-03.03 | Cooldowns individuais, primários e secundários | divergente | F1 | P | — |
| SYS-02.01 | Ataque melee (fórmula, attack factor, modos) | divergente | F1 | M | OR-022, OR-023, OR-024, OR-025, OR-026, OR-027, OR-057 |
| SYS-02.02 | Ataque à distância (hit chance, munição, alcance, LOS) | divergente | F1 | M | OR-048 |
| SYS-02.03 | Wands e rods | parcial | F1 | P | — |
| SYS-02.04 | Defesa, armadura, bloqueio e mitigação | divergente | F1 | M | — |
| SYS-02.05 | Tipos de dano, resistências e imunidades | parcial | F1 | M | — |
| SYS-02.06 | Crítico, leech (life/mana), dano extra | parcial | F1 | P | OR-041, OR-042 |
| SYS-02.08 | Exhaust e tempo de ataque (attack speed, grupos) | parcial | F1 | P | — |
| SYS-02.10 | Ordem de resolução por tick (ataque, magia, condição, regen) | parcial | F1 | M | — |
| SYS-05.11 | Munição (tipos, elemento, consumo) | divergente | F1 | P | — |
| SYS-02.07 | Efeitos de tier (onslaught, ruse, momentum, transcendence, amplification) | completo | F1 | P | — |

**Pré-requisitos:** SYS-01.04, SYS-12.02

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## M28 — Magias, runas e condições

**Objetivo:** Cooldowns, condições, base power, suporte e runas.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-03.04 | Condições (burn, poison, energy, bleed, freeze, dazzle, curse, drunk, paralyze, haste, fear, root) | ausente | F1 | G | — |
| SYS-03.01 | Magias instantâneas de ataque (fórmulas, áreas, base power) | divergente | F1 | G | — |
| SYS-03.02 | Magias de cura e suporte (haste, utamo vita, buffs, invisibilidade) | parcial | F1 | M | OR-029, OR-030, OR-034, OR-035 |
| SYS-05.10 | Potions e consumíveis (exhaust, fórmulas de cura) | parcial | F1 | P | — |
| SYS-03.05 | Runas (uso, cargas, área, alvo) | ausente | F1 | M | — |
| SYS-03.06 | Conjuração (runas, munição, itens) e soul | ausente | F1 | P | — |
| SYS-01.13 | Vocation Adjustments 15.25 (base power, remoção dos modos) | divergente | F2 | G | — |

**Pré-requisitos:** SYS-01.08, SYS-02.01, SYS-02.05, SYS-03.03

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## M29 — Criaturas e hunts reais

**Objetivo:** Atributos, ataques/magias, IA, spawns reais.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-04.02 | Ataques e magias de criaturas (melee, waves, beams, campos, chance/intervalo) | parcial | F1 | G | OR-058 |
| SYS-08.02 | Movimento do jogador (velocidade, diagonal, walk delay) | parcial | F1 | M | OR-028 |
| SYS-04.03 | IA: alvo, distância, fuga (runAwayHealth), troca de alvo, static attack | parcial | F1 | G | — |
| SYS-04.04 | Pathfinding e movimento de criaturas | parcial | F1 | M | — |
| SYS-08.01 | Mapa (tiles, andares, LOS, áreas de proteção) | divergente | F2 | XG | — |
| SYS-04.05 | Spawn e respawn (tempo, raio, bloqueio por jogador) | divergente | F2 | M | — |
| SYS-08.03 | Hunts/spawns como áreas reais | divergente | F2 | G | — |
| SYS-04.07 | Rare/elite spawns e mini bosses | divergente | F2 | P | — |
| SYS-04.06 | Influenced, fiendish e forja nas criaturas | completo | F1 | P | — |

**Pré-requisitos:** SYS-01.05, SYS-03.01, SYS-03.04, SYS-05.07

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## M30 — Itens e equipamento

**Objetivo:** Itens reais, peso, decay/cargas, poções, imbuements.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-05.04 | Containers (capacidade, aninhamento, peso) | parcial | F1 | M | — |
| SYS-05.05 | Peso e capacidade | ausente | F1 | P | — |
| SYS-05.08 | Decay e duração de itens | ausente | F1 | M | — |
| SYS-05.09 | Cargas (charges) de anéis, amuletos e itens | ausente | F1 | P | — |
| SYS-05.06 | Imbuements (tipos, níveis, duração, custos, shrine) | ausente | F1 | G | — |
| SYS-05.13 | Concoctions e boosts consumíveis | ausente | F1 | P | — |

**Pré-requisitos:** SYS-01.05, SYS-02.06, SYS-05.02

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## M31 — Loot e economia offline

**Objetivo:** Loot da wiki, quick loot, NPCs, depot/banco, analisadores.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-06.01 | Tabelas de loot e raridade | divergente | F1 | M | — |
| SYS-06.02 | Quick loot, loot containers e filtros | parcial | F1 | P | — |
| SYS-06.03 | NPC trade (compra/venda, preços) | parcial | F1 | M | — |
| SYS-06.05 | Depot, inbox, stash, mailbox | ausente | F1 | M | — |
| SYS-06.06 | Banco (saldo, transferências) e moedas | ausente | F1 | P | — |
| SYS-06.10 | Fontes e sumidouros de gold (modelo econômico) | ausente | F2 | M | — |
| SYS-07.09 | Hunt Analyser, Loot/Supply/Impact Analysers | parcial | F1 | P | — |

**Pré-requisitos:** SYS-04.01, SYS-05.04

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## M32 — Sistemas de caça

**Objetivo:** Bestiary, charms, prey, task board, boosted, server save lógico, bosstiary.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-07.01 | Bestiary (kills, estágios, dificuldade) | ausente | F1 | M | — |
| SYS-07.02 | Charms e charm points | ausente | F1 | M | — |
| SYS-07.04 | Prey (slots, bônus, reroll, wildcards) | ausente | F1 | M | OR-036, OR-037, OR-038, OR-039, OR-040 |
| SYS-07.05 | Hunting tasks, weekly tasks e task board | ausente | F1 | M | — |
| SYS-07.06 | Bounty | ausente | F2 | M | — |
| SYS-07.07 | Boosted creature e boosted boss | ausente | F1 | P | — |
| SYS-10.06 | Server save e rotinas diárias | ausente | F2 | P | — |

**Pré-requisitos:** SYS-04.01

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## M33 — Progressão de longo prazo

**Objetivo:** Wheel, gems, proficiency, treino, bosses, soulpit, animus, hazard.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-01.12 | Wheel of Destiny (pontos, slices, gems, revelações) | ausente | F1 | XG | — |
| SYS-05.14 | Proteções de equipamento (gems, sets, upgrades de classe) | ausente | F1 | M | — |
| SYS-01.14 | Weapon proficiency | parcial | F1 | G | — |
| SYS-01.09 | Offline training e exercise weapons | divergente | F2 | M | — |
| SYS-09.03 | Bosses (mecânicas, cooldown, lever/encounters) | parcial | F1 | G | — |
| SYS-06.11 | Reward chest e loot de bosses | ausente | F1 | M | — |
| SYS-07.03 | Bosstiary e boss points | ausente | F1 | M | OR-043, OR-044, OR-045, OR-046, OR-047 |
| SYS-07.08 | Soulpit e soul cores | ausente | F1 | M | — |
| SYS-01.15 | Animus mastery | ausente | F1 | M | — |
| SYS-04.09 | Hazard (hazard_primal, níveis de perigo) | ausente | F1 | M | — |

**Pré-requisitos:** SYS-01.02, SYS-01.04, SYS-03.01, SYS-04.01, SYS-04.02, SYS-04.06, SYS-05.01, SYS-05.02, SYS-07.01

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## M34 — Monk, mundo e conteúdo

**Objetivo:** Monk, summons/campos, cidades/viagens, quests, achievements, eventos, raids, casas.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-03.09 | Magias de monk e vocação nova | ausente | F1 | G | — |
| SYS-03.07 | Summons e familiars | ausente | F1 | M | — |
| SYS-03.08 | Campos (fire/energy/poison field, magic wall) | ausente | F1 | M | — |
| SYS-08.04 | Cidades, templos e residência | ausente | F2 | M | — |
| SYS-08.05 | Viagens (barco, carpet, teleports, Adventurer's Stone) | ausente | F2 | M | — |
| SYS-08.06 | Zonas (zones), áreas especiais e no-logout | ausente | F1 | P | — |
| SYS-08.07 | Ciclo dia/noite e luz | ausente | F1 | P | — |
| SYS-09.01 | Quests e missões (storage, progressão) | ausente | F2 | XG | — |
| SYS-09.02 | Achievements, títulos e badges | ausente | F1 | M | — |
| SYS-09.04 | Daily reward e reward streak | ausente | F1 | P | — |
| SYS-09.05 | Eventos mundiais e calendário (double XP, aniversário, rapid respawn) | ausente | F2 | M | — |
| SYS-09.06 | World changes | ausente | F2 | M | — |
| SYS-09.08 | Tutorial e onboarding (Dawnport) | parcial | F2 | P | — |
| SYS-04.08 | Raids e invasões | ausente | F2 | M | — |
| SYS-06.08 | Casas: aluguel, leilão, decoração | ausente | F3 | G | — |
| SYS-06.09 | Hirelings | ausente | F1 | M | — |

**Pré-requisitos:** SYS-01.01, SYS-03.04, SYS-04.03, SYS-08.01, SYS-08.03

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## M35 — Interface do cliente

**Objetivo:** Paridade de UI e Cyclopedia.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-11.01 | Janelas, sidebars e layout do cliente | parcial | F1 | M | — |
| SYS-11.02 | Battle list, alvo e seguir | parcial | F1 | P | — |
| SYS-11.03 | Hotkeys / action bars | parcial | F1 | M | — |
| SYS-11.04 | Textos flutuantes, efeitos e mensagens | parcial | F1 | P | — |
| SYS-11.05 | Minimapa e marcadores | ausente | F1 | M | — |
| SYS-11.06 | Tooltips, inspeção e Look | parcial | F1 | P | — |
| SYS-11.07 | Opções do cliente e acessibilidade | parcial | F1 | P | — |
| SYS-09.07 | Cyclopedia (personagem, itens, criaturas, mapa) | ausente | F1 | M | — |
| SYS-08.08 | Outfits, addons e mounts (bônus de stats quando há) | ausente | F4 | M | — |
| SYS-11.08 | Sons e música | ausente | F4 | M | — |

**Pré-requisitos:** SYS-02.05, SYS-03.01, SYS-04.03, SYS-05.02, SYS-05.10, SYS-07.01, SYS-08.01

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## M36 — Online

**Objetivo:** Servidor autoritativo e sistemas multijogador.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-12.03 | Arquitetura online (servidor autoritativo, validação) | parcial | F3 | XG | — |
| SYS-10.01 | Contas, personagens e mundos | parcial | F3 | G | — |
| SYS-10.07 | Persistência e saves (KV, storages, migrações) | parcial | F1 | M | — |
| SYS-10.02 | Party e XP compartilhada | ausente | F3 | M | OR-056 |
| SYS-10.03 | Guilds e guild war | ausente | F3 | G | — |
| SYS-10.04 | Chat, canais, VIP list | ausente | F3 | M | — |
| SYS-10.05 | Trade entre jogadores | ausente | F3 | M | — |
| SYS-10.08 | Anti-bot, banimentos, regras e moderação | ausente | F3 | G | — |
| SYS-10.09 | Highscores e estatísticas | ausente | F3 | P | — |
| SYS-02.09 | PvP: skulls, PZ lock, frags, war, tipos de mundo | ausente | F3 | XG | — |
| SYS-06.04 | Market (ofertas, taxas, histórico) | ausente | F3 | G | — |
| SYS-06.07 | Tibia Coins e Store | ausente | F4 | G | — |
| SYS-01.16 | Premium, loyalty e VIP (efeitos de jogo) | ausente | F3 | P | — |
| SYS-12.07 | Telemetria e métricas de balanceamento | ausente | F2 | M | — |

**Pré-requisitos:** nenhum

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.

## TR — Transversal contínuo

**Objetivo:** Determinismo e propriedade intelectual em todos os milestones.

| Sistema | Nome | Estado atual | F | Esforço | Oráculos |
|---|---|---|---|---|---|
| SYS-12.02 | Determinismo (tick, RNG, arredondamento) | completo | F1 | M | — |
| SYS-12.04 | Propriedade intelectual e substituição de assets | parcial | F4 | G | — |

**Pré-requisitos:** nenhum

**Critérios de aceite:** todos os oráculos listados passam no `npm test`; cada regra da seção 2 das fichas tem um teste; nenhum valor de dado escrito à mão em `src/data` (vem do importador); BACKLOG atualizado com o que ficou de fora e o motivo.
