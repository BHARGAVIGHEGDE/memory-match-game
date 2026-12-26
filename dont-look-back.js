// Don't Look Back: run from the thing behind you. Fear grows until you look, but looking makes it faster.
const { create, clamp, random, pick } = ActionKit;
const GROUND = 350;
const METRE = 20;
const STAGE_METRES = 380;
const PLAYER_X = 0.36; // where the runner stands, as a share of the screen width
const JUMP = 560;
const GRAVITY = 1550;
const STAND = 62;
const CROUCH = 32;

const STAGES = [
  { name: "Whispering Woods", sky: ["#0d1f2b", "#28474c", "#4d6a5b"], far: "#17303a", near: "#0f2229", ground: "#1a2a22", kinds: ["log", "log", "branch"] },
  { name: "The Old Graveyard", sky: ["#171433", "#3b3260", "#7a5a7c"], far: "#2a2450", near: "#1b1738", ground: "#262336", kinds: ["grave", "log", "branch", "pit"] },
  { name: "Drowned Marsh", sky: ["#0d2424", "#1f4a42", "#5e7a4c"], far: "#17382f", near: "#0f2622", ground: "#1e2f20", kinds: ["mud", "log", "crows", "branch", "pit"] },
  { name: "The Dead Tunnel", sky: ["#0a0a10", "#1b1720", "#2c2229"], far: "#1c171f", near: "#121016", ground: "#2a2428", kinds: ["beam", "pit", "grave", "crows", "mud"] },
  { name: "The Last Bridge", sky: ["#2a1030", "#8a2f3f", "#f0904d"], far: "#4a1d3a", near: "#30122a", ground: "#3d2330", kinds: ["pit", "pit", "beam", "log", "crows"] }
];
// What you have to do for each obstacle: jump over it or crouch under it
const KINDS = {
  log: { act: "jump", w: 46, top: 32 },
  grave: { act: "jump", w: 32, top: 44 },
  pit: { act: "jump", w: 92, top: 0 },
  mud: { act: "jump", w: 104, top: 3 },
  branch: { act: "crouch", w: 64, low: 42 },
  beam: { act: "crouch", w: 90, low: 42 },
  crows: { act: "crouch", w: 48, low: 43 }
};

let stage, metres, runner, gap, fear, rage, obstacles, nextIn, score, looks, look, beat, scroll, notice;

const kit = create({
  key: "dont-look-back-save",
  title: "Don't Look Back",
  intro: "Something is following you. Your fear grows until you check behind you, but every look makes the creature faster. Reach the far side of the bridge before dawn.",
  how: [["↑ / W / Space", "jump"], ["↓ / S", "crouch"], ["→ / D", "sprint (tiring)"], ["← / A", "slow down"], ["Q / L (hold)", "look back: calms fear, feeds the creature"]],
  actions: { jump: ["ArrowUp", "KeyW", "Space"], crouch: ["ArrowDown", "KeyS"], fast: ["ArrowRight", "KeyD"], slow: ["ArrowLeft", "KeyA"], look: ["KeyQ", "KeyL"] },
  pad: { left: [["look", "👁 Look"], ["slow", "◀"], ["fast", "▶"]], right: [["crouch", "▼ Duck"], ["jump", "▲ Jump"]] },
  levels: { count: 5, word: "Stage", name: (i) => STAGES[i].name },
  mood: { drone: [46, 49], wind: 0.1, notes: [0, 0, 0, 0, 63, 0, 0, 62, 0, 0, 0, 0], beat: 0.6, wave: "sine", volume: 0.03 },
  start, update, draw, hud
});

function start(level) {
  stage = level;
  metres = level * STAGE_METRES;
  runner = { y: 0, vy: 0, crouch: false, stumble: 0, stamina: 1, stride: 0, ground: true, speed: 0 };
  gap = 30;       // metres between you and the creature
  fear = 10;
  rage = 0;       // raised by looking back; makes the creature faster
  obstacles = [];
  nextIn = 420;
  score = level * 500;
  looks = 0;
  look = 0;       // 0 facing forward, 1 looking right over your shoulder
  beat = 0;
  scroll = 0;
  notice = { text: STAGES[level].name, time: 3 };
}

function hud() {
  return [["Stage", `${stage + 1}/5`], ["Distance", `${Math.floor(metres)} m`], ["Creature", look > 0.5 ? `${Math.max(0, Math.round(gap))} m` : "?"], ["Score", score]];
}

function addObstacle(runSpeed) {
  const kind = pick(STAGES[stage].kinds);
  obstacles.push({ kind, x: kit.view.w * (1 - PLAYER_X) + 80, ...KINDS[kind], hit: false, seed: Math.random() });
  // The time between obstacles shrinks with every stage, but always leaves room to land
  nextIn = runSpeed * (random(1.35, 2.1) - stage * 0.09);
}

function trip(obstacle) {
  obstacle.hit = true;
  if (obstacle.kind === "mud") {
    runner.stumble = 0.55;
    gap -= 2;
    kit.burst(kit.view.w * PLAYER_X, GROUND, { colours: ["#5a4a2c", "#3d3420"], count: 14, up: 80, gravity: 500 });
  } else {
    runner.stumble = 0.8;
    gap -= obstacle.kind === "pit" ? 8 : 6;
    fear = Math.min(100, fear + 12);
    kit.shake(12);
    kit.burst(kit.view.w * PLAYER_X, GROUND - 25, { colours: ["#ff6b5e", "#fff"], count: 16, speed: 170 });
    notice = { text: obstacle.kind === "pit" ? "You scramble out of the hole!" : "You stumble!", time: 1.1 };
  }
  kit.audio.noise({ length: 0.25, cutoff: 700, volume: 0.25 });
}

function update(dt) {
  notice.time -= dt;
  runner.stumble -= dt;
  const looking = kit.down("look");
  if (looking && look === 0) {
    looks++;
    kit.audio.tone(90, { to: 240, length: 0.8, type: "sawtooth", volume: 0.1 });
  }
  look = clamp(look + (looking ? 5 : -5) * dt, 0, 1);

  // Jumping and crouching
  runner.crouch = kit.down("crouch") && runner.ground;
  if (kit.down("crouch") && !runner.ground) runner.vy -= 1500 * dt; // drop faster
  if (kit.hit("jump") && runner.ground) {
    runner.vy = JUMP;
    runner.ground = false;
    kit.audio.tone(240, { to: 420, length: 0.14, type: "sine", volume: 0.07 });
  }
  if (!runner.ground) {
    runner.vy -= GRAVITY * dt;
    runner.y += runner.vy * dt;
    if (runner.y <= 0) {
      runner.y = 0;
      runner.vy = 0;
      runner.ground = true;
      kit.audio.noise({ length: 0.06, cutoff: 300, volume: 0.1 });
    }
  }

  // Running
  const sprint = kit.down("fast") && runner.stamina > 0.03;
  runner.stamina = clamp(runner.stamina + (sprint ? -0.22 : 0.1) * dt, 0, 1);
  let speed = 250 + stage * 14 + (sprint ? 55 : 0) - (kit.down("slow") ? 60 : 0);
  if (looking) speed *= 0.86;
  if (runner.stumble > 0) speed *= 0.45;
  runner.speed = speed;
  runner.stride += speed * dt * 0.045;
  scroll += speed * dt;
  metres += speed * dt / METRE;

  // The creature. It always gains a little, and more with every look.
  if (looking) {
    rage = Math.min(1, rage + 0.13 * dt);
    fear = Math.max(0, fear - 42 * dt);
  } else {
    rage = Math.max(0, rage - 0.012 * dt);
    fear = Math.min(100, fear + (3.1 + stage * 0.35) * dt);
  }
  const panic = fear >= 100;
  const creature = 250 + stage * 15 + rage * 46 + (looking ? 42 : 0) + (panic ? 26 : 0);
  gap = Math.min(42, gap + (speed - creature) * dt / METRE);
  if (metres > 60 && gap < 40 && runner.stumble <= 0 && !panic) gap += 0.45 * dt; // a clean run slowly pays off

  beat -= dt;
  if (beat <= 0) {
    beat = clamp(gap / 32, 0.28, 1.1);
    kit.audio.tone(58, { to: 40, length: 0.14, type: "sine", volume: 0.3 });
    kit.audio.tone(52, { to: 36, length: 0.14, type: "sine", volume: 0.2, delay: 0.16 });
  }

  // Obstacles, measured from the runner
  nextIn -= speed * dt;
  if (nextIn <= 0) addObstacle(speed);
  const tall = runner.crouch ? CROUCH : STAND;
  obstacles.forEach((obstacle) => {
    obstacle.x -= speed * dt * (obstacle.kind === "crows" ? 1.12 : 1);
    if (obstacle.hit) return;
    const near = Math.abs(obstacle.x) < obstacle.w / 2 + (obstacle.kind === "pit" ? -14 : 8);
    if (near && (obstacle.act === "jump" ? runner.y <= obstacle.top : runner.y + tall > obstacle.low)) trip(obstacle);
    else if (!obstacle.passed && obstacle.x < -obstacle.w / 2 - 12) {
      obstacle.passed = true;
      score += 10;
    }
  });
  obstacles = obstacles.filter((obstacle) => obstacle.x > -kit.view.w);
  score += Math.floor(metres) - Math.floor(metres - speed * dt / METRE);

  if (gap <= 0) {
    kit.shake(20);
    kit.end(false, { title: "It caught you", lines: [`You made it ${Math.floor(metres)} metres and looked back ${looks} ${looks === 1 ? "time" : "times"}.`, `You can start again from ${STAGES[stage].name}.`], score });
    return;
  }
  if (metres >= (stage + 1) * STAGE_METRES) {
    if (stage === STAGES.length - 1) {
      kit.end(true, { title: "Dawn breaks", lines: ["Sunlight hits the bridge. The footsteps behind you stop.", `You looked back ${looks} ${looks === 1 ? "time" : "times"}.`], score: score + Math.round(gap) * 10 });
      return;
    }
    stage++;
    kit.unlock(stage);
    gap = Math.min(42, gap + 6);
    notice = { text: STAGES[stage].name, time: 3 };
    kit.audio.tone(330, { to: 660, length: 0.6, type: "sine" });
  }
}

/* ---------- Drawing ---------- */

function drawScene(g, view, shift) {
  const theme = STAGES[stage];
  g.sky(view.w, view.h, ...theme.sky);
  g.circle(view.w * 0.78 + shift * 0.1, 80, 34, stage === 4 ? "#ffd9a0" : "#e7ecd8");
  g.glow(view.w * 0.78 + shift * 0.1, 80, 110, stage === 4 ? "#ffb36b55" : "#dfe8d033");
  [[0.2, theme.far, 170, 90], [0.5, theme.near, 230, 130]].forEach(([depth, colour, height, spacing], layer) => {
    const offset = (scroll * depth - shift * depth) % spacing;
    const first = Math.floor((scroll * depth - shift * depth) / spacing);
    for (let i = -1; i * spacing < view.w + spacing * 2; i++) {
      const x = i * spacing - offset;
      const n = ((first + i) * 7919 % 97 + 97) % 97 / 97;
      if (stage === 3) {
        g.box(x, 40, 26 + layer * 10, GROUND - 40, colour);
        g.box(x - spacing / 2, 40 + n * 14, spacing + 40, 20 + layer * 12, colour);
      } else if (stage === 4 && layer) {
        g.line([x, GROUND, x, GROUND - 190, x + spacing / 2, GROUND - 110, x + spacing, GROUND - 190], colour, 8);
      } else if (stage === 1 && layer) {
        g.box(x, GROUND - 46 - n * 34, 34, 90, colour, 16);
        if (n > 0.6) { g.box(x + 60, GROUND - 90, 9, 90, colour); g.box(x + 46, GROUND - 72, 37, 9, colour); }
      } else {
        const tall = height * (0.75 + n * 0.5);
        g.shape([x - 9, GROUND + 4, x - 4, GROUND - tall, x + 4, GROUND - tall, x + 11, GROUND + 4], colour);
        for (let b = 0; b < 4; b++) {
          const side = (b + first + i) % 2 ? 1 : -1;
          const y = GROUND - tall * (0.45 + b * 0.14);
          g.line([x, y, x + side * (24 + n * 22), y - 20, x + side * (38 + n * 30), y - 14 - n * 20], colour, 4 + layer);
        }
      }
    }
  });
  g.box(0, GROUND, view.w, view.h - GROUND, theme.ground);
  for (let x = -((scroll - shift) % 34); x < view.w; x += 34) g.line([x, GROUND + 2, x + 5, GROUND - 7], theme.near, 3);
}

function drawObstacle(g, obstacle, x) {
  const { kind, w } = obstacle;
  const theme = STAGES[stage];
  if (kind === "log") {
    g.box(x - w / 2, GROUND - 30, w, 32, "#6b4630", 14);
    g.circle(x + w / 2 - 14, GROUND - 14, 12, "#a57a52");
    g.circle(x + w / 2 - 14, GROUND - 14, 6, "#7f5838");
  } else if (kind === "grave") {
    g.box(x - 16, GROUND - 44, 32, 48, "#8d8aa5", 13);
    g.box(x - 2, GROUND - 36, 4, 18, "#5d5a78");
    g.box(x - 8, GROUND - 31, 16, 4, "#5d5a78");
  } else if (kind === "pit") {
    g.box(x - w / 2, GROUND - 1, w, 110, "#050308");
    g.shape([x - w / 2, GROUND, x - w / 2 + 12, GROUND, x - w / 2, GROUND + 40], theme.ground);
    g.line([x - w / 2, GROUND, x - w / 2 - 12, GROUND], "#ff6b5e", 3);
    g.line([x + w / 2, GROUND, x + w / 2 + 12, GROUND], "#ff6b5e", 3);
  } else if (kind === "mud") {
    g.oval(x, GROUND + 5, w / 2, 9, "#6b5a34");
    g.oval(x - 12, GROUND + 3, 20, 4, "#8a764a");
  } else if (kind === "crows") {
    [-14, 10].forEach((offset, i) => {
      const flap = Math.sin(kit.time * 18 + i * 2) * 10;
      const y = GROUND - 58 - i * 9;
      g.oval(x + offset, y, 10, 6, "#0b0910");
      g.line([x + offset - 12, y - flap, x + offset, y, x + offset + 12, y - flap], "#0b0910", 5);
      g.circle(x + offset - 7, y - 2, 1.8, "#ff5e4d");
    });
  } else {
    const colour = kind === "beam" ? "#7a6a72" : "#5a3d2c";
    g.box(x - w / 2, GROUND - 62, w, 20, colour, kind === "beam" ? 2 : 9);
    g.box(x - 7, 0, 14, GROUND - 60, colour);
    if (kind === "branch") for (let i = 0; i < 6; i++) g.circle(x - w / 2 + i * 13, GROUND - 60 - (i % 2) * 10, 11, "#2f4a35");
    g.line([x - w / 2 + 4, GROUND - 43, x + w / 2 - 4, GROUND - 43], "#ff6b5e", 3);
  }
}

function drawRunner(g, x) {
  const y = GROUND - runner.y;
  const s = Math.sin(runner.stride);
  const c = Math.cos(runner.stride);
  const low = runner.crouch;
  const hip = y - (low ? 15 : 27);
  const neck = hip - (low ? 9 : 22);
  const lean = low ? 16 : 6;
  g.oval(x, GROUND + 4, 18, 4, "#00000066");
  const leg = (swing, colour) => g.line(runner.ground ? [x, hip, x + swing * 9 + 4, hip + 13, x + swing * 15, y - Math.max(0, -swing) * 6] : [x, hip, x + 11 * Math.sign(swing || 1), hip + 10, x + 3 * Math.sign(swing || 1) - 6, hip + 22], colour, 6);
  leg(-s, "#2c3a52");
  g.line([x + lean, neck + 4, x + lean - c * 11, neck + 14, x + lean - c * 5 + 9, neck + 20], "#c04a3a", 5);
  g.line([x, hip, x + lean, neck], "#e05a46", 13);
  leg(s, "#3a4c6b");
  g.line([x + lean, neck + 4, x + lean + c * 11, neck + 14, x + lean + c * 5 + 9, neck + 20], "#e8705c", 5);
  g.circle(x + lean + 2, neck - 9, 9, "#f0c8a4");
  const facing = look > 0.5 ? -1 : 1;
  g.oval(x + lean + 2 - facing * 2, neck - 13, 9.5, 6, "#3a2620");
  g.circle(x + lean + 2 + facing * 5, neck - 9, 1.6, "#1b1216");
}

function drawCreature(g, x) {
  const time = kit.time;
  const stretch = 1 + rage * 0.35;
  g.glow(x, GROUND - 90, 170, "#a3101c55");
  for (let i = 0; i < 7; i++) {
    const wave = Math.sin(time * 5 + i) * 14;
    g.line([x - 10, GROUND - 90, x - 45 - i * 7, GROUND - 130 + i * 26 + wave, x - 80 - i * 5, GROUND - 100 + i * 20 - wave], "#0a060c", 11 - i);
  }
  g.oval(x, GROUND - 80 * stretch, 34, 78 * stretch, "#0a060c");
  [0, 1].forEach((i) => {
    const reach = Math.sin(time * 7 + i * 2) * 14;
    g.line([x + 8, GROUND - 105, x + 48, GROUND - 90 + i * 22 + reach, x + 86, GROUND - 74 + i * 14 + reach], "#0a060c", 9);
    [-7, 0, 7].forEach((claw) => g.line([x + 86, GROUND - 74 + i * 14 + reach, x + 104, GROUND - 74 + i * 14 + reach + claw], "#d9d0c0", 2.5));
  });
  const eye = 5 + Math.sin(time * 9) * 1;
  g.circle(x + 5, GROUND - 128 * stretch, eye + 5, "#ff2a2a55");
  g.circle(x + 5, GROUND - 128 * stretch, eye, "#fff0d0");
  g.circle(x + 24, GROUND - 125 * stretch, eye, "#fff0d0");
  g.oval(x + 14, GROUND - 100 * stretch, 15, 8 + Math.abs(Math.sin(time * 6)) * 7, "#7a0b16");
  for (let i = -2; i <= 2; i++) g.shape([x + 14 + i * 6 - 3, GROUND - 107 * stretch, x + 14 + i * 6 + 3, GROUND - 107 * stretch, x + 14 + i * 6, GROUND - 98 * stretch], "#efe6d8");
}

function draw(g, view) {
  const shift = look * view.w * 0.3; // the view swings back when you look
  const px = view.w * PLAYER_X + shift;
  drawScene(g, view, shift);
  obstacles.forEach((obstacle) => drawObstacle(g, obstacle, px + obstacle.x));
  // Close behind, it can be seen without looking
  const behind = px - 50 - gap * 11;
  if (behind > -130) drawCreature(g, behind);
  drawRunner(g, px);
  kit.drawParticles();

  // Fear closes in from the edges
  const { ctx } = g;
  const edge = ctx.createRadialGradient(px, GROUND - 60, 120, px, GROUND - 60, view.w * (1.05 - fear * 0.0055));
  edge.addColorStop(0, "#00000000");
  edge.addColorStop(1, fear > 75 ? "#2a0008f0" : "#030608e0");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, view.w, view.h);
  if (stage === 2 || stage === 0) {
    for (let i = 0; i < 4; i++) g.oval((i * 260 - scroll * 0.7 % 1040 + 1040) % 1040 - 100, GROUND + 18, 190, 26, "#c9dcd012");
  }

  g.text("Fear", 14, 26, 14, "#ffd8d2", "left");
  g.bar(56, 14, 150, 14, fear / 100, fear > 75 ? "#ff3b3b" : "#ff9a6b");
  g.text("Stamina", view.w - 176, 26, 14, "#d2fff0", "left");
  g.bar(view.w - 112, 14, 100, 14, runner.stamina, "#6be0b4");
  const done = (metres - stage * STAGE_METRES) / STAGE_METRES;
  g.bar(view.w / 2 - 90, view.h - 22, 180, 10, done, "#e7ecd8");
  if (notice.time > 0) {
    ctx.globalAlpha = Math.min(1, notice.time * 2);
    g.text(notice.text, view.w / 2, 92, 28, "#fff3e0");
    ctx.globalAlpha = 1;
  } else if (fear >= 100) g.text("PANIC! Look back to calm down", view.w / 2, 92, 20, "#ff8a7a");
  else if (fear > 75 && Math.floor(kit.time * 2) % 2) g.text("Is it still there? Look back...", view.w / 2, 92, 18, "#ffb3a5");
}

kit.ready();
