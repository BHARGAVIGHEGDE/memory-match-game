// Escape Room 13: search the abandoned hospital, solve its locks, and get out before the night nurse finds you.
const { create, clamp, random, pick } = ActionKit;
const W = 800;
const { el } = GameKit;

const digits = (count) => Array.from({ length: count }, () => Math.floor(Math.random() * 10)).join("");
const shuffled = (list) => list.map((value) => [Math.random(), value]).sort((a, b) => a[0] - b[0]).map((pair) => pair[1]);
const COLOURS = [["Red", "#e0524a"], ["Blue", "#4a8fe0"], ["Green", "#4fb56a"], ["Amber", "#e6b03a"]];

let room, rooms, items, flags, codes, left, score, chosen, hints, run, message;

const kit = create({
  key: "escape-room-13-save",
  title: "Escape Room 13",
  intro: "You wake in Ward 13 of a hospital that closed forty years ago. Your wristband has your name on it. Search the rooms, solve the locks and leave before the night nurse finishes her round.",
  how: [["Click / tap", "look at things and use items"], ["◀ ▶ + Enter", "choose things with the keyboard"], ["Clock", "wrong codes cost 15 seconds"], ["H", "hint, 50 points"]],
  actions: { back: ["ArrowLeft", "KeyA"], next: ["ArrowRight", "KeyD"], use: ["Enter", "Space", "KeyE"], hint: ["KeyH"] },
  pad: { always: true, left: [["back", "◀", "Previous thing"], ["next", "▶", "Next thing"], ["use", "Look / Use"]], right: [["hint", "💡 Hint"]] },
  levels: { count: 4, word: "Stage", name: (i) => ["Ward 13", "The Records Wing", "The Theatre", "The Last Corridor"][i] },
  mood: (i) => (i === 3 ? { drone: [48, 51], wind: 0.06, notes: [38, 0, 38, 0, 39, 0, 38, 41], beat: 0.24, wave: "sawtooth" } : { drone: [61, 91.7], wind: 0.04, notes: [0, 0, 76, 0, 0, 0, 0, 72, 0, 0, 0, 71, 0, 0, 0, 0], beat: 0.75, wave: "sine", volume: 0.025 }),
  start, update, draw, hud, tap
});

const has = (item) => items.includes(item);
const say = (text) => { message = text; kit.message(text); };
const spend = (item) => items.splice(items.indexOf(item), 1);

function take(item, text) {
  items.push(item);
  score += 50;
  say(text);
  kit.audio.tone(620, { to: 930, length: 0.3 });
}

function done(flag, text, points = 100) {
  flags[flag] = true;
  score += points;
  say(text);
  kit.audio.tone(420, { to: 840, length: 0.4, type: "sine" });
}

function denied(text) {
  say(text);
  kit.audio.noise({ length: 0.12, cutoff: 450, volume: 0.2 });
}

/* ---------- Puzzles, shown in the panel over the room ---------- */

const closePuzzle = () => { GameKit.hidePanel(); };
const puzzleOpen = () => !el("panel").hidden;

function openPuzzle(title, line, extra) {
  GameKit.panel({ title, lines: [line], extra, buttons: [["Step Away", closePuzzle, true]] });
}

function wrong(text) {
  left -= 15;
  kit.shake(8);
  denied(`${text} You lose 15 seconds.`);
}

function button(text, action, label) {
  const node = document.createElement("button");
  node.type = "button";
  node.textContent = text;
  if (label) node.setAttribute("aria-label", label);
  node.addEventListener("click", action);
  return node;
}

function keypad(title, code, solved) {
  const box = document.createElement("div");
  const readout = document.createElement("p");
  const keys = document.createElement("div");
  readout.className = "readout";
  keys.className = "keypad";
  let typed = "";
  const show = () => { readout.textContent = typed.padEnd(code.length, "•"); };
  const type = (digit) => {
    typed += digit;
    kit.audio.tone(500 + Number(digit) * 40, { length: 0.08, type: "square", volume: 0.04 });
    show();
    if (typed.length < code.length) return;
    if (typed === code) { closePuzzle(); solved(); return; }
    typed = "";
    show();
    wrong("The lock buzzes.");
  };
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].forEach((digit) => keys.append(button(String(digit), () => type(String(digit)))));
  keys.append(button("⌫", () => { typed = typed.slice(0, -1); show(); }, "Delete"));
  box.append(readout, keys);
  show();
  openPuzzle(title, `Enter ${code.length} digits.`, box);
  box.dataset.keypad = "";
  box.typeDigit = type;
}
document.addEventListener("keydown", (event) => {
  const box = document.querySelector("[data-keypad]");
  if (box && puzzleOpen() && kit.state === "playing" && /^\d$/.test(event.key)) box.typeDigit(event.key);
});

// Press the lamps in the right order
function sequence(title, line, names, order, solved) {
  const row = document.createElement("div");
  row.className = "puzzle-row";
  let step = 0;
  names.forEach((name, i) => row.append(button(name, () => {
    if (order[step] !== i) {
      step = 0;
      [...row.children].forEach((node) => node.classList.remove("lit"));
      wrong("Sparks fly and everything resets.");
      return;
    }
    row.children[i].classList.add("lit");
    kit.audio.tone(330 + step * 110, { length: 0.2 });
    if (++step === order.length) { closePuzzle(); solved(); }
  })));
  openPuzzle(title, line, row);
}

// Turn the four pieces of the X-ray until they fit
function filmPuzzle(solved) {
  const film = document.createElement("div");
  film.className = "film";
  const turns = shuffled([1, 2, 3, 1]);
  const picture = `<g fill="none" stroke="#bfe9ff" stroke-width="7" stroke-linecap="round"><path d="M62 160V112M84 164V108M106 160V112"/><path d="M58 104L44 58M76 98L70 30M94 98L98 24M112 102L126 44M120 126L150 96"/><circle cx="84" cy="106" r="28"/></g><text x="84" y="114" text-anchor="middle" font-size="24" font-weight="bold" font-family="Arial" fill="#fff" letter-spacing="1">${codes.film}</text>`;
  turns.forEach((turn, i) => {
    const node = button("", () => {
      turns[i]++;
      node.firstElementChild.style.transform = `rotate(${turns[i] * 90}deg)`;
      kit.audio.tone(300, { length: 0.07, type: "square", volume: 0.04 });
      if (turns.every((value) => value % 4 === 0)) solved();
    }, `Turn piece ${i + 1}`);
    node.innerHTML = `<svg viewBox="${i % 2 * 84} ${Math.floor(i / 2) * 84} 84 84" aria-hidden="true">${picture}</svg>`;
    node.firstElementChild.style.transform = `rotate(${turn * 90}deg)`;
    film.append(node);
  });
  openPuzzle("The light box", "Tap the pieces to turn them until the X-ray fits together.", film);
}

function mixPuzzle(solved) {
  const box = document.createElement("div");
  const row = document.createElement("div");
  const amount = document.createElement("p");
  row.className = "puzzle-row";
  let counts = [0, 0, 0];
  const show = () => { amount.textContent = counts.map((count, i) => `${COLOURS[i][0]}: ${count}`).join("   "); };
  [0, 1, 2].forEach((i) => {
    const node = button(COLOURS[i][0], () => { counts[i]++; show(); kit.audio.tone(260 + i * 90, { to: 200, length: 0.15, type: "sine" }); }, `Add one measure of ${COLOURS[i][0]}`);
    node.style.background = COLOURS[i][1];
    node.style.color = "#fff";
    row.append(node);
  });
  const mix = button("Mix", () => {
    if (counts.every((count, i) => count === codes.recipe[i])) { closePuzzle(); solved(); return; }
    counts = [0, 0, 0];
    show();
    wrong("It fizzes and turns to water.");
  });
  const pour = button("Empty", () => { counts = [0, 0, 0]; show(); });
  row.append(mix, pour);
  show();
  box.append(amount, row);
  openPuzzle("Mixing bench", "Add the right number of measures, then mix.", box);
}

// Watch the lights, then repeat them. Three rounds, one light longer each time.
function monitorPuzzle(solved) {
  const row = document.createElement("div");
  row.className = "puzzle-row";
  let order = [0, 1, 2].map(() => Math.floor(Math.random() * 4));
  let step = 0;
  let playing = true;
  const flash = (i) => {
    const node = row.children[i];
    node.classList.add("lit");
    kit.audio.tone([330, 415, 494, 620][i], { length: 0.3, type: "sine" });
    setTimeout(() => node.classList.remove("lit"), 320);
  };
  const show = () => {
    playing = true;
    step = 0;
    order.forEach((i, n) => setTimeout(() => flash(i), 600 + n * 560));
    setTimeout(() => { playing = false; }, 600 + order.length * 560);
  };
  ["♥", "♦", "♣", "♠"].forEach((mark, i) => row.append(button(mark, () => {
    if (playing) return;
    flash(i);
    if (order[step] !== i) { wrong("The heartbeat goes flat."); show(); return; }
    if (++step < order.length) return;
    if (order.length === 5) { closePuzzle(); solved(); return; }
    order.push(Math.floor(Math.random() * 4));
    show();
  }, ["Heart", "Diamond", "Club", "Spade"][i])));
  row.pattern = () => (playing ? null : order.slice());
  openPuzzle("Heart monitor", "Watch the pulses, then repeat them. Three rounds.", row);
  show();
}

/* ---------- Rooms. Every spot is [id, label, x, y, w, h, what happens]. ---------- */

const goTo = (name) => () => { room = name; chosen = 0; kit.audio.noise({ length: 0.3, cutoff: 350, volume: 0.15 }); say(rooms[name].enter || ""); };
const nextStage = (title, lines) => {
  score += Math.round(left);
  kit.end(true, { title, lines, score, last: false });
};

const STAGES = [
  () => ({
    ward: {
      name: "Ward 13", wall: ["#5c7470", "#475d5a"], floor: "#37454a",
      enter: "Your old ward. The bed is still warm.",
      spots: [
        ["bed", "Bed", 60, 235, 210, 120, () => say("Your wristband says \"Patient 13\". Under the pillow, a note: \"She hides the key where the air comes in.\"")],
        ["chart", "Medical chart", 290, 245, 60, 80, () => say(`Chart: \"Patient 13. Admitted at ${codes.time.slice(0, 2)}:${codes.time.slice(2)}. Do not let them sleep.\"`)],
        ["clock", "Clock", 365, 70, 80, 80, () => say("It stopped the moment you arrived. Somebody scratched \"When did I come here?\" into the glass.")],
        ["locker", "Locker", 480, 130, 90, 220, () => {
          if (flags.locker) say("Empty, except for your own shoes.");
          else keypad("Locker", codes.time, () => { flags.locker = true; take("screwdriver", "The locker opens. Inside is a screwdriver."); });
        }],
        ["vent", "Air vent", 160, 80, 110, 70, () => {
          if (flags.vent) say("The vent is empty. Something moves far down the shaft.");
          else if (!has("screwdriver")) denied("Four screws hold the vent shut. You need a tool.");
          else { flags.vent = true; spend("screwdriver"); take("ward key", "Behind the vent, taped to the metal: the ward key."); }
        }],
        ["door", "Ward door", 640, 110, 110, 245, () => {
          if (flags.wardDoor) goTo("corridor")();
          else if (!has("ward key")) denied("Locked. There must be a key in this room.");
          else { spend("ward key"); done("wardDoor", ""); goTo("corridor")(); }
        }]
      ]
    },
    corridor: {
      name: "Corridor", wall: ["#4b5f66", "#3a4a51"], floor: "#2f3a40",
      enter: "The corridor is dark. A lift waits at the far end.",
      spots: [
        ["back", "Back to the ward", 20, 110, 105, 245, goTo("ward")],
        ["chair", "Wheelchair", 170, 215, 130, 140, () => {
          if (flags.fuse) say("It rolls a little closer when you look away.");
          else { flags.fuse = true; take("fuse", "A blown-glass fuse is tucked into the seat."); }
        }],
        ["wall", "Scratched wall", 320, 80, 130, 110, () => (flags.power ? say(`In the light you can read it: ${codes.lift.map((i) => COLOURS[i][0]).join(", ")}.`) : say("Something is written here, but it's too dark to read."))],
        ["fusebox", "Fuse box", 480, 140, 80, 110, () => {
          if (flags.power) say("It hums happily.");
          else if (!has("fuse")) denied("One fuse is missing.");
          else { spend("fuse"); done("power", "The lights flicker on. The wall is covered in writing."); }
        }],
        ["lift", "Lift", 610, 100, 150, 255, () => {
          if (!flags.power) { denied("No power."); return; }
          sequence("Lift buttons", "Four coloured buttons. The order matters.", COLOURS.map(([name]) => name), codes.lift, () => nextStage("Ward 13 is behind you", ["The lift drops two floors by itself. A voice on the speaker says, \"Welcome back, Doctor.\""]));
        }]
      ]
    }
  }),
  () => ({
    office: {
      name: "Records Office", wall: ["#6b5a48", "#54463a"], floor: "#3c332c",
      enter: "Dr. Voss's office. Dust on everything except the chair.",
      spots: [
        ["diary", "Diary", 80, 250, 110, 60, () => say("Voss's diary: \"Thirteen remembers nothing. Good. Nobody must see the hand on that X-ray.\"")],
        ["portrait", "Portrait", 215, 60, 100, 130, () => say("Dr. Voss, painted without a face. The plate reads: \"What I write, only violet light can read.\"")],
        ["paper", "Blank paper", 345, 95, 80, 90, () => (has("violet lamp") ? say(`Letters glow under the violet lamp: \"SAFE ${codes.safe}\".`) : say("A framed sheet of paper with nothing on it. Strange thing to frame."))],
        ["cabinet", "Filing cabinet", 455, 160, 90, 195, () => {
          if (flags.cabinet) say("Forty years of patient files. All thirteen are the same person.");
          else keypad("Filing cabinet", codes.film, () => { flags.cabinet = true; take("violet lamp", "In the drawer: a small violet lamp."); });
        }],
        ["safe", "Safe", 220, 265, 100, 90, () => {
          if (flags.safe) say("Nothing left inside.");
          else keypad("Safe", codes.safe, () => { flags.safe = true; take("key card", "Inside the safe: a staff key card with your photo on it."); });
        }],
        ["xray", "X-ray room", 575, 110, 95, 245, goTo("xray")],
        ["exit", "Staff door", 690, 110, 95, 245, () => {
          if (!has("key card")) { denied("The card reader blinks red."); return; }
          spend("key card");
          nextStage("Access granted", ["The reader says your name, and then \"Chief Surgeon\". You don't remember being one."]);
        }]
      ]
    },
    xray: {
      name: "X-ray Room", wall: ["#3b5566", "#2d4250"], floor: "#26343d",
      enter: "The machine is still switched on.",
      spots: [
        ["back", "Back to the office", 20, 110, 105, 245, goTo("office")],
        ["coat", "White coat", 165, 120, 90, 180, () => {
          if (flags.coat) say("The name tag has been cut off.");
          else { flags.coat = true; take("torn film", "Four pieces of a torn X-ray are in the pocket."); }
        }],
        ["machine", "X-ray machine", 300, 160, 190, 195, () => say("A label: \"Last scan: tonight.\"")],
        ["lightbox", "Light box", 545, 90, 190, 140, () => {
          if (flags.film) say(`The X-ray of a hand, with a number across the palm: ${codes.film}. You hold up your own hand. It fits.`);
          else if (!has("torn film")) denied("A bright, empty light box. It needs a film.");
          else filmPuzzle(() => { if (!flags.film) { spend("torn film"); done("film", `The pieces fit. Across the palm: ${codes.film}.`); } });
        }]
      ]
    }
  }),
  () => ({
    pharmacy: {
      name: "Pharmacy", wall: ["#52705c", "#3f5747"], floor: "#2f3d35",
      enter: "Shelves of bottles. Some are still full.",
      spots: [
        ["shelf", "Bottles", 40, 70, 210, 150, () => {
          if (flags.jar) say("You leave the rest alone. Some of them are moving.");
          else { flags.jar = true; take("glass jar", "An empty glass jar. That could be useful."); }
        }],
        ["recipe", "Recipe card", 290, 100, 85, 90, () => say(`\"Chain cutter: ${codes.recipe.map((count, i) => `${count} ${COLOURS[i][0].toLowerCase()}`).join(", ")}. Do not breathe in.\"`)],
        ["bench", "Mixing bench", 270, 235, 240, 120, () => {
          if (flags.acid) say("The bench is still smoking.");
          else if (!has("glass jar")) denied("You need something to mix in.");
          else mixPuzzle(() => { flags.acid = true; spend("glass jar"); take("acid", "The jar fizzes. You've made acid."); });
        }],
        ["letter", "Letter", 535, 230, 70, 70, () => say("Your own handwriting: \"If I forget again, make me solve it again. I must want to leave.\"")],
        ["theatre", "Operating theatre", 645, 110, 115, 245, goTo("theatre")]
      ]
    },
    theatre: {
      name: "Operating Theatre", wall: ["#4f6a70", "#3b5157"], floor: "#2b383d",
      enter: "The lamp over the table swings, though there is no wind.",
      spots: [
        ["back", "Back to the pharmacy", 20, 110, 105, 245, goTo("pharmacy")],
        ["monitor", "Heart monitor", 160, 150, 100, 130, () => {
          if (flags.crank) say("It beats in time with your own heart.");
          else monitorPuzzle(() => { flags.crank = true; take("crank", "The monitor's drawer slides open. Inside is a hand crank."); });
        }],
        ["table", "Operating table", 290, 235, 180, 120, () => say("The straps are cut from the inside.")],
        ["generator", "Generator", 495, 235, 110, 120, () => {
          if (flags.generator) say("It rattles, but it runs.");
          else if (!has("crank")) denied("It needs a crank to start.");
          else { spend("crank"); done("generator", "The generator roars. The exit sign lights up, and somewhere above, footsteps start to run."); }
        }],
        ["chains", "Chained door", 640, 100, 130, 255, () => {
          if (!flags.chains) {
            if (!has("acid")) { denied("Heavy chains. You can't break them by hand."); return; }
            spend("acid");
            done("chains", "The chains melt. The door is electric, though.");
          }
          if (!flags.generator) { denied("The chains are gone, but the electric lock has no power."); return; }
          nextStage("She heard you", ["The night nurse is running down the stairs. There's only one way left: the last corridor."]);
        }]
      ]
    }
  }),
  () => ({ last: { name: "The Last Corridor", enter: "RUN! Follow the arrows on the signs.", wall: ["#5a3438", "#40252a"], floor: "#2b1c20", spots: [] } })
];

function start(level) {
  items = [];
  flags = {};
  hints = 0;
  chosen = 0;
  score = level * 700;
  left = 420;
  const lift = shuffled([0, 1, 2, 3]);
  const recipe = [0, 1, 2].map(() => 1 + Math.floor(Math.random() * 4));
  codes = { time: `${pick(["01", "02", "03", "04", "10", "11"])}${String(10 + Math.floor(Math.random() * 49))}`, lift, film: digits(3), safe: digits(4), recipe };
  rooms = STAGES[level]();
  room = Object.keys(rooms)[0];
  run = null;
  if (level === 3) {
    run = { door: 0, total: 9, gap: 1, time: 0, sign: null, open: 0, slips: 0 };
    newSign();
  }
  message = rooms[room].enter;
}

function hud() {
  if (run) return [["Stage", "4/4"], ["Doors", `${run.door}/${run.total}`], ["Nurse", run.gap > 0.6 ? "Far" : run.gap > 0.3 ? "Close" : "Behind you!"], ["Score", score]];
  return [["Stage", `${kit.level + 1}/4`], ["Clock", `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}`], ["Room", rooms[room].name], ["Score", score]];
}

/* ---------- The final run: read the sign, pick the door ---------- */

function newSign() {
  // Early signs are simple; later ones lie, and say so
  const target = Math.floor(Math.random() * 3);
  const names = ["LEFT", "MIDDLE", "RIGHT"];
  const kind = run.door < 3 ? 0 : run.door < 6 ? 1 : 2;
  const others = [0, 1, 2].filter((i) => i !== target);
  const text = [names[target], `NOT ${names[others[0]]}, NOT ${names[others[1]]}`, `${names[others[0]]} LIES. ${names[others[1]]} LIES.`][kind];
  run.sign = { target, text, marks: shuffled([0, 1, 2, 3]).slice(0, 3) };
  run.time = 0;
}

function chooseDoor(i) {
  if (!run || run.open > 0) return;
  if (i === run.sign.target) {
    run.door++;
    run.open = 0.45;
    run.gap = Math.min(1, run.gap + 0.16);
    score += 60 + Math.max(0, Math.round(60 - run.time * 20));
    kit.audio.noise({ length: 0.25, cutoff: 700, volume: 0.25 });
    if (run.door === run.total) {
      score += Math.round(run.gap * 200);
      kit.end(true, { title: "You are out", lines: ["Morning air. The hospital sign says it was demolished forty years ago.", "On your wrist, the band has changed. It says \"Visitor\"."], score, last: true });
      return;
    }
    newSign();
  } else {
    run.gap -= 0.3;
    run.slips++;
    kit.shake(16);
    say("A dead end! She's closer.");
    kit.audio.tone(700, { to: 140, length: 0.5, type: "sawtooth", volume: 0.12 });
  }
}

const doorBox = (i) => [W / 2 - 290 + i * 210, 135, 160, 235];

/* ---------- Input ---------- */

function useSpot(spot) {
  if (!spot) return;
  chosen = rooms[room].spots.indexOf(spot);
  spot[6]();
}

function tap(x, y) {
  if (puzzleOpen()) return;
  const px = x / kit.view.w * W;
  if (run) {
    const door = [0, 1, 2].find((i) => { const [dx, dy, dw, dh] = doorBox(i); return px > dx && px < dx + dw && y > dy && y < dy + dh; });
    if (door !== undefined) chooseDoor(door);
    return;
  }
  useSpot(rooms[room].spots.find(([, , sx, sy, sw, sh]) => px >= sx - 6 && px <= sx + sw + 6 && y >= sy - 6 && y <= sy + sh + 6));
}

// The next useful step, worked out from what has been done so far
function hintText() {
  const f = flags;
  if (kit.level === 0) {
    if (!f.locker) return "The locker wants the time you were admitted. Read the chart.";
    if (!f.vent) return "The screwdriver fits the air vent.";
    if (!f.wardDoor) return "Use the ward key on the door.";
    if (!f.fuse) return "Search the wheelchair in the corridor.";
    if (!f.power) return "Put the fuse in the fuse box.";
    return "The wall lists the colours for the lift.";
  }
  if (kit.level === 1) {
    if (!f.coat) return "Check the coat in the X-ray room.";
    if (!f.film) return "Put the torn film on the light box.";
    if (!f.cabinet) return "The number on the X-ray opens the filing cabinet.";
    if (!f.safe) return "Look at the blank paper with the violet lamp, then open the safe.";
    return "The key card opens the staff door.";
  }
  if (!f.jar) return "Take a jar from the bottles in the pharmacy.";
  if (!f.acid) return "Follow the recipe card at the mixing bench.";
  if (!f.crank) return "Play the heart monitor's pattern in the theatre.";
  if (!f.generator) return "The crank starts the generator.";
  return "Pour the acid on the chained door.";
}

function update(dt) {
  if (run) {
    run.time += dt;
    run.open -= dt;
    run.gap -= dt * (0.085 + run.door * 0.006);
    if (kit.hit("back")) chooseDoor(0);
    if (kit.state === "playing" && kit.hit("use")) chooseDoor(1);
    if (kit.state === "playing" && kit.hit("next")) chooseDoor(2);
    if (kit.state === "playing" && kit.hit("hint")) say("Read the sign above the doors. ◀ left, Use middle, ▶ right.");
    if (kit.state === "playing" && run.gap <= 0) kit.end(false, { title: "Back to bed, Thirteen", lines: ["Cold hands close around your arm. You wake up in Ward 13."], score });
    return;
  }
  left -= dt;
  if (left <= 0) {
    GameKit.hidePanel();
    kit.end(false, { title: "Her round is over", lines: ["The night nurse stands in the doorway. \"You should be asleep.\""], score });
    return;
  }
  if (puzzleOpen()) return;
  const { spots } = rooms[room];
  if (kit.hit("next")) chosen = (chosen + 1) % spots.length;
  if (kit.hit("back")) chosen = (chosen + spots.length - 1) % spots.length;
  if (kit.hit("use")) useSpot(spots[chosen]);
  if (kit.state === "playing" && kit.hit("hint")) {
    hints++;
    score = Math.max(0, score - 50);
    say(`Hint: ${hintText()}`);
  }
}

/* ---------- Drawing ---------- */

const ART = {
  bed(g, x, y, w, h) { g.box(x, y + 40, w, 40, "#cfd8d2", 8); g.box(x, y + 20, 55, 34, "#eef2ec", 12); g.box(x + 70, y + 34, w - 72, 46, "#7f9d9a", 8); g.box(x - 6, y, 10, h, "#8d9a9c", 4); g.box(x + w - 4, y + 22, 10, h - 22, "#8d9a9c", 4); },
  chart(g, x, y, w, h) { g.box(x, y, w, h, "#a8763f", 4); g.box(x + 6, y + 10, w - 12, h - 16, "#f2ecd8"); for (let i = 0; i < 5; i++) g.box(x + 12, y + 20 + i * 10, w - 26, 2, "#7d7a70"); g.box(x + w / 2 - 12, y - 4, 24, 12, "#b9c2c4", 3); },
  clock(g, x, y, w) { const r = w / 2; g.circle(x + r, y + r, r, "#2a2f31"); g.circle(x + r, y + r, r - 6, "#ece6d2"); g.line([x + r, y + r, x + r, y + 18], "#222", 4); g.line([x + r, y + r, x + r + 18, y + r + 8], "#222", 4); g.line([x + 14, y + 24, x + r, y + r, x + r + 10, y + w - 12], "#9aa", 1.5); },
  locker(g, x, y, w, h) { g.box(x, y, w, h, flags.locker ? "#1f2a2c" : "#6f8a90", 4); if (!flags.locker) { [18, 28, 38].forEach((d) => g.box(x + 20, y + d, w - 40, 4, "#4c6268")); g.box(x + w - 34, y + 95, 24, 34, "#20292b", 3); g.circle(x + w - 22, y + 105, 4, "#ff5a4a"); } else g.box(x + 16, y + h - 30, 44, 18, "#5a3a2c", 6); },
  vent(g, x, y, w, h) { g.box(x, y, w, h, "#8d9a9c", 4); if (flags.vent) g.box(x + 8, y + 8, w - 16, h - 16, "#0b0f10"); else for (let i = 0; i < 5; i++) g.box(x + 10, y + 10 + i * 11, w - 20, 6, "#4b5759"); },
  chair(g, x, y) { g.line([x + 20, y + 5, x + 32, y + 70, x + 95, y + 70, x + 108, y + 112], "#aab4b6", 7); g.box(x + 24, y + 10, 12, 60, "#3b4a55"); g.box(x + 30, y + 62, 66, 13, "#3b4a55", 4); g.ctx.strokeStyle = "#1d2427"; g.ctx.lineWidth = 7; g.ctx.beginPath(); g.ctx.arc(x + 45, y + 100, 34, 0, 7); g.ctx.stroke(); g.circle(x + 105, y + 126, 11, "#1d2427"); if (!flags.fuse) g.box(x + 60, y + 52, 26, 10, "#ffe08a", 4); },
  wall(g, x, y, w, h) { g.box(x, y, w, h, "#00000030", 6); if (flags.power) codes.lift.forEach((i, n) => { g.box(x + 10 + n * 29, y + 40, 23, 30, COLOURS[i][1], 5); g.text(String(n + 1), x + 21 + n * 29, y + 32, 15, "#fff"); }); else for (let i = 0; i < 6; i++) g.line([x + 14 + i * 18, y + 30, x + 22 + i * 18, y + 72], "#26343a", 3); },
  fusebox(g, x, y, w, h) { g.box(x, y, w, h, "#77807c", 5); g.box(x + 8, y + 10, w - 16, h - 20, "#22292a"); [0, 1, 2].forEach((i) => g.box(x + 16 + i * 18, y + 26, 11, 40, i === 1 && !flags.power ? "#0c1011" : "#e6b03a", 4)); g.circle(x + w / 2, y + h - 22, 6, flags.power ? "#6fe08a" : "#ff5a4a"); },
  lift(g, x, y, w, h) { g.box(x, y, w, h, "#9aa5a6", 4); g.box(x + 12, y + 28, w / 2 - 14, h - 28, "#c3cccc"); g.box(x + w / 2 + 2, y + 28, w / 2 - 14, h - 28, "#c3cccc"); g.box(x + w / 2 - 22, y + 6, 44, 17, "#1c2425", 3); g.text(flags.power ? "▼ 13" : "--", x + w / 2, y + 20, 13, "#ff8a5a"); COLOURS.forEach(([, colour], i) => g.circle(x + w - 9, y + 110 + i * 15, 5, flags.power ? colour : "#4a5455")); },
  diary(g, x, y, w, h) { g.box(x - 40, y + 52, 190, 14, "#7a4f32"); g.box(x - 30, y + 66, 12, 44, "#5f3c26"); g.box(x + 126, y + 66, 12, 44, "#5f3c26"); g.shape([x, y + 50, x + 8, y + 22, x + w / 2, y + 30, x + w - 8, y + 22, x + w, y + 50], "#f0e6cd"); g.line([x + w / 2, y + 30, x + w / 2, y + 50], "#a28c66", 2); },
  portrait(g, x, y, w, h) { g.box(x, y, w, h, "#c79a45", 4); g.box(x + 10, y + 10, w - 20, h - 34, "#2f2a2c"); g.oval(x + w / 2, y + 48, 17, 22, "#d8c3ac"); g.shape([x + 18, y + h - 24, x + 35, y + 72, x + 65, y + 72, x + 82, y + h - 24], "#e9ece8"); g.box(x + 28, y + h - 18, w - 56, 11, "#f2dfa6", 2); },
  paper(g, x, y, w, h) { g.box(x, y, w, h, "#3b2c20", 3); g.box(x + 7, y + 7, w - 14, h - 14, has("violet lamp") ? "#8a6be0" : "#f0ead8"); if (has("violet lamp")) { g.text("SAFE", x + w / 2, y + 40, 16, "#e8ff9a"); g.text(codes.safe, x + w / 2, y + 62, 18, "#e8ff9a"); } },
  cabinet(g, x, y, w, h) { g.box(x, y, w, h, "#6d7a6c", 4); [0, 1, 2].forEach((i) => { g.box(x + 7, y + 8 + i * 62, w - 14, 54, flags.cabinet && i === 1 ? "#2a312a" : "#829080", 3); g.box(x + w / 2 - 13, y + 26 + i * 62, 26, 7, "#c9d0c4", 3); }); },
  safe(g, x, y, w, h) { g.box(x, y, w, h, "#343c40", 8); g.box(x + 9, y + 9, w - 18, h - 18, flags.safe ? "#0f1315" : "#566268", 5); if (!flags.safe) { g.circle(x + w / 2, y + h / 2, 19, "#aab4b6"); g.line([x + w / 2 - 14, y + h / 2, x + w / 2 + 14, y + h / 2], "#343c40", 4); g.line([x + w / 2, y + h / 2 - 14, x + w / 2, y + h / 2 + 14], "#343c40", 4); } },
  door(g, x, y, w, h, spot) { g.box(x - 6, y - 6, w + 12, h + 6, "#2a3032"); g.box(x, y, w, h, spot[0] === "exit" ? "#7a3b3b" : "#7f6650", 3); g.box(x + w / 2 - 20, y + 26, 40, 50, "#b6d0cf", 4); g.circle(x + w - 15, y + h / 2 + 12, 7, "#e6d39a"); if (spot[0] === "exit") g.box(x + w - 26, y + h / 2 - 28, 18, 26, has("key card") ? "#5fe08a" : "#ff5a4a", 3); },
  coat(g, x, y, w, h) { g.line([x + w / 2, y - 20, x + w / 2, y + 6], "#8d9a9c", 5); g.shape([x + 18, y + 8, x + w - 18, y + 8, x + w, y + 80, x + w - 12, y + h, x + 12, y + h, x, y + 80], "#eef2f0"); g.line([x + w / 2, y + 20, x + w / 2, y + h - 6], "#b7c3c2", 3); g.box(x + 52, y + 105, 24, 28, "#d6dfdd", 3); if (!flags.coat) g.box(x + 57, y + 96, 15, 15, "#1f3d52"); },
  machine(g, x, y, w, h) { g.box(x, y + h - 60, w, 24, "#d7dfe0", 6); g.box(x + 16, y + h - 36, 14, 36, "#8a979b"); g.box(x + w - 30, y + h - 36, 14, 36, "#8a979b"); g.box(x + w - 34, y, 18, h - 60, "#8a979b"); g.box(x + 50, y + 14, w - 70, 34, "#b9c6c9", 8); g.shape([x + 70, y + 48, x + 110, y + 48, x + 122, y + 72, x + 58, y + 72], "#6f7f85"); g.shape([x + 60, y + 72, x + 120, y + 72, x + 140, y + h - 60, x + 40, y + h - 60], `#9ff0ff${Math.floor(kit.time * 1.5) % 3 ? "22" : "44"}`); },
  lightbox(g, x, y, w, h) { g.glow(x + w / 2, y + h / 2, 170, "#bfe9ff44"); g.box(x, y, w, h, "#8a979b", 5); g.box(x + 9, y + 9, w - 18, h - 18, flags.film ? "#0c2233" : "#e2f6ff"); if (flags.film) { [-30, -11, 8, 27].forEach((d, i) => g.line([x + w / 2 + d, y + 78, x + w / 2 + d * 1.4, y + 28 + (i % 3) * 5], "#bfe9ff", 7)); g.circle(x + w / 2, y + 88, 29, "#7fb4cc"); g.text(codes.film, x + w / 2, y + 95, 21, "#fff"); } },
  shelf(g, x, y, w, h) { [0, 1].forEach((row) => { g.box(x, y + 62 + row * 74, w, 8, "#7a5b3e"); for (let i = 0; i < 7; i++) { const tall = 26 + (i * 17 + row * 9) % 22; g.box(x + 8 + i * 29, y + 62 + row * 74 - tall, 20, tall, COLOURS[(i + row) % 4][1], 5); g.box(x + 13 + i * 29, y + 55 + row * 74 - tall, 10, 8, "#e9e2cf", 2); } }); if (!flags.jar) { g.box(x + w - 32, y + 98, 26, 38, "#dff3f2", 6); g.box(x + w - 30, y + 94, 22, 7, "#9ab", 2); } },
  recipe(g, x, y, w, h) { g.box(x, y, w, h, "#f0e6c4", 3); codes.recipe.forEach((count, i) => { for (let n = 0; n < count; n++) g.circle(x + 16 + n * 17, y + 24 + i * 22, 7, COLOURS[i][1]); }); g.circle(x + w / 2, y + 5, 4, "#c04a3a"); },
  bench(g, x, y, w, h) { g.box(x, y + 40, w, 14, "#c6cfca", 3); g.box(x + 10, y + 54, w - 20, h - 54, "#5d7263"); g.shape([x + 60, y + 40, x + 77, y + 8, x + 77, y - 8, x + 91, y - 8, x + 91, y + 8, x + 108, y + 40], flags.acid ? "#b7f05a" : "#cfe6e6"); g.line([x + 160, y + 40, x + 160, y - 4, x + 192, y - 4], "#8a979b", 5); g.box(x + 184, y - 4, 13, 36, "#4a8fe0", 5); },
  letter(g, x, y, w, h) { g.box(x, y + 26, w, 40, "#f3ead6", 2); g.line([x, y + 26, x + w / 2, y + 48, x + w, y + 26], "#b7a27c", 2.5); g.box(x - 10, y + 66, w + 20, 8, "#7a5b3e"); },
  monitor(g, x, y, w, h) { g.box(x + w / 2 - 5, y + 84, 10, h - 20, "#8a979b"); g.box(x, y, w, 86, "#dbe3e0", 9); g.box(x + 9, y + 10, w - 18, 56, "#0a1c14", 4); const beat = []; for (let i = 0; i < 14; i++) { const p = (i + Math.floor(kit.time * 10)) % 14; beat.push(x + 14 + i * 5.4, y + 40 + (p === 6 ? -20 : p === 7 ? 15 : 0)); } g.line(beat, "#6fe08a", 2.5); },
  table(g, x, y, w, h) { g.circle(x + w / 2, y - 150, 40, "#8a979b"); g.circle(x + w / 2, y - 146, 28, "#fff6d6"); g.shape([x + w / 2 - 28, y - 130, x + w / 2 + 28, y - 130, x + w + 16, y + 34, x - 16, y + 34], "#fff6d61c"); g.box(x, y + 34, w, 18, "#6f9a96", 7); g.box(x + w / 2 - 14, y + 52, 28, h - 60, "#8a979b"); g.box(x + w / 2 - 46, y + h - 12, 92, 12, "#66757a", 4); [40, 130].forEach((d) => g.box(x + d, y + 26, 11, 32, "#6a4a32", 3)); },
  generator(g, x, y, w, h) { const j = flags.generator ? Math.sin(kit.time * 60) * 1.5 : 0; g.box(x + j, y + 20, w, h - 26, "#b5872e", 9); for (let i = 0; i < 4; i++) g.box(x + 14 + j, y + 38 + i * 13, 44, 6, "#5a4216", 3); g.circle(x + w - 26 + j, y + 66, 17, "#3b3f40"); if (flags.generator) g.line([x + w - 26, y + 66, x + w - 26 + Math.cos(kit.time * 12) * 24, y + 66 + Math.sin(kit.time * 12) * 24], "#ddd", 6); g.circle(x + w - 22 + j, y + 34, 6, flags.generator ? "#6fe08a" : "#5a2320"); },
  chains(g, x, y, w, h) { g.box(x - 6, y - 6, w + 12, h + 6, "#2a3032"); g.box(x, y, w / 2 - 2, h, "#8a5348"); g.box(x + w / 2 + 2, y, w / 2 - 2, h, "#8a5348"); g.box(x + 25, y - 34, w - 50, 22, flags.generator ? "#3fae62" : "#28332c", 3); g.text("EXIT", x + w / 2, y - 18, 14, flags.generator ? "#eafff0" : "#56645a"); if (!flags.chains) [[0, 90, 1, 170], [0, 170, 1, 90]].forEach(([, a, , b]) => { for (let i = 0; i <= 10; i++) { g.ctx.strokeStyle = "#c3ccce"; g.ctx.lineWidth = 4; g.ctx.beginPath(); g.ctx.ellipse(x + 6 + i * (w - 12) / 10, y + a + (b - a) * i / 10, 9, 5, 0.5, 0, 7); g.ctx.stroke(); } }); }
};
["back", "xray", "exit", "theatre"].forEach((name) => { ART[name] = ART.door; });

function drawRun(g, big) {
  g.box(0, 0, W, 450, "#1d1013");
  const push = Math.max(0, run.open) * 0.5;
  g.shape([0, 0, 90, 70, 90, 372, 0, 450], "#40252a");
  g.shape([W, 0, W - 90, 70, W - 90, 372, W, 450], "#40252a");
  g.box(90, 70, W - 180, 302, "#5a3438");
  g.shape([0, 450, 90, 372, W - 90, 372, W, 450], "#2b1c20");
  const alarm = 0.5 + Math.sin(kit.time * 6) * 0.5;
  g.glow(W / 2, 20, 260, `#ff3b3b${Math.floor(40 + alarm * 70).toString(16)}`);
  [0, 1, 2].forEach((i) => {
    const [x, y, w, h] = doorBox(i);
    g.box(x - 7, y - 7, w + 14, h + 7, "#241519");
    g.box(x, y, w, h, "#7f9a98", 3);
    g.box(x + w / 2 - 3, y, 6, h, "#5f7876");
    [0.27, 0.73].forEach((side) => g.box(x + w * side - 17, y + 32, 34, 44, "#223034", 4));
    g.circle(x + w / 2, y + 128, 27, "#f0ead8");
    g.text(["✚", "☾", "★", "◆"][run.sign.marks[i]], x + w / 2, y + 139, 30, "#8c3b3b");
    g.text(["◀", "Use", "▶"][i], x + w / 2, y + h - 18, 19, "#223034");
  });
  g.box(W / 2 - 300, 66, 600, 52, "#0f1a14", 6);
  g.text(run.sign.text, W / 2, 103, big > 1 ? 34 : 26, "#7dffa5");
  if (push) { g.ctx.globalAlpha = push * 3; g.box(0, 0, W, 450, "#000"); g.ctx.globalAlpha = 1; }
  // The nurse's shadow falls over you as she gains
  const near = 1 - clamp(run.gap, 0, 1);
  g.ctx.globalAlpha = 0.25 + near * 0.65;
  const top = 450 - near * 330;
  g.shape([W / 2 - 170, 460, W / 2 - 100, top + 130, W / 2 + 100, top + 130, W / 2 + 170, 460], "#050203");
  g.circle(W / 2, top + 78, 62, "#050203");
  g.shape([W / 2 - 66, top + 40, W / 2 - 46, top - 14, W / 2 + 46, top - 14, W / 2 + 66, top + 40], "#050203");
  g.box(W / 2 - 5, top - 4, 10, 32, "#7a1f22");
  g.box(W / 2 - 16, top + 7, 32, 10, "#7a1f22");
  g.ctx.globalAlpha = 1;
  g.text("Nurse", 20, 34, 16, "#ffd8d2", "left");
  g.bar(76, 21, 170, 15, 1 - run.gap, "#ff4545");
}

function draw(g, view) {
  const { ctx } = g;
  const big = el("screen").clientWidth < 520 ? 1.75 : 1; // larger labels on phones
  ctx.save();
  ctx.scale(view.w / W, 1);
  if (run) drawRun(g, big);
  else {
    const place = rooms[room];
    g.sky(W, 355, ...place.wall);
    for (let x = 0; x < W; x += 80) g.box(x, 0, 2, 355, "#00000018");
    g.box(0, 225, W, 5, "#00000028");
    [[90, 40], [560, 30], [330, 300], [700, 60]].forEach(([x, y], i) => g.line([x, y, x + 12, y + 18, x + 5, y + 30, x + 20 + i * 4, y + 48], "#00000030", 2));
    g.box(0, 355, W, 95, place.floor);
    for (let x = -100; x < W; x += 90) g.line([W / 2 + (x - W / 2) * 0.9, 355, W / 2 + (x - W / 2) * 1.4, 450], "#00000028", 2);
    g.box(0, 350, W, 8, "#00000040");
    const lit = room === "corridor" && !flags.power ? "#000000a8" : null;
    place.spots.forEach((spot) => ART[spot[0]](g, spot[2], spot[3], spot[4], spot[5], spot));
    const flicker = Math.sin(kit.time * 21) > 0.96 ? 0.35 : 0;
    const dim = ctx.createRadialGradient(W / 2, 170, 160, W / 2, 200, 560);
    dim.addColorStop(0, `rgba(0,0,0,${flicker})`);
    dim.addColorStop(1, "rgba(0,0,0,.82)");
    ctx.fillStyle = lit || dim;
    ctx.fillRect(0, 0, W, 450);

    const hover = kit.pointer.used && place.spots.find(([, , x, y, w, h]) => { const px = kit.pointer.x / view.w * W; return px >= x && px <= x + w && kit.pointer.y >= y && kit.pointer.y <= y + h; });
    const spot = hover || place.spots[chosen];
    if (spot && !puzzleOpen()) {
      const [, label, x, y, w, h] = spot;
      ctx.strokeStyle = "#ffe9a8";
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -kit.time * 20;
      ctx.strokeRect(x - 5, y - 5, w + 10, h + 10);
      ctx.setLineDash([]);
      const wide = 200 * big;
      const middle = clamp(x + w / 2, wide / 2 + 4, W - wide / 2 - 4);
      const labelY = Math.max(4, y - 10 - 27 * big);
      g.box(middle - wide / 2, labelY, wide, 27 * big, "#000000c8", 8);
      g.text(label, middle, labelY + 19 * big, 17 * big, "#ffe9a8");
    }
    g.box(12, 385, W - 24, 54, "#00000090", 12);
    g.text(items.length ? `Items: ${items.join(", ")}` : "Items: none yet", 30, big > 1 ? 423 : 419, big > 1 ? 33 : 20, "#e6d39a", "left");
    if (left < 60 && Math.floor(kit.time * 2) % 2) g.text("She is close to the door...", W / 2, 40, 18 * big, "#ff8a7a");
  }
  ctx.restore();
}

kit.ready();
