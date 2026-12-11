# Sprites locais: como entram no jogo

O jogo tem duas formas de rodar com visuais diferentes:

| Onde | Arte | Para quê |
|---|---|---|
| Link público (GitHub Pages, `https://hokz.github.io/idle-v1/`) | arte provisória do repositório | testar e ajustar a jogabilidade de qualquer lugar |
| `node serve.mjs` no PC do jogador | arte própria do jogador, guardada só no PC | jogar com o visual final |

## Como funciona

1. Tudo no jogo é desenhado por **assetKey** (`creature.rat`, `item.plate_armor`, `outfit.knight`...). A lista
   completa, com nome e arte provisória, está em `assets/catalog/game-assets.json`.
2. Ao abrir, o jogo procura `local-sprites/pack.json`. Se o arquivo não existe (o caso do link público), nada muda.
3. Se existe, cada assetKey listada em `"assets"` passa a usar o PNG local
   (`applyLocalPack` em `src/assets/catalog.mjs`). As outras continuam com a arte provisória.
4. Sprites locais podem ter qualquer tamanho (32x32, 64x64...): o pack declara `"fit": true` e o jogo as encaixa
   na célula (`fitPlacement`).

## Chaves de interface do cliente (D1–D2)

| Chave | Arte no repositório | Arte no PC do jogador | Ferramenta |
|---|---|---|---|
| `spell.<id>` (uma por magia de `src/data/spells.js`) | SVG próprio (`assets/packs/gi-spells/`, gerado por `tools/make-spell-icons.mjs` a partir de `src/ui/spell-icons.js`) | ícone 32x32 do cliente, `local-sprites/spell_<id>.png` | `rubinot-tools/extract_spell_icons.py --otclient <pasta do OTClient> --game <pasta do jogo>` |
| `ui.icon_influenced`, `ui.icon_fiendish` | cristal 11x11 próprio (`assets/packs/gi-original/`, `tools/make-original-art.mjs`) | ícones 4 e 5 de `data/images/game/creatureicons/modifications.png` do cliente | a mesma ferramenta |

A ferramenta recorta `data/images/game/spells/spell-icons-32x32.png` do OTClient (ícone em x = clientId * 32,
clientId de `modules/gamelib/spells.lua`, tabela `SpellInfo.Default`), casa pelo nome da magia e imprime as que não
acharam par: essas ficam com o SVG. Com o OTClient do GitHub (opentibiabr/otclient, dezembro de 2026) casam 51 das
60; as 9 restantes são magias mais novas que essa versão do cliente.

## Interface do cliente (H4): `local-sprites/ui/`

A arte da interface do cliente (molduras, barras, slots, botões, cursores, tela de login) entra
pelo mesmo caminho: `node tools/import-rcc-ui.mjs <graphics_resources.rcc>` escreve
`local-sprites/ui/` (arquivos, catálogo, galeria e `skin.css`), e `src/ui/local-skin.js` liga a
pele quando a pasta existe. Detalhes, mapeamento e o que falta: `docs/ui-rubinot.md`.

## O que nunca vai para o GitHub

`local-sprites/` está no `.gitignore`. A arte de lá, a tabela que diz de onde cada sprite vem e as ferramentas que
geram os PNGs ficam só no PC do jogador. Um teste (`the game bundle holds no client data`) falha se arquivos de
cliente aparecerem no repositório.

## Controle

As chaves `spell.*`, `ui.icon_influenced` e `ui.icon_fiendish` entram no controle como as outras, por estarem no catálogo.

O gerador local escreve `local-sprites/controle.html`: uma tabela com todas as assetKeys do jogo, a arte provisória,
a arte local que entra no lugar, de onde ela vem e quais ainda faltam. Abra em
`http://localhost:8080/local-sprites/controle.html` com o servidor rodando.

## Formato de `local-sprites/pack.json`

```json
{
  "format": "gi.pack", "version": "1.0", "id": "local", "tile": 32, "fit": true,
  "sprites": { "creature_rat": { "file": "creature_rat.png", "width": 32, "height": 32, "frames": 2, "facing": "west" } },
  "assets": { "creature.rat": "creature_rat" }
}
```

`frames` são quadros lado a lado no PNG (o jogo troca a cada 0,5 s). `facing` é para onde a sprite olha; o jogo
espelha quando precisa do outro lado.

## `local-sprites/meta.json` (E1–E2): as flags do cliente

Opcional. O gerador local (`rubinot-tools/build_local_sprites.py`, com `tibia_meta.py`) escreve uma entrada por
assetKey do pack com as flags da appearance do cliente. Sem o arquivo, o mapa desenha exatamente como antes.

```json
{ "format": "gi.meta", "version": "1.0", "assets": {
  "item.parcel": { "ground": false, "clip": false, "bottom": false, "top": false, "unpass": true, "unsight": false,
                   "light": null, "elevation": 8, "phases": [], "patternW": 1, "patternH": 1, "layers": 1, "size": [32, 32] } } }
```

| Campo | Do `.dat` | O que o jogo faz |
|---|---|---|
| `ground`, `clip`, `bottom`, `top` | flags 1, 2, 3, 4 | camada na pilha do SQM: chão, borda, itens de baixo, comuns, criaturas, itens de cima (`src/ui/tile-stack.mjs`) |
| `elevation` | flag 27 | levanta o que vem depois no mesmo SQM, até 24 px |
| `phases` | SpriteInfo 6 | duração de cada quadro em ms (`[min, max]` quando varia); vale para itens e efeitos |
| `patternW`, `patternH` | SpriteInfo 1, 2 | variação por posição (um chão 4x4 repete a cada 4 SQM), não SQM ocupados; a tira do PNG guarda fases × padrões |
| `light` | flag 23 | brilho e cor (índice de 8 bits) para o mapa de luz (E3) |
| `unpass`, `unsight` | flags 13, 15 | conferência das regras de `OBJECT_FLAGS` em `src/data/map.js` (o motor não lê o meta: o jogo é o mesmo com e sem arte local) |

O chão das hunts usa `tile.<terreno>_1..4` (terra, grama, pedra) e as bordas `tile.<terreno>_border_<n|e|s|w|nw|ne|sw|se>`
(regra dos 8 vizinhos em `src/map/borders.mjs`). Os ids do cliente sugeridos para elas estão em
`rubinot-tools/rubinot-map.e2-additions.json`.
