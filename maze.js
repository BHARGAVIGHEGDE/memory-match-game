// Impossible Maze: every maze is random, and each one is bigger than the last.
const { el, sound, message, stats, panel, hidePanel } = GameKit;
const canvas = el("maze");
const ctx = canvas.getContext("2d");
const BEST_KEY = "impossible-maze-best";
const SIZE = 600;
const MOVE_SECONDS = 0.12;
const DIRECTIONS = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };

let state = "menu"; // menu, playing or paused
let best = GameKit.load(BEST_KEY, { score: 0, level: 0 });
let level = 1;
let score = 0;
let lives = 3;
let maze = null;
let timeLeft = 0;
let player = { x: 0, y: 0, fromX: 0, fromY: 0, progress: 1 };
let held = [];       // directions being held down, newest last
let glide = null;    // direction from a swipe, followed until the next junction
let visited = new Set();
let lastFrame = 0;

/* ---------- Building a maze ---------- */

// open[y][x] lists the directions you can leave a cell by.
function buildMaze(size, withKey, dark) {
  const open = Array.from({ length: size }, () => Array.from({ length: size }, () => ({})));
  const seen = new Set(["0,0"]);
  const stack = [[0, 0]];
  const opposite = { up: "down", down: "up", left: "right", right: "left" };
  const link = (x, y, name) => {
    const [dx, dy] = DIRECTIONS[name];
    open[y][x][name] = true;
    open[y + dy][x + dx][opposite[name]] = true;
  };
  const inside = (x, y) => x >= 0 && y >= 0 && x < size && y < size;

  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = Object.keys(DIRECTIONS).filter((name) => {
      const [dx, dy] = DIRECTIONS[name];
      return inside(x + dx, y + dy) && !seen.has(`${x + dx},${y + dy}`);
    });
    if (!options.length) { stack.pop(); continue; }
    const name = options[Math.floor(Math.random() * options.length)];
    const [dx, dy] = DIRECTIONS[name];
    link(x, y, name);
    seen.add(`${x + dx},${y + dy}`);
    stack.push([x + dx, y + dy]);
  }
  // A few extra openings make loops, so there is more than one way to get lost
  for (let i = 0; i < size / 3; i++) {
    const x = 1 + Math.floor(Math.random() * (size - 2));
    const y = 1 + Math.floor(Math.random() * (size - 2));
    link(x, y, Object.keys(DIRECTIONS)[Math.floor(Math.random() * 4)]);
  }

  const built = { size, open, dark, exit: { x: size - 1, y: size - 1 }, key: null };
  if (withKey) {
    // The key goes in one of the two far corners
    built.key = Math.random() < 0.5 ? { x: size - 1, y: 0 } : { x: 0, y: size - 1 };
  }
  built.steps = withKey
    ? distance(built, { x: 0, y: 0 }, built.key) + distance(built, built.key, built.exit)
    : distance(built, { x: 0, y: 0 }, built.exit);
  return built;
}

function distance({ size, open }, from, to) {
  const steps = Array.from({ length: size }, () => Array(size).fill(-1));
  const queue = [from];
  steps[from.y][from.x] = 0;
  for (const { x, y } of queue) {
    if (x === to.x && y === to.y) return steps[y][x];
    for (const name of Object.keys(open[y][x])) {
      const [dx, dy] = DIRECTIONS[name];
      if (steps[y + dy][x + dx] >= 0) continue;
      steps[y + dy][x + dx] = steps[y][x] + 1;
      queue.push({ x: x + dx, y: y + dy });
    }
  }
  return -1;
}

/* ---------- Game flow ---------- */

function newMaze() {
  const dark = level >= 4 && level % 2 === 0;
  const withKey = level % 3 === 0;
  maze = buildMaze(Math.min(19, 6 + level), withKey, dark);
  // Enough time for wrong turns, but a little less generous on every level
  const pace = Math.max(0.5, 0.85 - level * 0.03);
  timeLeft = Math.ceil((10 + maze.steps * pace) * (dark ? 1.3 : 1));
  player = { x: 0, y: 0, fromX: 0, fromY: 0, progress: 1 };
  visited = new Set(["0,0"]);
  held = [];
  glide = null;
  state = "playing";
  hidePanel();
  el("restart").disabled = false;
  el("pause").disabled = false;
  message([
    `Maze ${level}: reach the flower 🌸`,
    withKey ? "Collect the key first 🔑" : "",
    dark ? "Someone turned the lights off 🌙" : ""
  ].filter(Boolean).join(". "));
  showStats();
  draw();
}

function newRun() {
  level = 1;
  score = 0;
  lives = 3;
  newMaze();
}

function leaveMaze(next) {
  state = next;
  held = [];
  el("restart").disabled = next !== "paused";
  el("pause").disabled = true;
}

function winMaze() {
  const seconds = Math.ceil(timeLeft);
  const points = level * 50 + seconds * 5;
  score += points;
  leaveMaze("menu");
  sound.win();
  const record = saveBest();
  showStats();
  message(`Maze ${level} complete! 🎉`);
  panel({
    title: "You made it out!",
    big: `+${points} points`,
    lines: [`${seconds} seconds left. Score so far: ${score}.`, record ? "That's your best score yet!" : ""],
    buttons: [["Next Maze", () => { level++; newMaze(); }]]
  });
}

function loseLife() {
  lives--;
  leaveMaze("menu");
  sound.bad();
  showStats();
  if (lives > 0) {
    message("Time's up!");
    panel({
      title: "Time's up!",
      lines: [`You have ${lives} ${lives === 1 ? "life" : "lives"} left. You'll get a new maze of the same size.`],
      buttons: [["Try Another", newMaze]]
    });
    return;
  }
  message("The maze wins this time.");
  panel({
    title: "Game over",
    big: `${score} points`,
    lines: [`You reached maze ${level}. Best score: ${best.score}.`],
    buttons: [["Play Again", newRun]]
  });
}

function saveBest() {
  if (score <= best.score) return false;
  best = { score, level };
  GameKit.save(BEST_KEY, best);
  return true;
}

function pause() {
  if (state !== "playing") return;
  leaveMaze("paused");
  // The panel covers the maze, so pausing can't be used to plan a route
  panel({ title: "Paused", buttons: [["Resume", () => {
    state = "playing";
    el("pause").disabled = false;
    el("restart").disabled = false;
    hidePanel();
  }]] });
}

function showStats() {
  stats([
    ["⏱️ Time", Math.max(0, Math.ceil(timeLeft))],
    ["🧩 Maze", level],
    ["⭐ Score", score],
    ["❤️ Lives", lives],
    ["🏆 Best", best.score]
  ]);
}

/* ---------- Moving ---------- */

function tryMove(name) {
  if (!name || !maze.open[player.y][player.x][name]) return false;
  const [dx, dy] = DIRECTIONS[name];
  player.fromX = player.x;
  player.fromY = player.y;
  player.x += dx;
  player.y += dy;
  player.progress = 0;
  return true;
}

function arrive() {
  visited.add(`${player.x},${player.y}`);
  if (maze.key && player.x === maze.key.x && player.y === maze.key.y) {
    maze.key = null;
    sound.good();
    message("Got the key! Now find the flower 🌸");
  }
  if (player.x === maze.exit.x && player.y === maze.exit.y) {
    if (!maze.key) { winMaze(); return; }
    message("It's locked. Find the key first 🔑");
  }
  // A swipe carries on along a corridor and stops at the next choice
  if (glide && Object.keys(maze.open[player.y][player.x]).length > 2) glide = null;
}

function update(dt) {
  timeLeft -= dt;
  if (timeLeft <= 0) { timeLeft = 0; loseLife(); return; }
  if (player.progress < 1) {
    player.progress = Math.min(1, player.progress + dt / MOVE_SECONDS);
    if (player.progress === 1) arrive();
    if (state !== "playing") return;
  }
  if (player.progress === 1) {
    const moved = held.slice().reverse().some(tryMove);
    if (!moved && glide && !tryMove(glide)) glide = null;
  }
  showStats();
}

function press(name) {
  if (state !== "playing") return;
  glide = null;
  held = held.filter((other) => other !== name);
  held.push(name);
  // A quick tap still moves one cell, even if it ends before the next frame
  if (player.progress === 1) tryMove(name);
}

function release(name) {
  held = held.filter((other) => other !== name);
}

const KEYS = { ArrowUp: "up", KeyW: "up", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowDown: "down", KeyS: "down" };

document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || state !== "playing") return;
  if (event.code === "KeyP" || event.code === "Escape") pause();
  if (!KEYS[event.code]) return;
  event.preventDefault();
  if (!event.repeat) press(KEYS[event.code]);
});
document.addEventListener("keyup", (event) => { if (KEYS[event.code]) release(KEYS[event.code]); });

document.querySelectorAll(".dpad button").forEach((button) => {
  const name = button.dataset.direction;
  button.addEventListener("pointerdown", () => press(name));
  ["pointerup", "pointerleave", "pointercancel"].forEach((type) => button.addEventListener(type, () => release(name)));
  button.addEventListener("contextmenu", (event) => event.preventDefault());
});

let swipe = null;
canvas.addEventListener("pointerdown", (event) => {
  swipe = [event.clientX, event.clientY];
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", (event) => {
  if (!swipe || state !== "playing") return;
  const dx = event.clientX - swipe[0];
  const dy = event.clientY - swipe[1];
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
  glide = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
  swipe = [event.clientX, event.clientY];
});
canvas.addEventListener("pointerup", () => { swipe = null; });

el("restart").addEventListener("click", newRun);
el("pause").addEventListener("click", pause);
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
window.addEventListener("blur", pause);

/* ---------- Drawing ---------- */

function draw() {
  const { size, open } = maze;
  const margin = 14;
  const cell = (SIZE - margin * 2) / size;
  const at = (n) => margin + n * cell;
  ctx.setTransform(canvas.width / SIZE, 0, 0, canvas.height / SIZE, 0, 0);
  ctx.fillStyle = "#fff8fc";
  ctx.fillRect(0, 0, SIZE, SIZE);

  ctx.fillStyle = "#f3e3fb";
  visited.forEach((spot) => {
    const [x, y] = spot.split(",").map(Number);
    ctx.fillRect(at(x), at(y), cell + 0.5, cell + 0.5);
  });
  ctx.fillStyle = "#dcf6e9";
  ctx.fillRect(at(maze.exit.x), at(maze.exit.y), cell, cell);

  ctx.strokeStyle = "#b0588a";
  ctx.lineWidth = Math.max(3, cell * 0.13);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!open[y][x].right) { ctx.moveTo(at(x + 1), at(y)); ctx.lineTo(at(x + 1), at(y + 1)); }
      if (!open[y][x].down) { ctx.moveTo(at(x), at(y + 1)); ctx.lineTo(at(x + 1), at(y + 1)); }
    }
  }
  ctx.moveTo(at(0), at(size)); ctx.lineTo(at(0), at(0)); ctx.lineTo(at(size), at(0));
  ctx.stroke();

  const emoji = (text, x, y) => {
    ctx.font = `${cell * 0.66}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#51435f";
    ctx.fillText(text, at(x + 0.5), at(y + 0.54));
  };
  emoji(maze.key ? "🔒" : "🌸", maze.exit.x, maze.exit.y);
  if (maze.key) emoji("🔑", maze.key.x, maze.key.y);

  const px = at(player.fromX + (player.x - player.fromX) * player.progress + 0.5);
  const py = at(player.fromY + (player.y - player.fromY) * player.progress + 0.5);
  const r = cell * 0.31;
  if (maze.dark) {
    const light = ctx.createRadialGradient(px, py, cell * 1.4, px, py, cell * 3.6);
    light.addColorStop(0, "#2b256000");
    light.addColorStop(1, "#2b2560fa");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, SIZE, SIZE);
    emoji(maze.key ? "🔒" : "🌸", maze.exit.x, maze.exit.y);
  }
  const dot = (x, y, radius, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(px, py, r, "#d6467f");
  dot(px - r * 0.36, py - r * 0.15, r * 0.24, "#ffffff");
  dot(px + r * 0.36, py - r * 0.15, r * 0.24, "#ffffff");
  dot(px - r * 0.33, py - r * 0.12, r * 0.12, "#3b2433");
  dot(px + r * 0.39, py - r * 0.12, r * 0.12, "#3b2433");
}

function resize() {
  const width = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
  if (!width) return;
  canvas.width = width;
  canvas.height = width;
  draw();
}

function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (state === "playing") {
    update(dt);
    draw();
  }
  requestAnimationFrame(frame);
}

maze = buildMaze(9, false, false);
new ResizeObserver(resize).observe(canvas);
el("restart").disabled = true;
el("pause").disabled = true;
showStats();
message("Find your way to the flower before time runs out.");
panel({
  title: "Ready to get lost?",
  lines: ["Every maze is new, and every one is bigger. Use the arrow keys or WASD, the buttons on a phone, or swipe."],
  buttons: [["Enter the Maze", newRun]]
});
requestAnimationFrame(frame);
