// state.js — the duel engine: turns, aether, lanes, combat and spells.
// Pure rules, no DOM. Every action mutates the state, appends to the duel
// log, and returns effect events the table layer turns into animation.

import { CARD_POOL, DECKS, DIFFICULTIES, LANES, RIVAL_DECK, buildDeck, counterBonus } from './cards.js';

let nextUid = 1;

export function makeRng(seed) {
  let s = (seed >>> 0) || 123456789;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function makeSide(name, role, face, life, deckIds) {
  return {
    name, role, face, life, maxLife: life,
    energy: 0, maxEnergy: 0, turnsTaken: 0, fatigue: 0,
    deck: deckIds, hand: [], discard: [], lanes: [null, null, null],
  };
}

export function createDuel({ deckId = 'ember', difficulty = 'adept', rng = Math.random } = {}) {
  const diff = DIFFICULTIES[difficulty];
  const state = {
    deckId, difficulty, rng,
    turn: 'player', round: 1, over: false, winner: null,
    log: [], stats: { damageDealt: 0, creaturesPlayed: 0, spellsCast: 0, turns: 0 },
    players: {
      player: makeSide('You', `${DECKS[deckId].name} duelist`, '🧙', 20, buildDeck(DECKS[deckId].list, rng)),
      rival: makeSide('Maera', 'the Tidecaller', '🧜‍♀️', diff.rivalLife, buildDeck(RIVAL_DECK, rng)),
    },
  };
  drawCards(state, 'player', 5);
  drawCards(state, 'rival', difficulty === 'master' ? 6 : 5);
  logLine(state, 'player', `The duel begins — your <b>${DECKS[deckId].name}</b> against Maera the Tidecaller.`);
  beginTurn(state, 'player', true);
  return state;
}

export const other = (side) => (side === 'player' ? 'rival' : 'player');
export const cardOf = (id) => CARD_POOL[id];

export function logLine(state, side, html) {
  state.log.push({ side, html });
  if (state.log.length > 40) state.log.shift();
}

export function drawCards(state, side, count) {
  const p = state.players[side];
  const events = [];
  for (let i = 0; i < count; i++) {
    if (p.deck.length === 0) {
      p.fatigue += 1;
      p.life -= p.fatigue;
      logLine(state, side, `${p.name} has no cards left — fatigue bites for <b>${p.fatigue}</b>.`);
      events.push({ kind: 'heroHit', side, amount: p.fatigue });
      continue;
    }
    const id = p.deck.pop();
    if (p.hand.length >= 8) {
      p.discard.push(id);
      logLine(state, side, `${p.name}'s hand is full — <b>${cardOf(id).name}</b> burns away.`);
    } else {
      p.hand.push(id);
    }
  }
  checkEnd(state);
  return events;
}

// Start-of-turn: aether grows (3, 4, 5 … capped at 8) and refills, Growth
// creatures swell, frozen creatures thaw but stay exhausted, then draw.
export function beginTurn(state, side, opening = false) {
  const p = state.players[side];
  state.turn = side;
  p.turnsTaken += 1;
  if (side === 'player') state.stats.turns += 1;
  p.maxEnergy = Math.min(2 + p.turnsTaken, 8);
  p.energy = p.maxEnergy;
  for (const creature of p.lanes) {
    if (!creature) continue;
    if (creature.keywords.includes('growth')) {
      creature.atk += 1; creature.hp += 1; creature.maxHp += 1;
      logLine(state, side, `<b>${creature.name}</b> grows to ${creature.atk}/${creature.hp}.`);
    }
    creature.exhausted = creature.frozen;
    creature.frozen = false;
  }
  if (!opening) drawCards(state, side, 1);
  logLine(state, side, side === 'player'
    ? `— Your turn ${p.turnsTaken}: <b>${p.energy} aether</b>.`
    : `— Maera's turn ${p.turnsTaken}: <b>${p.energy} aether</b>.`);
}

export function endTurn(state) {
  const next = other(state.turn);
  if (next === 'player') state.round += 1;
  beginTurn(state, next);
}

// A creature standing in its own element's lane strikes harder.
export function laneBonus(creature, laneIndex) {
  return LANES[laneIndex].element === creature.element ? 1 : 0;
}
export function effectiveAtk(creature, laneIndex) {
  return creature.atk + laneBonus(creature, laneIndex);
}

function summon(state, side, cardId, laneIndex) {
  const def = cardOf(cardId);
  const creature = {
    uid: nextUid++, id: cardId, name: def.name, element: def.element,
    atk: def.atk, hp: def.hp, maxHp: def.hp, sigil: def.sigil,
    keywords: [...(def.keywords || [])],
    shieldUp: (def.keywords || []).includes('shield'),
    frozen: false, exhausted: !(def.keywords || []).includes('swift'),
  };
  state.players[side].lanes[laneIndex] = creature;
  return creature;
}

export function playableLanes(state, side, handIndex) {
  const def = cardOf(state.players[side].hand[handIndex]);
  if (!def || def.kind !== 'creature') return [];
  if (def.cost > state.players[side].energy) return [];
  return [0, 1, 2].filter((lane) => !state.players[side].lanes[lane]);
}

export function playCreature(state, side, handIndex, laneIndex) {
  const p = state.players[side];
  const [cardId] = p.hand.splice(handIndex, 1);
  const def = cardOf(cardId);
  p.energy -= def.cost;
  const creature = summon(state, side, cardId, laneIndex);
  if (side === 'player') state.stats.creaturesPlayed += 1;
  logLine(state, side, `${p.name} summons <b>${def.name}</b> (${effectiveAtk(creature, laneIndex)}/${def.hp}) into the ${LANES[laneIndex].name.toLowerCase()}.`);
  return [{ kind: 'summon', side, lane: laneIndex, name: def.name }];
}

// Legal spell targets as { kind: 'creature'|'hero', side, lane? }.
export function spellTargets(state, side, handIndex) {
  const def = cardOf(state.players[side].hand[handIndex]);
  if (!def || def.kind !== 'spell' || def.cost > state.players[side].energy) return [];
  const foe = other(side);
  const creaturesOf = (s) => [0, 1, 2]
    .filter((lane) => state.players[s].lanes[lane])
    .map((lane) => ({ kind: 'creature', side: s, lane }));
  switch (def.effect.target) {
    case 'none': return [{ kind: 'none', side }];
    case 'hero': return [{ kind: 'hero', side }];
    case 'friendly': return creaturesOf(side);
    case 'enemy': return creaturesOf(foe);
    case 'any': return [...creaturesOf(foe), ...creaturesOf(side),
      { kind: 'hero', side: foe }, { kind: 'hero', side }];
    default: return [];
  }
}

export function castSpell(state, side, handIndex, target) {
  const p = state.players[side];
  const [cardId] = p.hand.splice(handIndex, 1);
  const def = cardOf(cardId);
  p.energy -= def.cost;
  p.discard.push(cardId);
  if (side === 'player') state.stats.spellsCast += 1;
  const { type, amount } = def.effect;
  const events = [{ kind: 'spell', side, name: def.name }];
  logLine(state, side, `${p.name} casts <b>${def.name}</b>.`);
  if (type === 'damage' || type === 'drain') {
    events.push(...dealDamage(state, side, target, amount));
    if (type === 'drain') events.push(...healHero(state, side, amount));
  } else if (type === 'heal') {
    events.push(...healHero(state, side, amount));
  } else if (type === 'draw') {
    events.push(...drawCards(state, side, amount));
    logLine(state, side, `${p.name} draws <b>${amount} cards</b>.`);
  } else if (type === 'buff') {
    const creature = state.players[target.side].lanes[target.lane];
    if (creature) {
      creature.atk += amount; creature.hp += amount; creature.maxHp += amount;
      logLine(state, side, `<b>${creature.name}</b> swells to ${creature.atk}/${creature.hp}.`);
      events.push({ kind: 'buff', side: target.side, lane: target.lane, amount });
    }
  } else if (type === 'freeze') {
    const creature = state.players[target.side].lanes[target.lane];
    if (creature) {
      creature.frozen = true;
      logLine(state, side, `<b>${creature.name}</b> is frozen solid.`);
      events.push({ kind: 'freeze', side: target.side, lane: target.lane });
    }
  }
  checkEnd(state);
  return events;
}

export function healHero(state, side, amount) {
  const p = state.players[side];
  const healed = Math.min(amount, p.maxLife - p.life);
  p.life += healed;
  if (healed > 0) logLine(state, side, `${p.name} recovers <b>${healed} life</b> (${p.life}/${p.maxLife}).`);
  return healed > 0 ? [{ kind: 'heroHeal', side, amount: healed }] : [];
}

// Damage to a creature (shield, death, discard) or straight to a hero.
export function dealDamage(state, sourceSide, target, amount) {
  const events = [];
  if (target.kind === 'hero') {
    const p = state.players[target.side];
    p.life -= amount;
    if (sourceSide === 'player' && target.side === 'rival') state.stats.damageDealt += amount;
    logLine(state, sourceSide, `${p.name} takes <b>${amount} damage</b> (${Math.max(0, p.life)}/${p.maxLife} life).`);
    events.push({ kind: 'heroHit', side: target.side, amount });
  } else {
    const p = state.players[target.side];
    const creature = p.lanes[target.lane];
    if (!creature) return events;
    if (creature.shieldUp && amount > 0) {
      creature.shieldUp = false;
      logLine(state, target.side, `<b>${creature.name}</b>'s shield shatters, absorbing the blow.`);
      events.push({ kind: 'shieldPop', side: target.side, lane: target.lane });
      return events;
    }
    creature.hp -= amount;
    events.push({ kind: 'creatureHit', side: target.side, lane: target.lane, amount });
    if (creature.hp <= 0) {
      p.lanes[target.lane] = null;
      p.discard.push(creature.id);
      logLine(state, target.side, `<b>${creature.name}</b> is destroyed.`);
      events.push({ kind: 'creatureDeath', side: target.side, lane: target.lane, name: creature.name });
    } else {
      logLine(state, sourceSide, `<b>${creature.name}</b> takes ${amount} damage (${creature.hp} health left).`);
    }
  }
  checkEnd(state);
  return events;
}

// Lane-locked combat: a creature fights the creature opposite it, or the
// hero behind an empty lane — unless a Guard anywhere demands attention.
export function legalAttackTargets(state, side, laneIndex) {
  const creature = state.players[side].lanes[laneIndex];
  if (!creature || creature.exhausted || creature.frozen || state.turn !== side || state.over) return [];
  const foe = other(side);
  const guards = [0, 1, 2].filter((lane) => {
    const c = state.players[foe].lanes[lane];
    return c && c.keywords.includes('guard');
  });
  if (guards.length > 0) return guards.map((lane) => ({ kind: 'creature', side: foe, lane }));
  if (state.players[foe].lanes[laneIndex]) return [{ kind: 'creature', side: foe, lane: laneIndex }];
  return [{ kind: 'hero', side: foe }];
}

export function attack(state, side, laneIndex, target) {
  const p = state.players[side];
  const attacker = p.lanes[laneIndex];
  const events = [{ kind: 'attack', side, lane: laneIndex, target }];
  attacker.exhausted = true;
  const foe = other(side);
  if (target.kind === 'hero') {
    const damage = effectiveAtk(attacker, laneIndex);
    logLine(state, side, `<b>${attacker.name}</b> strikes ${state.players[foe].name} directly for <b>${damage}</b>.`);
    events.push(...dealDamage(state, side, target, damage));
    if (attacker.keywords.includes('leech')) events.push(...healHero(state, side, damage));
    return events;
  }
  const defender = state.players[foe].lanes[target.lane];
  const bonus = counterBonus(attacker.element, defender.element);
  const damage = effectiveAtk(attacker, laneIndex) + bonus;
  const back = effectiveAtk(defender, target.lane) + counterBonus(defender.element, attacker.element);
  logLine(state, side, `<b>${attacker.name}</b> attacks <b>${defender.name}</b> for <b>${damage}</b>${bonus ? ' (counter-cycle +1)' : ''}.`);
  events.push(...dealDamage(state, side, target, damage));
  if (attacker.keywords.includes('leech')) events.push(...healHero(state, side, damage));
  // The defender strikes back even as it falls; thorns sting on top.
  if (p.lanes[laneIndex] === attacker) {
    events.push(...dealDamage(state, foe, { kind: 'creature', side, lane: laneIndex }, back));
  }
  if (defender.keywords.includes('thorns') && p.lanes[laneIndex] === attacker) {
    logLine(state, foe, `<b>${defender.name}</b>'s thorns sting for 1.`);
    events.push(...dealDamage(state, foe, { kind: 'creature', side, lane: laneIndex }, 1));
  }
  checkEnd(state);
  return events;
}

export function checkEnd(state) {
  if (state.over) return;
  const { player, rival } = state.players;
  if (rival.life <= 0 && player.life > 0) {
    state.over = true; state.winner = 'player';
    logLine(state, 'player', 'Maera the Tidecaller is swept away. <b>Victory!</b>');
  } else if (player.life <= 0) {
    state.over = true; state.winner = 'rival';
    logLine(state, 'rival', 'Your hero falls beneath the twin currents. <b>Defeat.</b>');
  }
}
