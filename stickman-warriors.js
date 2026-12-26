// Stickman Warriors: a best-of-three fighting ladder against four computer opponents.
const { create, clamp, random } = ActionKit;
const FLOOR = 360;
const ROUND_TIME = 60;
const RIVALS = [
  { name: "Bamboo Bo", colour: "#2f8f5a", band: "#ffd23d", react: 0.12, rest: 0.95, power: 0.75, speed: 130, sky: ["#ffd9a0", "#ffb59a"], hills: "#8fc48a" },
  { name: "Iron Ivy", colour: "#7a3fb5", band: "#ff8ad0", react: 0.28, rest: 0.72, power: 0.9, speed: 150, sky: ["#a8e0ff", "#e7f7ff"], hills: "#7fb4d6" },
  { name: "Storm Ravi", colour: "#1f6fb8", band: "#aef0ff", react: 0.42, rest: 0.54, power: 1, speed: 170, sky: ["#6a5a9c", "#e08a9a"], hills: "#5a4a7c" },
  { name: "The Shadow Master", colour: "#a3183a", band: "#ffd23d", react: 0.55, rest: 0.42, power: 1.12, speed: 185, sky: ["#3a1630", "#d9482f"], hills: "#7a2f4c" }
];
const MOVES = {
  punch: { hit: 0.09, stop: 0.17, end: 0.29, reach: 80, damage: 6, push: 150, stun: 0.2, up: 88 },
  kick: { hit: 0.17, stop: 0.27, end: 0.47, reach: 102, damage: 10, push: 270, stun: 0.3, up: 74 },
  special: { hit: 0.3, stop: 0.32, end: 0.62, reach: 0, damage: 22, push: 420, stun: 0.55 }
};
// Joint angles from straight down, positive towards the opponent:
// lean, front arm (upper, lower), back arm, front leg, back leg
const POSES = {
  idle: [0.1, 0.8, 2.3, 0.35, 2.1, 0.38, 0.02, -0.38, -0.5],
  punch: [0.32, 1.55, 1.6, 0.1, 2.1, 0.7, 0.05, -0.62, -0.7],
  kick: [-0.42, 0.5, 2, -0.5, 1, 1.62, 1.66, -0.12, -0.12],
  block: [-0.08, 1.3, 2.9, 1, 2.75, 0.62, -0.18, -0.45, -0.75],
  special: [0.28, 1.5, 1.57, 1.32, 1.57, 0.75, 0.02, -0.7, -0.8],
  charge: [-0.12, -0.5, 0.7, -0.75, 0.5, 0.6, -0.1, -0.5, -0.7],
  hurt: [-0.5, 0.9, 0.4, -0.7, -1.1, 0.5, 0.15, -0.2, -0.6],
  jump: [0.2, 1.2, 2.5, -0.5, 0.4, 1.05, -0.35, -0.1, -1.1],
  win: [0, 2.7, 3.05, -2.7, -3.05, 0.25, 0, -0.25, -0.05],
  down: [0, 1.9, 2.1, -1.2, -1.6, 0.25, 0.1, -0.15, -0.3]
};

let hero, rival, foe, round, clock, phase, phaseTime, waves, score, texts, freeze;

const kit = create({
  key: "stickman-warriors-save",
  title: "Stickman Warriors",
  intro: "Four masters stand between you and the golden belt. Win two rounds to beat each one. Landing and taking hits fills your energy for the Dragon Wave.",
  how: [["← → / A D", "move"], ["↑ / W", "jump"], ["J", "punch, quick"], ["K", "kick, strong"], ["L / ↓", "block"], ["I", "Dragon Wave, when energy is full"]],
  actions: { left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"], jump: ["ArrowUp", "KeyW", "Space"], punch: ["KeyJ", "KeyZ"], kick: ["KeyK", "KeyX"], block: ["KeyL", "ArrowDown", "KeyS"], special: ["KeyI", "KeyC"] },
  pad: { left: [["left", "◀"], ["right", "▶"], ["jump", "▲"]], right: [["punch", "Punch"], ["kick", "Kick"], ["block", "Block"], ["special", "Wave"]] },
  levels: { count: 4, word: "Fight", name: (i) => RIVALS[i].name },
  mood: { notes: [57, 0, 57, 60, 62, 0, 60, 57, 55, 0, 57, 0, 64, 62, 60, 0], beat: 0.19, wave: "square", volume: 0.02 },
  start, update, draw, hud
});

const fighter = (x, face, colour, band) => ({ x, y: 0, vx: 0, vy: 0, face, colour, band, health: 100, energy: 0, act: null, time: 0, stun: 0, block: false, landed: false, wins: 0, pose: [...POSES.idle], tilt: 0, walk: 0, flash: 0 });

function start(level) {
  foe = RIVALS[level];
  hero = fighter(260, 1, "#1d1a24", "#e8412c");
  rival = fighter(540, -1, foe.colour, foe.band);
  rival.think = 0.8;
  rival.plan = "wait";
  score = level * 600;
  round = 0;
  texts = [];
  waves = [];
  nextRound();
}

function nextRound() {
  round++;
  [[hero, 260, 1], [rival, 540, -1]].forEach(([one, x, face]) => Object.assign(one, { x, y: 0, vx: 0, vy: 0, face, health: 100, act: null, stun: 0, block: false, tilt: 0 }));
  waves = [];
  clock = ROUND_TIME;
  phase = "ready";
  phaseTime = 1.5;
  freeze = 0;
  [0, 0.12].forEach((delay) => kit.audio.tone(196, { to: 185, length: 0.9, type: "sine", volume: 0.16, delay }));
}

function hud() {
  return [["Fight", `${kit.level + 1}/4`], ["Round", round], ["Won", `${hero.wins} - ${rival.wins}`], ["Score", score]];
}

function attack(one, name) {
  if (one.act || one.stun > 0) return false;
  if (name === "special") {
    if (one.energy < 100) return false;
    one.energy = 0;
    kit.audio.tone(140, { to: 700, length: 0.35, type: "sawtooth", volume: 0.09 });
  } else kit.audio.noise({ length: 0.09, cutoff: name === "kick" ? 1100 : 1900, type: "bandpass", volume: 0.2 });
  one.act = name;
  one.time = 0;
  one.landed = false;
  one.block = false;
  return true;
}

function strike(from, to, move, name) {
  const away = Math.sign(to.x - from.x) || from.face;
  const guarded = to.block && to.y === 0 && to.face !== away;
  const damage = move.damage * (from === rival ? foe.power : 1) * (guarded ? 0.15 : 1);
  to.health = Math.max(0, to.health - damage);
  to.vx = away * move.push * (guarded ? 0.5 : 1);
  if (!guarded) { to.stun = move.stun; to.act = null; if (name === "special") to.vy = 260; }
  to.flash = 0.12;
  from.energy = Math.min(100, from.energy + (name === "special" ? 0 : guarded ? 4 : 13));
  to.energy = Math.min(100, to.energy + 8);
  const x = to.x - away * 14;
  const y = FLOOR - to.y - (name === "kick" ? 74 : 92);
  kit.burst(x, y, { count: guarded ? 7 : 18, colours: guarded ? ["#9fd8ff", "#fff"] : ["#ffd23d", "#ff7a3d", "#fff"], speed: guarded ? 120 : 260, size: guarded ? 3 : 5, life: 0.4 });
  texts.push({ text: guarded ? "BLOCK" : name === "special" ? "BOOM!" : name === "kick" ? "POW!" : "BAM!", x, y: y - 24, life: 0.55, colour: guarded ? "#2f7fc0" : "#e0341c" });
  kit.audio.noise({ length: guarded ? 0.07 : 0.16, cutoff: guarded ? 2600 : 800, volume: guarded ? 0.15 : 0.35 });
  if (!guarded) {
    kit.audio.tone(170, { to: 60, length: 0.16, type: "square", volume: 0.1 });
    kit.shake(name === "punch" ? 5 : name === "kick" ? 9 : 20);
    freeze = name === "special" ? 0.12 : 0.055; // a tiny pause makes hits feel solid
  }
  if (from === hero) score += Math.round(damage * 3);
}

function control(one, other, input, dt) {
  one.flash -= dt;
  one.stun -= dt;
  const free = one.stun <= 0 && !one.act && phase === "fight";
  one.block = free && one.y === 0 && input.block;
  if (free) {
    one.face = Math.sign(other.x - one.x) || one.face;
    if (input.special && one.energy >= 100) attack(one, "special");
    else if (input.kick) attack(one, "kick");
    else if (input.punch) attack(one, "punch");
    else if (input.jump && one.y === 0 && !one.block) {
      one.vy = 560;
      one.y = 1;
      kit.audio.tone(220, { to: 380, length: 0.13, type: "sine", volume: 0.06 });
    }
  }
  const go = free && !one.block && !one.act ? input.x * input.speed : 0;
  if (one.stun <= 0) one.vx += (go - one.vx) * Math.min(1, dt * 14);
  else one.vx *= 1 - Math.min(1, dt * 5);
  one.x = clamp(one.x + one.vx * dt, 36, 764);
  if (one.y > 0) {
    one.vy -= 1500 * dt;
    one.y = Math.max(0, one.y + one.vy * dt);
    if (one.y === 0) kit.burst(one.x, FLOOR, { count: 6, colours: ["#d8b98a"], speed: 70, life: 0.3, size: 3 });
  } else if (one.vy > 0) one.y = 0.1;
  one.moving = Math.abs(go) > 0 ? Math.sign(go) * one.face : 0;
  one.walk += Math.abs(one.vx) * dt * 0.06;

  if (one.act) {
    const move = MOVES[one.act];
    one.time += dt;
    if (!one.landed && one.time >= move.hit && one.time <= move.stop + dt) {
      if (one.act === "special") {
        one.landed = true;
        waves.push({ x: one.x + one.face * 50, y: FLOOR - one.y - 86, face: one.face, owner: one, life: 1.6 });
        kit.audio.noise({ length: 0.4, cutoff: 1500, volume: 0.25 });
      } else {
        const ahead = (other.x - one.x) * one.face;
        if (ahead > -12 && ahead < move.reach && Math.abs(one.y - other.y) < 72 && other.health > 0) {
          one.landed = true;
          strike(one, other, move, one.act);
        }
      }
    }
    if (one.time >= move.end) one.act = null;
  }
}

// The computer decides in short steps. Better rivals decide sooner and block more.
function think(dt) {
  const distance = Math.abs(hero.x - rival.x);
  const towards = Math.sign(hero.x - rival.x);
  const input = { x: 0, speed: foe.speed };
  const danger = (hero.act && hero.act !== "special" && hero.time < MOVES[hero.act].hit && distance < 115) || waves.some((wave) => wave.owner === hero && Math.abs(wave.x - rival.x) < 130);
  if (danger && rival.saw !== hero.act) {
    rival.saw = hero.act;
    if (Math.random() < foe.react) { rival.plan = "guard"; rival.think = 0.34; }
  }
  if (!hero.act) rival.saw = null;
  rival.think -= dt;
  if (rival.think <= 0) {
    const roll = Math.random();
    if (rival.energy >= 100 && distance > 90 && roll < 0.6) rival.plan = "special";
    else if (distance > 105) rival.plan = roll < 0.78 ? "close" : roll < 0.88 ? "leap" : "wait";
    else if (roll < 0.36) rival.plan = "punch";
    else if (roll < 0.62) rival.plan = "kick";
    else if (roll < 0.8) rival.plan = "back";
    else rival.plan = roll < 0.92 ? "guard" : "wait";
    rival.think = foe.rest * random(0.55, 1.2) * (rival.plan === "close" ? 0.45 : 1);
    input[rival.plan === "leap" ? "jump" : rival.plan] = true;
  }
  if (rival.plan === "close" || rival.plan === "leap") input.x = distance > 72 ? towards : 0;
  if (rival.plan === "back") input.x = -towards;
  input.block = rival.plan === "guard";
  return input;
}

function finishRound() {
  const won = hero.health > rival.health;
  const winner = won ? hero : rival;
  winner.wins++;
  phase = "over";
  phaseTime = 2.4;
  texts.push({ text: hero.health <= 0 || rival.health <= 0 ? "K.O.!" : "TIME!", x: 400, y: 190, life: 1.8, colour: "#e0341c", big: true });
  if (won) score += 100 + Math.round(hero.health) * 2 + Math.round(clock);
  kit.shake(18);
  kit.audio.tone(130, { to: 40, length: 0.8, type: "sawtooth", volume: 0.16 });
}

function update(dt) {
  texts.forEach((text) => { text.life -= dt; text.y -= 26 * dt; });
  texts = texts.filter((text) => text.life > 0);
  if (freeze > 0) { freeze -= dt; return; }
  phaseTime -= dt;
  if (phase === "ready" && phaseTime <= 0) {
    phase = "fight";
    texts.push({ text: "FIGHT!", x: 400, y: 180, life: 0.8, colour: "#e0341c", big: true });
  }
  if (phase === "over" && phaseTime <= 0) {
    if (hero.wins === 2) {
      const last = kit.level === RIVALS.length - 1;
      kit.end(true, { title: last ? "You are the champion!" : `${foe.name} is beaten`, lines: [`Rounds: ${hero.wins} - ${rival.wins}`, last ? "The golden belt is yours." : `Next up: ${RIVALS[kit.level + 1].name}.`], score, last });
    } else if (rival.wins === 2) kit.end(false, { title: "Defeated", lines: [`${foe.name} wins ${rival.wins} - ${hero.wins}. Try blocking just before a kick lands.`], score, again: "Rematch" });
    else nextRound();
    return;
  }

  const input = { x: Number(kit.down("right")) - Number(kit.down("left")), speed: 205, jump: kit.hit("jump"), punch: kit.hit("punch"), kick: kit.hit("kick"), special: kit.hit("special"), block: kit.down("block") };
  control(hero, rival, input, dt);
  control(rival, hero, phase === "fight" ? think(dt) : { x: 0, speed: 0 }, dt);
  // Fighters can't stand inside each other
  const gap = rival.x - hero.x;
  if (Math.abs(gap) < 42 && Math.abs(hero.y - rival.y) < 80) {
    const push = (42 - Math.abs(gap)) / 2 * (Math.sign(gap) || 1);
    hero.x = clamp(hero.x - push, 36, 764);
    rival.x = clamp(rival.x + push, 36, 764);
  }
  waves = waves.filter((wave) => {
    wave.life -= dt;
    wave.x += wave.face * 430 * dt;
    if (Math.random() < 0.7) kit.burst(wave.x, wave.y, { count: 2, colours: wave.owner === hero ? ["#ff7a3d", "#ffd23d"] : ["#8a5aff", "#aef0ff"], speed: 70, life: 0.4 });
    const target = wave.owner === hero ? rival : hero;
    if (Math.abs(target.x - wave.x) < 34 && target.y < 62 && phase === "fight") { strike(wave.owner, target, MOVES.special, "special"); return false; }
    return wave.life > 0 && wave.x > -40 && wave.x < 840;
  });
  if (phase !== "fight") return;
  clock = Math.max(0, clock - dt);
  if (hero.health <= 0 || rival.health <= 0 || clock <= 0) finishRound();
}

/* ---------- Drawing ---------- */

function poseOf(one) {
  if (phase === "over") return one.health <= 0 ? POSES.down : (one === hero) === (hero.health > rival.health) ? POSES.win : POSES.idle;
  if (one.stun > 0) return POSES.hurt;
  if (one.act === "special") return one.time < MOVES.special.hit ? POSES.charge : POSES.special;
  if (one.act) return one.time < MOVES[one.act].stop + 0.04 ? POSES[one.act] : POSES.idle;
  if (one.block) return POSES.block;
  if (one.y > 0) return POSES.jump;
  return POSES.idle;
}

function drawFighter(g, one) {
  const { ctx } = g;
  const target = poseOf(one);
  one.pose = one.pose.map((value, i) => value + (target[i] - value) * (one.act ? 0.42 : 0.24));
  const down = phase === "over" && one.health <= 0;
  one.tilt += ((down ? -1.5 : 0) - one.tilt) * 0.12;
  const pose = [...one.pose];
  if (one.moving && !one.act && one.y === 0) {
    const swing = Math.sin(one.walk * one.moving) * 0.55;
    pose[5] = swing; pose[6] = swing - 0.25; pose[7] = -swing; pose[8] = -swing - 0.25;
  } else if (target === POSES.idle) {
    const breath = Math.sin(kit.time * 4 + one.x * 0.01) * 0.06;
    pose[1] += breath; pose[3] -= breath; pose[0] += breath * 0.3;
  }
  const [lean, fu, fl, bu, bl, ftu, ftl, btu, btl] = pose;
  const colour = one.flash > 0 ? "#fff" : one.colour;
  g.oval(one.x, FLOOR + 5, 32 - one.y * 0.08, 6, "#00000033");
  ctx.save();
  ctx.translate(one.x, FLOOR - one.y);
  ctx.scale(one.face, 1);
  if (one.tilt < -0.02) { ctx.translate(0, one.tilt * 5); ctx.rotate(one.tilt); }
  if (one.energy >= 100) g.glow(0, -66, 80, one === hero ? "#ff8a3d66" : "#8a5aff66");
  const bone = (x, y, angle, length) => [x + Math.sin(angle) * length, y + Math.cos(angle) * length];
  const legs = [[ftu, ftl], [btu, btl]].map(([upper, lower]) => Math.cos(upper) * 30 + Math.cos(lower) * 31);
  const hip = [0, -Math.max(...legs)];
  const neck = [hip[0] + Math.sin(lean) * 44, hip[1] - Math.cos(lean) * 44];
  const limb = (from, upper, lower, a, b, width) => {
    const joint = bone(from[0], from[1], upper, a);
    const tip = bone(joint[0], joint[1], lower, b);
    g.line([...from, ...joint, ...tip], colour, width);
    return tip;
  };
  const shoulder = [neck[0] - Math.sin(lean) * 7, neck[1] + 7];
  const backHand = limb(shoulder, bu, bl, 22, 23, 8);
  const backFoot = limb(hip, btu, btl, 30, 31, 9);
  g.line([...hip, ...neck], colour, 11);
  const frontFoot = limb(hip, ftu, ftl, 30, 31, 9);
  const head = [neck[0] + Math.sin(lean) * 13 + 2, neck[1] - 13];
  g.circle(head[0], head[1], 15, colour);
  const flap = Math.sin(kit.time * 9 + one.x * 0.03) * 5;
  g.line([head[0] - 14, head[1] - 4, head[0] + 14, head[1] - 4], one.band, 6);
  g.line([head[0] - 14, head[1] - 4, head[0] - 28, head[1] + flap, head[0] - 38, head[1] - 4 - flap], one.band, 4);
  g.circle(head[0] + 8, head[1] + 2, 2.2, "#fff");
  g.line([hip[0] - 7, hip[1] - 2, hip[0] + 7, hip[1] - 2], one.band, 6);
  const hand = limb(shoulder, fu, fl, 22, 23, 8);
  [backHand, hand].forEach(([x, y]) => g.circle(x, y, 6, one.band));
  [backFoot, frontFoot].forEach(([x, y]) => g.oval(x + 4, y - 2, 9, 5, colour));
  if (one.act === "special" && one.time < MOVES.special.hit) g.glow(backHand[0], backHand[1], 16 + one.time * 130, one === hero ? "#ffb13d" : "#aef0ff");
  if (one.act && one.act !== "special" && one.time > 0.05 && one.time < MOVES[one.act].stop) {
    const tip = one.act === "punch" ? hand : frontFoot;
    g.line([tip[0] - 46, tip[1] + 5, tip[0] - 12, tip[1]], "#ffffffaa", 7);
  }
  if (one.block) {
    ctx.strokeStyle = "#6fc6ffbb";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(2, -62, 52, -1.1, 1.1);
    ctx.stroke();
  }
  ctx.restore();
}

function outlined(g, text, x, y, size, colour) {
  g.ctx.font = `bold ${size}px 'Trebuchet MS', Arial, sans-serif`;
  g.ctx.textAlign = "center";
  g.ctx.strokeStyle = "#fff";
  g.ctx.lineWidth = size * 0.22;
  g.ctx.lineJoin = "round";
  g.ctx.strokeText(text, x, y);
  g.text(text, x, y, size, colour);
}

function draw(g, view) {
  const { ctx } = g;
  // On a narrow screen the camera follows the middle of the fight
  const cam = view.w >= 800 ? (800 - view.w) / 2 : clamp((hero.x + rival.x) / 2 - view.w / 2, 0, 800 - view.w);
  g.sky(view.w, view.h, ...foe.sky);
  ctx.save();
  ctx.translate(-cam, 0);
  g.circle(610, 110, 46, kit.level === 3 ? "#ff6a3d" : "#fff6d8");
  g.shape([-60, 330, 110, 150, 250, 290, 390, 120, 560, 300, 690, 190, 880, 330], foe.hills);
  // Dojo gate and lanterns
  [180, 620].forEach((x) => g.box(x - 9, 130, 18, 232, "#a8321f"));
  g.shape([110, 128, 128, 106, 672, 106, 690, 128], "#7a1f14");
  g.box(150, 150, 500, 13, "#a8321f");
  [250, 400, 550].forEach((x, i) => {
    const s = Math.sin(kit.time * 1.6 + i) * 4;
    g.line([x, 160, x + s, 184], "#5a2a1c", 2);
    g.glow(x + s, 200, 46, "#ffd98a77");
    g.oval(x + s, 200, 15, 18, "#ff6a3d");
    g.box(x + s - 9, 182, 18, 4, "#5a2a1c");
  });
  g.box(-60, FLOOR - 14, 920, 110, "#d99a5a");
  for (let x = -60; x < 860; x += 58) g.line([x, FLOOR - 14, x + (x - 400) * 0.18, 450], "#b97a40", 2.5);
  g.box(-60, FLOOR - 14, 920, 5, "#efb878");
  (hero.act ? [rival, hero] : [hero, rival]).forEach((one) => drawFighter(g, one));
  waves.forEach((wave) => {
    const own = wave.owner === hero;
    g.glow(wave.x, wave.y, 58, own ? "#ff8a3daa" : "#8a5affaa");
    g.circle(wave.x, wave.y, 20 + Math.sin(kit.time * 30) * 3, own ? "#ffb13d" : "#a98bff");
    g.circle(wave.x, wave.y, 11, "#fff");
  });
  kit.drawParticles();
  texts.filter((text) => !text.big).forEach((text) => outlined(g, text.text, text.x, text.y, 24, text.colour));
  ctx.restore();

  const width = view.w / 2 - 44;
  [[hero, 12, "You", "left"], [rival, view.w - 12 - width, foe.name, "right"]].forEach(([one, x, name, side]) => {
    ctx.save();
    if (side === "right") { ctx.translate(2 * x + width, 0); ctx.scale(-1, 1); }
    g.bar(x, 12, width, 22, one.health / 100, one.health > 30 ? "#5fcf5a" : "#ff4a3a", "#3a1c14cc");
    g.bar(x, 37, width * 0.7, 11, one.energy / 100, one.energy >= 100 && Math.floor(kit.time * 8) % 2 ? "#fff" : "#ffb13d", "#3a1c14cc");
    for (let i = 0; i < 2; i++) g.circle(x + width * 0.7 + 16 + i * 17, 43, 6, i < one.wins ? "#ffd23d" : "#3a1c1466");
    ctx.restore();
    g.text(name, side === "left" ? x + 12 : x + width - 12, 29, 14, "#fff", side);
  });
  g.circle(view.w / 2, 30, 25, "#3a1c14");
  g.text(String(Math.ceil(clock)), view.w / 2, 38, 22, "#ffe9b0");
  texts.filter((text) => text.big).forEach((text) => outlined(g, text.text, view.w / 2, text.y, 60, text.colour));
  if (phase === "ready") outlined(g, `Round ${round}`, view.w / 2, 180, 50, "#b03a1e");
}

kit.ready();
