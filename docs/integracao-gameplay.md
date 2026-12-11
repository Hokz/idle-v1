# Camada de integração de gameplay (I1)

Prepara a interface para o jogo online sem inventar regra nenhuma: cada sistema tem um
identificador, um contrato (o que lê do servidor, que comandos manda, que eventos ouve), um
status e, quando o Idle ainda não tem o sistema, dados simulados só para demonstração.

## As três camadas (já existem; isto só as nomeia e as liga)

| Camada | Onde | Papel |
|---|---|---|
| Apresentação | `src/ui/` | janelas, componentes (`src/ui/*-view.js`), estados visuais; nunca importa o engine |
| Integração | `src/integration/` + `src/net/transport.js` | registro de sistemas, contratos, conector, validação de entrada, mocks |
| Domínio | `src/engine/` + `src/server/` | regras, comandos (`src/engine/commands.js`), snapshot (`src/server/readmodel.js`) |

O caminho de um comando é o mesmo de sempre: `game.js cmd()` → `transport.send` → servidor
(`src/server/local.js` hoje, a rede amanhã) → `commands.js` (capacidade, lugar, validação) →
engine. O servidor é a autoridade: a interface só lê o snapshot e manda pedidos.

## O conector (`src/integration/connector.js`)

```js
const connector = createConnector({ cmd, snapshot: () => snap, mocks: devOnly });
connector.read('inventory');            // { status: 'loading' | 'ready' | 'error', data }
connector.read('market');               // { status: 'mock', data: { offers, …, mock: true } } (com mocks) | 'unavailable'
await connector.send('forge', 'fuse', { id, tier });   // vai ao servidor (resultado { ok, code?, error? })
await connector.send('market', 'marketBuy', { offerId, count }); // validado pelo schema, responde { ok, mock: true } e NÃO muda nada
```

Estados de uma janela: `loading` (sem snapshot ainda), `ready`, `error` (último comando
recusado, com a mensagem), `mock` (demonstração) e `unavailable` (sistema sem gameplay).
Um comando fora do contrato do sistema é recusado antes do transporte (`code: 'contract'`).

Para ligar um servidor real: implementar um transport com `send(command)` e `on('snapshot' |
'result')` (ver `src/net/transport.js`); nem o conector nem as janelas mudam. Para tirar um
sistema do mock: trocar `status` para `connected`, apontar `reads` para os campos reais do
snapshot e `commands` para os comandos reais; o teste `tests/i1-integration.test.mjs` confere
que ambos existem.

## Regras

- Dados simulados só aparecem com `mocks: true`, e hoje isso só acontece na janela
  **Sistemas (integração)**, visível para a conta Dev (`needs: 'dev.tools'`).
- Um comando simulado é validado (tipos dos campos) e respondido; nunca toca ouro, itens,
  experiência, save ou qualquer estado.
- Nenhum sistema é duplicado: os conectados apontam para as janelas e comandos que já existem.
- Os mocks são formas (campos), não balanceamento: números e nomes são de demonstração.

## Sistemas

| Sistema | id | Janela | Status | Lê (snapshot) | Comandos |
|---|---|---|---|---|---|
| Personagem | `character` | `character` | conectado | `view.vocation`, `view.maxHp`, `view.maxMana`, `view.xpProgress`, `view.xpNextLevel`, `view.food`, `view.conditions`, `state.player` | — |
| Inventário (Mochila) | `inventory` | `bag` | conectado | `state.inventory`, `state.gold`, `items`, `view.bag`, `forge.dust` | `useItem`, `discard`, `equip`, `addItemToHotbar`, `removeItemFromHotbar`, `setNeverSell`, `setLootBlacklist` |
| Equipamento | `equipment` | `equip` | conectado | `state.equipment`, `state.equipmentTier`, `view.combat`, `tierEffects`, `basic` | `equip`, `unequip`, `setFightMode`, `setAutoEquip` |
| Containers (loot da sessão) | `containers` | `loot` | conectado | `view.session`, `state.session` | `resetSession` |
| Skills | `skills` | `skills` | conectado | `view.skills`, `view.lowLevelBonus`, `view.stamina` | — |
| Magias | `spells` | `spells` | conectado | `spells`, `state.hotbar` | `hotkeySet` |
| Barra de atalhos (Hotkeys) | `actionbar` | `hotkeys` | conectado | `hotbar` | `useHotkey`, `hotkeySet`, `hotkeySwap`, `hotkeyClear`, `setHotkeyAuto`, `setHotkeyCond`, `resetHotbar` |
| Forja | `forge` | `forge` | conectado | `forge`, `items`, `maxTier` | `fuse`, `transfer`, `convergenceFuse`, `convergenceTransfer`, `convertDustToSlivers`, `convertSliversToCore`, `raiseDustLimit` |
| Loja (NPC do lobby) | `shop` | `shop` | conectado | `items`, `state.gold`, `blessings` | `buy`, `sell`, `sellBatch`, `buyBlessing` |
| Hunts | `hunts` | `hunts` | conectado | `view.hunts`, `view.boosted`, `view.boostedBoss` | `enterHunt`, `leaveHunt` |
| Battle List | `battle` | `battle` | conectado | `state.creatures`, `view.monster` | `attackCreature`, `setTargeting` |
| Hunt Analyser | `analyser` | `analyser` | conectado | `view.session`, `prey` | `resetSession` |
| Bestiary | `bestiary` | `bestiary` | conectado | `bestiary` | — |
| Cyclopedia (Bestiary, Charms, Bosstiary, Soulpit, Personagem, Arquivo Mágico) | `cyclopedia` | `cyclopedia` | conectado | `bestiary`, `charms`, `bosstiary`, `soulpit`, `spells` | `charmUpgrade`, `charmAssign`, `charmRemove`, `hotkeySet` |
| Prey | `prey` | `prey` | conectado | `prey`, `state.gold` | `preySelect`, `preyReroll` |
| Task Board (Bounty, Semanais, Talismã) | `tasks` | `tasks` | conectado | `tasks` | `bountyTake`, `bountyReroll`, `deliverTask`, `talismanUpgrade` |
| Soulpit | `soulpit` | `soulpit` | conectado | `soulpit` | `soulpitStart`, `soulCoreExalt` |
| Bênçãos | `blessings` | `blessings` | conectado | `blessings`, `state.deathLog` | `buyBlessing` |
| Ajustes (automação) | `settings` | `settings` | conectado | `state.settings`, `state.prefs` | `setSetting`, `refillSet`, `refillRemove`, `refillMove`, `setTargeting` |
| Opções | `options` | `game` | conectado | `state.prefs`, `account`, `caps`, `lastSave` | `setPreference`, `exportSave`, `newCharacter`, `chooseAfterRun` |
| Console (log) | `console` | `log` | conectado | `state.log` | — |
| Ferramentas de GM | `gm` | `gm` | conectado | `audit`, `worldRates` | `inspectCharacter`, `teleport`, `enterAnyHunt`, `broadcast`, `setWorldRate`, `giveItem`, `giveResource`, `auditLog` |
| Ferramentas de Dev | `dev` | `tuning` | conectado | `tuning`, `speed` | `setTuning`, `setSpeed`, `setState`, `importSave`, `debugInfo` |
| Crafting | `crafting` | — | simulado (mock) | `crafting.recipes`, `crafting.materials` | `craft` |
| Market | `market` | — | simulado (mock) | `market.offers`, `market.history` | `marketBuy`, `marketSell`, `marketCancel` |
| Trade (jogador a jogador) | `trade` | — | simulado (mock) | `trade.offer`, `trade.counter` | `tradeRequest`, `tradeAccept`, `tradeCancel` |
| Depot | `depot` | — | simulado (mock) | `depot.items`, `depot.capacity` | `depotStore`, `depotTake` |
| Bank | `bank` | — | simulado (mock) | `bank.balance`, `bank.history` | `bankDeposit`, `bankWithdraw`, `bankTransfer` |
| Party | `party` | — | simulado (mock) | `party.members`, `party.leader`, `party.sharedXp` | `partyInvite`, `partyLeave`, `partyShareXp` |
| Guilds | `guilds` | — | simulado (mock) | `guild.name`, `guild.rank`, `guild.members` | `guildInvite`, `guildLeave` |
| Quests (log de missões) | `quests` | — | simulado (mock) | `quests.list`, `quests.active` | `questTrack` |
| Achievements | `achievements` | — | simulado (mock) | `achievements.list`, `achievements.points` | — |
| Progressão (Wheel of Destiny) | `progression` | — | simulado (mock) | `wheel.points`, `wheel.slices` | `wheelSet`, `wheelReset` |
| Outfits | `outfits` | — | simulado (mock) | `outfits.list`, `outfits.current` | `outfitSet` |
| Mounts | `mounts` | — | simulado (mock) | `mounts.list`, `mounts.current` | `mountSet` |
| Atlas (Cyclopedia Map) | `atlas` | — | simulado (mock) | `atlas.areas`, `atlas.marks` | `atlasMark` |
| Minimapa | `minimap` | — | simulado (mock) | `minimap.tiles`, `minimap.center` | `minimapGo` |
| Diálogo com NPC | `npc` | — | simulado (mock) | `npc.name`, `npc.lines`, `npc.options` | `npcSay`, `npcClose` |
| Store (loja premium) | `store` | — | simulado (mock) | `store.categories`, `store.coins` | `storeBuy` |
| Imbuing | `imbuing` | — | aguardando gameplay | `imbuing.slots` | `imbue` |
| Stash / Quick Loot | `stash` | — | aguardando gameplay | `stash.items` | `stashStore` |

`sellall` (Vender tudo) é parte da Loja; `systems` é a própria janela de integração;
`players` fica reservada para o jogo online.

## O que falta para cada sistema simulado virar real

Regras de gameplay e dados do servidor (decisão de produto), nesta ordem sugerida pelo
roadmap: Imbuing / Quick Loot / Stash (M30–M33), Wheel (M36), Market. Para cada um: definir o
estado no engine, os comandos em `commands.js` com capacidade e validação, os campos no
snapshot, e então trocar o status no registro; a janela pode nascer com `systemsView` como
rascunho e ganhar a sua `*-view.js` quando a arte e o layout existirem (ver `docs/ui-rubinot.md`
para a arte do cliente já catalogada: market, store, npc, imbuing, skill wheel, atlas).
