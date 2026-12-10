# Preços de venda a NPC do loot (fecha o precos_pendentes)

Fonte: TibiaWiki, campo `npcvalue` (o maior valor que um NPC paga), coletado 2026-12-09. 179 itens soltos pelas 30 criaturas atuais do idle-v1.

- `npc_sell_price` = gold que o jogador recebe ao vender ao NPC. Use isso como `value` do item.
- Quando `npcvalue` está vazio mas a lista de NPCs traz preço, foi usado o maior preço listado (origem marcada).
- 27 itens não são comprados por nenhum NPC no Tibia global (poções, munições, vários alimentos etc.). Ficam com `value: 0` e `sellable: false`; não invente preço.

| Item | Venda ao NPC (gold) | Origem | Valor de mercado (wiki) |
|---|---|---|---|
| Magic Plate Armor | 90000 | npcvalue | 90,000 - 150,000 |
| Mastermind Shield | 50000 | npcvalue | 50,000 - 85,000 |
| Demon Trophy | 40000 | npcvalue | 40,000 |
| Dragon Scale Mail | 40000 | npcvalue | 40,000 - 60,000 |
| Demonrage Sword | 36000 | npcvalue | 36,000 - 150,000 |
| Demon Shield | 30000 | npcvalue | 30,000 - 35,000 |
| Golden Legs | 30000 | npcvalue | 30,000 - 40,000 |
| Royal Helmet | 30000 | npcvalue | 30,000 - 35,000 |
| Giant Sword | 17000 | npcvalue | 17,000 - 20,000 |
| Dragon Slayer | 15000 | npcvalue | 15,000 - 25,000 |
| Magma Coat | 11000 | npcvalue | 11,000 - 40,000 |
| Dragon Lord Trophy | 10000 | npcvalue | 10,000-15,000 |
| Fire Axe | 8000 | npcvalue | 8,000 - 12,000 |
| Gold Ring | 8000 | npcvalue | 8,000 - 12,000 |
| Tower Shield | 8000 | npcvalue |  |
| Knight Armor | 5000 | npcvalue | 4,000 - 6,000 |
| Knight Legs | 5000 | npcvalue | 4,000 - 6,000 |
| Dragon Shield | 4000 | npcvalue | 4,000 - 6,000 |
| Dragon Trophy | 4000 | npcvalue | 4,000-10,000 |
| Fire Sword | 4000 | npcvalue | 4,000 - 8,000 |
| Dragonbone Staff | 3000 | npcvalue | 3,000 - 5,000 |
| Wand of Inferno | 3000 | npcvalue | 3,000 - 15,000 |
| Lesser Spiritualist Gem | 2500 | npcvalue | Negotiable |
| Lightning Headband | 2500 | npcvalue | 2,500 - 7,000 |
| Magma Monocle | 2500 | npcvalue | 2,500 - 7,000 |
| Platinum Amulet | 2500 | npcvalue | 2,500 - 4,000 |
| Dragon Hammer | 2000 | npcvalue | 2,000 - 4,000 |
| Guardian Shield | 2000 | npcvalue | 2,000 - 4,000 |
| Purple Tome | 2000 | npcvalue | 2,000 |
| Death Ring | 1000 | npcvalue | 1,000 - 4,000 |
| Demon Horn | 1000 | npcvalue | 1,000 - 10,000 |
| Demonic Essence | 1000 | npcvalue | 900 - 1,200 |
| Devil Helmet | 1000 | npcvalue | 1,000 - 2,500 |
| Golden Sickle | 1000 | npcvalue | Negotiable |
| Ice Rapier | 1000 | npcvalue | 1,000 - 5,000 |
| Necrotic Rod | 1000 | npcvalue | 1,000 - 5,000 |
| Red Gem | 1000 | npcvalue | 1,000 - 5,000 |
| Serpent Sword | 900 | npcvalue | 900 - 1,500 |
| Orb | 750 | npcvalue | 750 |
| Broadsword | 500 | npcvalue | 500 - 1,000 |
| Cyclops Trophy | 500 | npcvalue | 100 - 500 |
| Minotaur Trophy | 500 | npcvalue | 100 - 500 |
| Stone Skin Amulet | 500 | npcvalue | 25,000 |
| Strange Helmet | 500 | npcvalue | 500 - 1,000 |
| Two Handed Sword | 450 | npcvalue | 450 |
| Halberd | 400 | npcvalue | 400 |
| Plate Armor | 400 | npcvalue | 400 - 800 |
| Talon | 320 | npcvalue | 320 |
| Small Diamond | 300 | npcvalue | 300 - 600 |
| Steel Helmet | 293 | npcvalue | 293 - 580 |
| Double Axe | 260 | npcvalue | 260 - 400 |
| Dark Helmet | 250 | npcvalue | 250~580 |
| Golden Mug | 250 | npcvalue | 250 |
| Might Ring | 250 | npcvalue | 25,000 |
| Small Emerald | 250 | npcvalue | 250 - 500 |
| Small Ruby | 250 | npcvalue | 250 - 500 |
| Small Sapphire | 250 | npcvalue | 250 - 500 |
| Fire Mushroom | 200 | npcvalue | 200 |
| Red Dragon Leather | 200 | npcvalue | 300-2000 |
| Red Dragon Scale | 200 | npcvalue | 200 - 2,000 |
| Small Amethyst | 200 | npcvalue | 200 - 400 |
| Small Topaz | 200 | npcvalue | 200+ |
| Stealth Ring | 200 | npcvalue | 200 - 2,000 |
| Crossbow | 160 | npcvalue | 160 - 500 |
| Book (Gemmed) | 150 | npcvalue | Negotiable |
| Brass Armor | 150 | npcvalue | 150 - 450 |
| Orc Tooth | 150 | npcvalue | Negotiable |
| Scimitar | 150 | npcvalue | 150 |
| Plate Legs | 115 | npcvalue | 115 - 500 |
| Brown Piece of Cloth | 100 | npcvalue | 100 - 1200 |
| Club Ring | 100 | npcvalue | 100 - 500 |
| Dragon's Tail | 100 | npcvalue | Negotiable |
| Energy Ring | 100 | npcvalue | 100 - 2,000 |
| Green Dragon Leather | 100 | npcvalue | 100 |
| Green Dragon Scale | 100 | npcvalue | 100 - 200 |
| Green Mushroom | 100 | npcvalue | 100 |
| Platinum Coin | 100 | npcvalue | 100 |
| Ring of Healing | 100 | npcvalue | 600 - 1800 |
| Spider Silk | 100 | npcvalue | 4,000 - 13,000 |
| Time Ring | 100 | npcvalue | 500 - 2500 |
| Wolf Tooth Chain | 100 | npcvalue | 0 - 100 |
| Battle Shield | 95 | npcvalue | 95 |
| Life Crystal | 85 | npcvalue | 200 - 900 |
| Minotaur Leather | 80 | npcvalue | 80-500 |
| Skull Belt | 80 | npcvalue | Negotiable |
| Steel Shield | 80 | npcvalue |  |
| Tarantula Egg | 80 | npcvalue | Negotiable |
| Minotaur Horn | 75 | npcvalue | Negotiable |
| Scale Armor | 75 | npcvalue | 75 |
| Chain Armor | 70 | npcvalue | 70 - 200 |
| Wolf Paw | 70 | npcvalue | 70 - 250 |
| Viking Helmet | 66 | npcvalue | 66 |
| Ghoul Snack | 60 | npcvalue | Negotiable |
| Cyclops Toe | 55 | npcvalue | 55 |
| Longsword | 51 | npcvalue | 51 |
| Bronze Amulet | 50 | npcvalue | 50 |
| Copper Shield | 50 | npcvalue | ? |
| Life Ring | 50 | npcvalue | 50 - 900 |
| Piece of Warrior Armor | 50 | npcvalue | Negotiable |
| Poison Dagger | 50 | npcvalue | 50 |
| Silver Amulet | 50 | npcvalue | 50-100 |
| Wood | 50 | npcvalue | Negotiable |
| Brass Legs | 49 | npcvalue | 50 - 195 |
| Plate Shield | 45 | npcvalue |  |
| Fishing Rod | 40 | npcvalue | 40 |
| Honeycomb | 40 | npcvalue | 500 - 2,000 |
| Carrion Worm Fang | 35 | npcvalue | Negotiable |
| Brass Helmet | 30 | npcvalue | [[Rookgaard]]: 20-30 |
| Broken Crossbow | 30 | npcvalue | Negotiable |
| Bunch of Troll Hair | 30 | npcvalue | Negotiable |
| Heavy Old Tome | 30 | npcvalue | Negotiable |
| Mace | 30 | npcvalue | 30 |
| Orc Leather | 30 | npcvalue | Negotiable |
| Pelvis Bone | 30 | npcvalue | Negotiable |
| Rotten Piece of Cloth | 30 | npcvalue | Negotiable |
| Brass Shield | 25 | npcvalue | 30 - 40 |
| Hatchet | 25 | npcvalue | 25 |
| Pile of Grave Earth | 25 | npcvalue | Negotiable |
| Soul Orb | 25 | npcvalue | 20 - 100 |
| Studded Armor | 25 | npcvalue | 10 - 25 |
| Sword | 25 | npcvalue | 25 |
| Troll Green | 25 | npcvalue | Negotiable |
| Broken Helmet | 20 | npcvalue | Negotiable |
| Coal | 20 | npcvalue | 20 - 40 |
| Piece of Archer Armor | 20 | npcvalue | Negotiable |
| Studded Helmet | 20 | npcvalue | ([[Rookgaard]]) 20 |
| Swamp Grass | 20 | npcvalue | Negotiable |
| Winter Wolf Fur | 20 | npcvalue | Negotiable |
| Studded Shield | 16 | npcvalue |  |
| Rope | 15 | npcvalue | Negotiable |
| Studded Legs | 15 | npcvalue | [[Rookgaard]]: 30-300 [[gp]], [[Tibia (Continent)|Mainland]] 15 |
| Sabre | 12 | npcvalue | 10 |
| Blank Rune | 10 | npcvalue | 10 |
| Lump of Dirt | 10 | npcvalue | Negotiable |
| Poison Spider Shell | 10 | npcvalue | Negotiable |
| Short Sword | 10 | npcvalue | 10 |
| Spider Fangs | 10 | npcvalue | Negotiable |
| Studded Club | 10 | npcvalue | 2 - 10 |
| Shovel | 8 | npcvalue | 8 |
| Axe | 7 | npcvalue | 7-10 |
| Machete | 6 | npcvalue | 6 - 40 |
| Hand Axe | 5 | npcvalue | 5-10 |
| Wooden Shield | 5 | npcvalue |  |
| Ham | 4 | npcvalue | 4-6 |
| Leather Helmet | 4 | npcvalue | 4 or more |
| Spear | 3 | npcvalue | 3-10 |
| Cheese | 2 | sellto (maior preço listado) | 2 |
| Leather Boots | 2 | npcvalue | 2 - 10 |
| Meat | 2 | npcvalue | 1-3 |
| Cherry | 1 | sellto (maior preço listado) | 0 |
| Cookie | 1 | sellto (maior preço listado) | 1-2 |
| Gold Coin | 1 | npcvalue | 1 |
| Assassin Star | 0 | não vendável a NPC | 5 - 100 |
| Bolt | 0 | não vendável a NPC | 1-2 |
| Bone | 0 | não vendável a NPC | 0 |
| Burst Arrow | 0 | não vendável a NPC | 15 - 25 |
| Cleaver | 0 | não vendável a NPC | 0 |
| Dragon Ham | 0 | não vendável a NPC | 5 - 15 |
| Fish | 0 | não vendável a NPC | Negotiable |
| Flask of Demonic Blood | 0 | não vendável a NPC | 80 - 100 |
| Great Mana Potion | 0 | não vendável a NPC | 158 |
| Great Spirit Potion | 0 | não vendável a NPC | 254 |
| Health Potion | 0 | não vendável a NPC | 50 |
| Light Bandana | 0 | não vendável a NPC | Negotiable |
| Medicine Pouch | 0 | não vendável a NPC | 500 - 3,000 |
| Monk Robe | 0 | não vendável a NPC | Negotiable |
| Mouldy Cheese | 0 | não vendável a NPC | 0 |
| Old Rag | 0 | não vendável a NPC | Negotiable |
| Piercing Bolt | 0 | não vendável a NPC | Negotiable |
| Pitchfork | 0 | não vendável a NPC | 25 |
| Poison Arrow | 0 | não vendável a NPC | 1 |
| Power Bolt | 0 | não vendável a NPC | 7 |
| Royal Spear | 0 | não vendável a NPC | 10 - 25 |
| Skull | 0 | não vendável a NPC |  |
| Soul Prism | 0 | não vendável a NPC | Negotiable |
| Strong Health Potion | 0 | não vendável a NPC | 115 |
| Torch | 0 | não vendável a NPC | 2 |
| Ultimate Health Potion | 0 | não vendável a NPC | 379 |
| Worm | 0 | não vendável a NPC | Backpack of worms: from 800 to 1600 |
