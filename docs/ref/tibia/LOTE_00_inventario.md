# Varredura do Tibia — Lote 0: inventário de sistemas (Fase 0)

Projeto idle-v1 · coleta em 09/12/2026 · próximo lote: Lote 1 (Personagem e progressão)

## Painel de progresso

| Item | Valor |
|---|---|
| Sistemas inventariados (nível 2) | 118 em 12 categorias |
| Fichas completas (Fase 1) | 0 / 118 |
| Estado no idle-v1 | completo 6 · parcial 37 · divergente 17 · ausente 58 |
| Fidelidade alcançável | F1 85 · F2 17 · F3 12 · F4 4 |
| Fidelidade estimada atual (seção 9) | **27.1%** total · 28.4% offline (F1+F2) · 13.2% dependente de servidor |
| Arquivos do Canary mapeados | 105 .cpp de jogo + 60 scripts de sistema: 100% mapeados para um SYS ou justificados |
| Categorias da wiki mapeadas | pendente (ver lacunas L-01) |

## 1. Linha de base de versão

- **Tibia global:** Winter Update 2026, lançado em 30/11/2026, com o calendário de aniversário de 38 presentes (01/12/2026 a 07/01/2027, +1% de XP por presente até +30%). [OFICIAL via imprensa: gamespress.com, 30/11/2026]
- **Número exato da versão do cliente:** [DESCONHECIDO]. A página *Version 15 Updates* da TibiaWiki não respondeu à coleta automática; resolver no Lote 1 pelo navegador (lacuna L-02).
- **Mudanças de regra que o relatório precisa versionar:** Vocation Adjustments 15.25 (jun/2026: magias por *base power*, remoção dos combat modes); Summer Update 2026 (13/07/2026: bosses com dificuldade escalável e modo de prática); Winter Update 2025 (Bounty e Weekly Tasks); Winter Update 2026 (novas áreas, criaturas, armas; criaturas antigas com desafio extra).
- **Canary:** Hokz/canary main `666a60f6` (05/11/2026). Ainda tem combat modes, então está **atrás** da 15.25 no combate; as branches `ai-dev/*` têm parte da 15.25. Regra do princípio 3: [CANARY] não sobrepõe [OFICIAL]/[WIKI].
- **idle-v1:** Hokz/idle-v1 main `3932d35` (M20.5). Os prompts M21–M24 ainda não estão no repositório e não entram no estado medido.

## 2. Método da Fase 0

1. A árvore foi montada pela lista inicial da seção 7 do prompt, mais a varredura do código do Canary: 105 arquivos .cpp de jogo (`src/creatures, game, items, io, map, account, kv`) e 60 scripts de sistema (`data*/scripts/systems`, `data/libs/systems`, `data/modules/scripts`).
2. Cada arquivo foi ligado a um SYS ou justificado como infraestrutura ou fora de escopo (apêndice A). Nenhum arquivo ficou sem destino.
3. O estado no idle-v1 veio da leitura do repositório (`src/data`, `src/engine`, `BACKLOG.md`) e de busca por palavra-chave. Nos casos sem código, o estado é *ausente*.
4. As frações implementadas (ausente 0 · divergente 0,25 · parcial 0,4 · completo 1) e os pesos são **[INFERIDO]**. Servem para comparar progresso entre milestones, não como medida exata. A Fase 2 troca essas frações por contagem de regras cobertas por ficha.

## 3. Árvore de sistemas

Legenda: estado no idle-v1 · F = fidelidade alcançável (F1 1:1, F2 com dado estimado, F3 exige servidor, F4 bloqueado por IP/dado) · peso = impacto × frequência · lote = em que lote a ficha sai.

### 01. Personagem e progressão — fidelidade estimada 29%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-01.01 | Vocações (knight, paladin, sorcerer, druid, monk) e promoção | parcial (src/data/vocations.js (sem monk, sem promoção)) | F1 | 15 | M | 1 | — |
| SYS-01.02 | Level e fórmula de XP por level | completo (src/engine/engine.js) | F1 | 15 | P | 1 | — |
| SYS-01.03 | Ganho de XP (bônus de level baixo, stamina, boosted, prey, eventos, VIP) | divergente (engine.js (roomHp; corrigido no M24.1)) | F1 | 15 | P | 1 | 01.02 |
| SYS-01.04 | Skills (fist, club, sword, axe, distance, shielding, fishing, magic level) e treino | parcial (M14.4 (sem fishing)) | F1 | 15 | M | 1 | 01.01 |
| SYS-01.05 | HP, mana, capacity, speed por level/vocação | parcial (vocations.js) | F1 | 15 | P | 1 | 01.01 |
| SYS-01.06 | Regeneração (HP/mana por tick, fome, regeneração em combate) | divergente (food.js (sem regen em combate)) | F1 | 12 | P | 1 | 01.05, 05.12 |
| SYS-01.07 | Stamina (42h, bônus/penalidade, recuperação offline) | ausente | F1 | 12 | M | 1 | 01.03 |
| SYS-01.08 | Soul points | ausente | F1 | 4 | P | 1 | 01.01 |
| SYS-01.09 | Offline training e exercise weapons | divergente (offline.js (offline genérico)) | F2 | 12 | M | 1 | 01.04 |
| SYS-01.10 | Morte, penalidade de XP/skill e perda de itens | parcial (engine.js (só XP + 10% gold)) | F1 | 10 | M | 1 | 01.11 |
| SYS-01.11 | Blessings (regulares, twist of fate, inquisition) e amulet of loss | ausente | F1 | 8 | M | 1 | — |
| SYS-01.12 | Wheel of Destiny (pontos, slices, gems, revelações) | ausente | F1 | 15 | XG | 1 | 01.02, 03.01 |
| SYS-01.13 | Vocation Adjustments 15.25 (base power, remoção dos modos) | divergente (modos ainda no Canary main) | F2 | 15 | G | 1 | 02.01, 03.01 |
| SYS-01.14 | Weapon proficiency | parcial (combat.js (gancho sem dados)) | F1 | 12 | G | 1 | 01.04, 05.01 |
| SYS-01.15 | Animus mastery | ausente | F1 | 6 | M | 1 | 04.06 |
| SYS-01.16 | Premium, loyalty e VIP (efeitos de jogo) | ausente (flags *_TEST) | F3 | 9 | P | 9 | — |

### 02. Combate — fidelidade estimada 39%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-02.01 | Ataque melee (fórmula, attack factor, modos) | divergente (combat.js (reescrita no M23.1)) | F1 | 15 | M | 2 | 01.04, 05.02 |
| SYS-02.02 | Ataque à distância (hit chance, munição, alcance, LOS) | divergente (combat.js (LOS ignorada)) | F1 | 15 | M | 2 | 01.04, 05.02, 08.01 |
| SYS-02.03 | Wands e rods | parcial (weapons.js) | F1 | 12 | P | 2 | 05.02 |
| SYS-02.04 | Defesa, armadura, bloqueio e mitigação | divergente (combat.js (bugs BLOCKED_ATTACKERS e mini boss)) | F1 | 15 | M | 2 | 05.02 |
| SYS-02.05 | Tipos de dano, resistências e imunidades | parcial (monsters.js (resistências ausentes nas magias)) | F1 | 15 | M | 2 | 04.01 |
| SYS-02.06 | Crítico, leech (life/mana), dano extra | parcial (M14.3 (sem leech)) | F1 | 12 | P | 2 | 05.06 |
| SYS-02.07 | Efeitos de tier (onslaught, ruse, momentum, transcendence, amplification) | completo (src/engine/tier-effects.js) | F1 | 12 | P | 2 | 05.07 |
| SYS-02.08 | Exhaust e tempo de ataque (attack speed, grupos) | parcial (engine.js) | F1 | 15 | P | 2 | 03.03 |
| SYS-02.09 | PvP: skulls, PZ lock, frags, war, tipos de mundo | ausente | F3 | 6 | XG | 9 | 10.05 |
| SYS-02.10 | Ordem de resolução por tick (ataque, magia, condição, regen) | parcial (engine.js step()) | F1 | 15 | M | 2 | 12.02 |

### 03. Magias, runas e condições — fidelidade estimada 14%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-03.01 | Magias instantâneas de ataque (fórmulas, áreas, base power) | divergente (spells.js (60; Front Sweep errado)) | F1 | 15 | G | 3 | 02.05 |
| SYS-03.02 | Magias de cura e suporte (haste, utamo vita, buffs, invisibilidade) | parcial (só curas) | F1 | 12 | M | 3 | 03.04 |
| SYS-03.03 | Cooldowns individuais, primários e secundários | divergente (spells.js (corrigido no M21.5)) | F1 | 15 | P | 3 | — |
| SYS-03.04 | Condições (burn, poison, energy, bleed, freeze, dazzle, curse, drunk, paralyze, haste, fear, root) | ausente | F1 | 15 | G | 3 | — |
| SYS-03.05 | Runas (uso, cargas, área, alvo) | ausente | F1 | 12 | M | 3 | 03.01, 05.10 |
| SYS-03.06 | Conjuração (runas, munição, itens) e soul | ausente | F1 | 4 | P | 3 | 01.08, 03.05 |
| SYS-03.07 | Summons e familiars | ausente | F1 | 6 | M | 3 | 04.03 |
| SYS-03.08 | Campos (fire/energy/poison field, magic wall) | ausente | F1 | 4 | M | 3 | 03.04, 08.01 |
| SYS-03.09 | Magias de monk e vocação nova | ausente | F1 | 8 | G | 3 | 01.01 |

### 04. Criaturas e IA — fidelidade estimada 37%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-04.01 | Atributos de criatura (HP, XP, speed, armor, defense, mitigação, elementos) | divergente (monsters.js (M22.4)) | F1 | 15 | M | 4 | — |
| SYS-04.02 | Ataques e magias de criaturas (melee, waves, beams, campos, chance/intervalo) | parcial (só melee) | F1 | 15 | G | 4 | 03.01, 03.04 |
| SYS-04.03 | IA: alvo, distância, fuga (runAwayHealth), troca de alvo, static attack | parcial (engine.js) | F1 | 15 | G | 4 | 08.02 |
| SYS-04.04 | Pathfinding e movimento de criaturas | parcial (src/map/path.mjs) | F1 | 12 | M | 4 | 08.01 |
| SYS-04.05 | Spawn e respawn (tempo, raio, bloqueio por jogador) | divergente (salas que recomeçam) | F2 | 12 | M | 4 | 08.01 |
| SYS-04.06 | Influenced, fiendish e forja nas criaturas | completo (src/engine/influence.js) | F1 | 9 | P | 4 | 05.07 |
| SYS-04.07 | Rare/elite spawns e mini bosses | divergente (mini boss é regra própria [REGRA DO JOGO]) | F2 | 4 | P | 4 | 04.05 |
| SYS-04.08 | Raids e invasões | ausente | F2 | 2 | M | 8 | 08.03 |
| SYS-04.09 | Hazard (hazard_primal, níveis de perigo) | ausente | F1 | 6 | M | 4 | 04.01 |

### 05. Itens e equipamento — fidelidade estimada 33%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-05.01 | Slots de equipamento e regras de uso (level, vocação) | parcial (items.js) | F1 | 15 | P | 5 | — |
| SYS-05.02 | Atributos de itens (attack, defense, armor, elementos, skill bonus, proteção %) | divergente (items.js (27 nomes falsos, M22.3)) | F1 | 15 | G | 5 | — |
| SYS-05.03 | Classificação e tier de itens | completo (forge.js) | F1 | 12 | P | 5 | — |
| SYS-05.04 | Containers (capacidade, aninhamento, peso) | parcial (M21.3) | F1 | 9 | M | 5 | — |
| SYS-05.05 | Peso e capacidade | ausente | F1 | 9 | P | 5 | 01.05 |
| SYS-05.06 | Imbuements (tipos, níveis, duração, custos, shrine) | ausente | F1 | 15 | G | 5 | 05.02 |
| SYS-05.07 | Exaltation Forge (fusion, transfer, dust, slivers, cores) | completo (src/engine/forge.js) | F1 | 8 | P | 5 | 05.03 |
| SYS-05.08 | Decay e duração de itens | ausente | F1 | 4 | M | 5 | — |
| SYS-05.09 | Cargas (charges) de anéis, amuletos e itens | ausente | F1 | 6 | P | 5 | 05.08 |
| SYS-05.10 | Potions e consumíveis (exhaust, fórmulas de cura) | parcial (hotbar.js) | F1 | 15 | P | 5 | 03.03 |
| SYS-05.11 | Munição (tipos, elemento, consumo) | divergente (munição infinita) | F1 | 9 | P | 5 | 02.02 |
| SYS-05.12 | Comida e efeitos | parcial (food.js) | F1 | 6 | P | 5 | — |
| SYS-05.13 | Concoctions e boosts consumíveis | ausente | F1 | 4 | P | 5 | — |
| SYS-05.14 | Proteções de equipamento (gems, sets, upgrades de classe) | ausente | F1 | 6 | M | 5 | 05.02 |

### 06. Loot e economia — fidelidade estimada 15%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-06.01 | Tabelas de loot e raridade | divergente (loot genérico (M22.4)) | F1 | 15 | M | 6 | 04.01 |
| SYS-06.02 | Quick loot, loot containers e filtros | parcial (M23.3 blacklist) | F1 | 12 | P | 6 | 06.01, 05.04 |
| SYS-06.03 | NPC trade (compra/venda, preços) | parcial (shop.js) | F1 | 15 | M | 6 | 06.01 |
| SYS-06.04 | Market (ofertas, taxas, histórico) | ausente | F3 | 8 | G | 9 | 10.01 |
| SYS-06.05 | Depot, inbox, stash, mailbox | ausente | F1 | 9 | M | 6 | 05.04 |
| SYS-06.06 | Banco (saldo, transferências) e moedas | ausente | F1 | 9 | P | 6 | — |
| SYS-06.07 | Tibia Coins e Store | ausente | F4 | 4 | G | 9 | 10.04 |
| SYS-06.08 | Casas: aluguel, leilão, decoração | ausente | F3 | 4 | G | 8 | 08.01 |
| SYS-06.09 | Hirelings | ausente | F1 | 2 | M | 8 | 06.08 |
| SYS-06.10 | Fontes e sumidouros de gold (modelo econômico) | ausente | F2 | 12 | M | 11 | 06.01, 06.03 |
| SYS-06.11 | Reward chest e loot de bosses | ausente | F1 | 6 | M | 6 | 09.03 |

### 07. Sistemas de caça (bestiary, prey, tasks) — fidelidade estimada 6%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-07.01 | Bestiary (kills, estágios, dificuldade) | ausente | F1 | 12 | M | 7 | 04.01 |
| SYS-07.02 | Charms e charm points | ausente | F1 | 12 | M | 7 | 07.01 |
| SYS-07.03 | Bosstiary e boss points | ausente | F1 | 6 | M | 7 | 09.03 |
| SYS-07.04 | Prey (slots, bônus, reroll, wildcards) | ausente | F1 | 12 | M | 7 | 07.01 |
| SYS-07.05 | Hunting tasks, weekly tasks e task board | ausente | F1 | 9 | M | 7 | 07.01 |
| SYS-07.06 | Bounty | ausente | F2 | 6 | M | 7 | 07.05 |
| SYS-07.07 | Boosted creature e boosted boss | ausente | F1 | 9 | P | 7 | 04.01 |
| SYS-07.08 | Soulpit e soul cores | ausente | F1 | 4 | M | 7 | 07.01, 01.15 |
| SYS-07.09 | Hunt Analyser, Loot/Supply/Impact Analysers | parcial (game.js) | F1 | 12 | P | 10 | 06.01 |

### 08. Mundo e navegação — fidelidade estimada 19%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-08.01 | Mapa (tiles, andares, LOS, áreas de proteção) | divergente (salas 2D sem andares) | F2 | 12 | XG | 8 | — |
| SYS-08.02 | Movimento do jogador (velocidade, diagonal, walk delay) | parcial (lobby andável) | F1 | 9 | M | 8 | 01.05, 08.01 |
| SYS-08.03 | Hunts/spawns como áreas reais | divergente (hunts.js abstratas) | F2 | 15 | G | 8 | 08.01, 04.05 |
| SYS-08.04 | Cidades, templos e residência | ausente (lobby) | F2 | 4 | M | 8 | 08.01 |
| SYS-08.05 | Viagens (barco, carpet, teleports, Adventurer's Stone) | ausente | F2 | 4 | M | 8 | 08.04 |
| SYS-08.06 | Zonas (zones), áreas especiais e no-logout | ausente | F1 | 4 | P | 8 | 08.01 |
| SYS-08.07 | Ciclo dia/noite e luz | ausente | F1 | 2 | P | 10 | — |
| SYS-08.08 | Outfits, addons e mounts (bônus de stats quando há) | ausente | F4 | 4 | M | 10 | — |

### 09. Conteúdo (quests, bosses, eventos) — fidelidade estimada 11%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-09.01 | Quests e missões (storage, progressão) | ausente | F2 | 6 | XG | 8 | — |
| SYS-09.02 | Achievements, títulos e badges | ausente | F1 | 4 | M | 8 | — |
| SYS-09.03 | Bosses (mecânicas, cooldown, lever/encounters) | parcial (bosses.js) | F1 | 8 | G | 4 | 04.02 |
| SYS-09.04 | Daily reward e reward streak | ausente | F1 | 6 | P | 8 | — |
| SYS-09.05 | Eventos mundiais e calendário (double XP, aniversário, rapid respawn) | ausente | F2 | 4 | M | 8 | — |
| SYS-09.06 | World changes | ausente | F2 | 1 | M | 8 | 09.05 |
| SYS-09.07 | Cyclopedia (personagem, itens, criaturas, mapa) | ausente | F1 | 4 | M | 10 | 07.01 |
| SYS-09.08 | Tutorial e onboarding (Dawnport) | parcial (kit inicial M16.1) | F2 | 2 | P | 8 | — |

### 10. Social e servidor — fidelidade estimada 16%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-10.01 | Contas, personagens e mundos | parcial (capabilities.js, save.js) | F3 | 12 | G | 9 | — |
| SYS-10.02 | Party e XP compartilhada | ausente | F3 | 6 | M | 9 | 10.01 |
| SYS-10.03 | Guilds e guild war | ausente | F3 | 4 | G | 9 | 10.01 |
| SYS-10.04 | Chat, canais, VIP list | ausente | F3 | 6 | M | 9 | 10.01 |
| SYS-10.05 | Trade entre jogadores | ausente | F3 | 4 | M | 9 | 10.01 |
| SYS-10.06 | Server save e rotinas diárias | ausente | F2 | 9 | P | 9 | — |
| SYS-10.07 | Persistência e saves (KV, storages, migrações) | parcial (src/save/save.js) | F1 | 12 | M | 9 | — |
| SYS-10.08 | Anti-bot, banimentos, regras e moderação | ausente | F3 | 4 | G | 9 | 10.01 |
| SYS-10.09 | Highscores e estatísticas | ausente | F3 | 4 | P | 9 | 10.01 |

### 11. Interface e UX do cliente — fidelidade estimada 34%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-11.01 | Janelas, sidebars e layout do cliente | parcial (layout.js, game.js) | F1 | 9 | M | 10 | — |
| SYS-11.02 | Battle list, alvo e seguir | parcial (game.js) | F1 | 12 | P | 10 | 04.03 |
| SYS-11.03 | Hotkeys / action bars | parcial (hotbar.js) | F1 | 12 | M | 10 | 03.01, 05.10 |
| SYS-11.04 | Textos flutuantes, efeitos e mensagens | parcial (M24.2) | F1 | 9 | P | 10 | 02.05 |
| SYS-11.05 | Minimapa e marcadores | ausente | F1 | 6 | M | 10 | 08.01 |
| SYS-11.06 | Tooltips, inspeção e Look | parcial (M23.4) | F1 | 6 | P | 10 | 05.02 |
| SYS-11.07 | Opções do cliente e acessibilidade | parcial (prefs.js) | F1 | 4 | P | 10 | — |
| SYS-11.08 | Sons e música | ausente | F4 | 3 | M | 10 | — |

### 12. Transversais (dados, determinismo, IP, testes) — fidelidade estimada 48%

| ID | Sistema | idle-v1 | F | Peso | Esforço | Lote | Depende de |
|---|---|---|---|---|---|---|---|
| SYS-12.01 | Pipeline de dados por patch (coleta, normalização, diff) | parcial (tools/, docs/ref/) | F1 | 15 | G | 11 | — |
| SYS-12.02 | Determinismo (tick, RNG, arredondamento) | completo (rng.js, step()) | F1 | 15 | M | 11 | — |
| SYS-12.03 | Arquitetura online (servidor autoritativo, validação) | parcial (src/server/local.js, net/transport.js) | F3 | 15 | XG | 11 | 10.01 |
| SYS-12.04 | Propriedade intelectual e substituição de assets | parcial (docs/sprites-locais.md) | F4 | 15 | G | 11 | — |
| SYS-12.05 | Suíte de testes oráculo e simulação Monte Carlo | parcial (npm test; tools/progress-report.mjs) | F1 | 15 | M | 11 | — |
| SYS-12.06 | Localização PT/EN | parcial (prefs.js LANGUAGES) | F1 | 6 | M | 11 | — |
| SYS-12.07 | Telemetria e métricas de balanceamento | ausente | F2 | 6 | M | 11 | 12.03 |

## 4. O que a varredura acrescentou à lista inicial

Itens que vieram do código do Canary e não estavam na seção 7 do prompt:

- **Hazard e Hazard Primal** (SYS-04.09): níveis de perigo que aumentam dano e loot das criaturas.
- **Animus Mastery** (SYS-01.15): bônus por criatura dominada, ligado ao Soulpit.
- **Weapon Proficiency** (SYS-01.14): árvore de bônus por tipo de arma; o idle-v1 já tem o gancho em `combat.js`, sem dados.
- **Zones** (SYS-08.06): áreas com regras próprias (no-logout, PvP, eventos).
- **Concoctions e boosts** (SYS-05.13), **Hirelings** (SYS-06.09), **Reward chest** de bosses (SYS-06.11), **Badges** e **títulos** (SYS-09.02), **Familiars** (SYS-03.07).
- **Monster relevance / compute service**: o Canary só simula com detalhe as criaturas perto de jogadores. Isso entra como requisito de desempenho no SYS-04.03 e decide a arquitetura online (SYS-12.03).
- **Tournament** e **livestream**: marcados como fora de escopo. Não afetam mecânica de jogo.

## 5. Leitura do resultado

- **Fidelidade estimada atual: 27%.** O núcleo de combate, criaturas, itens e UI está entre 33% e 39%. Os sistemas de caça (bestiary, charms, prey, tasks) estão em 6%, e é ali que fica a maior parte do “parece Tibia” de longo prazo.
- **17 sistemas divergentes.** Estes valem mais que os ausentes, porque o jogo já mostra um comportamento errado ao jogador: XP, melee, distância, defesa, magias, cooldown, criaturas, loot, itens, mapa e regeneração. Quase todos já têm correção nos prompts M21–M24; o Lote 2 vai auditar se as correções bastam.
- **Caminho crítico provável** (confirmado na Fase 3): dados de itens e criaturas → combate (02.01–02.05, 02.10) → condições (03.04) → magias das criaturas (04.02) → resistências e loot → bestiary/charms/prey. Wheel of Destiny e Vocation Adjustments dependem de magias e combate fechados.
- **12 sistemas F3** (market, party, guild, chat, trade, PvP, casas, contas) não entram na meta offline. O roadmap separa a fase “antes de ir online”.
- **4 sistemas F4** (Store/Tibia Coins, outfits/mounts, sons, substituição de assets) dependem de arte ou de modelo de negócio próprios; o relatório trata da regra de jogo deles, não dos assets da CipSoft.

## 6. Lacunas e conflitos deste lote

| ID | Lacuna | Plano |
|---|---|---|
| L-01 | Categorias da TibiaWiki ainda não cruzadas com a árvore. A wiki pode ter sistemas que o Canary não implementa (ex.: Anniversary Calendar 2026, regras do Summer Update 2026). | Lote 1: puxar `Category:Game Mechanics`, `Category:Features` e `Updates/*` de 2025–2026 pela API da wiki no navegador e fechar a lista. |
| L-02 | Número exato da versão atual do cliente. | Mesma coleta do L-01 (`Version 15 Updates`). |
| L-03 | Fórmula *base power* → dano (15.25) não é pública. | Ficha SYS-01.13/03.01: buscar datamining da comunidade; se não houver, marcar F2 e calibrar por amostras publicadas. |
| L-04 | Canary main com combat modes contra o global 2026 sem modos. | Ficha SYS-02.01: usar as branches 15.25 do Hokz/canary e registrar o conflito. |
| L-05 | Pesos e frações da métrica são estimativas. | Fase 2 troca por contagem de regras cobertas. |
| L-06 | Mini boss com fator 10 é regra própria do idle-v1, sem equivalente no global. | Mantido como [REGRA DO JOGO] na coluna de adaptação (SYS-04.07). |

## 7. Plano dos próximos lotes

| Lote | Conteúdo | Fichas |
|---|---|---|
| 1 | Personagem e progressão (01.01–01.15) + fechar L-01/L-02 | 15 |
| 2 | Combate (02.01–02.08, 02.10) | 9 |
| 3 | Magias, runas e condições (03.x) | 9 |
| 4 | Criaturas, IA e bosses (04.x, 09.03) | 9 |
| 5 | Itens e equipamento (05.x) | 14 |
| 6 | Loot e economia offline (06.01–06.03, 06.05, 06.06, 06.11) | 6 |
| 7 | Bestiary, charms, bosstiary, prey, tasks, bounty, soulpit (07.01–07.08) | 8 |
| 8 | Mundo, navegação e conteúdo (08.x, 09.x, 04.08, 06.08–06.09) | 15 |
| 9 | Social, servidor e sistemas F3 (10.x, 02.09, 06.04, 06.07, 01.16) | 13 |
| 10 | Interface e UX do cliente (11.x, 07.09, 08.07–08.08, 09.07) | 12 |
| 11 | Transversais (12.x, 06.10) + grafo final, ROADMAP.md, métrica por milestone e auditoria adversarial (Fases 3–5) | 8 |

Cada lote entrega as fichas no formato da seção 6 do prompt, os dados coletados em `dados/`, os oráculos em `oraculos_testes.json`, as fontes em `fontes.md` e esta árvore atualizada.

## Apêndice A — Canary → sistema

| Arquivo | Sistema ou justificativa |
|---|---|
| `account/account.cpp` | SYS-10.01 |
| `account/account_repository.cpp` | SYS-10.01 |
| `account/account_repository_db.cpp` | SYS-10.01 |
| `creatures/appearance/attached_effects/attached_effects.cpp` | SYS-08.08 |
| `creatures/appearance/mounts/mounts.cpp` | SYS-08.08 |
| `creatures/appearance/outfit/outfit.cpp` | SYS-08.08 |
| `creatures/combat/combat.cpp` | SYS-02.01, SYS-02.05, SYS-02.06, SYS-02.07, SYS-03.08 |
| `creatures/combat/condition.cpp` | SYS-01.06, SYS-03.04 |
| `creatures/combat/spells.cpp` | SYS-02.08, SYS-03.01, SYS-03.03 |
| `creatures/creature.cpp` | SYS-02.04, SYS-08.02 |
| `creatures/interactions/chat.cpp` | SYS-10.04 |
| `creatures/monsters/monster.cpp` | SYS-04.02, SYS-04.05, SYS-04.06, SYS-08.03 |
| `creatures/monsters/monster_combat_intention.cpp` | SYS-04.03 |
| `creatures/monsters/monster_pathfinding.cpp` | SYS-04.04 |
| `creatures/monsters/monster_relevance.cpp` | SYS-04.03 |
| `creatures/monsters/monster_targeting.cpp` | SYS-04.03 |
| `creatures/monsters/monsters.cpp` | SYS-04.01, SYS-04.02 |
| `creatures/monsters/spawns/spawn_monster.cpp` | SYS-04.05, SYS-08.03 |
| `creatures/npcs/npc.cpp` | SYS-06.03 |
| `creatures/npcs/npcs.cpp` | SYS-06.03 |
| `creatures/npcs/spawns/spawn_npc.cpp` | SYS-06.03 |
| `creatures/players/animus_mastery/animus_mastery.cpp` | SYS-01.15 |
| `creatures/players/components/player_achievement.cpp` | SYS-09.02 |
| `creatures/players/components/player_attached_effects.cpp` | SYS-08.08 |
| `creatures/players/components/player_badge.cpp` | SYS-09.02 |
| `creatures/players/components/player_cyclopedia.cpp` | SYS-09.07 |
| `creatures/players/components/player_forge_history.cpp` | SYS-05.07 |
| `creatures/players/components/player_storage.cpp` | SYS-10.07 |
| `creatures/players/components/player_title.cpp` | SYS-09.02 |
| `creatures/players/components/player_vip.cpp` | SYS-10.04 |
| `creatures/players/components/pvp/expert_pvp.cpp` | SYS-02.09 |
| `creatures/players/components/pvp/player_pvp.cpp` | SYS-02.09 |
| `creatures/players/components/weapon_proficiency.cpp` | SYS-01.14 |
| `creatures/players/components/wheel/player_wheel.cpp` | SYS-01.12 |
| `creatures/players/components/wheel/wheel_gems.cpp` | SYS-01.12, SYS-05.14 |
| `creatures/players/grouping/familiars.cpp` | SYS-03.07 |
| `creatures/players/grouping/groups.cpp` | SYS-10.01 (grupos de conta GM) |
| `creatures/players/grouping/guild.cpp` | SYS-10.03 |
| `creatures/players/grouping/party.cpp` | SYS-10.02 |
| `creatures/players/imbuements/imbuements.cpp` | SYS-05.06 |
| `creatures/players/livestream/livestream.cpp` | fora de escopo (cast/livestream) |
| `creatures/players/management/ban.cpp` | SYS-10.08 |
| `creatures/players/management/waitlist.cpp` | SYS-10.01 (fila de login) |
| `creatures/players/player.cpp` | SYS-01.02, SYS-01.04, SYS-01.05, SYS-01.06, SYS-01.07, SYS-01.08, SYS-01.10, SYS-02.04, SYS-02.08, SYS-05.01, SYS-05.05 |
| `creatures/players/storages/storages.cpp` | SYS-10.07 |
| `creatures/players/vocations/vocation.cpp` | SYS-01.01 |
| `game/bank/bank.cpp` | SYS-06.06 |
| `game/functions/game_reload.cpp` | ferramenta de GM |
| `game/game.cpp` | SYS-02.10, SYS-06.02, SYS-08.07, SYS-10.05, SYS-11.04 |
| `game/movement/position.cpp` | SYS-08.02 |
| `game/movement/teleport.cpp` | SYS-08.05 |
| `game/scheduling/dispatcher.cpp` | SYS-02.10, SYS-12.02 |
| `game/scheduling/dispatcher_budget.cpp` | infra agendamento |
| `game/scheduling/dispatcher_wdrr.cpp` | infra agendamento |
| `game/scheduling/events_scheduler.cpp` | SYS-09.05 |
| `game/scheduling/monster_compute_service.cpp` | infra desempenho (SYS-04.03) |
| `game/scheduling/save_manager.cpp` | SYS-10.06 |
| `game/scheduling/task.cpp` | infra agendamento |
| `game/zones/zone.cpp` | SYS-08.06 |
| `io/fileloader.cpp` | infra I/O |
| `io/filestream.cpp` | infra I/O |
| `io/functions/iologindata_load_player.cpp` | SYS-10.07 |
| `io/functions/iologindata_save_player.cpp` | SYS-10.07 |
| `io/io_bosstiary.cpp` | SYS-07.03 |
| `io/io_wheel.cpp` | SYS-01.12 |
| `io/iobestiary.cpp` | SYS-07.01, SYS-07.02 |
| `io/ioguild.cpp` | SYS-10.03 |
| `io/iologindata.cpp` | SYS-10.01 |
| `io/iomap.cpp` | SYS-08.01 |
| `io/iomapserialize.cpp` | SYS-06.08 |
| `io/iomarket.cpp` | SYS-06.04 |
| `io/ioprey.cpp` | SYS-07.04, SYS-07.05 |
| `io/player_storage_repository_db.cpp` | SYS-10.07 |
| `items/bed.cpp` | SYS-01.09 (offline training em camas) |
| `items/containers/container.cpp` | SYS-05.04 |
| `items/containers/depot/depotchest.cpp` | SYS-06.05 |
| `items/containers/depot/depotlocker.cpp` | SYS-06.05 |
| `items/containers/inbox/inbox.cpp` | SYS-06.05 |
| `items/containers/mailbox/mailbox.cpp` | SYS-06.05 |
| `items/containers/rewards/reward.cpp` | SYS-06.11 |
| `items/containers/rewards/rewardchest.cpp` | SYS-06.11 |
| `items/cylinder.cpp` | infra item |
| `items/decay/decay.cpp` | SYS-05.08 |
| `items/functions/item/attribute.cpp` | SYS-05.02 |
| `items/functions/item/custom_attribute.cpp` | infra |
| `items/functions/item/item_parse.cpp` | SYS-05.02 (parser) |
| `items/item.cpp` | SYS-05.02, SYS-05.09 |
| `items/items.cpp` | SYS-05.02 |
| `items/thing.cpp` | infra item |
| `items/tile.cpp` | SYS-08.01 |
| `items/trashholder.cpp` | detalhe de mapa |
| `items/weapons/weapons.cpp` | SYS-02.01, SYS-02.02, SYS-02.03, SYS-05.11 |
| `kv/kv.cpp` | SYS-10.07 |
| `kv/kv_sql.cpp` | SYS-10.07 |
| `kv/value_wrapper.cpp` | SYS-10.07 |
| `kv/value_wrapper_proto.cpp` | SYS-10.07 |
| `map/house/house.cpp` | SYS-06.08 |
| `map/house/housetile.cpp` | SYS-06.08 |
| `map/map.cpp` | SYS-08.01 |
| `map/map_download.cpp` | infra |
| `map/mapcache.cpp` | infra mapa (SYS-08.01) |
| `map/navigation_snapshot.cpp` | infra pathfinding (SYS-04.04) |
| `map/spectators.cpp` | infra visão (SYS-08.01) |
| `map/utils/astarnodes.cpp` | SYS-04.04 |
| `map/utils/mapsector.cpp` | infra mapa (SYS-08.01) |
| `actions.lua` | infra |
| `admin.lua` | ferramenta de GM |
| `beds.lua` | SYS-01.09 |
| `bestiary_charms.lua` | SYS-07.02 |
| `blessing.lua` | SYS-01.11 |
| `boost.lua` | SYS-05.13, SYS-07.07 |
| `catalog.lua` | SYS-06.07 |
| `catalog_loader.lua` | SYS-06.07 |
| `concoctions.lua` | SYS-05.13 |
| `consumables_blessings.lua` | SYS-01.11 |
| `consumables_casks.lua` | SYS-05.10 |
| `consumables_exercise_weapons.lua` | SYS-01.09 |
| `consumables_kegs.lua` | SYS-05.10 |
| `consumables_potions.lua` | SYS-05.10 |
| `consumables_runes.lua` | SYS-03.05 |
| `cosmetics_mounts.lua` | SYS-08.08 |
| `cosmetics_outfits.lua` | SYS-08.08 |
| `custom_monster_loot.lua` | SYS-06.01 |
| `daily_reward.lua` | SYS-09.04 |
| `death.lua` | SYS-01.10 |
| `diagnostics.lua` | infra |
| `discord_webhook.lua` | infra |
| `encounters.lua` | SYS-09.03 |
| `exaltation_forge.lua` | SYS-05.07 |
| `expansion.lua` | SYS-06.07 |
| `extras_extras_services.lua` | SYS-06.07 |
| `extras_usefull_things.lua` | SYS-06.07 |
| `familiar.lua` | SYS-03.07 |
| `features.lua` | infra |
| `gamestore.lua` | SYS-06.07 |
| `hazard.lua` | SYS-04.09 |
| `hazard_primal.lua` | SYS-04.09 |
| `hireling.lua` | SYS-06.09 |
| `hireling_module.lua` | SYS-06.09 |
| `house_decorations.lua` | SYS-06.08 |
| `house_furniture.lua` | SYS-06.08 |
| `house_hireling_dresses.lua` | SYS-06.09 |
| `house_hirelings.lua` | SYS-06.09 |
| `house_upgrades.lua` | SYS-06.08 |
| `init.lua` | infra |
| `item_tiers.lua` | SYS-05.03 |
| `lifecycle.lua` | SYS-06.09 |
| `load.lua` | infra |
| `npc_dialog.lua` | SYS-06.03 |
| `parent_categories.lua` | SYS-06.07 |
| `premium_time.lua` | SYS-01.16 |
| `questtrack.lua` | SYS-09.01 |
| `raids.lua` | SYS-04.08 |
| `reward_boss.lua` | SYS-06.11 |
| `reward_chest.lua` | SYS-06.11 |
| `rules.lua` | SYS-06.07 |
| `settings.lua` | infra |
| `soulpit.lua` | SYS-07.08 |
| `state.lua` | SYS-06.09 |
| `taskboard.lua` | SYS-07.05 |
| `tournament_exclusive_offers.lua` | fora de escopo (torneios) |
| `tournament_tickets.lua` | fora de escopo (torneios) |
| `vip.lua` | SYS-01.16 |
| `wire.lua` | infra |
| `zones.lua` | SYS-08.06 |