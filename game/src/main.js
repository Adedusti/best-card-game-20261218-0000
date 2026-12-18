// main.js — Ember & Tide's conductor: screens (title, table, help, pause,
// victory, defeat), mouse and keyboard input, the animated turn flow for
// both duelists, and the ?shot= screenshot scenes.

import { chooseRivalAction } from './ai.js';
import { startBackdrop, floatNumber, sparkBurst, stageCentre } from './effects.js';
import { renderLaneRibbon, renderTable, renderTitle } from './render.js';
import { shotScene } from './shots.js';
import { isMuted, setMuted, sfx } from './sound.js';
import {
  attack, cardOf, castSpell, createDuel, endTurn, legalAttackTargets,
  playableLanes, playCreature, spellTargets,
} from './state.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stage = $('stage');
const fxLayer = $('fx-layer');

const picks = { deckId: 'ember', difficulty: 'adept' };
let state = null;
let screen = 'title';
const ui = {
  selectedHand: null, selectedAttacker: null, targets: [], dropLanes: [],
  hint: 'Click a glowing card to play it.', busy: false, fxClass: null,
};

function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
window.addEventListener('resize', fitStage);
window.addEventListener('load', fitStage);
fitStage();
startBackdrop($('backdrop'));
renderLaneRibbon();

function showScreen(name) {
  screen = name;
  $('title-screen').classList.toggle('hidden', name !== 'title');
  $('table-screen').classList.toggle('hidden', name !== 'table');
}

function toast(text, ms = 1700) {
  const box = $('toast');
  box.textContent = text;
  box.classList.remove('hidden');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => box.classList.add('hidden'), ms);
}

function draw() {
  if (state) renderTable(state, ui, handlers);
}

function clearSelection(hint) {
  ui.selectedHand = null;
  ui.selectedAttacker = null;
  ui.targets = [];
  ui.dropLanes = [];
  if (hint) ui.hint = hint;
}

// Where every creature and hero sits right now, so damage numbers can land
// on the right spot even after the render that removes a dead creature.
function capturePositions() {
  const positions = new Map();
  document.querySelectorAll('.lane-slot .card').forEach((card) => {
    positions.set(`${card.dataset.side}-${card.dataset.lane}`, stageCentre(card, stage));
  });
  positions.set('hero-player', stageCentre($('player-hero'), stage));
  positions.set('hero-rival', stageCentre($('rival-hero'), stage));
  return positions;
}

function playEvents(events, positions) {
  for (const ev of events) {
    const at = (side, lane) => positions.get(lane === undefined ? `hero-${side}` : `${side}-${lane}`)
      || { x: 640, y: 400 };
    if (ev.kind === 'creatureHit' || ev.kind === 'creatureDeath') {
      const pos = at(ev.side, ev.lane);
      if (ev.amount) floatNumber(fxLayer, pos.x, pos.y - 30, `-${ev.amount}`);
      sparkBurst(fxLayer, pos.x, pos.y, ev.side === 'rival' ? '#ffb35c' : '#4fd2ff');
      sfx.hit();
      if (ev.kind === 'creatureDeath') { floatNumber(fxLayer, pos.x, pos.y + 26, '💥', 'info'); sfx.death(); }
    } else if (ev.kind === 'heroHit') {
      const pos = at(ev.side);
      floatNumber(fxLayer, pos.x, pos.y - 24, `-${ev.amount} ♥`);
      sparkBurst(fxLayer, pos.x, pos.y, '#ff6b6b', 20);
      sfx.hit();
    } else if (ev.kind === 'heroHeal') {
      const pos = at(ev.side);
      floatNumber(fxLayer, pos.x, pos.y - 24, `+${ev.amount} ♥`, 'heal');
      sfx.heal();
    } else if (ev.kind === 'shieldPop') {
      const pos = at(ev.side, ev.lane);
      floatNumber(fxLayer, pos.x, pos.y - 30, '🛡 BLOCKED', 'info');
      sfx.shield();
    } else if (ev.kind === 'buff') {
      const pos = at(ev.side, ev.lane);
      floatNumber(fxLayer, pos.x, pos.y - 30, `+${ev.amount}/+${ev.amount}`, 'heal');
      sfx.heal();
    } else if (ev.kind === 'freeze') {
      const pos = at(ev.side, ev.lane);
      floatNumber(fxLayer, pos.x, pos.y - 30, '❄ FROZEN', 'info');
      sfx.freeze();
    } else if (ev.kind === 'spell') {
      sfx.spell();
    } else if (ev.kind === 'summon') {
      sfx.play();
    }
  }
}

// Run one rules action with its animation: capture positions, mutate,
// re-render, then float the numbers where the targets stood.
async function perform(actionFn, { lunge = null, pop = null } = {}) {
  const positions = capturePositions();
  if (lunge) {
    ui.fxClass = { side: lunge.side, lane: lunge.lane, name: lunge.side === 'player' ? 'lunge-right' : 'lunge-left' };
    draw();
    sfx.attack();
    await sleep(300);
    ui.fxClass = null;
  }
  const events = actionFn();
  if (pop) ui.fxClass = { side: pop.side, lane: pop.lane, name: 'summon-pop' };
  draw();
  playEvents(events, positions);
  if (pop) { await sleep(320); ui.fxClass = null; draw(); }
  return events;
}

function maybeGameOver() {
  if (!state.over) return false;
  setTimeout(() => showEndOverlay(state.winner), 750);
  if (state.winner === 'player') {
    sfx.victory();
    for (let i = 0; i < 5; i++) {
      setTimeout(() => sparkBurst(fxLayer, 240 + i * 200, 220 + (i % 2) * 130,
        ['#ffd98a', '#ff9a3d', '#4fd2ff', '#7fe8a8', '#c39aff'][i], 26), i * 160);
    }
  } else {
    sfx.defeat();
  }
  return true;
}

async function resolveTarget(target) {
  if (ui.busy || state.over) return;
  ui.busy = true;
  if (ui.selectedHand !== null) {
    const handIndex = ui.selectedHand;
    clearSelection('Click a glowing card, or a ready creature to attack.');
    await perform(() => castSpell(state, 'player', handIndex, target));
  } else if (ui.selectedAttacker !== null) {
    const lane = ui.selectedAttacker;
    clearSelection('Click a glowing card, or a ready creature to attack.');
    await perform(() => attack(state, 'player', lane, target),
      { lunge: { side: 'player', lane } });
  }
  ui.busy = false;
  draw();
  maybeGameOver();
}

const handlers = {
  onHandCard(index) {
    if (ui.busy || !state || state.over || state.turn !== 'player') return;
    const def = cardOf(state.players.player.hand[index]);
    if (ui.selectedHand === index) { clearSelection('Click a glowing card to play it.'); draw(); return; }
    if (def.cost > state.players.player.energy) {
      toast(`Not enough aether — ${def.name} costs ◆${def.cost}.`);
      sfx.error();
      return;
    }
    if (def.kind === 'creature') {
      const lanes = playableLanes(state, 'player', index);
      if (lanes.length === 0) { toast('All three lanes are full!'); sfx.error(); return; }
      clearSelection();
      ui.selectedHand = index;
      ui.dropLanes = lanes;
      ui.hint = `${def.name}: click a glowing lane to summon it (Q / W / E).`;
      sfx.select();
      draw();
    } else {
      const targets = spellTargets(state, 'player', index);
      if (targets.length === 0) { toast(`${def.name} has no legal target right now.`); sfx.error(); return; }
      if (targets[0].kind === 'none' || def.effect.target === 'hero') {
        clearSelection();
        ui.selectedHand = index;
        resolveTarget(targets[0]);
        return;
      }
      clearSelection();
      ui.selectedHand = index;
      ui.targets = targets;
      ui.hint = `${def.name}: click a glowing target.`;
      sfx.select();
      draw();
    }
  },
  async onLane(side, lane) {
    if (ui.busy || !state || state.over || state.turn !== 'player') return;
    if (side === 'player' && ui.selectedHand !== null && ui.dropLanes.includes(lane)) {
      const handIndex = ui.selectedHand;
      ui.busy = true;
      clearSelection('Click a glowing card, or a ready creature to attack.');
      await perform(() => playCreature(state, 'player', handIndex, lane),
        { pop: { side: 'player', lane } });
      ui.busy = false;
      draw();
      maybeGameOver();
    }
  },
  onBoardCard(side, lane) {
    if (ui.busy || !state || state.over || state.turn !== 'player') return;
    const target = ui.targets.find((t) => t.kind === 'creature' && t.side === side && t.lane === lane);
    if (target) { resolveTarget(target); return; }
    if (side === 'player') {
      const creature = state.players.player.lanes[lane];
      if (ui.selectedAttacker === lane) {
        clearSelection('Click a glowing card, or a ready creature to attack.'); draw(); return;
      }
      if (creature.frozen) { toast(`${creature.name} is frozen and cannot attack.`); sfx.error(); return; }
      if (creature.exhausted) {
        toast(`${creature.name} cannot attack yet — creatures rest the turn they arrive (Swift ones don't).`);
        sfx.error();
        return;
      }
      clearSelection();
      ui.selectedAttacker = lane;
      ui.targets = legalAttackTargets(state, 'player', lane);
      ui.hint = ui.targets[0].kind === 'hero'
        ? `${creature.name} can strike Maera directly — click her portrait!`
        : `${creature.name}: click the glowing enemy to attack.`;
      sfx.select();
      draw();
    }
  },
  onHero(side) {
    if (ui.busy || !state || state.over || state.turn !== 'player') return;
    const target = ui.targets.find((t) => t.kind === 'hero' && t.side === side);
    if (target) resolveTarget(target);
  },
};

async function rivalTurn() {
  ui.busy = true;
  clearSelection('Maera is thinking… watch her lanes.');
  draw();
  await sleep(650);
  let guard = 0;
  while (!state.over && guard++ < 24) {
    const action = chooseRivalAction(state);
    if (!action) break;
    if (action.type === 'creature') {
      await perform(() => playCreature(state, 'rival', action.handIndex, action.lane),
        { pop: { side: 'rival', lane: action.lane } });
    } else if (action.type === 'spell') {
      const name = cardOf(state.players.rival.hand[action.handIndex]).name;
      toast(`Maera casts ${name}!`, 1100);
      await perform(() => castSpell(state, 'rival', action.handIndex, action.target));
    } else {
      await perform(() => attack(state, 'rival', action.lane, action.target),
        { lunge: { side: 'rival', lane: action.lane } });
    }
    draw();
    if (maybeGameOver()) { ui.busy = false; return; }
    await sleep(480);
  }
  endTurn(state);
  ui.busy = false;
  clearSelection('Your turn — aether refilled, you drew a card.');
  sfx.turn();
  draw();
  toast('⚔ Your turn', 1000);
}

function startDuel() {
  state = createDuel({ deckId: picks.deckId, difficulty: picks.difficulty });
  hideOverlay();
  showScreen('table');
  clearSelection('Your turn! Click a glowing card, then a lane. Green-ringed creatures can attack.');
  draw();
  toast('⚔ The duel begins — good luck!', 1500);
  sfx.turn();
}

// ---------- overlays ----------
function showOverlay(html) {
  $('overlay-card').innerHTML = html;
  $('overlay').classList.remove('hidden');
}
function hideOverlay() { $('overlay').classList.add('hidden'); }

function showEndOverlay(winner) {
  const won = winner === 'player';
  const s = state.stats;
  showOverlay(`
    <div class="end-trophy">${won ? '🏆' : '🌊'}</div>
    <h2 class="${won ? 'victory-title' : 'defeat-title'}">${won ? 'VICTORY' : 'DEFEAT'}</h2>
    <p class="end-sub">${won
      ? 'Maera the Tidecaller is swept away by the twin currents. The lanes are yours!'
      : 'The tide takes another duelist. Shuffle up — the currents always turn.'}</p>
    <div class="end-stats">
      <div class="end-stat"><div class="num">${s.turns}</div><div class="lab">YOUR TURNS</div></div>
      <div class="end-stat"><div class="num">${s.damageDealt}</div><div class="lab">DAMAGE DEALT</div></div>
      <div class="end-stat"><div class="num">${s.creaturesPlayed}</div><div class="lab">CREATURES</div></div>
      <div class="end-stat"><div class="num">${s.spellsCast}</div><div class="lab">SPELLS CAST</div></div>
    </div>
    <div class="overlay-actions">
      <button class="btn btn-hero" id="rematch-btn" type="button">↻ Rematch</button>
      <button class="btn btn-ghost" id="change-deck-btn" type="button">Change deck</button>
    </div>`);
  $('rematch-btn').onclick = startDuel;
  $('change-deck-btn').onclick = () => { hideOverlay(); showScreen('title'); refreshTitle(); };
}

function showHelp() {
  showOverlay(`
    <h2 style="font-size:40px;color:#ffe9b8">How to play</h2>
    <div class="help-grid">
      <p>🎯 <b>Goal:</b> bring Maera from her life total to <b>0</b> before she does the same to you.</p>
      <p>◆ <b>Aether</b> pays for cards. It grows by 1 each of your turns (3 → 8) and refills.</p>
      <p>🃏 <b>Summon</b> creatures into the three lanes — one per lane. A creature in its own
        element's lane gets <b>+1 ⚔</b>. Click a hand card, then a glowing lane.</p>
      <p>⚔ <b>Attack</b> with green-ringed creatures: they fight the creature opposite them,
        or Maera herself if that lane is empty. Defenders strike back!</p>
      <p>🔥🌿🌊 <b>Counter-cycle:</b> Ember burns Grove, Grove drinks Tide, Tide douses Ember —
        counter hits deal <b>+1 damage</b>. Storm stands outside the cycle.</p>
      <p>✦ <b>Keywords:</b> Swift attacks at once · Guard must be attacked first · Shield blocks
        one hit · Leech heals you · Growth swells each turn · Thorns sting attackers.</p>
      <p>⌨ <b>Keys:</b> 1–8 select card · Q/W/E choose lane · Space end turn · H help · P pause · M mute.</p>
    </div>
    <div class="overlay-actions"><button class="btn btn-hero" id="help-close" type="button">Back to the duel</button></div>`);
  $('help-close').onclick = hideOverlay;
}

function showPause() {
  showOverlay(`
    <div class="end-trophy">❚❚</div>
    <h2 style="font-size:44px;color:#ffe9b8">Paused</h2>
    <p class="end-sub">The currents hold their breath.</p>
    <div class="overlay-actions" style="margin-top:22px">
      <button class="btn btn-hero" id="resume-btn" type="button">Resume</button>
      <button class="btn btn-ghost" id="restart-btn" type="button">Restart duel</button>
      <button class="btn btn-ghost" id="quit-btn" type="button">Title screen</button>
    </div>`);
  $('resume-btn').onclick = hideOverlay;
  $('restart-btn').onclick = startDuel;
  $('quit-btn').onclick = () => { hideOverlay(); showScreen('title'); refreshTitle(); };
}

function refreshTitle() {
  renderTitle(picks, {
    onDeck(id) { picks.deckId = id; sfx.select(); refreshTitle(); },
    onDifficulty(id) { picks.difficulty = id; sfx.select(); refreshTitle(); },
  });
}

$('start-duel').onclick = startDuel;
$('title-help').onclick = showHelp;
$('help-btn').onclick = showHelp;
$('pause-btn').onclick = () => { if (screen === 'table') showPause(); };
$('mute-btn').onclick = () => {
  setMuted(!isMuted());
  $('mute-btn').textContent = isMuted() ? '♪ Muted' : '♪ Sound';
  if (!isMuted()) sfx.select();
};
$('end-turn').onclick = async () => {
  if (ui.busy || !state || state.over || state.turn !== 'player') return;
  endTurn(state);
  clearSelection("Maera's turn…");
  sfx.turn();
  draw();
  await rivalTurn();
};

window.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'h') { showHelp(); return; }
  if (key === 'm') { $('mute-btn').click(); return; }
  if (key === 'escape' || key === 'p') {
    if (!$('overlay').classList.contains('hidden')) hideOverlay();
    else if (screen === 'table') showPause();
    return;
  }
  if (screen === 'title') {
    if (key === 'enter' || key === ' ') { ev.preventDefault(); startDuel(); }
    return;
  }
  if (!state || ui.busy || state.over || state.turn !== 'player') return;
  if (/^[1-8]$/.test(key)) {
    const index = Number(key) - 1;
    if (index < state.players.player.hand.length) handlers.onHandCard(index);
  } else if (['q', 'w', 'e'].includes(key)) {
    const lane = ['q', 'w', 'e'].indexOf(key);
    if (ui.selectedHand !== null) handlers.onLane('player', lane);
    else handlers.onBoardCard('player', lane);
  } else if (key === ' ') {
    ev.preventDefault();
    $('end-turn').click();
  }
});

// ---------- boot / screenshot scenes ----------
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot && shot !== 'title') {
  const scene = shotScene(shot);
  state = scene.state;
  Object.assign(ui, scene.ui);
  showScreen('table');
  draw();
  if (scene.floaters) {
    setTimeout(() => {
      const positions = capturePositions();
      const pos = positions.get('rival-0');
      if (pos) {
        floatNumber(fxLayer, pos.x, pos.y - 34, '-4');
        sparkBurst(fxLayer, pos.x, pos.y, '#ffb35c', 22);
      }
    }, 60);
  }
  if (scene.overlay) showEndOverlay(scene.overlay === 'victory' ? 'player' : 'rival');
} else {
  showScreen('title');
  refreshTitle();
}

// Exposed for automated play-testing of the real input handlers.
window.__emberTide = { get state() { return state; }, ui, handlers, startDuel, picks };
