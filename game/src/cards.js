// cards.js — the Ember & Tide card pool, elements, lanes and decks.
//
// Four elements ride one counter-cycle: Ember burns Grove, Grove drinks
// Tide, Tide douses Ember. Storm stands outside the cycle and pays for it
// with speed. Every card is original to this game: names, numbers, art
// sigils and rules text were written for the Twin Currents duel.

export const ELEMENTS = {
  ember: { name: 'Ember', color: '#ff9a3d', beats: 'grove', sigil: '▲' },
  tide: { name: 'Tide', color: '#4fd2ff', beats: 'ember', sigil: '●' },
  grove: { name: 'Grove', color: '#5fe08a', beats: 'tide', sigil: '◆' },
  storm: { name: 'Storm', color: '#c39aff', beats: null, sigil: '✦' },
};

export const LANES = [
  { id: 'cinder', name: 'CINDER LANE', element: 'ember', icon: '🔥', bonus: 'Ember creatures +1 ⚔ here' },
  { id: 'wave', name: 'WAVE LANE', element: 'tide', icon: '🌊', bonus: 'Tide creatures +1 ⚔ here' },
  { id: 'thorn', name: 'THORN LANE', element: 'grove', icon: '🌿', bonus: 'Grove creatures +1 ⚔ here' },
];

export const KEYWORDS = {
  swift: 'Swift — can attack the turn it is played.',
  guard: 'Guard — enemies must attack this first.',
  shield: 'Shield — ignores the first damage it takes.',
  leech: 'Leech — heals your hero for damage it deals.',
  growth: 'Growth — +1/+1 at the start of your turn.',
  thorns: 'Thorns — attackers take 1 damage back.',
};

// kind: 'creature' (atk/hp, played to a lane) or 'spell' (effect, target).
// effect: { type: 'damage'|'heal'|'buff'|'freeze'|'draw'|'drain', amount,
//           target: 'any'|'creature'|'friendly'|'enemy'|'hero'|'none' }
export const CARD_POOL = {
  // ---- Ember: fast, fragile, face damage ----
  cinder_imp: { name: 'Cinder Imp', element: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, sigil: '😈', keywords: ['swift'], text: '<b>Swift.</b> It arrives already swinging.' },
  ash_hound: { name: 'Ash Hound', element: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, sigil: '🐺', keywords: [], text: 'Tracks its prey by the smell of smoke.' },
  ember_knight: { name: 'Ember Knight', element: 'ember', kind: 'creature', cost: 3, atk: 3, hp: 4, sigil: '♞', keywords: ['shield'], text: '<b>Shield.</b> Her plume never stops smouldering.' },
  magma_brute: { name: 'Magma Brute', element: 'ember', kind: 'creature', cost: 5, atk: 6, hp: 5, sigil: '🌋', keywords: [], text: 'The mountain learned to walk. Slowly. Angrily.' },
  phoenix_warden: { name: 'Phoenix Warden', element: 'ember', kind: 'creature', cost: 6, atk: 5, hp: 6, sigil: '🦅', keywords: ['leech'], text: '<b>Leech.</b> Every wound it deals mends its keeper.' },
  spark_lash: { name: 'Spark Lash', element: 'ember', kind: 'spell', cost: 1, sigil: '⚡', effect: { type: 'damage', amount: 2, target: 'any' }, text: 'Deal <b>2 damage</b> to any creature or hero.' },
  kindle: { name: 'Kindle the Pyre', element: 'ember', kind: 'spell', cost: 2, sigil: '🪵', effect: { type: 'buff', amount: 2, target: 'friendly' }, text: 'Give a friendly creature <b>+2/+2</b>.' },
  cinder_rain: { name: 'Cinder Rain', element: 'ember', kind: 'spell', cost: 4, sigil: '☄', effect: { type: 'damage', amount: 4, target: 'any' }, text: 'Deal <b>4 damage</b> to any creature or hero.' },

  // ---- Tide: control, freeze, card draw ----
  foam_sprite: { name: 'Foam Sprite', element: 'tide', kind: 'creature', cost: 1, atk: 1, hp: 3, sigil: '🫧', keywords: [], text: 'Mostly bubbles. Entirely unbothered.' },
  reef_guardian: { name: 'Reef Guardian', element: 'tide', kind: 'creature', cost: 3, atk: 2, hp: 6, sigil: '🐢', keywords: ['guard'], text: '<b>Guard.</b> The reef stands where it stands.' },
  tide_serpent: { name: 'Tide Serpent', element: 'tide', kind: 'creature', cost: 4, atk: 4, hp: 5, sigil: '🐍', keywords: [], text: 'It surfaces only where the current turns.' },
  abyss_leviathan: { name: 'Abyss Leviathan', element: 'tide', kind: 'creature', cost: 7, atk: 8, hp: 8, sigil: '🐙', keywords: ['guard'], text: '<b>Guard.</b> The deep sends its regards.' },
  riptide_dancer: { name: 'Riptide Dancer', element: 'tide', kind: 'creature', cost: 3, atk: 4, hp: 3, sigil: '💃', keywords: ['swift'], text: '<b>Swift.</b> You hear the music a turn too late.' },
  undertow: { name: 'Undertow', element: 'tide', kind: 'spell', cost: 2, sigil: '🌀', effect: { type: 'freeze', amount: 0, target: 'enemy' }, text: '<b>Freeze</b> an enemy creature: it skips its next attack.' },
  deep_insight: { name: 'Deep Insight', element: 'tide', kind: 'spell', cost: 2, sigil: '🔮', effect: { type: 'draw', amount: 2, target: 'none' }, text: '<b>Draw 2 cards.</b> The deep remembers everything.' },
  tidal_surge: { name: 'Tidal Surge', element: 'tide', kind: 'spell', cost: 3, sigil: '🌊', effect: { type: 'damage', amount: 3, target: 'any' }, text: 'Deal <b>3 damage</b> to any creature or hero.' },

  // ---- Grove: growth, healing, thorns ----
  sproutling: { name: 'Sproutling', element: 'grove', kind: 'creature', cost: 1, atk: 1, hp: 2, sigil: '🌱', keywords: ['growth'], text: '<b>Growth.</b> Small now. Patient always.' },
  thorn_bear: { name: 'Thorn Bear', element: 'grove', kind: 'creature', cost: 3, atk: 3, hp: 5, sigil: '🐻', keywords: ['thorns'], text: '<b>Thorns.</b> Hug at your own risk.' },
  moss_golem: { name: 'Moss Golem', element: 'grove', kind: 'creature', cost: 4, atk: 3, hp: 7, sigil: '🗿', keywords: ['guard'], text: '<b>Guard.</b> Older than the duel. Older than the lanes.' },
  elder_treant: { name: 'Elder Treant', element: 'grove', kind: 'creature', cost: 6, atk: 6, hp: 8, sigil: '🌳', keywords: ['growth'], text: '<b>Growth.</b> It counts your turns in rings.' },
  bloom_stag: { name: 'Bloom Stag', element: 'grove', kind: 'creature', cost: 4, atk: 5, hp: 4, sigil: '🦌', keywords: ['leech'], text: '<b>Leech.</b> Flowers open where it strikes.' },
  wild_mend: { name: 'Wild Mend', element: 'grove', kind: 'spell', cost: 2, sigil: '🍃', effect: { type: 'heal', amount: 5, target: 'hero' }, text: 'Restore <b>5 life</b> to your hero.' },
  root_grasp: { name: 'Root Grasp', element: 'grove', kind: 'spell', cost: 1, sigil: '🪢', effect: { type: 'freeze', amount: 0, target: 'enemy' }, text: '<b>Freeze</b> an enemy creature: it skips its next attack.' },
  canopy_blessing: { name: 'Canopy Blessing', element: 'grove', kind: 'spell', cost: 3, sigil: '☀', effect: { type: 'buff', amount: 3, target: 'friendly' }, text: 'Give a friendly creature <b>+3/+3</b>.' },

  // ---- Storm: neutral, swift, drain ----
  gale_falcon: { name: 'Gale Falcon', element: 'storm', kind: 'creature', cost: 2, atk: 2, hp: 2, sigil: '🦉', keywords: ['swift'], text: '<b>Swift.</b> It stoops out of a clear sky.' },
  storm_djinn: { name: 'Storm Djinn', element: 'storm', kind: 'creature', cost: 5, atk: 5, hp: 5, sigil: '🧞', keywords: ['shield'], text: '<b>Shield.</b> Three wishes, all of them weather.' },
  void_reaper: { name: 'Void Reaper', element: 'storm', kind: 'creature', cost: 4, atk: 4, hp: 4, sigil: '💀', keywords: ['leech'], text: '<b>Leech.</b> It harvests what the lanes leave behind.' },
  soul_siphon: { name: 'Soul Siphon', element: 'storm', kind: 'spell', cost: 3, sigil: '🕯', effect: { type: 'drain', amount: 3, target: 'any' }, text: 'Deal <b>3 damage</b> to any target and <b>heal 3</b>.' },
};

// A deck list is [cardId, copies] pairs; every deck holds 24 cards.
export const DECKS = {
  ember: {
    name: 'Ember Assault', element: 'ember', icon: '🔥',
    desc: 'Swift imps and burn spells. Win before the tide turns.',
    list: [['cinder_imp', 3], ['ash_hound', 3], ['ember_knight', 3], ['spark_lash', 3],
      ['kindle', 2], ['gale_falcon', 2], ['magma_brute', 2], ['cinder_rain', 2],
      ['phoenix_warden', 1], ['void_reaper', 1], ['soul_siphon', 2]],
  },
  tide: {
    name: 'Tide Control', element: 'tide', icon: '🌊',
    desc: 'Freeze, draw and outlast, then let the Leviathan speak.',
    list: [['foam_sprite', 3], ['reef_guardian', 3], ['riptide_dancer', 2], ['undertow', 3],
      ['deep_insight', 3], ['tidal_surge', 3], ['tide_serpent', 3], ['gale_falcon', 2],
      ['abyss_leviathan', 1], ['soul_siphon', 1]],
  },
  grove: {
    name: 'Grove Growth', element: 'grove', icon: '🌿',
    desc: 'Sproutlings that outgrow everything. Heal and endure.',
    list: [['sproutling', 3], ['thorn_bear', 3], ['moss_golem', 3], ['bloom_stag', 2],
      ['wild_mend', 2], ['root_grasp', 2], ['canopy_blessing', 3], ['elder_treant', 2],
      ['foam_sprite', 2], ['void_reaper', 2]],
  },
};

// Maera's deck mixes Tide control with Storm finishers.
export const RIVAL_DECK = [['foam_sprite', 2], ['gale_falcon', 3], ['reef_guardian', 2],
  ['riptide_dancer', 2], ['undertow', 2], ['tidal_surge', 2], ['deep_insight', 2],
  ['tide_serpent', 3], ['void_reaper', 2], ['storm_djinn', 2], ['soul_siphon', 1],
  ['abyss_leviathan', 1]];

export const DIFFICULTIES = {
  casual: { name: 'Casual', icon: '🌤', desc: 'Maera at 18 life, playing loose and learning.', rivalLife: 18, skill: 0 },
  adept: { name: 'Adept', icon: '⚔', desc: 'Maera at 20 life, trading blows with intent.', rivalLife: 20, skill: 1 },
  master: { name: 'Master', icon: '👑', desc: 'Maera at 22 life, an extra card, no mercy.', rivalLife: 22, skill: 2 },
};

export function buildDeck(list, rng) {
  const cards = [];
  for (const [id, copies] of list) {
    for (let i = 0; i < copies; i++) cards.push(id);
  }
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function counterBonus(attackerElement, defenderElement) {
  return ELEMENTS[attackerElement].beats === defenderElement ? 1 : 0;
}
