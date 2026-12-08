# Idle V1

RPG idle single-player de navegador: o personagem caça sozinho, evolui, equipa loot e progride offline.
HTML + CSS + JavaScript (ES modules), zero dependências, sem build.

## Rodar

Precisa só do Node (18 ou mais novo).

```bash
node serve.mjs        # ou: npm start
```

Abra `http://localhost:8080`. O servidor também imprime o endereço da rede local
(`http://192.168.x.x:8080`) para abrir no celular conectado ao mesmo Wi-Fi.
No Windows, na primeira vez o firewall pode pedir permissão para o Node: aceite em "redes privadas".

## Testes

```bash
node --test           # ou: npm test
```

## Estrutura

```
index.html
serve.mjs            servidor estático (0.0.0.0)
src/engine/          simulação pura (sem DOM, sem Date.now())
src/data/            vocações, monstros, itens, hunts, balance
src/ui/              renderização e eventos
src/save/            persistência e migrações
assets/sprites/      PNGs + sprites.json (a única fonte de arte que o jogo lê)
tools/               exportador de sprites (png.mjs, export-sprites.mjs, sprite-map.json)
tests/               testes em Node
```

## Sprites

`assets/sprites/sprites.json` mapeia `id -> { file, width, height, frames, group }`.
Cada PNG é uma tira horizontal com `frames` quadros de `width x height` (16x16). Sprite que não existe
vira um placeholder colorido com o nome. A UI desenha com `image-rendering: pixelated` em escala inteira.

Arte: DawnLike por DragonDePlatino e DawnBringer, CC-BY-SA 3.0. Ver `assets/sprites/CREDITS.md`.
