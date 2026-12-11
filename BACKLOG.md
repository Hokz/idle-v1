# Backlog (fora do escopo da V1)

Ideias que apareceram durante o desenvolvimento e ficam para depois.

- O autor do DawnLike pede que o sprite "Platino" (Reptile0, linha 12) apareça escondido no jogo,
  como easter egg. Não é exigência da licença.
- Sprites maiores (32x32) para bosses, ou um efeito de escala/brilho para diferenciá-los dos monstros comuns.
- Mapa: o M8 trouxe a grade 2D em SQM. Ficam para depois: chão e cenário por hunt, andares (z), mapas
  desenhados com `src/map/` e `assets/maps/`.
- ~~Aviso de descanso automático configurável~~: o descanso entre criaturas foi removido no M24.4 (o personagem vai direto para a próxima criatura; a regeneração natural continua fora de combate, no lobby e andando). Sem o descanso, criaturas fora do alcance de aggro quase nunca vagam numa hunt (todas da sala vêm atrás do personagem).
- Raridade e atributos aleatórios nos itens (M2 usa atributos fixos).
- Efeito da comida (cheese, ham, meat): hoje é só loot para vender.
- (G3) Perda de itens ao morrer: feita no G3 (mochila e equipamento, pelas bênçãos).
- Amulet of Loss (protege os itens uma vez): não existe ainda; as bênçãos já protegem (G3).
- Meta "duas hunts acima morre em menos de 1 min" vale sem poções: com poções e gold o personagem aguenta mais, mas gasta poções sem lucro. As hunts acima do level ficam bloqueadas na tela de qualquer forma.
- Trocar de hunt sozinho quando o level libera uma melhor (hoje o personagem fica na hunt escolhida, inclusive offline).
- (G3) Stamina feita; falta mostrar o ícone ui.icon_stamina na barra (hoje aparece na janela Skills).
- Chefes com ataques especiais e sprites maiores; hoje usam as mesmas regras de combate dos monstros.
- Forja: Sliver e Exalted Core são negociáveis entre jogadores na especificação; sem market, ficam como itens comuns (dependência bloqueada).
- Forja: Sliver e Exalted Core usam por enquanto os sprites de Small Diamond e Small Ruby; falta arte própria.
- Forja: Find Fiend (magia que aponta a fiendish mais próxima) depende de magias. Com fiendish sorteada por sala (decisão de 2026-12-09) ela perde parte do sentido.
- Forja: influenced some no server save; o jogo não tem server save (as criaturas da sala já somem ao morrer, trocar de hunt ou recomeçar a rodada).
- Forja: dust de party (logout block, 30 campos, andares) depende de party.
- Forja: Premium não existe; `FREE_DUST_TEST` em `src/data/forge.js` libera o dust para conta free e deve ser desligado quando houver Premium.
- Forja: a chance do bônus "Dust enchido até o limite" não existe no Canary; fica em 0 (`FUSION_BONUS_DUST_FILLED`) até o usuário decidir.
- Forja: Exaltation Overload acontece no global em datas anunciadas; o jogo ainda não tem calendário de eventos, então é uma chave em `src/data/forge.js` (desligada).
- Magias (M12): ficaram de fora as de suporte (haste, buffs, utamo vita, summons, invisibilidade), runas, conjurações, dano contínuo (utori), cura de outros e de party (exura sio, utura mas sio), Recovery/Intense Recovery, Shield Bash/Shield Slam (usam a defesa do escudo), as de level 300 da Wheel of Destiny e o Monk.
- Ataque melee/distance/wand (M13): a linha de visão é ignorada (atira por cima de árvores e paredes); enquanto atira de longe andando, não solta magias (só no combate de perto); não existe skill de fist (socos usam skill 10 e não treinam); só a arma inicial é dada (o resto do kit do Canary, como armadura e mochila, não); a munição é implícita e infinita (arco usa arrow, besta usa bolt); armas sem equivalente no Tibia usam os números de uma arma real parecida (campo ref em src/data/weapons.js); a Steel Axe inicial do knight virou Short Sword (a mais parecida que existe no jogo).
- Magias: as criaturas ainda não têm resistência ou fraqueza a elementos; hoje todo elemento causa dano cheio.
- Magias: Death Echo aplica o eco de 50% na hora; no Canary ele cai 1 s depois na mesma área.
- Magias: áreas diagonais (AREADIAGONAL_*) não entram; o personagem só olha para 4 direções. Front Sweep e Lesser Front Sweep usam a área WAVE6 do Canary, que pega só as 2 SQM ao lado do personagem; vale conferir no Tibia global.
- Magias: Avatar of Steel/Light/Storm/Nature (level 300, Wheel) não existem; o Avatar só vem pelo Transcendence da forja.
- Magias: o personagem não regenera mana durante o combate (regra do M1); no Tibia a regeneração continua lutando.
- Magias: Premium não existe; `SPELL_PREMIUM_TEST` em `src/data/spells.js` libera as magias Premium para conta free.

- Combate pelo Tibia global (M14, spec v2 do usuário): bloco 1 (ataque) feito. As criaturas usam vida, XP e melee reais, mas ainda não as magias delas (waves, beams, campos) nem veneno. Chance de acerto: tabela da wiki com teto 75 (arremesso) e 90 (arco); os valores fixos do Canary (spear 76, arrow 91, bolt 87, assassin star 96) não são usados. Sem munição elemental, sem armas com elemento e sem proficiência (o código já trata os três).
- Combate M14.2 (defesa): nenhum item do jogo tem proteção % ainda (o fluxo aceita `protection: { fire: 5 }` no item). A defesa do escudo entra crua na fórmula da wiki (o teste da spec dá 64 sem o ×1,3); os 130% só entram na mitigação, como no Canary. O fator de mini boss (10x) vale para vida, dano e armor, não para a defesa. Sem Wheel of Destiny (bônus de mitigação 0).

## M14.3 crítico (bloco 3 de 4)
- Crítico base para todos [WIKI]: 5% de chance, +10% de dano; rolagem uniform(1,10000) <= chance [CANARY combat.cpp]. Vale para ataque básico e magias de ataque (uma rolagem por magia), antes do Onslaught (+60%), que pode vir junto. Ajustes: grupo "Crítico".
- Sem itens/imbuements de crítico ainda (BACKLOG).

## M14.4 skills (bloco 4 de 4)
- Skills separadas como no Tibia [WIKI]: magic, fist, club, sword, axe, distance, shielding, para todas as vocações. Cada arma treina e bate com o próprio skill (tipo do items.xml do Canary); sem arma treina fist; wand/rod não treina skill.
- Custo [WIKI]: skill N = A·b^(N−11), magic level N = A·b^(N−1); A: magic 1600, fist/club/sword/axe 50, distance 25, shielding 100; multiplicadores b da tabela da wiki; velocidade 1x. Tudo em Ajustes, grupo "Skills".
- Save v15: o antigo melee vira sword, axe e club; os outros skills começam em 10.
- Magias de knight/paladin usam o skill da arma (Canary getWeaponSkill).

## M16.1 início no level 1 (Tibia global)
- Todo personagem começa no level 1 com 150 HP e 55 mana [CANARY vocations.xml id 0 e lib/others/dawnport.lua]; até o level 8 ganha 5 HP e 5 mana por level, depois os ganhos da vocação (o level 8 continua com 185 HP e 90 mana).
- Kit inicial do Dawnport [CANARY dawnport_vocation_trial.lua]: knight dagger + wooden shield; paladin bow; sorcerer The Scorcher (4-8 fire, level 1) + Spellbook of the Novice (defesa 8); druid The Chiller (4-8 ice) + spellbook. Mais um set de couro (leather helmet, leather armor, leather legs, leather boots). O global dá coat no lugar da leather armor; o usuário pediu set de couro.
- Equipamentos tier 0 não pedem level (como no Tibia). Hunt de Rats a partir do level 1. Saves antigos não mudam.
- Não incluído: poções iniciais do Dawnport.

## M16.2 balanceamento das criaturas
- Os valores do Tibia global de cada criatura ficam como estão. Três fatores por criatura multiplicam no jogo: vida (não mexe no XP), dano do melee, armor e defesa. Os chefes usam a média já com os fatores. Tudo editável em Ajustes > Criaturas.
- Ajustado com tools/progress-report.mjs (personagem novo, level 1, caçando sozinho na maior hunt liberada). Antes: 18 a 36 mortes por hora em Rats e level 12-14 em 8 h. Depois: level 21-28 em 8 h e de 2 a 31 mortes no total.
- O dano caiu para 10% do global a partir de Rotworms. O motivo principal são as salas cheias (até 21 criaturas atacando juntas).
- Hunts de level 60+ foram calibradas com skills estimados, porque a simulação não chega lá.
- Ainda fraco: knight sobe mais devagar que as outras vocações, e sorcerer com wand de fogo não fere Dragons e Demons (imunes a fogo).
- M16.3 (usuário, 2026-12-10): Rats e Rotworms com no máximo 4 criaturas por sala até a sala do boss. Editável em Ajustes > Hunts (0 = sem limite). Rotworms com armor/defesa 0,2, para o knight ainda ferir o mini boss (armor x10). Em 8 h: knight L21 (25 mortes), paladin L28 (8), sorcerer L30 (0), druid L29 (6).
- M16.4 (usuário, 2026-12-10): mana 0 no level 1 e, a partir do level 2, o ganho da vocação (knight 5, paladin 15, mages 30 por level). O global tem 55 e +5 até o 8; a regra do usuário vale. HP segue o global (150, +5 até o 8).
- M16.5 (usuário, 2026-12-10): HP também usa o ganho da vocação desde o level 2 (knight 15, paladin 10, mages 5), a partir de 150 no level 1. Level 8: knight 255, paladin 220, mages 185.
- M19 (hunts de level baixo): druid com Snakebite Rod (terra) não fere Wasps nem Tarantulas (terra 100% no global) e fica preso na sala até trocar de arma; o equipar automático escolhe pelo ataque, não pelo elemento. Decidir junto com a análise das armas elementais.
- M19: as metas "2 hunts acima matam em < 1 min" do simulate ficam "fora" para as hunts novas, porque elas estão a 1-2 levels de distância uma da outra (informativo).
- Reorganização (M20): vários personagens por conta (hoje "Novo personagem" substitui o atual).
- Reorganização (M20): cada equipamento ocupar um espaço próprio na mochila, como no Tibia (hoje itens iguais do mesmo tier empilham); muda a regra dos 40 espaços.
- Reorganização (M20.3): janelas também no celular (hoje o celular continua com abas, como combinado); arrastar janela por toque.
- Reorganização (M20.5): lobby com andar na diagonal, caminho desenhado ao clicar, destaque da célula sob o mouse e nomes maiores na tela do celular.
- Reorganização (M20.5): "Jogadores no lobby" e a aba "Local" do console ficam reservadas e desligadas até o jogo online; outros jogadores andando no lobby entram aí.
- Reorganização (M20.5): editor de mapas abrir assets/maps/lobby.json (gi.map 1.1 com camada collision) e o jogo ler o lobby do arquivo em vez de src/data/lobby.js.
- M21.2: munição consumível com slot de verdade (as runas entraram no G2).
- M21.2: a lista de reabastecimento não troca sozinha para a poção melhor ao subir de level (antes seguia a barra padrão); talvez um aviso "há poção melhor disponível".
- M21.3: arrastar itens entre containers (mochila, loot, loja, equipamento).
- M21.4: Soul points e capacidade (Cap) não existem no motor; as caixas do equipamento mostram "—".
- M21.4: seguir/parado e PvP: botões no equipamento ficam desligados ("Em breve"). As posturas passaram a funcionar no M23.1 (modos de luta do Canary).
- M21.5: magias de ataque e cura do wiki que o jogo ainda não tem (docs/ref/auditoria_magias.md, seção 3): Shield Bash, Shield Slam, Fair Wound Cleansing, Inflict Wound, Executioner's Throw, Recovery, Intense Recovery, Heal Friend, Mass Healing, Nature's Embrace, Restoration, Gift of Life, Curse, Electrify, Ignite, Envenom, Holy Flash, Divine Grenade, Ice Burst, Terra Burst e as curas de status (Cure Poison, Cure Bleeding, Cure Burning, Cure Curse, Cure Electrification). E a vocação Monk.
- M21.5: as Vocation Adjustments de 2026 removeram os modos de combate (ofensivo/balanceado/defensivo) e deram +20% de ataque a todos, +30% de defesa de escudo e +60% de spellbook. Mexe na fórmula de combate do M14: fazer como marco próprio.
- M21.5: fórmula de dano pela base power: a CipSoft não publicou a conta base power -> dano; o jogo segue com as fórmulas do Canary. docs/ref/dano_vs_basepower.md mostra as magias mais longe da mediana da vocação, para decidir depois.
- M21.5: o arquivo do wiki traz Ethereal Barrage com "secondaryCooldownS: 2" sem grupo secundário; o jogo segue sem grupo secundário (mesmo que o wiki declara no grupo).
- M22.3: anéis com duração (Sword/Club/Axe Ring 30 min, Ring of Healing), amuletos com cargas (Protection Amulet 250, Dragon Necklace 200), velocidade (Boots of Haste +20) e a regeneração do Ring of Healing: o motor ainda não modela; hoje o anel dá o skill sem acabar e Boots of Haste/Ring of Healing não fazem nada.
- M22.3: defesa de escudos e spellbooks veio do TibiaWiki, que já traz os valores depois das Vocation Adjustments (+30% escudo, +60% spellbook). Quando o marco das Vocation Adjustments for feito, NÃO aplicar esse aumento de novo.
- M22.3: preço de venda dos equipamentos continua o do tier (TIER_VALUE); o preço real de NPC vem com os preços de loot (M22.4).
- M22.3: a sprite real de cada equipamento (tibiaId no item) só existe no modo local; na versão pública fica a arte provisória da chave antiga (item.dark_blade etc.).
- M22.4: magias das criaturas: feito no M23.1 (ataques do script Canary, src/data/monster-attacks.js); o que ficou de fora está na seção M23.1.
- M22.4: `speed` das criaturas: usada desde o M23.1 no passo (Creature::getStepDuration).
- M22.4: comidas que agora caem do loot (Cherry, Cookie, Dragon Ham, Fish, Fire Mushroom, Green Mushroom) entram como loot comum; só o Cheese é comida no sistema de alimentação.
- M22.4: itens só de Monk (Light Bandana, Monk Robe) caem como loot comum, porque o jogo ainda não tem Monk.
- M22.4: Ice Rapier tem 1 carga no Tibia; aqui não quebra.
- M22.4: drops de evento ("Anniversary Calendar Bonus") do wiki ficaram de fora do loot normal.
- M22.4: equipamentos que só vêm do loot usam a arte provisória do tipo (espada, escudo, capacete...) até ter sprite; a loja e os chefes continuam com a lista antiga de equipamentos por tier (tierGear sem os itens do loot).

## M22.6 (tela inteira e janelas)
- Tema de borda por hunt (água, terreno próprio): hoje a borda decorativa usa parede + chão com pedras para todas as hunts e grama com pedras no lobby, porque o catálogo só tem tile.floor, object.wall e object.boulder. Trocar por arte de tema quando houver.
- Recolher o console (o spec permite): hoje ele fica sempre visível embaixo; Ctrl+H esconde barras, janelas soltas e o painel central.

## M23.1 (combate pelo Canary main 666a60f6)
- Ataques de criatura não importados (listados em docs/ref/ataques_divergencias.md): ~~condições~~ (importadas no G1), campos (firefield, poisonfield), speed/paralyze, invisibilidade, magias com nome (ex.: "diabolic imp skill reducer"), cura das criaturas (monster.defenses) e invocações.
- Área das magias das criaturas simplificada: onda/raio acerta se o personagem está até `length` SQM; bola em volta da criatura, até `radius`; magia com alvo, até `range`. Sem desenho da área na tela (só o tiro).
- A criatura que o personagem está atacando (alvo) fica parada no SQM dela: não foge, não dança nem recua para manter distância; as outras seguem as flags do script.
- Skill shielding: continua +1 por melee recebido (o Canary treina em onBlockHit/shieldBlockCount); conferir junto com a revisão de treino.
- O contador de bloqueios começa em 2 (pedido do spec); no Canary começa em 0 e enche em 2 s.
- runHealth é proporcional à vida da criatura no jogo (fatores de balanceamento, sala, mini boss), não o número absoluto do script.
- Magias sem script na main 666a60f6 (Death Echo, Divine Barrage, Ethereal Barrage, Forked Glacier, Forked Thorns) mantêm a fórmula anterior.
- Os fatores BALANCE (vida, dano, defesa) de src/data/monsters.js continuam os do usuário; com as magias das criaturas e as fórmulas novas o dano recebido mudou (tabela no PR do M23.1), rebalancear se ele quiser.
- Velocidade do chão fixa em 150 (grama) para o passo das criaturas; o personagem continua com PLAYER_STEP_MS.

## M23.2 (Vender tudo)
- "Nunca vender" é por item (id), vale para qualquer tier. Lista por tier fica para quando pedir.
- O botão antigo "Vender todo o loot de criatura" saiu: a janela faz o mesmo com Marcar tudo.
- O refill agora acontece ao sair do lobby para a hunt (e na volta ao lobby). Durante a hunt não compra (AUTO_REFILL_IN_HUNT = 0 fixo no código).

## M23.3 (lista de loot)
- Só existe o modo "Pegar tudo, menos a lista negra". Outros modos (lista branca, por valor mínimo) ficam para depois; a escolha já está no seletor de Ajustes.
- Capacidade (peso) ainda não existe: quando entrar, a checagem vai em `shouldLoot` (src/engine/loot.js).
- "Não pegar este item" pelo tooltip: feito no M23.4 (balão aberto por pressão longa no toque ou Alt+clique no PC).
- O item ignorado não aparece no chão/corpo na tela (o jogo não desenha corpos com loot).

## M23.4 (tooltip de item)
- Peso (oz): nenhum item tem peso nos dados ainda; a linha aparece sozinha quando `weight` existir (junto com a capacidade).
- O balão que segue o mouse não recebe clique (some ao sair do item). Os botões "Não pegar este item" / "Nunca vender" ficam no balão aberto: pressão longa no toque, Alt+clique no PC.
- Bônus de tier (Onslaught, Ruse...) não aparecem no balão; continuam na linha de efeitos do Equipamento.

## M23.6 (editor de hotkeys)
- No toque, arrastar da Mochila para a barra não funciona (a célula da mochila precisa rolar a página). No celular: aba Hotkeys (arrastar ou tocar no atalho e depois na magia/item) ou "Pôr na barra" na Mochila.
- (G2) A aba Itens do editor de atalhos agora lista também as runas da mochila.
- Os comandos antigos setHotkey/moveHotkey saíram (a tela usa hotkeySet/hotkeySwap/hotkeyClear); as funções do motor continuam para os testes e o uso interno.

## M24.1 (experiência no padrão global)
- (G3) Stamina do Tibia feita (src/engine/death.js).
- Criatura boosted do dia (x2 de XP e loot).
- Prey (bônus de XP por criatura).
- XP boost da loja (XP_BOOST = 0).
- Sem o bônus de sala, as salas finais ficaram mais fáceis (vida e dano iguais à sala 1); o balanceamento não foi mexido.

## M24.2 (números do cliente)
- Fonte do cliente: só é usada quando o jogador tiver os arquivos em local-sprites/fonts/ (verdana-11px-rounded.otfont + verdana-11px-rounded_cp1252.png, do OTClient). Sem eles, Verdana bold 11 px com contorno de 1 px em 8 direções. Os arquivos nunca vão para o repositório.
- Crítico: o catálogo não tem efeito de crítico do cliente; desenho original (raios dourados por 300 ms) no SQM. Trocar por sprite de efeito quando houver no catálogo.
- O texto do canto (sala) e o aviso do meio continuam em Verdana do navegador.
- Bestiary (C1): saves anteriores à versão 29 começam com 0 kills por criatura; as mortes de antes nunca foram registradas e não há como reconstruí-las.
- Bestiary (C1): o crédito da kill no global exige dano nos últimos 5 minutos [WIKI Cyclopedia]; no jogo single player toda morte conta para o personagem. Summons (que não contam) não existem ainda.
- Bestiary (C2): nenhuma criatura do jogo é Very Rare hoje. Se entrar uma, `tools/import-bestiary.mjs` lê as contagens do script do Canary (`CANARY_DIR=...`); sem o Canary usa 2/3/5 kills provisórias [INFERIDO], com aviso.
- Bestiary (C2): conferido com o Canary (Hokz/canary 666a60f, `monster.Bestiary`): as 30 criaturas do jogo batem com a tabela da wiki em kills, charm points, raceId e classe. Nenhuma divergência.
- Bestiary (C2): charm points acumulam, mas os Charms em si são o C4.
- Boosted Creature (C3): durante eventos de double XP / rapid respawn, criaturas Hard e Challenging não podem ser boostadas [WIKI Boosted_Creature]. O jogo ainda não tem eventos.
- Boosted Creature (C3): o jogo tem 29 criaturas elegíveis (Snake não tem loot), menos que os 30 dias de espera; quando todas estão em espera, sai a boostada há mais tempo [INFERIDO]. O global tem centenas e nunca esvazia.
- Boosted Creature (C3): respawn ×2 no Canary divide o intervalo de respawn por 2 (spawn_monster.cpp). O jogo não tem respawn (a sala é preenchida na entrada), então a boostada pesa ×2 no sorteio das criaturas da sala [INFERIDO].
- Boosted Creature (C3): boosted boss (Bosstiary) fica para o C9. O histórico do sorteio começa em BOOST_EPOCH_DAY (2026-12-10); a criatura do dia é a mesma para qualquer save, mas não é a mesma do Tibia global.
- Server save (C3): a virada de dia só sorteia a boosted por enquanto; prey (C6) e weekly tasks (C7) entram em serverSave (src/engine/world.js).

## Cyclopedia e visual do cliente (D1–D3, 2026-12-10)
- Abas da Cyclopedia ainda sem sistema, com o lugar reservado na ordem do cliente: Itens, Charms (C4), Mapa, Casas (fora de escopo), Bosstiary (C9).
- Ícones 20x20 de cooldown e os 11 ícones de grupo (spellgroup-icons-20x20) quando a janela de magias mostrar grupo e cooldown lado a lado.
- Arquivo Mágico: texto de descrição de cada magia (hoje é gerado dos dados), runas e magias de suporte (os filtros já existem).

## Charms (C4)
- Minor Charms (Cripple, Numb, Cleanse, Bless, Scavenge, Gut, Adrenaline Burst, Fatal Hold, Void Inversion, Vampiric Embrace, Void's Call): bloco C5. Mesmo com o C5, ficam sem efeito até existir o sistema de que dependem: Cripple e Numb dependem das condições (SYS-03.04; o G1 trouxe as condições e o Cleanse, mas Cripple/Numb pedem paralyze e mana drain do personagem sobre a criatura); Bless já funciona (G3: reduz a perda de XP e skills na morte pela criatura escolhida); Scavenge e Gut dependem de skinning, que não existe; Fatal Hold depende de criaturas que fogem com pouca vida por tempo; Void Inversion depende do mana drain com charm; Vampiric Embrace e Void's Call dependem de life/mana leech em equipamento (SYS-02.06). Adrenaline Burst depende de velocidade do personagem na hunt.
- Premium e Store não existem: `CHARM_EXPANSION_TEST` (Ajustes > Charms) dá a Charm Expansion (todos os charms ativos e 25% de desconto para remover). Sem ela, 2 charms ativos (`CHARM_SLOTS_FREE`); o limite de 6 do Premium não existe.
- Charm Upgrade (poção do Tibiadrome, +5% na chance dos ofensivos) e "Reset all charms" do Canary não existem.
- Magias de área: o charm ofensivo dispara uma vez por magia, só no alvo principal (a criatura atacada, ou a primeira atingida), como pede a especificação do C4. No Canary cada criatura atingida rola a sua chance (game.cpp applyCharmRune é chamado por criatura); a 15.25 só limitou a munição de área do auto-ataque, que o jogo não tem.
- Chances de Dodge, Parry e Carnage: rolagem uniforme com a chance da wiki (5/10/11%). O Canary usa normal_random(1, 10000), que concentra no meio e deixa a chance real bem menor que a publicada.
- Wound, Enflame e os outros elementais usam o limite do Canary (2x o level do personagem, antes da resistência). Overpower e Overflux: 8% da vida da criatura. Carnage: 6x o level. Parry reflete o dano que o personagem tomou (depois da defesa e armadura dele), neutro, sem armadura da criatura (o Canary passa checkArmor = false; a wiki diz que a armadura reduz).

## Minor Charms (C5)
- Personagem promovido ganha 100 Minor Charm Echoes [WIKI Minor_Charms]: o jogo não tem promoção, então ninguém recebe.
- Os 11 minor charms já são comprados com echoes e atribuídos (estágio 2 do Bestiary, um minor + um major por criatura), mas nenhum tem efeito ainda: veja em "Charms (C4)" o sistema de que cada um depende.
- Saves do C4 recebem na migração os echoes dos estágios de major já comprados (50/100/200 por estágio).

## Prey (C6)
- Premium e Store não existem: `PREY_SLOTS_TEST` (Ajustes > Prey) abre os 3 slots; com 0 fica só o slot free.
- Prey Wildcards não existem (Store e recompensa diária): sem troca de bônus, sem escolher a criatura fora da lista, sem reroll automático nem trava do bônus. O bônus de um slot é sorteado como no Canary (tipo qualquer dos 4, valor 2 a 10) e fica até o fim das 2 horas.
- Lista grátis: a wiki diz 20 horas por slot; aqui é uma por dia de server save em cada slot (`PREY_FREE_REROLL_DAYS`), porque o motor não lê relógio. Paga: 150 gold por level (a wiki; o Canary usa 200).
- Faixas de level baixo, médio e alto da lista: as criaturas elegíveis (as do boosted) por XP em 3 terços. A wiki não publica o critério; o Canary usa as estrelas do Bestiary e o level do personagem.
- Prey Hunting Tasks antigas e os pontos de hunting task foram substituídos pelo Task Board (C7).

## Task Board (C7)
- Chance de Silver (10%) e Gold (3%) de uma bounty task: a wiki não publica; `BOUNTY_SILVER_CHANCE` e `BOUNTY_GOLD_CHANCE` em Ajustes > Task Board.
- Reroll de bounty: primeiro o reroll token; sem token custa `BOUNTY_REROLL_POINTS` (5, [DESCONHECIDO]) bounty points.
- Upgrades do Bounty Talisman: custo linear [DESCONHECIDO] (`TALISMAN_STEP_COST` x nível, `TALISMAN_STEPS` passos até o teto da wiki: +50% dano, +50% life leech, +50% loot, +100% progresso no Bestiary).
- Life leech do talismã: o jogo ainda não tem life leech; o upgrade compra, aparece na janela e fica sem efeito até existir.
- Preferir e evitar criaturas no sorteio da bounty: não implementado.
- XP da bounty task [INFERIDO]: a fórmula da wiki da weekly (por level) com teto por dificuldade (200k, 800k, 3M, sem teto).
- Weekly: 6 kill + 6 entrega; com Store seriam 9 de cada. Quantidade de kills das weekly kill tasks [DESCONHECIDO]: a faixa da bounty da dificuldade. Quantidade das entregas: `DELIVERY_COUNT` (10 a 20).
- Entrega de weekly no lobby [PROPOSTA]: dá a XP na hora; sem Soulseals, Hunting Task Points nem loja de tasks.
- O slot extra do talismã ocupa o lugar do Soul box na grade do equipamento; a arte do talismã é provisória (bone amulet).
## Echo Raids e Echo Warden (F1, 2026-12-10)
Valores que a wiki não publica [DESCONHECIDO]; todos são constantes em `src/data/balance.js` (grupo "Echo Raids" em Ajustes):
- Chance de uma morte disparar uma raid: a wiki diz "small chance". `ECHO_TRIGGER_CHANCE` = 0,5% [INFERIDO].
- Divisão entre o pacote de 8 normais e o de 4 influenced: `ECHO_NORMAL_SHARE` = 50% [INFERIDO].
- Força do Echo Warden ("versão mais forte"): `ECHO_WARDEN_HP_FACTOR` 3x vida e `ECHO_WARDEN_DMG_FACTOR` 1,5x dano, estimativa.
- Raio e força do fortalecimento ("empower nearby monsters"): `ECHO_EMPOWER_RADIUS` 5 SQM e `ECHO_EMPOWER_FACTOR` +25% de vida e dano [INFERIDO].
- Divisão entre Lesser, Proficiency e Greater Proficiency Catalyst: `ECHO_CATALYST_WEIGHTS` 70/25/5 [INFERIDO].
- Preço a NPC do Basic Imbuement Scroll e dos três catalysts: a wiki marca "Negotiable" (só mercado); valor 0, não vendem.
Outras lacunas e decisões:
- "Ter o bestiary da criatura" (chance do Warden dobra) foi lido como entrada completa, estágio 3 [INFERIDO].
- A subárea do Tibia virou a hunt [PROPOSTA]: o server save sorteia a hunt do dia (`echo:<dia>`) e a raid dela nasce quando uma sala daquela hunt enche. Raids de morte nascem em cima do corpo; quem sai da sala deixa as criaturas da raid para trás (as salas são montadas na entrada).
- XP e loot comum do Warden: a wiki não diz; hoje ele dá a XP e o loot da criatura base, mais o scroll e o catalyst.
- Basic Imbuement Scroll e os catalysts entram sem uso e sem ocupar a mochila: o jogo ainda não tem imbuements (SYS-05.06) nem weapon proficiency (SYS-01.14). Usam por enquanto sprites de outros itens no pack próprio; o pack local mostra os do cliente pelo tibiaId (o scroll ainda sem tibiaId).
- Conquistas Echo Initiate, Echo Hunter, Echo Conqueror e Echo Walker: o jogo não tem conquistas.
- Party: a wiki dá o primeiro Warden a todo jogador que causou dano; aqui é single player.
## Bosstiary e boss do dia (C8, 2026-12-10)
- Categoria do boss [PROPOSTA]: a regra fiel é pelo cooldown do boss (Bane cai mais de uma vez em 20 h, Archfoe uma vez a cada 20 a 48 h, Nemesis mais raro) [WIKI Bosstiary_Categories]. O jogo tem um cooldown só (20 min), então a categoria vem do tier da hunt: 0-1 Bane, 2-3 Archfoe, 4-5 Nemesis (`BOSSTIARY_ARCHFOE_TIER`, `BOSSTIARY_NEMESIS_TIER` em Ajustes > Bosstiary).
- Boss do dia sem espera para repetir [INFERIDO]: a wiki não cita um cooldown como os 30 dias da criatura. `BOOSTED_BOSS_COOLDOWN_DAYS` = 0 (Ajustes > Bosstiary) liga uma espera se quiser.
- Boss slots não existem: no global o bônus de loot dos pontos só vale para os 2 bosses dos slots; aqui vale para todos os chefes (como pede o C8). O boss do dia usa +250% no lugar do bônus dos pontos, e o boss com os 3 estágios ganha +25 [CANARY reward_chest.lua, getBossBonus].
- Como o bônus entra [CANARY reward_chest.lua]: 1 + bônus/100 rolagens; a fração é a chance de mais uma; as rolagens extras só pegam equipamento (o ouro não muda).
- Saves antigos: o Bosstiary começa vazio; as mortes que já estavam em `bossKills` pagam os estágios na próxima morte daquele boss.
- Sem troca de boss points por nada (remoção de slot, Boss Bonus da loja): o jogo não tem slots.
## Soulpit, Soul Cores e Animus Mastery (C9, 2026-12-10)
Valores que a wiki não publica; constantes em `src/data/balance.js` (Ajustes > Soulpit):
- Chance de Soul Core por kill de criatura comum: `SOUL_CORE_CHANCE` 0,5% [DESCONHECIDO]. A wiki e o Canary só dão core em kill de fiendish; a fiendish usa `SOUL_CORE_FIENDISH_CHANCE` 15% [WIKI Soul_Core "15% a 20%"]. O Canary sorteia < 5% e, em 85% dos casos, um core de outra criatura da mesma classe; aqui é sempre da própria espécie (a "chance rara" de outra espécie fica para depois).
- Resiliência inicial: a wiki só diz que começa alta e cai até o normal. `SOULPIT_RESILIENCE_START` 3 (dano recebido dividido por 3 ao nascer) caindo linear até 1 em `SOULPIT_RESILIENCE_MS` 30 s [DESCONHECIDO]. Aplicada como dano recebido, depois do teto de 30% de mitigação (com 3x a mitigação a criatura de 40 stacks já bateria no teto).
- Enrage: as faixas de resistência por vida são do Canary (90% / 75% / 60% / 40% do dano recebido; a última faixa do Canary nunca é usada por um teste invertido, aqui vale). O dano a mais é [DESCONHECIDO]: `SOULPIT_ENRAGE_DAMAGE` +50% com a vida em 0, linear.
- Overpower: 50% de chance de crítico e +25% de dano [CANARY soulpit.lua], editáveis.
- Oppressor (Hexed, Feared+Rooted, Powerless) não existe. Desde o G1 há Feared e Rooted (conditions.js, 3000 ms no soulpit_opressor.lua do Canary); faltam Hexed e Powerless. O boss sorteia entre Enrage e Overpower.
- Prêmio das 758 vitórias (Large Obelisk): só o contador e `SOULPIT_LARGE_OBELISK_RUNS`; o item não existe no jogo.
Outras decisões:
- Acesso pelo lobby [PROPOSTA] (sem obelisco de Hrodmir): a janela Soulpit (também aba da Cyclopedia) começa o desafio; o personagem vai para a sala 1 da hunt da criatura e as ondas nascem ali. Sair para o lobby durante o desafio conta como derrota.
- XP: a criatura final dá 29x (wiki: +2800%; o Canary usa 28x). As das ondas não dão XP, como no Canary (`setSkillLoss` só na de 40 stacks).
- Pausa entre ondas: 4 s [CANARY timeToSpawnMonsters].
- Stacks 15 e 40: vida, dano e defesa pela fórmula do Canary (vida +(15n+35)%, dano +0,35+0,1(n−1), defesa +10% por stack), que dá a mesma tabela de 1 a 5 stacks e de fiendish do jogo.
- Soul Prism, fusão de dois Soul Cores, conquista Soul Crusher, título Master of Souls e níveis de referência das criaturas do pit: não implementados.
- Soul Cores sem id no items.xml do Canary (Wolf, Winter Wolf, Wasp, Troll): sem tibiaId; o pack local mostra a arte própria.

## G1 — Condições (SYS-03.04)

- Fora de escopo: `agony` (só existe nos Darkfields da Rotten Blood, que o jogo não tem) e `drowning` (não há água).
- Ataques "speed" com speedChange negativo (paralyze do Demon, 30 s) não são importados: o personagem não tem velocidade própria (passo fixo PLAYER_STEP_MS). O motor já aceita `paralysed` com `speedChange` (o passo fica 1/(1 + speedChange/1000) mais lento, [INFERIDO]).
- Campos (firefield, poisonfield, energy field) e as condições que deixam no chão: o jogo não tem objetos de campo no mapa.
- Magias de dano contínuo do personagem (utori: Ignite, Envenom, Electrify, Curse, Inflict Wound...): o motor já aplica a condição na criatura e credita a morte ao personagem; faltam as magias em src/data/spells.js.
- Rooted: a wiki fala de "imunidade curta" depois, sem valor; o Canary não tem essa imunidade, então é 0 (docs/ref/tibia_conditions.json).
- Cursed: a curva que cresce é a da wiki; o Canary (curse.lua) usa uma lista que decresce. O percentual de crescimento e o pico vêm do script de quem aplica (nenhuma criatura do jogo aplica cursed ainda).
- Freezing: intervalo 8000 ms [INFERIDO] ("8 de dano a cada 4 turnos" na wiki; o Canary não tem valor padrão).
- Ícones de condição: no link público são quadrados na cor do elemento; o pack local pode mapear `ui.condition_<tipo>` para o ícone do cliente.

## G2 — Runas (SYS-01.08)

- Fonte: a wiki (tibia.fandom.com) estava bloqueada no ambiente de nuvem, então os dados vieram do Canary (scripts de runa, items.xml, lojas dos NPCs) em docs/ref/tibia_runes_canary.json. Conferir com a wiki quando der e regenerar com `node tools/import-runes.mjs`.
- Fora de escopo: runas de campo e parede (fire/poison/energy field e wall, fire bomb, poison bomb, energy bomb), Magic Wall, Wild Growth, runas de summon e convince, Paralyze, Chameleon, Disintegrate, Destroy Field, Animate Dead.
- Rune Making (fazer runas com blank rune e mana) e soul points: não existem; runas só vêm da loja.
- Runas sem preço de NPC no Canary ficaram fora da loja e do jogo: Lightest Magic Missile, Light Stone Shower, Antidote.
- Fórmula de base power 50 (Avalanche, Great Fireball, Thunderstorm, Stone Shower, regra 15.25): as quatro usam a fórmula do Avalanche do Canary [INFERIDO].
- Runas de cura mantêm o bloqueio de grupo de cura do Canary (1 s); a regra de 2 s vale para as de ataque.
- Runas empilham num slot da mochila; as cargas são da pilha (gasta a de cima) [REGRA DO MOTOR].
- Arte: no link público as runas não têm sprite (pendentes no catálogo); o pack local pode mapear `item.<runa>` para o sprite do cliente.

## G3 — Stamina, bênçãos e morte (SYS-01.07, SYS-01.10, SYS-01.11)

- Fonte: TibiaWiki (docs/ref/tibia/fontes/wiki_txt: Stamina, Death, Blessings) e Canary, em docs/ref/tibia_stamina_death.json; `node tools/import-death-rules.mjs` gera src/data/death.js.
- Offline [PROPOSTA]: no lobby a stamina volta como deslogado (+1 a cada 3 min depois de 10 min, 1 a cada 6 acima de 39 h); numa hunt o progresso offline gasta stamina como a caça.
- Não existem: premium (ninguém tem os x1,5 das 3 primeiras horas), promoção (os -30% ficam sempre de fora), Stamina Extension, regeneração online em resting area (daily reward), PvP (Twist of Fate é vendida mas não tem efeito), skull vermelho/preto, Amulet of Loss, Blessing of the Inquisition e Adventurer's Blessing.
- Gold não é perdido na morte [PROPOSTA]: o gold do jogo é o banco; só os itens da mochila e o que está equipado podem cair. DEATH_XP_LOSS e DEATH_GOLD_LOSS saíram dos Ajustes (um valor salvo deles é ignorado).
- Slot extra (Bounty Talisman) não cai na morte [REGRA DO MOTOR]; o quiver cai como uma peça de equipamento, com o que tem dentro [INFERIDO].
- Bênção enhanced até o level 30: 2600 gold [INFERIDO] (a fórmula 260(L-20) da wiki fica negativa abaixo do 20).
- Perda de XP: usa o level inteiro (o Canary usa level + % do level); arredondada para o inteiro mais próximo [INFERIDO].
- Sem loot com 14 h ou menos: também sem Soul Core (é loot do corpo); a forja (dust/slivers) e o Echo Warden continuam.

