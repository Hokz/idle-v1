# Idle V1

RPG idle single-player de navegador: o personagem caça sozinho, evolui, equipa loot e progride offline.
HTML + CSS + JavaScript (ES modules), zero dependências, sem build.

## Rodar

Precisa só do Node (18 ou mais novo).

```bash
node serve.mjs        # ou: npm start
```

Abra `http://localhost:8080` para jogar. A galeria de sprites do M0 fica em `http://localhost:8080/gallery.html`. O servidor também imprime o endereço da rede local
(`http://192.168.x.x:8080`) para abrir no celular conectado ao mesmo Wi-Fi.
No Windows, na primeira vez o firewall pode pedir permissão para o Node: aceite em "redes privadas".

## Testes

```bash
node --test                  # ou: npm test
node tools/simulate.mjs      # ou: npm run simulate (balanceamento, ver abaixo)
```

## Jogo (M1: motor, combate e XP)

Na primeira vez você escolhe nome e vocação (Knight, Paladin, Sorcerer, Druid). O personagem começa no level 8
e luta sozinho na hunt escolhida: um monstro por vez, ataque a cada 2 s dos dois lados, próximo monstro 1 s
depois de cada kill. Entre um monstro e outro ele descansa se o HP (ou a mana, para Sorcerer e Druid) estiver
abaixo de 70%, até 90%. Ao morrer volta à cidade, perde 5% do XP que o level atual exige (sem nunca cair de
level) e volta à mesma hunt depois de 10 s com HP cheio. Skills sobem com o uso: melee, distance, magic level
(mana gasta) e shielding (dano recebido). Ainda não há save: recarregar a página começa de novo.

- `src/engine/engine.js`: `step(state, dtMs)` com tick fixo de 100 ms; `createCharacter`, `selectHunt`, `view`.
  O estado é JSON puro e guarda a seed do RNG (`src/engine/rng.js`): mesma seed e mesmo tempo dão o mesmo estado.
- `src/data/balance.js`: todas as fórmulas e constantes (curva de XP, `XP_RATE`, dano, skills, regeneração, morte).
- `src/data/vocations.js`, `monsters.js`, `hunts.js`: um monstro ou uma hunt nova é só uma entrada nova ali,
  sempre apontando para uma assetKey do catálogo.
- `src/ui/game.js`: só chama `step` com o tempo real e desenha o estado. Os botões 1x/5x/20x são para teste.

## Loot e equipamento (M2)

Cada monstro tem uma tabela de loot em `src/data/monsters.js` (gold, itens da criatura, gemas e o equipamento
do tier da hunt). Os itens ficam em `src/data/items.js`: 8 slots (capacete, amuleto, armadura, arma, escudo,
calça, bota, anel), atributos fixos, vocações permitidas e level mínimo. Armas dão % de dano sobre o dano da
vocação; armadura e escudo tiram 0,5% do dano recebido por ponto; anéis e amuletos dão skill, HP ou mana.
Arma de duas mãos tira o escudo. "Equipar automaticamente" (ligado por padrão) veste o melhor item usável.
A mochila tem 40 espaços: itens iguais empilham, moedas e gemas não ocupam espaço, e com a mochila cheia um
item de tipo novo fica no chão. Gold e loot ficam guardados com o valor para a loja do M3.

## Loja, poções e morte (M3)

A loja (`src/data/shop.js`) funciona a qualquer momento: vende as 6 poções e o equipamento básico (tiers de
Rats e Rotworms) e compra qualquer item pelo valor dele. Poções curam uma fração do HP ou da mana máximos,
com 2 s de espera, e são usadas sozinhas no combate abaixo dos limites ajustáveis (padrão 50% de vida e 40% de
mana), sempre a melhor que o level e a vocação permitem. Quando uma poção acaba, o jogo compra até N de novo
(padrão 20) se houver gold. O loot de criatura e as gemas são vendidos na hora (dá para desligar). Ao morrer
você perde 5% do XP do level e 10% do gold carregado; itens e equipamento ficam.

## Chefes, save e offline (M4)

Cada hunt tem um chefe (`src/data/bosses.js`: Rat King, Worm Mother, Cyclops Chief, Elder Wyrm, Spider Queen,
Archdemon) com atributos derivados dos monstros da hunt. Ele aparece sozinho de vez em quando (0,4% por monstro)
ou pelo botão "Desafiar" na aba Hunts, uma vez a cada 20 min de jogo por hunt. Derrotar um chefe dá muito XP,
gold, um item do tier da hunt garantido e uma chance de item do tier seguinte.

O jogo salva sozinho no navegador (`localStorage`, chave `idle-v1.save`) a cada 10 s e ao fechar a aba.
`src/save/save.js` guarda o estado do motor como está e migra saves antigos (versões 1 a 3) para a atual.
Na aba Jogo dá para exportar o save como texto, importar em outro aparelho e começar um personagem novo.
Ao voltar (ou quando a aba fica parada mais de 10 s), o tempo fora é simulado com as mesmas regras, até 12 h,
e aparece um resumo com level, XP, kills, chefes, mortes, gold e itens.

`tools/simulate.mjs` roda o motor sem UI e imprime XP/h, kills/h e mortes/h de cada vocação em cada hunt, no
level mínimo, com o equipamento que as hunts anteriores dão (`tools/expected-gear.mjs`; `--sem-equipamento`
mostra sem nada), também gold/h e itens/h, e depois confere as metas de balanceamento (3 a 6 ataques por kill na hunt do level, 10 min sem
morrer nela, morte em menos de 1 min duas hunts acima, level 8 a 30 em cerca de 30 min).

## Estrutura

```
index.html
serve.mjs            servidor estático (0.0.0.0)
index.html           o jogo (M1)
gallery.html         galeria e conferência de sprites do M0
src/engine/          simulação pura (sem DOM, sem relógio): engine.js, items.js, rng.js
src/data/            balance.js, vocations.js, monsters.js, hunts.js, items.js, shop.js, bosses.js
src/ui/              renderização e eventos (game.js é a tela do jogo)
src/save/            save.js: formato do save e migrações
src/assets/          contrato do catálogo (catalog.mjs): assetKey -> visual, estados, versões
src/map/             formato de mapa gi.map (mapfile.mjs); fora da V1, usado só na galeria
assets/sprites/      PNGs DawnLike + sprites.json
assets/packs/        arte original (gi-original)
assets/catalog/      game-assets.json: os assets da V1 por assetKey
assets/maps/         mapas (demo.json)
tools/               exportador de sprites, render-check e simulate.mjs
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
node tools/render-check.mjs    # abre o gallery.html no Chrome/Edge headless, confere os pixels e salva tests/out/
node tools/make-original-art.mjs   # regera a arte original (assets/packs/gi-original/)
```

O `gallery.html` mostra o mapa de teste e todas as chaves da V1; abra com `?selfcheck=1` para ver o resultado da conferência.
O jogo não usa mapa na V1 (ver BACKLOG.md).
Nenhum arquivo do cliente entra neste repositório (um teste garante isso).

## Mapa em SQM e criaturas (M8)

A hunt é um mapa 2D em grade de SQM, como no Tibia: cada SQM tem 32 px, o mapa tem `MAP_ROWS` (11) linhas e
segue para a direita sem fim, com árvores fixas por posição (`src/data/map.js`). A tela mostra 15x11 SQM em
volta do personagem, na mesma visão de cima do Tibia: o sprite fica preso no canto de baixo à direita do seu SQM
e os grandes (64x64) ocupam os SQM de cima e da esquerda; tudo é desenhado linha por linha, com nome e barra de
vida em cima (`src/ui/map-view.js`).

Personagem e criaturas andam um SQM por passo, nas 8 direções (diagonal custa `DIAGONAL_FACTOR`), e cada SQM
tem um corpo só. As criaturas nascem sempre na borda direita (`SPAWN_AHEAD_SQM`), até `MAX_CREATURES` ao mesmo
tempo, vagam sozinhas e vêm atrás do personagem quando ele chega a `AGGRO_SQM`, contornando árvores e outras
criaturas por busca de caminho, para todas chegarem e atacarem juntas. O personagem luta com quem está ao lado,
passa direto para a próxima e só descansa quando ninguém está atacando. Luta contra chefe é um contra um. Tudo
isso é do motor (`state.pos`, `state.creatures`, `mapView`); a tela só desenha.

## Salas da hunt (M9)

Cada hunt é dividida em 10 salas de 15 SQM, separadas por uma parede com porta (`ROOMS`, `ROOM_SQM` em
`src/data/map.js`). Quando o personagem entra numa sala, todas as criaturas dela já estão lá, espalhadas longe da
entrada (`roomCreatures`: 3 na sala 1, 5 na sala 2 ... 21 na sala 10). Assim que o personagem entra, a sala inteira vem para
cima dele, e todas que couberem nos 8 SQM em volta atacam juntas, com a força real delas. A porta só abre quando
todas morrem, e o personagem passa para a próxima sala. A cada sala as criaturas têm mais vida e dão mais XP
(`roomHp`, até x1,54 na sala 10) e batem mais forte (`roomHit`, até x1,27). Ao limpar a sala 10 aparece a mensagem
e o chefe da hunt nasce; ao matá-lo começa uma nova rodada na sala 1.

Decisões: na morte o personagem volta para o começo da mesma sala, que recomeça do zero (se ela já estava limpa, o
chefe volta). Offline segue as mesmas regras. O chefe não aparece mais sozinho nem pelo botão Desafiar: ele é o fim
da rodada (`challengeBoss` continua no motor só para testes e para o simulate). O objetivo do jogo é se manter vivo:
desde o M9.3 não há regras que amaciem o dano para ninguém morrer, e as referências do simulate são só informativas.

## Mini boss (M9.4)

Quando uma sala enche, há um sorteio (pela seed) de uma das criaturas virar mini boss: 10x vida, dano, armadura e
XP (`MINIBOSS_FACTOR`) e loot sorteado duas vezes (`MINIBOSS_LOOT_ROLLS`). Ele aparece com contorno rosa e o nome
"Mini boss". A chance por sala é uma configuração do jogador, de 0 a 100% (padrão 20%), na aba Loja.

## Forja (M10)

Regras da forja em `src/engine/forge.js` (sem DOM e sem relógio) e todos os números em `src/data/forge.js`.
Valor ainda não definido fica `null` ali e a regra que depende dele fica desligada.

- **M10.1, itens e recursos**: todo equipamento tem classe 1 a 4 (`forgeClass` em `items.js`, pelo level do
  item: 8 e 15 → 1, 30 → 2, 60 → 3, 90 e 130 → 4) e tier por instância, começando em 0 (máximo: classe 1 → 1,
  2 → 2, 3 → 3, 4 → 10). Na mochila, cada tier do mesmo item é uma pilha separada; o tier do que está equipado
  fica em `state.equipmentTier`. Dust (limite inicial 100, sobe de 20 em 20 até 4.600; a primeira etapa custa 25 e cada próxima 1 a mais, como no Tibia global atual) fica em
  `state.forge`; Sliver e Exalted Core são itens que não ocupam espaço. Conversões: 60 dust → 3
  slivers, 50 slivers → 1 Exalted Core. O save ganhou a migração 10 → 11 (tudo que já existia vira tier 0).

- **M10.2, criaturas**: regras em `src/engine/influence.js`, sorteadas quando a sala enche. Cada criatura
  elegível tem 15% de nascer influenced, com nível (stacks) de 1 a 5 a 20% cada; depois, 5% de chance de uma
  criatura normal da sala virar fiendish (no máximo uma por sala). As duas ficam assim até morrer. HP, dano e
  XP seguem a tabela de stacks. Dust sempre de 3 a 20: quanto maior o nível, mais chance de dropar e de vir
  valor alto (`DUST_DROP`). Só fiendish dá sliver, pela hunt (Rats 3, Rotworms 3, Cyclops 3-4, Dragons 3-5, Spiders
  4-6, Demons 5-7). Vale para toda criatura de qualquer hunt, inclusive as novas; só chefes e mini bosses ficam de fora. No mapa, um círculo com
  o número de stacks antes do nome, ou "!" e o nome com sombra laranja na fiendish. Dust exige Premium, que
  ainda não existe: `FREE_DUST_TEST` libera para conta free enquanto isso.

- **M10.3, fusão e transferência** (`src/engine/forge.js`): fusão de 2 itens iguais do mesmo tier, abaixo
  do máximo da classe, por 100 dust + gold da tabela `FUSION_GOLD`. Sucesso 50% (65% com 1 Exalted Core):
  um item sobe 1 tier e o outro é consumido. Falha: um item perde 1 tier, ou é destruído se era tier 0; 1
  core de proteção evita a perda em 50% das falhas. Bônus (fonte: Canary, `src/utils/tools.cpp`): uma rolagem por
  tentativa bem-sucedida, no máximo um bônus (dust 16%, cores 5%, segundo item no mesmo tier 4%, gold, tier menor,
  tier maior e 2 tiers 0,25% cada; dust enchido 0 até decisão). Na falha, nenhum bônus. Transferência: origem tier 2+, destino tier 0 da mesma classe (qualquer tipo de item),
  100 dust + cores pelo tier do destino (1, 2, 5, 10, 15, 25, 35, 50, 60) + gold de `TRANSFER_GOLD`; o destino recebe tier da origem − 1 e a origem é destruída. Só itens da
  mochila; a forja pede espaço livre para o resultado.

- **M10.4, efeitos de tier** (`src/engine/tier-effects.js`): só o item equipado conta, pela chance do seu tier
  nas tabelas do Tibia global (`TIER_EFFECT_CHANCE`). Arma: Onslaught, golpe fatal com +60% de dano. Armadura:
  Ruse, esquiva o ataque. Bota: Amplification multiplica as outras chances (chance × (1 + amplificação)).
  Capacete (Momentum) e calça (Transcendence) rolam a cada 2 s de combate (Transcendence só se houve ataque), mas
  o efeito fica desligado: o jogo ainda não tem magias nem Avatar (BACKLOG). As chances aparecem na aba Equip.

- **M10.6, janela da forja** (no fim da aba **Equip.**): saldos de Dust (com o limite), Sliver, Exalted Core e gold; abas
  Fusão, Transferência e Conversão, com a caixa Convergence nas duas primeiras. Antes de confirmar aparecem o
  custo, a chance e o motivo se não der; depois, o resultado (sucesso, falha, proteção, bônus). A aba Equip. fica
  com borda laranja quando o Dust está no limite. A Conversão faz 60 Dust → 3 Sliver, 50 Sliver → 1 Exalted Core
  e aumenta o limite de Dust.

## Ajustes: números editáveis sem mexer no código (M11)

A referência inicial de tudo é o Tibia global. Os números e percentuais dos sistemas (combate, defesa, mapa, salas,
mini boss, descanso e morte, chefes e forja) ficam editáveis na aba **Ajustes**: o que for mudado vale na hora, fica
salvo neste navegador (fora do save do personagem) e pode ser exportado e importado como JSON, ou voltar ao padrão.

Cada arquivo de dados declara os seus números com `defineTuning` / `defineTuningLeaves` (`src/data/tuning.js`), com
nome, unidade e limites. Um número novo entra na tela declarando-o ali; os valores escritos nos arquivos de dados
continuam sendo o padrão. Nomes, stats de criaturas e itens e a tabela de experiência seguem fixos no código.

- **M10.5, Convergence e evento**: só para classe 4. Convergence Fusion junta dois itens diferentes do mesmo
  slot e tier (130 dust + gold), nunca falha e não tem bônus; Convergence Transfer passa o tier inteiro para
  um item tier 0 de qualquer slot (160 dust + cores + gold). Tabelas do Tibia global em `src/data/forge.js`.
  Exaltation Overload (`EXALTATION_OVERLOAD_ACTIVE`, desligado): Onslaught +4% e Transcendence +1% para
  todos, o dobro de influenced e de fiendish por sala, e XP de 50% por stack.

## Contas, permissões e comandos (M20.2)

A interface não mexe no estado do jogo: ela manda comandos (`{id, type, accountId, args}`) por um
transporte (`send`/`on`) e desenha o snapshot que volta. Hoje o transporte é local
(`src/net/transport.js`); o servidor local (`src/server/local.js`) roda o loop, o save e o
progresso offline. Toda validação fica no motor (`src/engine/commands.js`).

- Tipos de conta: 0 Player, 1 GM, 2 CM, 3 Dev (hierárquico). A tabela de capacidades está em
  `src/data/capabilities.js` e é lida por `can(conta, capacidade)` (`src/engine/access.js`).
- Ações de GM, CM e Dev (e recusas delas) entram no log de auditoria do save: quem, o quê,
  quando, antes e depois (últimas 500 linhas).
- Offline o tipo fica no save e começa em 0. **Dev só com `?dev=1`** na URL, e só nos hosts de
  `DEV_FLAG_HOSTS` em `src/data/policy.js` (localhost, 127.0.0.1 e o GitHub Pages). Sem a flag o
  tipo máximo é 2. **Isso não é segurança**: no jogo offline o jogador controla o navegador e o
  save. A segurança de verdade virá do servidor online, que vai receber os mesmos comandos.
- Para travar depois: tire `hokz.github.io` de `DEV_FLAG_HOSTS`; `IMPORT_SAVE_MIN_TYPE` define quem
  importa save; `AUTO_REFILL_IN_HUNT` e `AUTO_SELL_IN_HUNT` (Ferramentas de Dev > Política) ligam ou
  desligam a reposição e a venda automáticas durante a hunt.
- `?latency=200` simula um transporte com 200 ms de atraso, para testar o jogo como se fosse online.

## Janelas (M20.3)

No desktop as barras laterais (0 a 2 por lado, 176 px cada) guardam janelas: Personagem, Skills,
Equipamento, Mochila, Loja, Forja, Magias, Hunts, Loot da sessão, Hunt Analyser, Battle List, Log,
Opções e as ferramentas de GM e Dev (só para quem tem a permissão). O menu "Janelas" da barra do topo
abre e fecha cada uma. Arraste pelo título para mudar a ordem ou a barra, puxe a borda de baixo para
mudar a altura, e use – para minimizar e × para fechar. Cada cena (lobby e hunt) guarda a sua
arrumação no save (`state.prefs.layout`, formato em `src/data/layout.js`, conferido pelo motor).
Opções > Janelas tem o número de barras e "Restaurar padrão". No celular continuam as abas.

## Lobby andável (M20.5)

O lobby é um mapa de 31x23 células (`src/data/lobby.js`, também gravado em `assets/maps/lobby.json`
no formato gi.map 1.1, com as camadas ground, objects e collision; `node tools/build-lobby-map.mjs`
regrava o arquivo). Ande com as setas ou WASD, ou clique numa célula (caminho por A*, um passo a cada
200 ms). Clique no comerciante (Loja), no professor de magias (Magias), no baú (Mochila), na bigorna
(Forja) ou num portal: o personagem anda até o lado e usa. O motor confere a distância. Um portal
trancado mostra o level que falta. A arte vem só de assetKeys do catálogo (baú, bigorna, portal e as
duas pessoas são arte original desenhada por `tools/make-original-art.mjs`); um sprite local pode
substituir qualquer uma. "Jogadores no lobby" e a aba "Local" do console estão reservados para o jogo
online.

## Sprites locais (opcional)

Quem tem arte própria pode jogar com ela só no próprio PC: crie `local-sprites/pack.json` (formato `gi.pack`, com
`"fit": true` e um mapa `"assets": { "<assetKey>": "<sprite>" }`) e os PNGs ao lado. Ao abrir o jogo por
`node serve.mjs`, essas assetKeys passam a usar a arte local e o resto continua com a arte do repositório.
A pasta `local-sprites/` está no `.gitignore`: nunca faça commit nem publique o que estiver nela.
Detalhes e o controle de cada sprite: [docs/sprites-locais.md](docs/sprites-locais.md).
