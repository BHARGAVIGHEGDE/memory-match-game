// One Wrong Move: pull the pins in the right order. Physics and levels are in one-wrong-move-physics.js.
const { el, sound, message } = GameKit;
const { LEVELS, RADIUS, STEP } = PinWorld;
const SPEED = 1.7; // how much faster than real time the balls move

let world = null;
let board = null;
let ctx = null;
let pinButtons = [];
let order = [];
let particles = [];
let ending = 0;
let lastFrame = 0;
let carry = 0;
let seenEvents = 0;

const game = GameKit.levels({
  key: "one-wrong-move-scores",
  count: LEVELS.length,
  intro: "Guide the gold ball into the chest. Pull the pins in the right order: every level has exactly one solution.",
  name: (i) => LEVELS[i].name,
  hints: (i) => LEVELS[i].hints,
  load(i) {
    world = PinWorld.create(i);
    order = [];
    particles = [];
    ending = 0;
    seenEvents = 0;
    board = document.createElement("div");
    board.className = "pins";
    const canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", describe(LEVELS[i]));
    board.append(canvas);
    pinButtons = world.pins.map((pin, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = index + 1;
      button.setAttribute("aria-label", `Pull pin ${index + 1}, under the ${world.balls[index].kind}`);
      button.style.left = `${(pin.x + 40) / 4}%`;
      button.style.top = `${pin.y / 5.6}%`;
      button.addEventListener("click", () => pull(index));
      board.append(button);
      return button;
    });
    el("stage").replaceChildren(board);
    ctx = canvas.getContext("2d");
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round((canvas.clientWidth || 400) * ratio);
    canvas.height = Math.round(canvas.width * 1.4);
    draw();
  },
  unload() {
    ending = 0;
  }
});

function describe(level) {
  const obstacles = [level.crate && "a crate", level.pit && "a pit with a button", level.fire && "a fire"].filter(Boolean);
  return `Balls held by pins above a route to a chest. On the way: ${obstacles.join(", ") || "nothing"}.` +
    (level.path === "flap" ? ` A flap sends the first ball to the ${level.start}, then changes side after each ball.` : "");
}

function pull(index) {
  if (!game.isPlaying() || ending) return;
  if (world.moving) { message("Wait for everything to stop first."); return; }
  if (!PinWorld.pull(world, index)) return;
  order.push(index);
  pinButtons[index].remove();
  sound.tap();
  message("");
}

// The balls have stopped. Any move that isn't part of the solution ends the attempt.
function settled() {
  const { solution } = world.level;
  if (order.every((pin, i) => pin === solution[i])) {
    message("So far, so good. What's next?");
    return;
  }
  const lost = world.events.includes("water-lost") ? "The water went to waste, and now the gold can't get through." : "";
  fail(lost || "The gold can't reach the chest any more.");
}

function fail(reason) {
  world.result = "lose";
  world.reason = reason;
  ending = 0.01;
}

function end() {
  if (world.result === "win") {
    game.win(game.points(), [`Solved in ${order.length} ${order.length === 1 ? "move" : "moves"}.`]);
  } else {
    game.penalty(20);
    game.lose("One wrong move!", [world.reason]);
  }
}

function react() {
  while (seenEvents < world.events.length) {
    const event = world.events[seenEvents++];
    if (event === "fire") message("The fire is out! 💧");
    if (event === "crate") message("Boom! The crate is gone. 💥");
    if (event === "bridge") message("The button closed the gap.");
    if (["fire", "crate", "bridge"].includes(event)) sound.good();
  }
  world.effects.splice(0).forEach(({ type, x, y }) => {
    const colours = { boom: ["#ffb347", "#ff6f61", "#ffe08a"], steam: ["#ffffff", "#dfe9f5"], splash: ["#5db8f5", "#a9dcff"] }[type];
    if (type === "boom") sound.bad();
    for (let i = 0; i < 18; i++) {
      const angle = Math.random() * Math.PI * 2;
      const force = 30 + Math.random() * 120;
      particles.push({ x, y, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force, life: 0.7, colour: colours[i % colours.length] });
    }
  });
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  requestAnimationFrame(frame);
  if (!world || !game.isPlaying()) return;
  if (world.moving && !world.result) {
    carry += dt * SPEED;
    while (carry >= STEP && world.moving && !world.result) {
      PinWorld.step(world);
      carry -= STEP;
    }
    react();
    if (world.result) ending = 0.01;
    else if (!world.moving) settled();
  }
  particles = particles.filter((bit) => (bit.life -= dt) > 0);
  particles.forEach((bit) => { bit.x += bit.vx * dt; bit.y += bit.vy * dt; });
  draw(now / 1000);
  if (ending && (ending += dt) > 0.9) { ending = 0; end(); }
}

/* ---------- Drawing ---------- */

function circle(x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function line([x1, y1, x2, y2], colour, width) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawBall({ kind, x, y }) {
  const r = RADIUS;
  const base = { gold: "#f5b52e", bomb: "#3b3350", rock: "#8d8798", water: "#4aaef0" }[kind];
  circle(x, y, r, base);
  if (kind === "gold") {
    circle(x, y, r - 4, "#ffd766");
    ctx.fillStyle = "#c98613";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const reach = i % 2 ? 3 : 7;
      ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    }
    ctx.fill();
  }
  if (kind === "bomb") {
    line([x + 7, y - 10, x + 11, y - 16], "#c9a06a", 3);
    circle(x + 12, y - 17, 3.5, "#ff8a3d");
    circle(x - 5, y - 5, 3, "#ffffff70");
  }
  if (kind === "rock") {
    circle(x - 4, y - 4, 5, "#a9a3b5");
    circle(x + 5, y + 3, 3, "#746e80");
    circle(x - 3, y + 7, 2, "#746e80");
  }
  if (kind === "water") {
    circle(x - 4, y - 5, 4, "#d3efff");
    circle(x + 5, y + 4, 2, "#a9dcff");
  }
}

function drawFire({ x, y, w, h }, time) {
  const flames = Math.max(2, Math.round(w / 15));
  for (let i = 0; i < flames; i++) {
    const fx = x - w / 2 + (i + 0.5) * w / flames;
    const lift = Math.sin(time * 9 + i * 2) * 4;
    [["#ff7a45", 1], ["#ffc53d", 0.62], ["#fff3b8", 0.3]].forEach(([colour, size]) => {
      const half = w / flames * 0.75 * size;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(fx, y + h / 2 - (h + lift) * size);
      ctx.quadraticCurveTo(fx + half * 1.5, y + h * 0.2, fx + half * 0.6, y + h / 2);
      ctx.lineTo(fx - half * 0.6, y + h / 2);
      ctx.quadraticCurveTo(fx - half * 1.5, y + h * 0.2, fx, y + h / 2 - (h + lift) * size);
      ctx.fill();
    });
  }
}

function drawChest({ x, y, w }) {
  ctx.fillStyle = "#a8683f";
  ctx.fillRect(x - w / 2, y - 2, w, 34);
  ctx.fillStyle = "#c98552";
  ctx.fillRect(x - w / 2, y - 2, w, 9);
  ctx.fillStyle = "#ffd766";
  ctx.fillRect(x - w / 2 + 8, y - 2, 7, 34);
  ctx.fillRect(x + w / 2 - 15, y - 2, 7, 34);
  ctx.fillRect(x - 7, y + 2, 14, 13);
}

function text(value, x, y, size, colour) {
  ctx.font = `bold ${size}px 'Trebuchet MS', Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

function draw(time = 0) {
  ctx.setTransform(ctx.canvas.width / 400, 0, 0, ctx.canvas.height / 560, 0, 0);
  const sky = ctx.createLinearGradient(0, 0, 0, 560);
  sky.addColorStop(0, "#fdf0fa");
  sky.addColorStop(1, "#e6f8f1");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 400, 560);
  ctx.lineCap = "round";

  const { button, bridge, crate, fire, flap, chest, spikes } = world;
  if (flap) {
    const yard = flap.mirror === 1 ? 298 : 102;
    ctx.fillStyle = "#cfeede";
    ctx.fillRect(yard - 96, 280, 192, 272);
    text("Yard", yard, 312, 17, "#3d8465");
  }
  if (spikes && !bridge.on) {
    ctx.fillStyle = "#8d8798";
    for (let x = spikes.left + 6; x < spikes.right - 6; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 552); ctx.lineTo(x + 7, 526); ctx.lineTo(x + 14, 552);
      ctx.fill();
    }
  }
  if (button) {
    ctx.fillStyle = bridge.on ? "#7fd0a2" : "#ee5d7f";
    const wide = flap ? 90 : 24;
    const height = bridge.on ? 3 : 7;
    ctx.fillRect(button.x - wide / 2, button.bottom - height - 3, wide, height);
  }
  drawChest(chest);
  world.walls.forEach((wall) => line(wall, "#9a7fb5", 6));
  if (bridge) {
    if (bridge.on) line(bridge.line, "#5cbf8a", 7);
    else {
      ctx.setLineDash([3, 9]);
      line(bridge.line, "#ee5d7f", 3);
      ctx.setLineDash([]);
    }
  }
  if (crate) {
    const h = crate.size / 2;
    ctx.fillStyle = "#d9a066";
    ctx.fillRect(crate.x - h, crate.y - h, h * 2, h * 2);
    line([crate.x - h + 4, crate.y - h + 4, crate.x + h - 4, crate.y + h - 4], "#a8683f", 4);
    line([crate.x + h - 4, crate.y - h + 4, crate.x - h + 4, crate.y + h - 4], "#a8683f", 4);
    ctx.strokeStyle = "#a8683f";
    ctx.lineWidth = 4;
    ctx.strokeRect(crate.x - h, crate.y - h, h * 2, h * 2);
  }
  if (flap) {
    line(PinWorld.flapLine(flap), "#e0793a", 8);
    circle(200, 240, 5, "#a8683f");
  }
  world.pins.forEach((pin) => { if (!pin.pulled) line([pin.line[0], pin.y, pin.x + 40, pin.y], "#bf5288", 6); });
  world.balls.forEach(drawBall);
  if (fire) drawFire(fire, time);
  particles.forEach((bit) => {
    ctx.globalAlpha = Math.max(0, bit.life / 0.7);
    circle(bit.x, bit.y, 5, bit.colour);
  });
  ctx.globalAlpha = 1;
}

game.menu();
requestAnimationFrame(frame);
