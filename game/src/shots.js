// shots.js — curated mid-duel scenes for screenshots (?shot=table and
// friends). Each scene is a real duel state built with the same engine
// objects the game plays with, arranged so a single frame shows the whole
// game: both hands, three contested lanes, readable costs and stats, life
// totals, aether, the log, and a spell already aimed at its targets.

import { CARD_POOL } from './cards.js';
import { createDuel, logLine, makeRng, spellTargets } from './state.js';

let shotUid = 9000;
function creature(id, overrides = {}) {
  const def = CARD_POOL[id];
  return {
    uid: shotUid++, id, name: def.name, element: def.element,
    atk: def.atk, hp: def.hp, maxHp: def.hp, sigil: def.sigil,
    keywords: [...(def.keywords || [])],
    shieldUp: (def.keywords || []).includes('shield'),
    frozen: false, exhausted: false, ...overrides,
  };
}

function midDuel() {
  const state = createDuel({ deckId: 'ember', difficulty: 'adept', rng: makeRng(20261218) });
  const player = state.players.player;
  const rival = state.players.rival;
  state.round = 6;
  state.log = [];
  player.life = 14; rival.life = 11;
  player.energy = 5; player.maxEnergy = 6;
  player.turnsTaken = 6; rival.turnsTaken = 5;
  player.deck = player.deck.slice(0, 13);
  rival.deck = rival.deck.slice(0, 12);
  player.discard = ['cinder_imp', 'spark_lash', 'ash_hound', 'gale_falcon'];
  rival.discard = ['foam_sprite', 'undertow', 'riptide_dancer'];
  player.hand = ['ash_hound', 'cinder_rain', 'ember_knight', 'spark_lash', 'magma_brute', 'kindle'];
  rival.hand = ['tide_serpent', 'undertow', 'deep_insight', 'void_reaper', 'tidal_surge'];
  player.lanes = [
    creature('ember_knight'),                       // shield up, lane bonus
    creature('bloom_stag', { hp: 3 }),              // leech, wounded
    creature('thorn_bear', { atk: 5, hp: 6, maxHp: 7 }), // blessed by the canopy
  ];
  rival.lanes = [
    creature('tide_serpent', { hp: 2 }),            // nearly dead: a target
    creature('reef_guardian'),                      // guarding the wave lane
    creature('gale_falcon', { frozen: true, exhausted: true }),
  ];
  state.stats = { damageDealt: 13, creaturesPlayed: 7, spellsCast: 3, turns: 6 };
  logLine(state, 'rival', 'Maera summons <b>Reef Guardian</b> (2/6) into the wave lane.');
  logLine(state, 'player', '<b>Ember Knight</b> attacks <b>Tide Serpent</b> for <b>4</b>.');
  logLine(state, 'player', '<b>Tide Serpent</b> takes 4 damage (2 health left).');
  logLine(state, 'rival', '<b>Gale Falcon</b> is frozen solid.');
  logLine(state, 'player', '— Your turn 6: <b>5 aether</b> left. Cinder Rain is aimed…');
  return state;
}

export function shotScene(name) {
  const state = midDuel();
  const ui = {
    selectedHand: null, selectedAttacker: null, targets: [], dropLanes: [],
    hint: 'Click a glowing card to play it.', busy: false, fxClass: null,
  };
  if (name === 'table') {
    ui.selectedHand = 1; // Cinder Rain, aimed at every legal target
    ui.targets = spellTargets(state, 'player', 1);
    ui.hint = 'Cinder Rain: deal 4 damage — click a glowing target!';
    return { state, ui, overlay: null, floaters: true };
  }
  if (name === 'victory') {
    state.players.rival.life = 0;
    state.over = true; state.winner = 'player';
    logLine(state, 'player', '<b>Cinder Rain</b> falls. Maera is swept away. <b>Victory!</b>');
    return { state, ui, overlay: 'victory', floaters: false };
  }
  if (name === 'defeat') {
    state.players.player.life = 0;
    state.players.rival.life = 6;
    state.over = true; state.winner = 'rival';
    logLine(state, 'rival', '<b>Abyss Leviathan</b> strikes you directly for <b>8</b>. <b>Defeat.</b>');
    return { state, ui, overlay: 'defeat', floaters: false };
  }
  return { state, ui, overlay: null, floaters: false };
}
