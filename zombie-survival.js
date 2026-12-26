// Zombie Survival: eight waves, one bullet at a time.
const { create, clamp, random, pick } = ActionKit;
const WORLD = { w: 1500, h: 1000 };
const LAST_WAVE = 8;
const TYPES = {
  walker: { r: 17, speed: 62, health: 3, damage: 9, points: 10, skin: "#8fbf5a", shirt: "#5a6f8a" },
  runner: { r: 14, speed: 128, health: 2, damage: 7, points: 20, skin: "#c7d95a", shirt: "#a8503f" },
  brute: { r: 27, speed: 46, health: 13, damage: 20, points: 60, skin: "#6f9f58", shirt: "#4a3a5f" },
  king: { r: 42, speed: 70, health: 90, damage: 28, points: 500, skin: "#7fb04a", shirt: "#7a2440" }
};
const SUPPLIES = {
  ammo: { colour: "#ffd766", mark: "▮" },
  health: { colour: "#ff6b7a", mark: "✚" },
  rapid: { colour: "#6bd5ff", mark: "⚡" },
  spread: { colour: "#d98cff", mark: "✹" }
};
const BLOCKS = [[260, 200, 130, 60], [620, 130, 60, 150], [1050, 210, 150, 60], [180, 620, 60, 160], [520, 480, 120, 70], [880, 520, 70, 120], [1180, 640, 140, 60], [640, 800, 150, 60], [1290, 400, 60, 110]];

let hero, zombies, bullets, supplies, wave, toSpawn, spawnIn, rest, score, kills, seconds, nextSupply, notice, flash;

const kit = create({
  key: "zombie-survival-save",
  title: "Zombie Survival",
  intro: "The town has fallen. Hold out for eight waves, keep an eye on your ammo, and grab the supplies before they're gone.",
  how: [["WASD / Arrows", "move"], ["Mouse", "aim, click to shoot"], ["Space", "shoot at the nearest zombie"], ["R", "reload"], ["▮ ✚ ⚡ ✹", "ammo, health, rapid fire, triple shot"]],
  height: 560,
  actions: { up: ["ArrowUp", "KeyW"], left: ["ArrowLeft", "KeyA"], down: ["ArrowDown", "KeyS"], right: ["ArrowRight", "KeyD"], fire: ["Space"], reload: ["KeyR"] },
  pad: { cross: true, left: [["up", "▲"], ["left", "◀"], ["down", "▼"], ["right", "▶"]], right: [["reload", "Reload"], ["fire", "FIRE"]] },
  mood: { drone: [55], notes: [45, 0, 45, 48, 45, 0, 43, 0, 45, 0, 45, 50, 48, 0, 43, 41], beat: 0.24, wave: "sawtooth", volume: 0.03 },
  start, update, draw, hud
});

function start() {
  hero = { x: WORLD.w / 2, y: 660, r: 16, health: 100, mag: 12, ammo: 72, reload: 0, cool: 0, aim: -1.5, rapid: 0, spread: 0, hurt: 0, step: 0 };
  zombies = [];
  bullets = [];
  supplies = [];
  wave = 0;
  score = 0;
  kills = 0;
  seconds = 0;
  nextSupply = 9;
  flash = 0;
  notice = { text: "", time: 0 };
  toSpawn = [];
  rest = 1.5;
}

function hud() {
  return [["Wave", `${Math.max(1, wave)}/${LAST_WAVE}`], ["Health", Math.ceil(hero.health)], ["Ammo", hero.reload > 0 ? "Reloading" : `${hero.mag} / ${hero.ammo}`], ["Time", `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`], ["Score", score]];
}

function nextWave() {
  wave++;
  toSpawn = [];
  for (let i = 0; i < 4 + wave * 3; i++) {
    const roll = Math.random();
    toSpawn.push(wave >= 4 && roll < 0.05 + wave * 0.012 ? "brute" : wave >= 2 && roll < 0.2 + wave * 0.035 ? "runner" : "walker");
  }
  if (wave === LAST_WAVE) toSpawn.push("king");
  spawnIn = 0.5;
  notice = { text: wave === LAST_WAVE ? "Final wave: the Zombie King" : `Wave ${wave}`, time: 2.4 };
  [0, 0.18].forEach((delay) => kit.audio.tone(170, { to: 90, length: 0.5, type: "sawtooth", volume: 0.12, delay }));
  // Every wave starts with a supply drop, so running dry is never the end
  if (wave > 1) dropSupply("ammo");
  if (wave > 2) dropSupply(pick(["health", "rapid", "spread"]));
}

const inBlock = (x, y, r) => BLOCKS.some(([bx, by, w, h]) => x > bx - r && x < bx + w + r && y > by - r && y < by + h + r);

function dropSupply(kind, x, y) {
  let tries = 0;
  while (x === undefined || (inBlock(x, y, 22) && tries++ < 50)) {
    x = clamp(hero.x + random(-420, 420), 50, WORLD.w - 50);
    y = clamp(hero.y + random(-300, 300), 50, WORLD.h - 50);
  }
  supplies.push({ kind, x, y, left: 22 });
}

function spawnZombie(kind) {
  const type = TYPES[kind];
  // From a map edge that is out of sight
  let x;
  let y;
  let tries = 0;
  do {
    const side = Math.floor(random(0, 4));
    x = side < 2 ? random(40, WORLD.w - 40) : side === 2 ? 30 : WORLD.w - 30;
    y = side < 2 ? (side ? 30 : WORLD.h - 30) : random(40, WORLD.h - 40);
  } while (Math.hypot(x - hero.x, y - hero.y) < 380 && tries++ < 30);
  zombies.push({ kind, x, y, ...type, health: Math.ceil(type.health * (1 + wave * 0.05)), full: Math.ceil(type.health * (1 + wave * 0.05)), speed: type.speed * random(0.85, 1.15) * (1 + wave * 0.035), bite: 0, hurt: 0, turn: Math.random() < 0.5 ? 1 : -1, phase: random(0, 6) });
}

// Moves a round body and keeps it out of the walls and crates
function move(body, dx, dy) {
  body.x = clamp(body.x + dx, body.r + 14, WORLD.w - body.r - 14);
  body.y = clamp(body.y + dy, body.r + 14, WORLD.h - body.r - 14);
  let touched = false;
  BLOCKS.forEach(([x, y, w, h]) => {
    const nx = clamp(body.x, x, x + w);
    const ny = clamp(body.y, y, y + h);
    let gx = body.x - nx;
    let gy = body.y - ny;
    const distance = Math.hypot(gx, gy);
    if (distance >= body.r) return;
    touched = true;
    if (!distance) { body.x = x - body.r; return; }
    gx /= distance;
    gy /= distance;
    body.x = nx + gx * body.r;
    body.y = ny + gy * body.r;
  });
  return touched;
}

function clear(ax, ay, bx, by) {
  const distance = Math.hypot(bx - ax, by - ay);
  for (let d = 15; d < distance; d += 15) if (inBlock(ax + (bx - ax) * d / distance, ay + (by - ay) * d / distance, 0)) return false;
  return true;
}

function reload() {
  if (hero.reload > 0 || hero.mag === 12) return;
  if (!hero.ammo) { notice = { text: "Out of ammo! Find a crate", time: 1.4 }; return; }
  hero.reload = 1.15;
  kit.audio.noise({ length: 0.08, cutoff: 2600, volume: 0.15 });
  kit.audio.noise({ length: 0.08, cutoff: 1800, volume: 0.18, delay: 0.7 });
}

function shoot() {
  if (hero.cool > 0 || hero.reload > 0) return;
  if (!hero.mag) { hero.cool = 0.25; kit.audio.tone(900, { length: 0.04, type: "square", volume: 0.05 }); reload(); return; }
  hero.mag--;
  hero.cool = hero.rapid > 0 ? 0.1 : 0.23;
  flash = 0.05;
  (hero.spread > 0 ? [-0.17, 0, 0.17] : [0]).forEach((turn) => {
    const angle = hero.aim + turn + random(-0.025, 0.025);
    bullets.push({ x: hero.x + Math.cos(angle) * 26, y: hero.y + Math.sin(angle) * 26, vx: Math.cos(angle) * 820, vy: Math.sin(angle) * 820, life: 0.75 });
  });
  kit.shake(3);
  kit.audio.noise({ length: 0.13, cutoff: 1700, volume: 0.22 });
  if (!hero.mag) reload();
}

function killZombie(zombie) {
  zombies.splice(zombies.indexOf(zombie), 1);
  kills++;
  score += zombie.points;
  kit.burst(zombie.x, zombie.y, { count: zombie.kind === "king" ? 70 : 18, colours: ["#9be05a", "#5f8f3a", "#d6f29a"], speed: 190, size: 5 });
  kit.audio.tone(200, { to: 70, length: 0.25, type: "square", volume: 0.07 });
  if (Math.random() < 0.13) dropSupply(pick(["ammo", "ammo", "health", "rapid", "spread"]), zombie.x, zombie.y);
}

function update(dt) {
  seconds += dt;
  notice.time -= dt;
  flash -= dt;
  hero.hurt -= dt;
  hero.cool -= dt;
  hero.rapid -= dt;
  hero.spread -= dt;

  const dx = Number(kit.down("right")) - Number(kit.down("left"));
  const dy = Number(kit.down("down")) - Number(kit.down("up"));
  if (dx || dy) {
    const length = Math.hypot(dx, dy);
    move(hero, dx / length * 195 * dt, dy / length * 195 * dt);
    hero.step += dt * 11;
    if (!kit.pointer.used) hero.aim = Math.atan2(dy, dx);
  }
  const cam = cameraAt();
  if (kit.pointer.used || kit.pointer.down) hero.aim = Math.atan2(kit.pointer.y + cam.y - hero.y, kit.pointer.x + cam.x - hero.x);
  if (kit.down("fire")) {
    let best = null;
    let reach = 520;
    zombies.forEach((zombie) => {
      const distance = Math.hypot(zombie.x - hero.x, zombie.y - hero.y);
      if (distance < reach && clear(hero.x, hero.y, zombie.x, zombie.y)) { reach = distance; best = zombie; }
    });
    if (best) hero.aim = Math.atan2(best.y - hero.y, best.x - hero.x);
  }
  if (kit.down("fire") || kit.pointer.down) shoot();
  if (kit.hit("reload")) reload();
  if (hero.reload > 0 && (hero.reload -= dt) <= 0) {
    const load = Math.min(12 - hero.mag, hero.ammo);
    hero.mag += load;
    hero.ammo -= load;
  }

  // Waves
  if (!toSpawn.length && !zombies.length) {
    if (wave === LAST_WAVE) {
      score += Math.ceil(hero.health) * 5 + (hero.ammo + hero.mag) * 2;
      kit.end(true, { title: "Rescue is here!", lines: [`You held the town for ${Math.floor(seconds / 60)} min ${Math.floor(seconds % 60)} s and stopped ${kills} zombies.`], score });
      return;
    }
    rest -= dt;
    if (rest <= 0) {
      if (wave) score += 50 * wave;
      rest = 3;
      nextWave();
    }
  }
  spawnIn -= dt;
  if (toSpawn.length && spawnIn <= 0 && zombies.length < 26) {
    spawnZombie(toSpawn.pop());
    spawnIn = Math.max(0.35, 1.25 - wave * 0.1);
  }
  // Running dry is never the end: a crate lands nearby
  if (hero.mag + hero.ammo < 8 && !supplies.some((supply) => supply.kind === "ammo")) dropSupply("ammo");
  nextSupply -= dt;
  if (nextSupply <= 0) {
    dropSupply(hero.ammo < 24 ? "ammo" : pick(["ammo", "health", "rapid", "spread"]));
    nextSupply = random(10, 14);
  }

  bullets = bullets.filter((bullet) => {
    bullet.life -= dt;
    // Two short steps, so a bullet can't jump over a thin target
    for (let i = 0; i < 2; i++) {
      bullet.x += bullet.vx * dt / 2;
      bullet.y += bullet.vy * dt / 2;
      if (inBlock(bullet.x, bullet.y, 0)) { kit.burst(bullet.x, bullet.y, { count: 4, colours: ["#ffd766"], speed: 80, life: 0.25, size: 2 }); return false; }
      const zombie = zombies.find((one) => Math.hypot(one.x - bullet.x, one.y - bullet.y) < one.r + 4);
      if (zombie) {
        zombie.health--;
        zombie.hurt = 0.12;
        const push = 90 / zombie.r;
        move(zombie, bullet.vx / 820 * push, bullet.vy / 820 * push);
        kit.burst(bullet.x, bullet.y, { count: 5, colours: ["#9be05a", "#d6f29a"], speed: 110, life: 0.3, size: 3 });
        if (zombie.health <= 0) killZombie(zombie);
        return false;
      }
    }
    return bullet.life > 0;
  });

  for (const zombie of zombies) {
    zombie.bite -= dt;
    zombie.hurt -= dt;
    zombie.phase += dt * zombie.speed * 0.1;
    const angle = Math.atan2(hero.y - zombie.y, hero.x - zombie.x);
    const distance = Math.hypot(hero.x - zombie.x, hero.y - zombie.y);
    zombie.face = angle;
    let pushX = 0;
    let pushY = 0;
    zombies.forEach((other) => {
      if (other === zombie) return;
      const gap = Math.hypot(zombie.x - other.x, zombie.y - other.y) || 1;
      if (gap < zombie.r + other.r) { pushX += (zombie.x - other.x) / gap; pushY += (zombie.y - other.y) / gap; }
    });
    if (distance > zombie.r + hero.r - 2) {
      const charge = zombie.kind === "king" && Math.sin(seconds * 1.1) > 0.55 ? 2.3 : 1;
      const step = zombie.speed * charge * dt;
      // When a crate is in the way, walk along it until the hero is in sight again
      if (zombie.around > 0) zombie.around -= dt;
      const heading = zombie.around > 0 ? angle + zombie.turn * 1.45 : angle;
      const touched = move(zombie, Math.cos(heading) * step + pushX * 40 * dt, Math.sin(heading) * step + pushY * 40 * dt);
      if (touched && !clear(zombie.x, zombie.y, hero.x, hero.y)) zombie.around = 0.7;
    } else if (zombie.bite <= 0) {
      zombie.bite = 0.85;
      hero.health -= zombie.damage;
      hero.hurt = 0.35;
      kit.shake(11);
      kit.audio.noise({ length: 0.2, cutoff: 500, volume: 0.3 });
      kit.burst(hero.x, hero.y, { count: 10, colours: ["#ff6b7a", "#c02a3a"], speed: 130 });
      if (hero.health <= 0) {
        hero.health = 0;
        kit.end(false, { title: "You were overrun", lines: [`Wave ${wave}, ${kills} zombies stopped, survived ${Math.floor(seconds / 60)} min ${Math.floor(seconds % 60)} s.`], score });
        return;
      }
    }
  }

  supplies = supplies.filter((supply) => {
    supply.left -= dt;
    if (Math.hypot(supply.x - hero.x, supply.y - hero.y) > 36) return supply.left > 0;
    if (supply.kind === "ammo") hero.ammo += 36;
    if (supply.kind === "health") hero.health = Math.min(100, hero.health + 35);
    if (supply.kind === "rapid") hero.rapid = 9;
    if (supply.kind === "spread") hero.spread = 9;
    score += 5;
    notice = { text: { ammo: "+36 ammo", health: "+35 health", rapid: "Rapid fire!", spread: "Triple shot!" }[supply.kind], time: 1.2 };
    kit.audio.tone(520, { to: 1040, length: 0.22 });
    kit.burst(supply.x, supply.y, { colours: [SUPPLIES[supply.kind].colour, "#fff"], count: 14 });
    return false;
  });
}

/* ---------- Drawing ---------- */

function cameraAt() {
  const { w, h } = kit.view;
  return { x: clamp(hero.x - w / 2, 0, WORLD.w - w), y: clamp(hero.y - h / 2, 0, WORLD.h - h) };
}

function drawBody(g, body, { skin, shirt, hair }, armed) {
  const { ctx } = g;
  const { r } = body;
  const angle = armed ? body.aim : body.face || 0;
  const sway = Math.sin(armed ? body.step : body.phase) * r * 0.35;
  ctx.save();
  ctx.translate(body.x, body.y);
  g.oval(2, 5, r * 1.15, r * 1.05, "#00000044");
  ctx.rotate(angle);
  g.oval(sway, -r * 0.5, r * 0.5, r * 0.32, "#2b2f3a");
  g.oval(-sway, r * 0.5, r * 0.5, r * 0.32, "#2b2f3a");
  if (armed) {
    g.box(r * 0.5, -3, r * 1.5, 7, "#3a3f4a", 2);
    g.box(r * 1.2, -4.5, r * 0.5, 10, "#23262e", 2);
  }
  const reach = armed ? r * 0.95 : r * 1.25;
  [-1, 1].forEach((side) => {
    g.line([0, side * r * 0.75, reach * 0.6, side * r * (armed ? 0.45 : 0.75), reach, side * r * (armed ? 0.12 : 0.55) + (armed ? 0 : sway * 0.4)], armed ? shirt : skin, r * 0.38);
  });
  g.oval(0, 0, r * 0.68, r, body.hurt > 0 ? "#fff" : shirt);
  g.circle(r * 0.08, 0, r * 0.58, body.hurt > 0 ? "#fff" : skin);
  if (hair) g.oval(-r * 0.12, 0, r * 0.5, r * 0.55, hair);
  else [-1, 1].forEach((side) => g.circle(r * 0.42, side * r * 0.24, r * 0.12, body.kind === "king" ? "#ff3b3b" : "#fdfbe0"));
  if (body.kind === "king") for (let i = -2; i <= 2; i++) g.shape([-r * 0.2, i * 9 - 5, -r * 0.2, i * 9 + 5, -r * 0.65, i * 11], "#ffd23d");
  ctx.restore();
}

function draw(g, view) {
  const { ctx } = g;
  const cam = cameraAt();
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  g.box(0, 0, WORLD.w, WORLD.h, "#7a9a55");
  for (let i = 0; i < 90; i++) {
    const x = i * 269 % WORLD.w;
    const y = i * 173 % WORLD.h;
    g.oval(x, y, 30 + i % 4 * 9, 16 + i % 3 * 5, i % 2 ? "#86a860" : "#6e8d4c");
  }
  g.box(0, 340, WORLD.w, 92, "#6b6a66");
  g.box(760, 0, 92, WORLD.h, "#6b6a66");
  for (let x = 20; x < WORLD.w; x += 70) if (x < 740 || x > 850) g.box(x, 383, 36, 6, "#e9d987");
  for (let y = 20; y < WORLD.h; y += 70) if (y < 330 || y > 430) g.box(803, y, 6, 36, "#e9d987");
  g.line([7, 7, WORLD.w - 7, 7, WORLD.w - 7, WORLD.h - 7, 7, WORLD.h - 7, 7, 7], "#7a4a2c", 14);
  BLOCKS.forEach(([x, y, w, h], i) => {
    g.box(x + 6, y + 9, w, h, "#00000038", 6);
    if (i % 3 === 0) {
      const colour = ["#d9573f", "#3f8fc4", "#e0a52f"][i / 3 % 3];
      g.box(x, y, w, h, colour, 14);
      const wide = w > h;
      g.box(x + (wide ? w * 0.24 : 7), y + (wide ? 7 : h * 0.24), wide ? w * 0.5 : w - 14, wide ? h - 14 : h * 0.5, "#2c3f4f", 7);
      g.box(x + (wide ? w * 0.34 : 10), y + (wide ? 10 : h * 0.34), wide ? w * 0.3 : w - 20, wide ? h - 20 : h * 0.3, colour, 5);
    } else {
      const wide = w > h;
      const count = Math.max(1, Math.round(Math.max(w, h) / 58));
      for (let n = 0; n < count; n++) {
        const size = Math.max(w, h) / count;
        const bx = wide ? x + n * size : x;
        const by = wide ? y : y + n * size;
        const bw = wide ? size - 3 : w;
        const bh = wide ? h : size - 3;
        g.box(bx, by, bw, bh, "#b97f42", 4);
        g.box(bx + 6, by + 6, bw - 12, bh - 12, "#d39a58", 3);
        g.line([bx + 9, by + 9, bx + bw - 9, by + bh - 9], "#b97f42", 6);
      }
    }
  });
  supplies.forEach((supply) => {
    if (supply.left < 5 && Math.floor(supply.left * 5) % 2) return;
    const { colour, mark } = SUPPLIES[supply.kind];
    const y = supply.y + Math.sin(kit.time * 4 + supply.x) * 3;
    g.glow(supply.x, y, 40, `${colour}77`);
    g.box(supply.x - 15, y - 15, 30, 30, "#2b2f22", 8);
    g.text(mark, supply.x, y + 8, 20, colour);
  });
  zombies.forEach((zombie) => {
    drawBody(g, zombie, zombie);
    if (zombie.health < zombie.full) g.bar(zombie.x - zombie.r, zombie.y - zombie.r - 14, zombie.r * 2, 6, zombie.health / zombie.full, "#ff6b5a");
  });
  drawBody(g, hero, { skin: "#f3c79c", shirt: "#e8622f", hair: "#5a3320" }, true);
  if (flash > 0) g.glow(hero.x + Math.cos(hero.aim) * 34, hero.y + Math.sin(hero.aim) * 34, 36, "#ffe27a");
  bullets.forEach((bullet) => g.line([bullet.x, bullet.y, bullet.x - bullet.vx * 0.02, bullet.y - bullet.vy * 0.02], "#fff3a6", 4));
  if (hero.reload > 0) g.bar(hero.x - 22, hero.y - 36, 44, 8, 1 - hero.reload / 1.15, "#ffd766");
  kit.drawParticles();
  ctx.restore();

  // Arrows point to zombies that are off the screen
  zombies.forEach((zombie) => {
    const x = zombie.x - cam.x;
    const y = zombie.y - cam.y;
    if (x > -10 && x < view.w + 10 && y > -10 && y < view.h + 10) return;
    g.circle(clamp(x, 12, view.w - 12), clamp(y, 12, view.h - 12), 6, "#d9382fcc");
  });
  if (hero.hurt > 0) { ctx.globalAlpha = hero.hurt; g.box(0, 0, view.w, view.h, "#d92a2a"); ctx.globalAlpha = 1; }
  g.bar(14, 14, Math.min(230, view.w * 0.42), 20, hero.health / 100, hero.health > 35 ? "#7fe05a" : "#ff5a4a");
  g.text("Health", 26, 29, 13, "#15200c", "left");
  for (let i = 0; i < 12; i++) g.box(view.w - 18 - i * 10, 14, 6, 19, i < hero.mag ? "#ffd766" : "#00000055", 2);
  [["rapid", "⚡"], ["spread", "✹"]].forEach(([kind, mark], i) => {
    if (hero[kind] > 0) { g.text(mark, 24, 62 + i * 24, 18, SUPPLIES[kind].colour); g.bar(40, 50 + i * 24, 80, 10, hero[kind] / 9, SUPPLIES[kind].colour); }
  });
  if (notice.time > 0) {
    ctx.globalAlpha = Math.min(1, notice.time * 2);
    ctx.strokeStyle = "#2a1c10";
    ctx.lineWidth = 7;
    ctx.lineJoin = "round";
    ctx.textAlign = "center";
    const size = Math.min(38, view.w / notice.text.length * 1.5);
    ctx.font = `bold ${size}px 'Trebuchet MS', Arial, sans-serif`;
    ctx.strokeText(notice.text, view.w / 2, 110);
    g.text(notice.text, view.w / 2, 110, size, "#fff3a6");
    ctx.globalAlpha = 1;
  }
}

kit.ready();
