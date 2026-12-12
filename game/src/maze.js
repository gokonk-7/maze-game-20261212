// Procedural batik labyrinth generation: recursive-backtracker maze, braided with loops,
// parang gates (wall cells that periodically slide open as shortcuts), dye orbs placed in
// dead ends, and BFS helpers shared by click-to-move, guardians and the screenshot autopilot.

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Build one level. cols/rows are odd; walls[y][x] is true for a wall cell.
 * Returns the grid plus start, exit, orbs, gates and guardian spawns.
 */
export function generateMaze(cols, rows, rng, level) {
  const walls = Array.from({ length: rows }, () => Array(cols).fill(true));
  const stack = [[1, 1]];
  walls[1][1] = false;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = DIRS
      .map(([dx, dy]) => [x + dx * 2, y + dy * 2, x + dx, y + dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && walls[ny][nx]);
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = next[Math.floor(rng() * next.length)];
    walls[wy][wx] = false;
    walls[ny][nx] = false;
    stack.push([nx, ny]);
  }
  // Braid: knock out some interior walls so the maze has loops, not one forced route.
  const braid = Math.floor(cols * rows * 0.045);
  for (let i = 0; i < braid; i++) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (walls[y][x] && ((walls[y][x - 1] && walls[y][x + 1]) || (walls[y - 1][x] && walls[y + 1][x]))) {
      walls[y][x] = false;
    }
  }
  const start = { x: 1, y: 1 };
  const exit = { x: cols - 2, y: rows - 2 };
  walls[exit.y][exit.x] = false;

  // Parang gates: wall cells between two open cells. Closed they are ordinary walls
  // (the maze stays solvable); open they are a timed shortcut.
  const gates = [];
  const gateTarget = Math.min(2 + level, 6);
  let guard = 0;
  while (gates.length < gateTarget && guard++ < 400) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (!walls[y][x]) continue;
    const horiz = !walls[y][x - 1] && !walls[y][x + 1];
    const vert = !walls[y - 1][x] && !walls[y + 1][x];
    if (!horiz && !vert) continue;
    if (gates.some((g) => Math.abs(g.x - x) + Math.abs(g.y - y) < 5)) continue;
    gates.push({ x, y, phase: rng() * Math.PI * 2 });
  }

  // Dye orbs favour dead ends and far corners, so exploring pays.
  const dist = bfsDistances(walls, cols, rows, start, new Set());
  const deadEnds = [];
  const far = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    if (walls[y][x] || (x === start.x && y === start.y) || (x === exit.x && y === exit.y)) continue;
    const open = DIRS.filter(([dx, dy]) => !walls[y + dy][x + dx]).length;
    if (open === 1) deadEnds.push({ x, y, d: dist[y][x] });
    else if (dist[y][x] > (cols + rows) * 0.55) far.push({ x, y, d: dist[y][x] });
  }
  const shuffle = (a) => a.sort(() => rng() - 0.5);
  const orbSpots = [...shuffle(deadEnds), ...shuffle(far)];
  const orbs = [];
  const orbTarget = 5 + level * 2;
  for (const spot of orbSpots) {
    if (orbs.length >= orbTarget) break;
    if (orbs.some((o) => Math.abs(o.x - spot.x) + Math.abs(o.y - spot.y) < 4)) continue;
    orbs.push({ x: spot.x, y: spot.y, taken: false, hue: orbs.length % 5 });
  }

  // Ink guardians spawn far from the start.
  const guardians = [];
  const guardianTarget = Math.min(1 + Math.floor(level / 1.5), 5);
  const farCells = shuffle(far.filter((c) => c.d > (cols + rows) * 0.7));
  for (const cell of farCells) {
    if (guardians.length >= guardianTarget) break;
    if (guardians.some((g) => Math.abs(g.x - cell.x) + Math.abs(g.y - cell.y) < 6)) continue;
    guardians.push({ x: cell.x + 0.5, y: cell.y + 0.5, spawnX: cell.x + 0.5, spawnY: cell.y + 0.5, path: [], repath: rng() * 2, wobble: rng() * 9 });
  }

  return { cols, rows, walls, start, exit, gates, orbs, guardians };
}

export function isOpen(maze, x, y, openGates) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return false;
  if (!maze.walls[y][x]) return true;
  return openGates.has(x + ',' + y);
}

/** BFS distance field from `from`; Infinity where unreachable. */
export function bfsDistances(walls, cols, rows, from, openGates) {
  const dist = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
  const queue = [[from.x, from.y]];
  dist[from.y][from.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || dist[ny][nx] !== Infinity) continue;
      if (walls[ny][nx] && !openGates.has(nx + ',' + ny)) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

/** Shortest cell path from `from` to `to` (excluding `from`), or null. */
export function bfsPath(maze, from, to, openGates) {
  const key = (x, y) => y * maze.cols + x;
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [[from.x, from.y]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === to.x && y === to.y) {
      const path = [];
      let cur = [x, y];
      while (cur && !(cur[0] === from.x && cur[1] === from.y)) {
        path.unshift({ x: cur[0], y: cur[1] });
        cur = prev.get(key(cur[0], cur[1]));
      }
      return path;
    }
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (prev.has(key(nx, ny)) || !isOpen(maze, nx, ny, openGates)) continue;
      prev.set(key(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  return null;
}
