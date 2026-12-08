# Backlog (fora do escopo da V1)

Ideias que apareceram durante o desenvolvimento e ficam para depois.

- O autor do DawnLike pede que o sprite "Platino" (Reptile0, linha 12) apareça escondido no jogo,
  como easter egg. Não é exigência da licença.
- Sprites maiores (32x32) para bosses, ou um efeito de escala/brilho para diferenciá-los dos monstros comuns.
- Mapa fica fora da V1 (decisão do M1): `src/map/`, `assets/maps/demo.json` e o mapa de teste continuam no repo
  e aparecem só em `gallery.html` (ferramenta de conferência do render-check). O jogo não usa mapa.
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
