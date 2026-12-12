// Canting — the batik labyrinth. Boot, game loop, input (keyboard + click-to-move),
// guardian AI, the parang-gate cycle, scoring, and deterministic ?shot= staging for
// screenshots (the autopilot really plays: BFS to orbs, then to the exit gate).
import { generateMaze, bfsPath, makeRng } from './maze.js';
import { draw, cellAtPixel, W, H } from './render.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const baseSeed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1e9);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
const statusEl = document.getElementById('status');

function readBest() { try { return Number.parseInt(localStorage.getItem('canting-best') ?? '0', 10) || 0; } catch { return 0; } }
function saveBest(v) { try { localStorage.setItem('canting-best', String(v)); } catch { /* private window */ } }

const s = {
  screen: 'title', level: 1, score: 0, levelStartScore: 0, best: readBest(),
  hearts: 3, time: 0, steps: 0, orbsTaken: 0, invuln: 0, muted: false,
  maze: null, player: null, path: [], particles: [],
  explored: new Set(), trail: new Map(), gatesState: [], gatesOpen: false, gateCycle: 0,
  message: '', messageUntil: 0, input: { x: 0, y: 0 }, lastCell: '',
};
let rng = makeRng(baseSeed);
let gateClock = 0;
let simTime = 0;

function levelSize(level) {
  return { cols: Math.min(19 + level * 2, 31), rows: Math.min(13 + level, 21) };
}

function startLevel(level, keepScore) {
  s.level = level;
  if (!keepScore) { s.score = 0; s.hearts = 3; }
  s.levelStartScore = s.score;
  const { cols, rows } = levelSize(level);
  rng = makeRng(baseSeed + level * 7919);
  s.maze = generateMaze(cols, rows, rng, level);
  s.player = { x: s.maze.start.x + 0.5, y: s.maze.start.y + 0.5, faceX: 1, faceY: 0, moving: false };
  s.time = 0; s.steps = 0; s.orbsTaken = 0; s.invuln = 0;
  s.path = []; s.particles = []; s.explored = new Set(); s.trail = new Map();
  s.gatesState = s.maze.gates.map((g) => ({ ...g, openAmount: 0 }));
  gateClock = 2.2; // first opening comes soon, so players see the gates work
  s.lastCell = '';
  explore();
  say('Level ' + level + ' — reach the golden EXIT!');
  s.screen = 'play';
}

function say(msg) { s.message = msg; s.messageUntil = simTime + 3.4; }

function openGateSet() {
  const set = new Set();
  for (const g of s.gatesState) if (g.openAmount > 0.6) set.add(g.x + ',' + g.y);
  return set;
}
function solidAt(cx, cy) {
  if (cx < 0 || cy < 0 || cx >= s.maze.cols || cy >= s.maze.rows) return true;
  if (!s.maze.walls[cy][cx]) return false;
  const gate = s.gatesState.find((g) => g.x === cx && g.y === cy);
  if (gate) {
    const pcx = Math.floor(s.player.x), pcy = Math.floor(s.player.y);
    if (pcx === cx && pcy === cy) return false; // never crush the player in a closing gate
    return gate.openAmount <= 0.6;
  }
  return true;
}
function collides(x, y) {
  const r = 0.31;
  for (const [cx, cy] of [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]]) {
    if (solidAt(Math.floor(cx), Math.floor(cy))) return true;
  }
  return false;
}

function explore() {
  const px = Math.floor(s.player.x), py = Math.floor(s.player.y);
  for (let y = py - 3; y <= py + 3; y++) for (let x = px - 3; x <= px + 3; x++) {
    if (x < 0 || y < 0 || x >= s.maze.cols || y >= s.maze.rows) continue;
    if (Math.hypot(x - px, y - py) > 3.4) continue;
    const key = x + ',' + y;
    if (!s.explored.has(key)) {
      s.explored.add(key);
      if (!s.maze.walls[y][x] && s.screen === 'play') s.score += 2;
    }
  }
}

function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = 0.8 + rng() * 2.2;
    s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7, r: 2 + rng() * 3.4, color, life: 0.65, maxLife: 0.65 });
  }
}

function updateGates(dt) {
  gateClock += dt;
  const cycle = gateClock % 9; // 0–4.2 closed · 4.2–5 opening · 5–8.2 open · 8.2–9 closing
  let amount;
  if (cycle < 4.2) amount = 0;
  else if (cycle < 5) amount = (cycle - 4.2) / 0.8;
  else if (cycle < 8.2) amount = 1;
  else amount = 1 - (cycle - 8.2) / 0.8;
  const wasOpen = s.gatesOpen;
  s.gatesOpen = amount > 0.6;
  s.gateCycle = cycle / 9;
  for (const g of s.gatesState) g.openAmount = amount;
  if (s.gatesOpen && !wasOpen && s.screen === 'play') { sfx.gate(); say('Parang gates OPEN — shortcuts!'); }
}

function moveGuardians(dt) {
  const speed = 1.55 + s.level * 0.16;
  for (const gd of s.maze.guardians) {
    gd.repath -= dt;
    if (gd.repath <= 0 || !gd.path.length) {
      gd.repath = 1.1 + rng() * 0.7;
      const from = { x: Math.floor(gd.x), y: Math.floor(gd.y) };
      const distP = Math.hypot(s.player.x - gd.x, s.player.y - gd.y);
      let target;
      if (distP < 7.5) target = { x: Math.floor(s.player.x), y: Math.floor(s.player.y) };
      else {
        do { target = { x: 1 + Math.floor(rng() * (s.maze.cols - 2)), y: 1 + Math.floor(rng() * (s.maze.rows - 2)) }; }
        while (s.maze.walls[target.y][target.x]);
      }
      gd.path = bfsPath(s.maze, from, target, openGateSet()) || [];
    }
    if (gd.path.length) {
      const wp = gd.path[0];
      const tx = wp.x + 0.5, ty = wp.y + 0.5;
      const dx = tx - gd.x, dy = ty - gd.y, d = Math.hypot(dx, dy);
      if (d < 0.06) gd.path.shift();
      else { gd.x += (dx / d) * speed * dt; gd.y += (dy / d) * speed * dt; }
    }
    if (s.invuln <= 0 && Math.hypot(s.player.x - gd.x, s.player.y - gd.y) < 0.58) {
      s.hearts -= 1; s.invuln = 2.2; s.path = [];
      burst(s.player.x, s.player.y, '#b388ff', 22);
      sfx.hurt();
      // knock the guardian back to its corner so one touch is not a chain
      gd.x = gd.spawnX; gd.y = gd.spawnY; gd.path = [];
      if (s.hearts <= 0) { s.screen = 'lost'; sfx.lose(); saveBest(Math.max(s.best, s.score)); }
      else say('Ink guardian! ' + s.hearts + (s.hearts === 1 ? ' heart' : ' hearts') + ' left');
    }
  }
}

function update(dt) {
  simTime += dt;
  updateGates(dt);
  for (const p of s.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt; p.life -= dt; }
  s.particles = s.particles.filter((p) => p.life > 0);
  if (s.message && simTime > s.messageUntil) s.message = '';
  if (s.screen !== 'play') return;
  s.time += dt;
  if (s.invuln > 0) s.invuln -= dt;

  // desired velocity: keyboard wins, else follow the click path
  let vx = s.input.x, vy = s.input.y;
  if (vx || vy) s.path = [];
  else if (s.path.length) {
    const wp = s.path[0];
    const dx = wp.x + 0.5 - s.player.x, dy = wp.y + 0.5 - s.player.y;
    if (Math.hypot(dx, dy) < 0.09) s.path.shift();
    else { const d = Math.hypot(dx, dy); vx = dx / d; vy = dy / d; }
  }
  const len = Math.hypot(vx, vy);
  s.player.moving = len > 0;
  if (len > 0) {
    vx /= len; vy /= len;
    s.player.faceX = vx; s.player.faceY = vy;
    const speed = 4.7;
    const nx = s.player.x + vx * speed * dt;
    if (!collides(nx, s.player.y)) s.player.x = nx;
    const ny = s.player.y + vy * speed * dt;
    if (!collides(s.player.x, ny)) s.player.y = ny;
  }

  const cellKey = Math.floor(s.player.x) + ',' + Math.floor(s.player.y);
  if (cellKey !== s.lastCell) {
    if (s.lastCell) { s.steps += 1; if (s.steps % 2 === 0) sfx.step(); }
    s.lastCell = cellKey;
    s.trail.set(cellKey, (s.trail.get(cellKey) || 0) + 1);
    explore();
  }

  for (const orb of s.maze.orbs) {
    if (!orb.taken && Math.hypot(s.player.x - (orb.x + 0.5), s.player.y - (orb.y + 0.5)) < 0.55) {
      orb.taken = true; s.orbsTaken += 1; s.score += 100;
      burst(orb.x + 0.5, orb.y + 0.5, ['#e4572e', '#f2a007', '#2a9d8f', '#c73e7a', '#5b6ee1'][orb.hue], 20);
      sfx.orb(s.orbsTaken);
      say('Dye orb! ' + s.orbsTaken + ' / ' + s.maze.orbs.length + '  (+100)');
    }
  }

  moveGuardians(dt);

  if (Math.floor(s.player.x) === s.maze.exit.x && Math.floor(s.player.y) === s.maze.exit.y) {
    const bonus = 500 + Math.max(0, Math.round(320 - s.time * 2)) + s.hearts * 100 +
      (s.orbsTaken === s.maze.orbs.length ? 300 : 0);
    s.score += bonus;
    s.screen = 'won';
    burst(s.player.x, s.player.y, '#ffd24e', 42);
    sfx.win();
    saveBest(Math.max(s.best, s.score));
    say('Exit bonus +' + bonus);
  }
  statusEl.textContent = 'Level ' + s.level + ', time ' + Math.floor(s.time) + 's, steps ' + s.steps +
    ', orbs ' + s.orbsTaken + ' of ' + s.maze.orbs.length + ', score ' + s.score;
}

// ---- input ----
const keys = new Set();
function refreshInput() {
  s.input.x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  s.input.y = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
}
function confirm() {
  ensureAudio(); sfx.click();
  if (s.screen === 'title') startLevel(1, false);
  else if (s.screen === 'won') { s.hearts = Math.min(3, s.hearts + 1); startLevel(s.level + 1, true); }
  else if (s.screen === 'lost') startLevel(1, false);
  else if (s.screen === 'paused') s.screen = 'play';
}
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  ensureAudio();
  if (k === 'enter' || k === ' ') { confirm(); return; }
  if (k === 'm') { s.muted = toggleMute(); say(s.muted ? 'Sound off' : 'Sound on'); return; }
  if (k === 'p' || k === 'escape') {
    if (s.screen === 'play') s.screen = 'paused';
    else if (s.screen === 'paused') s.screen = 'play';
    return;
  }
  if (k === 'r' && (s.screen === 'play' || s.screen === 'paused')) {
    s.score = s.levelStartScore; s.hearts = 3; startLevel(s.level, true); s.score = s.levelStartScore;
    return;
  }
  keys.add(k); refreshInput();
});
window.addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); refreshInput(); });

canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (W / rect.width);
  const py = (e.clientY - rect.top) * (H / rect.height);
  if (s.screen !== 'play') { confirm(); return; }
  const cell = cellAtPixel(s.maze, px, py);
  if (!cell || s.maze.walls[cell.y][cell.x]) return;
  const path = bfsPath(s.maze, { x: Math.floor(s.player.x), y: Math.floor(s.player.y) }, cell, openGateSet());
  if (path) { s.path = path; sfx.click(); }
});

// ---- screenshot staging: the autopilot really plays with the real rules ----
function autopilotStep() {
  if (s.screen !== 'play') return;
  const from = { x: Math.floor(s.player.x), y: Math.floor(s.player.y) };
  // flee ink guardians that get close
  const danger = s.maze.guardians.some((g) => Math.hypot(g.x - s.player.x, g.y - s.player.y) < 2.4);
  if (danger && simTime > (s.fleeUntil || 0)) {
    s.fleeUntil = simTime + 0.6;
    let bestCell = null, bestScore = -1;
    for (let y = 1; y < s.maze.rows - 1; y++) for (let x = 1; x < s.maze.cols - 1; x++) {
      if (s.maze.walls[y][x]) continue;
      const dPlayer = Math.abs(x - from.x) + Math.abs(y - from.y);
      if (dPlayer < 3 || dPlayer > 7) continue;
      const dGuard = Math.min(...s.maze.guardians.map((g) => Math.hypot(g.x - (x + 0.5), g.y - (y + 0.5))));
      const score = dGuard - dPlayer * 0.25;
      if (score > bestScore) { bestScore = score; bestCell = { x, y }; }
    }
    if (bestCell) { const p = bfsPath(s.maze, from, bestCell, openGateSet()); if (p) { s.path = p; return; } }
  }
  if (!s.path.length) {
    // dye orbs first, the exit only when the cloth is fully dyed
    const targets = (s.shotExitAfter && s.orbsTaken >= s.shotExitAfter) ? [] : s.maze.orbs.filter((o) => !o.taken).map((o) => ({ x: o.x, y: o.y }));
    if (!targets.length) targets.push({ x: s.maze.exit.x, y: s.maze.exit.y });
    let best = null;
    for (const target of targets) {
      const path = bfsPath(s.maze, from, target, openGateSet());
      if (path && (!best || path.length < best.length)) best = path;
    }
    s.path = best || [];
  }
}
function stageShot(name) {
  if (name === 'start') {
    startLevel(1, false); s.screen = 'title'; s.message = '';
    for (let i = 0; i < 90; i++) update(1 / 60);
    s.screen = 'title';
    return;
  }
  const level = name === 'deep' ? 2 : 1;
  startLevel(level, false);
  if (name === 'end') s.shotExitAfter = 5;
  if (name === 'deep') { s.score = 1240; s.levelStartScore = 1240; }
  const seconds = name === 'end' ? 300 : name === 'deep' ? 40 : 23;
  for (let i = 0; i < seconds * 60 && s.screen === 'play'; i++) {
    autopilotStep();
    update(1 / 60);
    if (name !== 'end' && s.screen === 'won') break;
  }
  if (name === 'play' || name === 'deep') {
    if (s.screen === 'won') { // rewind the win: show mid-run instead
      s.screen = 'play';
    }
    say(s.orbsTaken >= 2 ? 'Dye orb! ' + s.orbsTaken + ' / ' + s.maze.orbs.length + '  (+100)' : 'Reach the golden EXIT!');
  }
}

startLevel(1, false);
s.screen = 'title'; s.message = '';
if (shot) {
  stageShot(shot);
  let painted = 0;
  const paint = () => {
    draw(ctx, s, simTime);
    if (++painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw(ctx, s, simTime);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
