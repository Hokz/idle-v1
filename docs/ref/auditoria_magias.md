# Auditoria das magias do idle-v1 vs. TibiaWiki (Tibia global)

Referência: `tibia_spells_wiki.json` (218 magias, TibiaWiki, coletado 2026-12-09). Repo: `src/data/spells.js` (60 magias, fonte Canary f6b81a8, anterior às Vocation Adjustments de junho/2026).

## 1. Divergências de dados (corrigir)

| Magia | Campo | idle-v1 (Canary) | Tibia global (wiki) |
|---|---|---|---|
| Bruise Bane | cooldown do grupo | 1s | 2s |
| Wound Cleansing | mana | 60 | 40 |
| Wound Cleansing | cooldown do grupo | 1s | 2s |
| Intense Wound Cleansing | mana | 300 | 200 |
| Intense Wound Cleansing | cooldown | 600s | 120s |
| Intense Wound Cleansing | cooldown do grupo | 1s | 2s |
| Lesser Front Sweep | premium | sim | não |
| Groundshaker | mana | 160 | 200 |
| Berserk | mana | 115 | 125 |
| Fierce Berserk | mana | 340 | 360 |
| Lesser Ethereal Spear | cooldown | 2s | 8s |
| Lesser Ethereal Spear | premium | sim | não |
| Ethereal Spear | premium | sim | não |
| Apprentice's Strike | level | 8 | 6 |
| Energy Strike | premium | sim | não |
| Flame Strike | level | 14 | 8 |
| Flame Strike | premium | sim | não |
| Ice Strike | level | 15 | 8 |
| Ice Strike | premium | sim | não |
| Death Strike | premium | sim | não |
| Physical Strike | premium | sim | não |
| Fire Wave | premium | sim | não |
| Terra Wave | premium | sim | não |
| Strong Ice Wave | premium | não | sim |
| Great Death Beam | cooldown | 10s | 6s |
| Great Death Beam | premium | não | sim |

## 2. Base power oficial (2026) das magias que o idle já tem

| Magia | Base power | Mudança em 2026 |
|---|---|---|
| Bruise Bane | 15 | — |
| Wound Cleansing | 70 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 reduced base power from 150 to 70, and introduced a group cooldown of 2 seconds instead of 1. |
| Intense Wound Cleansing | 500 | — |
| Magic Patch | — (wiki sem valor) | — |
| Light Healing | 40 | — |
| Intense Healing | 120 | — |
| Divine Healing | 250 | — |
| Salvation | 500 | — |
| Ultimate Healing | 250 | — |
| Lesser Front Sweep | 14 | — |
| Brutal Strike | 39 | — |
| Whirlwind Throw | 32 | — |
| Groundshaker | 32 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the mana cost from 160 to 200. |
| Berserk | 44 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the mana cost from 115 to 125. |
| Front Sweep | 80 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 raised basepower from 72 to 80. |
| Fierce Berserk | 92 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the mana cost from 340 to 360. |
| Annihilation | 125 | — |
| Lesser Ethereal Spear | 9 | — |
| Ethereal Spear | 25 | — |
| Divine Missile | 60 | — |
| Divine Caldera | 150 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the base power from 140 to 160.; As announced on July 7, 2026, the Vocation Adjustments Update 2026, decreased the base power from 160 to 150 |
| Ethereal Barrage | — (wiki sem valor) | — |
| Divine Barrage | 130 | — |
| Strong Ethereal Spear | 38 | — |
| Buzz | 15 | — |
| Scorch | 10 | — |
| Chill Out | 10 | — |
| Mud Attack | 15 | — |
| Apprentice's Strike | 15 | — |
| Energy Strike | 45 | — |
| Terra Strike | 45 | — |
| Flame Strike | 45 | — |
| Ice Strike | 45 | — |
| Death Strike | 45 | — |
| Physical Strike | 50 | — |
| Fire Wave | 40 | — |
| Ice Wave | 35 | — |
| Energy Beam | 60 | — |
| Great Energy Beam | 155 | As announced on July 7, 2026, the patch reduced the base damage from 170 to 155. |
| Energy Wave | 150 | — |
| Great Fire Wave | 100 | — |
| Terra Wave | 120 | — |
| Strong Ice Wave | 150 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 reduced the cooldown from 8 seconds to 4 seconds and increased the spell's size. |
| Lightning | 110 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the base power from 70 to 110, increased the range from 5 to 7, and added chaining to 2 additional targets. |
| Rage of the Skies | 200 | — |
| Wrath of Nature | 175 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the base power from 150 to 175 and made the damage more consistent. |
| Hell's Core | 250 | — |
| Eternal Winter | 200 | — |
| Great Death Beam | 155 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 changed this from a Wheel of Destiny spell for level 300 into a regular spell available from level 66.; As announced on July 7, 2026, the patch reduced the base damage from 170 to 155. |
| Strong Flame Strike | 125 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the base power from 90 to 125 and the range from 3 to 7. |
| Strong Terra Strike | 115 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the base power from 90 to 115 and the range from 3 to 7. |
| Strong Energy Strike | 125 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the base power from 90 to 125 and the range from 3 to 7. |
| Strong Ice Strike | 115 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the base power from 90 to 115 and the range from 3 to 7. |
| Forked Thorns | 97 | As announced on July 7, 2026, the patch reduced the base damage from 105 to 97. |
| Forked Glacier | 90 | As announced on July 7, 2026, the patch reduced the base damage from 97 to 90. |
| Ultimate Flame Strike | 210 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the base power from 150 to 210 and the range from 3 to 7. |
| Ultimate Terra Strike | 195 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the base power from 150 to 195 and the range from 3 to 7. |
| Ultimate Energy Strike | 210 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the base power from 150 to 210 and the range from 3 to 7. |
| Ultimate Ice Strike | 195 | As announced on June 16, 2026, the Vocation Adjustments Update 2026 increased the base power from 150 to 195 and the range from 3 to 7. |
| Death Echo | 75 | — |

## 3. Magias instantâneas de ataque/cura do wiki que o idle ainda não tem (25)

Só para planejamento (não implementar no M21).

| Magia | Vocações | Level | Grupo | Base power |
|---|---|---|---|---|
| Cure Bleeding | knight, druid | 45 | Healing | — |
| Cure Burning | druid | 30 | Healing | — |
| Cure Curse | paladin | 80 | Healing | — |
| Cure Electrification | druid | 22 | Healing | — |
| Cure Poison | knight, paladin, sorcerer, druid, monk | 10 | Healing | — |
| Curse | sorcerer | 75 | Attack | 120 |
| Divine Grenade | paladin | 300 | Attack | 190 |
| Electrify | sorcerer | 34 | Attack | 120 |
| Envenom | druid | 50 | Attack | 350 |
| Executioner's Throw | knight | 300 | Attack | 60 |
| Fair Wound Cleansing | knight | 300 | Healing | 225 |
| Gift of Life | knight, paladin, sorcerer, druid, monk | 300 | Healing | — |
| Heal Friend | druid | 18 | Healing | 260 |
| Holy Flash | paladin | 70 | Attack | 200 |
| Ice Burst | druid | 300 | Attack + Bursts of Nature | 115 |
| Ignite | sorcerer | 26 | Attack | 120 |
| Inflict Wound | knight, monk | 40 | Attack | 90 |
| Intense Recovery | knight, paladin | 100 | Healing | — |
| Mass Healing | druid | 36 | Healing | 200 |
| Nature's Embrace | druid | 275 | Healing | 2000 |
| Recovery | knight, paladin | 50 | Healing | — |
| Restoration | sorcerer, druid | 300 | Healing | 375 |
| Shield Bash | knight | 18 | Attack | 55 |
| Shield Slam | knight | 30 | Attack | 52 |
| Terra Burst | druid | 300 | Attack + Bursts of Nature | 115 |
