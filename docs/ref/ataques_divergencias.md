# Ataques das criaturas: Canary x TibiaWiki

Gerado por `tools/import-canary-monsters.mjs` (M23.1) a partir do Canary main 666a60f6. O jogo usa os
ataques do Canary (`src/data/monster-attacks.js`); a coluna do wiki vem de `docs/ref/tibia_creatures.json`.
Só "melee" e "combat" com dano viram ataques; o resto fica listado como não importado.

| Criatura | Canary (min-max) | TibiaWiki | Divergências |
|---|---|---|---|
| Rat | melee 0-8 | melee 0-8 |  |
| Cave Rat | melee 0-10 | melee 0-10 |  |
| Snake | melee 0-8 | melee 0-8 | não importado: melee: condição CONDITION_POISON (não importada) |
| Wolf | melee 0-20 | melee 0-17 | melee wiki 0-17, Canary 0-20 |
| Winter Wolf | melee 0-20 | melee 0-20 |  |
| Wasp | melee 0-20 | melee 0-20 | não importado: melee: condição CONDITION_POISON (não importada) |
| Bug | melee 0-23 | melee 0-23 |  |
| Troll | melee 0-15 | melee 0-15 |  |
| Swamp Troll | melee 0-13 | melee 0-13 | não importado: melee: condição CONDITION_POISON (não importada) |
| Spider | melee 0-9 | melee 0-9 |  |
| Tarantula | melee 0-90 | melee 0-90; Terra Strike Poisons you for 1 hp per turn earth | não importado: melee: condição CONDITION_POISON (não importada), combat COMBAT_EARTHDAMAGE |
| Skeleton | melee 0-20; lifedrain 7-13 | melee 0-17; Life Drain 7-13 life drain | melee wiki 0-17, Canary 0-20 |
| Ghoul | melee 0-70; lifedrain 15-27 | melee 0-70; Life Drain 15-27 life drain |  |
| Orc | melee 0-35 | melee 0-35 |  |
| Orc Spearman | melee 0-25; physical 0-30 | melee 0-25; Throws Spears 0-30 physical |  |
| Orc Warrior | melee 0-60 | melee 0-60 |  |
| Minotaur | melee 0-45 | melee 0-45 |  |
| Minotaur Archer | melee 0-25; physical 0-80 | melee 0-25; Shoots bolts 0-80 physical |  |
| Minotaur Guard | melee 0-100 | melee 0-100 |  |
| Rotworm | melee 0-40 | melee 0-40 |  |
| Carrion Worm | melee 0-45 | melee 0-45 |  |
| Cyclops | melee 0-105 | melee 0-105 |  |
| Cyclops Drone | melee 0-105; physical 0-80 | melee 0-110?; Boulder throw 0-80? physical | melee wiki 0-110?, Canary 0-105 |
| Dragon Hatchling | melee 0-55; fire 60-90; fire 30-55 | melee 0-55; Fire Wave 60-90 fire; Fire Ball 30-55 fire |  |
| Dragon | melee 0-120; fire 60-140; fire 100-170 | melee 0-120; Fire Wave 100-170 fire; Great Fireball 60-140 fire |  |
| Dragon Lord | melee 0-230; fire 100-220; fire 150-270 | melee 0-230; Great Fireball 100-200 fire; Fire Wave 150-230 fire | não importado: firefield |
| Poison Spider | melee 0-20 | melee 0-20 | não importado: melee: condição CONDITION_POISON (não importada) |
| Giant Spider | melee 0-300; earth 40-70 | melee 0-300; Earth Strike 40-70 earth | não importado: melee: condição CONDITION_POISON (não importada), poisonfield |
| Diabolic Imp | melee 0-240; fire 100-240; fire 300-430 | melee 0-240; Plus Shaped Fireball 100-240 fire; Great Fire Explosion 300-430? fire; Invisibility lasts in 1 second invisible; Strong Haste lasts 2 seconds haste; slow Self-Healing 650-800 healing | não importado: melee: condição CONDITION_POISON (não importada), diabolic imp skill reducer |
| Demon | melee 0-500; manadrain 0-120; fire 150-250; lifedrain 300-480; energy 210-300 | melee 0-500; Great Fireball 150-250 fire; Energy Beam 300-480 life drain; Close-range Energy Strike 210-300 energy; Mana Drain 30-120 mana drain | não importado: firefield, speed |
