// Floor Is Lava: climb out of the volcano before the lava catches up.
const { create, clamp, random, pick } = ActionKit;
const WIDTH = 420;
const METRE = 20;
const SUMMIT = 400 * METRE;
const JUMP = 660;
const GRAVITY = 1500;
const RUN = 265;
const TILE_H = 16;

let hero, platforms, coins, rocks, lava, camera, highest, score, bonus, best, notice, nextRock, seconds;

const kit = create({
  key: "floor-is-lava-save",
  title: "Floor Is Lava",
  intro: "The volcano is waking up. Jump from ledge to ledge and reach the crater, 400 metres up. Touch the lava and you're toast.",
  how: [["← → / A D", "move"], ["↑ / W / Space", "jump, hold to jump higher"], ["Orange ledges", "crumble under you"], ["Green pads", "launch you"], ["Gems", "10 points each"]],
  height: 560,
  actions: { left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"], jump: ["ArrowUp", "KeyW", "Space"] },
  pad: { left: [["left", "◀"], ["right", "▶"]], right: [["jump", "▲ Jump"]] },
  mood: { notes: [52, 59, 64, 59, 55, 62, 67, 62, 50, 57, 62, 57, 47, 54, 59, 66], beat: 0.17, wave: "triangle", volume: 0.035 },
  start, update, draw, hud
});

// All heights are measured upwards from the start
function start() {
  hero = { x: WIDTH / 2, y: 20, vx: 0, vy: 0, on: null, coyote: 0, buffer: 0, stun: 0, face: 1, squash: 0, step: 0 };
  platforms = [{ x: WIDTH / 2, y: 20, w: WIDTH, kind: "solid", t: 0, fall: 0 }];
  coins = [];
  rocks = [];
  lava = -190;
  camera = -110;
  highest = 0;
  score = 0;
  bonus = 0;
  seconds = 0;
  best = kit.progress.best;
  nextRock = 5;
  notice = { text: "Go up!", time: 1.6 };
  while (platforms[platforms.length - 1].y < 900) addPlatform();
}

function hud() {
  return [["Height", `${Math.floor(highest / METRE)} m`], ["Score", score], ["Best", Math.max(best, score)]];
}

function addPlatform() {
  const last = platforms[platforms.length - 1];
  const hard = clamp(last.y / SUMMIT, 0, 1);
  const y = last.y + random(62, 80) + hard * 16;
  if (y > SUMMIT - 40) {
    if (last.kind !== "summit") platforms.push({ x: WIDTH / 2, y: last.y + 85, w: WIDTH, kind: "summit", t: 0, fall: 0 });
    return;
  }
  const w = random(96, 116) - hard * 38;
  const from = last.w > 300 ? WIDTH / 2 : last.x;
  let x = from + pick([-1, 1]) * random(55, 150);
  if (x < w / 2 + 6 || x > WIDTH - w / 2 - 6) x = from - (x - from);
  x = clamp(x, w / 2 + 6, WIDTH - w / 2 - 6);
  const roll = Math.random();
  const before = last.kind;
  let kind = "solid";
  if (y > 500 && roll < 0.16 + hard * 0.22) kind = "moving";
  else if (y > 900 && roll < 0.3 + hard * 0.4 && before !== "crumble") kind = "crumble";
  else if (roll > 0.94) kind = "spring";
  const platform = { x, y, w, kind, t: random(0, 6), home: x, range: random(28, 60) + hard * 20, speed: random(0.9, 1.3) + hard * 0.7, fall: 0 };
  platforms.push(platform);
  if (Math.random() < 0.42) coins.push({ x, y: y + 34, on: platform });
}

function update(dt) {
  seconds += dt;
  notice.time -= dt;
  hero.stun -= dt;
  hero.squash = Math.max(0, hero.squash - dt * 5);
  const hard = clamp(highest / SUMMIT, 0, 1);

  platforms.forEach((platform) => {
    platform.t += dt;
    platform.dx = 0;
    if (platform.kind === "moving") {
      const x = clamp(platform.home + Math.sin(platform.t * platform.speed) * platform.range, platform.w / 2, WIDTH - platform.w / 2);
      platform.dx = x - platform.x;
      platform.x = x;
    }
    if (platform.fall > 0) {
      platform.fall += dt;
      if (platform.fall > 0.6) platform.y -= (platform.fall - 0.6) * 900 * dt;
    }
  });

  const dir = hero.stun > 0 ? 0 : Number(kit.down("right")) - Number(kit.down("left"));
  hero.vx += (dir * RUN - hero.vx) * Math.min(1, dt * (hero.on ? 16 : 10));
  if (dir) hero.face = dir;
  if (hero.on) hero.x += hero.on.dx;
  hero.x = clamp(hero.x + hero.vx * dt, 13, WIDTH - 13);
  hero.step += Math.abs(hero.vx) * dt * 0.06;

  // Coyote time and jump buffering forgive presses that are a moment early or late
  hero.coyote = hero.on ? 0.09 : hero.coyote - dt;
  hero.buffer = kit.hit("jump") ? 0.12 : hero.buffer - dt;
  if (hero.buffer > 0 && hero.coyote > 0 && hero.stun <= 0) {
    hero.vy = JUMP;
    hero.on = null;
    hero.coyote = 0;
    hero.buffer = 0;
    hero.rising = true;
    kit.audio.tone(300, { to: 620, length: 0.14, type: "square", volume: 0.045 });
    kit.burst(hero.x, hero.y, { count: 6, colours: ["#ffd9a0", "#c98a6a"], speed: 70, life: 0.3, size: 3 });
  }
  if (hero.rising && !kit.down("jump") && hero.vy > 260) { hero.vy = 260; hero.rising = false; }

  const before = hero.y;
  if (hero.on && (Math.abs(hero.x - hero.on.x) > hero.on.w / 2 + 9 || hero.on.fall > 0.6)) hero.on = null;
  if (hero.on) { hero.y = hero.on.y; hero.vy = 0; } else {
    hero.vy = Math.max(-820, hero.vy - GRAVITY * dt);
    hero.y += hero.vy * dt;
    if (hero.vy <= 0) {
      const landed = platforms.find((platform) => before >= platform.y - 2 && hero.y <= platform.y && Math.abs(hero.x - platform.x) < platform.w / 2 + 9 && platform.fall <= 0.6);
      if (landed) land(landed);
    }
  }
  if (hero.y > highest) highest = hero.y;
  score = Math.floor(highest / METRE) + bonus;

  // The lava speeds up with height and never falls far behind
  const speed = 34 + hard * 44 + Math.min(14, seconds * 0.12);
  lava = Math.max(lava + speed * dt, highest - 520);
  camera += (Math.max(camera, hero.y - 230) - camera) * Math.min(1, dt * 5);

  nextRock -= dt;
  if (nextRock <= 0 && highest > 90 * METRE) {
    rocks.push({ x: clamp(hero.x + random(-120, 120), 20, WIDTH - 20), y: lava, vy: random(620, 760) + hard * 90, warn: 0.9 });
    nextRock = random(3.2, 5.5) - hard * 1.6;
  }
  rocks = rocks.filter((rock) => {
    if (rock.warn > 0) { rock.warn -= dt; rock.y = lava; return true; }
    rock.vy -= 620 * dt;
    rock.y += rock.vy * dt;
    if (Math.random() < 0.5) kit.burst(rock.x, -rock.y, { count: 1, colours: ["#ffb13d"], speed: 20, life: 0.4 });
    if (Math.hypot(rock.x - hero.x, rock.y - hero.y - 17) < 25 && hero.stun <= 0) {
      hero.stun = 0.35;
      hero.on = null;
      hero.vy = 240;
      hero.vx = Math.sign(hero.x - rock.x || 1) * 260;
      kit.shake(10);
      kit.audio.noise({ length: 0.2, cutoff: 900, volume: 0.25 });
      return false;
    }
    return rock.y > lava - 30;
  });

  coins = coins.filter((coin) => {
    if (coin.on.kind === "moving") coin.x = coin.on.x;
    if (Math.hypot(coin.x - hero.x, coin.y - hero.y - 18) > 27) return coin.y > lava;
    bonus += 10;
    kit.audio.tone(880, { to: 1320, length: 0.12, volume: 0.06 });
    kit.burst(coin.x, -coin.y, { count: 9, colours: ["#6bf0ff", "#fff"], speed: 100, life: 0.4, size: 3 });
    return false;
  });
  platforms = platforms.filter((platform) => platform.y > lava - 40);
  while (platforms[platforms.length - 1].y < camera + 900 && platforms[platforms.length - 1].kind !== "summit") addPlatform();

  if (hero.y < lava + 6) {
    kit.burst(hero.x, -lava, { count: 40, colours: ["#ff7a2d", "#ffd23d", "#fff"], speed: 260, up: 160, gravity: 500 });
    kit.audio.noise({ length: 0.8, cutoff: 1400, volume: 0.3 });
    kit.end(false, { title: "Toasted!", lines: [`You climbed ${Math.floor(highest / METRE)} of 400 metres in ${Math.floor(seconds)} seconds.`], score });
  }
}

function land(platform) {
  hero.y = platform.y;
  hero.squash = Math.min(1, -hero.vy / 600);
  hero.on = platform;
  hero.vy = 0;
  if (platform.kind === "spring") {
    hero.on = null;
    hero.rising = false;
    hero.vy = JUMP * 1.42;
    platform.t = 0;
    kit.audio.tone(240, { to: 1000, length: 0.3, type: "sine", volume: 0.09 });
  } else if (platform.kind === "crumble" && !platform.fall) {
    platform.fall = 0.001;
    kit.audio.noise({ length: 0.3, cutoff: 600, volume: 0.14 });
    kit.burst(platform.x, -platform.y, { count: 10, colours: ["#d98a4a", "#8a4a2c"], speed: 80, gravity: 300 });
  } else if (platform.kind === "summit") {
    const time = Math.max(0, 400 - Math.floor(seconds) * 2);
    score += 200 + time;
    kit.burst(hero.x, -hero.y - 40, { count: 80, colours: ["#ffd23d", "#6bf0ff", "#ff7a2d"], speed: 300 });
    kit.end(true, { title: "You made it out!", lines: [`400 metres in ${Math.floor(seconds)} seconds. Speed bonus: ${time}.`], score });
  }
}

/* ---------- Drawing ---------- */

function draw(g, view) {
  const { ctx } = g;
  const left = (view.w - WIDTH) / 2;
  const hard = clamp(camera / SUMMIT, 0, 1);
  g.sky(view.w, view.h, hard > 0.85 ? "#5a3f86" : "#2a0f24", hard > 0.85 ? "#d9708a" : "#571c30", "#a8381f");
  if (hard > 0.8) for (let i = 0; i < 24; i++) g.circle(i * 137 % view.w, i * 71 % 260, 1.6, "#ffe9d0");
  const screen = (y) => view.h - (y - camera);
  // Rock walls that scroll slower than the ledges
  [[0.3, "#3d1626", 62], [0.6, "#4f1d2a", 34]].forEach(([depth, colour, wide]) => {
    const shift = camera * depth;
    for (let i = Math.floor(shift / 90) - 1; i < (shift + view.h) / 90 + 1; i++) {
      const y = view.h - (i * 90 - shift);
      const n = (i * 61 % 37 + 37) % 37;
      g.shape([0, y, wide + n, y - 45, 0, y - 90], colour);
      g.shape([view.w, y + 40, view.w - wide - (n * 7 % 37), y - 5, view.w, y - 50], colour);
    }
  });
  ctx.save();
  ctx.translate(left, 0);
  const record = Math.floor(best);
  if (record > 20 && record * METRE < SUMMIT) {
    const y = screen(record * METRE);
    g.box(0, y, WIDTH, 2, "#ffe9a866");
    g.text("best score", WIDTH - 6, y - 5, 12, "#ffe9a8aa", "right");
  }
  platforms.forEach((platform) => {
    const x = platform.x - platform.w / 2 + (platform.fall > 0 && platform.fall < 0.6 ? Math.sin(kit.time * 70) * 2.5 : 0);
    const y = screen(platform.y);
    if (platform.kind === "summit") {
      g.box(-400, y, 1200, 300, "#7a5a8c");
      g.box(-400, y, 1200, 9, "#a8e06a");
      g.line([WIDTH / 2 + 70, y, WIDTH / 2 + 70, y - 80], "#fff", 5);
      const w = Math.sin(kit.time * 5) * 6;
      g.shape([WIDTH / 2 + 72, y - 80, WIDTH / 2 + 126, y - 66 + w, WIDTH / 2 + 72, y - 48], "#ffd23d");
      return;
    }
    const colours = { solid: ["#8a5a70", "#c98aa0"], moving: ["#3f7fae", "#8fd3ff"], crumble: ["#b8602c", "#ffab5a"], spring: ["#3f8f4a", "#9bf07a"] }[platform.kind];
    g.box(x, y, platform.w, TILE_H, colours[0], 7);
    g.box(x, y, platform.w, 6, colours[1], 4);
    if (platform.kind === "crumble") g.line([x + platform.w * 0.3, y + 3, x + platform.w * 0.42, y + 9, x + platform.w * 0.36, y + 15], "#6a3014", 2);
    if (platform.kind === "spring") { const lift = platform.t < 0.25 ? 12 : 4; g.box(platform.x - 17, y - lift, 34, 6, "#e6ffd0", 3); }
    if (platform.kind === "moving") [-1, 1].forEach((side) => g.shape([platform.x + side * 12, y + 8, platform.x + side * 6, y + 5, platform.x + side * 6, y + 12], "#fff"));
  });
  coins.forEach((coin) => {
    const y = screen(coin.y) + Math.sin(kit.time * 4 + coin.x) * 3;
    const w = Math.abs(Math.cos(kit.time * 3 + coin.x)) * 7 + 3;
    g.shape([coin.x, y - 11, coin.x + w, y, coin.x, y + 11, coin.x - w, y], "#4fd9ee");
    g.shape([coin.x, y - 11, coin.x + w, y, coin.x, y], "#c9faff");
  });
  rocks.forEach((rock) => {
    if (rock.warn > 0) { if (Math.floor(kit.time * 12) % 2) g.text("!", rock.x, Math.min(view.h - 26, screen(lava) - 14), 34, "#ffe27a"); return; }
    const y = screen(rock.y);
    g.glow(rock.x, y, 40, "#ff8a3d99");
    g.circle(rock.x, y, 13, "#ffb13d");
    g.circle(rock.x, y, 8, "#7a2a14");
  });

  // The climber
  const y = screen(hero.y);
  const flat = hero.squash * 0.28;
  const tall = hero.on ? 1 - flat : 1 + clamp(Math.abs(hero.vy) / 4200, 0, 0.16);
  ctx.save();
  ctx.translate(hero.x, y);
  ctx.scale(hero.face * (1 + flat), tall);
  const swing = hero.on ? Math.sin(hero.step) * 7 * Math.min(1, Math.abs(hero.vx) / 80) : 5;
  g.line([-4, -12, -4 - swing, -2], "#26506b", 6);
  g.line([5, -12, 5 + swing, -2], "#26506b", 6);
  g.box(-11, -30, 22, 20, hero.stun > 0 ? "#fff" : "#29b6a8", 8);
  g.line([-9, -25, -15, hero.on ? -16 : -34], "#29b6a8", 5);
  g.line([9, -25, 15, hero.on ? -16 : -34], "#29b6a8", 5);
  g.circle(1, -38, 11, "#ffd2a8");
  g.shape([-11, -40, -7, -52, 0, -47, 6, -53, 12, -42, 10, -39], "#ffe14a");
  g.circle(5, -38, 2, "#2a0f24");
  g.oval(6, -32, 3, hero.vy < -300 ? 3.5 : 1.3, "#a83a2c");
  ctx.restore();
  ctx.save();
  ctx.translate(0, view.h + camera);
  kit.drawParticles();
  ctx.restore();
  ctx.restore();

  // Lava
  const level = screen(lava);
  if (level < view.h + 30) {
    const heat = ctx.createLinearGradient(0, level - 130, 0, level);
    heat.addColorStop(0, "#ff7a2d00");
    heat.addColorStop(1, "#ff7a2d88");
    ctx.fillStyle = heat;
    ctx.fillRect(0, level - 130, view.w, 130);
    [["#ff5a1f", 0, 9], ["#ff9a2d", 11, 7], ["#ffd23d", 24, 5]].forEach(([colour, down, size], n) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(0, view.h + 40);
      for (let x = 0; x <= view.w + 14; x += 14) ctx.lineTo(x, level + down + Math.sin(x * 0.03 + kit.time * (2 + n * 0.7) + n * 2) * size);
      ctx.lineTo(view.w, view.h + 40);
      ctx.fill();
    });
  }
  const gap = hero.y - lava;
  if (gap < 130 && Math.floor(kit.time * 6) % 2) g.text("HOT!", view.w / 2, 90, 30, "#ffe27a");
  g.box(view.w - 15, 20, 7, view.h - 120, "#00000055", 4);
  g.circle(view.w - 11.5, 20 + (view.h - 120) * (1 - clamp(hero.y / SUMMIT, 0, 1)), 7, "#29b6a8");
  g.box(view.w - 15, 20 + (view.h - 120) * (1 - clamp(lava / SUMMIT, 0, 1)), 7, 5, "#ff5a1f");
  if (notice.time > 0) g.text(notice.text, view.w / 2, 150, 40, "#ffe27a");
}

kit.ready();
