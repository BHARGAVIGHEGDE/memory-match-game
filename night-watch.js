// Night Watch: watch six cameras, work out what is out there, and answer with the right tool before it gets in.
const { create, clamp, random, pick } = ActionKit;
const CAMERAS = ["Front Gate", "Car Park", "Playground", "Kitchen", "Basement", "Rooftop"];
const TOOLS = {
  light: { name: "Floodlight", cost: 2.5 },
  lock: { name: "Door lock", cost: 3.5 },
  noise: { name: "Siren", cost: 3 }
};
// What each visitor fears. Harmless visitors must be left alone.
const VISITORS = {
  shade: { fears: "light", name: "The Shade", cue: [120, 70, "sine"] },
  crawler: { fears: "lock", name: "The Crawler", cue: [340, 520, "square"] },
  singer: { fears: "noise", name: "The Singer", cue: [620, 480, "sine"] },
  cat: { name: "A stray cat", cue: [700, 900, "triangle"] },
  bag: { name: "A plastic bag", cue: [260, 200, "triangle"] }
};
const NIGHTS = [
  { name: "Monday", length: 60, every: 6.6, patience: 12, kinds: ["shade", "shade", "crawler", "cat"], most: 1 },
  { name: "Tuesday", length: 65, every: 5.8, patience: 11, kinds: ["shade", "crawler", "singer", "cat"], most: 2 },
  { name: "Wednesday", length: 70, every: 5.2, patience: 10, kinds: ["shade", "crawler", "singer", "cat", "bag"], most: 2 },
  { name: "Thursday", length: 75, every: 4.4, patience: 8.4, kinds: ["shade", "crawler", "singer", "shade", "crawler", "singer", "cat", "bag"], most: 3 },
  { name: "Friday the 13th", length: 80, every: 3.8, patience: 7.2, kinds: ["shade", "crawler", "singer", "shade", "crawler", "singer", "cat", "bag"], most: 3 }
];

let night, clock, power, seals, camera, monitor, visitors, nextVisit, score, effect, switching, scare, glitch, answered, note;

const kit = create({
  key: "night-watch-save",
  title: "Night Watch",
  intro: "Keep watch until 6 AM. Find what's moving, then use the tool it fears before its time runs out. Every tool costs power, and at zero power the doors open.",
  how: [["1–6", "switch camera"], ["F: Floodlight", "scares the Shade (tall, dark)"], ["L: Lock", "stops the Crawler (many legs)"], ["N: Siren", "drives off the Singer (white mask)"], ["Cats and bags", "are harmless, leave them"], ["M", "screen off, saves power"]],
  actions: { cam0: ["Digit1", "Numpad1"], cam1: ["Digit2", "Numpad2"], cam2: ["Digit3", "Numpad3"], cam3: ["Digit4", "Numpad4"], cam4: ["Digit5", "Numpad5"], cam5: ["Digit6", "Numpad6"], next: ["ArrowRight", "KeyD"], back: ["ArrowLeft", "KeyA"], light: ["KeyF"], lock: ["KeyL"], noise: ["KeyN"], monitor: ["KeyM", "Space"] },
  pad: {
    always: true,
    left: CAMERAS.map((name, i) => [`cam${i}`, String(i + 1), `Camera ${i + 1}: ${name}`]),
    right: [["light", "🔦 Light"], ["lock", "🔒 Lock"], ["noise", "📢 Siren"], ["monitor", "⏻ Screen"]]
  },
  levels: { count: 5, word: "Night", name: (i) => NIGHTS[i].name },
  mood: { drone: [50, 100.5], wind: 0.035, notes: [0, 0, 0, 0, 0, 0, 84, 0, 0, 0, 0, 0, 0, 83, 0, 0], beat: 0.9, wave: "sine", volume: 0.02 },
  start, update, draw, hud
});

function start(level) {
  night = NIGHTS[level];
  clock = 0;
  power = 100;
  seals = 3;
  camera = 0;
  monitor = true;
  visitors = [];
  nextVisit = 3;
  score = level * 400;
  effect = { tool: "", time: 0 };
  switching = 0;
  scare = 0;
  glitch = { camera: -1, time: 0, next: 14 };
  answered = 0;
  note = { text: `${night.name}. Watch the screens.`, time: 4 };
  markCamera();
}

const hour = () => `${(11 + Math.floor(clock / night.length * 6)) % 12 + 1} AM`;

function hud() {
  return [["Night", `${kit.level + 1}/5`], ["Time", hour()], ["Power", `${Math.ceil(power)}%`], ["Doors", "🚪".repeat(seals) || "0"], ["Score", score]];
}

function tell(text) {
  note = { text, time: 3 };
  kit.message(text);
}

function markCamera() {
  CAMERAS.forEach((name, i) => kit.buttons[`cam${i}`].classList.toggle("on", monitor && i === camera));
}

function look(i) {
  if (i === camera && monitor) return;
  camera = (i + CAMERAS.length) % CAMERAS.length;
  monitor = true;
  switching = 0.22;
  kit.buttons[`cam${camera}`].classList.remove("alert");
  kit.audio.noise({ length: 0.09, cutoff: 3000, volume: 0.06 });
  markCamera();
}

function arrive() {
  const free = CAMERAS.map((name, i) => i).filter((i) => !visitors.some((visitor) => visitor.camera === i));
  const kind = pick(night.kinds);
  const at = pick(free);
  const patience = night.patience * random(0.9, 1.15);
  visitors.push({ kind, camera: at, x: random(300, 500), left: patience, patience, leaving: 0 });
  const [from, to, type] = VISITORS[kind].cue;
  kit.audio.tone(from, { to, length: 0.6, type, volume: 0.07 });
  // Motion sensors light up the camera button, but get less reliable as the week goes on
  if (Math.random() > kit.level * 0.13) {
    const button = kit.buttons[`cam${at}`];
    button.classList.remove("alert");
    void button.offsetWidth; // restarts the blinking
    if (at !== camera || !monitor) button.classList.add("alert");
  }
}

function useTool(tool) {
  if (!monitor) { tell("Switch the screen on first."); return; }
  power -= TOOLS[tool].cost;
  effect = { tool, time: 0.7 };
  if (tool === "light") kit.audio.tone(1400, { to: 1900, length: 0.2, type: "sine", volume: 0.06 });
  if (tool === "lock") { kit.audio.noise({ length: 0.18, cutoff: 500, volume: 0.35 }); kit.shake(5); }
  if (tool === "noise") [0, 0.2, 0.4].forEach((delay) => kit.audio.tone(500, { to: 950, length: 0.2, type: "square", volume: 0.05, delay }));
  const visitor = visitors.find((one) => one.camera === camera && !one.leaving);
  if (!visitor) { tell(`${TOOLS[tool].name} used on nothing. That power is gone.`); return; }
  const kind = VISITORS[visitor.kind];
  if (!kind.fears) {
    visitor.leaving = 0.01;
    score = Math.max(0, score - 20);
    tell(`${kind.name}. Harmless! You wasted power.`);
  } else if (kind.fears === tool) {
    visitor.leaving = 0.01;
    answered++;
    const points = 50 + Math.round(visitor.left / visitor.patience * 50);
    score += points;
    tell(`${kind.name} retreats. +${points}`);
    kit.audio.tone(300, { to: 60, length: 0.7, type: "sawtooth", volume: 0.07 });
  } else {
    visitor.left -= 3;
    tell(`${kind.name} doesn't mind that. It comes closer!`);
  }
}

function breakIn(visitor) {
  seals--;
  scare = 1;
  camera = visitor.camera;
  monitor = true;
  markCamera();
  kit.shake(26);
  kit.audio.tone(1000, { to: 90, length: 0.9, type: "sawtooth", volume: 0.18 });
  kit.audio.noise({ length: 0.8, cutoff: 4000, volume: 0.25 });
  tell(`${VISITORS[visitor.kind].name} broke through a door! ${seals} left.`);
  if (seals <= 0) lost("The last door gives way", `${VISITORS[visitor.kind].name} is in the room with you.`);
}

function lost(title, line) {
  kit.end(false, { title, lines: [line, `You lasted until ${hour()} on ${night.name}.`], score, again: "Try This Night Again" });
}

function update(dt) {
  clock += dt;
  note.time -= dt;
  effect.time -= dt;
  switching -= dt;
  scare = Math.max(0, scare - dt * 1.3);
  power -= (monitor ? 0.38 : 0.12) * dt;
  for (let i = 0; i < CAMERAS.length; i++) if (kit.hit(`cam${i}`)) look(i);
  if (kit.hit("next")) look(camera + 1);
  if (kit.hit("back")) look(camera - 1);
  if (kit.hit("monitor")) { monitor = !monitor; switching = 0.2; markCamera(); }
  Object.keys(TOOLS).forEach((tool) => { if (kit.hit(tool)) useTool(tool); });

  // From Wednesday on, cameras cut out now and then
  if (kit.level >= 2 && (glitch.next -= dt) < 0) glitch = { camera: Math.floor(random(0, 6)), time: 3.5, next: random(13, 20) };
  glitch.time -= dt;

  nextVisit -= dt;
  if (nextVisit <= 0 && clock < night.length - 4 && visitors.length < night.most) {
    arrive();
    nextVisit = night.every * random(0.75, 1.25);
  }
  for (const visitor of [...visitors]) {
    if (visitor.leaving) {
      visitor.leaving += dt;
      if (visitor.leaving > 0.9) visitors.splice(visitors.indexOf(visitor), 1);
      continue;
    }
    visitor.left -= dt;
    if (visitor.left > 0) continue;
    if (VISITORS[visitor.kind].fears) {
      visitors.splice(visitors.indexOf(visitor), 1);
      breakIn(visitor);
      if (kit.state !== "playing") return;
    } else {
      visitor.leaving = 0.01;
      score += 20; // for keeping your nerve
    }
  }
  if (power <= 0) { power = 0; lost("Blackout", "The lights die, the locks click open, and something starts to hum."); return; }
  if (clock >= night.length) {
    score += Math.round(power) * 2 + seals * 50;
    const last = kit.level === NIGHTS.length - 1;
    kit.end(true, { title: last ? "You survived the week!" : "6 AM. You made it", lines: [`${answered} visitors sent away, ${Math.round(power)}% power left.`, last ? "You hand in your keys. Nobody asks why your hands shake." : "The sun is up. The next night will be longer."], score, last });
  }
}

/* ---------- The six places, drawn on an 800 by 450 picture ---------- */
const PLACES = [
  (g) => {
    g.sky(800, 450, "#1b3040", "#40616a");
    g.box(0, 320, 800, 130, "#2d3f35");
    g.shape([330, 450, 380, 320, 420, 320, 520, 450], "#6e7f78");
    [240, 540].forEach((x) => { g.box(x - 20, 120, 40, 205, "#7d8d88"); g.box(x - 27, 108, 54, 18, "#93a39d"); g.glow(x, 95, 55, "#ffe9a066"); g.circle(x, 95, 12, "#fff0b8"); });
    for (let x = 0; x < 800; x += 22) if (x < 215 || x > 565) { g.box(x, 175, 5, 150, "#22313a"); g.shape([x - 3, 175, x + 2, 162, x + 8, 175], "#22313a"); }
    g.box(0, 200, 215, 5, "#22313a"); g.box(565, 200, 235, 5, "#22313a");
  },
  (g) => {
    g.sky(800, 450, "#16202e", "#34455a");
    g.box(0, 230, 800, 220, "#3b434c");
    for (let i = 0; i < 6; i++) g.shape([i * 170 - 60, 450, i * 170 - 45, 450, i * 120 + 100, 240, i * 120 + 95, 240], "#aeb8ba");
    [[90, "#7a3f4a"], [610, "#3f5f7a"]].forEach(([x, colour]) => { g.box(x, 265, 150, 48, colour, 12); g.shape([x + 25, 268, x + 45, 232, x + 108, 232, x + 130, 268], colour); g.shape([x + 36, 264, x + 51, 239, x + 102, 239, x + 116, 264], "#a7c4cf"); g.circle(x + 32, 313, 15, "#15181d"); g.circle(x + 118, 313, 15, "#15181d"); });
    g.box(398, 60, 6, 190, "#59646c"); g.box(370, 56, 62, 9, "#59646c"); g.glow(401, 70, 130, "#ffeeb044");
  },
  (g) => {
    g.sky(800, 450, "#1d2440", "#50527c");
    g.circle(660, 85, 32, "#e6e8d2");
    g.box(0, 310, 800, 140, "#3a4a3a");
    g.line([110, 320, 160, 130, 330, 130, 380, 320], "#9a6a6a", 9);
    [200, 285].forEach((x, i) => { const s = Math.sin(kit.time * 1.3 + i) * 16; g.line([x, 130, x + s, 262], "#aaa", 2); g.line([x + 26, 130, x + 26 + s, 262], "#aaa", 2); g.box(x - 4 + s, 260, 36, 7, "#c98a4b"); });
    g.line([560, 160, 560, 330], "#7a8fb0", 7); g.line([610, 160, 610, 330], "#7a8fb0", 7);
    [190, 225, 260, 295].forEach((y) => g.line([560, y, 610, y], "#7a8fb0", 5));
    g.shape([610, 160, 630, 160, 745, 325, 722, 325], "#c4a24d");
  },
  (g) => {
    g.box(0, 0, 800, 450, "#5c6f66");
    for (let x = 0; x < 800; x += 50) for (let y = 40; y < 250; y += 50) g.box(x + 2, y + 2, 46, 46, "#6d8277");
    g.box(0, 330, 800, 120, "#434d46");
    g.box(0, 235, 250, 110, "#8b9a90"); g.box(555, 235, 245, 110, "#8b9a90"); g.box(0, 225, 255, 14, "#c3cdbf"); g.box(550, 225, 250, 14, "#c3cdbf");
    g.box(60, 250, 110, 80, "#2b332e", 6); [80, 115, 150].forEach((x) => g.circle(x, 218, 12, "#2b332e"));
    g.box(620, 90, 110, 80, "#1c2a35"); g.box(673, 90, 4, 80, "#c3cdbf"); g.box(620, 128, 110, 4, "#c3cdbf");
    [330, 365, 400, 440].forEach((x, i) => g.box(x, 60, 5, 42 + i * 7, "#c3cdbf")); g.box(310, 56, 160, 6, "#39423c");
  },
  (g) => {
    g.box(0, 0, 800, 450, "#2f2c33");
    for (let y = 0; y < 330; y += 34) for (let x = (y / 34 % 2) * 40 - 40; x < 800; x += 80) g.box(x + 2, y + 2, 76, 30, "#3e3a44");
    g.box(0, 330, 800, 120, "#26232a");
    for (let i = 0; i < 6; i++) g.box(20 + i * 26, 170 + i * 30, 200 - i * 26, 32, i % 2 ? "#5a4c42" : "#695a4e");
    g.box(610, 170, 130, 170, "#6e4a3c", 10); g.box(632, 220, 86, 70, "#1b1213", 6); g.glow(675, 260, 100, "#ff7a3355");
    [645, 675, 705].forEach((x) => g.shape([x - 13, 288, x, 240 + Math.sin(kit.time * 9 + x) * 9, x + 13, 288], "#ff9a3d"));
    g.line([400, 0, 400, 60], "#111", 3); g.circle(400, 68, 10, "#ffe9a0"); g.glow(400, 70, 160, "#ffe9a033");
  },
  (g) => {
    g.sky(800, 450, "#101632", "#2f3c6c", "#69608c");
    for (let i = 0; i < 40; i++) g.circle(i * 97 % 800, i * 53 % 170, i % 3 ? 1 : 1.8, "#e8ecff");
    for (let i = 0; i < 12; i++) { const h = 60 + i * 47 % 90; g.box(i * 70, 310 - h, 62, h, "#1c2348"); for (let k = 0; k < 4; k++) g.box(i * 70 + 10 + k % 2 * 26, 322 - h + Math.floor(k / 2) * 24, 9, 11, (i + k) % 3 ? "#1c2348" : "#ffd98a"); }
    g.box(0, 305, 800, 145, "#4d4a5c"); g.box(0, 298, 800, 12, "#6c687e");
    g.box(100, 200, 120, 110, "#7d798f"); g.shape([90, 200, 160, 165, 230, 200], "#625e74");
    g.line([640, 305, 640, 130], "#8f8ba3", 6); g.line([605, 165, 675, 165], "#8f8ba3", 4); g.circle(640, 126, 6, Math.floor(kit.time) % 2 ? "#ff5a5a" : "#5a2330");
  }
];

function drawVisitor(g, visitor) {
  const near = 1 - clamp(visitor.left / visitor.patience, 0, 1); // it comes closer as time runs out
  const size = (VISITORS[visitor.kind].fears ? 0.75 + near * 0.75 : 0.9);
  const { ctx } = g;
  ctx.save();
  ctx.translate(visitor.x + (visitor.leaving ? visitor.leaving * (visitor.x > 400 ? 380 : -380) : Math.sin(kit.time * 1.7) * 7), 340 + near * 45);
  ctx.scale(size, size);
  ctx.globalAlpha = visitor.leaving ? Math.max(0, 1 - visitor.leaving) : 1;
  const t = kit.time;
  if (visitor.kind === "shade") {
    g.oval(0, -75, 25, 78, "#050309");
    g.circle(0, -155, 19, "#050309");
    [-1, 1].forEach((side) => g.line([side * 15, -118, side * 37, -65, side * 33 + Math.sin(t * 2) * 4, -8], "#050309", 9));
    g.circle(-6, -157, 3, "#fff7c9"); g.circle(7, -157, 3, "#fff7c9");
  } else if (visitor.kind === "crawler") {
    for (let i = 0; i < 4; i++) [-1, 1].forEach((side) => { const s = Math.sin(t * 13 + i * 2) * 8; g.line([side * 8, -30, side * (34 + i * 9), -62 + i * 8 + s, side * (46 + i * 13), 0], "#1d0d10", 6); });
    g.oval(0, -33, 42, 21, "#3a161b");
    g.circle(0, -45, 16, "#53222a");
    [-8, 0, 8].forEach((x) => g.circle(x, -48, 3.5, "#ff4545"));
    g.shape([-10, -37, 10, -37, 0, -26], "#e9dfd0");
  } else if (visitor.kind === "singer") {
    g.shape([-34, 0, -13, -120, 13, -120, 34, 0], "#7a1f35");
    g.oval(0, -140, 21, 28, "#f3efe6");
    g.oval(-8, -146, 4, 7, "#120d10"); g.oval(8, -146, 4, 7, "#120d10");
    g.oval(0, -127, 6, 5 + Math.abs(Math.sin(t * 5)) * 7, "#120d10");
    g.line([-8, -138, -9, -122], "#b0303f", 2); g.line([8, -138, 9, -122], "#b0303f", 2);
  } else if (visitor.kind === "cat") {
    g.oval(0, -17, 25, 14, "#d98a3d"); g.circle(24, -32, 12, "#d98a3d");
    g.shape([15, -40, 18, -53, 24, -43], "#d98a3d"); g.shape([25, -43, 32, -53, 34, -39], "#d98a3d");
    g.circle(21, -33, 2, "#17301f"); g.circle(29, -33, 2, "#17301f");
    g.line([-23, -20, -39, -36 + Math.sin(t * 3) * 9, -34, -52], "#d98a3d", 6);
    [-15, -5, 7, 16].forEach((x) => g.line([x, -9, x, 0], "#b96f2c", 5));
  } else {
    const lift = Math.abs(Math.sin(t * 2)) * 32;
    g.shape([-22, -10 - lift, -15, -42 - lift, -8, -33 - lift, 6, -34 - lift, 15, -45 - lift, 21, -8 - lift, 0, -2 - lift], "#e6eef0");
  }
  ctx.restore();
}

function draw(g, view) {
  const { ctx } = g;
  g.box(0, 0, view.w, view.h, "#050a07");
  const visitor = visitors.find((one) => one.camera === camera);
  const lost = glitch.time > 0 && glitch.camera === camera;
  if (monitor) {
    ctx.save();
    ctx.translate((view.w - 800) / 2, 0);
    PLACES[camera](g);
    if (visitor) drawVisitor(g, visitor);
    if (effect.time > 0) {
      if (effect.tool === "light") { ctx.globalAlpha = effect.time; g.box(0, 0, 800, 450, "#fffbe0"); ctx.globalAlpha = 1; }
      if (effect.tool === "lock") for (let x = 180; x < 640; x += 46) g.box(x, -60 * Math.max(0, effect.time - 0.5) * 10, 12, 450, "#8a949a");
      if (effect.tool === "noise") for (let i = 1; i < 5; i++) { ctx.strokeStyle = "#ffd76690"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(400, 90, (0.7 - effect.time) * 260 + i * 34, 0, 7); ctx.stroke(); }
    }
    ctx.restore();
    // Night-vision tint and scan lines
    ctx.fillStyle = "#0e5a2c3a";
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = "#00000030";
    for (let y = (kit.time * 30) % 4; y < view.h; y += 4) ctx.fillRect(0, y, view.w, 1.4);
    const dim = ctx.createRadialGradient(view.w / 2, 240, 130, view.w / 2, 240, view.w * 0.68);
    dim.addColorStop(0, "#00000000");
    dim.addColorStop(1, "#000000d8");
    ctx.fillStyle = dim;
    ctx.fillRect(0, 0, view.w, view.h);
    if (switching > 0 || lost) {
      for (let i = 0; i < 260; i++) g.box(random(0, view.w), random(0, view.h), random(8, 60), 3, pick(["#8fb79c90", "#d9f5e090", "#0a140eb0"]));
      if (lost) g.text("NO SIGNAL", view.w / 2, 235, 34, "#d9f5e0");
    }
    g.text(`CAM ${camera + 1}  ${CAMERAS[camera].toUpperCase()}`, 18, 34, 18, "#a5ffc0", "left");
    if (Math.floor(kit.time * 1.5) % 2) g.circle(view.w - 26, 28, 7, "#ff4545");
    g.text("REC", view.w - 40, 34, 16, "#a5ffc0", "right");
  } else {
    g.text("SCREEN OFF", view.w / 2, 215, 26, "#2f6a42");
    g.text("Listen...", view.w / 2, 245, 17, "#2f6a42");
  }
  if (scare > 0) {
    ctx.globalAlpha = Math.min(1, scare * 1.4);
    g.box(0, 0, view.w, view.h, "#2a0004");
    const size = 1 + (1 - scare) * 0.7;
    [-1, 1].forEach((side) => { g.oval(view.w / 2 + side * 82 * size, 180, 46 * size, 30 * size, "#fff3cf", side * 0.3); g.circle(view.w / 2 + side * 78 * size, 184, 12 * size, "#1a0003"); });
    for (let i = -5; i <= 5; i++) g.shape([view.w / 2 + i * 26 * size - 14, 300, view.w / 2 + i * 26 * size + 14, 300, view.w / 2 + i * 26 * size, 300 + 62 * size], "#f5ead8");
    ctx.globalAlpha = 1;
  }
  g.text("POWER", 18, view.h - 18, 13, "#a5ffc0", "left");
  g.bar(74, view.h - 30, 130, 15, power / 100, power < 25 ? "#ff5a4a" : "#5fe08a");
  g.text(hour(), view.w - 18, view.h - 16, 24, "#d9f5e0", "right");
  if (note.time > 0) {
    ctx.font = "bold 16px 'Trebuchet MS', Arial, sans-serif";
    const width = Math.min(view.w - 12, ctx.measureText(note.text).width + 26);
    g.box(view.w / 2 - width / 2, 52, width, 30, "#000000b8", 9);
    g.text(note.text, view.w / 2, 73, Math.min(16, 16 * (view.w - 34) / (width - 26 + 1)), "#eafff0");
  }
}

kit.ready();
