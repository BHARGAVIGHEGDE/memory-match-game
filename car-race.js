// Turbo Rush: a three-lane, top-down racing game drawn on a canvas.
// Everything is measured in a 360 x 600 world that is scaled to fit the screen.
const WIDTH = 360;
const HEIGHT = 600;
const ROAD_LEFT = 48;
const ROAD_WIDTH = WIDTH - ROAD_LEFT * 2;
const LANE_WIDTH = ROAD_WIDTH / 3;
const PLAYER_Y = 495;
const CAR = { width: 46, length: 84 };
const TRUCK = { width: 52, length: 112 };
const START_SPEED = 270;
const TOP_SPEED = 780;
const LEVEL_SECONDS = 12;
const BEST_KEY = "turbo-rush-best";
const RIVAL_COLOURS = ["#3dbcff", "#9b6bff", "#ffc53d", "#3ee6a0", "#ff8a3d", "#e8ebff"];

const el = (id) => document.getElementById(id);
const canvas = el("road");
const ctx = canvas.getContext("2d");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// "ready", "playing", "paused", "crashed" (short explosion) or "over"
let state = "ready";
let lane = 1;
let playerX = laneX(1);
let speed = START_SPEED;
let elapsed = 0;
let distance = 0;
let overtakes = 0;
let score = 0;
let level = 1;
let levelFlash = 0;
let crashTime = 0;
let nextRowIn = 0;
let scroll = 0;
let rivals = [];
let sparks = [];
let best = loadBest();
let lastFrame = 0;

const scenery = Array.from({ length: 12 }, (_, i) => ({
  left: i % 2 === 0,
  y: i * 62 - 40,
  lamp: i % 6 > 3,
  size: 15 + Math.random() * 6
}));

function laneX(index) {
  return ROAD_LEFT + LANE_WIDTH * (index + 0.5);
}

/* ---------- Best score ---------- */

// Storage can be blocked in private browsing, so the game must work without it.
function loadBest() {
  try {
    return Math.max(0, Number(localStorage.getItem(BEST_KEY)) || 0);
  } catch {
    return 0;
  }
}

function saveBest() {
  if (score <= best) return false;
  best = score;
  try {
    localStorage.setItem(BEST_KEY, best);
  } catch { /* the best score lasts until the page closes */ }
  return true;
}

/* ---------- Sound ---------- */

const RaceSound = (() => {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let audio = null;
  let on = true;

  function tone(type, from, to, length, volume, delay = 0) {
    if (!on || !audio) return;
    const start = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }

  return {
    // Browsers only allow audio after a click or key press.
    unlock() {
      if (!AudioContextClass) return;
      if (!audio) audio = new AudioContextClass();
      if (audio.state !== "running") audio.resume().catch(() => {});
    },
    start() {
      tone("triangle", 330, 330, 0.14, 0.12);
      tone("triangle", 660, 660, 0.3, 0.12, 0.15);
    },
    steer: () => tone("sine", 260, 420, 0.09, 0.05),
    pass: () => tone("triangle", 700, 980, 0.1, 0.05),
    levelUp() {
      tone("triangle", 520, 520, 0.12, 0.1);
      tone("triangle", 780, 780, 0.25, 0.1, 0.11);
    },
    crash() {
      tone("sawtooth", 220, 35, 0.6, 0.2);
      tone("square", 95, 28, 0.45, 0.14);
    },
    toggle() {
      on = !on;
      return on;
    }
  };
})();

/* ---------- Game flow ---------- */

function setState(next) {
  state = next;
  document.body.classList.toggle("is-racing", next === "playing");
  el("start-panel").hidden = next !== "ready";
  el("pause-panel").hidden = next !== "paused";
  el("over-panel").hidden = next !== "over";
  el("pause").hidden = next !== "playing";
}

function startRace() {
  RaceSound.unlock();
  RaceSound.start();
  lane = 1;
  playerX = laneX(1);
  speed = START_SPEED;
  elapsed = distance = overtakes = score = levelFlash = crashTime = 0;
  level = 1;
  nextRowIn = 60;
  rivals = [];
  sparks = [];
  setState("playing");
  document.activeElement.blur();
  if (window.matchMedia("(pointer: coarse)").matches) {
    el("race").scrollIntoView({ block: "start" });
  }
  updateHud();
}

function pauseRace() {
  if (state !== "playing") return;
  setState("paused");
  el("resume").focus({ preventScroll: true });
}

function resumeRace() {
  if (state !== "paused") return;
  RaceSound.unlock();
  setState("playing");
  document.activeElement.blur();
}

function crash(rival) {
  setState("crashed");
  crashTime = 0;
  RaceSound.crash();
  if (navigator.vibrate) navigator.vibrate(120);
  const x = (playerX + rival.x) / 2;
  const y = (PLAYER_Y + rival.y) / 2;
  for (let i = 0; i < 36; i++) {
    const angle = Math.random() * Math.PI * 2;
    const force = 50 + Math.random() * 230;
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * force,
      vy: Math.sin(angle) * force,
      size: 3 + Math.random() * 8,
      colour: ["#fff3b8", "#ffb347", "#ff5fa2", "#ff3f6e"][i % 4]
    });
  }
}

function finishRace() {
  const isBest = saveBest();
  el("final-score").textContent = score;
  el("over-detail").textContent = isBest
    ? "New best score!"
    : `Best score: ${best}`;
  el("over-stats").textContent =
    `Level ${level}, ${overtakes} ${overtakes === 1 ? "car" : "cars"} passed`;
  setState("over");
  updateHud();
  el("restart").focus({ preventScroll: true });
}

function steer(direction) {
  if (state !== "playing") return;
  const target = Math.min(2, Math.max(0, lane + direction));
  if (target === lane) return;
  lane = target;
  RaceSound.steer();
}

/* ---------- Simulation ---------- */

// Rivals arrive in rows. A row never fills all three lanes, every rival moves at
// the same pace, and the gap leaves time to cross the road, so there is always a way through.
function addRow() {
  const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
  const count = Math.random() < Math.min(0.65, 0.15 + level * 0.07) ? 2 : 1;
  lanes.slice(0, count).forEach((index) => {
    const truck = Math.random() < 0.2;
    rivals.push({
      x: laneX(index),
      y: -80,
      truck,
      passed: false,
      colour: RIVAL_COLOURS[Math.floor(Math.random() * RIVAL_COLOURS.length)],
      ...(truck ? TRUCK : CAR)
    });
  });
  const reaction = Math.max(0.45, 0.95 - level * 0.05);
  nextRowIn = 195 + speed * 0.68 * reaction + Math.random() * 50;
}

function hitsPlayer(rival) {
  // Slightly smaller than the drawn cars, so close passes feel fair.
  return Math.abs(rival.x - playerX) < (rival.width + CAR.width) / 2 - 7 &&
    Math.abs(rival.y - PLAYER_Y) < (rival.length + CAR.length) / 2 - 8;
}

function moveScenery(step) {
  scroll = (scroll + step) % 1200;
  scenery.forEach((item) => {
    item.y += step;
    if (item.y > HEIGHT + 60) item.y -= scenery.length * 62;
  });
}

function update(dt) {
  if (state === "ready") moveScenery(140 * dt);

  if (state === "crashed") {
    crashTime += dt;
    sparks.forEach((spark) => {
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
    });
    if (crashTime > 0.8) finishRace();
  }

  if (state !== "playing") return;

  elapsed += dt;
  speed = START_SPEED + (TOP_SPEED - START_SPEED) * (1 - Math.exp(-elapsed / 65));
  distance += speed * dt;
  moveScenery(speed * dt);
  playerX += (laneX(lane) - playerX) * (1 - Math.exp(-18 * dt));

  const newLevel = 1 + Math.floor(elapsed / LEVEL_SECONDS);
  if (newLevel > level) {
    level = newLevel;
    levelFlash = 1.4;
    RaceSound.levelUp();
  }
  levelFlash = Math.max(0, levelFlash - dt);

  const step = speed * 0.68 * dt;
  nextRowIn -= step;
  if (nextRowIn <= 0) addRow();

  for (const rival of rivals) {
    rival.y += step;
    if (!rival.passed && rival.y - rival.length / 2 > PLAYER_Y + CAR.length / 2) {
      rival.passed = true;
      overtakes++;
      RaceSound.pass();
    }
  }
  rivals = rivals.filter((rival) => rival.y < HEIGHT + 80);
  score = Math.floor(distance / 60) + overtakes * 10;
  updateHud();

  const hit = rivals.find(hitsPlayer);
  if (hit) crash(hit);
}

function updateHud() {
  el("score").textContent = score;
  el("best").textContent = Math.max(best, score);
  el("speed").textContent = Math.round(speed / 3);
}

/* ---------- Drawing ---------- */

function box(x, y, width, height, radius, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, width, height, radius);
  else ctx.rect(x, y, width, height);
  ctx.fill();
}

function drawRoad() {
  const grass = 80;
  const offset = scroll % (grass * 2);
  ctx.fillStyle = "#17495c";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#1b566a";
  for (let y = offset - grass * 2; y < HEIGHT; y += grass * 2) {
    ctx.fillRect(0, y, WIDTH, grass);
  }

  ctx.fillStyle = "#2a2750";
  ctx.fillRect(ROAD_LEFT, 0, ROAD_WIDTH, HEIGHT);

  for (let y = (scroll % 60) - 60; y < HEIGHT; y += 30) {
    ctx.fillStyle = Math.round((y - (scroll % 60)) / 30) % 2 === 0 ? "#ff5fa2" : "#ffffff";
    ctx.fillRect(ROAD_LEFT - 8, y, 8, 30);
    ctx.fillRect(ROAD_LEFT + ROAD_WIDTH, y, 8, 30);
  }

  ctx.fillStyle = "#ffffffb0";
  for (let y = (scroll % 80) - 80; y < HEIGHT; y += 80) {
    ctx.fillRect(ROAD_LEFT + LANE_WIDTH - 2, y, 4, 42);
    ctx.fillRect(ROAD_LEFT + LANE_WIDTH * 2 - 2, y, 4, 42);
  }
}

function circle(x, y, radius, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawScenery() {
  scenery.forEach(({ left, y, lamp, size }) => {
    const x = left ? 19 : WIDTH - 19;
    if (lamp) {
      const reach = left ? 1 : -1;
      circle(x + reach * 22, y, 34, "#ffe9a02e");
      ctx.strokeStyle = "#cfd3f5";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - reach * 6, y);
      ctx.lineTo(x + reach * 18, y);
      ctx.stroke();
      circle(x + reach * 20, y, 6, "#fff3b8");
    } else {
      circle(x + 2, y + 4, size + 1, "#0000003d");
      circle(x, y, size, "#1f9d7a");
      circle(x - 3, y - 4, size * 0.65, "#33c793");
      circle(x - 5, y - 6, size * 0.27, "#7bf0bd");
    }
  });
}

function carBody(w, l) {
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, -l * 0.3);
  ctx.quadraticCurveTo(-w * 0.45, -l * 0.49, 0, -l * 0.5);
  ctx.quadraticCurveTo(w * 0.45, -l * 0.49, w * 0.46, -l * 0.3);
  ctx.lineTo(w * 0.49, l * 0.36);
  ctx.quadraticCurveTo(w * 0.48, l * 0.49, w * 0.3, l * 0.5);
  ctx.lineTo(-w * 0.3, l * 0.5);
  ctx.quadraticCurveTo(-w * 0.48, l * 0.49, -w * 0.49, l * 0.36);
  ctx.closePath();
}

function drawWheels(w, l) {
  for (const side of [-1, 1]) {
    box(side * w * 0.46 - 4, -l * 0.33, 8, l * 0.2, 3, "#0b0a18");
    box(side * w * 0.46 - 4, l * 0.17, 8, l * 0.2, 3, "#0b0a18");
  }
}

function drawCar(w, l, colour, isPlayer) {
  box(-w / 2 + 4, -l / 2 + 6, w, l, 14, "#00000052");
  drawWheels(w, l);
  ctx.fillStyle = colour;
  carBody(w, l);
  ctx.fill();

  // Light falls from the left
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#ffffff24";
  ctx.fillRect(-w, -l, w, l * 2);
  if (isPlayer) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-6, -l, 4, l * 2);
    ctx.fillRect(2, -l, 4, l * 2);
  }
  ctx.restore();

  ctx.fillStyle = "#14122e";
  ctx.beginPath();
  ctx.moveTo(-w * 0.35, -l * 0.15);
  ctx.quadraticCurveTo(0, -l * 0.25, w * 0.35, -l * 0.15);
  ctx.lineTo(w * 0.28, 0);
  ctx.lineTo(-w * 0.28, 0);
  ctx.fill();
  ctx.fillStyle = "#8fe6ff70";
  ctx.beginPath();
  ctx.moveTo(-w * 0.27, -l * 0.15);
  ctx.lineTo(w * 0.04, -l * 0.18);
  ctx.lineTo(-w * 0.1, -l * 0.01);
  ctx.lineTo(-w * 0.23, -l * 0.01);
  ctx.fill();
  box(-w * 0.28, l * 0.28, w * 0.56, l * 0.1, 4, "#14122e");

  box(-w * 0.38, -l * 0.44, w * 0.18, 5, 2, "#fff6cf");
  box(w * 0.2, -l * 0.44, w * 0.18, 5, 2, "#fff6cf");
  if (isPlayer) box(-w * 0.5, l * 0.41, w, 6, 3, "#b81e4c");
  box(-w * 0.4, l * 0.46, w * 0.22, 4, 2, "#ff3b4e");
  box(w * 0.18, l * 0.46, w * 0.22, 4, 2, "#ff3b4e");
}

function drawTruck(w, l, colour) {
  box(-w / 2 + 4, -l / 2 + 6, w, l, 8, "#00000052");
  drawWheels(w, l);
  box(-w * 0.44, -l * 0.5, w * 0.88, l * 0.28, 9, colour);
  box(-w * 0.36, -l * 0.42, w * 0.72, l * 0.09, 4, "#14122e");
  box(-w * 0.5, -l * 0.2, w, l * 0.7, 6, "#d9dcf5");
  box(-w * 0.5, -l * 0.2, w * 0.5, l * 0.7, 6, "#f3f4ff");
  box(-w * 0.5, l * 0.08, w, l * 0.11, 0, colour);
  box(-w * 0.42, l * 0.46, w * 0.2, 4, 2, "#ff3b4e");
  box(w * 0.22, l * 0.46, w * 0.2, 4, 2, "#ff3b4e");
}

function drawPlayer() {
  ctx.save();
  ctx.translate(playerX, PLAYER_Y);
  ctx.rotate(state === "crashed" || state === "over"
    ? 0.3
    : (laneX(lane) - playerX) / LANE_WIDTH * 0.24);

  if (state !== "crashed" && state !== "over") {
    const beam = ctx.createLinearGradient(0, -40, 0, -170);
    beam.addColorStop(0, "#fff3b86b");
    beam.addColorStop(1, "#fff3b800");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-18, -38);
    ctx.lineTo(-40, -170);
    ctx.lineTo(40, -170);
    ctx.lineTo(18, -38);
    ctx.fill();

    const flame = 14 + Math.random() * 10 + speed / 60;
    for (const x of [-11, 11]) {
      ctx.fillStyle = "#ffb347";
      ctx.beginPath();
      ctx.moveTo(x - 5, 41);
      ctx.lineTo(x + 5, 41);
      ctx.lineTo(x, 41 + flame);
      ctx.fill();
      ctx.fillStyle = "#fff3b8";
      ctx.beginPath();
      ctx.moveTo(x - 2.5, 41);
      ctx.lineTo(x + 2.5, 41);
      ctx.lineTo(x, 41 + flame * 0.5);
      ctx.fill();
    }
  }

  drawCar(CAR.width, CAR.length, "#ff3f6e", true);
  ctx.restore();
}

function draw() {
  ctx.save();
  if (state === "crashed" && !reducedMotion.matches) {
    const shake = Math.max(0, 0.4 - crashTime) * 28;
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  drawRoad();

  rivals.forEach((rival) => {
    ctx.save();
    ctx.translate(rival.x, rival.y);
    if (rival.truck) drawTruck(rival.width, rival.length, rival.colour);
    else drawCar(rival.width, rival.length, rival.colour, false);
    ctx.restore();
  });
  drawPlayer();
  drawScenery();

  if (state === "crashed") {
    ctx.globalAlpha = Math.max(0, 1 - crashTime / 0.8);
    sparks.forEach((spark) => circle(spark.x, spark.y, spark.size, spark.colour));
    ctx.globalAlpha = 1;
  }

  if (levelFlash > 0) {
    ctx.globalAlpha = Math.min(1, levelFlash * 2);
    ctx.font = "italic 900 40px 'Segoe UI', system-ui, Roboto, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 8;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0d0a26";
    ctx.strokeText(`Level ${level}`, WIDTH / 2, 190);
    ctx.fillStyle = "#ffd166";
    ctx.fillText(`Level ${level}`, WIDTH / 2, 190);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  draw();
}

function frame(now) {
  // A long pause between frames must not make the cars jump.
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (state !== "paused" && state !== "over") {
    update(dt);
    draw();
  }
  requestAnimationFrame(frame);
}

/* ---------- Controls ---------- */

const KEYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.code in KEYS && state === "playing") {
    event.preventDefault();
    if (!event.repeat) steer(KEYS[event.code]);
  } else if ((event.code === "KeyP" || event.code === "Escape") && !event.repeat) {
    if (state === "playing") pauseRace();
    else resumeRace();
  }
});

// Tapping either half of the road steers that way.
canvas.addEventListener("pointerdown", (event) => {
  const bounds = canvas.getBoundingClientRect();
  steer(event.clientX < bounds.left + bounds.width / 2 ? -1 : 1);
});

el("steer-left").addEventListener("pointerdown", () => steer(-1));
el("steer-right").addEventListener("pointerdown", () => steer(1));
// Holding a button must not open the phone's context menu.
el("race").addEventListener("contextmenu", (event) => {
  if (state === "playing") event.preventDefault();
});

el("start").addEventListener("click", startRace);
el("restart").addEventListener("click", startRace);
el("resume").addEventListener("click", resumeRace);
el("pause").addEventListener("click", pauseRace);
el("sound").addEventListener("click", () => {
  el("sound").setAttribute("aria-pressed", RaceSound.toggle());
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseRace();
});
window.addEventListener("blur", pauseRace);
// Keep a record score even if the player leaves in the middle of a race.
window.addEventListener("pagehide", saveBest);

new ResizeObserver(resize).observe(canvas);
setState("ready");
updateHud();
requestAnimationFrame(frame);
