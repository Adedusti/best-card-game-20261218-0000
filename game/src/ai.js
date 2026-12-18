// ai.js — Maera the Tidecaller's brain. She scores every legal play,
// spell and attack each step of her turn and takes the best one, so her
// choices can be read and countered: she removes your biggest threat,
// trades up when she can, freezes what she cannot kill, and goes for the
// hero when the lanes open. Difficulty bends how sharply she scores.

import { cardOf, effectiveAtk, legalAttackTargets, playableLanes, spellTargets } from './state.js';

const KEYWORD_VALUE = { swift: 1.2, guard: 1.6, shield: 1.4, leech: 1.3, growth: 1.8, thorns: 1.0 };

function creatureValue(creature, lane) {
  let value = effectiveAtk(creature, lane) * 1.15 + creature.hp;
  for (const k of creature.keywords) value += KEYWORD_VALUE[k] || 0;
  if (creature.shieldUp) value += 1.2;
  return value;
}

function scoreCreaturePlay(state, handIndex, lane) {
  const def = cardOf(state.players.rival.hand[handIndex]);
  let score = def.atk * 1.15 + def.hp + def.cost * 0.35;
  for (const k of def.keywords || []) score += KEYWORD_VALUE[k] || 0;
  // Prefer the lane her element owns, and block your strongest lane.
  if (def.element === ['ember', 'tide', 'grove'][lane]) score += 1.4;
  const opposite = state.players.player.lanes[lane];
  if (opposite) score += Math.min(2, effectiveAtk(opposite, lane) * 0.3);
  if (state.players.rival.life <= 8 && (def.keywords || []).includes('guard')) score += 3;
  return score;
}

function scoreSpell(state, handIndex, target) {
  const def = cardOf(state.players.rival.hand[handIndex]);
  const { type, amount } = def.effect;
  const rival = state.players.rival;
  const player = state.players.player;
  if (type === 'draw') return rival.hand.length <= 5 ? 6.5 : 3.5;
  if (type === 'heal') return rival.life <= 11 ? 7 : rival.life <= 15 ? 3 : -2;
  if (type === 'buff') {
    if (target.kind !== 'creature') return -9;
    const c = rival.lanes[target.lane];
    return c ? 3 + amount + (c.exhausted ? 0 : 1.5) : -9;
  }
  if (type === 'freeze') {
    if (target.kind !== 'creature' || target.side !== 'player') return -9;
    const c = player.lanes[target.lane];
    if (!c || c.exhausted || c.frozen) return -4;
    return 2.5 + effectiveAtk(c, target.lane) * 0.9;
  }
  // damage / drain
  if (target.kind === 'hero') {
    if (target.side === 'rival') return -9;
    if (amount >= player.life) return 100; // lethal: always take it
    return player.life <= 9 ? 5 + amount : amount * 0.55;
  }
  const c = state.players[target.side].lanes[target.lane];
  if (!c) return -9;
  if (target.side === 'rival') return -9;
  if (c.shieldUp) return 1.2; // popping a shield is rarely worth a spell
  const kills = amount >= c.hp;
  return kills ? 4 + creatureValue(c, target.lane) : amount * 0.8;
}

function scoreAttack(state, lane, target) {
  const attacker = state.players.rival.lanes[lane];
  const player = state.players.player;
  const atk = effectiveAtk(attacker, lane);
  if (target.kind === 'hero') {
    if (atk >= player.life) return 100;
    let score = 3.2 + atk * 0.85;
    if (attacker.keywords.includes('leech')) score += 1.6;
    if (player.life <= 10) score += 2.2;
    return score;
  }
  const defender = player.lanes[target.lane];
  const defAtk = effectiveAtk(defender, target.lane);
  const kills = atk >= defender.hp && !defender.shieldUp;
  const dies = defAtk >= attacker.hp && !attacker.shieldUp;
  let score = 1.5;
  if (kills) score += creatureValue(defender, target.lane) * 0.95;
  if (dies) score -= creatureValue(attacker, lane) * 0.9;
  if (kills && !dies) score += 2.4; // a clean trade up
  if (!kills && dies) score -= 3.5; // never suicide into a wall
  if (defender.keywords.includes('growth')) score += 1.6;
  if (state.players.rival.life <= 8 && defAtk >= 4) score += 1.8; // race defence
  return score;
}

// One decision per call; the table layer animates it, then asks again.
export function chooseRivalAction(state) {
  if (state.over || state.turn !== 'rival') return null;
  const skill = { casual: 0, adept: 1, master: 2 }[state.difficulty];
  const rival = state.players.rival;
  const options = [];
  rival.hand.forEach((cardId, handIndex) => {
    const def = cardOf(cardId);
    if (def.cost > rival.energy) return;
    if (def.kind === 'creature') {
      for (const lane of playableLanes(state, 'rival', handIndex)) {
        options.push({ type: 'creature', handIndex, lane, score: scoreCreaturePlay(state, handIndex, lane) });
      }
    } else {
      for (const target of spellTargets(state, 'rival', handIndex)) {
        options.push({ type: 'spell', handIndex, target, score: scoreSpell(state, handIndex, target) });
      }
    }
  });
  [0, 1, 2].forEach((lane) => {
    for (const target of legalAttackTargets(state, 'rival', lane)) {
      options.push({ type: 'attack', lane, target, score: scoreAttack(state, lane, target) });
    }
  });
  const viable = options.filter((o) => o.score > 0.4);
  if (viable.length === 0) return null;
  viable.sort((a, b) => b.score - a.score);
  if (skill === 0) {
    // Casual Maera drifts: often a middling play, sometimes none at all.
    if (state.rng() < 0.16) return null;
    return viable[Math.floor(state.rng() * Math.min(viable.length, 4))];
  }
  if (skill === 1 && viable.length > 1 && state.rng() < 0.22) return viable[1];
  return viable[0];
}
