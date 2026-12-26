// Shadow Ninja: slip past the guards, collect the coins, reach the gate.
const { create, clamp } = ActionKit;
const T = 45;
const ROWS = 10;
const GRAVITY = 1650;
const JUMP = 570;

/* Levels are built from pieces. In a piece, the rows that aren't listed are empty and the bottom
   two are ground. P start, E gate, C checkpoint, # rock, = thin ledge, ^ spikes, o coin,
   B bush to hide in, G guard on patrol, T lookout who stands still and turns around */
const PIECES = {
  start: { w: 12, 7: "  P    oo  B", 4: "" },
  yard: { w: 20, 7: "   B      G     B   ", 4: "      o  o  o" },
  ledges: { w: 18, 7: " B       G      B ", 5: "    ===    ===", 4: "     o      o", 3: "        ===", 2: "         o" },
  gap: { w: 13, ground: "####     ####", 6: "     o o", 5: "      o" },
  pillars: { w: 18, ground: "###  ##  ##   ####", 7: "     oo  oo", 6: "" },
  spikes: { w: 16, 7: "   ^^   ^^^   o ", 5: "    o    o" },
  wall: { w: 12, 7: "    ####  B ", 6: "    ####", 5: "     oo" },
  tower: { w: 20, 7: "  B    ####     B   ", 6: "       ####", 5: "        T ", 4: "   o" },
  lookout: { w: 18, 7: "  B      T     B  ", 5: "    ===     ===", 4: "     o       o" },
  pair: { w: 28, 7: "   B      G    B     G    B ", 4: "       ===   o   ===", 3: "        o         o" },
  roof: { w: 22, 7: "  ^^^^^^^^^^^^^^^^^   ", 5: "  ===   ===   ===", 4: "   o     o     o" },
  bridge: { w: 24, ground: "####                ####", 6: "    ===          ===", 5: "       ==      == ", 4: "    o     ====    o", 3: "           oo" },
  check: { w: 7, 7: "   C   " },
  exit: { w: 12, 7: "  o o   E   " }
};
const LEVELS = [
  { name: "Moonlit Garden", sky: ["#14224a", "#3f5f9a", "#9ab0d0"], pieces: ["start", "gap", "yard", "check", "spikes", "ledges", "exit"] },
  { name: "Bamboo Path", sky: ["#0f2f38", "#2f6f66", "#a8cf9a"], pieces: ["start", "wall", "lookout", "pillars", "check", "yard", "roof", "exit"] },
  { name: "Harbour Roofs", sky: ["#1f1a4a", "#5a4a9a", "#e09aa0"], pieces: ["start", "ledges", "gap", "tower", "check", "bridge", "lookout", "spikes", "exit"] },
  { name: "The Warlord's Wall", sky: ["#2a1238", "#7a3058", "#f0a070"], pieces: ["start", "tower", "pillars", "yard", "check", "pair", "wall", "bridge", "exit"] },
  { name: "The Dragon Gate", sky: ["#0a0f24", "#2a2f5a", "#c0506a"], pieces: ["start", "pair", "roof", "tower", "check", "bridge", "ledges", "pillars", "check", "lookout", "wall", "yard", "exit"] }
];

let level, tiles, width, ninja, guards, coins, bushes, checks, gate, spawn, score, lives, taken, total, alarm, seconds, notice;

const kit = create({
  key: "shadow-ninja-save",
  title: "Shadow Ninja",
  intro: "Steal through five guarded places without being seen. Guards spot you inside their light, and hear you run up close. Hide in the bushes, or strike from behind.",
  how: [["← → / A D", "run"], ["↑ / W / Space", "jump, again in the air to double jump"], ["↓ / S (hold)", "sneak; in a bush you're invisible"], ["J / X", "strike a guard from behind"]],
  actions: { left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"], jump: ["ArrowUp", "KeyW", "Space"], sneak: ["ArrowDown", "KeyS"], strike: ["KeyJ", "KeyX"] },
  pad: { left: [["left", "◀"], ["right", "▶"]], right: [["sneak", "Hide"], ["strike", "Strike"], ["jump", "Jump"]] },
  levels: { count: 5, word: "Level", name: (i) => LEVELS[i].name },
  mood: { drone: [73.4], notes: [62, 0, 0, 65, 0, 69, 0, 67, 0, 0, 65, 0, 62, 0, 60, 0], beat: 0.3, wave: "triangle", volume: 0.035 },
  start, update, draw, hud
});

function start(i) {
  level = LEVELS[i];
  tiles = Array.from({ length: ROWS }, () => []);
  guards = [];
  coins = [];
  bushes = [];
  checks = [];
  let left = 0;
  level.pieces.forEach((name) => {
    const piece = PIECES[name];
    for (let row = 0; row < ROWS; row++) {
      const text = (row >= 8 ? piece.ground || "#".repeat(piece.w) : piece[row] || "").padEnd(piece.w);
      for (let col = 0; col < piece.w; col++) {
        const symbol = text[col];
        const x = (left + col + 0.5) * T;
        const y = (row + 1) * T; // the floor of this tile
        tiles[row].push("#=^".includes(symbol) ? symbol : " ");
        if (symbol === "P") spawn = { x, y };
        if (symbol === "E") gate = { x, y };
        if (symbol === "C") checks.push({ x, y, on: false });
        if (symbol === "B") bushes.push({ x, y });
        if (symbol === "o") coins.push({ x, y: y - T / 2 });
        if (symbol === "G" || symbol === "T") guards.push({ x, y, home: x, face: -1, still: symbol === "T", wait: 0, turn: 2.4, sees: 0, out: 0, step: 0 });
      }
    }
    left += piece.w;
  });
  width = left * T;
  total = coins.length;
  taken = 0;
  lives = 3;
  alarm = 0;
  seconds = 0;
  score = i * 500;
  notice = { text: level.name, time: 2.5 };
  ninja = { face: 1 };
  revive();
}

function revive() {
  Object.assign(ninja, { x: spawn.x, y: spawn.y, vx: 0, vy: 0, ground: true, jumps: 0, sneak: false, hidden: false, strike: 0, safe: 1.2, step: 0, coyote: 0, buffer: 0 });
  guards.forEach((guard) => { guard.sees = 0; });
}

function hud() {
  return [["Level", `${kit.level + 1}/5`], ["Lives", "🥷".repeat(lives) || "0"], ["Coins", `${taken}/${total}`], ["Score", score]];
}

const tile = (x, y) => {
  const col = Math.floor(x / T);
  const row = Math.floor(y / T);
  if (col < 0 || col >= tiles[0].length) return "#";
  if (row < 0 || row >= ROWS) return " ";
  return tiles[row][col];
};

function caught(title) {
  lives--;
  kit.shake(14);
  kit.audio.tone(760, { to: 170, length: 0.5, type: "square", volume: 0.09 });
  kit.burst(ninja.x, ninja.y - 24, { count: 26, colours: ["#cfd8f0", "#6b7aa8"], speed: 160 }); // smoke
  if (lives <= 0) {
    kit.end(false, { title: "Caught!", lines: [`${title} You collected ${taken} of ${total} coins in ${level.name}.`], score });
    return;
  }
  notice = { text: title, time: 1.6 };
  revive();
}

function moveNinja(dt) {
  const dir = Number(kit.down("right")) - Number(kit.down("left"));
  ninja.sneak = kit.down("sneak") && ninja.ground;
  const speed = ninja.sneak ? 78 : 205;
  ninja.vx += (dir * speed - ninja.vx) * Math.min(1, dt * (ninja.ground ? 18 : 9));
  if (dir) ninja.face = dir;
  ninja.step += Math.abs(ninja.vx) * dt * 0.065;

  ninja.coyote = ninja.ground ? 0.09 : ninja.coyote - dt;
  ninja.buffer = kit.hit("jump") ? 0.1 : ninja.buffer - dt;
  if (ninja.buffer > 0 && (ninja.coyote > 0 || ninja.jumps < 1)) {
    const air = ninja.coyote <= 0;
    if (air) ninja.jumps++;
    ninja.vy = -JUMP * (air ? 0.9 : 1);
    ninja.ground = false;
    ninja.coyote = 0;
    ninja.buffer = 0;
    kit.audio.tone(air ? 420 : 320, { to: air ? 760 : 520, length: 0.12, type: "sine", volume: 0.06 });
    kit.burst(ninja.x, ninja.y, { count: air ? 9 : 4, colours: ["#cfd8f0"], speed: 60, life: 0.3, size: 3 });
  }

  // Sideways, then up and down
  const half = 13;
  const x = ninja.x + ninja.vx * dt;
  const side = x + Math.sign(ninja.vx) * half;
  if ([4, 24, 42].some((h) => tile(side, ninja.y - h) === "#")) ninja.vx = 0; else ninja.x = x;
  const before = ninja.y;
  ninja.vy = Math.min(760, ninja.vy + GRAVITY * dt);
  let y = ninja.y + ninja.vy * dt;
  ninja.ground = false;
  if (ninja.vy >= 0) {
    const row = Math.floor(y / T);
    const under = [ninja.x - half + 2, ninja.x + half - 2].map((at) => tile(at, y));
    if (under.includes("#") || (under.includes("=") && before <= row * T + 1)) {
      y = row * T;
      ninja.vy = 0;
      ninja.ground = true;
      ninja.jumps = 0;
    }
  } else if ([ninja.x - half + 2, ninja.x + half - 2].some((at) => tile(at, y - 46) === "#")) {
    y = before;
    ninja.vy = 0;
  }
  ninja.y = y;
}

// How strongly a guard notices the ninja: 0 not at all, 1 at once
function noticeOf(guard) {
  if (guard.out || ninja.hidden || ninja.safe > 0) return 0;
  const dx = ninja.x - guard.x;
  const dy = ninja.y - 24 - (guard.y - 38);
  const distance = Math.hypot(dx, dy);
  const running = Math.abs(ninja.vx) > 110 && ninja.ground;
  if (running && distance < 85) return 0.8; // heard
  if (distance > 215 || Math.sign(dx) !== guard.face) return 0;
  if (Math.abs(Math.atan2(dy, Math.abs(dx))) > 0.36) return 0;
  for (let d = 15; d < distance; d += 15) if (tile(guard.x + dx * d / distance, guard.y - 38 + dy * d / distance) === "#") return 0;
  return (ninja.sneak ? 0.55 : 1) * (distance < 110 ? 2.4 : 1.25);
}

function moveGuard(guard, dt) {
  if (guard.out) { guard.out += dt; return; }
  const seen = noticeOf(guard);
  guard.sees = clamp(guard.sees + (seen > 0 ? seen : -0.7) * dt, 0, 1);
  if (seen > 0) {
    guard.face = Math.sign(ninja.x - guard.x) || guard.face;
    if (!guard.alerted) kit.audio.tone(880, { to: 990, length: 0.12, type: "square", volume: 0.05 });
    guard.alerted = true;
    if (guard.sees >= 1) caught("A guard saw you.");
    return;
  }
  guard.alerted = false;
  if (guard.sees > 0.15) return; // stands still while suspicious
  if (guard.still) {
    guard.turn -= dt;
    if (guard.turn <= 0) { guard.face *= -1; guard.turn = 2.3; }
    return;
  }
  if (guard.wait > 0) {
    guard.wait -= dt;
    if (guard.wait <= 0) guard.face *= -1;
    return;
  }
  const ahead = guard.x + guard.face * 58 * dt;
  const edge = ahead + guard.face * 16;
  if (tile(edge, guard.y - 10) !== " " || tile(edge, guard.y + 5) === " " || Math.abs(ahead - guard.home) > T * 4.5) guard.wait = 1.1;
  else { guard.x = ahead; guard.step += dt * 6; }
}

function strike() {
  ninja.strike = 0.28;
  kit.audio.noise({ length: 0.12, cutoff: 3200, type: "bandpass", volume: 0.2 });
  const guard = guards.find((one) => !one.out && Math.abs(one.y - ninja.y) < 50 && Math.abs(one.x - ninja.x) < 66 && Math.sign(one.x - ninja.x) === ninja.face);
  if (!guard) return;
  if (guard.face !== ninja.face && !ninja.hidden) { guard.sees = Math.max(guard.sees, 0.6); return; } // he sees it coming
  guard.out = 0.01;
  score += 100;
  kit.shake(5);
  kit.burst(guard.x, guard.y - 34, { count: 18, colours: ["#ffd98a", "#fff", "#7fb4ff"], speed: 170 });
  kit.audio.tone(240, { to: 90, length: 0.25, type: "square", volume: 0.09 });
}

function update(dt) {
  seconds += dt;
  notice.time -= dt;
  ninja.safe -= dt;
  ninja.strike -= dt;
  moveNinja(dt);
  ninja.hidden = ninja.sneak && bushes.some((bush) => Math.abs(bush.x - ninja.x) < 34 && Math.abs(bush.y - ninja.y) < 10);
  if (kit.hit("strike") && ninja.strike <= 0) strike();
  if (ninja.y > ROWS * T + 60) { caught("You fell."); return; }
  if ([-8, 8].some((dx) => tile(ninja.x + dx, ninja.y - 8) === "^")) { caught("Spikes!"); return; }
  for (const guard of guards) {
    const left = lives;
    moveGuard(guard, dt);
    if (lives !== left || kit.state !== "playing") return;
  }
  alarm = Math.max(0, ...guards.map((guard) => (guard.out ? 0 : guard.sees)));
  coins = coins.filter((coin) => {
    if (Math.hypot(coin.x - ninja.x, coin.y - (ninja.y - 24)) > 33) return true;
    taken++;
    score += 10;
    kit.audio.tone(990, { to: 1480, length: 0.11, volume: 0.055 });
    kit.burst(coin.x, coin.y, { count: 8, colours: ["#ffd23d", "#fff3b0"], speed: 90, life: 0.35, size: 3 });
    return false;
  });
  checks.forEach((check) => {
    if (check.on || Math.abs(check.x - ninja.x) > 28) return;
    check.on = true;
    spawn = { x: check.x, y: check.y };
    score += 25;
    notice = { text: "Checkpoint", time: 1.2 };
    kit.audio.tone(520, { to: 780, length: 0.25, type: "sine" });
  });
  if (Math.abs(gate.x - ninja.x) < 24 && Math.abs(gate.y - ninja.y) < 60) {
    const speed = Math.max(0, 200 - Math.floor(seconds) * 2);
    const clean = taken === total ? 150 : 0;
    score += speed + clean + lives * 50;
    const last = kit.level === LEVELS.length - 1;
    kit.end(true, { title: last ? "Legend of the shadows" : `${level.name} complete`, lines: [`Coins ${taken}/${total}${clean ? " (all of them: +150)" : ""}, lives left ${lives}, speed bonus ${speed}.`, last ? "The Dragon Gate closes behind you. Nobody ever knew you were there." : ""], score, last });
  }
}

/* ---------- Drawing ---------- */

function drawNinja(g) {
  const { ctx } = g;
  const { x, y, face } = ninja;
  const fast = Math.min(1, Math.abs(ninja.vx) / 120);
  const swing = Math.sin(ninja.step) * 10 * fast;
  const low = ninja.sneak ? 13 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  if (ninja.hidden) ctx.globalAlpha = 0.45;
  else if (ninja.safe > 0 && Math.floor(kit.time * 12) % 2) ctx.globalAlpha = 0.4;
  if (!ninja.ground && ninja.jumps) { ctx.translate(0, -24); ctx.rotate(kit.time * 16 % 6.28); ctx.translate(0, 24); }
  const dark = "#1c2138";
  if (ninja.ground) { g.line([-3, -20 + low, -3 - swing, -2], dark, 7); g.line([4, -20 + low, 4 + swing, -2], dark, 7); }
  else { g.line([-3, -20, -12, -9], dark, 7); g.line([4, -20, 13, -13, 5, -6], dark, 7); }
  g.box(-9, -36 + low, 18, 19, dark, 6);
  g.box(-9, -23 + low, 18, 4, "#e0463a");
  g.circle(1, -41 + low, 10, dark);
  g.box(-2, -45 + low, 13, 6, "#ffd9b0", 3);
  g.circle(6, -42 + low, 1.8, "#10131f");
  const flap = Math.sin(kit.time * 12) * 4;
  g.line([-8, -40 + low, -20 - fast * 6, -40 + low + flap, -30 - fast * 9, -36 + low - flap], "#e0463a", 5);
  if (ninja.strike > 0) {
    ctx.strokeStyle = "#ffffffcc";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(8, -28 + low, 36, -1.2, 1);
    ctx.stroke();
    g.line([6, -30 + low, 46, -34 + low], "#dfe8ff", 4);
  } else {
    g.line([5, -32 + low, 11 - swing * 0.5, -20 + low], dark, 6);
    g.line([-12, -46 + low, 4, -22 + low], "#8a94b8", 3);
  }
  ctx.restore();
}

function drawGuard(g, guard) {
  const { ctx } = g;
  const { x, y } = guard;
  if (guard.out) {
    ctx.save();
    ctx.globalAlpha = Math.max(0.35, 1 - guard.out * 0.3);
    g.box(x - 24, y - 14, 38, 13, "#8a3a3a", 6);
    g.circle(x + 20, y - 9, 8, "#e8b98a");
    g.text("z", x + 26 + Math.sin(kit.time * 2) * 3, y - 24, 15, "#fff");
    ctx.restore();
    return;
  }
  // The guard's light shows exactly where they can see
  const reach = 215;
  const light = ctx.createRadialGradient(x, y - 38, 10, x, y - 38, reach);
  const hot = guard.sees > 0.05;
  light.addColorStop(0, hot ? "#ff5a4aa0" : "#ffe9a080");
  light.addColorStop(1, hot ? "#ff5a4a10" : "#ffe9a008");
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.moveTo(x, y - 38);
  for (let i = -6; i <= 6; i++) {
    const angle = i * 0.06;
    let far = 12;
    while (far < reach && tile(x + guard.face * Math.cos(angle) * far, y - 38 + Math.sin(angle) * far) !== "#") far += 8;
    ctx.lineTo(x + guard.face * Math.cos(angle) * far, y - 38 + Math.sin(angle) * far);
  }
  ctx.fill();
  const swing = guard.wait > 0 || guard.still || hot ? 0 : Math.sin(guard.step) * 7;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(guard.face, 1);
  g.line([-4, -20, -4 - swing, -2], "#4a2f3a", 8);
  g.line([5, -20, 5 + swing, -2], "#4a2f3a", 8);
  g.box(-12, -42, 24, 25, "#b0413a", 6);
  g.box(-12, -31, 24, 4, "#ffd98a");
  g.circle(1, -49, 9, "#e8b98a");
  g.shape([-17, -52, 1, -67, 18, -52], "#c9a45a");
  g.circle(6, -49, 1.7, "#20131a");
  g.line([-14, -4, -14, -66], "#7a5a3c", 4);
  g.shape([-19, -64, -14, -80, -9, -64], "#cfd8e6");
  g.line([7, -36, 17, -34], "#b0413a", 6);
  g.circle(20, -32, 6, "#ffe27a");
  ctx.restore();
  if (guard.sees > 0) {
    g.bar(x - 20, y - 98, 40, 8, guard.sees, "#ff5a4a");
    g.text(guard.sees > 0.6 ? "!" : "?", x, y - 104, 22, guard.sees > 0.6 ? "#ff5a4a" : "#ffe27a");
  }
}

function draw(g, view) {
  const { ctx } = g;
  const cam = clamp(ninja.x + ninja.face * 40 - view.w / 2, 0, Math.max(0, width - view.w));
  draw.cam = draw.cam === undefined || Math.abs(draw.cam - cam) > 500 ? cam : draw.cam + (cam - draw.cam) * 0.12;
  const left = draw.cam;
  g.sky(view.w, view.h, ...level.sky);
  g.glow(view.w * 0.72, 95, 150, "#fff3cf66");
  g.circle(view.w * 0.72, 95, 44, "#fff3cf");
  // Hills, then pagodas and bamboo
  for (let i = -1; i < view.w / 260 + 2; i++) {
    const x = i * 260 - left * 0.15 % 260;
    g.shape([x - 60, 380, x + 110, 190 + (i & 1) * 30, x + 330, 380], `${level.sky[0]}66`);
  }
  const first = Math.floor(left * 0.4 / 210);
  for (let i = first - 1; i < first + view.w / 210 + 2; i++) {
    const x = i * 210 - left * 0.4;
    if (i % 3 === 0) {
      for (let k = 0; k < 3; k++) {
        const w = 120 - k * 28;
        g.box(x + 60 - w / 2, 300 - k * 52, w, 60, `${level.sky[0]}d0`);
        g.shape([x + 42 - w / 2, 304 - k * 52, x + 66 - w / 2, 282 - k * 52, x + 54 + w / 2, 282 - k * 52, x + 78 + w / 2, 304 - k * 52], level.sky[0]);
      }
      g.box(x + 52, 262, 16, 18, "#ffd98a99");
    } else {
      [0, 26, 58].forEach((dx, k) => {
        g.line([x + dx, 370, x + dx + 8, 130 + k * 24], `${level.sky[0]}b0`, 7);
        [180, 230, 290].forEach((y) => g.line([x + dx + 6, y + k * 9, x + dx + 32, y - 16 + k * 9], `${level.sky[0]}b0`, 4));
      });
    }
  }
  ctx.save();
  ctx.translate(-left, 0);
  for (let row = 0; row < ROWS; row++) {
    for (let col = Math.floor(left / T); col <= (left + view.w) / T && col < tiles[0].length; col++) {
      const kind = tiles[row][col];
      const x = col * T;
      const y = row * T;
      if (kind === "#") {
        const open = row === 0 || tiles[row - 1][col] !== "#";
        g.box(x, y, T + 0.6, T + 0.6, "#2b3358");
        if ((col + row) % 2) g.box(x + 6, y + 14, 26, 14, "#343d68", 4);
        if (open) { g.box(x, y, T + 0.6, 10, "#5fae7a"); g.box(x, y, T + 0.6, 4, "#93dca0"); }
      } else if (kind === "=") {
        g.box(x, y, T + 0.6, 12, "#a8623c");
        g.box(x, y, T + 0.6, 4, "#e09a5a");
      } else if (kind === "^") {
        for (let i = 0; i < 3; i++) g.shape([x + i * 15, y + T, x + i * 15 + 7.5, y + 17, x + i * 15 + 15, y + T], "#c3cde6");
      }
    }
  }
  checks.forEach(({ x, y, on }) => {
    g.box(x - 14, y - 12, 28, 12, "#8a94b8", 3);
    g.box(x - 6, y - 40, 12, 30, "#8a94b8");
    g.shape([x - 21, y - 58, x, y - 72, x + 21, y - 58], "#6b7596");
    g.box(x - 13, y - 58, 26, 20, on ? "#ffd23d" : "#3b4468", 3);
    if (on) g.glow(x, y - 48, 70, "#ffd23d66");
  });
  g.glow(gate.x, gate.y - 40, 100, "#ffd98a55");
  [-1, 1].forEach((side) => g.box(gate.x + side * 34 - 5, gate.y - 92, 10, 92, "#d9402f"));
  g.shape([gate.x - 58, gate.y - 92, gate.x - 50, gate.y - 108, gate.x + 50, gate.y - 108, gate.x + 58, gate.y - 92], "#8a2418");
  g.box(gate.x - 44, gate.y - 78, 88, 9, "#d9402f");
  g.text("EXIT", gate.x, gate.y - 114, 15, "#fff3cf");
  coins.forEach((coin, i) => {
    const w = Math.abs(Math.cos(kit.time * 3 + i)) * 9 + 2;
    g.oval(coin.x, coin.y, w, 11, "#ffd23d");
    g.oval(coin.x, coin.y, w * 0.5, 6, "#c98a1e");
  });
  guards.forEach((guard) => drawGuard(g, guard));
  drawNinja(g);
  bushes.forEach(({ x, y }) => {
    const move = ninja.hidden && Math.abs(x - ninja.x) < 34 ? Math.sin(kit.time * 9) * 1.5 : 0;
    [[-24, -12, 17], [24, -12, 17], [-10, -24, 19], [12, -23, 18], [0, -10, 20]].forEach(([dx, dy, r], i) => g.circle(x + dx + move, y + dy, r, i % 2 ? "#3f8f5ae0" : "#2f7a4ce0"));
    [[-14, -28], [8, -16], [20, -20]].forEach(([dx, dy]) => g.circle(x + dx + move, y + dy, 3, "#ff9ac0"));
  });
  kit.drawParticles();
  ctx.restore();
  if (alarm > 0) {
    ctx.globalAlpha = alarm * 0.55;
    ctx.strokeStyle = "#ff3b3b";
    ctx.lineWidth = 26;
    ctx.strokeRect(0, 0, view.w, view.h);
    ctx.globalAlpha = 1;
  }
  g.bar(view.w / 2 - 70, 12, 140, 11, clamp(ninja.x / gate.x, 0, 1), "#ffd98a");
  if (ninja.hidden) g.text("Hidden", view.w / 2, 46, 17, "#b9f3d6");
  if (notice.time > 0) g.text(notice.text, view.w / 2, 88, 30, "#fff3cf");
}

kit.ready();
