// render.js — builds every visible piece of the table from duel state:
// cards (hand, board, backs), hero chips, lane ribbon, aether pips, the
// duel log and the title-screen picks. Input handling lives in main.js;
// this module only draws and reports clicks through handler callbacks.

import { CARD_POOL, DECKS, DIFFICULTIES, ELEMENTS, LANES } from './cards.js';
import { cardOf, effectiveAtk, laneBonus, legalAttackTargets, playableLanes, spellTargets } from './state.js';

const $ = (id) => document.getElementById(id);
const el = (tag, className, html) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
};

export function elementBadge(element) {
  const e = ELEMENTS[element];
  return `<span class="elem-badge" title="${e.name}" style="color:${e.color};font-size:21px">${e.sigil}</span>`;
}

function keywordTag(keywords) {
  if (!keywords || keywords.length === 0) return '';
  const label = keywords.map((k) => k.toUpperCase()).join(' · ');
  return `<div class="keyword-tag">${label}</div>`;
}

// A full card face. `board` carries live atk/hp when the card is in a lane.
export function cardElement(cardId, board = null, laneIndex = -1) {
  const def = CARD_POOL[cardId];
  const card = el('div', `card ${def.element}${def.kind === 'spell' ? ' spell' : ''}`);
  card.dataset.cardId = cardId;
  let stats = '';
  if (def.kind === 'creature') {
    const atk = board ? effectiveAtk(board, laneIndex) : def.atk;
    const hp = board ? board.hp : def.hp;
    const atkClass = board && atk > def.atk ? ' buffed' : '';
    const hpClass = board && hp < board.maxHp ? ' hurt' : board && hp > def.hp ? ' buffed' : '';
    stats = `<div class="stat atk${atkClass}" title="Attack">⚔${atk}</div>
             <div class="stat hp${hpClass}" title="Health">♥${hp}</div>`;
  } else {
    stats = keywordTag(['spell']);
  }
  const bonus = board && laneBonus(board, laneIndex)
    ? '<div class="lane-bonus">LANE +1 ⚔</div>' : '';
  card.innerHTML = `
    <div class="cost-gem" title="Aether cost"><span>${def.cost}</span></div>
    ${elementBadge(def.element)}
    <div class="card-name">${def.name}</div>
    <div class="card-art"><div class="art-hills"></div><div class="art-sigil">${def.sigil}</div></div>
    <div class="card-text">${def.text}</div>
    ${def.kind === 'creature' ? keywordTag(board ? board.keywords : def.keywords) : ''}
    ${bonus}${stats}
    ${board && board.shieldUp ? '<div class="shield-ring"></div>' : ''}
    ${board && board.frozen ? '<div class="frozen-veil">❄</div>' : ''}`;
  return card;
}

export function cardBack(mini = false) {
  const back = el('div', `card back${mini ? ' mini-back' : ''}`,
    '<div class="back-sigil">🔥🌊</div>');
  return back;
}

function heroChip(state, side, ui, handlers) {
  const p = state.players[side];
  const chip = $(side === 'player' ? 'player-hero' : 'rival-hero');
  const targetable = ui.targets.some((t) => t.kind === 'hero' && t.side === side);
  chip.className = `hero-chip ${side}${targetable ? ' targetable' : ''}`;
  const pct = Math.max(0, Math.round((p.life / p.maxLife) * 100));
  chip.innerHTML = `
    <div class="hero-face">${p.face}</div>
    <div><div class="hero-name">${p.name}</div><div class="hero-role">${p.role}</div></div>
    <div class="life-badge">
      <div class="life-num">♥ ${Math.max(0, p.life)}</div>
      <div class="life-label">LIFE / ${p.maxLife}</div>
      <div class="life-bar"><div class="life-fill" style="width:${pct}%"></div></div>
    </div>`;
  chip.onclick = () => handlers.onHero(side);
}

function piles(state, side) {
  const p = state.players[side];
  const box = $(side === 'player' ? 'player-piles' : 'rival-piles');
  box.innerHTML = `
    <div class="pile deck"><div class="pile-stack">${p.deck.length}</div>DECK</div>
    <div class="pile discard"><div class="pile-stack">${p.discard.length}</div>DISCARD</div>`;
}

function laneRow(state, side, ui, handlers) {
  const row = $(side === 'player' ? 'player-lanes' : 'rival-lanes');
  row.innerHTML = '';
  LANES.forEach((lane, laneIndex) => {
    const slot = el('div', `lane-slot ${lane.element}`);
    slot.dataset.side = side;
    slot.dataset.lane = laneIndex;
    const creature = state.players[side].lanes[laneIndex];
    const isDrop = ui.dropLanes.includes(laneIndex) && side === 'player';
    if (isDrop) slot.classList.add('drop-ok');
    if (!creature) {
      slot.appendChild(el('div', 'lane-ghost', lane.icon));
    } else {
      const card = cardElement(creature.id, creature, laneIndex);
      card.dataset.side = side;
      card.dataset.lane = laneIndex;
      if (ui.fxClass && ui.fxClass.side === side && ui.fxClass.lane === laneIndex) {
        card.classList.add(ui.fxClass.name);
      }
      const isTarget = ui.targets.some((t) => t.kind === 'creature' && t.side === side && t.lane === laneIndex);
      if (isTarget) card.classList.add('targetable');
      if (side === 'player' && state.turn === 'player' && !state.over) {
        if (ui.selectedAttacker === laneIndex) card.classList.add('attacker');
        else if (!creature.exhausted && !creature.frozen) card.classList.add('ready');
        else card.classList.add('spent');
      }
      if (side === 'rival' && creature.exhausted) card.classList.add('spent');
      card.onclick = (ev) => { ev.stopPropagation(); handlers.onBoardCard(side, laneIndex); };
      slot.appendChild(card);
    }
    slot.onclick = () => handlers.onLane(side, laneIndex);
    row.appendChild(slot);
  });
}

function playerHand(state, ui, handlers) {
  const hand = $('player-hand');
  hand.innerHTML = '';
  const cards = state.players.player.hand;
  const room = Math.max(300, hand.clientWidth - 16);
  const step = cards.length <= 1 ? 0 : Math.min(116, (room - 124) / (cards.length - 1));
  const totalWidth = step * (cards.length - 1) + 124;
  const startX = Math.max(0, (hand.clientWidth - totalWidth) / 2);
  cards.forEach((cardId, i) => {
    const def = cardOf(cardId);
    const card = cardElement(cardId);
    const mid = (cards.length - 1) / 2;
    const rotate = (i - mid) * 3.2;
    const lift = Math.abs(i - mid) * 5;
    card.style.left = `${startX + i * step}px`;
    card.style.bottom = `${-lift + 4}px`;
    card.style.transform = `rotate(${rotate}deg)`;
    card.style.zIndex = String(10 + i);
    const playable = state.turn === 'player' && !state.over && def.cost <= state.players.player.energy
      && (def.kind === 'spell' ? spellTargets(state, 'player', i).length > 0
        : playableLanes(state, 'player', i).length > 0);
    card.classList.add(playable ? 'playable' : 'unplayable');
    if (ui.selectedHand === i) card.classList.add('selected');
    card.appendChild(el('div', 'hotkey', String(i + 1)));
    card.onclick = () => handlers.onHandCard(i);
    hand.appendChild(card);
  });
}

function rivalHand(state) {
  const hand = $('rival-hand');
  hand.innerHTML = '';
  const count = state.players.rival.hand.length;
  for (let i = 0; i < count; i++) {
    const back = cardBack(true);
    const mid = (count - 1) / 2;
    back.style.transform = `rotate(${(i - mid) * 5}deg) translateY(${Math.abs(i - mid) * 3}px)`;
    hand.appendChild(back);
  }
  const label = el('div', '', `<div style="font-size:12px;color:#e8bfd2;font-weight:700;margin-left:12px">
    Maera's hand<br><span style="font-size:19px;color:#fff">${count} cards</span></div>`);
  hand.appendChild(label);
}

function sidebar(state, ui) {
  const banner = $('turn-banner');
  if (state.over) {
    banner.textContent = state.winner === 'player' ? '🏆 Victory!' : '🌊 Defeat';
    banner.className = state.winner === 'player' ? '' : 'rival-turn';
  } else if (state.turn === 'player') {
    banner.textContent = `⚔ Your turn · round ${state.round}`;
    banner.className = '';
  } else {
    banner.textContent = `🌊 Maera's turn · round ${state.round}`;
    banner.className = 'rival-turn';
  }
  const p = state.players.player;
  const pips = Array.from({ length: p.maxEnergy }, (_, i) =>
    `<div class="pip${i < p.energy ? ' full' : ''}"></div>`).join('');
  $('energy-orb').innerHTML =
    `<div class="energy-text">◆ AETHER ${p.energy} / ${p.maxEnergy}</div><div class="energy-pips">${pips}</div>`;
  const endBtn = $('end-turn');
  endBtn.disabled = state.turn !== 'player' || state.over || ui.busy;
  const nothingToDo = state.turn === 'player' && !state.over && !ui.busy
    && !p.hand.some((id, i) => cardOf(id).cost <= p.energy
      && (cardOf(id).kind === 'spell' ? spellTargets(state, 'player', i).length > 0
        : playableLanes(state, 'player', i).length > 0))
    && [0, 1, 2].every((lane) => legalAttackTargets(state, 'player', lane).length === 0);
  endBtn.classList.toggle('pulse', nothingToDo);
  $('hint-line').textContent = ui.hint;
  const log = $('duel-log');
  log.innerHTML = state.log.slice(-9)
    .map((entry) => `<li class="${entry.side === 'rival' ? 'rival-log' : ''}">${entry.html}</li>`)
    .join('');
}

export function renderTable(state, ui, handlers) {
  heroChip(state, 'rival', ui, handlers);
  heroChip(state, 'player', ui, handlers);
  piles(state, 'rival');
  piles(state, 'player');
  rivalHand(state);
  laneRow(state, 'rival', ui, handlers);
  laneRow(state, 'player', ui, handlers);
  playerHand(state, ui, handlers);
  sidebar(state, ui);
}

export function renderLaneRibbon() {
  $('lane-ribbon').innerHTML = LANES.map((lane) =>
    `<div class="lane-tag ${lane.element}">${lane.icon} ${lane.name}<small>${lane.bonus}</small></div>`).join('');
  $('cycle-legend').innerHTML =
    '<b style="color:#ffb35c">🔥 Ember</b> burns <b style="color:#7fe8a8">🌿 Grove</b> · ' +
    '<b style="color:#7fe8a8">Grove</b> drinks <b style="color:#6fdcff">🌊 Tide</b> · ' +
    '<b style="color:#6fdcff">Tide</b> douses <b style="color:#ffb35c">Ember</b><br>' +
    'Counter-cycle hits deal +1 damage.';
}

// Title screen: a fan of showcase cards plus deck / difficulty pickers.
export function renderTitle(picks, handlers) {
  const fan = $('title-fan');
  fan.innerHTML = '';
  const showcase = ['cinder_imp', 'tide_serpent', 'elder_treant', 'storm_djinn', 'phoenix_warden'];
  showcase.forEach((cardId, i) => {
    const card = cardElement(cardId);
    const offset = (i - 2) * 128;
    card.style.transform = `translateX(${offset}px) rotate(${(i - 2) * 7}deg) translateY(${Math.abs(i - 2) * 10}px)`;
    card.style.zIndex = String(10 - Math.abs(i - 2));
    fan.appendChild(card);
  });
  const deckPick = $('deck-pick');
  deckPick.innerHTML = '';
  for (const [id, deck] of Object.entries(DECKS)) {
    const btn = el('button', `pick${picks.deckId === id ? ' selected' : ''}`,
      `<div class="pick-name">${deck.icon} ${deck.name}</div><div class="pick-desc">${deck.desc}</div>`);
    btn.type = 'button';
    btn.onclick = () => handlers.onDeck(id);
    deckPick.appendChild(btn);
  }
  const diffPick = $('difficulty-pick');
  diffPick.innerHTML = '';
  for (const [id, diff] of Object.entries(DIFFICULTIES)) {
    const btn = el('button', `pick${picks.difficulty === id ? ' selected' : ''}`,
      `<div class="pick-name">${diff.icon} ${diff.name}</div><div class="pick-desc">${diff.desc}</div>`);
    btn.type = 'button';
    btn.onclick = () => handlers.onDifficulty(id);
    diffPick.appendChild(btn);
  }
}
