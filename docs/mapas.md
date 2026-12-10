# Mapas feitos à mão (E5)

## Editor
Abra `index.html?dev=1&editor=1` (conta Dev, só nos hosts de `src/data/policy.js`). É ferramenta de
desenvolvimento: o jogador nunca passa por ele.

- **Camadas**: Chão, Objetos, Colisão (`object.collision`, nunca desenhada no jogo), Spawns e Entrada da hunt.
- **Ferramentas**: pincel, balde (preenche o que está ligado pelos lados e é igual; um terreno conta como
  uma coisa só, qualquer variação), borracha e conta-gotas.
- **Chão**: cada terreno (dirt, grass, stone) pinta com as variações `tile.<terreno>_1..4`. As bordas não
  são guardadas: a regra do E2 (`src/map/borders.mjs`) desenha sozinha, no editor e no jogo.
- **Salvar** baixa `<nome>.json` (gi.map 1.1). Para a hunt usar, ponha o arquivo em `assets/maps/<hunt>.json`
  e o campo `map` da hunt em `src/data/hunts.js`. A linha de status mostra as referências quebradas (checkMap).

## Salas viram áreas do mapa (decisão do E5, ao migrar Rats)
- As portas (`object.door_closed` na camada de objetos) cortam o mapa da esquerda para a direita: a área 1 é
  tudo antes da primeira coluna de porta, a área n termina na porta n. Cada área é uma sala: o ciclo continua
  (limpa a área, a porta abre, o boss vem depois da última).
- As criaturas de uma área são os spawns dentro dela (`spawns: [{ x, y, creature, count, respawn }]`),
  postas no começo da área perto do ponto. Isso substitui `ROOM_CREATURES_BASE/STEP` naquela hunt.
  `respawn` (segundos, como o spawntime do Canary) fica guardado; o jogo ainda enche cada sala uma vez.
- `start` é a entrada da hunt. Fora do mapa o jogo desenha pedra, como no mapa feito por código.
- Hunt sem `map`, ou cujo arquivo não carregou, continua no mapa feito por código, igual a antes.

BACKLOG: importador de .otbm (mapa do Canary) para recortar regiões reais; respawn por tempo.
