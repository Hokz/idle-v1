# Lacunas e conflitos

## Lacunas globais

| ID | Descrição | Plano de resolução | Estado |
|---|---|---|---|
| L-01 | Categorias da TibiaWiki × árvore | Coletadas `Category:Game Elements` (151 páginas), `Formulas`, `Healing`, `Hunting`, `Gameplay` e 87 updates da versão 15; todos os sistemas encontrados já estavam na árvore ou foram anexados como subitens (ex.: Tibiadrome → SYS-09.05; Treasure Digging, Cooking, Skinning → SYS-09.01/06.01; Echo Raid → SYS-04.08; Supply Stash → SYS-06.05). | **fechada** |
| L-02 | Versão exata do cliente | 15.40.bc14e9 (Winter Update 2026, 30/11/2026) [WIKI Version 15 Updates]. | **fechada** |
| L-03 | Base power → dano (15.25) não publicado | Coletar amostras de dano publicadas (fansites/vídeos) por magia e ajustar coeficientes; enquanto isso usar fórmula antiga escalada pela razão de base power (novo/antigo) e marcar [INFERIDO]. | aberta |
| L-04 | Canary main com combat modes × global sem modos | Usar fator 1,0 e +20% no ataque e +30%/+60% na defesa de escudos/spellbooks; validar com branches 15.25 do Hokz/canary. | aberta |
| L-05 | Pesos/frações da métrica são estimativas | Substituir por contagem de regras cobertas por ficha após cada milestone (coluna nova na matriz). | aberta |
| L-06 | Mini boss ×10 é regra própria | Mantido como [REGRA DO JOGO]. | decidida |
| L-07 | Valor do dobro de treino offline (Winter 2026) | Ler Updates/15.40.bc14e9 em fontes/wiki_txt e o patch notes oficial. | aberta |
| L-08 | Mana gerada por ataque de wand/rod (15.25) | Buscar valor em news 8849 / Auditorium; senão medir. | aberta |
| L-09 | Preço de imbuement: wiki 7.500/60.000/250.000 × Canary 5.000/30.000/200.000 (+ proteção) | Prevalece a wiki (global atual); Canary pode estar com valores antigos. | decidida: wiki |
| L-10 | Fórmula de mitigação pós-15.25 | Pesquisar Auditorium/fansites; até lá Canary (pré-15.25) com fator de escudo ×1,3. | aberta |
| L-11 | Página Regeneration marcada como desatualizada na wiki | Ticks do Canary prevalecem. | decidida: Canary |

## Lacunas e marcações por sistema

| Sistema | Item |
|---|---|
| SYS-01.01 | Monk ausente no idle-v1. |
| SYS-01.01 | Stances (15.25) não estão no Canary main. |
| SYS-01.03 | Ordem exata entre prey e boosted no global: o Canary aplica ambos; a wiki não detalha arredondamento intermediário. [INFERIDO] arredondar só no final. |
| SYS-01.04 | Fishing ausente no idle-v1 (baixo impacto). |
| SYS-01.06 | Página Regeneration está marcada {{outdated}} na wiki; prevalecem os ticks do Canary até prova em contrário. |
| SYS-01.09 | Valor exato do dobro de treino offline do Winter 2026 (L-07). |
| SYS-01.10 | Chance exata de perda de cada item sem blessing: wiki Death/Blessings (ver txt); validar contra Canary dropLoot. |
| SYS-01.12 | Valores 15.25 das gems e augments: Canary main desatualizado (usar branches 15.25). |
| SYS-01.13 | L-03: fórmula base power → dano não publicada. |
| SYS-01.13 | L-04: Canary main ainda tem combat modes. |
| SYS-01.14 | Tabela de perks por arma é grande: coletar do Canary (data/json) no M de implementação. |
| SYS-02.01 | L-04: o global 15.25 não publicou a fórmula min/max; Canary main ainda usa modos. |
| SYS-02.01 | attackFactor (Canary, pré-15.25): ofensivo 1,0 / balanceado 0,75 / defensivo 0,5. [CONFLITO 15.25: modos removidos — usar fator 1,0 com ataque ×1,2? ver L-04] |
| SYS-02.02 | Hit chance exata pós-15.25 [DESCONHECIDO]. |
| SYS-02.03 | Quanto de mana gerado por ataque [DESCONHECIDO] (L-08). |
| SYS-02.04 | Fórmula de mitigação pós-15.25 [DESCONHECIDO]. |
| SYS-02.10 | Ordem real do servidor da CipSoft não é pública. |
| SYS-03.01 | L-03 |
| SYS-03.01 | Pós-15.25: base power publicado por magia; conversão para dano [DESCONHECIDO] (L-03). |
| SYS-03.04 | Valores por fonte (cada monstro define os seus). |
| SYS-03.09 | Fórmulas de dano de monk pós-15.25 (L-03). |
| SYS-04.01 | Armor e mitigação faltam em parte das páginas da wiki; usar Canary quando ausentes, marcado [CANARY]. |
| SYS-04.02 | Wiki não publica intervalos/chances; usar Canary [CANARY]. |
| SYS-04.09 | Unidades e escala por nível: conferir hazard.lua no momento de implementar. |
| SYS-05.06 | L-09 preços divergentes. |
| SYS-05.06 | [CANARY] preço 5.000 / 30.000 / 200.000 + proteção 10k/30k/50k; chance base 90/70/50% [CONFLITO: ver lacunas] |
| SYS-06.01 | 57 criaturas do bestiary sem estatística de loot na wiki. |
| SYS-06.04 | Teto exato da taxa (ver txt). |
| SYS-06.10 | Tabelas de referência de lucro/h por hunt [COMUNIDADE] a coletar. |
| SYS-07.01 | Contagens de very rare (L-05 do PDF anterior). |
| SYS-07.02 | Custos 2025+ do global podem diferir do Canary (o Canary tem migração reset_old_charms). |
| SYS-07.04 | Preço de reroll global atual (ver txt da wiki). |
| SYS-08.01 | Direito de uso do mapa (SYS-12.04). |
| SYS-09.01 | Escopo enorme (centenas de quests): tratar por demanda. |
| SYS-12.04 | Mecânicas e fórmulas não são protegidas como expressão, mas nomes de itens/criaturas são marca/texto da CipSoft: [INFERIDO] revisar com advogado antes do release. |

## Apêndice — Category:Game Elements (TibiaWiki) → sistema

| Página | Sistema |
|---|---|
| Prey System/Creature List | SYS-07.04 |
| Air | SYS-02.05 |
| Ancestral Charge | SYS-09.01 |
| Animus Mastery | SYS-01.15 |
| Augments | SYS-01.12 |
| Bakragore's Burden | SYS-09.01 |
| Banishment | SYS-10.08 |
| Bank Account | SYS-06.06 |
| Barrier | SYS-01.12 |
| Basic Mod | SYS-05.14 |
| Bestiary/All | SYS-07.01 |
| Bestiary/Difficulties | SYS-07.01 |
| Blacklist | SYS-10.04 |
| Boosted Creature | SYS-07.07 |
| Boss Difficulty System | SYS-09.03 |
| Bosstiary/Categories | SYS-07.03 |
| Browse Field | SYS-11.06 |
| Character Auctions | SYS-10.01 |
| Character World Transfer | SYS-10.01 |
| Charging | SYS-02.06 (histórico) |
| Chase Opponent | SYS-11.02 |
| Cleave | SYS-01.12 |
| Client | SYS-11.01 |
| Conduct Level | SYS-10.08 |
| Cooking | SYS-09.01 |
| Cooldown | SYS-03.03 |
| Criminal Record | SYS-10.08 |
| Crimson Offering | SYS-09.01 |
| Critical Heal | SYS-01.12 |
| Critical Hit | SYS-02.06 |
| Currency | SYS-06.06 |
| Daily Respawns | SYS-04.05 |
| Daily Reward System | SYS-09.04 |
| Damage | SYS-02.05 |
| Damage Modifiers | SYS-02.05 |
| Day | SYS-08.07 |
| Death List | SYS-01.10 |
| Defense Modifier | SYS-02.04 |
| Depot | SYS-06.05 |
| Distributed Denial of Service | fora de escopo (infra) |
| Doomforge | SYS-09.01 |
| Draining | SYS-01.12 |
| Earth | SYS-02.05 |
| Echo Raid | SYS-04.08 |
| Echo Warden | SYS-04.08 |
| Elemental Pierce | SYS-01.12 |
| Enchanting | SYS-03.06 |
| Equipment Upgrade | SYS-05.14 |
| Exhaust | SYS-02.08 |
| Experience Point | SYS-01.03 |
| Favour of the Ancients | SYS-09.01 |
| Festival of Initiates | SYS-09.05 |
| Final Warning | SYS-10.08 |
| Flash Client | fora de escopo (histórico) |
| Floor Reset | SYS-09.03 |
| Guild Activity Log | SYS-10.03 |
| Guild Bank | SYS-10.03 |
| Guild Board | SYS-10.03 |
| Guild Events | SYS-10.03 |
| Hacking | SYS-10.08 |
| Harmony | SYS-03.09 |
| Holy | SYS-02.05 |
| Horse Station | SYS-08.05 |
| Imbuing | SYS-05.06 |
| Immunity | SYS-04.01 |
| Invisibility | SYS-03.02 |
| Item Decay | SYS-05.08 |
| Linux Client | fora de escopo (cliente) |
| Loyalty System | SYS-01.16 |
| Mail System | SYS-06.05 |
| Main Character | SYS-10.01 |
| Mantra | SYS-03.09 |
| Midnight Shard/Table | SYS-09.01 |
| Mitigation | SYS-02.04 |
| Mute | SYS-10.08 |
| Namelock | SYS-10.08 |
| Night | SYS-08.07 |
| No-Logout Zone | SYS-08.06 |
| NPC Trade | SYS-06.03 |
| Official Resellers | SYS-06.07 |
| Old Client | fora de escopo (histórico) |
| Party | SYS-10.02 |
| Party Buffs | SYS-10.02 |
| Party Hunt Analyser | SYS-07.09 |
| Perfect Shot | SYS-01.12 |
| Player Killing | SYS-02.09 |
| Portal of Citizenship | SYS-08.04 |
| Prey System | SYS-07.04 |
| Push | SYS-04.04 |
| Quest Conditions | SYS-09.01 |
| Quick Looting | SYS-06.02 |
| Recovery Key | SYS-10.01 |
| Regeneration | SYS-01.06 |
| Rending | SYS-01.12 |
| Repeatable Tasks | SYS-07.05 |
| Resting Area | SYS-08.06 |
| Rotten Charge (Counter) | SYS-09.01 |
| Rune Making | SYS-03.06 |
| Scam | fora de escopo (social) |
| Sending Letters | SYS-06.05 |
| Sending Parcels | SYS-06.05 |
| Serene | SYS-03.09 |
| Server Save | SYS-10.06 |
| Siphoning | SYS-01.12 |
| Skinning | SYS-06.01 |
| Sleeping | SYS-01.09 |
| Soulpit | SYS-07.08 |
| Special Conditions | SYS-03.04 |
| Stance Spells | SYS-01.13 |
| Store | SYS-06.07 |
| Supreme Mod | SYS-05.14 |
| Teleportation Hub | SYS-08.05 |
| Teleporting | SYS-08.05 |
| Tibia 10 | fora de escopo (histórico) |
| Tibia 11 | SYS-11.01 |
| Tibiadrome | SYS-09.05 |
| Tibiadrome/Rotation | SYS-09.05 |
| TibiCam | fora de escopo |
| Treasure Digging | SYS-09.01 |
| Tutor Exam | SYS-10.08 |
| Umbral Creation | SYS-09.01 |
| Unrusting | SYS-09.01 |
| Varying Monster Spawn | SYS-04.05 |
| Virtue Healing | SYS-03.09 |
| Walking | SYS-08.02 |
| War | SYS-10.03 |
| Wheel of Destiny | SYS-01.12 |
| Whispering | SYS-10.04 |
| World Trade | SYS-10.05 |