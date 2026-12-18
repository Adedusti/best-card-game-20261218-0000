// effects.js — the living backdrop (drifting embers over a slow tide) and
// the floating combat numbers / spark bursts that land on the table.

const EMBER_COLORS = ['#ffb35c', '#ff7a26', '#ffd98a'];
const TIDE_COLORS = ['#4fd2ff', '#2aa7e8', '#aee9ff'];

export function startBackdrop(canvas) {
  const g = canvas.getContext('2d');
  let w = 0, h = 0;
  const motes = [];
  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);
  for (let i = 0; i < 90; i++) {
    const ember = i % 2 === 0;
    motes.push({
      x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6,
      speed: 0.008 + Math.random() * 0.03, sway: Math.random() * Math.PI * 2,
      ember, color: (ember ? EMBER_COLORS : TIDE_COLORS)[i % 3],
    });
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last) / 1000;
    last = now;
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#081426');
    grad.addColorStop(0.55, '#0a1e33');
    grad.addColorStop(1, '#06101e');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    // Two slow currents: warm light low-left, cool light low-right.
    const glow = (x, y, r, color) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const t = now / 1000;
    glow(w * (0.16 + 0.03 * Math.sin(t * 0.4)), h * 1.02, w * 0.42, 'rgba(255,110,30,0.20)');
    glow(w * (0.84 + 0.03 * Math.cos(t * 0.33)), h * 1.02, w * 0.42, 'rgba(30,170,255,0.20)');
    for (const m of motes) {
      m.y -= m.speed * dt * (m.ember ? 1 : 0.55);
      m.sway += dt * 1.4;
      if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      const x = (m.x + Math.sin(m.sway) * 0.008) * w;
      const y = m.y * h;
      g.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(m.sway * 0.7));
      g.fillStyle = m.color;
      g.beginPath();
      g.arc(x, y, m.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Floating damage / heal / info number at stage coordinates.
export function floatNumber(layer, x, y, text, kind = 'damage') {
  const el = document.createElement('div');
  el.className = `float-num ${kind === 'damage' ? '' : kind}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1650);
}

export function sparkBurst(layer, x, y, color, count = 16) {
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'spark';
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 46 + Math.random() * 74;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.background = color;
    el.style.boxShadow = `0 0 10px ${color}`;
    el.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    el.style.setProperty('--dy', `${Math.sin(angle) * dist - 22}px`);
    layer.appendChild(el);
    setTimeout(() => el.remove(), 850);
  }
}

// Centre of an element in stage coordinates (the stage is CSS-scaled, so
// divide the viewport rect by the current scale).
export function stageCentre(el, stage) {
  const r = el.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  const scale = s.width / 1280;
  return {
    x: (r.left + r.width / 2 - s.left) / scale,
    y: (r.top + r.height / 2 - s.top) / scale,
  };
}
