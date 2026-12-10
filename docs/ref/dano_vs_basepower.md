# Dano médio das magias vs. base power (M21.5)

Gerado por `node tools/audit-spells.mjs --report`. Não corrige nada: serve para decidir depois se as fórmulas do Canary devem mudar.

Fórmulas: TibiaWiki (Infobox Spell, coletado 2026-12-09); fórmulas de dano: Canary (Hokz/canary f6b81a8), data/scripts/spells/. Base power: TibiaWiki (docs/ref/tibia_spells_wiki.json).

Personagem de referência: level 100; magic level 80 (sorcerer, druid), 20 (paladin), 10 (knight); skill da arma 90; ataque da arma 45. Multiplicadores de dano/cura de Ferramentas de Dev = 1.

Razão = dano (ou cura) médio / base power. ⚠ = mais de 20% acima ou abaixo da mediana da vocação no mesmo grupo (ataque ou cura).

## Knight

| Magia | Grupo | Base power | Mín | Máx | Médio | Razão | vs. mediana |
|---|---|---|---|---|---|---|---|
| Bruise Bane | cura | 15 | 38 | 43 | 40 | 2,70 | +2% |
| Wound Cleansing | cura | 70 | 85 | 151 | 118 | 1,68 | -36% ⚠ |
| Intense Wound Cleansing | cura | 500 | 1158 | 1484 | 1321 | 2,64 | 0% |
| Lesser Front Sweep | ataque | 14 | 119 | 216 | 167 | 11,94 | +151% ⚠ |
| Brutal Strike | ataque | 39 | 134 | 244 | 189 | 4,86 | +2% |
| Whirlwind Throw | ataque | 32 | 83 | 198 | 141 | 4,40 | -7% |
| Groundshaker | ataque | 32 | 112 | 216 | 164 | 5,12 | +8% |
| Berserk | ataque | 44 | 96 | 245 | 171 | 3,88 | -18% |
| Front Sweep | ataque | 80 | 234 | 428 | 331 | 4,14 | -13% |
| Fierce Berserk | ataque | 92 | 240 | 616 | 428 | 4,65 | -2% |
| Annihilation | ataque | 125 | 924 | 1106 | 1015 | 8,12 | +71% ⚠ |

## Paladin

| Magia | Grupo | Base power | Mín | Máx | Médio | Razão | vs. mediana |
|---|---|---|---|---|---|---|---|
| Magic Patch | cura | — | 11 | 20 | 16 | — | sem base power |
| Light Healing | cura | 40 | 56 | 67 | 61 | 1,54 | +36% ⚠ |
| Intense Healing | cura | 120 | 104 | 167 | 135 | 1,13 | +0% |
| Divine Healing | cura | 250 | 208 | 355 | 282 | 1,13 | -0% |
| Salvation | cura | 500 | 414 | 676 | 545 | 1,09 | -3% |
| Lesser Ethereal Spear | ataque | 9 | 53 | 119 | 86 | 9,56 | +265% ⚠ |
| Ethereal Spear | ataque | 25 | 58 | 135 | 97 | 3,87 | +48% ⚠ |
| Divine Missile | ataque | 60 | 67 | 98 | 82 | 1,37 | -48% ⚠ |
| Divine Caldera | ataque | 150 | 106 | 148 | 127 | 0,85 | -68% ⚠ |
| Ethereal Barrage | ataque | — | 164 | 200 | 182 | — | sem base power |
| Divine Barrage | ataque | 130 | 94 | 132 | 113 | 0,87 | -67% ⚠ |
| Strong Ethereal Spear | ataque | 38 | 441 | 627 | 534 | 14,05 | +436% ⚠ |

## Sorcerer

| Magia | Grupo | Base power | Mín | Máx | Médio | Razão | vs. mediana |
|---|---|---|---|---|---|---|---|
| Magic Patch | cura | — | 21 | 35 | 28 | — | sem base power |
| Light Healing | cura | 40 | 140 | 175 | 157 | 3,93 | +12% |
| Intense Healing | cura | 120 | 295 | 502 | 398 | 3,32 | -5% |
| Ultimate Healing | cura | 250 | 606 | 1142 | 874 | 3,50 | 0% |
| Buzz | ataque | 15 | 55 | 81 | 68 | 4,53 | +17% |
| Scorch | ataque | 10 | 46 | 72 | 59 | 5,90 | +52% ⚠ |
| Apprentice's Strike | ataque | 15 | 55 | 81 | 68 | 4,53 | +17% |
| Energy Strike | ataque | 45 | 140 | 209 | 175 | 3,88 | 0% |
| Terra Strike | ataque | 45 | 140 | 209 | 175 | 3,88 | 0% |
| Flame Strike | ataque | 45 | 140 | 209 | 175 | 3,88 | 0% |
| Ice Strike | ataque | 45 | 140 | 209 | 175 | 3,88 | 0% |
| Death Strike | ataque | 45 | 140 | 209 | 175 | 3,88 | 0% |
| Fire Wave | ataque | 40 | 124 | 192 | 158 | 3,95 | +2% |
| Energy Beam | ataque | 60 | 175 | 279 | 227 | 3,78 | -3% |
| Great Energy Beam | ataque | 155 | 312 | 530 | 421 | 2,72 | -30% ⚠ |
| Energy Wave | ataque | 150 | 380 | 740 | 560 | 3,73 | -4% |
| Great Fire Wave | ataque | 100 | 260 | 400 | 330 | 3,30 | -15% |
| Lightning | ataque | 110 | 319 | 477 | 398 | 3,62 | -7% |
| Rage of the Skies | ataque | 200 | 580 | 1140 | 860 | 4,30 | +11% |
| Hell's Core | ataque | 250 | 820 | 1140 | 980 | 3,92 | +1% |
| Great Death Beam | ataque | 155 | 421 | 677 | 549 | 3,54 | -9% |
| Strong Flame Strike | ataque | 125 | 354 | 547 | 451 | 3,60 | -7% |
| Strong Energy Strike | ataque | 125 | 354 | 547 | 451 | 3,60 | -7% |
| Ultimate Flame Strike | ataque | 210 | 573 | 913 | 743 | 3,54 | -9% |
| Ultimate Energy Strike | ataque | 210 | 573 | 913 | 743 | 3,54 | -9% |
| Death Echo | ataque | 75 | 260 | 412 | 336 | 4,48 | +15% |

## Druid

| Magia | Grupo | Base power | Mín | Máx | Médio | Razão | vs. mediana |
|---|---|---|---|---|---|---|---|
| Magic Patch | cura | — | 21 | 35 | 28 | — | sem base power |
| Light Healing | cura | 40 | 140 | 175 | 157 | 3,93 | +12% |
| Intense Healing | cura | 120 | 295 | 502 | 398 | 3,32 | -5% |
| Ultimate Healing | cura | 250 | 606 | 1142 | 874 | 3,50 | 0% |
| Chill Out | ataque | 10 | 46 | 72 | 59 | 5,90 | +52% ⚠ |
| Mud Attack | ataque | 15 | 55 | 81 | 68 | 4,53 | +17% |
| Apprentice's Strike | ataque | 15 | 55 | 81 | 68 | 4,53 | +17% |
| Energy Strike | ataque | 45 | 140 | 209 | 175 | 3,88 | 0% |
| Terra Strike | ataque | 45 | 140 | 209 | 175 | 3,88 | 0% |
| Flame Strike | ataque | 45 | 140 | 209 | 175 | 3,88 | 0% |
| Ice Strike | ataque | 45 | 140 | 209 | 175 | 3,88 | 0% |
| Physical Strike | ataque | 50 | 140 | 209 | 175 | 3,49 | -10% |
| Ice Wave | ataque | 35 | 89 | 192 | 140 | 4,01 | +3% |
| Terra Wave | ataque | 120 | 300 | 580 | 440 | 3,67 | -6% |
| Strong Ice Wave | ataque | 150 | 375 | 632 | 503 | 3,36 | -14% |
| Wrath of Nature | ataque | 175 | 484 | 956 | 720 | 4,11 | +6% |
| Eternal Winter | ataque | 200 | 500 | 980 | 740 | 3,70 | -5% |
| Strong Terra Strike | ataque | 115 | 328 | 504 | 416 | 3,62 | -7% |
| Strong Ice Strike | ataque | 115 | 328 | 504 | 416 | 3,62 | -7% |
| Forked Thorns | ataque | 97 | 332 | 532 | 432 | 4,45 | +15% |
| Forked Glacier | ataque | 90 | 308 | 492 | 400 | 4,44 | +14% |
| Ultimate Terra Strike | ataque | 195 | 534 | 852 | 693 | 3,55 | -9% |
| Ultimate Ice Strike | ataque | 195 | 534 | 852 | 693 | 3,55 | -9% |

## Marcadas

- Wound Cleansing (knight, cura): razão 1,68, -36% da mediana 2,64
- Lesser Front Sweep (knight, ataque): razão 11,94, +151% da mediana 4,75
- Annihilation (knight, ataque): razão 8,12, +71% da mediana 4,75
- Light Healing (paladin, cura): razão 1,54, +36% da mediana 1,13
- Lesser Ethereal Spear (paladin, ataque): razão 9,56, +265% da mediana 2,62
- Ethereal Spear (paladin, ataque): razão 3,87, +48% da mediana 2,62
- Divine Missile (paladin, ataque): razão 1,37, -48% da mediana 2,62
- Divine Caldera (paladin, ataque): razão 0,85, -68% da mediana 2,62
- Divine Barrage (paladin, ataque): razão 0,87, -67% da mediana 2,62
- Strong Ethereal Spear (paladin, ataque): razão 14,05, +436% da mediana 2,62
- Scorch (sorcerer, ataque): razão 5,90, +52% da mediana 3,88
- Great Energy Beam (sorcerer, ataque): razão 2,72, -30% da mediana 3,88
- Chill Out (druid, ataque): razão 5,90, +52% da mediana 3,88
