# Prompts para o Claude Code, um por milestone (M25–M36)

Cada prompt é completo: pode colar direto no Claude Code depois de copiar este pacote para `docs/ref/tibia/` no repositório. Rode um milestone por vez, na ordem, e só avance quando o `npm test` passar.

## M25 — Pipeline de dados e referência

```
# M25 — Pipeline de dados e referência

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: Importadores docs/ref → src/data; oráculos viram testes; nada de dado escrito à mão.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-12.01 Pipeline de dados por patch (coleta, normalização, diff) — hoje: parcial (tools/, docs/ref/); fidelidade F1; esforço G
- SYS-12.05 Suíte de testes oráculo e simulação Monte Carlo — hoje: parcial (npm test; tools/progress-report.mjs); fidelidade F1; esforço M
- SYS-12.06 Localização PT/EN — hoje: parcial (prefs.js LANGUAGES); fidelidade F1; esforço M

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- nenhum numérico; escreva testes a partir das tabelas das fichas e dos .txt da wiki

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M25 como 'completo' (ou 'parcial' com motivo).
```

## M26 — Núcleo do personagem fiel

```
# M26 — Núcleo do personagem fiel

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: XP, skills, HP/mana/cap, regeneração em combate, stamina, morte e blessings como no global.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-01.01 Vocações (knight, paladin, sorcerer, druid, monk) e promoção — hoje: parcial (src/data/vocations.js (sem monk, sem promoção)); fidelidade F1; esforço M
- SYS-01.02 Level e fórmula de XP por level — hoje: completo (src/engine/engine.js); fidelidade F1; esforço P
- SYS-01.03 Ganho de XP (bônus de level baixo, stamina, boosted, prey, eventos, VIP) — hoje: divergente (engine.js (roomHp; corrigido no M24.1)); fidelidade F1; esforço P
- SYS-01.04 Skills (fist, club, sword, axe, distance, shielding, fishing, magic level) e treino — hoje: parcial (M14.4 (sem fishing; distance com A=25, wiki 30)); fidelidade F1; esforço M
- SYS-01.05 HP, mana, capacity, speed por level/vocação — hoje: parcial (vocations.js); fidelidade F1; esforço P
- SYS-01.06 Regeneração (HP/mana por tick, fome, regeneração em combate) — hoje: divergente (food.js (sem regen em combate)); fidelidade F1; esforço P
- SYS-01.07 Stamina (42h, bônus/penalidade, recuperação offline) — hoje: ausente; fidelidade F1; esforço M
- SYS-01.10 Morte, penalidade de XP/skill e perda de itens — hoje: parcial (engine.js (só XP + 10% gold)); fidelidade F1; esforço M
- SYS-01.11 Blessings (regulares, twist of fate, inquisition) e amulet of loss — hoje: ausente; fidelidade F1; esforço M
- SYS-05.12 Comida e efeitos — hoje: parcial (food.js); fidelidade F1; esforço P
- SYS-01.08 Soul points — hoje: ausente; fidelidade F1; esforço P

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- OR-001 xp_total(level) {"level": 2} → 100  ([WIKI] Formulae#Experience)
- OR-002 xp_total(level) {"level": 8} → 4200  ([WIKI] Formulae#Experience)
- OR-003 xp_total(level) {"level": 100} → 15694800  ([WIKI] Formulae#Experience)
- OR-004 xp_total(level) {"level": 500} → 2058474800  ([WIKI] Formulae#Experience)
- OR-005 xp_next(level) {"level": 1} → 100  ([WIKI] Formulae#Experience)
- OR-006 xp_next(level) {"level": 99} → 475400  ([WIKI] Formulae#Experience)
- OR-007 xp_kill {"base": 6000, "level": 30} → 9000  ([CANARY] player.lua lowLevelBonusExp=50)
- OR-008 xp_kill {"base": 6000, "level": 51} → 6000  ([CANARY] player.lua)
- OR-009 xp_kill {"base": 6000, "level": 51, "stamina": 1.5, "boosted": true} → 18000  ([WIKI] Stamina; Boosted Creature)
- OR-010 xp_kill {"base": 6000, "level": 120, "animus": 0.02} → 6120  ([WIKI] Animus Mastery)
- OR-011 skill_next(voc,skill,nivel_atual) {"voc": "knight", "skill": "melee", "nivel": 11} → 55.0  ([WIKI] Formulae#Skills)
- OR-012 skill_next(voc,skill,nivel_atual) {"voc": "knight", "skill": "melee", "nivel": 80} → 39487.35  ([WIKI] Formulae#Skills)
- OR-013 skill_next(voc,skill,nivel_atual) {"voc": "sorcerer", "skill": "magic", "nivel": 1} → 1760.0  ([WIKI] Formulae#Skills)
- OR-014 skill_next(voc,skill,nivel_atual) {"voc": "sorcerer", "skill": "magic", "nivel": 80} → 3277440.34  ([WIKI] Formulae#Skills)
- OR-015 skill_next(voc,skill,nivel_atual) {"voc": "paladin", "skill": "distance", "nivel": 100} → 159390.68  ([WIKI] Formulae#Skills)
- OR-016 skill_next(voc,skill,nivel_atual) {"voc": "monk", "skill": "fist", "nivel": 100} → 265651.13  ([WIKI] Formulae#Skills)
- OR-017 hp_mana_cap(voc,level) {"voc": "knight", "level": 8} → [185, 90, 470]  ([WIKI] Formulae#Hitpoints)
- OR-018 hp_mana_cap(voc,level) {"voc": "knight", "level": 100} → [1565, 550, 2770]  ([WIKI] Formulae#Hitpoints)
- OR-019 hp_mana_cap(voc,level) {"voc": "paladin", "level": 100} → [1105, 1470, 2310]  ([WIKI] Formulae#Hitpoints)
- OR-020 hp_mana_cap(voc,level) {"voc": "sorcerer", "level": 100} → [645, 2850, 1390]  ([WIKI] Formulae#Hitpoints)
- OR-021 hp_mana_cap(voc,level) {"voc": "monk", "level": 100} → [1105, 955, 2770]  ([WIKI] Formulae#Hitpoints)
- OR-049 stamina_mult(minutos,premium) {"minutos": 2520, "premium": true} → 1.5  ([WIKI] Stamina)
- OR-050 stamina_mult(minutos,premium) {"minutos": 2400, "premium": false} → 1.0  ([WIKI] Stamina)
- OR-051 stamina_mult(minutos,premium) {"minutos": 1800, "premium": true} → 1.0  ([WIKI] Stamina)
- OR-052 stamina_mult(minutos,premium) {"minutos": 840, "premium": true} → 0.5  ([WIKI] Stamina)
- OR-053 stamina_mult(minutos,premium) {"minutos": 0, "premium": true} → 0  ([WIKI] Stamina)
- OR-054 stamina_regen(min_offline,stamina_atual_min) {"offline": 310, "atual": 1800} → 1900  ([WIKI] Stamina (1 min a cada 3, após 10 min))
- OR-055 stamina_regen {"offline": 1090, "atual": 2340} → 2520  ([WIKI] Stamina (39h→42h em 18h10))
- OR-031 death_loss(level,promovido,blessings) {"level": 100, "promovido": false, "blessings": 0} → 713100  ([WIKI] Death; [CANARY] Player::getLostPercent)
- OR-032 death_loss(level,promovido,blessings) {"level": 100, "promovido": true, "blessings": 5} → 213930  ([WIKI] Death; [CANARY] Player::getLostPercent)
- OR-033 death_loss(level,promovido,blessings) {"level": 400, "promovido": true, "blessings": 7} → 4977252  ([WIKI] Death; [CANARY] Player::getLostPercent)

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M26 como 'completo' (ou 'parcial' com motivo).
```

## M27 — Combate 15.25

```
# M27 — Combate 15.25

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: Ataque, defesa, armadura, mitigação, elementos, crítico/leech e munição pela 15.25.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-05.01 Slots de equipamento e regras de uso (level, vocação) — hoje: parcial (items.js); fidelidade F1; esforço P
- SYS-05.02 Atributos de itens (attack, defense, armor, elementos, skill bonus, proteção %) — hoje: divergente (items.js (27 nomes falsos, M22.3)); fidelidade F1; esforço G
- SYS-05.03 Classificação e tier de itens — hoje: completo (forge.js); fidelidade F1; esforço P
- SYS-05.07 Exaltation Forge (fusion, transfer, dust, slivers, cores) — hoje: completo (src/engine/forge.js); fidelidade F1; esforço P
- SYS-04.01 Atributos de criatura (HP, XP, speed, armor, defense, mitigação, elementos) — hoje: divergente (monsters.js (M22.4)); fidelidade F1; esforço M
- SYS-03.03 Cooldowns individuais, primários e secundários — hoje: divergente (spells.js (corrigido no M21.5)); fidelidade F1; esforço P
- SYS-02.01 Ataque melee (fórmula, attack factor, modos) — hoje: divergente (combat.js (reescrita no M23.1)); fidelidade F1; esforço M
- SYS-02.02 Ataque à distância (hit chance, munição, alcance, LOS) — hoje: divergente (combat.js (LOS ignorada)); fidelidade F1; esforço M
- SYS-02.03 Wands e rods — hoje: parcial (weapons.js); fidelidade F1; esforço P
- SYS-02.04 Defesa, armadura, bloqueio e mitigação — hoje: divergente (combat.js (bugs BLOCKED_ATTACKERS e mini boss)); fidelidade F1; esforço M
- SYS-02.05 Tipos de dano, resistências e imunidades — hoje: parcial (monsters.js (resistências ausentes nas magias)); fidelidade F1; esforço M
- SYS-02.06 Crítico, leech (life/mana), dano extra — hoje: parcial (M14.3 (sem leech)); fidelidade F1; esforço P
- SYS-02.08 Exhaust e tempo de ataque (attack speed, grupos) — hoje: parcial (engine.js); fidelidade F1; esforço P
- SYS-02.10 Ordem de resolução por tick (ataque, magia, condição, regen) — hoje: parcial (engine.js step()); fidelidade F1; esforço M
- SYS-05.11 Munição (tipos, elemento, consumo) — hoje: divergente (munição infinita); fidelidade F1; esforço P
- SYS-02.07 Efeitos de tier (onslaught, ruse, momentum, transcendence, amplification) — hoje: completo (src/engine/tier-effects.js); fidelidade F1; esforço P

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- OR-022 base_dmg(level) {"level": 1} → 0  ([WIKI] Formulae#Base Damage and Healing)
- OR-023 base_dmg(level) {"level": 100} → 20  ([WIKI] Formulae#Base Damage and Healing)
- OR-024 base_dmg(level) {"level": 500} → 100  ([WIKI] Formulae#Base Damage and Healing)
- OR-025 base_dmg(level) {"level": 501} → 100  ([WIKI] Formulae#Base Damage and Healing)
- OR-026 base_dmg(level) {"level": 1100} → 200  ([WIKI] Formulae#Base Damage and Healing)
- OR-027 base_dmg(level) {"level": 2000} → 325  ([WIKI] Formulae#Base Damage and Healing)
- OR-057 canary_melee_max(attack,skill,level) {"attack": 50, "skill": 100, "level": 200} → 465  ([CANARY] weapons.cpp WeaponMelee (fator ofensivo 1.0))
- OR-048 dist_avg(atk,skill,level) {"atk": 50, "skill": 100, "level": 200} → 262  ([WIKI] Formulae#Distance (d=1.2 pós-15.25))
- OR-041 mana_leech_aoe(dano,leech,N) {"dano": 1000, "leech": 0.08, "N": 1} → 80  ([WIKI] Formulae#Mana Leech)
- OR-042 mana_leech_aoe(dano,leech,N) {"dano": 1000, "leech": 0.08, "N": 5} → 23  ([WIKI] Formulae#Mana Leech)

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M27 como 'completo' (ou 'parcial' com motivo).
```

## M28 — Magias, runas e condições

```
# M28 — Magias, runas e condições

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: Cooldowns, condições, base power, suporte e runas.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-03.04 Condições (burn, poison, energy, bleed, freeze, dazzle, curse, drunk, paralyze, haste, fear, root) — hoje: ausente; fidelidade F1; esforço G
- SYS-03.01 Magias instantâneas de ataque (fórmulas, áreas, base power) — hoje: divergente (spells.js (60; Front Sweep errado)); fidelidade F1; esforço G
- SYS-03.02 Magias de cura e suporte (haste, utamo vita, buffs, invisibilidade) — hoje: parcial (só curas); fidelidade F1; esforço M
- SYS-05.10 Potions e consumíveis (exhaust, fórmulas de cura) — hoje: parcial (hotbar.js); fidelidade F1; esforço P
- SYS-03.05 Runas (uso, cargas, área, alvo) — hoje: ausente; fidelidade F1; esforço M
- SYS-03.06 Conjuração (runas, munição, itens) e soul — hoje: ausente; fidelidade F1; esforço P
- SYS-01.13 Vocation Adjustments 15.25 (base power, remoção dos modos) — hoje: divergente (modos ainda no Canary main); fidelidade F2; esforço G

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- OR-029 haste(level,1.3) {"level": 100} → 259  ([WIKI] Formulae#Haste)
- OR-030 haste(level,1.7) {"level": 100} → 327  ([WIKI] Formulae#Strong Haste)
- OR-034 magic_shield(level,mlvl) {"level": 200, "mlvl": 90} → 2450  ([WIKI] Formulae#Magic Shield)
- OR-035 magic_shield(level,mlvl,enhanced) {"level": 1000, "mlvl": 120, "enhanced": true} → 9960  ([WIKI] Formulae#Magic Shield)

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M28 como 'completo' (ou 'parcial' com motivo).
```

## M29 — Criaturas e hunts reais

```
# M29 — Criaturas e hunts reais

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: Atributos, ataques/magias, IA, spawns reais.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-04.02 Ataques e magias de criaturas (melee, waves, beams, campos, chance/intervalo) — hoje: parcial (só melee); fidelidade F1; esforço G
- SYS-08.02 Movimento do jogador (velocidade, diagonal, walk delay) — hoje: parcial (lobby andável); fidelidade F1; esforço M
- SYS-04.03 IA: alvo, distância, fuga (runAwayHealth), troca de alvo, static attack — hoje: parcial (engine.js); fidelidade F1; esforço G
- SYS-04.04 Pathfinding e movimento de criaturas — hoje: parcial (src/map/path.mjs); fidelidade F1; esforço M
- SYS-08.01 Mapa (tiles, andares, LOS, áreas de proteção) — hoje: divergente (salas 2D sem andares); fidelidade F2; esforço XG
- SYS-04.05 Spawn e respawn (tempo, raio, bloqueio por jogador) — hoje: divergente (salas que recomeçam); fidelidade F2; esforço M
- SYS-08.03 Hunts/spawns como áreas reais — hoje: divergente (hunts.js abstratas); fidelidade F2; esforço G
- SYS-04.07 Rare/elite spawns e mini bosses — hoje: divergente (mini boss é regra própria [REGRA DO JOGO]); fidelidade F2; esforço P
- SYS-04.06 Influenced, fiendish e forja nas criaturas — hoje: completo (src/engine/influence.js); fidelidade F1; esforço P

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- OR-058 canary_monster_melee_max(skill,attack) {"skill": 60, "attack": 80} → 280  ([CANARY] monsters.cpp)
- OR-028 speed(level) {"level": 1} → 110  ([WIKI] Formulae#Speed)

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M29 como 'completo' (ou 'parcial' com motivo).
```

## M30 — Itens e equipamento

```
# M30 — Itens e equipamento

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: Itens reais, peso, decay/cargas, poções, imbuements.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-05.04 Containers (capacidade, aninhamento, peso) — hoje: parcial (M21.3); fidelidade F1; esforço M
- SYS-05.05 Peso e capacidade — hoje: ausente; fidelidade F1; esforço P
- SYS-05.08 Decay e duração de itens — hoje: ausente; fidelidade F1; esforço M
- SYS-05.09 Cargas (charges) de anéis, amuletos e itens — hoje: ausente; fidelidade F1; esforço P
- SYS-05.06 Imbuements (tipos, níveis, duração, custos, shrine) — hoje: ausente; fidelidade F1; esforço G
- SYS-05.13 Concoctions e boosts consumíveis — hoje: ausente; fidelidade F1; esforço P

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- nenhum numérico; escreva testes a partir das tabelas das fichas e dos .txt da wiki

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M30 como 'completo' (ou 'parcial' com motivo).
```

## M31 — Loot e economia offline

```
# M31 — Loot e economia offline

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: Loot da wiki, quick loot, NPCs, depot/banco, analisadores.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-06.01 Tabelas de loot e raridade — hoje: divergente (loot genérico (M22.4)); fidelidade F1; esforço M
- SYS-06.02 Quick loot, loot containers e filtros — hoje: parcial (M23.3 blacklist); fidelidade F1; esforço P
- SYS-06.03 NPC trade (compra/venda, preços) — hoje: parcial (shop.js); fidelidade F1; esforço M
- SYS-06.05 Depot, inbox, stash, mailbox — hoje: ausente; fidelidade F1; esforço M
- SYS-06.06 Banco (saldo, transferências) e moedas — hoje: ausente; fidelidade F1; esforço P
- SYS-06.10 Fontes e sumidouros de gold (modelo econômico) — hoje: ausente; fidelidade F2; esforço M
- SYS-07.09 Hunt Analyser, Loot/Supply/Impact Analysers — hoje: parcial (game.js); fidelidade F1; esforço P

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- nenhum numérico; escreva testes a partir das tabelas das fichas e dos .txt da wiki

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M31 como 'completo' (ou 'parcial' com motivo).
```

## M32 — Sistemas de caça

```
# M32 — Sistemas de caça

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: Bestiary, charms, prey, task board, boosted, server save lógico, bosstiary.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-07.01 Bestiary (kills, estágios, dificuldade) — hoje: ausente; fidelidade F1; esforço M
- SYS-07.02 Charms e charm points — hoje: ausente; fidelidade F1; esforço M
- SYS-07.04 Prey (slots, bônus, reroll, wildcards) — hoje: ausente; fidelidade F1; esforço M
- SYS-07.05 Hunting tasks, weekly tasks e task board — hoje: ausente; fidelidade F1; esforço M
- SYS-07.06 Bounty — hoje: ausente; fidelidade F2; esforço M
- SYS-07.07 Boosted creature e boosted boss — hoje: ausente; fidelidade F1; esforço P
- SYS-10.06 Server save e rotinas diárias — hoje: ausente; fidelidade F2; esforço P

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- OR-036 prey(tipo,valor) {"tipo": "dmg", "valor": 1} → 7  ([WIKI] Formulae#Prey System)
- OR-037 prey(tipo,valor) {"tipo": "dmg", "valor": 10} → 25  ([WIKI] Formulae#Prey System)
- OR-038 prey(tipo,valor) {"tipo": "red", "valor": 10} → 30  ([WIKI] Formulae#Prey System)
- OR-039 prey(tipo,valor) {"tipo": "xp", "valor": 10} → 40  ([WIKI] Formulae#Prey System)
- OR-040 prey(tipo,valor) {"tipo": "loot", "valor": 10} → 40  ([WIKI] Formulae#Prey System)

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M32 como 'completo' (ou 'parcial' com motivo).
```

## M33 — Progressão de longo prazo

```
# M33 — Progressão de longo prazo

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: Wheel, gems, proficiency, treino, bosses, soulpit, animus, hazard.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-01.12 Wheel of Destiny (pontos, slices, gems, revelações) — hoje: ausente; fidelidade F1; esforço XG
- SYS-05.14 Proteções de equipamento (gems, sets, upgrades de classe) — hoje: ausente; fidelidade F1; esforço M
- SYS-01.14 Weapon proficiency — hoje: parcial (combat.js (gancho sem dados)); fidelidade F1; esforço G
- SYS-01.09 Offline training e exercise weapons — hoje: divergente (offline.js (offline genérico)); fidelidade F2; esforço M
- SYS-09.03 Bosses (mecânicas, cooldown, lever/encounters) — hoje: parcial (bosses.js); fidelidade F1; esforço G
- SYS-06.11 Reward chest e loot de bosses — hoje: ausente; fidelidade F1; esforço M
- SYS-07.03 Bosstiary e boss points — hoje: ausente; fidelidade F1; esforço M
- SYS-07.08 Soulpit e soul cores — hoje: ausente; fidelidade F1; esforço M
- SYS-01.15 Animus mastery — hoje: ausente; fidelidade F1; esforço M
- SYS-04.09 Hazard (hazard_primal, níveis de perigo) — hoje: ausente; fidelidade F1; esforço M

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- OR-043 bosstiary_bonus(pontos) {"pontos": 0} → 25  ([WIKI] Formulae#Bosstiary)
- OR-044 bosstiary_bonus(pontos) {"pontos": 100} → 35  ([WIKI] Formulae#Bosstiary)
- OR-045 bosstiary_bonus(pontos) {"pontos": 1000} → 87  ([WIKI] Formulae#Bosstiary)
- OR-046 bosstiary_bonus(pontos) {"pontos": 1250} → 100  ([WIKI] Formulae#Bosstiary)
- OR-047 bosstiary_bonus(pontos) {"pontos": 5000} → 134  ([WIKI] Formulae#Bosstiary)

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M33 como 'completo' (ou 'parcial' com motivo).
```

## M34 — Monk, mundo e conteúdo

```
# M34 — Monk, mundo e conteúdo

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: Monk, summons/campos, cidades/viagens, quests, achievements, eventos, raids, casas.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-03.09 Magias de monk e vocação nova — hoje: ausente; fidelidade F1; esforço G
- SYS-03.07 Summons e familiars — hoje: ausente; fidelidade F1; esforço M
- SYS-03.08 Campos (fire/energy/poison field, magic wall) — hoje: ausente; fidelidade F1; esforço M
- SYS-08.04 Cidades, templos e residência — hoje: ausente (lobby); fidelidade F2; esforço M
- SYS-08.05 Viagens (barco, carpet, teleports, Adventurer's Stone) — hoje: ausente; fidelidade F2; esforço M
- SYS-08.06 Zonas (zones), áreas especiais e no-logout — hoje: ausente; fidelidade F1; esforço P
- SYS-08.07 Ciclo dia/noite e luz — hoje: ausente; fidelidade F1; esforço P
- SYS-09.01 Quests e missões (storage, progressão) — hoje: ausente; fidelidade F2; esforço XG
- SYS-09.02 Achievements, títulos e badges — hoje: ausente; fidelidade F1; esforço M
- SYS-09.04 Daily reward e reward streak — hoje: ausente; fidelidade F1; esforço P
- SYS-09.05 Eventos mundiais e calendário (double XP, aniversário, rapid respawn) — hoje: ausente; fidelidade F2; esforço M
- SYS-09.06 World changes — hoje: ausente; fidelidade F2; esforço M
- SYS-09.08 Tutorial e onboarding (Dawnport) — hoje: parcial (kit inicial M16.1); fidelidade F2; esforço P
- SYS-04.08 Raids e invasões — hoje: ausente; fidelidade F2; esforço M
- SYS-06.08 Casas: aluguel, leilão, decoração — hoje: ausente; fidelidade F3; esforço G
- SYS-06.09 Hirelings — hoje: ausente; fidelidade F1; esforço M

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- nenhum numérico; escreva testes a partir das tabelas das fichas e dos .txt da wiki

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M34 como 'completo' (ou 'parcial' com motivo).
```

## M35 — Interface do cliente

```
# M35 — Interface do cliente

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: Paridade de UI e Cyclopedia.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-11.01 Janelas, sidebars e layout do cliente — hoje: parcial (layout.js, game.js); fidelidade F1; esforço M
- SYS-11.02 Battle list, alvo e seguir — hoje: parcial (game.js); fidelidade F1; esforço P
- SYS-11.03 Hotkeys / action bars — hoje: parcial (hotbar.js); fidelidade F1; esforço M
- SYS-11.04 Textos flutuantes, efeitos e mensagens — hoje: parcial (M24.2); fidelidade F1; esforço P
- SYS-11.05 Minimapa e marcadores — hoje: ausente; fidelidade F1; esforço M
- SYS-11.06 Tooltips, inspeção e Look — hoje: parcial (M23.4); fidelidade F1; esforço P
- SYS-11.07 Opções do cliente e acessibilidade — hoje: parcial (prefs.js); fidelidade F1; esforço P
- SYS-09.07 Cyclopedia (personagem, itens, criaturas, mapa) — hoje: ausente; fidelidade F1; esforço M
- SYS-08.08 Outfits, addons e mounts (bônus de stats quando há) — hoje: ausente; fidelidade F4; esforço M
- SYS-11.08 Sons e música — hoje: ausente; fidelidade F4; esforço M

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- nenhum numérico; escreva testes a partir das tabelas das fichas e dos .txt da wiki

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M35 como 'completo' (ou 'parcial' com motivo).
```

## M36 — Online

```
# M36 — Online

Contexto: idle-v1 (Hokz/idle-v1), JS vanilla/ES modules, motor puro determinístico step(state, dt), RNG com seed, dados em src/data/*.js, saves versionados com migração. Objetivo do projeto: fidelidade ao Tibia global 15.40.bc14e9 (Winter Update 2026). Não adaptar regra do Tibia por conveniência; adaptação ao idle só quando a ficha marcar [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR].

Referência obrigatória (no repo):
- docs/ref/tibia/RELATORIO_SISTEMAS.md — fichas SYS-xx.yy (regras, fórmulas, dados, testes, lacunas)
- docs/ref/tibia/oraculos_testes.json — casos numéricos; docs/ref/tibia/tools/formulas_referencia.py — implementação de referência
- docs/ref/tibia/dados/ — catálogos (criaturas, loot, magias, armas, preços, vocações, imbuements, charms, config do Canary)
- docs/ref/tibia/fontes/wiki_txt/ — texto completo das páginas da TibiaWiki citadas nas fichas
- docs/ref/tibia/lacunas_e_conflitos.md — decisões já tomadas sobre conflitos entre fontes

Objetivo do milestone: Servidor autoritativo e sistemas multijogador.

Sistemas (leia a ficha inteira de cada um antes de codar):
- SYS-12.03 Arquitetura online (servidor autoritativo, validação) — hoje: parcial (src/server/local.js, net/transport.js); fidelidade F3; esforço XG
- SYS-10.01 Contas, personagens e mundos — hoje: parcial (capabilities.js, save.js); fidelidade F3; esforço G
- SYS-10.07 Persistência e saves (KV, storages, migrações) — hoje: parcial (src/save/save.js); fidelidade F1; esforço M
- SYS-10.02 Party e XP compartilhada — hoje: ausente; fidelidade F3; esforço M
- SYS-10.03 Guilds e guild war — hoje: ausente; fidelidade F3; esforço G
- SYS-10.04 Chat, canais, VIP list — hoje: ausente; fidelidade F3; esforço M
- SYS-10.05 Trade entre jogadores — hoje: ausente; fidelidade F3; esforço M
- SYS-10.08 Anti-bot, banimentos, regras e moderação — hoje: ausente; fidelidade F3; esforço G
- SYS-10.09 Highscores e estatísticas — hoje: ausente; fidelidade F3; esforço P
- SYS-02.09 PvP: skulls, PZ lock, frags, war, tipos de mundo — hoje: ausente; fidelidade F3; esforço XG
- SYS-06.04 Market (ofertas, taxas, histórico) — hoje: ausente; fidelidade F3; esforço G
- SYS-06.07 Tibia Coins e Store — hoje: ausente; fidelidade F4; esforço G
- SYS-01.16 Premium, loyalty e VIP (efeitos de jogo) — hoje: ausente (flags *_TEST); fidelidade F3; esforço P
- SYS-12.07 Telemetria e métricas de balanceamento — hoje: ausente; fidelidade F2; esforço M

Regras de execução:
1. Um PR por sistema (ou por par de sistemas muito acoplados), na ordem da lista.
2. Para cada sistema: (a) leia a ficha e os .txt citados em Evidências; (b) escreva primeiro os testes: um por regra da seção 2 da ficha e um por oráculo listado; (c) implemente no motor puro, sem Math.random/Date; (d) dados vêm de docs/ref via importador (tools/import-*.mjs), nunca digitados em src/data.
3. Toda constante nova leva comentário com a etiqueta e a fonte: // [WIKI Página] ou // [CANARY arquivo].
4. Onde a ficha tiver [DESCONHECIDO] ou lacuna aberta: implemente atrás de uma constante em src/data/balance.js com o valor provisório indicado na ficha/lacunas, marque [INFERIDO] no comentário e registre no BACKLOG.md.
5. Mudou formato de save: incremente a versão e escreva a migração com teste.
6. Não mexer em sistemas fora da lista, exceto o mínimo para compilar; registre no BACKLOG o que ficou faltando.

Oráculos deste milestone (devem virar testes e passar):
- OR-056 shared_xp(base,vocacoes,membros,stamina) {"base": 6000, "vocacoes": 3, "membros": 3, "stamina": 1.5} → 5100.0  ([WIKI] Party (bônus 70% pós-15.25))

Critérios de aceite:
- npm test passa, incluindo os oráculos acima;
- cada regra da seção 2 das fichas tem teste;
- tools/progress-report.mjs roda sem erro e o relatório antes/depois vai na descrição do PR;
- BACKLOG.md atualizado com o que ficou fora e por quê;
- matriz docs/ref/tibia/matriz_cobertura.csv: marque os sistemas do M36 como 'completo' (ou 'parcial' com motivo).
```
