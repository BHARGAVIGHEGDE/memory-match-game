// Tricky Devil: walk to the door. The level will do its best to stop you.
const { create, clamp, pick } = ActionKit;
const T = 40; // one tile; levels are 20 tiles wide and their main floor is at 9
const FLOOR = 9;
const HALF_W = 11;
const HALF_H = 15;
const RUN = 210;
const JUMP = 600;
const GRAVITY = 1900;

/* ---------- Levels ----------
   Everything is measured in tiles and nothing is random, so each trick can be learned.
   things: solid blocks, spikes and so on. "id" lets a trap refer to one.
   traps:  { x: [from, to], y: [from, to], after: trap that must come first, hits: n, act: [...] }
           Each fires once per attempt, when the player's middle is inside.
   act:    ["move", id, dx, dy, tiles per second, delay], ["show", id], ["hide", id], ["reverse", on],
           ["wind", speed], ["dark"], ["hit"], ["say", text] */
const solid = (x, y, w, h, more) => ({ kind: "solid", x, y, w, h, ...more });
const ground = (x, w, more) => solid(x, FLOOR, w, 4, more);
const ceiling = () => solid(0, -2, 20, 3);
const fake = (x, y, w, h) => ({ kind: "fake", x, y, w, h });
const ghost = (x, y, w, h) => solid(x, y, w, h, { ghost: true });
const spikes = (x, y, w, more) => ({ kind: "spike", x, y: y - 0.7, w, h: 0.7, dir: 1, ...more });
const hanging = (x, y, w, more) => ({ kind: "spike", x, y, w, h: 0.7, dir: -1, ...more });
const buried = (id, x, w = 1) => spikes(x, FLOOR + 0.8, w, { id });
const rise = (id) => ["move", id, 0, -0.8, 9];
const door = (x, y = FLOOR, more) => ({ kind: "door", id: "door", x: x - 0.4, y: y - 1.2, w: 0.8, h: 1.2, ...more });
const mimic = (id, x, y) => ({ kind: "mimic", id, x: x - 0.4, y: y - 1.2, w: 0.8, h: 1.2 });
const saw = (x, y, r, more) => ({ kind: "saw", x: x - r, y: y - r, w: r * 2, h: r * 2, ...more });
const spring = (id, x, power) => ({ kind: "spring", id, x: x - 0.5, y: FLOOR - 0.35, w: 1, h: 0.35, power });
const flipper = (x, y, dir) => ({ kind: "flip", x: x - 0.6, y: dir > 0 ? y - 0.3 : y, w: 1.2, h: 0.3, dir });
const button = (id, x, y) => ({ kind: "button", id, x: x - 0.5, y: y - 0.25, w: 1, h: 0.25 });
// Shots stop short of the starting place, so nobody is hit before they move.
// shoot: [distance, seconds per trip, head start 0-1]; loop: [dx, dy, seconds, head start 0-1]
const dart = (y, shoot, more) => ({ kind: "dart", x: shoot[0] < 0 ? 20.5 : -1.3, y: y - 0.15, w: 0.8, h: 0.3, shoot, ...more });
const fire = (id, y, shoot) => ({ kind: "fire", id, x: 15.4, y: y - 0.35, w: 0.7, h: 0.7, shoot });

const LEVELS = [
  { name: "Just Walk", hint: "The floor only falls when you get close. Jump early.", start: [1.5, 9],
    things: [ground(0, 9), ground(9, 3, { id: "a" }), ground(12, 3), ground(15, 1.6, { id: "b" }), ground(16.6, 4), door(18.5)],
    traps: [{ x: [8.1, 20], act: [["move", "a", 0, 6, 24]] }, { x: [14.1, 20], act: [["move", "b", 0, 6, 24]] }] },

  { name: "Look Up", hint: "Step forward to make them fall, then wait.", start: [1.5, 9],
    things: [ground(0, 20), hanging(6, 1, 1, { id: "a" }), hanging(10, 1, 1, { id: "b" }), hanging(13.6, 1, 2, { id: "c" }), hanging(17, 1, 1, { id: "d" }), ceiling(), door(18.6)],
    traps: [{ x: [4.1, 20], act: [["move", "a", 0, 12, 15]] }, { x: [8.1, 20], act: [["move", "b", 0, 12, 15]] },
      { x: [12.2, 20], act: [["move", "c", 0, 12, 15]] }, { x: [15.8, 20], act: [["move", "d", 0, 12, 22]] }] },

  { name: "Shy Door", hint: "The door gets tired after three runs. Keep an eye on the floor.", start: [2, 9],
    things: [buried("s", 7.6), ground(0, 20), door(18.5)],
    traps: [{ x: [16.2, 20], act: [["move", "door", -16, 0, 16], ["say", "Too slow!"]] },
      { x: [0, 4.6], after: 0, act: [["move", "door", 9, 0, 16], ["say", "Nope!"]] },
      { x: [6, 20], after: 1, act: [rise("s")] },
      { x: [9.8, 20], after: 1, act: [["move", "door", 0, -2, 9]] }] },

  { name: "Sharp Surprise", hint: "Hold jump for a full leap. After you land, stop and wait for the next spikes before you go on.", start: [1.5, 9],
    things: [buried("a", 5.5, 0.8), buried("b", 10, 0.8), buried("c", 14.5, 0.8), ground(0, 20), door(18.5)],
    traps: [{ x: [3.8, 20], act: [rise("a")] }, { x: [8, 20], act: [rise("b")] }, { x: [12.5, 20], act: [rise("c")] }] },

  { name: "Trust Issues", hint: "One ledge isn't real. Another is real but shy: look for the sparkles.", start: [1.5, 9],
    things: [ground(0, 4), solid(5.5, 8, 2, 0.6), fake(9, 8, 2, 0.6), ghost(8.8, 6.3, 2.4, 0.6), solid(12.6, 8, 2, 0.6), ground(16, 4), door(18.5)], traps: [] },

  { name: "Saw It Coming", hint: "Never stop. Jump the wall as it rises.", start: [2.5, 9],
    things: [saw(-2, 8.4, 0.9, { id: "saw" }), solid(16, 9.2, 0.8, 2, { id: "w" }), buried("s", 14), solid(8, 8, 1, 1.2), ground(0, 11), ground(13, 7), door(18.5)],
    traps: [{ x: [4, 20], act: [["move", "saw", 32, 0, 6], ["say", "Run!"]] }, { x: [12.6, 20], act: [rise("s")] }, { x: [14.6, 20], act: [["move", "w", 0, -1.7, 9]] }] },

  { name: "Boing", hint: "Skip the first spring. Chase the second one.", start: [1.5, 9],
    things: [hanging(4.5, 1, 4), ceiling(), ground(0, 20), spring("a", 6.5, 1120), spring("b", 11.5, 1010), spikes(16, 9, 4), solid(15.5, 4.2, 4.5, 0.8), door(18.6, 4.2)],
    traps: [{ x: [9.9, 20], act: [["move", "b", 2, 0, 12]] }] },

  { name: "Wrong Way", hint: "In purple light, left is right. It doesn't last for ever.", start: [1.5, 9],
    things: [ground(0, 9), ground(11, 9), spikes(13.2, 9, 1), buried("s", 17), door(18.8)],
    traps: [{ x: [6, 20], act: [["reverse", true], ["say", "Left is the new right"]] }, { x: [14.9, 20], act: [["reverse", false], ["say", "Just kidding"]] }, { x: [15.7, 20], act: [rise("s")] }] },

  { name: "Heavy Lids", hint: "Go when a block is on its way up. The last one is only pretending to sleep.", start: [1.5, 9],
    things: [solid(4.5, -4, 2, 9, { loop: [0, 4, 2.4, 0], face: true }), solid(8.5, -4, 2, 9, { loop: [0, 4, 2.4, 0.4], face: true }), solid(12.5, -4, 2, 9, { loop: [0, 4, 2, 0.75], face: true }),
      solid(16, -4, 1.6, 9, { id: "z", face: true, asleep: true }), ground(0, 20), door(18.7)],
    traps: [{ x: [15.1, 20], act: [["move", "z", 0, 4, 26], ["move", "z", 0, -4, 5, 0.7]] }] },

  { name: "Head Over Heels", hint: "Arrows flip gravity. The ceiling has spikes too.", start: [1.5, 9],
    things: [hanging(9.8, 0.2, 1, { id: "s" }), ceiling(), buried("t", 17), ground(0, 8), ground(14, 6), spikes(8, 11.2, 6), flipper(6.5, 9, 1), flipper(15, 1, -1), door(18.7)],
    traps: [{ x: [8.4, 20], y: [0, 4], act: [["move", "s", 0, 0.8, 9]] }, { x: [15.3, 20], y: [7, 10], act: [rise("t")] }] },

  { name: "Key Things First", hint: "The key moves twice. Then the walk back to the door has a surprise.", start: [1.5, 9],
    things: [buried("s", 9), ground(0, 20), solid(12.5, 7.1, 2, 0.5), solid(15.6, 5.2, 2.4, 0.5), { kind: "key", id: "key", x: 9.7, y: 7.9, w: 0.7, h: 0.7 }, door(18.7, 9, { locked: true })],
    traps: [{ x: [8.2, 20], act: [["move", "key", 7, -3.8, 14], ["say", "Mine!"]] },
      { x: [14.9, 20], y: [0, 5.4], after: 0, act: [["move", "key", -13.7, 2.2, 16], ["say", "Fetch!"]] },
      { x: [7, 11], after: 1, act: [rise("s")] }] },

  { name: "Going Up", hint: "Leave the lift before the top, and jump far.", start: [1.5, 9],
    things: [buried("pit", 30), hanging(7.5, 1, 4), ceiling(), ground(0, 8), solid(8.2, 9, 3, 0.6, { id: "lift" }), spikes(13, 4.6, 1, { id: "s" }), solid(13, 3.8, 7, 9), door(18.5, 3.8)],
    traps: [{ x: [8.6, 11.2], y: [7, 9], act: [["move", "lift", 0, -7.2, 3.2], ["say", "Going up!"]] }, { x: [11.3, 20], y: [0, 4.5], act: [["move", "s", 0, -0.8, 12]] }] },

  { name: "The Hole Truth", hint: "The hole moves three times. Jump when it comes for you.", start: [1.5, 9],
    things: [ground(-12, 19, { id: "l", slip: true }), ground(9.5, 26, { id: "r", slip: true }), door(18.7)],
    traps: [{ x: [5.4, 20], act: [["move", "l", 3, 0, 14], ["move", "r", 3, 0, 14]] },
      { x: [8.6, 20], after: 0, act: [["move", "l", -4, 0, 14], ["move", "r", -4, 0, 14]] },
      { x: [12.6, 20], after: 1, act: [["move", "l", 8.5, 0, 24], ["move", "r", 8.5, 0, 24]] }] },

  { name: "Lights Out", hint: "Take a good look at the level before you move.", start: [1.5, 9],
    things: [ground(0, 6), ground(8, 6.5), spikes(10.7, 9, 1), solid(13, 7.6, 1.5, 1.6), ground(16.6, 4), door(18.6)],
    traps: [{ x: [3.4, 20], act: [["dark"], ["say", "Good night"]] }] },

  { name: "Pick a Door", hint: "Doors that blink are hungry. The real one is where you'd never look.", start: [4, 9],
    things: [ground(0, 20), solid(12, 7, 2.5, 0.5), solid(16, 5.2, 4, 0.5), solid(8, 5.2, 2.6, 0.5), solid(0, 3.6, 5.6, 0.5), mimic("m", 18.6, 9), mimic("n", 18.6, 5.2), door(1.6, 3.6)],
    traps: [{ x: [15.4, 20], y: [6, 9], act: [["move", "m", -3.4, 0, 13], ["say", "Yum!"]] }, { x: [16, 20], y: [0, 5.2], act: [["move", "n", -2.4, 0, 13], ["say", "Yum!"]] }] },

  { name: "Bad Weather", hint: "The wind turns round. Hold back when it's behind you.", start: [1.5, 9],
    things: [ground(0, 5), ground(7, 3), ground(13.4, 7), spikes(15.8, 9, 1), door(18.6)],
    traps: [{ x: [3, 20], act: [["wind", -80]] }, { x: [8.2, 20], act: [["wind", 110], ["say", "Whoosh!"]] }, { x: [17, 20], act: [["wind", -130]] }] },

  { name: "Dart Practice", hint: "Hop the low darts and stay down for the high ones. One comes from behind.", start: [1, 9],
    things: [dart(8.5, [-18.4, 2.1, 0.1]), dart(8.5, [-18.4, 2.1, 0.6]), dart(6.9, [-18.4, 2.7, 0.35]), dart(8.5, [0, 1, 0], { id: "back" }), ground(0, 9), ground(11, 9), solid(5.5, 8, 1, 1.2), door(18.7)],
    traps: [{ x: [12, 20], act: [["move", "back", 24, 0, 11], ["say", "Behind you!"]] }] },

  { name: "Low Ceiling", hint: "Go, go, go! The wall in the middle needs a full jump.", start: [1.5, 9],
    things: [hanging(0, 0, 20, { id: "teeth" }), solid(0, -9, 20, 9, { id: "roof" }), solid(6, 8, 1, 1.2), solid(10, 9.2, 1, 3, { id: "w" }), ground(0, 14), ground(16, 4), door(18.7)],
    traps: [{ x: [2.6, 20], act: [["move", "teeth", 0, 8.3, 1.75], ["move", "roof", 0, 8.3, 1.75], ["say", "Mind your head"]] }, { x: [8.3, 20], act: [["move", "w", 0, -2, 9]] }] },

  { name: "Greatest Hits", hint: "Falling floor, purple light, falling spikes, shy door. You've beaten them all before.", start: [1.5, 9],
    things: [buried("s", 11), hanging(15, 1, 1.4, { id: "h" }), ceiling(), ground(0, 5), ground(5, 2.5, { id: "a" }), ground(7.5, 13), door(18.6)],
    traps: [{ x: [4.1, 20], act: [["move", "a", 0, 6, 24]] }, { x: [8.4, 20], act: [["reverse", true]] }, { x: [9.7, 20], act: [rise("s")] },
      { x: [13.2, 20], act: [["reverse", false], ["move", "h", 0, 12, 16]] }, { x: [16.8, 20], act: [["move", "door", -9.1, 0, 16], ["say", "One more time!"]] }] },

  { name: "The Devil Himself", hint: "Press all three red buttons. Then remember what doors are like here.", start: [1, 9],
    things: [ceiling(), ground(0, 20), solid(3, 7, 2.6, 0.5), solid(7.4, 5.1, 2.6, 0.5), solid(11.6, 6.9, 2.4, 0.5), button("x", 4.3, 7), button("y", 8.7, 5.1), button("z", 12.8, 6.9),
      { kind: "devil", id: "devil", x: 16, y: 6.4, w: 2.2, h: 2.6 }, fire("f", 8.5, [-13, 1.6, 0.1]), fire("g", 5.9, [-13, 2.5, 0]), door(18.6, 9, { off: true })],
    traps: [{ x: [3.7, 4.9], y: [6, 7], act: [["hide", "x"], ["hit"], ["say", "Ow!"]] }, { x: [8.1, 9.3], y: [4, 5.1], act: [["hide", "y"], ["hit"], ["say", "Stop that!"]] },
      { x: [12.2, 13.4], y: [5.8, 6.9], act: [["hide", "z"], ["hit"], ["say", "Hey!"]] },
      { hits: 3, act: [["hide", "devil"], ["hide", "f"], ["hide", "g"], ["show", "door"], ["say", "Noooo!"]] },
      { x: [16.6, 20], after: 3, act: [["move", "door", -17, 0, 15], ["say", "Hee hee!"]] }] }
];
const TAUNTS = ["Ha ha!", "So close!", "Again?", "Oops!", "My favourite part!", "Did that hurt?", "Classic.", "Hee hee!", "You trusted me?"];
// Five levels to each colour scheme: sky, sky, block, block edge
const COLOURS = [["#ffb36b", "#ff6f61", "#5a1f3d", "#8f3355"], ["#c98bff", "#6a4bd0", "#2b1a5c", "#51359a"], ["#6fd6c4", "#2a7f9a", "#0f3350", "#21618a"], ["#ff5a4a", "#7a1030", "#260a1c", "#6b1a35"]];
const DEADLY = ["spike", "saw", "dart", "fire", "devil", "mimic"];

let level, colours, world, deaths = 0, playing = -1, taunt;

const kit = create({
  key: "tricky-devil-save",
  title: "Tricky Devil",
  intro: "All you have to do is reach the door. The floor, the ceiling, the spikes and even the door are on the devil's side. You will fall for it. Then you'll know better.",
  how: [["← → / A D", "run"], ["↑ / W / Space", "jump; hold for a higher jump"], ["P / Esc", "pause"]],
  actions: { left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"], jump: ["ArrowUp", "KeyW", "Space"] },
  pad: { left: [["left", "◀"], ["right", "▶"]], right: [["jump", "Jump"]] },
  levels: { count: LEVELS.length, word: "Level", name: (i) => LEVELS[i].name },
  mood: { notes: [48, 0, 55, 0, 51, 0, 54, 53, 48, 0, 55, 0, 58, 57, 54, 0], beat: 0.21, wave: "triangle", volume: 0.035 },
  start, update, draw, hud
});
if (!Array.isArray(kit.progress.scores)) kit.progress.scores = [];

function start(i) {
  level = LEVELS[i];
  colours = COLOURS[Math.floor(i / 5)];
  if (playing !== i) deaths = 0; // restarting a level keeps its count
  playing = i;
  reset();
  kit.message(`Level ${i + 1}: ${level.name}`);
}

function reset() {
  world = {
    things: level.things.map((thing) => {
      const [x, y, w, h] = [thing.x, thing.y, thing.w, thing.h].map((value) => value * T);
      return { ...thing, x, y, w, h, homeX: x, homeY: y, goalX: x, goalY: y, speed: 0, seen: !thing.ghost };
    }),
    fired: level.traps.map(() => false),
    queue: [], clock: 0, hits: 0, wind: 0, reverse: false, dark: false, key: false, dead: 0, won: 0, say: "", sayTime: 0,
    p: { x: level.start[0] * T, y: level.start[1] * T - HALF_H, vx: 0, vy: 0, down: 1, ground: -1, coyote: 0, buffer: 0, flipWait: 0, face: 1, step: 0, squash: 0, cut: false }
  };
}

const total = () => kit.progress.scores.reduce((sum, score) => sum + (score || 0), 0);

function hud() {
  return [["Level", `${kit.level + 1}/${LEVELS.length}`], ["Deaths", deaths], ["Total", total()]];
}

/* ---------- Rules ---------- */

const touches = (p, box, trim = 0.01) => p.x + HALF_W > box.x + trim && p.x - HALF_W < box.x + box.w - trim && p.y + HALF_H > box.y + trim && p.y - HALF_H < box.y + box.h - trim;
const isWall = (thing) => thing.kind === "solid" && !thing.off;

function say(text) {
  world.say = text;
  world.sayTime = 1.4;
}

function die() {
  if (world.dead || world.won) return;
  world.dead = 0.6;
  deaths++;
  taunt = pick(TAUNTS);
  kit.shake(10);
  kit.burst(world.p.x, world.p.y, { count: 26, colours: ["#fff", "#ffc4dc", "#ff7fae"], speed: 230, gravity: 500, life: 0.7 });
  kit.audio.tone(420, { to: 70, length: 0.3, type: "square", volume: 0.07 });
  kit.audio.tone(300, { to: 240, length: 0.09, type: "sawtooth", volume: 0.04, delay: 0.3 });
  kit.audio.tone(280, { to: 200, length: 0.14, type: "sawtooth", volume: 0.04, delay: 0.42 });
}

function act([what, id, dx, dy, speed, delay]) {
  const thing = world.things.find((one) => one.id === id);
  if (what === "move" && delay) { world.queue.push({ at: world.clock + delay, action: ["move", id, dx, dy, speed] }); return; }
  if (what === "move") {
    thing.goalX += dx * T;
    thing.goalY += dy * T;
    thing.speed = speed * T;
    kit.audio.noise({ length: 0.12, cutoff: 900, volume: 0.12 });
  } else if (what === "show") thing.off = false;
  else if (what === "hide") {
    thing.off = true;
    kit.burst(thing.x + thing.w / 2, thing.y + thing.h / 2, { count: thing.kind === "devil" ? 60 : 12, colours: ["#ff5a4a", "#ffd23d", "#fff"], speed: 220 });
  } else if (what === "reverse") world.reverse = id;
  else if (what === "wind") world.wind = id;
  else if (what === "dark") world.dark = true;
  else if (what === "hit") {
    world.hits++;
    kit.shake(12);
    kit.audio.tone(180, { to: 60, length: 0.35, type: "square", volume: 0.09 });
  } else if (what === "say") say(id);
}

function springTraps() {
  const x = world.p.x / T;
  const y = (world.p.y + HALF_H) / T - 0.01;
  level.traps.forEach((trap, i) => {
    if (world.fired[i]) return;
    if (trap.after !== undefined && !world.fired[trap.after]) return;
    if (trap.hits && world.hits < trap.hits) return;
    if (trap.x && (x < trap.x[0] || x > trap.x[1])) return;
    if (trap.y && (y < trap.y[0] || y > trap.y[1])) return;
    world.fired[i] = true;
    trap.act.forEach(act);
  });
  world.queue = world.queue.filter(({ at, action }) => {
    if (at > world.clock) return true;
    act(action);
    return false;
  });
}

function moveThing(thing, i, dt) {
  const { p } = world;
  const { x, y } = thing;
  if (thing.loop) {
    const [dx, dy, period, phase] = thing.loop;
    const part = (1 - Math.cos((world.clock / period + phase) * Math.PI * 2)) / 2;
    thing.x = thing.homeX + dx * T * part;
    thing.y = thing.homeY + dy * T * part;
  } else if (thing.shoot && thing.shoot[0]) {
    const [distance, period, phase] = thing.shoot;
    thing.x = thing.homeX + distance * T * ((world.clock / period + phase) % 1);
  } else {
    const dx = thing.goalX - x;
    const dy = thing.goalY - y;
    const left = Math.hypot(dx, dy);
    if (!left) return;
    const part = Math.min(1, thing.speed * dt / left);
    thing.x = part === 1 ? thing.goalX : x + dx * part;
    thing.y = part === 1 ? thing.goalY : y + dy * part;
  }
  if (!isWall(thing)) return;
  // Blocks carry whoever stands on them, and push or squash whoever is in the way
  const dx = thing.x - x;
  const dy = thing.y - y;
  if (p.ground === i && !thing.slip) { p.x += dx; p.y += dy; }
  if (!touches(p, thing)) return;
  if (Math.abs(dx) > Math.abs(dy)) p.x = dx > 0 ? thing.x + thing.w + HALF_W : thing.x - HALF_W;
  else p.y = dy > 0 ? thing.y + thing.h + HALF_H : thing.y - HALF_H;
  if (world.things.some((other) => other !== thing && isWall(other) && touches(p, other, 1))) die();
}

function movePlayer(dt) {
  const { p } = world;
  let dir = Number(kit.down("right")) - Number(kit.down("left"));
  if (world.reverse) dir = -dir;
  if (dir) p.face = dir;
  p.vx += (dir * RUN - p.vx) * Math.min(1, dt * (p.ground >= 0 ? 20 : 13));
  p.step += Math.abs(p.vx) * dt * 0.08;
  p.coyote = p.ground >= 0 ? 0.08 : p.coyote - dt;
  p.buffer = kit.hit("jump") ? 0.11 : p.buffer - dt;
  p.flipWait -= dt;
  p.squash = Math.max(0, p.squash - dt * 5);
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -JUMP * p.down;
    p.buffer = 0;
    p.coyote = 0;
    p.cut = true;
    kit.audio.tone(330, { to: 620, length: 0.11, type: "sine", volume: 0.06 });
  }
  if (p.cut && p.vy * p.down < 0 && !kit.down("jump")) { p.vy *= 0.45; p.cut = false; } // let go early for a short hop

  p.x = clamp(p.x + (p.vx + world.wind) * dt, HALF_W, 20 * T - HALF_W);
  for (const thing of world.things) {
    if (!isWall(thing) || !touches(p, thing)) continue;
    thing.seen = true;
    p.x = p.x < thing.x + thing.w / 2 ? thing.x - HALF_W : thing.x + thing.w + HALF_W;
    p.vx = 0;
  }

  const landing = p.ground < 0;
  p.vy = clamp(p.vy + GRAVITY * p.down * dt, -1200, 1200);
  const dy = p.vy * dt;
  p.y += dy;
  p.ground = -1;
  world.things.forEach((thing, i) => {
    if (!isWall(thing) || !touches(p, thing)) return;
    thing.seen = true;
    p.y = dy > 0 ? thing.y - HALF_H : thing.y + thing.h + HALF_H;
    if (dy * p.down > 0) p.ground = i;
    p.vy = 0;
  });
  if (landing && p.ground >= 0) p.squash = 1;
}

function meet(thing) {
  const { p } = world;
  if (thing.off) return;
  if (DEADLY.includes(thing.kind)) {
    if (thing.kind === "saw") {
      const r = thing.w / 2;
      const dx = Math.max(0, Math.abs(p.x - thing.x - r) - HALF_W);
      const dy = Math.max(0, Math.abs(p.y - thing.y - r) - HALF_H);
      if (Math.hypot(dx, dy) < r - 4) die();
    } else if (touches(p, thing, thing.kind === "devil" ? 12 : 6)) die();
    return;
  }
  if (!touches(p, thing)) return;
  if (thing.kind === "spring" && p.vy >= 0) {
    p.vy = -thing.power;
    p.cut = false;
    p.ground = -1;
    p.coyote = 0;
    thing.bounce = 1;
    kit.audio.tone(200, { to: 900, length: 0.22, type: "sine", volume: 0.09 });
  } else if (thing.kind === "flip" && p.flipWait <= 0 && p.down === thing.dir) {
    p.down *= -1;
    p.flipWait = 0.4;
    p.coyote = 0;
    kit.audio.tone(p.down > 0 ? 700 : 260, { to: p.down > 0 ? 260 : 700, length: 0.25, type: "sine", volume: 0.09 });
  } else if (thing.kind === "key" && thing.x === thing.goalX && thing.y === thing.goalY) {
    thing.off = true;
    world.key = true;
    kit.audio.tone(880, { to: 1500, length: 0.2, volume: 0.07 });
    kit.burst(p.x, p.y, { colours: ["#ffd23d", "#fff"] });
  } else if (thing.kind === "door" && Math.abs(p.x - thing.x - thing.w / 2) < 14 && thing.x === thing.goalX && thing.y === thing.goalY) {
    if (thing.locked && !world.key) { if (world.sayTime <= 0) say("Locked!"); return; }
    world.won = 0.6;
    kit.audio.tone(520, { to: 1040, length: 0.3, type: "sine", volume: 0.09 });
    kit.burst(p.x, p.y, { count: 24, colours: ["#ffd23d", "#fff", "#9affd0"], speed: 160 });
  }
}

function finish() {
  const i = kit.level;
  const { progress } = kit;
  progress.scores[i] = Math.max(progress.scores[i] || 0, Math.max(20, 100 - deaths * 5));
  const died = deaths;
  playing = -1;
  if (i === LEVELS.length - 1) {
    kit.end(true, { title: "You out-tricked the devil!", lines: [`You died ${died} ${died === 1 ? "time" : "times"} on the last level.`, "Every level has its own score, so go back and try them without dying."], score: total(), last: true });
    return;
  }
  progress.best = Math.max(progress.best, total());
  progress.unlocked = Math.max(progress.unlocked, i + 1);
  GameKit.save("tricky-devil-save", progress);
  kit.begin(i + 1);
}

function update(dt) {
  if (world.won) {
    world.won -= dt;
    if (world.won <= 0) finish();
    return;
  }
  if (world.dead) {
    world.dead -= dt;
    if (world.dead > 0) return;
    reset();
    if (deaths >= 4) kit.message(`💡 ${level.hint}`);
    return;
  }
  world.clock += dt;
  world.sayTime -= dt;
  world.things.forEach((thing, i) => moveThing(thing, i, dt));
  movePlayer(dt);
  springTraps();
  for (const thing of world.things) meet(thing);
  if (world.p.y > 12 * T || world.p.y < -T) die();
}

/* ---------- Drawing ---------- */

function drawPlayer(g) {
  const { ctx } = g;
  const { p } = world;
  if (world.dead) return;
  const gone = world.won ? clamp(world.won / 0.6, 0, 1) : 1;
  const run = p.ground >= 0 ? Math.min(1, Math.abs(p.vx) / RUN) : 0;
  const stretch = p.ground >= 0 ? -p.squash * 0.18 : Math.min(0.18, Math.abs(p.vy) / 4000);
  ctx.save();
  ctx.translate(p.x, p.y + HALF_H * p.down);
  ctx.scale(p.face * gone * (1 - stretch), p.down * gone * (1 + stretch));
  const swing = Math.sin(p.step * 2) * 5 * run;
  g.line([-5, -6, -5 - swing, -1], "#c2447c", 5);
  g.line([5, -6, 5 + swing, -1], "#c2447c", 5);
  g.box(-13, -32, 26, 28, "#fff", 11);
  g.box(-11, -30, 22, 24, "#ff9ac4", 9);
  g.oval(2, -21, 3, p.ground < 0 ? 5 : 4, "#2a1020");
  g.oval(9, -21, 2.6, p.ground < 0 ? 5 : 4, "#2a1020");
  g.circle(3, -23, 1.2, "#fff");
  g.circle(9.6, -23, 1.1, "#fff");
  if (p.ground < 0) g.oval(6, -12, 2.6, 3, "#8a2350");
  else g.line([3, -13, 6, -11.5, 9, -13], "#8a2350", 1.8);
  ctx.strokeStyle = "#ffe27a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -39 + Math.sin(kit.time * 4), 9, 3, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawDoor(g, { x, y, w, h, locked, kind }) {
  g.glow(x + w / 2, y + h / 2, 52, "#fff3b088");
  g.box(x - 4, y - 5, w + 8, h + 5, "#fff3d6", 14);
  g.box(x, y, w, h, "#8a4a2a", 11);
  g.box(x + 5, y + 7, w - 10, h - 12, "#b5683c", 7);
  g.circle(x + w - 9, y + h * 0.58, 3, "#ffd23d");
  if (locked && !world.key) {
    g.box(x + 8, y + 20, 16, 14, "#ffd23d", 3);
    g.circle(x + 16, y + 26, 2.5, "#5a3210");
  }
  if (kind !== "mimic") return;
  const lunging = world.sayTime > 0 && world.say === "Yum!";
  if (lunging || kit.time % 2.6 < 0.35) { // the giveaway: it blinks
    [11, 21].forEach((dx) => { g.circle(x + dx, y + 16, 5, "#fff"); g.circle(x + dx - 1.5, y + 16, 2.2, "#c01030"); });
  }
  if (lunging) for (let i = 0; i < 4; i++) g.shape([x + 4 + i * 6, y + 28, x + 10 + i * 6, y + 28, x + 7 + i * 6, y + 38], "#fff");
}

function devilFace(g, x, y, size, mood) {
  const { ctx } = g;
  const { p } = world;
  const look = Math.atan2(p.y - y, p.x - x);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  [-1, 1].forEach((side) => g.shape([side * 14, -22, side * 34, -50, side * 32, -14], "#ffe3b8"));
  g.oval(0, 0, 38, 33, "#e02f45");
  g.oval(0, 9, 30, 22, "#f0485a");
  [-1, 1].forEach((side) => {
    g.oval(side * 14, -5, 9, mood === "laugh" ? 4 : 10, "#fff6d6");
    g.circle(side * 14 + Math.cos(look) * 4, -5 + Math.sin(look) * (mood === "laugh" ? 1 : 4), 4, "#3a0614");
    g.line([side * 24, -20, side * 6, -13], "#3a0614", 4);
  });
  if (mood === "hurt") g.oval(0, 17, 8, 8, "#3a0614");
  else {
    g.shape([-19, 10, 0, 14, 19, 10, 12, 24, 0, mood === "laugh" ? 30 : 26, -12, 24], "#3a0614");
    [-10, 0, 10].forEach((dx) => g.shape([dx - 4, 12, dx + 4, 12, dx, 18], "#fff"));
  }
  ctx.restore();
}

function drawThing(g, thing) {
  const { ctx } = g;
  const { kind, x, y, w, h } = thing;
  if (thing.off) return;
  if (kind === "solid" && !thing.seen) {
    // A shy ledge gives itself away with a few sparkles
    for (let i = 0; i < 4; i++) g.circle(x + (i + 0.5) * w / 4, y + 5 + Math.sin(i * 9) * 4, 1 + Math.max(0, Math.sin(kit.time * 3 + i * 2)) * 2.2, "#fff");
  } else if (kind === "solid" || kind === "fake") {
    g.box(x, y, w, h, colours[2], kind === "fake" || h < T ? 5 : 0);
    g.box(x, y, w, 5, colours[3]);
    if (thing.face) {
      const shut = thing.asleep && thing.y === thing.homeY;
      const mid = x + w / 2;
      g.box(x, y + h - 6, w, 6, colours[3]);
      [-14, 14].forEach((dx) => {
        if (shut) g.line([mid + dx - 6, y + h - 40, mid + dx + 6, y + h - 40], "#ffe3b8", 3);
        else { g.circle(mid + dx, y + h - 40, 7, "#fff6d6"); g.circle(mid + dx, y + h - 37, 3, "#3a0614"); }
      });
      g.line([mid - 10, y + h - 20, mid + 10, y + h - 20], "#ffe3b8", 3);
      if (shut) g.text("z", mid + 22, y + h - 52 + Math.sin(kit.time * 2) * 3, 16, "#ffe3b8");
    }
  } else if (kind === "spike") {
    const count = Math.max(1, Math.round(w / 13));
    const step = w / count;
    const base = thing.dir > 0 ? y + h : y;
    const tip = thing.dir > 0 ? y : y + h;
    for (let i = 0; i < count; i++) {
      g.shape([x + i * step, base, x + (i + 0.5) * step, tip, x + (i + 1) * step, base], "#f3f0ff");
      g.shape([x + (i + 0.5) * step, base, x + (i + 0.5) * step, tip, x + (i + 1) * step, base], "#b9b0d8");
    }
  } else if (kind === "saw") {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(kit.time * 9);
    const points = [];
    for (let i = 0; i < 24; i++) { const r = i % 2 ? w / 2 - 7 : w / 2; points.push(Math.cos(i * Math.PI / 12) * r, Math.sin(i * Math.PI / 12) * r); }
    g.shape(points, "#e6e2f5");
    g.circle(0, 0, w * 0.28, "#a59cc4");
    g.circle(0, 0, 5, "#3a2a55");
    ctx.restore();
  } else if (kind === "door" || kind === "mimic") drawDoor(g, thing);
  else if (kind === "spring") {
    thing.bounce = Math.max(0, (thing.bounce || 0) - 0.05);
    const up = thing.bounce * 16;
    g.line([x + 8, y + h, x + w - 8, y + h - 4 - up / 2, x + 8, y + 5 - up], "#d8d3ea", 3);
    g.box(x, y - up, w, 7, "#ffd23d", 3);
  } else if (kind === "flip") {
    const mid = x + w / 2;
    g.glow(mid, y + h / 2, 42, "#9affd0aa");
    g.box(x, y, w, h, "#38c793", 4);
    const at = y + h / 2 - thing.dir * (22 + Math.sin(kit.time * 5) * 4);
    g.shape([mid - 9, at, mid + 9, at, mid, at - thing.dir * 12], "#c9ffe6");
  } else if (kind === "key") {
    const at = y + 8 + Math.sin(kit.time * 4) * 3;
    g.glow(x + 14, at, 36, "#ffd23daa");
    g.circle(x + 7, at, 8, "#ffd23d");
    g.circle(x + 7, at, 3.5, colours[1]);
    g.line([x + 14, at, x + 28, at, x + 28, at + 6], "#ffd23d", 4);
    g.line([x + 22, at, x + 22, at + 5], "#ffd23d", 4);
  } else if (kind === "button") {
    g.box(x + 4, y - 4, w - 8, h + 4, "#ff2f45", 5);
    g.box(x, y + h - 5, w, 5, "#fff3d6", 2);
  } else if (kind === "dart") {
    const back = thing.shoot[0] === 0;
    const tip = back ? x + w : x;
    const tail = back ? x : x + w;
    g.line([tip, y + h / 2, tail, y + h / 2], "#fff", 4);
    g.shape([tip, y + h / 2, tip + (back ? -12 : 12), y - 2, tip + (back ? -12 : 12), y + h + 2], "#ffd23d");
    g.shape([tail, y - 3, tail + (back ? 8 : -8), y + h / 2, tail, y + h + 3], "#ff5a4a");
  } else if (kind === "fire") {
    const mid = y + h / 2;
    g.glow(x + w / 2, mid, 40, "#ffb13daa");
    g.shape([x + 8, y + 1, x + w + 20 + Math.sin(kit.time * 30) * 5, mid, x + 8, y + h - 1], "#ff7a2f");
    g.circle(x + w / 2, mid, w / 2, "#ff5a2a");
    g.circle(x + w / 2 - 2, mid, w / 3.4, "#ffe27a");
  } else if (kind === "devil") {
    const mid = x + w / 2;
    const bob = Math.sin(kit.time * 3) * 3;
    g.line([mid + 30, y + h - 14, x + w + 18, y + h - 30, x + w + 12, y + h - 54 + bob], "#b81f38", 6);
    g.shape([x + w + 2, y + h - 54 + bob, x + w + 12, y + h - 72 + bob, x + w + 22, y + h - 54 + bob], "#b81f38");
    g.box(mid - 26, y + h - 48, 52, 48, "#c0253c", 14);
    devilFace(g, mid, y + 42 + bob, 1.1, world.sayTime > 0 && world.hits ? "hurt" : "grin");
    for (let i = 0; i < 3; i++) g.text(i < 3 - world.hits ? "♥" : "♡", mid - 22 + i * 22, y - 20, 20, "#fff");
  }
}

function draw(g, view) {
  const { ctx } = g;
  const { p } = world;
  g.sky(view.w, view.h, ...(world.reverse ? ["#d9a6ff", "#7b2fc0"] : colours.slice(0, 2)));
  // The devil watches from the background, except when he is in the level himself
  if (kit.level < LEVELS.length - 1) {
    ctx.save();
    ctx.globalAlpha = world.dead ? 0.5 : 0.17;
    devilFace(g, 400, 215, world.dead ? 2.9 : 2.7, world.dead ? "laugh" : "grin");
    ctx.restore();
  }
  for (let i = 0; i < 16; i++) {
    const x = (i * 137 + kit.time * (world.wind || 7) * (1 + i % 3 * 0.4)) % 840;
    const y = (i * 71 + 440 - kit.time * 14 * (1 + i % 2)) % 440;
    const at = [(x + 840) % 840 - 20, (y + 440) % 440];
    if (world.wind) g.line([...at, at[0] + world.wind * 0.35, at[1]], "#ffffff88", 2);
    else g.circle(...at, 1.5 + i % 3, "#ffffff55");
  }
  world.things.forEach((thing) => drawThing(g, thing));
  drawPlayer(g);
  kit.drawParticles();
  if (world.dark) {
    const light = ctx.createRadialGradient(p.x, p.y, 25, p.x, p.y, 95);
    light.addColorStop(0, "#08040f00");
    light.addColorStop(1, "#08040ffa");
    ctx.fillStyle = light;
    ctx.fillRect(-20, -20, view.w + 40, view.h + 40);
    const exit = world.things.find((thing) => thing.kind === "door");
    g.glow(exit.x + 16, exit.y + 24, 46, "#fff3b066");
  }
  const text = world.dead ? taunt : world.sayTime > 0 ? world.say : "";
  if (text) {
    g.text(text, 402, 92, 34, "#00000066");
    g.text(text, 400, 90, 34, "#fff");
  } else if (world.clock < 1.6) {
    g.text(`${kit.level + 1}. ${level.name}`, 402, 92, 30, "#00000066");
    g.text(`${kit.level + 1}. ${level.name}`, 400, 90, 30, "#fff");
  }
}

kit.ready();
