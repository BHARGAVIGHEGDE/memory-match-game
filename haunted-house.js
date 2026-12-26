// The Haunted House: find keys, solve the candle puzzle on each floor, then run for your life.
const { create, clamp, random } = ActionKit;
const TILE = 40;

/* Map symbols: # wall, . floor, P start, X exit, 1-3 locked doors, C furniture to search,
   H wardrobe to hide in, N note, L candle, G ghost, S spider */
const FLOORS = [
  {
    name: "Ground Floor",
    map: [
      "##########################",
      "#P..N#....C#....H...#...C#",
      "#....#.....#........#....#",
      "#.C..1.....#..G.....2....#",
      "#....#..H..#........#....#",
      "##.###########.###########",
      "#........................#",
      "#...................G....#",
      "#........................#",
      "###.######.###############",
      "#......#.......#.........#",
      "#.C..H.#..N....3....L.L..#",
      "#......#.......#...L.....#",
      "#......#..C....#........X#",
      "##########################"
    ],
    contents: ["blue key", "green key", "heart", "red key", "battery"],
    symbols: ["Moon", "Sun", "Star"],
    order: [2, 0, 1],
    notes: ["Diary: \"The front door locked itself. The candles in the last room know the way out.\"", "Scratched on the wall: \"First a STAR, then the MOON, and last the SUN.\""]
  },
  {
    name: "Upper Floor",
    map: [
      "##########################",
      "#....#......H#.....#....C#",
      "#.P..#...C...#..C..#.....#",
      "#....2...G...#.....1.....#",
      "#.N..#.......#.....#..S..#",
      "##.#############.#########",
      "#........................#",
      "#..G..####...H..####..S..#",
      "#........................#",
      "####.###############.#####",
      "#......#.........#.......#",
      "#..C...#..L...L..3...N...#",
      "#....H.#....L....#..C....#",
      "#......#X...L....#.......#",
      "##########################"
    ],
    contents: ["blue key", "green key", "battery", "red key", "heart"],
    symbols: ["Crow", "Rose", "Skull", "Crown"],
    order: [1, 0, 3, 2],
    notes: ["Letter: \"Mother hears running feet. Walk softly near the spider.\"", "Nursery rhyme: \"A ROSE for the CROW, a CROWN for the SKULL.\""]
  },
  {
    name: "The Cellar",
    map: [
      "##########################",
      "#P...#....C...#..N.......#",
      "#....#........#..........#",
      "#..C.#...G....2....G...C.#",
      "#....1........#..........#",
      "#.####....H...#######.####",
      "#.#..#........#....#.....#",
      "#.#..##########.C..#..H..#",
      "#.#..#.........3...#.....#",
      "#.#..#...S.....#...#..G..#",
      "#.#............###########",
      "#........................#",
      "#..H...L....L....L....L..#",
      "#...C.......N.......X....#",
      "##########################"
    ],
    contents: ["blue key", "battery", "green key", "matches", "red key"],
    needMatches: true,
    symbols: ["Bell", "Eye", "Key", "Tree"],
    order: [3, 1, 0, 2],
    notes: ["Painted in red: \"Under the TREE an EYE opens. The BELL rings. Then turn the KEY.\"", "Carved in stone: \"No flame burns here without matches.\""]
  },
  { name: "The Escape", escape: true }
];
const KEY_NAMES = ["red key", "blue key", "green key"];
const KEY_COLOURS = ["#ff5a6a", "#5aa8ff", "#5be08a"];

let floor, grid, player, monsters, things, items, lit, said, saidFor, mist, score, seconds, solved;
const dark = document.createElement("canvas");
const darkCtx = dark.getContext("2d");

const kit = create({
  key: "haunted-house-save",
  title: "The Haunted House",
  intro: "The door slammed behind you. Search the rooms for keys, light the candles in the right order, and don't let anything touch you.",
  how: [["Arrows / WASD", "move"], ["Shift", "run (spiders hear it)"], ["E / Space", "search, read, open, light, hide"], ["Notes", "tell you the candle order"]],
  height: 440,
  actions: { up: ["ArrowUp", "KeyW"], left: ["ArrowLeft", "KeyA"], down: ["ArrowDown", "KeyS"], right: ["ArrowRight", "KeyD"], run: ["ShiftLeft", "ShiftRight"], use: ["KeyE", "Space", "Enter"] },
  pad: { cross: true, left: [["up", "▲"], ["left", "◀"], ["down", "▼"], ["right", "▶"]], right: [["run", "Run"], ["use", "Use"]] },
  levels: { count: 4, word: "Floor", name: (i) => FLOORS[i].name },
  mood: (i) => (i === 3 ? { drone: [49, 52], wind: 0.12, notes: [36, 0, 36, 37, 36, 0, 39, 37], beat: 0.22, wave: "sawtooth" } : { drone: [55, 58.3, 82], wind: 0.07, notes: [0, 0, 72, 0, 0, 71, 0, 0, 0, 0, 75, 0, 74, 0, 0, 0], beat: 0.7, wave: "sine", volume: 0.03 }),
  start, update, draw, hud
});

// The last floor is a long hall of broken walls, new every time.
function escapeMap() {
  const rows = Array.from({ length: 9 }, (_, y) => Array.from({ length: 78 }, (_, x) => (x === 0 || x === 77 || y === 0 || y === 8 ? "#" : ".")));
  for (let x = 7; x < 74; x += 5) {
    const gap = 1 + Math.floor(Math.random() * 6);
    for (let y = 1; y < 8; y++) if (y !== gap && y !== gap + 1) rows[y][x] = "#";
  }
  rows[4][2] = "P";
  rows[4][75] = "X";
  return rows.map((row) => row.join(""));
}

function start(level) {
  floor = FLOORS[level];
  const map = floor.escape ? escapeMap() : floor.map;
  let container = 0;
  let note = 0;
  grid = map.map((row) => [...row].map((symbol) => (symbol === "#" ? 1 : 0)));
  things = [];
  monsters = [];
  items = [];
  lit = [];
  solved = Boolean(floor.escape);
  score = level * 500;
  seconds = 0;
  mist = -260;
  said = floor.escape ? "It's all coming down. RUN!" : "Find a way out. Search everything.";
  saidFor = 5;
  let candle = 0;
  map.forEach((row, ty) => [...row].forEach((symbol, tx) => {
    const x = (tx + 0.5) * TILE;
    const y = (ty + 0.5) * TILE;
    const add = (kind, more) => things.push({ kind, x, y, tx, ty, ...more });
    if (symbol === "P") player = { x, y, face: 0, hearts: 3, safe: 1, stamina: 1, light: 165, hidden: null, step: 0 };
    if (symbol === "X") add("exit");
    if (symbol >= "1" && symbol <= "3") { add("door", { lock: Number(symbol) - 1 }); grid[ty][tx] = 2; }
    if (symbol === "C") { add("chest", { holds: floor.contents[container++] }); grid[ty][tx] = 1; }
    if (symbol === "H") { add("wardrobe"); grid[ty][tx] = 1; }
    if (symbol === "N") add("note", { text: floor.notes[note++] });
    if (symbol === "L") add("candle", { index: candle, symbol: floor.symbols[candle++] });
    if (symbol === "G" || symbol === "S") monsters.push({ kind: symbol === "G" ? "ghost" : "spider", x, y, homeX: x, homeY: y, angle: random(0, 6), chase: 0, rest: 0, turn: 0 });
  }));
}

function hud() {
  return [["Floor", floor.escape ? "Escape" : `${kit.level + 1}/4`], ["Health", "❤️".repeat(player.hearts) || "0"], ["Items", items.length ? items.map((item) => ({ "red key": "🔴", "blue key": "🔵", "green key": "🟢", matches: "🔥" })[item]).join("") : "none"], ["Score", score]];
}

function say(text) {
  said = text;
  saidFor = 6;
  kit.message(text);
}

const solid = (x, y) => {
  const row = grid[Math.floor(y / TILE)];
  return !row || row[Math.floor(x / TILE)] !== 0;
};
const blocked = (x, y, r) => solid(x - r, y - r) || solid(x + r, y - r) || solid(x - r, y + r) || solid(x + r, y + r);

function walk(body, dx, dy, r) {
  let moved = false;
  if (dx && !blocked(body.x + dx, body.y, r)) { body.x += dx; moved = true; }
  if (dy && !blocked(body.x, body.y + dy, r)) { body.y += dy; moved = true; }
  return moved;
}

function sees(a, b) {
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  for (let d = 12; d < distance; d += 12) {
    if (solid(a.x + (b.x - a.x) * d / distance, a.y + (b.y - a.y) * d / distance)) return false;
  }
  return true;
}

// The closest thing within reach. Read notes, burning candles and wardrobes only count when nothing else is as close.
function nearest() {
  let best = null;
  let reach = 99;
  things.forEach((thing) => {
    const distance = Math.hypot(thing.x - player.x, thing.y - player.y);
    const rank = distance + (thing.read || thing.lit || thing.kind === "wardrobe" ? 25 : 0);
    if (thing.open || distance > 58 || rank > reach) return;
    reach = rank;
    best = thing;
  });
  return best;
}

const PROMPTS = { door: "Open the door", chest: "Search", wardrobe: "Hide", note: "Read the note", candle: "Light the candle", exit: "Leave" };

function use(thing) {
  if (player.hidden) {
    player.hidden = null;
    say("You step out.");
    return;
  }
  if (!thing) return;
  if (thing.kind === "door") {
    const name = KEY_NAMES[thing.lock];
    if (!items.includes(name)) {
      say(`Locked. You need the ${name}.`);
      kit.audio.noise({ length: 0.12, cutoff: 500 });
      return;
    }
    thing.open = true;
    items.splice(items.indexOf(name), 1);
    grid[thing.ty][thing.tx] = 0;
    score += 100;
    say(`The ${name} turns. The door creaks open.`);
    kit.audio.tone(110, { to: 190, length: 0.7, type: "sawtooth", volume: 0.05 });
  } else if (thing.kind === "chest") {
    thing.open = true;
    score += 25;
    kit.audio.noise({ length: 0.25, cutoff: 900, volume: 0.1 });
    if (thing.holds === "heart") {
      player.hearts = Math.min(4, player.hearts + 1);
      say("A warm locket. You feel braver. Health +1");
    } else if (thing.holds === "battery") {
      player.light += 55;
      say("A fresh battery! Your torch shines further.");
    } else {
      items.push(thing.holds);
      say(`You found the ${thing.holds}!`);
      kit.audio.tone(660, { to: 990, length: 0.3 });
    }
    kit.burst(thing.x, thing.y, { colours: ["#ffe08a", "#c9b8ff"], count: 14, speed: 80 });
  } else if (thing.kind === "note") {
    say(thing.text);
    if (!thing.read) score += 25;
    thing.read = true;
  } else if (thing.kind === "wardrobe") {
    player.hidden = thing;
    say("You hold your breath in the dark. Press Use to step out.");
  } else if (thing.kind === "candle") {
    if (thing.lit || solved) return;
    if (floor.needMatches && !items.includes("matches")) { say("You have nothing to light it with."); return; }
    if (floor.order[lit.length] !== thing.index) {
      lit = [];
      things.forEach((other) => { if (other.kind === "candle") other.lit = false; });
      say("A cold breath blows out every candle. Wrong order!");
      kit.audio.noise({ length: 0.7, cutoff: 600, volume: 0.2 });
      return;
    }
    thing.lit = true;
    lit.push(thing.index);
    kit.audio.tone(400 + lit.length * 120, { length: 0.5, type: "sine" });
    if (lit.length === floor.order.length) {
      solved = true;
      score += 200;
      say("The flames turn blue. Somewhere, a lock clicks. The exit is open!");
      kit.shake(10);
    } else say(`The ${thing.symbol} candle burns.`);
  } else if (thing.kind === "exit") {
    if (!solved) { say("Sealed shut. The candles must be lit in the right order."); return; }
    leave();
  }
}

function leave() {
  score += player.hearts * 100 + Math.max(0, 300 - Math.floor(seconds));
  if (floor.escape) {
    kit.end(true, { title: "You escaped!", lines: ["You burst through the front gate as the sun comes up. Behind you, the house is gone."], score, last: true });
  } else {
    kit.end(true, { title: `${floor.name} cleared`, lines: [kit.level === 2 ? "The stairs lead up to the main hall. The whole house is shaking..." : "You find the stairs. It gets darker."], score, last: false });
  }
}

function hurt(monster) {
  if (player.safe > 0 || player.hidden) return;
  player.hearts--;
  player.safe = 2.5;
  kit.shake(16);
  kit.audio.tone(900, { to: 120, length: 0.6, type: "sawtooth", volume: 0.14 });
  kit.audio.noise({ length: 0.5, cutoff: 2500, volume: 0.2 });
  kit.burst(player.x, player.y, { colours: ["#ff5a6a", "#c9b8ff"], count: 24, speed: 190 });
  if (monster) { monster.x = monster.homeX; monster.y = monster.homeY; monster.chase = 0; monster.rest = 3; }
  if (player.hearts <= 0) kit.end(false, { title: "The house keeps you", lines: [floor.escape ? "You were so close to the gate." : "Your torch flickers out. Nobody hears you."], score });
}

function moveMonster(monster, dt) {
  monster.rest -= dt;
  if (monster.rest > 0) return;
  const distance = Math.hypot(player.x - monster.x, player.y - monster.y);
  const running = player.moving && player.running;
  const noticed = !player.hidden && player.safe < 1.5 && (monster.kind === "ghost" ? distance < 190 && sees(monster, player) : running && distance < 250);
  if (noticed) {
    if (monster.chase <= 0) kit.audio.tone(monster.kind === "ghost" ? 520 : 180, { to: monster.kind === "ghost" ? 780 : 90, length: 0.7, type: "sine", volume: 0.12 });
    monster.chase = 2.2;
    monster.seenX = player.x;
    monster.seenY = player.y;
  }
  monster.chase -= dt;
  const speed = (monster.kind === "ghost" ? [62, 118] : [40, 165])[monster.chase > 0 ? 1 : 0];
  if (monster.chase > 0) {
    monster.angle = Math.atan2(monster.seenY - monster.y, monster.seenX - monster.x);
    if (Math.hypot(monster.seenX - monster.x, monster.seenY - monster.y) < 8) monster.chase = 0;
  } else if ((monster.turn -= dt) < 0) {
    monster.turn = random(1.2, 3);
    // Drift back towards home now and then, so monsters keep to their part of the house
    const far = Math.hypot(monster.homeX - monster.x, monster.homeY - monster.y) > 170;
    monster.angle = far ? Math.atan2(monster.homeY - monster.y, monster.homeX - monster.x) : random(0, Math.PI * 2);
  }
  if (!walk(monster, Math.cos(monster.angle) * speed * dt, Math.sin(monster.angle) * speed * dt, 12)) monster.turn = 0;
  if (Math.hypot(player.x - monster.x, player.y - monster.y) < 25) hurt(monster);
}

function update(dt) {
  seconds += dt;
  saidFor -= dt;
  player.safe -= dt;
  const dx = Number(kit.down("right")) - Number(kit.down("left"));
  const dy = Number(kit.down("down")) - Number(kit.down("up"));
  player.moving = Boolean(dx || dy) && !player.hidden;
  player.running = kit.down("run") && player.stamina > 0.02;
  if (player.moving) {
    const speed = (player.running ? 195 : 128) / (dx && dy ? Math.SQRT2 : 1);
    player.face = Math.atan2(dy, dx);
    walk(player, dx * speed * dt, dy * speed * dt, 12);
    player.step += dt * (player.running ? 12 : 8);
    if (Math.floor(player.step / Math.PI) !== Math.floor((player.step - dt * 12) / Math.PI)) kit.audio.noise({ length: 0.05, cutoff: 260, volume: 0.09 });
  }
  player.stamina = clamp(player.stamina + (player.moving && player.running ? -0.24 : 0.16) * dt, 0, 1);
  if (kit.hit("use")) use(nearest());
  if (kit.state !== "playing") return;
  monsters.forEach((monster) => { if (kit.state === "playing") moveMonster(monster, dt); });
  if (kit.state !== "playing" || !floor.escape) return;

  mist += Math.min(128, 78 + seconds * 1.1) * dt;
  if (Math.random() < dt * 2) kit.shake(5);
  if (player.x < mist) {
    hurt(null);
    if (kit.state === "playing" && player.safe > 2.4) mist -= 230;
  }
  const gate = things.find((thing) => thing.kind === "exit");
  if (kit.state === "playing" && Math.hypot(gate.x - player.x, gate.y - player.y) < 34) leave();
}

/* ---------- Drawing ---------- */

function drawThing(g, thing) {
  const { x, y } = thing;
  const time = kit.time;
  if (thing.kind === "door" && !thing.open) {
    g.box(x - 20, y - 20, 40, 40, "#5a3550");
    g.box(x - 15, y - 17, 30, 34, "#7a4a5e", 4);
    g.circle(x, y, 7, KEY_COLOURS[thing.lock]);
    g.box(x - 2, y, 4, 10, KEY_COLOURS[thing.lock]);
  } else if (thing.kind === "chest") {
    g.box(x - 17, y - 14, 34, 28, thing.open ? "#4b3548" : "#8a5a44", 4);
    g.box(x - 17, y - 14, 34, 9, thing.open ? "#2a1c30" : "#a8714f", 4);
    if (!thing.open) g.circle(x, y - 1, 4, "#ffd766");
  } else if (thing.kind === "wardrobe") {
    g.box(x - 18, y - 19, 36, 38, "#4a3a68", 4);
    g.box(x - 14, y - 15, 13, 30, "#5d4a82", 2);
    g.box(x + 1, y - 15, 13, 30, "#5d4a82", 2);
    if (player.hidden === thing) { g.circle(x - 5, y - 3, 3, "#fff"); g.circle(x + 5, y - 3, 3, "#fff"); }
  } else if (thing.kind === "note") {
    g.box(x - 9, y - 11, 18, 22, "#efe6cf", 2);
    [-5, 0, 5].forEach((row) => g.box(x - 6, y + row, 12, 1.5, "#8a7a66"));
  } else if (thing.kind === "candle") {
    g.box(x - 5, y - 4, 10, 17, "#efe6cf", 2);
    g.text(thing.symbol, x, y + 27, 11, "#d9cdf5");
    if (thing.lit) {
      g.glow(x, y - 10, 46, solved ? "#6fb7ffaa" : "#ffb347aa");
      g.oval(x, y - 11 + Math.sin(time * 14) * 1.2, 4, 8, solved ? "#9fd3ff" : "#ffd766");
    }
  } else if (thing.kind === "exit") {
    g.box(x - 18, y - 20, 36, 40, solved ? "#7fe0b0" : "#33284d", 4);
    g.box(x - 13, y - 15, 26, 35, solved ? "#d9ffee" : "#241b38", 3);
    g.text("EXIT", x, y - 23, 11, solved ? "#b9ffdc" : "#7a6b9a");
  }
}

function drawMonster(g, monster) {
  const { x, y } = monster;
  const angry = monster.chase > 0;
  const bob = Math.sin(kit.time * 4 + monster.homeX) * 3;
  if (monster.kind === "ghost") {
    g.glow(x, y, 42, angry ? "#ff5a6a66" : "#bfd0ff44");
    g.ctx.globalAlpha = 0.85;
    g.circle(x, y - 6 + bob, 14, "#e4e9ff");
    g.shape([x - 14, y - 6 + bob, x + 14, y - 6 + bob, x + 14, y + 16 + bob, x + 7, y + 10 + bob, x, y + 17 + bob, x - 7, y + 10 + bob, x - 14, y + 16 + bob], "#e4e9ff");
    g.ctx.globalAlpha = 1;
    [-5, 5].forEach((side) => g.oval(x + side, y - 7 + bob, 3, 4.5, angry ? "#e0203c" : "#2b2145"));
    g.oval(x, y + 2 + bob, 3, angry ? 6 : 3, "#2b2145");
  } else {
    for (let i = 0; i < 4; i++) {
      [-1, 1].forEach((side) => {
        const lift = Math.sin(kit.time * (angry ? 22 : 7) + i) * 4;
        g.line([x, y, x + side * 15, y - 13 + i * 7 + lift, x + side * 23, y - 6 + i * 9], "#120c1c", 3);
      });
    }
    g.circle(x, y, 11, "#1d1230");
    [-4, 0, 4].forEach((side) => g.circle(x + side, y - 4, 2, angry ? "#ff3b4e" : "#d98cff"));
  }
}

function drawPlayer(g) {
  if (player.hidden) return;
  if (player.safe > 0 && Math.floor(kit.time * 12) % 2) return;
  const { x, y, face } = player;
  const swing = player.moving ? Math.sin(player.step) * 5 : 0;
  g.oval(x, y + 14, 12, 5, "#00000066");
  g.oval(x - 5, y + 11 + swing * 0.6, 4, 5, "#33284d");
  g.oval(x + 5, y + 11 - swing * 0.6, 4, 5, "#33284d");
  g.box(x - 9, y - 4, 18, 16, "#e0a43a", 6);
  g.circle(x, y - 9, 9, "#f3cba5");
  g.oval(x, y - 14, 9.5, 5.5, "#5a3428");
  g.circle(x + Math.cos(face) * 12, y + 3 + Math.sin(face) * 8, 4, "#fff3b8");
}

function draw(g, view) {
  const { ctx } = g;
  const mapW = grid[0].length * TILE;
  const mapH = grid.length * TILE;
  const camX = mapW < view.w ? (mapW - view.w) / 2 : clamp(player.x - view.w / 2, 0, mapW - view.w);
  const camY = mapH < view.h ? (mapH - view.h) / 2 : clamp(player.y - view.h / 2, 0, mapH - view.h);
  g.box(0, 0, view.w, view.h, "#0b0814");
  ctx.save();
  ctx.translate(-camX, -camY);
  for (let ty = Math.max(0, Math.floor(camY / TILE)); ty < grid.length && ty * TILE < camY + view.h; ty++) {
    for (let tx = Math.max(0, Math.floor(camX / TILE)); tx < grid[0].length && tx * TILE < camX + view.w; tx++) {
      const x = tx * TILE;
      const y = ty * TILE;
      const wall = (floor.escape ? grid[ty][tx] === 1 : floor.map[ty][tx] === "#");
      if (wall) {
        g.box(x, y, TILE, TILE, "#2e2448");
        g.box(x, y, TILE, 7, "#46386c");
        if ((tx + ty) % 3 === 0) g.box(x + 8, y + 14, 24, 18, "#382c58", 3);
      } else {
        g.box(x, y, TILE, TILE, (tx + ty) % 2 ? "#4a3a4e" : "#524157");
        g.box(x, y + 19, TILE, 1.5, "#3c2e42");
      }
    }
  }
  things.forEach((thing) => drawThing(g, thing));
  drawPlayer(g);
  monsters.forEach((monster) => drawMonster(g, monster));
  if (floor.escape) {
    const edge = ctx.createLinearGradient(mist - 120, 0, mist + 30, 0);
    edge.addColorStop(0, "#5c0f2a");
    edge.addColorStop(1, "#5c0f2a00");
    ctx.fillStyle = edge;
    ctx.fillRect(camX - 20, 0, mist + 50 - camX, mapH);
    for (let i = 0; i < 8; i++) {
      const y = 45 + i * 40 + Math.sin(kit.time * 3 + i) * 12;
      [-6, 6].forEach((side) => g.circle(mist - 22 + side + Math.sin(kit.time * 5 + i * 2) * 10, y, 3.5, "#ffd0d8"));
    }
  }
  kit.drawParticles();
  ctx.restore();

  // Darkness, with holes cut for the torch and the candles
  const scale = 0.5;
  dark.width = Math.ceil(view.w * scale);
  dark.height = Math.ceil(view.h * scale);
  darkCtx.fillStyle = floor.escape ? "rgba(20,4,16,.72)" : "rgba(6,3,14,.94)";
  darkCtx.fillRect(0, 0, dark.width, dark.height);
  darkCtx.globalCompositeOperation = "destination-out";
  const hole = (x, y, r) => {
    const light = darkCtx.createRadialGradient((x - camX) * scale, (y - camY) * scale, 0, (x - camX) * scale, (y - camY) * scale, r * scale);
    light.addColorStop(0, "rgba(0,0,0,1)");
    light.addColorStop(0.55, "rgba(0,0,0,.8)");
    light.addColorStop(1, "rgba(0,0,0,0)");
    darkCtx.fillStyle = light;
    darkCtx.fillRect(0, 0, dark.width, dark.height);
  };
  const flicker = Math.sin(kit.time * 13) * 3 + (Math.random() < 0.01 ? -40 : 0);
  hole(player.x, player.y, (player.hidden ? 70 : player.light) + flicker);
  if (!player.hidden) hole(player.x + Math.cos(player.face) * 90, player.y + Math.sin(player.face) * 90, player.light * 0.8);
  things.forEach((thing) => { if (thing.lit || (thing.kind === "exit" && solved)) hole(thing.x, thing.y, 95); });
  darkCtx.globalCompositeOperation = "source-over";
  ctx.drawImage(dark, 0, 0, view.w, view.h);
  // Eyes shine in the dark
  monsters.forEach((monster) => {
    if (monster.chase > 0) [-5, 5].forEach((side) => g.circle(monster.x - camX + side, monster.y - camY - 7, 2.5, "#ff3b4e"));
  });

  const near = nearest();
  if (near && !player.hidden && kit.state === "playing") {
    const x = clamp(near.x - camX, 80, view.w - 80);
    const y = Math.max(40, near.y - camY - 34);
    g.box(x - 74, y - 16, 148, 23, "#000000c0", 8);
    g.text(`E  ${PROMPTS[near.kind]}`, x, y, 13, "#ffe9a8");
  }
  g.bar(12, view.h - 22, 110, 11, player.stamina, "#8fd3ff");
  if (saidFor > 0) wrap(g, said, view.w / 2, 30, Math.min(view.w - 40, 560));
}

function wrap(g, text, x, y, width) {
  g.ctx.font = "bold 15px 'Trebuchet MS', Arial, sans-serif";
  const lines = [""];
  text.split(" ").forEach((word) => {
    const last = lines.length - 1;
    if (g.ctx.measureText(`${lines[last]} ${word}`).width > width - 24) lines.push(word);
    else lines[last] = `${lines[last]} ${word}`.trim();
  });
  g.box(x - width / 2, y - 20, width, lines.length * 20 + 12, "#000000b8", 10);
  lines.forEach((line, i) => g.text(line, x, y + i * 20, 15, "#f3ecff"));
}

kit.ready();
