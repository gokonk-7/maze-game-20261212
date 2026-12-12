// Canvas renderer: pseudo-3D batik walls (indigo blocks, gold kawung motifs), parchment
// floor that takes a dye trail where you walk, a golden gapura exit gate, ink-blot
// guardians, and a side panel whose minimap fills in as you explore.

export const W = 1280, H = 800;
const MAZE_BOX = { x: 26, y: 86, w: 900, h: 688 };
const PANEL_X = 946;
const ORB_COLORS = ['#e4572e', '#f2a007', '#2a9d8f', '#c73e7a', '#5b6ee1'];

export function mazeLayout(maze) {
  const cell = Math.min(MAZE_BOX.w / maze.cols, MAZE_BOX.h / maze.rows);
  return {
    cell,
    ox: MAZE_BOX.x + (MAZE_BOX.w - cell * maze.cols) / 2,
    oy: MAZE_BOX.y + (MAZE_BOX.h - cell * maze.rows) / 2,
  };
}
export function cellAtPixel(maze, px, py) {
  const { cell, ox, oy } = mazeLayout(maze);
  const x = Math.floor((px - ox) / cell), y = Math.floor((py - oy) / cell);
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows ? { x, y } : null;
}

function hash(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function fmtTime(s) { const m = Math.floor(s / 60), ss = Math.floor(s % 60); return m + ':' + String(ss).padStart(2, '0'); }

function drawBackground(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#171233'); g.addColorStop(0.55, '#1d1740'); g.addColorStop(1, '#120e2a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // faint kawung circles drifting in the cloth behind everything
  ctx.save(); ctx.globalAlpha = 0.05; ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 26; i++) {
    const x = hash(i, 7) * W, y = hash(i, 13) * H, r = 26 + hash(i, 3) * 54;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.4;
      ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, r * 0.34, a, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHeader(ctx, s) {
  ctx.fillStyle = 'rgba(10,8,28,0.72)'; ctx.fillRect(0, 0, W, 70);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(0, 70, W, 2);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9b0'; ctx.font = '700 27px Georgia, serif';
  ctx.fillText('CANTING', 26, 30);
  ctx.fillStyle = '#c9b8ff'; ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText('the batik labyrinth', 27, 54);
  const chips = [
    ['LEVEL', String(s.level)], ['TIME', fmtTime(s.time)], ['STEPS', String(s.steps)],
    ['DYE ORBS', s.orbsTaken + ' / ' + s.maze.orbs.length], ['SCORE', String(s.score)],
  ];
  let x = 330;
  for (const [label, value] of chips) {
    ctx.fillStyle = 'rgba(255,233,176,0.09)'; rr(ctx, x, 12, 118, 46, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.35)'; ctx.lineWidth = 1; rr(ctx, x, 12, 118, 46, 9); ctx.stroke();
    ctx.fillStyle = '#a99ad6'; ctx.font = '700 10px system-ui, sans-serif'; ctx.fillText(label, x + 12, 24);
    ctx.fillStyle = '#fff6dd'; ctx.font = '700 21px system-ui, sans-serif'; ctx.fillText(value, x + 12, 45);
    x += 130;
  }
  // hearts
  for (let i = 0; i < 3; i++) {
    const hx = 1006 + i * 34, hy = 35;
    ctx.save(); ctx.translate(hx, hy); ctx.scale(1.15, 1.15);
    ctx.beginPath(); ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-13, -3, -7, -13, 0, -6); ctx.bezierCurveTo(7, -13, 13, -3, 0, 8);
    ctx.fillStyle = i < s.hearts ? '#e4572e' : 'rgba(255,255,255,0.14)'; ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = '#a99ad6'; ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(s.muted ? 'M  sound off' : 'M  sound on', 1254, 35); ctx.textAlign = 'left';
}

function drawFloorAndWalls(ctx, s, t) {
  const { maze } = s;
  const { cell, ox, oy } = mazeLayout(maze);
  // cloth mat under the maze
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#2a1e12'; rr(ctx, ox - 12, oy - 12, cell * maze.cols + 24, cell * maze.rows + 24, 14); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2; rr(ctx, ox - 12, oy - 12, cell * maze.cols + 24, cell * maze.rows + 24, 14); ctx.stroke();

  const gateOpen = new Map(s.gatesState.map((g) => [g.x + ',' + g.y, g.openAmount]));
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const px = ox + x * cell, py = oy + y * cell;
    const isWall = maze.walls[y][x];
    const gate = gateOpen.get(x + ',' + y);
    // parchment floor
    const warm = (x + y) % 2 === 0;
    ctx.fillStyle = warm ? '#e8d5ae' : '#dfc79c';
    ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    if (!isWall || gate !== undefined) {
      // dye trail: cells you have walked keep their colour
      const trail = s.trail.get(x + ',' + y);
      if (trail !== undefined) {
        ctx.fillStyle = 'rgba(31,110,140,' + Math.min(0.5, 0.3 + trail * 0.06) + ')';
        rr(ctx, px + cell*0.14, py + cell*0.14, cell*0.72, cell*0.72, cell*0.2); ctx.fill();
      }
      if (hash(x, y) > 0.72) { // faint kawung print on some floor tiles
        ctx.save(); ctx.globalAlpha = 0.13; ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(px + cell / 2, py + cell / 2, cell * 0.3, cell * 0.19, 0.6, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(px + cell / 2, py + cell / 2, cell * 0.19, cell * 0.3, 0.6, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    if (isWall && gate === undefined) drawWallBlock(ctx, px, py, cell, x, y);
    if (gate !== undefined) drawParangGate(ctx, px, py, cell, gate, t);
  }
  // click-to-move path dots
  if (s.path && s.path.length) {
    ctx.fillStyle = 'rgba(228,87,46,0.75)';
    for (const p of s.path) {
      ctx.beginPath(); ctx.arc(ox + (p.x + 0.5) * cell, oy + (p.y + 0.5) * cell, Math.max(2.4, cell * 0.09), 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawWallBlock(ctx, px, py, cell, x, y) {
  const lift = Math.max(4, cell * 0.16);
  const g = ctx.createLinearGradient(px, py - lift, px, py + cell);
  g.addColorStop(0, '#3d4196'); g.addColorStop(0.5, '#2c2f74'); g.addColorStop(1, '#1b1d4e');
  ctx.fillStyle = g;
  ctx.fillRect(px - 0.5, py - lift, cell + 1, cell + lift);
  const tg = ctx.createLinearGradient(px, py - lift, px + cell, py + cell * 0.5);
  tg.addColorStop(0, '#5960c6'); tg.addColorStop(1, '#4046a4');
  ctx.fillStyle = tg;
  rr(ctx, px + cell * 0.06, py - lift + cell * 0.05, cell * 0.88, cell * 0.66, Math.min(4, cell * 0.1)); ctx.fill();
  // gold kawung motif: four petals around a dot, or a dot cluster
  const cx = px + cell / 2, cy = py - lift + cell * 0.38;
  ctx.save(); ctx.globalAlpha = 0.9;
  if (hash(x, y) > 0.4) {
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.3;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * cell * 0.17, cy + Math.sin(a) * cell * 0.13, cell * 0.16, cell * 0.1, a, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.4, cell * 0.05), 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#f2c14e';
    for (const [dx, dy] of [[-0.2, -0.1], [0, 0.06], [0.2, -0.1], [0, -0.22]]) {
      ctx.beginPath(); ctx.arc(cx + cell * dx, cy + cell * dy, Math.max(1.4, cell * 0.05), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,233,176,0.14)';
  ctx.fillRect(px, py + cell - lift - 1, cell, 2);
}

function drawParangGate(ctx, px, py, cell, openAmount, t) {
  // a striped parang block that slides down into the floor when open
  const slide = openAmount * cell * 0.92;
  const lift = Math.max(4, cell * 0.16);
  ctx.save();
  ctx.beginPath(); ctx.rect(px, py - lift - 2, cell, cell + lift + 2); ctx.clip();
  ctx.translate(0, slide);
  ctx.fillStyle = '#8f2d1c'; rr(ctx, px + 0.7, py - lift + 0.7, cell - 1.4, cell + lift - 1.4, 5); ctx.fill();
  ctx.strokeStyle = '#f2a007'; ctx.lineWidth = Math.max(2.4, cell * 0.11);
  for (let i = -2; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(px + i * cell * 0.42, py + cell + lift);
    ctx.quadraticCurveTo(px + i * cell * 0.42 + cell * 0.3, py + cell * 0.4, px + i * cell * 0.42 + cell * 0.52, py - lift);
    ctx.stroke();
  }
  ctx.restore();
  if (openAmount > 0.05 && openAmount < 0.95) { // creaking: dust at the base
    ctx.fillStyle = 'rgba(120,84,40,0.5)';
    ctx.beginPath(); ctx.ellipse(px + cell / 2, py + cell - 2, cell * 0.42, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawExit(ctx, s, t) {
  const { maze } = s;
  const { cell, ox, oy } = mazeLayout(maze);
  const cx = ox + (maze.exit.x + 0.5) * cell, cy = oy + (maze.exit.y + 0.5) * cell;
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.9);
  glow.addColorStop(0, 'rgba(255,205,80,' + (0.5 + pulse * 0.25) + ')');
  glow.addColorStop(1, 'rgba(255,205,80,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, cell * 1.9, 0, Math.PI * 2); ctx.fill();
  // light pillar so the way out reads from anywhere
  const pillar = ctx.createLinearGradient(cx, cy - cell * 2.6, cx, cy);
  pillar.addColorStop(0, 'rgba(255,220,120,0)'); pillar.addColorStop(1, 'rgba(255,220,120,0.4)');
  ctx.fillStyle = pillar; ctx.fillRect(cx - cell * 0.16, cy - cell * 2.6, cell * 0.32, cell * 2.6);
  ctx.fillStyle = 'rgba(46,22,4,0.88)';
  rr(ctx, cx - cell * 0.2, cy - cell * 0.72, cell * 0.4, cell * 1.14, cell * 0.18); ctx.fill();
  ctx.strokeStyle = '#ffd24e'; ctx.lineWidth = 1.6; ctx.stroke();
  // gapura split gate
  const w = cell * 0.38, h = cell * 1.32;
  for (const side of [-1, 1]) {
    const gx = cx + side * cell * 0.36 - w / 2;
    const g = ctx.createLinearGradient(gx, cy - h, gx, cy + cell * 0.42);
    g.addColorStop(0, '#b3541e'); g.addColorStop(1, '#7c3310');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(gx, cy + cell * 0.42); ctx.lineTo(gx, cy - h * 0.55);
    ctx.lineTo(gx + w * (side < 0 ? 1 : 0), cy - h); ctx.lineTo(gx + w * (side < 0 ? 0 : 1), cy - h * 0.72);
    ctx.lineTo(gx + w, cy + cell * 0.42); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = '#fff3cf'; ctx.font = '700 ' + Math.max(10, cell * 0.3) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', cx, cy + cell * 0.62);
  ctx.textAlign = 'left';
}

function drawOrbs(ctx, s, t) {
  const { cell, ox, oy } = mazeLayout(s.maze);
  for (const orb of s.maze.orbs) {
    if (orb.taken) continue;
    const cx = ox + (orb.x + 0.5) * cell, cy = oy + (orb.y + 0.5) * cell + Math.sin(t * 2.6 + orb.x) * cell * 0.05;
    const r = cell * 0.27;
    ctx.fillStyle = 'rgba(30,16,4,0.3)';
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 1.05, r * 0.9, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, ORB_COLORS[orb.hue]); g.addColorStop(1, '#3a2410');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,0.85)'; ctx.lineWidth = 1.4; ctx.stroke();
    const tw = 0.5 + 0.5 * Math.sin(t * 4 + orb.x * 2 + orb.y);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + tw * 0.6) + ')';
    ctx.beginPath(); ctx.arc(cx - r * 0.38, cy - r * 0.42, r * 0.16, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayer(ctx, s, t) {
  const { cell, ox, oy } = mazeLayout(s.maze);
  const p = s.player;
  const cx = ox + p.x * cell, cy = oy + p.y * cell;
  const bob = p.moving ? Math.abs(Math.sin(t * 11)) * cell * 0.09 : Math.sin(t * 2.2) * cell * 0.03;
  const r = cell * 0.34;
  ctx.fillStyle = 'rgba(30,16,4,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.95, r * 0.85, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  if (s.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  // dye-droplet body with a canting spout
  const g = ctx.createRadialGradient(cx - r * 0.4, cy - bob - r * 0.5, r * 0.2, cx, cy - bob, r * 1.25);
  g.addColorStop(0, '#7fd4e8'); g.addColorStop(0.55, '#1f7a9e'); g.addColorStop(1, '#124a6e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx, cy - bob - r * 1.55);
  ctx.bezierCurveTo(cx + r * 1.05, cy - bob - r * 0.35, cx + r * 0.92, cy - bob + r * 0.85, cx, cy - bob + r * 0.95);
  ctx.bezierCurveTo(cx - r * 0.92, cy - bob + r * 0.85, cx - r * 1.05, cy - bob - r * 0.35, cx, cy - bob - r * 1.55);
  ctx.fill();
  ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 1.8; ctx.stroke();
  // gold headband
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = Math.max(2.4, cell * 0.09);
  ctx.beginPath(); ctx.arc(cx, cy - bob - r * 0.32, r * 0.72, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  // face, looking the way you walk
  const lx = p.faceX * r * 0.22, ly = p.faceY * r * 0.14;
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(cx + side * r * 0.34 + lx, cy - bob - r * 0.08 + ly, r * 0.2, r * 0.26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14202e';
    ctx.beginPath(); ctx.arc(cx + side * r * 0.34 + lx * 1.7, cy - bob - r * 0.05 + ly * 1.6, r * 0.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#0d2c42'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(cx + lx, cy - bob + r * 0.28 + ly, r * 0.3, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawGuardians(ctx, s, t) {
  const { cell, ox, oy } = mazeLayout(s.maze);
  for (const gd of s.maze.guardians) {
    const cx = ox + gd.x * cell, cy = oy + gd.y * cell;
    const r = cell * 0.36;
    const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 2.1);
    aura.addColorStop(0, 'rgba(90,40,140,0.4)'); aura.addColorStop(1, 'rgba(90,40,140,0)');
    ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(20,8,30,0.4)';
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.9, r * 0.85, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    // wobbling ink blot
    ctx.fillStyle = '#241033';
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const wob = 1 + 0.16 * Math.sin(a * 3 + t * 5 + gd.wobble) + 0.08 * Math.sin(a * 5 - t * 7);
      const px = cx + Math.cos(a) * r * wob, py = cy + Math.sin(a) * r * wob * 0.94 - r * 0.12;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(190,130,255,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    const dx = s.player.x - gd.x, dy = s.player.y - gd.y;
    const dl = Math.hypot(dx, dy) || 1;
    for (const side of [-1, 1]) {
      const ex = cx + side * r * 0.36, ey = cy - r * 0.28;
      ctx.fillStyle = '#f4eaff';
      ctx.beginPath(); ctx.ellipse(ex, ey, r * 0.21, r * 0.27, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a1fa2';
      ctx.beginPath(); ctx.arc(ex + (dx / dl) * r * 0.09, ey + (dy / dl) * r * 0.09, r * 0.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#c9a0ff'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.arc(cx, cy + r * 0.42, r * 0.3, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }
}

function drawParticles(ctx, s) {
  const { cell, ox, oy } = mazeLayout(s.maze);
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(ox + p.x * cell, oy + p.y * cell, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPanel(ctx, s, t) {
  const x = PANEL_X, w = W - PANEL_X - 26;
  ctx.fillStyle = 'rgba(12,9,34,0.78)'; rr(ctx, x, 86, w, 688, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.45)'; ctx.lineWidth = 1.6; rr(ctx, x, 86, w, 688, 14); ctx.stroke();
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9b0'; ctx.font = '700 17px Georgia, serif';
  ctx.fillText('PETA — your map', x + 18, 112);
  ctx.fillStyle = '#a99ad6'; ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText('fills in as you explore', x + 18, 133);

  // minimap
  const { maze } = s;
  const mw = w - 36, mh = 218;
  const mc = Math.min(mw / maze.cols, mh / maze.rows);
  const mox = x + 18 + (mw - mc * maze.cols) / 2, moy = 148 + (mh - mc * maze.rows) / 2;
  ctx.fillStyle = '#0a0720'; rr(ctx, x + 14, 144, w - 28, mh + 8, 9); ctx.fill();
  for (let gy = 0; gy < maze.rows; gy++) for (let gx = 0; gx < maze.cols; gx++) {
    if (!s.explored.has(gx + ',' + gy)) continue;
    ctx.fillStyle = maze.walls[gy][gx] ? '#454bb0' : '#d9c08e';
    if (s.trail.has(gx + ',' + gy) && !maze.walls[gy][gx]) ctx.fillStyle = '#2a7a8c';
    ctx.fillRect(mox + gx * mc, moy + gy * mc, mc - 0.4, mc - 0.4);
  }
  // exit star, always marked
  const ex = mox + (maze.exit.x + 0.5) * mc, ey = moy + (maze.exit.y + 0.5) * mc;
  ctx.fillStyle = '#ffd24e';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? mc * 0.42 : mc * 0.95;
    const px = ex + Math.cos(a) * r, py = ey + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  // player dot with pulse ring
  const pxp = mox + s.player.x * mc, pyp = moy + s.player.y * mc;
  ctx.strokeStyle = 'rgba(255,210,78,' + (0.4 + 0.4 * Math.sin(t * 4)) + ')'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(pxp, pyp, mc * (0.9 + 0.25 * Math.sin(t * 4)), 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffdf6b'; ctx.beginPath(); ctx.arc(pxp, pyp, Math.max(3, mc * 0.52), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7c4a03'; ctx.lineWidth = 1.4; ctx.stroke();

  const pct = Math.round((s.explored.size / (maze.cols * maze.rows)) * 100);
  ctx.fillStyle = '#fff6dd'; ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Explored ' + pct + '%', x + 18, 392);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; rr(ctx, x + 18, 404, w - 36, 10, 5); ctx.fill();
  ctx.fillStyle = '#2a9d8f'; rr(ctx, x + 18, 404, (w - 36) * pct / 100, 10, 5); ctx.fill();

  // compass to the exit
  const dx = maze.exit.x + 0.5 - s.player.x, dy = maze.exit.y + 0.5 - s.player.y;
  const distCells = Math.round(Math.hypot(dx, dy));
  ctx.fillStyle = '#ffe9b0'; ctx.font = '700 15px Georgia, serif';
  ctx.fillText('Gapura exit', x + 18, 444);
  ctx.save(); ctx.translate(x + 40, 482); ctx.rotate(Math.atan2(dy, dx));
  ctx.fillStyle = '#ffd24e';
  ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-12, -10); ctx.lineTo(-6, 0); ctx.lineTo(-12, 10); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8defc'; ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(distCells + ' cells away', x + 76, 482);

  // parang gate cycle
  ctx.fillStyle = '#ffe9b0'; ctx.font = '700 15px Georgia, serif';
  ctx.fillText('Parang gates', x + 18, 524);
  ctx.fillStyle = '#e8defc'; ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillText(s.gatesOpen ? 'OPEN — slip through!' : 'closed — opening soon…', x + 18, 547);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; rr(ctx, x + 18, 558, w - 36, 9, 4.5); ctx.fill();
  ctx.fillStyle = s.gatesOpen ? '#f2a007' : '#8f6fd8';
  rr(ctx, x + 18, 558, (w - 36) * s.gateCycle, 9, 4.5); ctx.fill();

  ctx.fillStyle = '#ffe9b0'; ctx.font = '700 15px Georgia, serif';
  ctx.fillText('How to play', x + 18, 598);
  ctx.fillStyle = '#cfc4f2'; ctx.font = '500 13.5px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — walk the cloth',
    'Click a tile — canting finds a path',
    'Gather dye orbs, dodge ink guardians',
    'Reach the golden EXIT gate',
    'P pause · R restart · M sound',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 18, 622 + i * 21));
  if (s.message) {
    ctx.fillStyle = 'rgba(242,193,78,0.14)'; rr(ctx, x + 14, 728, w - 28, 34, 8); ctx.fill();
    ctx.fillStyle = '#ffe9b0'; ctx.font = '700 13.5px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(s.message, x + w / 2, 745); ctx.textAlign = 'left';
  }
}

function panel(ctx, cx, cy, w, h) {
  ctx.fillStyle = 'rgba(8,6,26,0.62)'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#1c1747'; rr(ctx, cx - w / 2, cy - h / 2, w, h, 20); ctx.fill(); ctx.restore();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.4; rr(ctx, cx - w / 2, cy - h / 2, w, h, 20); ctx.stroke();
  ctx.strokeStyle = 'rgba(242,193,78,0.35)'; ctx.lineWidth = 1.2; rr(ctx, cx - w / 2 + 9, cy - h / 2 + 9, w - 18, h - 18, 14); ctx.stroke();
}

function drawTitle(ctx, s, t) {
  panel(ctx, W / 2, H / 2, 760, 520);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#a99ad6'; ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('A  M A Z E  W O V E N  I N  W A X  &  D Y E', W / 2, 196);
  ctx.fillStyle = '#ffe9b0'; ctx.font = '700 76px Georgia, serif';
  ctx.fillText('CANTING', W / 2, 262);
  ctx.fillStyle = '#f2c14e'; ctx.font = 'italic 27px Georgia, serif';
  ctx.fillText('the batik labyrinth', W / 2, 314);
  ctx.fillStyle = '#e8defc'; ctx.font = '500 17.5px system-ui, sans-serif';
  const lines = [
    'You are a droplet of indigo dye, loose on the cloth.',
    'Walk the wax-walled maze, gather the dye orbs, dodge the ink',
    'guardians, ride the parang gates — and reach the golden EXIT.',
    'Your map fills in as you go. Every run is timed and counted.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 362 + i * 27));
  const pulse = 0.75 + 0.25 * Math.sin(t * 3.4);
  ctx.fillStyle = 'rgba(228,87,46,' + pulse + ')'; rr(ctx, W / 2 - 150, 492, 300, 56, 28); ctx.fill();
  ctx.fillStyle = '#fff6dd'; ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText('▶  START  (Enter)', W / 2, 521);
  ctx.fillStyle = '#a99ad6'; ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows or click a tile · P pause · R restart · M sound', W / 2, 584);
  ctx.textAlign = 'left';
}

function drawEndPanel(ctx, s, won) {
  panel(ctx, W / 2, H / 2, 640, 452);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = won ? '#ffd24e' : '#ff8a70'; ctx.font = '700 46px Georgia, serif';
  ctx.fillText(won ? 'Level ' + s.level + ' complete!' : 'The ink got you…', W / 2, 252);
  ctx.fillStyle = '#e8defc'; ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText(won ? 'The dye sets. The cloth remembers your path.' : 'The pattern fades — but the cloth can be dyed again.', W / 2, 298);
  const rows = [
    ['Time', fmtTime(s.time)], ['Steps counted', String(s.steps)],
    ['Dye orbs', s.orbsTaken + ' / ' + s.maze.orbs.length],
    ['Map explored', Math.round((s.explored.size / (s.maze.cols * s.maze.rows)) * 100) + '%'],
    ['Score', String(s.score)], ['Best score', String(Math.max(s.best, s.score))],
  ];
  rows.forEach(([k, v], i) => {
    const y = 348 + i * 34;
    ctx.fillStyle = '#a99ad6'; ctx.font = '600 16px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(k, W / 2 - 18, y);
    ctx.fillStyle = '#fff6dd'; ctx.font = '700 18px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(v, W / 2 + 18, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e4572e'; rr(ctx, W / 2 - 170, 562, 340, 52, 26); ctx.fill();
  ctx.fillStyle = '#fff6dd'; ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(won ? '▶  NEXT LEVEL  (Enter)' : '↻  TRY AGAIN  (Enter)', W / 2, 589);
  ctx.textAlign = 'left';
}

export function draw(ctx, s, t) {
  drawBackground(ctx, t);
  drawFloorAndWalls(ctx, s, t);
  drawExit(ctx, s, t);
  drawOrbs(ctx, s, t);
  drawGuardians(ctx, s, t);
  drawPlayer(ctx, s, t);
  drawParticles(ctx, s);
  drawHeader(ctx, s);
  drawPanel(ctx, s, t);
  if (s.screen === 'title') drawTitle(ctx, s, t);
  else if (s.screen === 'won') drawEndPanel(ctx, s, true);
  else if (s.screen === 'lost') drawEndPanel(ctx, s, false);
  else if (s.screen === 'paused') {
    panel(ctx, W / 2, H / 2, 420, 210);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9b0'; ctx.font = '700 40px Georgia, serif';
    ctx.fillText('Paused', W / 2, H / 2 - 28);
    ctx.fillStyle = '#e8defc'; ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('P or Enter to keep dyeing', W / 2, H / 2 + 26);
    ctx.textAlign = 'left';
  }
  // vignette
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(5,3,18,0.42)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
