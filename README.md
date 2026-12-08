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
src/assets/          contrato do catálogo (catalog.mjs): assetKey -> visual, estados, versões
src/map/             formato de mapa gi.map (mapfile.mjs)
assets/sprites/      PNGs DawnLike + sprites.json
assets/packs/        arte original (gi-original)
assets/catalog/      game-assets.json: os assets da V1 por assetKey
assets/maps/         mapas (demo.json)
tools/               exportador de sprites (png.mjs, export-sprites.mjs, sprite-map.json)
tests/               testes em Node
```

## Sprites

`assets/sprites/sprites.json` mapeia `id -> { file, width, height, frames, group }` e, quando a entrada de
`tools/sprite-map.json` tem vínculo, também `assetKey`, `name`, `reference` (IDs do catálogo de referência) e
`visual` (pacote, arquivos de origem, célula, arquivo, retângulo de cada frame, dimensões nativas e se você aprovou).
O exportador copia esses vínculos a cada regeneração.
Cada PNG é uma tira horizontal com `frames` quadros de `width x height` (16x16). Sprite que não existe
vira um placeholder colorido com o nome. A UI desenha com `image-rendering: pixelated` em escala inteira.

Arte: DawnLike por DragonDePlatino e DawnBringer, CC-BY-SA 3.0. Ver `assets/sprites/CREDITS.md`.

## Catálogo de assets

O jogo e os editores pedem arte por **assetKey** estável (`creature.rat`, `tile.floor`, `object.boulder`),
nunca por nome de arquivo. `assets/catalog/game-assets.json` liga cada chave a um visual (pacote + sprite) e
registra origem e licença de cada pacote. Mover um PNG ou uma pasta de pacote só muda o manifesto do pacote;
mapas salvos não mudam. O contrato completo está em `Hokz/Global-Idle_Assets` → `docs/ASSET_CONTRACT.md`.

```bash
node --test                    # inclui contrato, mapa (ida e volta, arquivo movido, referência quebrada) e geometria
node tools/render-check.mjs    # abre o index.html no Chrome/Edge headless, confere os pixels e salva tests/out/
node tools/make-original-art.mjs   # regera a arte original (assets/packs/gi-original/)
```

O `index.html` mostra o mapa de teste e todas as chaves da V1; abra com `?selfcheck=1` para ver o resultado da conferência.
Nenhum arquivo do cliente entra neste repositório (um teste garante isso).
