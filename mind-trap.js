// Mind Trap: brain teasers where the obvious answer is usually wrong.
const { el, sound, message, draggable, overlaps } = GameKit;
let timers = [];

function make(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className || "";
  if (text !== undefined) node.textContent = text;
  if (tag === "button") node.type = "button";
  return node;
}

function every(ms, action) {
  timers.push(setInterval(action, ms));
}

function shake(node) {
  node.classList.remove("shake");
  void node.offsetWidth; // restarts the animation
  node.classList.add("shake");
}

// Buttons where one label is right. options: text, or [text, font size]
function choices(options, answer, picture) {
  return (area) => {
    if (picture) area.append(make("div", "picture", picture));
    options.forEach((option) => {
      const [text, size] = [].concat(option);
      const button = make("button", "answer", text);
      if (size) button.style.fontSize = `${size}px`;
      button.addEventListener("click", () => (text === answer ? solved() : miss(button)));
      area.append(button);
    });
  };
}

const LEVELS = [
  {
    name: "Size Matters",
    question: "Tap the number with the highest value.",
    hints: ["Don't be fooled by big letters.", "Compare the values: 9, 27, 54 and 81."],
    note: "81 is the highest, however small it looks.",
    build: choices([["9", 84], ["27", 52], ["81", 15], ["54", 34]], "81")
  },
  {
    name: "Calendar Trouble",
    question: "How many months have 28 days?",
    hints: ["The question doesn't say \"only 28 days\".", "Does March have a 28th day? Does July?"],
    note: "All 12 months have at least 28 days.",
    build: choices(["1", "2", "6", "12"], "12", "📅")
  },
  {
    name: "Low to High",
    question: "Tap the numbers in order, from lowest to highest.",
    hints: ["Zero is not the lowest number here.", "The order starts with -7, then -2."],
    note: "Negative numbers come first: -7, -2, 0, 4, 12.",
    build(area) {
      const order = ["-7", "-2", "0", "4", "12"];
      let next = 0;
      const buttons = ["4", "-2", "12", "0", "-7"].map((text) => {
        const button = make("button", "answer", text);
        button.addEventListener("click", () => {
          if (button.classList.contains("used")) return;
          if (text !== order[next]) {
            next = 0;
            buttons.forEach((other) => other.classList.remove("used"));
            miss(button);
            return;
          }
          button.classList.add("used");
          sound.tap();
          if (++next === order.length) solved();
        });
        return button;
      });
      area.append(...buttons);
    }
  },
  {
    name: "Sleepyhead",
    question: "This owl only wakes up at night. Wake it up.",
    hints: ["Poking the owl won't help. What makes it daytime?", "Drag the sun down behind the hill."],
    note: "No sun, no daytime. Good evening, owl!",
    build(area) {
      area.classList.add("sky");
      const sun = make("div", "", "☀️");
      sun.setAttribute("aria-label", "Sun");
      sun.style.cssText = "left: 14%; top: 24px; z-index: 1";
      const hill = make("div", "hill");
      hill.style.zIndex = 2;
      const owl = make("button", "owl", "🦉");
      owl.style.cssText = "right: 18%; bottom: 58px; z-index: 3";
      const zzz = make("div", "", "💤");
      zzz.style.cssText = "right: 12%; bottom: 122px; font-size: 34px; z-index: 3";
      owl.addEventListener("click", () => miss(owl, "Zzz... it's still daytime."));
      draggable(sun, () => {
        const box = area.getBoundingClientRect();
        const now = sun.getBoundingClientRect();
        const middle = now.left + now.width / 2;
        const gone = now.top > box.top + box.height * 0.62 || now.bottom < box.top + 10 || middle < box.left || middle > box.right;
        if (!gone || area.classList.contains("night")) return;
        area.classList.add("night");
        sun.style.visibility = "hidden";
        zzz.textContent = "🌙";
        zzz.style.cssText = "left: 16%; top: 24px; font-size: 58px";
        solved(900);
      });
      area.append(sun, hill, owl, zzz);
    }
  },
  {
    name: "Locked Out",
    question: "The door is locked. Use the key to open it.",
    hints: ["Where can you see a key? Read carefully.", "Drag the word \"key\" from the question to the door."],
    note: "The key was in the question all along.",
    build(area, question) {
      const [before, after] = question.textContent.split("key");
      const key = make("span", "word-key", "key");
      const door = make("div", "door", "🚪");
      question.replaceChildren(before, key, after);
      door.addEventListener("click", () => miss(door, "Locked. You need the key."));
      draggable(key, () => {
        if (!overlaps(key, door)) return;
        key.style.visibility = "hidden";
        solved(300);
      });
      area.append(door);
    }
  },
  {
    name: "Apple Maths",
    question: "There are 5 apples. You take away 2. How many apples do you have?",
    hints: ["Read the last three words again.", "You took some apples. How many did you take?"],
    note: "You took 2 apples, so you have 2.",
    build: choices(["3", "5", "2", "0"], "2", "🍎🍎🍎🍎🍎")
  },
  {
    name: "Patience",
    question: "Don't touch anything until the bar is full.",
    hints: ["Those buttons are very tempting.", "Take your hands off the screen and wait 5 seconds."],
    note: "Sometimes the right move is no move.",
    build(area) {
      const meter = make("div", "meter");
      const bar = make("div");
      let full = 0;
      meter.append(bar);
      area.append(meter, make("button", "answer", "Skip"), make("button", "answer", "Go faster"));
      const touched = () => {
        full = 0;
        miss(meter, "Hands off! The bar starts again.");
      };
      area.addEventListener("pointerdown", touched);
      area.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") touched();
      });
      every(100, () => {
        if (document.hidden) return;
        full += 2;
        bar.style.width = `${full}%`;
        if (full >= 100) solved();
      });
    }
  },
  {
    name: "Clean Cut",
    question: "Cut the number 8 in half from top to bottom. What does each half look like?",
    hints: ["This isn't about dividing.", "Draw an 8 and cover its left side."],
    note: "The right half of an 8 looks like a 3.",
    build: choices(["4", "0", "3", "2"], "3")
  },
  {
    name: "Candlelight",
    question: "Ten candles are burning. The wind blows out 3 and nobody relights them. How many candles are left the next day?",
    hints: ["What happens to a candle that burns all night?", "Seven candles burn down to nothing."],
    note: "The 7 burning candles melt away. Only the 3 that went out are left.",
    build: choices(["10", "7", "3", "0"], "3", "🕯️🕯️🕯️🕯️🕯️🕯️🕯️🕯️🕯️🕯️")
  },
  {
    name: "One Little Line",
    question: "Add one straight line to make this true. Tap where you would draw it.",
    hints: ["A plus sign is nearly another number.", "One extra line turns + into 4."],
    note: "A line turns + into 4, and 545 + 5 = 550. Turning = into ≠ works too!",
    build(area) {
      const row = make("div", "equation");
      ["5", "+", "5", "+", "5", "=", "5", "5", "0"].forEach((text, i) => {
        const button = make("button", "", text);
        button.setAttribute("aria-label", `Draw on ${text === "+" ? "plus" : text === "=" ? "equals" : text}`);
        button.addEventListener("click", () => {
          if (text !== "+" && text !== "=") return miss(button);
          button.textContent = text === "+" ? "4" : "≠";
          button.style.color = "#bf5288";
          solved(700);
        });
        row.append(button);
      });
      area.append(row);
    }
  },
  {
    name: "Low Battery",
    question: "The robot's battery is empty. Charge it to 100%.",
    hints: ["Tapping isn't enough. Phones don't charge in one tap either.", "Press the plug and keep holding it."],
    note: "Charging takes a steady connection.",
    build(area) {
      const robot = make("div", "picture", "🤖 0%");
      const meter = make("div", "meter");
      const bar = make("div");
      const plug = make("button", "answer drag", "🔌 Charge");
      let held = false;
      let charge = 0;
      meter.append(bar);
      plug.addEventListener("pointerdown", () => { held = true; });
      plug.addEventListener("contextmenu", (event) => event.preventDefault());
      plug.addEventListener("keydown", (event) => { if (event.key === " " || event.key === "Enter") held = true; });
      ["pointerup", "pointerleave", "pointercancel", "keyup", "blur"].forEach((type) => {
        plug.addEventListener(type, () => { held = false; });
      });
      every(60, () => {
        charge = Math.max(0, charge + (held ? 2.5 : -5));
        bar.style.width = `${Math.min(100, charge)}%`;
        robot.textContent = `🤖 ${Math.round(Math.min(100, charge))}%`;
        if (charge >= 100) solved();
      });
      area.append(robot, meter, plug);
    }
  },
  {
    name: "F Is for Focus",
    question: "How many times does the letter F appear in this sentence?",
    hints: ["Most people miss the short words.", "Look at every \"OF\"."],
    note: "There are 6. The three in \"OF\" are easy to skip.",
    build(area) {
      area.append(make("div", "caps", "FINISHED FILES ARE THE RESULT OF YEARS OF SCIENTIFIC STUDY COMBINED WITH THE EXPERIENCE OF YEARS."));
      choices(["3", "4", "5", "6"], "6")(area);
    }
  },
  {
    name: "What Comes Next?",
    question: "Which letter comes next?  J, F, M, A, M, ?",
    hints: ["Think of something with twelve parts.", "January, February, March..."],
    note: "They are the months of the year, so June comes next.",
    build: choices(["A", "N", "J", "S"], "J")
  },
  {
    name: "Big Chill",
    question: "Put the elephant in the fridge.",
    hints: ["What do you do first when you put milk in the fridge?", "Tap the fridge to open it, then drag the elephant in."],
    note: "Open the door, put in the elephant, close the door.",
    build(area) {
      const elephant = make("div", "door", "🐘");
      elephant.setAttribute("aria-label", "Elephant");
      elephant.style.cssText = "font-size: 96px; z-index: 2";
      const fridge = make("button", "fridge", "Fridge");
      let warned = false;
      fridge.addEventListener("click", () => {
        fridge.classList.toggle("open");
        fridge.textContent = fridge.classList.contains("open") ? "" : "Fridge";
        fridge.setAttribute("aria-label", fridge.classList.contains("open") ? "Fridge, open" : "Fridge, closed");
        warned = false;
        sound.tap();
      });
      draggable(elephant, () => {
        if (!overlaps(elephant, fridge)) { warned = false; return; }
        if (fridge.classList.contains("open")) {
          elephant.style.visibility = "hidden";
          fridge.classList.remove("open");
          fridge.textContent = "🐘 Brrr!";
          solved(700);
        } else if (!warned) {
          warned = true;
          miss(fridge, "Bump! The door is closed.");
        }
      });
      area.append(elephant, fridge);
    }
  },
  {
    name: "The Final Question",
    question: "Do you give up?",
    hints: ["You know the answer. It's just hard to catch.", "Keep chasing \"No\". It gets tired after a few jumps."],
    note: "You never gave up. That's how you finish Mind Trap!",
    build(area) {
      const yes = make("button", "answer", "Yes");
      const no = make("button", "answer", "No");
      let jumps = 0;
      yes.style.fontSize = "44px";
      yes.addEventListener("click", () => miss(yes, "Really? You've come so far!"));
      const dodge = (event) => {
        if (jumps >= 5) return;
        jumps++;
        event.preventDefault();
        const x = (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * (area.clientWidth / 2 - 130));
        no.style.position = "absolute";
        no.style.left = `calc(50% + ${x}px - 46px)`;
        no.style.top = `${[8, 210, 20, 200, 110][jumps - 1]}px`;
        if (jumps === 5) no.textContent = "Fine, no.";
      };
      no.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") dodge(event); });
      no.addEventListener("click", () => {
        if (jumps < 5) dodge(new Event("dodge"));
        else solved();
      });
      area.append(yes, no);
    }
  }
];

let finished = false;

const game = GameKit.levels({
  key: "mind-trap-scores",
  count: LEVELS.length,
  intro: "Fifteen puzzles that don't play fair. Read carefully and expect the unexpected.",
  name: (i) => LEVELS[i].name,
  hints: (i) => LEVELS[i].hints,
  load(i) {
    finished = false;
    const trap = make("div", "trap");
    const question = make("p", "question", LEVELS[i].question);
    const area = make("div", "area");
    trap.append(question, area);
    el("stage").replaceChildren(trap);
    trap.dataset.level = i;
    LEVELS[i].build(area, question);
  },
  unload() {
    timers.forEach(clearInterval);
    timers = [];
  }
});

function solved(delay = 0) {
  if (finished) return;
  finished = true;
  const { note } = LEVELS[Number(el("stage").firstChild.dataset.level)];
  if (delay) sound.good();
  const trap = el("stage").firstChild;
  setTimeout(() => {
    // The player may have left the level during the short pause
    if (el("stage").firstChild === trap) game.win(game.points(), [note]);
  }, delay);
}

function miss(node, text = "Nope! Think again.") {
  if (finished) return;
  sound.bad();
  shake(node);
  game.penalty(20);
  message(text);
}

game.menu();
