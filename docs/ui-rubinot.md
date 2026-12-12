# Interface do cliente RubinOT no Idle (H4)

A interface do jogo tem duas peles com as **mesmas variáveis CSS**:

- **Pública** (repositório, GitHub Pages, celular): arte genérica do OTClient (MIT, `assets/ui-otc/`)
  e desenhos próprios. É o que `src/ui/otc-skin.css` define (gerado por `tools/build-otc-skin.mjs`).
- **Local** (só no PC do Danilao): a arte do cliente RubinOT, lida de `graphics_resources.rcc`
  para `local-sprites/ui/` (pasta no `.gitignore`, nunca commitada). `local-sprites/ui/skin.css`
  redefine as mesmas variáveis apontando para os arquivos do cliente.

Nenhuma regra de jogo, comando ou dado muda: a pele troca só a apresentação
(`src/ui/game.css` e cinco pontos de JS que leem uma variável da pele).

## Como ligar a pele local no PC

```
node tools/import-rcc-ui.mjs "C:\Users\dgarc\AppData\Local\RubinOT\bin\graphics_resources.rcc"
node serve.mjs
```

Abra http://localhost:8080/. O console do navegador diz `pele do cliente: local-sprites/ui/skin.css`
e o `<html>` ganha a classe `skin-local`. Sem a pasta (link público) nada muda.

O importador escreve em `local-sprites/ui/`:

| Arquivo | O que é |
|---|---|
| `files/…` | os 890 arquivos do `.rcc`, com pastas, nomes, resolução e alpha originais (sem redimensionar nem recomprimir) |
| `catalog.json` / `catalog.csv` | catálogo pesquisável: Asset ID, nome, categoria, subcategoria, arquivo-fonte, caminho original, caminho extraído, dimensões, estado visual, componente do Idle, SHA-256, identificação, licença, integração |
| `gallery.html` | galeria com miniaturas, busca por nome/caminho/componente e filtros de categoria, componente e identificação |
| `skin.css` | a pele local (variáveis de `src/data/hud-skin.js` → arquivos do cliente) |
| `PROVENIENCIA.md` | fonte, hash, data, licença e contagem por categoria |

`--out <pasta>` muda o destino; `--no-files` refaz catálogo e `skin.css` sem copiar os arquivos.

## Peças

| Peça | Papel |
|---|---|
| `tools/import-rcc-ui.mjs` | lê o `.rcc` do Qt (árvore, nomes UTF-16, blobs zlib), classifica (`RULES`), cataloga e gera a pele local |
| `src/data/hud-skin.js` | o registro `HUD_SKIN`: cada chave semântica (`hud.*`, `ui.*`) com o componente do Idle, a arte pública e a arte do cliente (arquivo, borda 9-slice, folhas de estados) |
| `tools/build-otc-skin.mjs` | gera `src/ui/otc-skin.css`; falha se alguma variável da pele local ficar sem valor público |
| `src/ui/local-skin.js` | carrega `skin.css` (com URLs absolutas: o Chrome resolve `url()` de uma variável contra a folha que a usa), põe `html.skin-local`, e dá ao JS `skinVar`/`skinUrl` |
| `src/ui/game.css` | bloco "H4" antes do H3 (barras, dica, diálogos, o que muda sob `html.skin-local`) e o fim do bloco H1 (slots, abas, caixas, menu, modo de luta, cursores, só `#app.frame`) |
| `tests/h4-ui-skin.test.mjs` | leitor do `.rcc` com um pacote sintético, classificação, catálogo, pele local e pública, registro, CSS |

JS que lê a pele: `game.js` (`.sym` da barra, ícone do menu de janelas, cooldown por variável),
`condition-icons.js` (flags do cliente sob a pele local), `slot-silhouettes.js` (silhueta do slot).

## Mapeamento RubinOT → Idle

| Chave | Componente do Idle | Público (OTClient / próprio) | Local (cliente RubinOT) |
|---|---|---|---|
| `hud.frame.window` | Corpo da janela (`#app.frame .win`) | OTClient miniwindow_body.png | 2pixel-up-frame-borderimage.png |
| `hud.frame.window.header` | Título da janela | OTClient miniwindow_header.png | 2pixel-up-header-smoother.png |
| `hud.window.buttons` | Botões da janela (minimizar, soltar, fechar) | OTClient miniwindow_buttons.png | skin/classic/min-button-small-*, max-button-small-*, exit-button-small-* |
| `hud.frame.sidebar` | Fundo das colunas laterais | OTClient background_dark.png | background-dark.png |
| `hud.frame.map` | Moldura do mapa | OTClient panel_map.png | background.png |
| `hud.background.bottom` | Fundo da barra de atalhos e do console | OTClient actionbar_background-light.png | background-dark.png |
| `ui.button` | Botões (9-slice, normal / pressionado) | OTClient buttons.png | skin/classic/button-9grid-idle.png, -pressed.png |
| `ui.scrollbar` | Barra de rolagem | OTClient scrollbar.png | skin/classic/scrollbar-*.png |
| `hud.frame.panel` | Painel com título (Bênçãos) | OTClient outfits/minipanel.png | widget-borderimage.png |
| `hud.frame.dialog` | Diálogos (criar personagem, resumo, morte) | OTClient (borda do painel) | skin/classic/dialog-frame-borderimage.png |
| `hud.bar.health` | Barra de vida (moldura, preenchimento, símbolo) | cor do jogo | hitpoints-manapoints-bar-border.png, hitpoints-bar-filled.png, hitpoints-symbol.png |
| `hud.bar.mana` | Barra de mana | cor do jogo | mana-bar-filled.png, mana-symbol.png |
| `hud.bar.experience` | Barra de XP | cor do jogo | progressbar-yellow-small.png |
| `hud.bar.skill` | Barras das skills | cor do jogo | progressbar-green-small.png |
| `hud.slot.container` | Célula de mochila / loot / equipamento | CSS do jogo | containerslot.png |
| `hud.actionbar.slot` | Célula da barra de atalhos | CSS do jogo | slot-actionbar.png |
| `hud.actionbar.cooldown` | Varredura do cooldown | conic-gradient | spells/action-bar-cooldown.png (101 quadros) |
| `hud.cooldown.groups` | Ícones dos grupos na barra de cooldown (K2) | símbolos de texto do jogo | spells/spellgroup-icons-20x20.png (recortes de cooldown.otui) |
| `ui.checkbox` | Caixa de seleção | OTClient checkbox.png | skin/classic/checkbox-*.png |
| `ui.radio` | Botão de rádio | OTClient checkbox_round.png | skin/classic/radio-*.png |
| `ui.tab` | Abas do console | OTClient tabbutton_square.png | console-tab-passive.png, console-tab-active.png |
| `hud.slot.equipment` | Silhueta dos slots vazios | desenho próprio (`slot-silhouettes.js`) | inventory-*.png |
| `hud.icon.condition` | Ícones de condição sob a vida | quadrado colorido / pacote local | player-state-flags.png (tira de 41) |
| `hud.icon.fightmode` | Botões de modo de luta | glifos de texto | button-combat-*-up/down.png |
| `hud.menu.icons` | Ícones do menu Janelas | nenhum | icon-*.png do menu superior do cliente |
| `hud.cursor` | Cursores | do sistema | cursors/cursor-default.png, cursors/pointinghand.png |
| `hud.login` | Tela de novo personagem | fundo do jogo | title.jpg, client-dragon-logo-regular.png |
| `ui.tooltip` | Dica de item | CSS do jogo | 1pixel-down-frame.png |

Medidas (9-slice, folhas, quadros) estão em `src/data/hud-skin.js`, tiradas das imagens
(o layout do cliente RubinOT vive compilado no `rclient.exe`, sem `.otui`).

## Catálogo: 890 recursos em 36 categorias

80 arquivos entram na pele local; o resto fica como referência privada (`integration: reference only`).
49 estão como `probable` (uso provável, não provado no cliente); 1 ficou **UNIDENTIFIED**:
`images/icon_3arrows.png` (7×9, três setas, sem uso conhecido).

| Categoria | Arquivos | Na pele local | Prováveis |
|---|---|---|---|
| Miscellaneous UI | 394 | 4 | 9 |
| Buttons | 111 | 18 | 0 |
| Battle List | 41 | 6 | 0 |
| Store Interface | 36 | 1 | 2 |
| Progress Bars | 32 | 2 | 0 |
| Minimap UI | 29 | 0 | 0 |
| Chat and Console | 29 | 0 | 0 |
| Experience Bars | 24 | 0 | 24 |
| Panels | 23 | 4 | 0 |
| Status Icons | 21 | 0 | 0 |
| Borders | 16 | 0 | 0 |
| Cursors | 16 | 2 | 0 |
| Scrollbars | 12 | 6 | 0 |
| Window Frames | 12 | 7 | 0 |
| Map Markers | 11 | 0 | 1 |
| Equipment Slots | 10 | 10 | 0 |
| Character Selection | 8 | 0 | 8 |
| Login Screen | 6 | 2 | 1 |
| Checkboxes | 6 | 5 | 0 |
| Dialogs | 6 | 0 | 0 |
| Sliders | 5 | 0 | 0 |
| Trade Interface | 5 | 1 | 0 |
| Inventory Slots | 5 | 1 | 0 |
| Containers, Cooldowns, Backgrounds, Health Bars | 4 cada | 0 / 1 / 1 / 3 | 0 |
| Market Interface, Action Bars | 3 cada | 0 / 1 | 3 / 0 |
| Fonts, Tabs, Mana Bars | 2 cada | 0 / 2 / 2 | 0 |
| Tooltips, Context Menus, Buffs and Debuffs, UNIDENTIFIED | 1 cada | 0 / 0 / 1 / 0 | 1 / 0 / 0 / 0 |

Conferido na tela (público e local, `tools/layout-check.mjs` em 1280×720, 1920×1080 e 390×844):
novo personagem, janelas e seus botões, Personagem (vida, mana, XP, símbolos), Equipamento
(silhuetas, modos de luta), Skills (barras), Mochila e Loot (células), barra de atalhos
(células, cooldown), Battle List (caixa de seleção), console (abas), menu Janelas (ícones),
condições (tira de flags), dica de item, cursores.

## Ainda não integrado (arte do cliente sem lugar no Idle, ou lugar sem arte)

- **Ícones das skills** (`icons-skills.png`, 9 ícones de 9×9): a ordem não está provada; as skills
  seguem só com texto.
- **Ícones da Battle List** (`icon-battlelist-*`: filtros, ordem): a Battle List do Idle usa um `<select>`.
- **Fonte bitmap** `fonts/Verdana10px.fnt`: a pele local usa Verdana do sistema em 9 px nas barras.
- **Sliders e campos de texto** do cliente (`skin/classic/slider-*`, `input-*`): o Idle usa os nativos.
- **Minimapa, marcadores de mapa, Store, Market, NPC, seleção de personagem, skill wheel,
  imbuing, daily reward, social, tutorial**: o Idle não tem essas janelas (ver a camada de
  integração de gameplay, `docs/integracao-gameplay.md`, quando existir).
- **Molduras alternativas** (`3pixel-frame`, `1pixel-down-frame` fora da dica): sem uso.

## Licenciamento e proveniência

- A arte do cliente é da CipSoft GmbH / RubinOT. Fica só em `local-sprites/ui/` no PC
  (referência privada de desenvolvimento, decisão do Danilao em 2026-12-10). O repositório, o link
  público e o celular levam só arte própria ou do OTClient (MIT).
- `tests/catalog.test.mjs` e `tests/h1-otc-skin.test.mjs` falham se um arquivo do cliente ou uma
  cópia da arte do OTClient aparecer fora de `local-sprites/`.
- Três imagens de `assets/ui-otc/` (moldura de 2 px, fundo escuro, fundo do mapa) são, byte a
  byte, as mesmas do cliente: texturas planas que o OTClient distribui sob MIT. Anotado em
  `assets/ui-otc/LICENSE-otclient.txt`; redesenhar é fácil se o projeto quiser zero sobreposição.
- Cada recurso tem SHA-256 e caminho original no catálogo; `PROVENIENCIA.md` guarda o hash do
  `.rcc`, a data e a contagem por categoria.
