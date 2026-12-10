# Relatório de sistemas do Tibia para o idle-v1

Versão de referência: **Tibia global 15.40.bc14e9 — Winter Update 2026 (30/11/2026) [WIKI Version 15 Updates]** · coleta 09–10/12/2026 · Canary `666a60f6` · idle-v1 `3932d35`

Etiquetas de evidência: [OFICIAL] tibia.com · [WIKI] TibiaWiki · [CANARY] código Canary · [CLIENTE] OTClient · [COMUNIDADE] · [INFERIDO] dedução · [DESCONHECIDO] sem fonte · [PROPOSTA]/[REGRA DO JOGO]/[REGRA DO MOTOR] decisões do idle-v1, separadas do que o Tibia faz.

Os textos completos das páginas da wiki usadas estão em `fontes/wiki_txt/` (425 páginas, texto limpo). Quando uma ficha cita “ver X.txt”, é lá.

## Índice

- **01. Personagem e progressão**: [01.01](#sys-0101), [01.02](#sys-0102), [01.03](#sys-0103), [01.04](#sys-0104), [01.05](#sys-0105), [01.06](#sys-0106), [01.07](#sys-0107), [01.08](#sys-0108), [01.09](#sys-0109), [01.10](#sys-0110), [01.11](#sys-0111), [01.12](#sys-0112), [01.13](#sys-0113), [01.14](#sys-0114), [01.15](#sys-0115), [01.16](#sys-0116)
- **02. Combate**: [02.01](#sys-0201), [02.02](#sys-0202), [02.03](#sys-0203), [02.04](#sys-0204), [02.05](#sys-0205), [02.06](#sys-0206), [02.07](#sys-0207), [02.08](#sys-0208), [02.09](#sys-0209), [02.10](#sys-0210)
- **03. Magias, runas e condições**: [03.01](#sys-0301), [03.02](#sys-0302), [03.03](#sys-0303), [03.04](#sys-0304), [03.05](#sys-0305), [03.06](#sys-0306), [03.07](#sys-0307), [03.08](#sys-0308), [03.09](#sys-0309)
- **04. Criaturas e IA**: [04.01](#sys-0401), [04.02](#sys-0402), [04.03](#sys-0403), [04.04](#sys-0404), [04.05](#sys-0405), [04.06](#sys-0406), [04.07](#sys-0407), [04.08](#sys-0408), [04.09](#sys-0409)
- **05. Itens e equipamento**: [05.01](#sys-0501), [05.02](#sys-0502), [05.03](#sys-0503), [05.04](#sys-0504), [05.05](#sys-0505), [05.06](#sys-0506), [05.07](#sys-0507), [05.08](#sys-0508), [05.09](#sys-0509), [05.10](#sys-0510), [05.11](#sys-0511), [05.12](#sys-0512), [05.13](#sys-0513), [05.14](#sys-0514)
- **06. Loot e economia**: [06.01](#sys-0601), [06.02](#sys-0602), [06.03](#sys-0603), [06.04](#sys-0604), [06.05](#sys-0605), [06.06](#sys-0606), [06.07](#sys-0607), [06.08](#sys-0608), [06.09](#sys-0609), [06.10](#sys-0610), [06.11](#sys-0611)
- **07. Sistemas de caça (bestiary, prey, tasks)**: [07.01](#sys-0701), [07.02](#sys-0702), [07.03](#sys-0703), [07.04](#sys-0704), [07.05](#sys-0705), [07.06](#sys-0706), [07.07](#sys-0707), [07.08](#sys-0708), [07.09](#sys-0709)
- **08. Mundo e navegação**: [08.01](#sys-0801), [08.02](#sys-0802), [08.03](#sys-0803), [08.04](#sys-0804), [08.05](#sys-0805), [08.06](#sys-0806), [08.07](#sys-0807), [08.08](#sys-0808)
- **09. Conteúdo (quests, bosses, eventos)**: [09.01](#sys-0901), [09.02](#sys-0902), [09.03](#sys-0903), [09.04](#sys-0904), [09.05](#sys-0905), [09.06](#sys-0906), [09.07](#sys-0907), [09.08](#sys-0908)
- **10. Social e servidor**: [10.01](#sys-1001), [10.02](#sys-1002), [10.03](#sys-1003), [10.04](#sys-1004), [10.05](#sys-1005), [10.06](#sys-1006), [10.07](#sys-1007), [10.08](#sys-1008), [10.09](#sys-1009)
- **11. Interface e UX do cliente**: [11.01](#sys-1101), [11.02](#sys-1102), [11.03](#sys-1103), [11.04](#sys-1104), [11.05](#sys-1105), [11.06](#sys-1106), [11.07](#sys-1107), [11.08](#sys-1108)
- **12. Transversais (dados, determinismo, IP, testes)**: [12.01](#sys-1201), [12.02](#sys-1202), [12.03](#sys-1203), [12.04](#sys-1204), [12.05](#sys-1205), [12.06](#sys-1206), [12.07](#sys-1207)


## 01. Personagem e progressão

### SYS-01.01 — Vocações (knight, paladin, sorcerer, druid, monk) e promoção
<a id="sys-0101"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M26** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Cinco vocações (Knight, Paladin, Sorcerer, Druid, Monk) e a vocação 'None' (Rookgaard/Dawnport antes da escolha). Cada uma tem promoção (Elite Knight, Royal Paladin, Master Sorcerer, Elder Druid, Exalted Monk) comprada com Premium, que acelera regeneração, aumenta soul máximo e reduz perda na morte.
2. **Regras e estados.**
   - A vocação é escolhida ao sair de Dawnport (level 8 recomendado; pode trocar livremente até sair).
   - Promoção exige Premium e pagamento ao NPC; sem Premium o personagem continua promovido mas perde os bônus de promoção. [WIKI Premium Time]
   - Desde 15.25 a promoção libera as stances (knight Blood Rage/Protector; paladin Sharpshooter/Divine Defiance; sorcerer stances elementais; monk mantém Virtue/Serene). [WIKI Updates/15.25.3a4a52]
   - Multiplicadores de dano/defesa de vocação no Canary são todos 1.0 (vocations.xml).
3. **Fórmulas e constantes.**
   - Atributos por vocação: ver SYS-01.05 (HP/mana/cap) e SYS-01.06 (ticks de regeneração).
   - Vocation constants dos skills: tabela b em SYS-01.04.
4. **Dados necessários.** dados/vocacoes_canary.json (11 vocações com gainhp/gainmana/gaincap, ticks, soulmax, attackspeed=2000, basespeed=110, multiplicadores de skill). Esquema: {id, name, baseid, fromvoc, gain*, *ticks, soulmax, skills{id:mult}}.
5. **Interações.** Base de SYS-01.04, 01.05, 01.06, 01.08, 01.12, 03.01 (magias por vocação), 05.01 (restrição de vocação nos itens). Depende de: —.
6. **Tempo e aleatoriedade.** attackspeed 2000 ms para todas (o ritmo do auto-ataque é 2 s).
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — src/data/vocations.js (sem monk, sem promoção)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [PROPOSTA] Monk como 5ª vocação no idle-v1 exige magias de harmonia/virtude (SYS-03.09). Promoção pode virar compra no lobby a partir do level 20 sem Premium enquanto não houver Premium (flag como os *_TEST atuais).
11. **Casos de teste.**
   - OR-016..OR-020 (HP/mana/cap por vocação)
   - Promovido regenera HP do knight a cada 4000 ms em vez de 6000 ms (vocations.xml id 4 vs 8).
12. **Evidências.** [CANARY] data/XML/vocations.xml; [WIKI] Vocation, Monk, Premium Time, Updates/15.25.3a4a52
13. **Lacunas.** Monk ausente no idle-v1.; Stances (15.25) não estão no Canary main.

### SYS-01.02 — Level e fórmula de XP por level
<a id="sys-0102"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M26** · Esforço P · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Nível do personagem a partir da experiência acumulada.
2. **Regras e estados.**
   - Sem teto de level.
   - Ao subir de level: +HP, +mana, +cap da vocação; HP/mana atuais sobem junto; +1 ponto da Wheel (SYS-01.12) a partir do level 51 [CANARY wheelPointsPerLevel=1].
3. **Fórmulas e constantes.**
   - `XP total para o level L: (50(L-1)^3 - 150(L-1)^2 + 400(L-1)) / 3  (inteiro exato)`
   - `XP do level L para L+1: 50L^2 - 150L + 200`
4. **Dados necessários.** Nenhum dado externo; fórmula fechada.
5. **Interações.** SYS-01.03 (ganho), 01.10 (perda na morte pode baixar o level), 01.05. Depende de: —.
6. **Tempo e aleatoriedade.** Instantâneo.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** completo — src/engine/engine.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Oráculos: OR-001, OR-002, OR-003, OR-004, OR-005, OR-006
12. **Evidências.** [WIKI] Formulae#Experience; [CANARY] Player::getExpForLevel
13. **Lacunas.** nenhuma registrada

### SYS-01.03 — Ganho de XP (bônus de level baixo, stamina, boosted, prey, eventos, VIP)
<a id="sys-0103"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M26** · Esforço P · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Experiência recebida ao matar uma criatura e todos os multiplicadores.
2. **Regras e estados.**
   - Só ganha XP quem causou dano (divisão proporcional ao dano entre jogadores, sem party). [WIKI Experience Point]
   - Ordem de aplicação (Canary Player:onGainExperience): XP bruta × animus (base) → multiplicadores de forja/influenced → boosted creature (×2) → (1 + xpBoost% + lowLevelBonus% + prey%) → stamina → rate do servidor (1).
   - Bônus de level baixo: +50% até o level 50 [CANARY lowLevelBonusExp=50].
   - Stamina: ×1,5 (premium, 42h–39h), ×1 (39h–14h), ×0,5 (≤14h), 0 com stamina zerada (SYS-01.07).
   - Eventos mundiais (double XP, calendário de aniversário +1% por presente até +30%) somam no grupo de bônus aditivos.
   - Party com XP compartilhada: (base × (1+bônus de vocações)) / membros, depois os multiplicadores individuais (SYS-10.02).
3. **Fórmulas e constantes.**
   - `final = round(base × (1+animus) × forja × boosted × (1 + low + xpBoost + prey + evento) × stamina × rate)`
   - Animus: +2% base, +0,1% a cada 10 masteries (até +2% extra). [WIKI Animus Mastery]
4. **Dados necessários.** XP base de cada criatura: tibia_creatures.json (campo exp).
5. **Interações.** Entradas: SYS-04.01, 01.07, 07.04, 07.07, 01.15, 09.05. Saída: SYS-01.02, 01.12, 10.02. Depende de: SYS-01.02.
6. **Tempo e aleatoriedade.** No momento da morte da criatura.
7. **Infraestrutura.** offline determinístico (eventos exigem calendário: SYS-09.05)
8. **Estado no idle-v1.** divergente — engine.js (roomHp; corrigido no M24.1)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [REGRA DO JOGO] mini boss ×10 do idle-v1 fica como multiplicador próprio, documentado separado. O bônus por número de sala do idle-v1 é removido (M24.1).
11. **Casos de teste.**
   - Oráculos: OR-007, OR-008, OR-009, OR-010
12. **Evidências.** [CANARY] data/events/scripts/player.lua onGainExperience; config.lua.dist; [WIKI] Experience Point, Stamina, Boosted Creature, Animus Mastery, Party
13. **Lacunas.** Ordem exata entre prey e boosted no global: o Canary aplica ambos; a wiki não detalha arredondamento intermediário. [INFERIDO] arredondar só no final.

### SYS-01.04 — Skills (fist, club, sword, axe, distance, shielding, fishing, magic level) e treino
<a id="sys-0104"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M26** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Skills: magic level, fist, club, sword, axe, distance, shielding, fishing. Sobem por uso (pontos de skill).
2. **Regras e estados.**
   - Melee/distance: cada ataque contra alvo que dá XP conta ponto (ataque em criatura sem XP/summon não treina conforme regras do Canary).
   - Shielding: cada bloqueio conta; só bloqueia de 2 atacantes por turno.
   - Magic level: mana gasta (qualquer magia/runa).
   - Fishing: tentativas.
   - Treino offline e exercise weapons convertem tempo/cargas em pontos (SYS-01.09).
   - Na morte perde-se % dos pontos de skill (SYS-01.10).
3. **Fórmulas e constantes.**
   - `Pontos para o próximo nível: P = A · b^(skill − c)`
   - `Total acumulado: Tp = A · (b^(skill−c) − 1)/(b − 1)`
   - A: magic 1600, melee 50, distance 30, shielding 100, fishing 20; c: 0 para magic, 10 para os demais.
   - b por vocação (magic/melee/fist/distance/shielding/fishing): None 3.0/2.0/1.5/2.0/1.5/1.1; Knight 3.0/1.1/1.1/1.4/1.1/1.1; Paladin 1.4/1.2/1.2/1.1/1.1/1.1; Sorcerer 1.1/2.0/1.5/2.0/1.5/1.1; Druid 1.1/1.8/1.5/1.8/1.5/1.1; Monk 1.25/1.4/1.1/1.5/1.15/1.1
4. **Dados necessários.** Tabela de constantes acima; vocacoes_canary.json (multiplicadores).
5. **Interações.** SYS-02.01/02.02 (dano usa skill), 02.04 (shielding), 03.01 (magic level), 01.10, 01.09. Depende de: SYS-01.01.
6. **Tempo e aleatoriedade.** Por ação (ataque a cada 2 s).
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — M14.4 (sem fishing; distance com A=25, wiki 30)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Divergência atual do idle-v1: distance usa A=25 (wiki atual: 30). Corrigir.
11. **Casos de teste.**
   - Oráculos: OR-011, OR-012, OR-013, OR-014, OR-015, OR-016
12. **Evidências.** [WIKI] Formulae#Skills; [CANARY] vocations.xml, Player::addSkillAdvance
13. **Lacunas.** Fishing ausente no idle-v1 (baixo impacto).

### SYS-01.05 — HP, mana, capacity, speed por level/vocação
<a id="sys-0105"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M26** · Esforço P · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Pontos de vida, mana, capacidade e velocidade por level e vocação.
2. **Regras e estados.**
   - Até o level 8 todos ganham como 'None' (5 HP, 5 mana, 10 cap por level); a partir do level 8 a vocação define o ganho.
   - Speed base = 109 + level; o valor modificável por buffs é (base − 40).
3. **Fórmulas e constantes.**
   - Knight: HP 5(3L+13), mana 5(L+10), cap 5(5L+54)
   - Paladin: HP 5(2L+21), mana 5(3L−6), cap 10(2L+31)
   - Sorcerer/Druid: HP 5(L+29), mana 5(6L−30), cap 10(L+39)
   - Monk: HP 5(2L+21), mana 5(2L−9), cap 5(5L+54)
   - None: HP 5(L+29), mana 5(L+10), cap 10(L+39)
   - `HP+MP+Cap = 5(9L+77) para qualquer vocação`
4. **Dados necessários.** —
5. **Interações.** SYS-01.06, 05.05 (peso), 08.02 (velocidade), 03.02 (haste). Depende de: SYS-01.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — vocations.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Oráculos: OR-017, OR-018, OR-019, OR-020, OR-021
12. **Evidências.** [WIKI] Formulae#Hitpoints, Mana, and Capacity; #Speed
13. **Lacunas.** nenhuma registrada

### SYS-01.06 — Regeneração (HP/mana por tick, fome, regeneração em combate)
<a id="sys-0106"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M26** · Esforço P · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Regeneração passiva de HP e mana enquanto o personagem está alimentado; também soul.
2. **Regras e estados.**
   - Só regenera com comida ativa; tempo máximo acumulado de comida: 1200 s (20 min). [WIKI Regeneration]
   - A regeneração continua em combate (no idle-v1 ela para em combate: divergência).
   - Promoção acelera os ticks.
   - Resting Area com daily reward streak ≥5 (HP) / ≥6 (mana) dobra a regeneração. [WIKI Regeneration]
   - Itens (ring of healing, life ring, soft boots) somam regeneração própria.
3. **Fórmulas e constantes.**
   - Por tick: +gainhpamount HP a cada gainhpticks ms; +gainmanaamount mana a cada gainmanaticks ms.
   - Knight 1 HP/6 s, 2 mana/6 s; EK 1 HP/4 s; Paladin 1 HP/8 s, 2 mana/4 s; RP 1/6 s, 2/3 s; Sorc/Druid 1 HP/12 s, 2 mana/3 s; MS/ED 2 mana/2 s; Monk 1 HP/6 s, 2 mana/6 s; Exalted Monk 1 HP/4 s.
4. **Dados necessários.** vocacoes_canary.json; tabela de comidas (tempo por item) a coletar da wiki Food (fontes/wiki_txt/Food.txt).
5. **Interações.** SYS-05.12, 09.04 (streak), 05.09 (itens de regeneração). Depende de: SYS-01.05, SYS-05.12.
6. **Tempo e aleatoriedade.** Ticks por vocação (ms).
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — food.js (sem regen em combate)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [PROPOSTA] Idle: consumo automático de comida da mochila quando o tempo de comida cai abaixo de 60 s.
11. **Casos de teste.**
   - Knight não promovido, 60 s alimentado: +10 HP, +20 mana.
   - Master Sorcerer, 60 s: +5 HP, +60 mana.
12. **Evidências.** [CANARY] vocations.xml; condition.cpp CONDITION_REGENERATION; [WIKI] Regeneration, Food
13. **Lacunas.** Página Regeneration está marcada {{outdated}} na wiki; prevalecem os ticks do Canary até prova em contrário.

### SYS-01.07 — Stamina (42h, bônus/penalidade, recuperação offline)
<a id="sys-0107"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M26** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Stamina: tempo de caça com rendimento total. Máximo 42 h.
2. **Regras e estados.**
   - Gasta 1 minuto por minuto em que o personagem ganha XP de criaturas (mínimo 2 min ao iniciar combate).
   - 42h–39h: ×1,5 XP (premium). 39h–14h: ×1. ≤14h: ×0,5 e sem loot para quem deu mais dano. 0: sem XP e sem loot.
   - Recupera offline: +1 min a cada 3 min deslogado, começando após 10 min; acima de 39h recupera na metade da velocidade (1 a cada 6 min).
   - Stamina Extension (Store) +1 h; daily reward streak ≥4 regenera online em resting areas.
3. **Fórmulas e constantes.**
   - `mult(s) = 0 se s=0; 0,5 se s ≤ 840 min; 1,5 se s > 2340 min e premium; senão 1`
   - regen offline: após 10 min, +1 min por 3 min (abaixo de 39h) e por 6 min (acima)
4. **Dados necessários.** Constantes acima.
5. **Interações.** SYS-01.03, 06.01 (sem loot ≤14h), 09.04, 10.01 (premium), 01.09 (offline). Depende de: SYS-01.03.
6. **Tempo e aleatoriedade.** Contagem por minuto real.
7. **Infraestrutura.** offline determinístico; exige relógio confiável quando online (servidor autoritativo)
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [PROPOSTA] No idle, o 'tempo offline' é o tempo fora do jogo; o progresso offline (SYS-01.09) consome stamina como caça.
11. **Casos de teste.**
   - Oráculos: OR-049, OR-050, OR-051, OR-052, OR-053, OR-054, OR-055
12. **Evidências.** [WIKI] Stamina; [CANARY] Player::useStamina; config staminaTrainer/staminaPz
13. **Lacunas.** nenhuma registrada

### SYS-01.08 — Soul points
<a id="sys-0108"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M26** · Esforço P · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Soul points: recurso para conjurar runas e itens.
2. **Regras e estados.**
   - Máximo 100 (free) / 200 (premium promovido; vocations.xml soulmax).
   - Regenera 1 ponto a cada gainsoulticks (120 s não promovido; 15 s promovido) ao matar criaturas que dão XP e em resting areas com bônus.
3. **Fórmulas e constantes.**
   - Custo por runa: tabela da wiki Soul Point (1 a 5).
4. **Dados necessários.** Tabela de runas em fontes/wiki_txt/Soul_Point.txt.
5. **Interações.** SYS-03.05, 03.06. Depende de: SYS-01.01.
6. **Tempo e aleatoriedade.** gainsoulticks.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Só faz sentido com runas implementadas.
11. **Casos de teste.**
   - Fireball rune: 3 soul, 460 mana.
12. **Evidências.** [WIKI] Soul Point; [CANARY] vocations.xml
13. **Lacunas.** nenhuma registrada

### SYS-01.09 — Offline training e exercise weapons
<a id="sys-0109"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M33** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Treino offline (camas e estátuas de treino) e exercise weapons.
2. **Regras e estados.**
   - Offline training: escolhe um skill na estátua; treina enquanto deslogado até 12 h; shielding treina na metade.
   - Exercise weapons: cada carga a cada 2 s; 1 carga melee = 7,2 hits; bow = 2,16 hits com sangue (4,32 sem); wand/rod = 600 de mana gasta.
   - Dummies especiais (casa/Demon/Ferumbras/Monk) +10%.
   - Winter Update 2026: progresso de skill no treino offline foi dobrado [OFICIAL via tibiaroute, a confirmar no patch notes 15.40].
3. **Fórmulas e constantes.**
   - `pontos_melee = cargas × 7,2 × (1,1 em dummy de casa)`
   - `pontos_magic = cargas × 600`
4. **Dados necessários.** Tabela de exercise weapons (cargas, preço) em fontes/wiki_txt/Exercise_Weapons.txt.
5. **Interações.** SYS-01.04, 01.07, 06.03. Depende de: SYS-01.04.
6. **Tempo e aleatoriedade.** 2 s por carga; 500 cargas = 16 min 40 s.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — offline.js (offline genérico)
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** [PROPOSTA] O 'offline' atual do idle-v1 (caça a 100% por 12 h) é adaptação; global é treino de skill, não caça. Manter as duas coisas separadas: caça offline (adaptação idle) e treino offline (fiel).
11. **Casos de teste.**
   - 500 cargas de exercise sword = 3600 hits.
   - 500 cargas de exercise rod = 300.000 de mana.
12. **Evidências.** [WIKI] Exercise Weapons, Training; [CANARY] consumables_exercise_weapons.lua, beds.lua
13. **Lacunas.** Valor exato do dobro de treino offline do Winter 2026 (L-07).

### SYS-01.10 — Morte, penalidade de XP/skill e perda de itens
<a id="sys-0110"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M26** · Esforço M · Peso 10 (impacto 5 × frequência 2) · Risco baixo

1. **Descrição.** Morte do personagem e penalidades.
2. **Regras e estados.**
   - Level 1–23: perde 10% da XP, dos pontos de skill e da mana gasta.
   - Level ≥24: perda máxima de XP = ((L+50)/100)·50·(L²−5L+8).
   - Promoção −30% da perda; cada blessing −8% (até 7 blessings regulares contam no Canary: índices 2..8).
   - Perda de itens: sem blessings, perde containers/equipamento por chance; com todas as blessings regulares não perde equipamento (amulet of loss protege uma vez). Skull vermelho/preto perde tudo.
   - Volta ao templo da cidade natal; fica com HP/mana cheios.
3. **Fórmulas e constantes.**
   - `MeL = ((L+50)/100)·50·(L²−5L+8)`
   - `perda = MeL × (1 − 0,08·bless − 0,30·promovido)`
   - `% de skill perdida = ((L+50)·50·(L²−5L+8)) / XP_total × (mesma redução)`
4. **Dados necessários.** —
5. **Interações.** SYS-01.11, 01.02, 01.04, 02.09 (unfair fight reduction no PvP), 07.02 (charm Bless reduz 10%). Depende de: SYS-01.11.
6. **Tempo e aleatoriedade.** Instantâneo.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — engine.js (só XP + 10% gold)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Hoje o idle-v1 perde só XP e 10% do gold: divergente.
11. **Casos de teste.**
   - Oráculos: OR-031, OR-032, OR-033
12. **Evidências.** [WIKI] Death; [CANARY] Player::getLostPercent, Player::onDeath
13. **Lacunas.** Chance exata de perda de cada item sem blessing: wiki Death/Blessings (ver txt); validar contra Canary dropLoot.

### SYS-01.11 — Blessings (regulares, twist of fate, inquisition) e amulet of loss
<a id="sys-0111"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M26** · Esforço M · Peso 8 (impacto 4 × frequência 2) · Risco baixo

1. **Descrição.** Blessings: 5 regulares + Twist of Fate + Heart of the Mountain + Blood of the Mountain (8 no total, 7 contam para a redução no Canary).
2. **Regras e estados.**
   - Compradas em NPCs (preço por level) ou com charms/Tibia Coins.
   - Twist of Fate só protege em mortes PvP.
   - Todas as blessings somadas zeram a perda de itens (exceto skull).
   - Removidas ao morrer.
3. **Fórmulas e constantes.**
   - Redução de perda: 8% por blessing (ver SYS-01.10).
4. **Dados necessários.** Preços por level em fontes/wiki_txt/Blessings.txt.
5. **Interações.** SYS-01.10, 06.07. Depende de: —.
6. **Tempo e aleatoriedade.** Até morrer.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [PROPOSTA] NPC de blessings no lobby.
11. **Casos de teste.**
   - Level 400 promovido com 7 blessings: perda = MeL × (1−0,56−0,30)=0,14 MeL (OR-035).
12. **Evidências.** [WIKI] Blessings, Twist of Fate; [CANARY] blessing.lua
13. **Lacunas.** nenhuma registrada

### SYS-01.12 — Wheel of Destiny (pontos, slices, gems, revelações)
<a id="sys-0112"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M33** · Esforço XG · Peso 15 (impacto 5 × frequência 3) · Risco médio

1. **Descrição.** Wheel of Destiny: árvore de pontos ganhos por level a partir do 51 e por missões; slices com perks de dedicação (HP/mana/cap/mitigação), conviction (bônus de magias e passivas), revelation perks e gems (Gem Atelier).
2. **Regras e estados.**
   - 1 ponto por level acima de 50 + bônus de quests; monk +10 [CANARY wheelMonkQuestBonus].
   - Slices só podem ser preenchidas a partir do centro em caminhos conectados.
   - Revelation perks liberam com 250/500/1000 pontos por cor.
   - Gems (lesser/regular/greater) com mods básicos e supremos; 15.25 mudou mitigação das gems para 20/22/24/30%.
   - Mudar a distribuição só em protection zone.
3. **Fórmulas e constantes.**
   - Dedication por ponto (15.25): mitigação 0,075% por Promotion Point.
   - Valores por slice: wiki_slots.json (coletado anteriormente).
4. **Dados necessários.** /home/claude/wiki/wheel_slots.json e Wheel_of_Destiny_relatorio.pdf (entregues antes); fontes/wiki_txt/Wheel_of_Destiny*.txt; [CANARY] io_wheel.cpp.
5. **Interações.** SYS-01.02, 03.01 (augments), 02.04 (mitigação), 05.14 (gems). Depende de: SYS-01.02, SYS-03.01.
6. **Tempo e aleatoriedade.** Estático.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Level 100 sem quests: 50 pontos.
12. **Evidências.** [WIKI] Wheel of Destiny, Revelation Perks, Gem; [CANARY] player_wheel.cpp, wheel_gems.cpp, io_wheel.cpp
13. **Lacunas.** Valores 15.25 das gems e augments: Canary main desatualizado (usar branches 15.25).

### SYS-01.13 — Vocation Adjustments 15.25 (base power, remoção dos modos)
<a id="sys-0113"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M28** · Esforço G · Peso 15 (impacto 5 × frequência 3) · Risco alto

1. **Descrição.** Vocation Adjustments 2026 (15.25, 16/06/2026): rebalanceamento das 5 vocações.
2. **Regras e estados.**
   - Combat modes removidos; ataque de todos +20%, defesa de escudos +30%, de spellbooks +60%.
   - Fórmula de mitigação ajustada; tipo de arma pesa mais; mitigação de monstros aumentou.
   - Stances: knight Blood Rage (+30% skill melee, +15% dano recebido) / Protector (+30% shielding, −15% dano recebido e causado); paladin Sharpshooter (+40% distance) / Divine Defiance; sorcerer 3 stances elementais + 2 crippling (a partir do level 175).
   - Magias passam a ter 'base power'. Exemplos: Front Sweep 72→80; Divine Caldera 140→160; runas de área com base power 50; curas de knight com grupo de 2 s.
   - Wands/rods geram mana em vez de gastar; alcance maior.
   - Great Mana Potion para todas as vocações; novas Superior/Distilled potions.
   - Bônus de party: 2 vocações 35%, 3 vocações 70% (4 = 100%).
   - Front Sweep: 3 SQM à frente; augment 2 aumenta para 5 SQM.
3. **Fórmulas e constantes.**
   - `Distance avg (pós-15.25): floor(1,2 · atk · (skill+4)/28) + base_dmg(level) + extra.`
4. **Dados necessários.** fontes/wiki_txt/Updates_15.25.3a4a52.txt (changelist completo).
5. **Interações.** Afeta SYS-02.01, 02.02, 02.04, 03.01, 03.03, 05.10, 10.02, 01.12. Depende de: SYS-02.01, SYS-03.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — modos ainda no Canary main
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - OR-047 dist_avg(50,100,200)
12. **Evidências.** [WIKI] Updates/15.25.3a4a52; [OFICIAL] newsid 8849
13. **Lacunas.** L-03: fórmula base power → dano não publicada.; L-04: Canary main ainda tem combat modes.

### SYS-01.14 — Weapon proficiency
<a id="sys-0114"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M33** · Esforço G · Peso 12 (impacto 4 × frequência 3) · Risco médio

1. **Descrição.** Weapon Proficiency (Summer 2025; customização no Summer 2026): progresso por arma ao matar criaturas com a arma equipada, liberando perks por nível de proficiência.
2. **Regras e estados.**
   - Um perk ativo por nível; trocar só em PZ.
   - Progresso por dificuldade do bestiary/categoria do bosstiary; +10% por stack de influenced/fiendish.
   - Só a arma equipada no momento da morte ganha progresso; criaturas sem bestiary não contam; summons não contam.
   - Summer 2026: dois perks padrão podem ser trocados por perks selecionáveis.
3. **Fórmulas e constantes.**
   - Progresso por kill: tabela por dificuldade (wiki Weapon Proficiency).
4. **Dados necessários.** fontes/wiki_txt/Weapon_Proficiency.txt; [CANARY] weapon_proficiency.cpp + JSON de perks.
5. **Interações.** SYS-07.01, 05.02, 02.02 (extra damage). Depende de: SYS-01.04, SYS-05.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — combat.js (gancho sem dados)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Distance com perk '+5% do skill como dano extra', skill 100: +5 de dano (floor).
12. **Evidências.** [WIKI] Weapon Proficiency; [CANARY] components/weapon_proficiency.cpp
13. **Lacunas.** Tabela de perks por arma é grande: coletar do Canary (data/json) no M de implementação.

### SYS-01.15 — Animus mastery
<a id="sys-0115"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M33** · Esforço M · Peso 6 (impacto 3 × frequência 2) · Risco baixo

1. **Descrição.** Animus Mastery: bônus permanente de XP por criatura cuja Soul Core foi concluída no Soulpit.
2. **Regras e estados.**
   - +2% de XP base contra a criatura; +0,1% a cada 10 masteries, até +2% extra (total 4%).
3. **Fórmulas e constantes.**
   - `animus = 0,02 + min(0,02, 0,001·floor(n/10))`
4. **Dados necessários.** —
5. **Interações.** SYS-07.08, 01.03. Depende de: SYS-04.06.
6. **Tempo e aleatoriedade.** Permanente.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - OR-010
12. **Evidências.** [WIKI] Animus Mastery
13. **Lacunas.** nenhuma registrada

### SYS-01.16 — Premium, loyalty e VIP (efeitos de jogo)
<a id="sys-0116"></a>

Categoria: Personagem e progressão · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço P · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Premium, loyalty e VIP: o que muda em regra de jogo.
2. **Regras e estados.**
   - Premium: promoção ativa, stamina bônus, slots de prey extras, magias premium, áreas premium, soul 200.
   - Loyalty: bônus de skill por tempo de conta (até +?% ver wiki).
   - Tibia Coins compram Premium (SYS-06.07).
3. **Fórmulas e constantes.**
   - Loyalty: ver fontes/wiki_txt/Loyalty_System.txt.
4. **Dados necessários.** —
5. **Interações.** Quase todos os sistemas checam premium. Depende de: —.
6. **Tempo e aleatoriedade.** Por dias.
7. **Infraestrutura.** exige servidor (conta)
8. **Estado no idle-v1.** ausente — flags *_TEST
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** [PROPOSTA] Enquanto offline: tratar todos como premium (flags *_TEST).
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Premium Time, Loyalty System
13. **Lacunas.** nenhuma registrada


## 02. Combate

### SYS-02.01 — Ataque melee (fórmula, attack factor, modos)
<a id="sys-0201"></a>

Categoria: Combate · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Auto-ataque corpo a corpo (sword, axe, club, fist, wraps do monk).
2. **Regras e estados.**
   - Um ataque a cada attackspeed (2000 ms) contra o alvo adjacente.
   - Dano físico (ou elemental da arma: parte física + parte elemental, números separados).
   - Pós-15.25: sem modos de combate; ataque +20% embutido.
   - Defesa e armadura do alvo reduzem o físico (SYS-02.04); elemental só sofre resistência/mitigação.
3. **Fórmulas e constantes.**
   - `[WIKI] Attack value (cyclopedia, balanceado/pré-15.25): base + floor(W·(S+4)/28)`
   - [CANARY main] max = round(0,085 · attackFactor · attack · skill + level/5) · meleeDamageMultiplier; min = level/5 se ataque físico > 0; rolagem normal_random(min,max) com Normal(0,5;0,25) truncada [0,1].
   - `attackFactor (Canary, pré-15.25): ofensivo 1,0 / balanceado 0,75 / defensivo 0,5. [CONFLITO 15.25: modos removidos — usar fator 1,0 com ataque ×1,2? ver L-04]`
   - Fist: attack 7.
4. **Dados necessários.** Ataques das armas: tibiawiki_weapons_2026-12-09.json.
5. **Interações.** SYS-01.04, 05.02, 02.04, 02.06, 02.07, 01.14. Depende de: SYS-01.04, SYS-05.02.
6. **Tempo e aleatoriedade.** 2000 ms.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — combat.js (reescrita no M23.1)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Oráculos: OR-022, OR-023, OR-024, OR-025, OR-026, OR-027, OR-057
12. **Evidências.** [WIKI] Formulae#Melee; [CANARY] weapons.cpp WeaponMelee::getWeaponDamage; combat.cpp
13. **Lacunas.** L-04: o global 15.25 não publicou a fórmula min/max; Canary main ainda usa modos.

### SYS-02.02 — Ataque à distância (hit chance, munição, alcance, LOS)
<a id="sys-0202"></a>

Categoria: Combate · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Ataque à distância: arcos, bestas, armas de arremesso; munição; chance de acerto.
2. **Regras e estados.**
   - Alcance da arma; precisa de linha de visão.
   - Chance de acerto por skill e tipo (arremesso teto 75%, arco/besta 90% [WIKI]; Canary tem valores fixos por munição — conflito registrado no BACKLOG do idle-v1).
   - Munição consumida por tiro (arremesso pode cair no chão).
   - Munição de área (15.25): flechas *storm acertam 13 SQM; charms só disparam no alvo principal.
3. **Fórmulas e constantes.**
   - `Média (pós-15.25): floor(1,2 · atk · (skill+4)/28) + base_dmg(level) + extra_proficiency`
   - `[CANARY] max = round(0,09 · factor · skill · attack + level/5); parte elemental: min/max pela metade.`
4. **Dados necessários.** tibiawiki_weapons_2026-12-09.json (armas e munições).
5. **Interações.** SYS-05.11, 08.01 (LOS), 01.14. Depende de: SYS-01.04, SYS-05.02.
6. **Tempo e aleatoriedade.** 2000 ms.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — combat.js (LOS ignorada)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Oráculos: OR-048
12. **Evidências.** [WIKI] Formulae#Distance, Hit Chance; [CANARY] WeaponDistance
13. **Lacunas.** Hit chance exata pós-15.25 [DESCONHECIDO].

### SYS-02.03 — Wands e rods
<a id="sys-0203"></a>

Categoria: Combate · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço P · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Wands e rods: ataque mágico básico de sorcerer/druid.
2. **Regras e estados.**
   - Pós-15.25: geram mana ao atacar em vez de gastar; alcance maior.
   - Dano fixo min–max do item, elemento do item.
   - Podem receber imbuement de Strike com menos restrições (15.25).
3. **Fórmulas e constantes.**
   - `dano = uniform(min,max) do item (antes de resistência)`
4. **Dados necessários.** Wands/rods no JSON de armas.
5. **Interações.** SYS-02.05, 05.06. Depende de: SYS-05.02.
6. **Tempo e aleatoriedade.** 2000 ms.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — weapons.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Wand of Vortex: 8–18 energy (wiki).
12. **Evidências.** [WIKI] Updates/15.25.3a4a52; [CANARY] WeaponWand
13. **Lacunas.** Quanto de mana gerado por ataque [DESCONHECIDO] (L-08).

### SYS-02.04 — Defesa, armadura, bloqueio e mitigação
<a id="sys-0204"></a>

Categoria: Combate · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Redução de dano físico e elemental: defesa (bloqueio), armadura, mitigação, proteções %.
2. **Regras e estados.**
   - Ordem [CANARY Creature::blockHit]: absorção % (proteções) → imunidade → defesa (só físico corpo a corpo/distância, exige blockCount>0) → armadura (só físico) → mitigação % (tipos comuns) → modificador elemental da criatura.
   - blockCount começa em 2, +1 a cada 1000 ms, máximo 2: só 2 atacantes por segundo são bloqueados.
   - Defesa: dano −= uniform(def/2, def).
   - Armadura: se armor>3: dano −= uniform(armor/2, armor − (armor%2 + 1)); se 1–3: −1.
   - Mitigação (wiki): depende de shielding, defesa do escudo/arma, tipo de arma, Wheel. Monstros têm mitigação própria (até 30 no Canary; aumentada na 15.25).
3. **Fórmulas e constantes.**
   - `[CANARY] defesa do jogador = (skill/4 + 2,23) · defesa · fator · escala; escala: escudo 0,16; arma com defesa 0,146; sem nada 0,15`
   - `[WIKI pré-15.25] Defense value (balanceado) = floor(D·(S+10)/40)`
4. **Dados necessários.** Mitigação por criatura: tibia_creatures.json (campo mitigation quando houver).
5. **Interações.** SYS-05.02, 01.04, 01.12, 04.01. Depende de: SYS-05.02.
6. **Tempo e aleatoriedade.** blockCount reabastece a cada 1 s.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — combat.js (bugs BLOCKED_ATTACKERS e mini boss)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Bugs atuais do idle-v1: armor de mini boss ×10 (imune) e reserva permanente de bloqueio para os 2 primeiros atacantes — corrigidos no M23.1.
11. **Casos de teste.**
   - Armor 10, dano 50: dano final em [41, 45].
   - Armor 2: dano −1.
12. **Evidências.** [CANARY] creature.cpp blockHit; player.cpp getDefense/getArmor; [WIKI] Mitigation, Formulae#Defense Value
13. **Lacunas.** Fórmula de mitigação pós-15.25 [DESCONHECIDO].

### SYS-02.05 — Tipos de dano, resistências e imunidades
<a id="sys-0205"></a>

Categoria: Combate · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Tipos de dano e modificadores elementais.
2. **Regras e estados.**
   - Tipos: physical, fire, ice, energy, earth, holy, death, drown, life drain, mana drain, agony.
   - Cada criatura tem % por elemento: 0% imune, <100 resistente, >100 fraca.
   - Drown, life drain, mana drain e agony ignoram mitigação; agony ignora tudo.
   - Cores do número flutuante: SYS-11.04.
3. **Fórmulas e constantes.**
   - `dano_final = dano × modificador/100`
4. **Dados necessários.** tibia_creatures.json (resistências por criatura).
5. **Interações.** SYS-04.01, 03.01, 02.04. Depende de: SYS-04.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — monsters.js (resistências ausentes nas magias)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Idle-v1: magias ignoram resistência (divergente).
11. **Casos de teste.**
   - Dano 200 de gelo em criatura com 120%: 240. Em 40%: 80.
12. **Evidências.** [WIKI] Damage Modifiers, Damage
13. **Lacunas.** nenhuma registrada

### SYS-02.06 — Crítico, leech (life/mana), dano extra
<a id="sys-0206"></a>

Categoria: Combate · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço P · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Crítico, life leech e mana leech.
2. **Regras e estados.**
   - Desde o Summer 2025, todo personagem tem 5% de chance de crítico com +10% de dano. [WIKI Critical Hit]
   - Strike imbuement, Low Blow, itens e augments somam chance/dano.
   - Leech: % do dano causado volta como vida/mana; prey de dano não afeta leech; crítico afeta.
   - Leech em área: cada alvo dá leech·(0,1N+0,9)/N, arredondado para cima.
3. **Fórmulas e constantes.**
   - `crit: uniform(1,10000) ≤ chance×100 [CANARY]`
   - `mana_leech(alvo) = ceil(dano·leech·(0,1N+0,9)/N)`
4. **Dados necessários.** —
5. **Interações.** SYS-05.06, 07.02, 02.07. Depende de: —.
6. **Tempo e aleatoriedade.** Por golpe.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — M14.3 (sem leech)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Oráculos: OR-041, OR-042
12. **Evidências.** [WIKI] Critical Hit, Life Leech, Formulae#Mana Leech; [CANARY] combat.cpp
13. **Lacunas.** nenhuma registrada

### SYS-02.07 — Efeitos de tier (onslaught, ruse, momentum, transcendence, amplification)
<a id="sys-0207"></a>

Categoria: Combate · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço P · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Efeitos de tier da Exaltation Forge: onslaught (armas), ruse (armaduras), momentum (capacetes), transcendence (botas), amplification (pernas).
2. **Regras e estados.**
   - Chance por tier conforme tabela da forja.
   - Onslaught: +60% de dano.
   - Ruse: esquiva total.
   - Momentum: reduz cooldowns individuais e secundários em 2 s.
   - Transcendence: avatar por alguns segundos.
   - Amplification: aumenta os outros efeitos.
3. **Fórmulas e constantes.**
   - Tabela de chances: src/data/forge.js do idle-v1 (já completa) e [WIKI] Exaltation Forge.
4. **Dados necessários.** —
5. **Interações.** SYS-05.07, 03.03. Depende de: SYS-05.07.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** completo — src/engine/tier-effects.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Já cobertos nos testes do idle-v1.
12. **Evidências.** [WIKI] Onslaught, Ruse, Momentum, Transcendence, Amplification
13. **Lacunas.** nenhuma registrada

### SYS-02.08 — Exhaust e tempo de ataque (attack speed, grupos)
<a id="sys-0208"></a>

Categoria: Combate · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço P · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Exhaust e velocidade de ataque.
2. **Regras e estados.**
   - Auto-ataque a cada 2000 ms (vocations.xml).
   - Magias ofensivas/runas: 2 s entre si; defensivas: 1 s; poções: 1 s entre poções e runas, não bloqueiam magias instantâneas.
   - Cooldowns individuais e de grupo: SYS-03.03.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** —
5. **Interações.** SYS-03.03, 05.10. Depende de: SYS-03.03.
6. **Tempo e aleatoriedade.** ms.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — engine.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Usar mana potion e em seguida Light Healing no mesmo segundo: permitido. Duas poções em 500 ms: a segunda é bloqueada.
12. **Evidências.** [WIKI] Exhaust, Cooldown
13. **Lacunas.** nenhuma registrada

### SYS-02.09 — PvP: skulls, PZ lock, frags, war, tipos de mundo
<a id="sys-0209"></a>

Categoria: Combate · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço XG · Peso 6 (impacto 3 × frequência 2) · Risco alto

1. **Descrição.** PvP: skulls, PZ lock, frags, guerras, tipos de mundo.
2. **Regras e estados.**
   - White skull 15 min; red skull por frags injustos; black skull; duração em dias [CANARY config].
   - PZ lock 60 s após agressão.
   - Tipos de mundo: Open, Optional, Retro Open, Hardcore, Retro Hardcore.
   - Dano PvP é metade.
3. **Fórmulas e constantes.**
   - Ver config_canary.json (whiteSkullTime, pzLocked, redSkullDuration).
4. **Dados necessários.** —
5. **Interações.** SYS-10.x, 01.10. Depende de: SYS-10.05.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** [PROPOSTA] Fora do escopo offline; só após a fase online.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Player Killing, Protection Zone, Game Worlds; [CANARY] player_pvp.cpp
13. **Lacunas.** nenhuma registrada

### SYS-02.10 — Ordem de resolução por tick (ataque, magia, condição, regen)
<a id="sys-0210"></a>

Categoria: Combate · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Ordem de resolução por tick do servidor.
2. **Regras e estados.**
   - O Canary processa eventos por dispatcher: creature think a cada 1000 ms (onThink), ataques por attackTicks, condições por tick próprio, regeneração por gain*ticks.
   - Mudanças de HP são aplicadas imediatamente na ordem em que os eventos chegam.
   - Para o motor puro do idle-v1: fixar a ordem (1) condições, (2) regeneração, (3) ataques do jogador, (4) magias, (5) ataques das criaturas, (6) mortes e loot, e documentar como [REGRA DO MOTOR].
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** —
5. **Interações.** Todos os sistemas de combate. Depende de: SYS-12.02.
6. **Tempo e aleatoriedade.** Tick do idle-v1: TICK_MS (balance.js).
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — engine.js step()
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [REGRA DO MOTOR] ordem fixa para reprodutibilidade (o global é assíncrono).
11. **Casos de teste.**
   - Mesma seed + mesmo estado → mesmo resultado após N ticks (teste de propriedade).
12. **Evidências.** [CANARY] dispatcher.cpp, creature.cpp onThink
13. **Lacunas.** Ordem real do servidor da CipSoft não é pública.


## 03. Magias, runas e condições

### SYS-03.01 — Magias instantâneas de ataque (fórmulas, áreas, base power)
<a id="sys-0301"></a>

Categoria: Magias, runas e condições · Referência: 15.40.bc14e9 · Milestone: **M28** · Esforço G · Peso 15 (impacto 5 × frequência 3) · Risco médio

1. **Descrição.** Magias instantâneas de ataque (strikes, waves, beams, ultimates, áreas).
2. **Regras e estados.**
   - Cada magia: palavras, vocação, level, mana, grupo/cooldown, área, elemento, base power (15.25).
   - Áreas: padrões do Canary (AREA_*); Front Sweep = 3 SQM à frente (augment 2 = 5).
   - Dano depende de level (base_dmg), magic level (ou skill de arma para knight/paladin) e base power.
3. **Fórmulas e constantes.**
   - `Pré-2020 (desatualizado): floor(level·0,2) + mlvl·x + y (wiki lista x,y por magia).`
   - Pós-15.25: base power publicado por magia; conversão para dano [DESCONHECIDO] (L-03).
4. **Dados necessários.** tibia_spells_wiki.json (218 magias) e auditoria_magias.md.
5. **Interações.** SYS-02.05, 03.03, 01.12 (augments), 04.01. Depende de: SYS-02.05.
6. **Tempo e aleatoriedade.** Cooldowns.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — spells.js (60; Front Sweep errado)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Front Sweep acerta exatamente os 3 SQM à frente (teste de área).
   - Strike: x=2,203 y=13 (máx, fórmula antiga) para level 100 mlvl 80: 20+176+13=209 [WIKI antigo].
12. **Evidências.** [WIKI] Spells, Formulae#Spell Damage, Updates/15.25.3a4a52; [CANARY] data/scripts/spells
13. **Lacunas.** L-03

### SYS-03.02 — Magias de cura e suporte (haste, utamo vita, buffs, invisibilidade)
<a id="sys-0302"></a>

Categoria: Magias, runas e condições · Referência: 15.40.bc14e9 · Milestone: **M28** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Cura e suporte: curas, haste, utamo vita, invisibilidade, buffs, magic shield.
2. **Regras e estados.**
   - Haste ×1,3, Strong Haste ×1,7, Swift Foot ×1,8, Charge ×1,9 sobre (base−40)+40; substituem outros hastes.
   - Magic shield absorve até 7M + 7,6L + max(300, 0,4L) (enhanced: 8M + 8,6L + ...).
   - Curas de knight: grupo de 2 s pós-15.25.
3. **Fórmulas e constantes.**
   - `haste(L,m)= floor(m·(109+L−40)+40)`
   - `magic_shield = ceil(7M + 7,6L + max(300, 0,4L))`
4. **Dados necessários.** Magias de suporte no JSON de magias.
5. **Interações.** SYS-03.03, 03.04, 08.02. Depende de: SYS-03.04.
6. **Tempo e aleatoriedade.** Durações por magia.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — só curas
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Oráculos: OR-029, OR-030, OR-034, OR-035
12. **Evidências.** [WIKI] Formulae#Speed, #Magic Shield
13. **Lacunas.** nenhuma registrada

### SYS-03.03 — Cooldowns individuais, primários e secundários
<a id="sys-0303"></a>

Categoria: Magias, runas e condições · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço P · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Cooldowns individuais e de grupo.
2. **Regras e estados.**
   - Grupos primários: Attack, Healing, Support.
   - Grupos secundários: Special, Crippling, Focus, Ultimate Strikes, Great Beams, Bursts of Nature, Virtue, Stance.
   - Cada magia trava: seu cooldown individual + o primário (normalmente 2 s ataque/1 s cura) + o secundário quando houver.
   - Runas não têm cooldown individual; travam o grupo por 2 s.
   - Momentum reduz individual e secundário (não o primário).
3. **Fórmulas e constantes.**
   - `pode_castar = agora ≥ max(fim_individual, fim_primário, fim_secundário)`
4. **Dados necessários.** Grupo e cooldown de cada magia no JSON de magias.
5. **Interações.** SYS-02.07, 02.08. Depende de: —.
6. **Tempo e aleatoriedade.** ms.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — spells.js (corrigido no M21.5)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Strong Ice Strike: individual 8 s, special 8 s, attack 2 s → outra magia de ataque comum pode sair após 2 s.
12. **Evidências.** [WIKI] Cooldown, Exhaust
13. **Lacunas.** nenhuma registrada

### SYS-03.04 — Condições (burn, poison, energy, bleed, freeze, dazzle, curse, drunk, paralyze, haste, fear, root)
<a id="sys-0304"></a>

Categoria: Magias, runas e condições · Referência: 15.40.bc14e9 · Milestone: **M28** · Esforço G · Peso 15 (impacto 5 × frequência 3) · Risco médio

1. **Descrição.** Condições: burning, poisoned, electrified, bleeding, freezing, dazzled, cursed, drunk, paralysed, haste, fear, rooted, hex/powerless etc.
2. **Regras e estados.**
   - Cada condição tem dano por tick, intervalo e duração; o dano decresce em algumas (veneno).
   - Imunidades da criatura bloqueiam condições.
   - Fear e Rooted (2023+) impedem andar/forçam fuga.
   - Cleanse (charm) remove uma condição.
3. **Fórmulas e constantes.**
   - Ver tabela por condição em fontes/wiki_txt/<Condição>.txt e [CANARY] condition.cpp (ConditionDamage::doDamage).
4. **Dados necessários.** Condições aplicadas por criaturas: tibia_creatures.json (abilities).
5. **Interações.** SYS-04.02, 07.02, 08.01 (campos). Depende de: —.
6. **Tempo e aleatoriedade.** Ticks de 1–4 s.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Burning padrão: 10 de dano a cada 4 s (wiki Burning), validar.
12. **Evidências.** [WIKI] Special Conditions e páginas por condição; [CANARY] condition.cpp
13. **Lacunas.** Valores por fonte (cada monstro define os seus).

### SYS-03.05 — Runas (uso, cargas, área, alvo)
<a id="sys-0305"></a>

Categoria: Magias, runas e condições · Referência: 15.40.bc14e9 · Milestone: **M28** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Runas: magia em item, com cargas, usada em alvo ou área.
2. **Regras e estados.**
   - Pós-15.25: Avalanche, Great Fireball, Thunderstorm e Stone Shower com base power 50; Explosion 9 SQM.
   - Runas travam grupo por 2 s, sem cooldown individual.
   - UH/IH não podem mais ser usadas em outros personagens.
3. **Fórmulas e constantes.**
   - Dano: mesma lógica das magias (L-03).
4. **Dados necessários.** Tabela de runas: fontes/wiki_txt/Runes.txt, Soul_Point.txt.
5. **Interações.** SYS-03.06, 05.10, 06.03. Depende de: SYS-03.01, SYS-05.10.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Runes, Updates/15.25.3a4a52
13. **Lacunas.** nenhuma registrada

### SYS-03.06 — Conjuração (runas, munição, itens) e soul
<a id="sys-0306"></a>

Categoria: Magias, runas e condições · Referência: 15.40.bc14e9 · Milestone: **M28** · Esforço P · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Conjuração de runas, munição e itens (gasta mana e soul).
2. **Regras e estados.**
   - Precisa de blank rune (runas) e soul points.
3. **Fórmulas e constantes.**
   - mana e soul por runa: tabela Soul Point.
4. **Dados necessários.** Soul_Point.txt
5. **Interações.** SYS-01.08. Depende de: SYS-01.08, SYS-03.05.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [PROPOSTA] Idle: conjurar em lote no lobby.
11. **Casos de teste.**
   - Fireball: 460 mana, 3 soul.
12. **Evidências.** [WIKI] Rune Making, Soul Point
13. **Lacunas.** nenhuma registrada

### SYS-03.07 — Summons e familiars
<a id="sys-0307"></a>

Categoria: Magias, runas e condições · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço M · Peso 6 (impacto 3 × frequência 2) · Risco baixo

1. **Descrição.** Summons (druid/sorcerer convence/cria) e familiars (por vocação, 15 min).
2. **Regras e estados.**
   - Familiar: invocação de vocação, dura 15 min, cooldown reduzido por Wheel.
   - Summons não contam para bestiary nem proficiência.
3. **Fórmulas e constantes.**
   - Atributos do familiar escalam com level (wiki Familiars).
4. **Dados necessários.** Familiars.txt
5. **Interações.** SYS-04.03, 07.01. Depende de: SYS-04.03.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Familiars, Summon Creature
13. **Lacunas.** nenhuma registrada

### SYS-03.08 — Campos (fire/energy/poison field, magic wall)
<a id="sys-0308"></a>

Categoria: Magias, runas e condições · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço M · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Campos: fire/energy/poison field, bombas, paredes, magic wall.
2. **Regras e estados.**
   - Campos causam condição ao pisar; magic wall bloqueia passagem 20 s.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Fields.txt, Magic_Wall.txt
5. **Interações.** SYS-08.01, 03.04, 04.04. Depende de: SYS-03.04, SYS-08.01.
6. **Tempo e aleatoriedade.** Decay do campo.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Só faz sentido com mapa real (SYS-08.01).
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Fields, Magic Wall
13. **Lacunas.** nenhuma registrada

### SYS-03.09 — Magias de monk e vocação nova
<a id="sys-0309"></a>

Categoria: Magias, runas e condições · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço G · Peso 8 (impacto 4 × frequência 2) · Risco médio

1. **Descrição.** Monk: vocação nova (15.00), magias de harmonia, virtudes e stances Serene.
2. **Regras e estados.**
   - Ganha Harmony com ataques/spenders; spenders consomem harmonia.
   - Virtue spells (grupo secundário).
3. **Fórmulas e constantes.**
   - Ver Harmony.txt, Serene.txt, Virtue_Healing.txt, Mantra.txt.
4. **Dados necessários.** Magias de monk no JSON de magias.
5. **Interações.** SYS-01.01, 03.01. Depende de: SYS-01.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Monk, Harmony, Serene, Mantra
13. **Lacunas.** Fórmulas de dano de monk pós-15.25 (L-03).


## 04. Criaturas e IA

### SYS-04.01 — Atributos de criatura (HP, XP, speed, armor, defense, mitigação, elementos)
<a id="sys-0401"></a>

Categoria: Criaturas e IA · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Atributos das criaturas.
2. **Regras e estados.**
   - HP, XP, speed, armor, mitigação, modificadores elementais, imunidades (condições, invisível, paralisia), summon/convince, flags (boss, ilusionável, empurrável).
   - Valores do wiki valem em qualquer hunt; não escalar por sala.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** tibia_creatures.json/csv (2.228 criaturas; 845 do bestiary).
5. **Interações.** SYS-02.04, 02.05, 06.01, 07.01. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — monsters.js (M22.4)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Remover roomHp/roomHit (M24.1).
11. **Casos de teste.**
   - Demon: 8200 HP, 6000 XP (wiki).
12. **Evidências.** [WIKI] Infobox Creature; [CANARY] monsters.cpp
13. **Lacunas.** Armor e mitigação faltam em parte das páginas da wiki; usar Canary quando ausentes, marcado [CANARY].

### SYS-04.02 — Ataques e magias de criaturas (melee, waves, beams, campos, chance/intervalo)
<a id="sys-0402"></a>

Categoria: Criaturas e IA · Referência: 15.40.bc14e9 · Milestone: **M29** · Esforço G · Peso 15 (impacto 5 × frequência 3) · Risco médio

1. **Descrição.** Ataques e magias das criaturas.
2. **Regras e estados.**
   - Melee com skill/attack; magias com chance e intervalo; tipos: wave, beam, área, alvo, campo, condição, summon, haste/paralisa, cura própria.
   - Melee no máximo a cada 1500 ms [CANARY].
3. **Fórmulas e constantes.**
   - `[CANARY] melee max = ceil(skill·attack·0,05 + attack·0,5); min configurado`
   - `Dano final × multiplicador de forja: 1,35 + (stacks−1)·0,1 [CANARY]`
4. **Dados necessários.** Abilities por criatura (wiki, campo abilities) e scripts Canary data-otservbr-global/monster/*.lua (mais preciso: intervalos e chances).
5. **Interações.** SYS-03.04, 03.08, 02.04. Depende de: SYS-03.01, SYS-03.04.
6. **Tempo e aleatoriedade.** interval/chance por ataque.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — só melee
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Oráculos: OR-058
12. **Evidências.** [CANARY] monster.cpp, monsters.cpp, scripts de monstros
13. **Lacunas.** Wiki não publica intervalos/chances; usar Canary [CANARY].

### SYS-04.03 — IA: alvo, distância, fuga (runAwayHealth), troca de alvo, static attack
<a id="sys-0403"></a>

Categoria: Criaturas e IA · Referência: 15.40.bc14e9 · Milestone: **M29** · Esforço G · Peso 15 (impacto 5 × frequência 3) · Risco médio

1. **Descrição.** IA: escolha de alvo, distância, fuga e troca de alvo.
2. **Regras e estados.**
   - targetDistance (1 = corpo a corpo; >1 mantém distância).
   - runAwayHealth: foge abaixo do HP.
   - staticAttackChance: chance de ficar parado ao atacar.
   - Troca de alvo: changeTarget interval/chance.
   - Criatura só pensa com jogador por perto (monster relevance).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Scripts Canary dos monstros (targetDistance, runHealth, changeTarget).
5. **Interações.** SYS-04.04, 08.01. Depende de: SYS-08.02.
6. **Tempo e aleatoriedade.** onThink 1000 ms.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — engine.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Criatura com runAwayHealth 300 e HP 250 se afasta do alvo.
12. **Evidências.** [CANARY] monster_targeting.cpp, monster_combat_intention.cpp
13. **Lacunas.** nenhuma registrada

### SYS-04.04 — Pathfinding e movimento de criaturas
<a id="sys-0404"></a>

Categoria: Criaturas e IA · Referência: 15.40.bc14e9 · Milestone: **M29** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Pathfinding e movimento das criaturas.
2. **Regras e estados.**
   - A* em grade; diagonal custa mais; criaturas bloqueiam umas às outras; podem empurrar itens/criaturas fracas.
   - Velocidade da criatura define o tempo de passo (mesma fórmula de passo dos jogadores, SYS-08.02).
3. **Fórmulas e constantes.**
   - Passo: ver Formulae#Speed breakpoints.
4. **Dados necessários.** speed por criatura.
5. **Interações.** SYS-08.01, 04.03. Depende de: SYS-08.01.
6. **Tempo e aleatoriedade.** Por passo.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — src/map/path.mjs
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [CANARY] monster_pathfinding.cpp, astarnodes.cpp
13. **Lacunas.** nenhuma registrada

### SYS-04.05 — Spawn e respawn (tempo, raio, bloqueio por jogador)
<a id="sys-0405"></a>

Categoria: Criaturas e IA · Referência: 15.40.bc14e9 · Milestone: **M29** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Spawn e respawn.
2. **Regras e estados.**
   - Cada spawn tem raio e tempo de respawn; respawn bloqueado se jogador vê o ponto.
   - Boosted creature: respawn 2×.
   - Daily Respawns / Varying Monster Spawn alteram spawns diários (wiki).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Spawns do mapa (otbm/xml do Canary).
5. **Interações.** SYS-08.03, 07.07, 09.05. Depende de: SYS-08.01.
6. **Tempo e aleatoriedade.** Segundos por spawn.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — salas que recomeçam
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** [PROPOSTA] Sala do idle = conjunto de spawns de uma hunt real, com tempos reais.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Spawn, Respawn, Daily Respawns; [CANARY] spawn_monster.cpp
13. **Lacunas.** nenhuma registrada

### SYS-04.06 — Influenced, fiendish e forja nas criaturas
<a id="sys-0406"></a>

Categoria: Criaturas e IA · Referência: 15.40.bc14e9 · Milestone: **M29** · Esforço P · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Influenced e fiendish (forja).
2. **Regras e estados.**
   - Até 300 influenced e 4 fiendish por mundo [CANARY config].
   - Stacks aumentam HP, dano, XP e loot.
3. **Fórmulas e constantes.**
   - Tabela STACKS (já no idle-v1).
4. **Dados necessários.** —
5. **Interações.** SYS-05.07. Depende de: SYS-05.07.
6. **Tempo e aleatoriedade.** Fiendish a cada 1 h.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** completo — src/engine/influence.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Fiendish por sala (decisão de 2026-12-09).
11. **Casos de teste.**
   - Já testado.
12. **Evidências.** [WIKI] Exaltation Forge
13. **Lacunas.** nenhuma registrada

### SYS-04.07 — Rare/elite spawns e mini bosses
<a id="sys-0407"></a>

Categoria: Criaturas e IA · Referência: 15.40.bc14e9 · Milestone: **M29** · Esforço P · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Rare spawns e mini bosses.
2. **Regras e estados.**
   - No global: criaturas raras de spawn ocasional e 'rare creatures' do bestiary (very rare).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Bestiary 'very rare' no JSON de criaturas.
5. **Interações.** SYS-04.05. Depende de: SYS-04.05.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — mini boss é regra própria [REGRA DO JOGO]
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** [REGRA DO JOGO] mini boss ×10 do idle-v1, contorno rosa.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Bestiary
13. **Lacunas.** nenhuma registrada

### SYS-04.08 — Raids e invasões
<a id="sys-0408"></a>

Categoria: Criaturas e IA · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço M · Peso 2 (impacto 2 × frequência 1) · Risco baixo

1. **Descrição.** Raids e Echo Raids.
2. **Regras e estados.**
   - Raids programadas por cidade/hora; criaturas e bosses aparecem em ondas.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Raid.txt, Echo_Raid.txt; Canary data-otservbr-global/raids.
5. **Interações.** SYS-09.05. Depende de: SYS-08.03.
6. **Tempo e aleatoriedade.** Agenda.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Raid, Echo Raid
13. **Lacunas.** nenhuma registrada

### SYS-04.09 — Hazard (hazard_primal, níveis de perigo)
<a id="sys-0409"></a>

Categoria: Criaturas e IA · Referência: 15.40.bc14e9 · Milestone: **M33** · Esforço M · Peso 6 (impacto 3 × frequência 2) · Risco baixo

1. **Descrição.** Hazard (Primal Ordeal): nível de perigo escolhido pelo jogador que fortalece criaturas e aumenta recompensas.
2. **Regras e estados.**
   - Cada nível: chance de crítico das criaturas, dano, esquiva, pods no chão; mais XP e loot.
3. **Fórmulas e constantes.**
   - [CANARY config] hazardCriticalChance 750 (7,5%/nível?), hazardDamageMultiplier 200, hazardDodgeMultiplier 85, hazardExpBonusMultiplier 2, hazardLootBonusMultiplier 2 — unidades: ver hazard.lua
4. **Dados necessários.** config_canary.json
5. **Interações.** SYS-04.01, 06.01. Depende de: SYS-04.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [CANARY] hazard.lua, hazard_primal.lua; [WIKI] Primal Ordeal Quest
13. **Lacunas.** Unidades e escala por nível: conferir hazard.lua no momento de implementar.


## 05. Itens e equipamento

### SYS-05.01 — Slots de equipamento e regras de uso (level, vocação)
<a id="sys-0501"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço P · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Slots e regras de uso.
2. **Regras e estados.**
   - Slots: cabeça, amuleto, mochila, armadura, mão direita, mão esquerda, pernas, pés, anel, munição/extra (Bounty Talisman usa slot extra).
   - Requisitos: level mínimo, vocação, premium; arma de duas mãos ocupa as duas.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** tibiawiki_weapons_2026-12-09.json e Infobox Item.
5. **Interações.** SYS-05.02. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — items.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Two-handed + escudo: bloqueado.
12. **Evidências.** [WIKI] Infobox Item
13. **Lacunas.** nenhuma registrada

### SYS-05.02 — Atributos de itens (attack, defense, armor, elementos, skill bonus, proteção %)
<a id="sys-0502"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço G · Peso 15 (impacto 5 × frequência 3) · Risco médio

1. **Descrição.** Atributos de itens.
2. **Regras e estados.**
   - attack, defense, defense modifier, armor, elemento, skill/ML bonus, proteção % por elemento, speed, capacity, augments, critical, leech, slots de imbuement, classificação/tier.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Itens reais (nomes e atributos da wiki).
5. **Interações.** SYS-02.x, 05.06, 05.07. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — items.js (27 nomes falsos, M22.3)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Idle-v1: 27 itens com nomes inventados (M22.3).
11. **Casos de teste.**
   - Magic Plate Armor: arm 17, lvl 60, K/P.
12. **Evidências.** [WIKI] itens
13. **Lacunas.** nenhuma registrada

### SYS-05.03 — Classificação e tier de itens
<a id="sys-0503"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço P · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Classificação (1–4) e tier (0–10).
2. **Regras e estados.**
   - Classificação limita o tier máximo; tier dá efeitos (SYS-02.07).
3. **Fórmulas e constantes.**
   - Tabela da forja (já no idle-v1).
4. **Dados necessários.** —
5. **Interações.** SYS-05.07. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** completo — forge.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Exaltation Forge
13. **Lacunas.** nenhuma registrada

### SYS-05.04 — Containers (capacidade, aninhamento, peso)
<a id="sys-0504"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M30** · Esforço M · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Containers.
2. **Regras e estados.**
   - Capacidade em slots; aninhamento; peso soma.
   - Limites do Canary: 500 itens por container, profundidade 200.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Infobox Item (volume).
5. **Interações.** SYS-05.05, 06.02. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — M21.3
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Backpack 20 slots.
12. **Evidências.** [WIKI] Containers
13. **Lacunas.** nenhuma registrada

### SYS-05.05 — Peso e capacidade
<a id="sys-0505"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M30** · Esforço P · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Peso e capacidade.
2. **Regras e estados.**
   - Não pode pegar item que excede cap; cap por level (SYS-01.05) + itens.
3. **Fórmulas e constantes.**
   - `livre = cap − Σ peso`
4. **Dados necessários.** weight de cada item (wiki).
5. **Interações.** SYS-01.05, 06.02. Depende de: SYS-01.05.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [PROPOSTA] Idle: loot que não cabe fica no chão (perdido) ou vai para supply stash se implementado.
11. **Casos de teste.**
   - Knight lvl 100: cap 2770 oz.
12. **Evidências.** [WIKI] Capacity
13. **Lacunas.** nenhuma registrada

### SYS-05.06 — Imbuements (tipos, níveis, duração, custos, shrine)
<a id="sys-0506"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M30** · Esforço G · Peso 15 (impacto 5 × frequência 3) · Risco médio

1. **Descrição.** Imbuements.
2. **Regras e estados.**
   - 3 níveis (Basic/Intricate/Powerful), 20 h de duração (72000 s) ao usar o item equipado em combate.
   - Categorias: dano elemental, life/mana leech, crítico, proteções, skillboost, speed, capacity.
   - Custo: ouro + itens de criatura; taxa de sucesso aumenta com proteção paga.
3. **Fórmulas e constantes.**
   - [WIKI] custo: 7.500 / 60.000 / 250.000 gold
   - [CANARY] preço 5.000 / 30.000 / 200.000 + proteção 10k/30k/50k; chance base 90/70/50% [CONFLITO: ver lacunas]
4. **Dados necessários.** dados/imbuements_canary.json (72 imbuements, itens exigidos).
5. **Interações.** SYS-02.06, 05.02, 06.01 (itens de criatura). Depende de: SYS-02.06, SYS-05.02.
6. **Tempo e aleatoriedade.** 72000 s de combate.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Powerful Vampirism: 25% life leech? confirmar nos atributos do JSON.
12. **Evidências.** [WIKI] Imbuing; [CANARY] imbuements.xml
13. **Lacunas.** L-09 preços divergentes.

### SYS-05.07 — Exaltation Forge (fusion, transfer, dust, slivers, cores)
<a id="sys-0507"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço P · Peso 8 (impacto 4 × frequência 2) · Risco baixo

1. **Descrição.** Exaltation Forge: fusion, transfer, conversion, dust, slivers, exalted cores.
2. **Regras e estados.**
   - Já implementada no idle-v1 conforme Canary.
3. **Fórmulas e constantes.**
   - [CANARY config] forgeBaseSuccessRate 50, bonus 15, fusion dust 100, transfer 100, maxDust 225, core cost 50, slivers 3–7.
4. **Dados necessários.** config_canary.json
5. **Interações.** SYS-02.07, 04.06. Depende de: SYS-05.03.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** completo — src/engine/forge.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Testes existentes.
12. **Evidências.** [CANARY] exaltation_forge.lua
13. **Lacunas.** nenhuma registrada

### SYS-05.08 — Decay e duração de itens
<a id="sys-0508"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M30** · Esforço M · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Decay de itens (tempo de uso).
2. **Regras e estados.**
   - Itens com duração (anéis, alguns amuletos) consomem tempo só equipados; corpos e campos somem por decay.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** duration por item (items.xml do Canary).
5. **Interações.** SYS-05.09. Depende de: —.
6. **Tempo e aleatoriedade.** Segundos.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Item Decay; [CANARY] decay.cpp
13. **Lacunas.** nenhuma registrada

### SYS-05.09 — Cargas (charges) de anéis, amuletos e itens
<a id="sys-0509"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M30** · Esforço P · Peso 6 (impacto 3 × frequência 2) · Risco baixo

1. **Descrição.** Cargas.
2. **Regras e estados.**
   - Amuletos e anéis com cargas gastam por evento (ex.: stone skin por dano absorvido).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** charges por item.
5. **Interações.** SYS-05.08. Depende de: SYS-05.08.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Charges
13. **Lacunas.** nenhuma registrada

### SYS-05.10 — Potions e consumíveis (exhaust, fórmulas de cura)
<a id="sys-0510"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M28** · Esforço P · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Poções e consumíveis.
2. **Regras e estados.**
   - Exhaust de 1 s entre poções; 15.25: Great Mana para todas as vocações; Superior/Distilled novas (+50% preço).
   - Cura por fórmula dependente de level/mlvl (ver página Potions).
3. **Fórmulas e constantes.**
   - Ver Potions.txt (tabela de cura por poção).
4. **Dados necessários.** Potions.txt
5. **Interações.** SYS-02.08, 06.03. Depende de: SYS-03.03.
6. **Tempo e aleatoriedade.** 1 s.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — hotbar.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Potions, Updates/15.25.3a4a52
13. **Lacunas.** nenhuma registrada

### SYS-05.11 — Munição (tipos, elemento, consumo)
<a id="sys-0511"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M27** · Esforço P · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Munição.
2. **Regras e estados.**
   - Arcos usam flechas, bestas usam bolts; munição elemental; munição de área (15.25).
   - Consumida por tiro.
3. **Fórmulas e constantes.**
   - atk da munição entra na fórmula de distance.
4. **Dados necessários.** JSON de armas (Ammunition).
5. **Interações.** SYS-02.02. Depende de: SYS-02.02.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — munição infinita
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Idle-v1: munição infinita (divergente).
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Ammunition
13. **Lacunas.** nenhuma registrada

### SYS-05.12 — Comida e efeitos
<a id="sys-0512"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M26** · Esforço P · Peso 6 (impacto 2 × frequência 3) · Risco baixo

1. **Descrição.** Comida.
2. **Regras e estados.**
   - Cada comida soma segundos de regeneração (máx. 1200 s); algumas dão buff.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Food.txt
5. **Interações.** SYS-01.06. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — food.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Ham: 360 s (wiki).
12. **Evidências.** [WIKI] Food
13. **Lacunas.** nenhuma registrada

### SYS-05.13 — Concoctions e boosts consumíveis
<a id="sys-0513"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M30** · Esforço P · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Concoctions e boosts (Store/eventos): XP boost, stamina, prey wildcards etc.
2. **Regras e estados.**
   - XP Boost +50% por 1 h (Store) entra no grupo aditivo.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** concoctions.lua
5. **Interações.** SYS-01.03, 06.07. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [CANARY] concoctions.lua, boost.lua
13. **Lacunas.** nenhuma registrada

### SYS-05.14 — Proteções de equipamento (gems, sets, upgrades de classe)
<a id="sys-0514"></a>

Categoria: Itens e equipamento · Referência: 15.40.bc14e9 · Milestone: **M33** · Esforço M · Peso 6 (impacto 3 × frequência 2) · Risco baixo

1. **Descrição.** Gems e upgrades de equipamento.
2. **Regras e estados.**
   - Gems da Wheel com mods; Equipment Upgrade (wiki) para certos sets.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Gem.txt, Equipment_Upgrade.txt
5. **Interações.** SYS-01.12. Depende de: SYS-05.02.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Gem, Equipment Upgrade
13. **Lacunas.** nenhuma registrada


## 06. Loot e economia

### SYS-06.01 — Tabelas de loot e raridade
<a id="sys-0601"></a>

Categoria: Loot e economia · Referência: 15.40.bc14e9 · Milestone: **M31** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Tabelas de loot.
2. **Regras e estados.**
   - Cada item tem chance e quantidade por criatura.
   - Faixas de raridade [WIKI]: always 100%; common 25–100; uncommon 5–25; semi-rare 1–5; rare 0,5–1; very rare <0,5.
   - Loot só para quem deu mais dano; sem loot com stamina ≤14 h.
   - Boosted ×2; prey loot (10+3v)%; bounty até +50%; bosstiary aumenta equipamento de boss.
3. **Fórmulas e constantes.**
   - `roll por item: uniform(0,100000) < chance×1000×multiplicadores [CANARY]`
4. **Dados necessários.** tibia_creatures_loot.csv (17.892 linhas), precos_loot.json.
5. **Interações.** SYS-07.04, 07.06, 07.07, 01.07, 06.02. Depende de: SYS-04.01.
6. **Tempo e aleatoriedade.** Na morte.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — loot genérico (M22.4)
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Monte Carlo 100.000 kills de Demon: frequência de cada item dentro de ±1% da chance da wiki.
12. **Evidências.** [WIKI] Loot, páginas de criatura; [CANARY] monster loot
13. **Lacunas.** 57 criaturas do bestiary sem estatística de loot na wiki.

### SYS-06.02 — Quick loot, loot containers e filtros
<a id="sys-0602"></a>

Categoria: Loot e economia · Referência: 15.40.bc14e9 · Milestone: **M31** · Esforço P · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Quick loot, containers de loot e filtros.
2. **Regras e estados.**
   - Coleta itens do corpo para containers por categoria; skip list/accept list; gold vai para o container de gold.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Quick_Looting.txt
5. **Interações.** SYS-05.04, 06.01. Depende de: SYS-06.01, SYS-05.04.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — M23.3 blacklist
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Blacklist do M23.3 é o equivalente.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Quick Looting
13. **Lacunas.** nenhuma registrada

### SYS-06.03 — NPC trade (compra/venda, preços)
<a id="sys-0603"></a>

Categoria: Loot e economia · Referência: 15.40.bc14e9 · Milestone: **M31** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Comércio com NPCs.
2. **Regras e estados.**
   - Cada NPC compra/vende uma lista de itens com preço fixo; preços diferentes por NPC; venda direta para o depot? (não).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** precos_loot.json (152 com preço NPC).
5. **Interações.** SYS-06.01, 06.06. Depende de: SYS-06.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — shop.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Compra só no lobby (M23.2).
11. **Casos de teste.**
   - Dragon Ham: não vendável (wiki).
12. **Evidências.** [WIKI] NPC Trade
13. **Lacunas.** nenhuma registrada

### SYS-06.04 — Market (ofertas, taxas, histórico)
<a id="sys-0604"></a>

Categoria: Loot e economia · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço G · Peso 8 (impacto 4 × frequência 2) · Risco alto

1. **Descrição.** Market.
2. **Regras e estados.**
   - Ofertas de compra/venda por mundo; taxa 2% (limite); expira em 30 dias; histórico.
3. **Fórmulas e constantes.**
   - `taxa = max(20, min(?, 2% do valor))`
4. **Dados necessários.** The_Market_Object_.txt
5. **Interações.** SYS-10.01. Depende de: SYS-10.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] The Market (Object); [CANARY] iomarket.cpp
13. **Lacunas.** Teto exato da taxa (ver txt).

### SYS-06.05 — Depot, inbox, stash, mailbox
<a id="sys-0605"></a>

Categoria: Loot e economia · Referência: 15.40.bc14e9 · Milestone: **M31** · Esforço M · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Depot, inbox, stash, mailbox.
2. **Regras e estados.**
   - Depot por cidade (global depot desde 2017); inbox recebe compras/market; supply stash guarda stackáveis sem peso.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Depot.txt, Your_Supply_Stash.txt
5. **Interações.** SYS-05.04. Depende de: SYS-05.04.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [PROPOSTA] Depot no lobby.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Depot, Your Supply Stash, Mailbox
13. **Lacunas.** nenhuma registrada

### SYS-06.06 — Banco (saldo, transferências) e moedas
<a id="sys-0606"></a>

Categoria: Loot e economia · Referência: 15.40.bc14e9 · Milestone: **M31** · Esforço P · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Banco.
2. **Regras e estados.**
   - Depósito/saque em NPC banqueiro; compras em NPC podem usar o banco; transferência entre jogadores.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Bank_Account.txt
5. **Interações.** SYS-06.03. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico (transferência exige servidor)
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Bank Account; [CANARY] bank.cpp
13. **Lacunas.** nenhuma registrada

### SYS-06.07 — Tibia Coins e Store
<a id="sys-0607"></a>

Categoria: Loot e economia · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço G · Peso 4 (impacto 2 × frequência 2) · Risco alto

1. **Descrição.** Tibia Coins e Store.
2. **Regras e estados.**
   - Moeda paga; produtos: premium, outfits, mounts, boosts, prey wildcards, blessings.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Store.txt, Tibia_Coins.txt
5. **Interações.** SYS-01.16. Depende de: SYS-10.04.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** bloqueado (modelo de negócio próprio)
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F4 bloqueado (IP/dado)
10. **Adaptação ao idle.** Não replicar a loja paga; adaptar a moedas do jogo.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Store
13. **Lacunas.** nenhuma registrada

### SYS-06.08 — Casas: aluguel, leilão, decoração
<a id="sys-0608"></a>

Categoria: Loot e economia · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço G · Peso 4 (impacto 2 × frequência 2) · Risco alto

1. **Descrição.** Casas.
2. **Regras e estados.**
   - Leilão, aluguel mensal, porta e listas de acesso, decoração, guildhalls.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** House.txt
5. **Interações.** SYS-08.01. Depende de: SYS-08.01.
6. **Tempo e aleatoriedade.** Mensal.
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] House
13. **Lacunas.** nenhuma registrada

### SYS-06.09 — Hirelings
<a id="sys-0609"></a>

Categoria: Loot e economia · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço M · Peso 2 (impacto 2 × frequência 1) · Risco baixo

1. **Descrição.** Hirelings.
2. **Regras e estados.**
   - NPC pessoal na casa (trader, banker, cook, steward).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Hireling.txt
5. **Interações.** SYS-06.08. Depende de: SYS-06.08.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Hireling
13. **Lacunas.** nenhuma registrada

### SYS-06.10 — Fontes e sumidouros de gold (modelo econômico)
<a id="sys-0610"></a>

Categoria: Loot e economia · Referência: 15.40.bc14e9 · Milestone: **M31** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Modelo econômico (fontes e sumidouros).
2. **Regras e estados.**
   - Fontes: loot vendido, tasks, quests. Sumidouros: poções, imbuements, blessings, forja, prey reroll, aluguel, taxas, viagens.
3. **Fórmulas e constantes.**
   - `saldo/h = loot/h − supply/h (Hunt Analyser).`
4. **Dados necessários.** Agregado dos outros datasets.
5. **Interações.** SYS-06.x, 07.09. Depende de: SYS-06.01, SYS-06.03.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** [PROPOSTA] Medir com simulação (tools/progress-report.mjs) contra tabelas de referência de XP/h e lucro/h de fansites.
11. **Casos de teste.**
   - —
12. **Evidências.** [INFERIDO]
13. **Lacunas.** Tabelas de referência de lucro/h por hunt [COMUNIDADE] a coletar.

### SYS-06.11 — Reward chest e loot de bosses
<a id="sys-0611"></a>

Categoria: Loot e economia · Referência: 15.40.bc14e9 · Milestone: **M33** · Esforço M · Peso 6 (impacto 3 × frequência 2) · Risco baixo

1. **Descrição.** Reward chest de bosses.
2. **Regras e estados.**
   - Loot de boss vai para o reward chest de cada participante conforme contribuição; expira em 7 dias.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Reward_Chest.txt
5. **Interações.** SYS-09.03, 07.03. Depende de: SYS-09.03.
6. **Tempo e aleatoriedade.** 7 dias.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Reward Chest; [CANARY] reward_boss.lua
13. **Lacunas.** nenhuma registrada


## 07. Sistemas de caça (bestiary, prey, tasks)

### SYS-07.01 — Bestiary (kills, estágios, dificuldade)
<a id="sys-0701"></a>

Categoria: Sistemas de caça (bestiary, prey, tasks) · Referência: 15.40.bc14e9 · Milestone: **M32** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Bestiary.
2. **Regras e estados.**
   - Cada criatura tem dificuldade; 3 estágios de kills liberam informação; completar dá charm points.
   - Harmless 5/10/25→1; Trivial 10/100/250→5; Easy 25/250/500→15; Medium 50/500/1000→25; Hard 100/1000/2500→50; Challenging 200/2000/5000→100.
   - Very rare têm contagens menores (ver wiki).
   - Kill conta para todos que causaram dano; summons não contam.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** dados/bestiary_dificuldades.json; dificuldade de cada criatura em tibia_creatures.json.
5. **Interações.** SYS-07.02, 01.14, 07.05. Depende de: SYS-04.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Dragon (Medium): charm points após 1000 kills = 25.
12. **Evidências.** [WIKI] Bestiary/Difficulties
13. **Lacunas.** Contagens de very rare (L-05 do PDF anterior).

### SYS-07.02 — Charms e charm points
<a id="sys-0702"></a>

Categoria: Sistemas de caça (bestiary, prey, tasks) · Referência: 15.40.bc14e9 · Milestone: **M32** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Charms (major e minor).
2. **Regras e estados.**
   - Major: comprados com charm points, 3 estágios; minor: comprados com Minor Charm Echoes (ganhos ao subir major), aplicáveis a partir do estágio 2 do bestiary.
   - Ofensivos elementais causam 5% do HP inicial da criatura; Low Blow +crítico; Dodge/Parry defensivos; Bless −10% de perda.
   - 15.25: auto-ataque com munição de área só dispara charm no alvo principal (Low Blow é exceção).
3. **Fórmulas e constantes.**
   - dados/charms_canary.json: chance por estágio e custo em pontos (ex.: Wound 5/10/11%, 240/360/1200 pontos).
4. **Dados necessários.** dados/charms_canary.json
5. **Interações.** SYS-07.01, 02.06. Depende de: SYS-07.01.
6. **Tempo e aleatoriedade.** Por golpe.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Wound estágio 3 contra Demon (8200 HP): 11% de chance de 410 de dano físico.
12. **Evidências.** [CANARY] bestiary_charms.lua; [WIKI] Minor Charms, Cyclopedia
13. **Lacunas.** Custos 2025+ do global podem diferir do Canary (o Canary tem migração reset_old_charms).

### SYS-07.03 — Bosstiary e boss points
<a id="sys-0703"></a>

Categoria: Sistemas de caça (bestiary, prey, tasks) · Referência: 15.40.bc14e9 · Milestone: **M33** · Esforço M · Peso 6 (impacto 3 × frequência 2) · Risco baixo

1. **Descrição.** Bosstiary.
2. **Regras e estados.**
   - Bosses em categorias (bane, archfoe, nemesis); kills liberam pontos; pontos dão bônus de loot de equipamento de boss; boosted boss diário.
3. **Fórmulas e constantes.**
   - bonus(P): P<250: floor(25+P/10); P<1250: floor(37,5+P/20); senão floor(100 + (sqrt(8(P−1250)/5+81) − 9)/2)
   - [CANARY] boostedBossLootBonus 250, boostedBossKillBonus 3
4. **Dados necessários.** Bosstiary_Categories.txt; tibia_creatures.json (bosses).
5. **Interações.** SYS-09.03, 06.11. Depende de: SYS-09.03.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Oráculos: OR-043, OR-044, OR-045, OR-046, OR-047
12. **Evidências.** [WIKI] Formulae#Bosstiary, Bosstiary/Categories
13. **Lacunas.** nenhuma registrada

### SYS-07.04 — Prey (slots, bônus, reroll, wildcards)
<a id="sys-0704"></a>

Categoria: Sistemas de caça (bestiary, prey, tasks) · Referência: 15.40.bc14e9 · Milestone: **M32** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Prey.
2. **Regras e estados.**
   - 3 slots (1 free, 2 premium, 3º permanente da Store); lista de 9 criaturas; reroll grátis a cada 20 h; pago por level.
   - Bônus: dano, redução de dano, XP, loot; valor 1–10 (estrelas); duração 2 h de uso.
   - Tempo só desconta em eventos do tipo do bônus (até 2 min por evento).
3. **Fórmulas e constantes.**
   - dano (5+2v)%; redução (10+2v)%; XP (10+3v)%; loot (10+3v)%
   - `[CANARY] reroll 200 gold/level? (preyRerollPricePerLevel=200); bonusTime 2 h`
4. **Dados necessários.** Prey_System_Creature_List.txt
5. **Interações.** SYS-01.03, 06.01, 07.01. Depende de: SYS-07.01.
6. **Tempo e aleatoriedade.** 2 h por bônus.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Oráculos: OR-036, OR-037, OR-038, OR-039, OR-040
12. **Evidências.** [WIKI] Prey System, Formulae#Prey; [CANARY] ioprey.cpp, config
13. **Lacunas.** Preço de reroll global atual (ver txt da wiki).

### SYS-07.05 — Hunting tasks, weekly tasks e task board
<a id="sys-0705"></a>

Categoria: Sistemas de caça (bestiary, prey, tasks) · Referência: 15.40.bc14e9 · Milestone: **M32** · Esforço M · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Task Board (Winter 2025): Bounty Tasks e Weekly Tasks; substituiu Hunting Tasks antigas.
2. **Regras e estados.**
   - Bounty: Beginner (50–100 kills, 3 pontos), Adept (100–200, 7), Expert (200–400, 16), Master (300–600, 27); silver ×2, gold ×4 XP e pontos.
   - Weekly Tasks: até 18 por semana (kill e delivery).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Task_Board.txt, Repeatable_Tasks.txt
5. **Interações.** SYS-07.06, 07.01. Depende de: SYS-07.01.
6. **Tempo e aleatoriedade.** Semanal.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Master task, gold: 108 bounty points.
12. **Evidências.** [WIKI] Task Board
13. **Lacunas.** nenhuma registrada

### SYS-07.06 — Bounty
<a id="sys-0706"></a>

Categoria: Sistemas de caça (bestiary, prey, tasks) · Referência: 15.40.bc14e9 · Milestone: **M32** · Esforço M · Peso 6 (impacto 3 × frequência 2) · Risco baixo

1. **Descrição.** Bounty Talisman.
2. **Regras e estados.**
   - Item do slot extra; upgrades com bounty points: dano contra criatura da task (até 50%), life leech (até 50%), mais loot (até 50%), progresso duplo de bestiary (até 100%).
3. **Fórmulas e constantes.**
   - Custos de upgrade: ver Task_Board.txt.
4. **Dados necessários.** Bounty_Talisman.txt
5. **Interações.** SYS-07.05. Depende de: SYS-07.05.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Bounty Talisman, Task Board
13. **Lacunas.** nenhuma registrada

### SYS-07.07 — Boosted creature e boosted boss
<a id="sys-0707"></a>

Categoria: Sistemas de caça (bestiary, prey, tasks) · Referência: 15.40.bc14e9 · Milestone: **M32** · Esforço P · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Boosted creature e boosted boss.
2. **Regras e estados.**
   - A cada server save uma criatura sorteada (da lista de prey) ganha ×2 XP, ×2 loot, ×2 respawn; cooldown de 30 dias.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** —
5. **Interações.** SYS-10.06, 01.03. Depende de: SYS-04.01.
6. **Tempo e aleatoriedade.** Diário.
7. **Infraestrutura.** offline determinístico (sorteio com seed por data)
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [PROPOSTA] seed = data UTC para todos verem a mesma.
11. **Casos de teste.**
   - Mesma data → mesma criatura.
12. **Evidências.** [WIKI] Boosted Creature
13. **Lacunas.** nenhuma registrada

### SYS-07.08 — Soulpit e soul cores
<a id="sys-0708"></a>

Categoria: Sistemas de caça (bestiary, prey, tasks) · Referência: 15.40.bc14e9 · Milestone: **M33** · Esforço M · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Soulpit e soul cores.
2. **Regras e estados.**
   - Soul cores dropam; sacrificadas no obelisco abrem ondas; vencer libera Animus Mastery.
   - Criatura final dá 2800% a mais de XP.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Soulpit.txt
5. **Interações.** SYS-01.15. Depende de: SYS-07.01, SYS-01.15.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Soulpit
13. **Lacunas.** nenhuma registrada

### SYS-07.09 — Hunt Analyser, Loot/Supply/Impact Analysers
<a id="sys-0709"></a>

Categoria: Sistemas de caça (bestiary, prey, tasks) · Referência: 15.40.bc14e9 · Milestone: **M31** · Esforço P · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Analisadores (Hunt, Loot, Supply, Impact, XP, Party).
2. **Regras e estados.**
   - XP/h, raw XP/h, lucro, dano, cura, kills por criatura; reset manual.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Hunting_Session_Analyser.txt
5. **Interações.** SYS-06.10. Depende de: SYS-06.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — game.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Hunting Session Analyser
13. **Lacunas.** nenhuma registrada


## 08. Mundo e navegação

### SYS-08.01 — Mapa (tiles, andares, LOS, áreas de proteção)
<a id="sys-0801"></a>

Categoria: Mundo e navegação · Referência: 15.40.bc14e9 · Milestone: **M29** · Esforço XG · Peso 12 (impacto 4 × frequência 3) · Risco alto

1. **Descrição.** Mapa: tiles, andares, linha de visão, zonas de proteção.
2. **Regras e estados.**
   - Andares 0–15 (7 = superfície); escadas/buracos/cordas.
   - PZ impede combate e regenera stamina em resting areas.
   - LOS bloqueada por paredes.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Mapa do Canary (otservbr.otbm, não versionado no git principal) [CANARY].
5. **Interações.** SYS-02.02, 04.04, 08.03. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — salas 2D sem andares
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** [PROPOSTA] Mapas reais por hunt, recortados, sem andares no início.
11. **Casos de teste.**
   - —
12. **Evidências.** [CANARY] map.cpp, tile.cpp
13. **Lacunas.** Direito de uso do mapa (SYS-12.04).

### SYS-08.02 — Movimento do jogador (velocidade, diagonal, walk delay)
<a id="sys-0802"></a>

Categoria: Mundo e navegação · Referência: 15.40.bc14e9 · Milestone: **M29** · Esforço M · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Movimento e velocidade.
2. **Regras e estados.**
   - Passo por fricção do tile e velocidade; diagonal √2 mais lenta.
3. **Fórmulas e constantes.**
   - `S = ceil(exp((floor(1000F/(B+1))+0,5+c)/a) − b), a=857,36, b=261,29, c=4795,009`
4. **Dados necessários.** —
5. **Interações.** SYS-01.05. Depende de: SYS-01.05, SYS-08.01.
6. **Tempo e aleatoriedade.** Múltiplos de 50 ms.
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — lobby andável
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Oráculos: OR-028
   - F=100, B=50 → 2382 (wiki).
12. **Evidências.** [WIKI] Formulae#Speed breakpoints
13. **Lacunas.** nenhuma registrada

### SYS-08.03 — Hunts/spawns como áreas reais
<a id="sys-0803"></a>

Categoria: Mundo e navegação · Referência: 15.40.bc14e9 · Milestone: **M29** · Esforço G · Peso 15 (impacto 5 × frequência 3) · Risco alto

1. **Descrição.** Hunts como áreas reais.
2. **Regras e estados.**
   - Uma hunt = conjunto de spawns reais com criaturas, quantidades e respawn.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Spawns do Canary (*-monster.xml).
5. **Interações.** SYS-04.05. Depende de: SYS-08.01, SYS-04.05.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** divergente — hunts.js abstratas
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** [PROPOSTA] Substituir hunts abstratas por recortes de spawns reais.
11. **Casos de teste.**
   - —
12. **Evidências.** [CANARY] spawn files
13. **Lacunas.** nenhuma registrada

### SYS-08.04 — Cidades, templos e residência
<a id="sys-0804"></a>

Categoria: Mundo e navegação · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço M · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Cidades, templos e residência.
2. **Regras e estados.**
   - Regras completas nas páginas da wiki listadas em evidências.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** SYS-08.01. Depende de: SYS-08.01.
6. **Tempo e aleatoriedade.** Dia de Tibia = 1 h real (08.07).
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente — lobby
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** [PROPOSTA] Baixa prioridade para idle.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Temple, Travelling, Boat, Teleporters, Adventurer's Stone, No-Logout Zone, Light, Day, Night, Outfits, Mounts
13. **Lacunas.** nenhuma registrada

### SYS-08.05 — Viagens (barco, carpet, teleports, Adventurer's Stone)
<a id="sys-0805"></a>

Categoria: Mundo e navegação · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço M · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Viagens (barco, carpet, teleports, Adventurer's Stone).
2. **Regras e estados.**
   - Regras completas nas páginas da wiki listadas em evidências.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** SYS-08.01. Depende de: SYS-08.04.
6. **Tempo e aleatoriedade.** Dia de Tibia = 1 h real (08.07).
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** [PROPOSTA] Baixa prioridade para idle.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Temple, Travelling, Boat, Teleporters, Adventurer's Stone, No-Logout Zone, Light, Day, Night, Outfits, Mounts
13. **Lacunas.** nenhuma registrada

### SYS-08.06 — Zonas (zones), áreas especiais e no-logout
<a id="sys-0806"></a>

Categoria: Mundo e navegação · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço P · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Zonas especiais e no-logout.
2. **Regras e estados.**
   - Regras completas nas páginas da wiki listadas em evidências.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** SYS-08.01. Depende de: SYS-08.01.
6. **Tempo e aleatoriedade.** Dia de Tibia = 1 h real (08.07).
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [PROPOSTA] Baixa prioridade para idle.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Temple, Travelling, Boat, Teleporters, Adventurer's Stone, No-Logout Zone, Light, Day, Night, Outfits, Mounts
13. **Lacunas.** nenhuma registrada

### SYS-08.07 — Ciclo dia/noite e luz
<a id="sys-0807"></a>

Categoria: Mundo e navegação · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço P · Peso 2 (impacto 1 × frequência 2) · Risco baixo

1. **Descrição.** Ciclo dia/noite e luz.
2. **Regras e estados.**
   - Regras completas nas páginas da wiki listadas em evidências.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** SYS-08.01. Depende de: —.
6. **Tempo e aleatoriedade.** Dia de Tibia = 1 h real (08.07).
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [PROPOSTA] Baixa prioridade para idle.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Temple, Travelling, Boat, Teleporters, Adventurer's Stone, No-Logout Zone, Light, Day, Night, Outfits, Mounts
13. **Lacunas.** nenhuma registrada

### SYS-08.08 — Outfits, addons e mounts (bônus de stats quando há)
<a id="sys-0808"></a>

Categoria: Mundo e navegação · Referência: 15.40.bc14e9 · Milestone: **M35** · Esforço M · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Outfits, addons e mounts.
2. **Regras e estados.**
   - Regras completas nas páginas da wiki listadas em evidências.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** SYS-08.01. Depende de: —.
6. **Tempo e aleatoriedade.** Dia de Tibia = 1 h real (08.07).
7. **Infraestrutura.** bloqueado (arte da CipSoft)
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F4 bloqueado (IP/dado)
10. **Adaptação ao idle.** [PROPOSTA] Baixa prioridade para idle.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Temple, Travelling, Boat, Teleporters, Adventurer's Stone, No-Logout Zone, Light, Day, Night, Outfits, Mounts
13. **Lacunas.** nenhuma registrada


## 09. Conteúdo (quests, bosses, eventos)

### SYS-09.01 — Quests e missões (storage, progressão)
<a id="sys-0901"></a>

Categoria: Conteúdo (quests, bosses, eventos) · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço XG · Peso 6 (impacto 3 × frequência 2) · Risco alto

1. **Descrição.** Quests e missões.
2. **Regras e estados.**
   - Progressão por storages; recompensas (itens, acesso, outfits, XP).
   - Quest log e tracker.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** [PROPOSTA] Selecionar quests de acesso às hunts implementadas.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] páginas de quest; [CANARY] scripts/quests, questtrack.lua
13. **Lacunas.** Escopo enorme (centenas de quests): tratar por demanda.

### SYS-09.02 — Achievements, títulos e badges
<a id="sys-0902"></a>

Categoria: Conteúdo (quests, bosses, eventos) · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço M · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Achievements, títulos e badges.
2. **Regras e estados.**
   - Achievements com pontos e graus; títulos por feitos; badges da conta.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Lista de achievements: Category:Achievements (590 páginas na wiki).
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Achievements; [CANARY] player_achievement.cpp, player_title.cpp, player_badge.cpp
13. **Lacunas.** nenhuma registrada

### SYS-09.03 — Bosses (mecânicas, cooldown, lever/encounters)
<a id="sys-0903"></a>

Categoria: Conteúdo (quests, bosses, eventos) · Referência: 15.40.bc14e9 · Milestone: **M33** · Esforço G · Peso 8 (impacto 4 × frequência 2) · Risco médio

1. **Descrição.** Bosses.
2. **Regras e estados.**
   - Lever/encounters, cooldown por personagem (geralmente 20 h), mecânicas por fase; Boss Difficulty System (Summer 2026) com níveis escolhidos pela party.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Bosses.txt, Boss_Cooldowns.txt, Boss_Difficulty_System.txt
5. **Interações.** SYS-06.11, 07.03. Depende de: SYS-04.02.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — bosses.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Bosses, Boss Cooldowns, Boss Difficulty System; [CANARY] encounters.lua
13. **Lacunas.** nenhuma registrada

### SYS-09.04 — Daily reward e reward streak
<a id="sys-0904"></a>

Categoria: Conteúdo (quests, bosses, eventos) · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço P · Peso 6 (impacto 2 × frequência 3) · Risco baixo

1. **Descrição.** Daily reward.
2. **Regras e estados.**
   - Recompensa diária no shrine; streak dá bônus (regeneração, stamina em resting area, etc.).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Daily_Reward_System.txt
5. **Interações.** SYS-01.06, 01.07. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Daily Reward System; [CANARY] daily_reward.lua
13. **Lacunas.** nenhuma registrada

### SYS-09.05 — Eventos mundiais e calendário (double XP, aniversário, rapid respawn)
<a id="sys-0905"></a>

Categoria: Conteúdo (quests, bosses, eventos) · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço M · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Eventos e calendário.
2. **Regras e estados.**
   - Double XP/skill, rapid respawn, calendário de aniversário (Winter 2026: 38 presentes, +1% XP cada até +30%, até 15/01/2027).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Events.txt; Canary data/json/eventscheduler
5. **Interações.** SYS-01.03, 04.05. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Events; [OFICIAL via imprensa] Winter Update 2026
13. **Lacunas.** nenhuma registrada

### SYS-09.06 — World changes
<a id="sys-0906"></a>

Categoria: Conteúdo (quests, bosses, eventos) · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço M · Peso 1 (impacto 1 × frequência 1) · Risco baixo

1. **Descrição.** World changes.
2. **Regras e estados.**
   - Mudanças temporárias no mundo após eventos/quests mundiais (ex.: bônus de XP por world quest).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: SYS-09.05.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] World Changes
13. **Lacunas.** nenhuma registrada

### SYS-09.07 — Cyclopedia (personagem, itens, criaturas, mapa)
<a id="sys-0907"></a>

Categoria: Conteúdo (quests, bosses, eventos) · Referência: 15.40.bc14e9 · Milestone: **M35** · Esforço M · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Cyclopedia.
2. **Regras e estados.**
   - Abas: itens, bestiary, charms, mapa, casas, personagem (stats de combate).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** SYS-07.01, 11.06. Depende de: SYS-07.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Cyclopedia
13. **Lacunas.** nenhuma registrada

### SYS-09.08 — Tutorial e onboarding (Dawnport)
<a id="sys-0908"></a>

Categoria: Conteúdo (quests, bosses, eventos) · Referência: 15.40.bc14e9 · Milestone: **M34** · Esforço P · Peso 2 (impacto 2 × frequência 1) · Risco baixo

1. **Descrição.** Tutorial/onboarding (Dawnport).
2. **Regras e estados.**
   - Ilha inicial com vocações de teste até o level 8; kit inicial.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — kit inicial M16.1
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Dawnport; [CANARY] lib/others/dawnport.lua
13. **Lacunas.** nenhuma registrada


## 10. Social e servidor

### SYS-10.01 — Contas, personagens e mundos
<a id="sys-1001"></a>

Categoria: Social e servidor · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço G · Peso 12 (impacto 4 × frequência 3) · Risco alto

1. **Descrição.** Contas, personagens e mundos.
2. **Regras e estados.**
   - Conta com vários personagens; 1 online por conta [CANARY maxPlayersOnlinePerAccount]; mundos com tipo PvP e local.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** parcial — capabilities.js, save.js
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Account, Game Worlds; [CANARY] account.cpp
13. **Lacunas.** nenhuma registrada

### SYS-10.02 — Party e XP compartilhada
<a id="sys-1002"></a>

Categoria: Social e servidor · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço M · Peso 6 (impacto 3 × frequência 2) · Risco baixo

1. **Descrição.** Party e XP compartilhada.
2. **Regras e estados.**
   - Shared XP exige todos ativos, level dentro de 2/3 do maior, distância (raio ×1,5 no Canary).
   - Bônus: 2 vocações 35%, 3: 70%, 4: 100% (pós-15.25).
3. **Fórmulas e constantes.**
   - `xp_membro = base·(1+bônus)/n · multiplicadores individuais`
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: SYS-10.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Oráculos: OR-056
12. **Evidências.** [WIKI] Party, Updates/15.25.3a4a52; [CANARY] party.cpp
13. **Lacunas.** nenhuma registrada

### SYS-10.03 — Guilds e guild war
<a id="sys-1003"></a>

Categoria: Social e servidor · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço G · Peso 4 (impacto 2 × frequência 2) · Risco alto

1. **Descrição.** Guilds e guerras.
2. **Regras e estados.**
   - Ranks, guild bank, guild hall, war com kills e taxa.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: SYS-10.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Guild, War System
13. **Lacunas.** nenhuma registrada

### SYS-10.04 — Chat, canais, VIP list
<a id="sys-1004"></a>

Categoria: Social e servidor · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço M · Peso 6 (impacto 2 × frequência 3) · Risco baixo

1. **Descrição.** Chat, canais e VIP list.
2. **Regras e estados.**
   - Canais públicos, privados, party, guild, trade; VIP list.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: SYS-10.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Social
13. **Lacunas.** nenhuma registrada

### SYS-10.05 — Trade entre jogadores
<a id="sys-1005"></a>

Categoria: Social e servidor · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço M · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Trade entre jogadores.
2. **Regras e estados.**
   - Janela de troca dois-passos; World Trade.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: SYS-10.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Trade, World Trade
13. **Lacunas.** nenhuma registrada

### SYS-10.06 — Server save e rotinas diárias
<a id="sys-1006"></a>

Categoria: Social e servidor · Referência: 15.40.bc14e9 · Milestone: **M32** · Esforço P · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Server save.
2. **Regras e estados.**
   - Diário (10:00 CET): reinicia mundo, sorteia boosted, limpa itens no chão, respawna tudo.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Server_Save.txt
5. **Interações.** SYS-07.07, 09.05. Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** [PROPOSTA] 'Server save' lógico por data UTC no idle offline.
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Server Save
13. **Lacunas.** nenhuma registrada

### SYS-10.07 — Persistência e saves (KV, storages, migrações)
<a id="sys-1007"></a>

Categoria: Social e servidor · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Persistência e saves.
2. **Regras e estados.**
   - Canary: KV store + storages + migrações versionadas.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — src/save/save.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Idle-v1 já tem save versionado com migrações.
11. **Casos de teste.**
   - —
12. **Evidências.** [CANARY] kv.cpp, storages.cpp, game_migrations
13. **Lacunas.** nenhuma registrada

### SYS-10.08 — Anti-bot, banimentos, regras e moderação
<a id="sys-1008"></a>

Categoria: Social e servidor · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço G · Peso 4 (impacto 2 × frequência 2) · Risco alto

1. **Descrição.** Anti-bot e moderação.
2. **Regras e estados.**
   - BattlEye, banimentos, regras do jogo, rule violation reports.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: SYS-10.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Banishment, Final Warning
13. **Lacunas.** nenhuma registrada

### SYS-10.09 — Highscores e estatísticas
<a id="sys-1009"></a>

Categoria: Social e servidor · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço P · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Highscores.
2. **Regras e estados.**
   - Ranking por XP, skills, achievements, charm points, boss points, etc.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: SYS-10.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Highscores
13. **Lacunas.** nenhuma registrada


## 11. Interface e UX do cliente

### SYS-11.01 — Janelas, sidebars e layout do cliente
<a id="sys-1101"></a>

Categoria: Interface e UX do cliente · Referência: 15.40.bc14e9 · Milestone: **M35** · Esforço M · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Janelas, sidebars e layout do cliente.
2. **Regras e estados.**
   - Requisito funcional; comportamento de referência no cliente oficial e OTClient.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — layout.js, game.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [CLIENTE] OTClient modules
13. **Lacunas.** nenhuma registrada

### SYS-11.02 — Battle list, alvo e seguir
<a id="sys-1102"></a>

Categoria: Interface e UX do cliente · Referência: 15.40.bc14e9 · Milestone: **M35** · Esforço P · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Battle list, alvo e seguir (Chase Opponent).
2. **Regras e estados.**
   - Requisito funcional; comportamento de referência no cliente oficial e OTClient.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: SYS-04.03.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — game.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Chase Opponent
13. **Lacunas.** nenhuma registrada

### SYS-11.03 — Hotkeys / action bars
<a id="sys-1103"></a>

Categoria: Interface e UX do cliente · Referência: 15.40.bc14e9 · Milestone: **M35** · Esforço M · Peso 12 (impacto 4 × frequência 3) · Risco baixo

1. **Descrição.** Action bars/hotkeys.
2. **Regras e estados.**
   - Requisito funcional; comportamento de referência no cliente oficial e OTClient.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: SYS-03.01, SYS-05.10.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — hotbar.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [CLIENTE] game_actionbar
13. **Lacunas.** nenhuma registrada

### SYS-11.04 — Textos flutuantes, efeitos e mensagens
<a id="sys-1104"></a>

Categoria: Interface e UX do cliente · Referência: 15.40.bc14e9 · Milestone: **M35** · Esforço P · Peso 9 (impacto 3 × frequência 3) · Risco baixo

1. **Descrição.** Textos flutuantes de dano/cura/XP.
2. **Regras e estados.**
   - Cor do Canary por tipo (TextColor_t); físico pela raça do alvo; fonte verdana-11px-rounded; sobe 48 px em 1 s; junta mesma cor em 400 ms.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Tabela de cores no prompt M24.2.
5. **Interações.** — Depende de: SYS-02.05.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — M24.2
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - Cura de vida = #FF6666; mana = #6699FF.
12. **Evidências.** [CANARY] game.cpp combatGetTypeInfo; [CLIENTE] OTClient animatedtext.cpp, setup.otml
13. **Lacunas.** nenhuma registrada

### SYS-11.05 — Minimapa e marcadores
<a id="sys-1105"></a>

Categoria: Interface e UX do cliente · Referência: 15.40.bc14e9 · Milestone: **M35** · Esforço M · Peso 6 (impacto 2 × frequência 3) · Risco baixo

1. **Descrição.** Minimapa (Automap) e marcadores.
2. **Regras e estados.**
   - Requisito funcional; comportamento de referência no cliente oficial e OTClient.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: SYS-08.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Automap
13. **Lacunas.** nenhuma registrada

### SYS-11.06 — Tooltips, inspeção e Look
<a id="sys-1106"></a>

Categoria: Interface e UX do cliente · Referência: 15.40.bc14e9 · Milestone: **M35** · Esforço P · Peso 6 (impacto 2 × frequência 3) · Risco baixo

1. **Descrição.** Look, inspeção e tooltips.
2. **Regras e estados.**
   - Requisito funcional; comportamento de referência no cliente oficial e OTClient.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: SYS-05.02.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — M23.4
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [CLIENTE] inspection
13. **Lacunas.** nenhuma registrada

### SYS-11.07 — Opções do cliente e acessibilidade
<a id="sys-1107"></a>

Categoria: Interface e UX do cliente · Referência: 15.40.bc14e9 · Milestone: **M35** · Esforço P · Peso 4 (impacto 2 × frequência 2) · Risco baixo

1. **Descrição.** Opções do cliente e acessibilidade.
2. **Regras e estados.**
   - Requisito funcional; comportamento de referência no cliente oficial e OTClient.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — prefs.js
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [CLIENTE] client_options
13. **Lacunas.** nenhuma registrada

### SYS-11.08 — Sons e música
<a id="sys-1108"></a>

Categoria: Interface e UX do cliente · Referência: 15.40.bc14e9 · Milestone: **M35** · Esforço M · Peso 3 (impacto 1 × frequência 3) · Risco baixo

1. **Descrição.** Sons e música.
2. **Regras e estados.**
   - Requisito funcional; comportamento de referência no cliente oficial e OTClient.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** fontes/wiki_txt
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** bloqueado (áudio da CipSoft)
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F4 bloqueado (IP/dado)
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [WIKI] Tibia 11, Sound update 13.00
13. **Lacunas.** nenhuma registrada


## 12. Transversais (dados, determinismo, IP, testes)

### SYS-12.01 — Pipeline de dados por patch (coleta, normalização, diff)
<a id="sys-1201"></a>

Categoria: Transversais (dados, determinismo, IP, testes) · Referência: 15.40.bc14e9 · Milestone: **M25** · Esforço G · Peso 15 (impacto 5 × frequência 3) · Risco médio

1. **Descrição.** Pipeline de dados por patch.
2. **Regras e estados.**
   - Coleta: API MediaWiki da TibiaWiki (lotes de 50 títulos) via navegador + git do Canary.
   - Normalização: JSON por domínio com campo fonte, versão (15.40.bc14e9) e data.
   - Diff: a cada patch, recoletar e gerar diff por chave (nome) → lista de mudanças → issue no repo.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** Todos os JSON de dados/ e docs/ref/.
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — tools/, docs/ref/
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** [PROPOSTA] tools/import-wiki.mjs no repo lendo docs/ref/*.json e gerando src/data/*.js; nunca editar src/data à mão.
11. **Casos de teste.**
   - —
12. **Evidências.** [INFERIDO]
13. **Lacunas.** nenhuma registrada

### SYS-12.02 — Determinismo (tick, RNG, arredondamento)
<a id="sys-1202"></a>

Categoria: Transversais (dados, determinismo, IP, testes) · Referência: 15.40.bc14e9 · Milestone: **TR** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Determinismo.
2. **Regras e estados.**
   - RNG com seed; nenhuma chamada a Math.random/Date no motor; arredondamentos explícitos por fórmula; ordem de resolução fixa (SYS-02.10).
   - normal_random do Canary: Normal(0,5;0,25) truncada [0,1], resultado a + round(v·(b−a)).
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** —
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** completo — rng.js, step()
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** Já atendido no idle-v1 (rng.js).
11. **Casos de teste.**
   - Mesma seed → mesmo save após 10.000 ticks.
12. **Evidências.** [CANARY] tools.cpp normal_random
13. **Lacunas.** nenhuma registrada

### SYS-12.03 — Arquitetura online (servidor autoritativo, validação)
<a id="sys-1203"></a>

Categoria: Transversais (dados, determinismo, IP, testes) · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço XG · Peso 15 (impacto 5 × frequência 3) · Risco alto

1. **Descrição.** Arquitetura online.
2. **Regras e estados.**
   - Servidor autoritativo roda o mesmo motor puro; cliente só envia comandos (commands.js já existe com capabilities).
   - Progresso offline calculado no servidor ao reconectar.
   - Validação: rate limit de comandos; nada de estado vindo do cliente.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** —
5. **Interações.** — Depende de: SYS-10.01.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** parcial — src/server/local.js, net/transport.js
9. **Fidelidade alcançável.** F3 exige servidor online
10. **Adaptação ao idle.** src/server/local.js e net/transport.js já separam as camadas.
11. **Casos de teste.**
   - —
12. **Evidências.** [INFERIDO]; [CANARY] maxPacketsPerSecond=25
13. **Lacunas.** nenhuma registrada

### SYS-12.04 — Propriedade intelectual e substituição de assets
<a id="sys-1204"></a>

Categoria: Transversais (dados, determinismo, IP, testes) · Referência: 15.40.bc14e9 · Milestone: **TR** · Esforço G · Peso 15 (impacto 5 × frequência 3) · Risco alto

1. **Descrição.** Propriedade intelectual.
2. **Regras e estados.**
   - Sprites, sons, textos, nomes de NPC/quests e mapa são da CipSoft: uso local ok, release público exige substituição.
   - Mecânicas e fórmulas não são protegidas como expressão, mas nomes de itens/criaturas são marca/texto da CipSoft: [INFERIDO] revisar com advogado antes do release.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** —
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** bloqueado para release público
8. **Estado no idle-v1.** parcial — docs/sprites-locais.md
9. **Fidelidade alcançável.** F4 bloqueado (IP/dado)
10. **Adaptação ao idle.** Manter catálogo de assets com coluna 'origem' e 'substituto'.
11. **Casos de teste.**
   - —
12. **Evidências.** [INFERIDO]
13. **Lacunas.** nenhuma registrada

### SYS-12.05 — Suíte de testes oráculo e simulação Monte Carlo
<a id="sys-1205"></a>

Categoria: Transversais (dados, determinismo, IP, testes) · Referência: 15.40.bc14e9 · Milestone: **M25** · Esforço M · Peso 15 (impacto 5 × frequência 3) · Risco baixo

1. **Descrição.** Testes oráculo e simulação.
2. **Regras e estados.**
   - oraculos_testes.json → testes unitários gerados.
   - Monte Carlo de loot e dano comparando distribuições (KS test ou tolerância por bin).
   - tools/progress-report.mjs como teste de balanceamento.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** oraculos_testes.json
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — npm test; tools/progress-report.mjs
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - 58 oráculos neste pacote.
12. **Evidências.** [INFERIDO]
13. **Lacunas.** nenhuma registrada

### SYS-12.06 — Localização PT/EN
<a id="sys-1206"></a>

Categoria: Transversais (dados, determinismo, IP, testes) · Referência: 15.40.bc14e9 · Milestone: **M25** · Esforço M · Peso 6 (impacto 2 × frequência 3) · Risco baixo

1. **Descrição.** Localização PT/EN.
2. **Regras e estados.**
   - Nomes de itens/criaturas em inglês original; UI em PT-BR/EN.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** —
5. **Interações.** — Depende de: —.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** offline determinístico
8. **Estado no idle-v1.** parcial — prefs.js LANGUAGES
9. **Fidelidade alcançável.** F1 replicável 1:1
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [INFERIDO]
13. **Lacunas.** nenhuma registrada

### SYS-12.07 — Telemetria e métricas de balanceamento
<a id="sys-1207"></a>

Categoria: Transversais (dados, determinismo, IP, testes) · Referência: 15.40.bc14e9 · Milestone: **M36** · Esforço M · Peso 6 (impacto 3 × frequência 2) · Risco baixo

1. **Descrição.** Telemetria de balanceamento.
2. **Regras e estados.**
   - XP/h, lucro/h, mortes por hora, por hunt e vocação; anonimizada quando online.
3. **Fórmulas e constantes.**
   - —
4. **Dados necessários.** —
5. **Interações.** — Depende de: SYS-12.03.
6. **Tempo e aleatoriedade.** —
7. **Infraestrutura.** exige servidor
8. **Estado no idle-v1.** ausente
9. **Fidelidade alcançável.** F2 replicável com dado estimado
10. **Adaptação ao idle.** —
11. **Casos de teste.**
   - —
12. **Evidências.** [INFERIDO]
13. **Lacunas.** nenhuma registrada
