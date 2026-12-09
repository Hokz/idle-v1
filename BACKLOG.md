# Backlog (fora do escopo da V1)

Ideias que apareceram durante o desenvolvimento e ficam para depois.

- O autor do DawnLike pede que o sprite "Platino" (Reptile0, linha 12) apareça escondido no jogo,
  como easter egg. Não é exigência da licença.
- Sprites maiores (32x32) para bosses, ou um efeito de escala/brilho para diferenciá-los dos monstros comuns.
- Mapa: o M8 trouxe a grade 2D em SQM. Ficam para depois: chão e cenário por hunt, andares (z), mapas
  desenhados com `src/map/` e `assets/maps/`, e magias de área.
- Aviso de descanso automático configurável pelo jogador (limiar de HP/mana), hoje fixo em balance.js.
- Magias de cura para Knight e Paladin usarem a mana (hoje sem uso no M1; poções e magias entram no M3).
- Raridade e atributos aleatórios nos itens (M2 usa atributos fixos).
- Efeito da comida (cheese, ham, meat): hoje é só loot para vender.
- Perder itens ao morrer: fica para o M3, junto com o resto das regras de morte.
- Perda de itens na morte no estilo do Tibia, com bênção ou amuleto na loja para proteger (M3 tira só XP e 10% do gold).
- Meta "duas hunts acima morre em menos de 1 min" vale sem poções: com poções e gold o personagem aguenta mais, mas gasta poções sem lucro. As hunts acima do level ficam bloqueadas na tela de qualquer forma.
- Trocar de hunt sozinho quando o level libera uma melhor (hoje o personagem fica na hunt escolhida, inclusive offline).
- Stamina e eficiência menor no offline (ícones ui.icon_stamina e ui.icon_offline já existem); hoje o offline rende 100% até 12 h.
- Chefes com ataques especiais e sprites maiores; hoje usam as mesmas regras de combate dos monstros.
- Forja: Sliver e Exalted Core são negociáveis entre jogadores na especificação; sem market, ficam como itens comuns (dependência bloqueada).
- Forja: Sliver e Exalted Core usam por enquanto os sprites de Small Diamond e Small Ruby; falta arte própria.
- Forja: Find Fiend (magia que aponta a fiendish mais próxima) depende de magias. Com fiendish sorteada por sala (decisão de 2026-12-09) ela perde parte do sentido.
- Forja: influenced some no server save; o jogo não tem server save (as criaturas da sala já somem ao morrer, trocar de hunt ou recomeçar a rodada).
- Forja: dust de party (logout block, 30 campos, andares) depende de party.
- Forja: Premium não existe; `FREE_DUST_TEST` em `src/data/forge.js` libera o dust para conta free e deve ser desligado quando houver Premium.
- Forja: Momentum (capacete) depende de magias. A rolagem a cada 2 s em combate já existe; falta o efeito (-2 s no cooldown de cada magia e do grupo secundário, sem mexer no grupo primário).
- Forja: Transcendence (calça) depende do Avatar. A rolagem a cada 2 s (se houve ataque) e os bônus do Avatar estágio 3 por 7 s já existem, desligados em `TRANSCENDENCE_EFFECT_ON` (aba Ajustes).
- Forja: quantos tiers o segundo item perde ou ganha nos bônus "tier menor" e "tier maior" (`FUSION_SECOND_LOWER_BY` / `FUSION_SECOND_HIGHER_BY`) está PENDENTE; sorteado, não dá bônus.
- Forja: Exaltation Overload acontece no global em datas anunciadas; o jogo ainda não tem calendário de eventos, então é uma chave em `src/data/forge.js` (desligada).
