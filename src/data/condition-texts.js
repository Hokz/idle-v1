// K1: the client's condition texts (src/data/condition-hud.js, OTClient
// modules/gamelib/player.lua ConditionIcons: tooltipBar and tooltip) in Portuguese.
// short = tooltipBar ("You are poisoned"), long = tooltip. Spell names stay as in
// the game. Translated by hand: when the client's English text changes, check here.
export const CONDITION_TEXTS = {
  burning: {
    short: 'Você está queimando',
    long: 'Efeito nocivo do tipo de dano fogo que faz seu personagem perder pontos de vida por um longo tempo. Até acabar, uma chama aparece no personagem em intervalos regulares. O dano do fogo depende da sua origem. Druids têm a habilidade mágica de curar qualquer queimadura.',
  },
  poisoned: {
    short: 'Você está envenenado',
    long: 'Condição do tipo de dano terra, causada por magias ou por certas criaturas. O dano total de um veneno varia muito, mas qualquer envenenamento sai facilmente com a magia "Cure Poison" ou a "Cure Poison Rune".',
  },
  bleeding: {
    short: 'Você está sangrando',
    long: 'Às vezes as criaturas causam feridas profundas que sangram por um tempo. Perdendo sangue, seu personagem fica cada vez mais fraco e perde vida ao longo do tempo. Quem conhece a magia "Cure Bleeding" fecha a ferida na hora.',
  },
  electrified: {
    short: 'Você está eletrificado',
    long: 'Condição do tipo de dano energia que causa perda de vida prolongada, como a queimadura do fogo. Um clarão elétrico aparece no personagem em intervalos regulares, causando dano a cada vez. Como na queimadura, só os druids podem acabar com ela, com a magia "Cure Electrification".',
  },
  freezing: {
    short: 'Você está congelando',
    long: 'Condição do tipo de dano gelo, causada pelo sopro gelado de certas criaturas. Faz seu personagem perder vida em intervalos regulares por um longo tempo. Não há remédio, mas perto de um sacerdote você pode pedir que ele o cure.',
  },
  dazzled: {
    short: 'Você está ofuscado',
    long: 'Uma luz sagrada acabou de atingir seu personagem sem piedade. Como na eletrificação, ele perde algumas vezes uma quantidade decrescente de vida. Esta condição do tipo de dano sagrado não tem remédio: espere passar ou procure a cura de um sacerdote.',
  },
  cursed: {
    short: 'Você está amaldiçoado',
    long: 'Tenha poções de vida e magias de cura à mão quando uma criatura amaldiçoar você. Com esta condição especial do tipo de dano morte, uma nuvem negra paira sobre a cabeça do personagem e, por um bom tempo, ele perde uma quantidade crescente de vida em intervalos regulares. Só os paladins, mestres da magia sagrada, curam uma maldição.',
  },
  drunk: {
    short: 'Você está bêbado',
    long: 'As tavernas são pontos de encontro onde muitos aventureiros relaxam depois das viagens com um caneco de cerveja gelada. Mas a cerveja é forte: não se surpreenda se seu personagem tiver dificuldade de andar em linha reta por um tempo.',
  },
  paralysed: {
    short: 'Você está paralisado',
    long: 'Algumas criaturas ou magias deixam seu personagem lento. Até o efeito acabar ou ser desfeito por magia de cura, ele anda bem mais devagar que o normal. Todas as outras ações, como lançar magias, continuam normais.',
  },
  rooted: {
    short: 'Você está enraizado',
    long: 'Se uma criatura lançar esta magia poderosa no seu personagem, ele não consegue se mover por alguns segundos. Este efeito não pode ser removido.',
  },
  feared: {
    short: 'Você está com medo',
    long: 'Condição que certas criaturas lançam em você. Com medo, você perde o controle do personagem por um tempo: ele foge da criatura que causou o medo, e você não pode lançar magias nem usar itens.',
  },
};
