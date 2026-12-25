// Hidden Secrets: find the listed objects before the time runs out.
const { el, sound, message } = GameKit;
const { THINGS, SCENES } = SecretArt;
const WRONG_TAP_SECONDS = 3;
const HINT_SECONDS = 10;

// Levels 1 to 5 visit each scene by day. Levels 6 to 10 return after dark, with smaller objects.
const LEVELS = Array.from({ length: SCENES.length * 2 }, (_, i) => {
  const night = i >= SCENES.length;
  return {
    scene: SCENES[i % SCENES.length],
    night,
    find: 6 + Math.floor(i / 2),
    seconds: night ? 100 - (i - 5) * 4 : 90 - i * 4,
    scale: night ? 0.82 : 1.02
  };
});

let timer = null;
let timeLeft = 0;
let wanted = [];
let found = 0;
let wrong = 0;
let svg = null;

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const accuracy = () => (found + wrong ? found / (found + wrong) : 1);

const game = GameKit.levels({
  key: "hidden-secrets-scores",
  count: LEVELS.length,
  intro: "Find every object on the list before the clock runs out. Quick, careful searching scores the most.",
  name: (i) => LEVELS[i].scene.name + (LEVELS[i].night ? " After Dark" : ""),
  hints: () => null,
  hintUsed: showHint,
  stats: () => [["⏱️ Time", Math.ceil(timeLeft)], ["🔎 Found", `${found}/${wanted.length}`], ["🎯 Accuracy", `${Math.round(accuracy() * 100)}%`]],
  load(i) {
    const level = LEVELS[i];
    const { back, front, slots } = level.scene.draw();
    const names = shuffle(Object.keys(THINGS));
    const places = shuffle(slots);
    wanted = names.slice(0, level.find);
    found = 0;
    wrong = 0;
    timeLeft = level.seconds;

    // The other places hold objects that aren't on the list
    const things = places.slice(0, names.length).map(([x, y], n) => {
      const turn = Math.round(Math.random() * 70 - 35);
      return `<g class="thing" data-name="${names[n]}" transform="translate(${x} ${y})">
        <circle r="31" fill="transparent"/><g transform="rotate(${turn}) scale(${level.scale})">${THINGS[names[n]][1]}</g></g>`;
    }).join("");
    const dark = level.night ? '<rect width="800" height="600" fill="#1d1a4f" opacity=".42" pointer-events="none"/>' : "";
    el("stage").className = el("zoom").getAttribute("aria-pressed") === "true" ? "scene zoomed" : "scene";
    el("stage").innerHTML = `<svg viewBox="0 0 800 600" role="group" aria-label="${level.scene.name}">
      <g>${back}</g>${things}<g pointer-events="none">${front}</g>${dark}</svg>`;
    svg = el("stage").firstChild;
    svg.addEventListener("click", (event) => tap(event.target.closest(".thing")));
    el("wanted").replaceChildren(...wanted.map((name) => {
      const item = document.createElement("li");
      item.dataset.name = name;
      item.innerHTML = `<svg viewBox="-25 -25 50 50" aria-hidden="true">${THINGS[name][1]}</svg>`;
      item.append(THINGS[name][0]);
      return item;
    }));
    let last = performance.now();
    timer = setInterval(() => {
      const now = performance.now();
      // Time doesn't pass while the page is in the background
      if (!document.hidden) spend(Math.min(0.5, (now - last) / 1000));
      last = now;
    }, 200);
  },
  unload() {
    clearInterval(timer);
  }
});

function spend(seconds) {
  timeLeft = Math.max(0, timeLeft - seconds);
  game.showStats();
  if (timeLeft > 0) return;
  const missing = wanted.length - found;
  game.lose("Time's up!", [`You found ${found} of ${wanted.length} objects. ${missing} still hidden.`]);
}

function tap(thing) {
  if (!game.isPlaying()) return;
  const name = thing && thing.dataset.name;
  const item = name && el("wanted").querySelector(`[data-name="${name}"]:not(.got)`);
  if (!item) {
    wrong++;
    sound.bad();
    message(name ? `The ${THINGS[name][0].toLowerCase()} isn't on your list. -${WRONG_TAP_SECONDS} seconds` : `Nothing there. -${WRONG_TAP_SECONDS} seconds`);
    spend(WRONG_TAP_SECONDS);
    return;
  }
  found++;
  item.className = "got";
  // Bring it to the front so that it can be seen popping out
  svg.append(thing);
  thing.lastChild.outerHTML = `<g class="found">${thing.lastChild.outerHTML}</g>`;
  thing.classList.remove("thing");
  sound.good();
  message(`You found the ${THINGS[name][0].toLowerCase()}!`);
  game.showStats();
  if (found < wanted.length) return;
  const seconds = Math.ceil(timeLeft);
  const base = wanted.length * 10;
  const score = Math.round((base + seconds * 2) * accuracy());
  game.win(score, [`${base} for objects and ${seconds * 2} for speed, at ${Math.round(accuracy() * 100)}% accuracy.`]);
}

function showHint() {
  const item = shuffle([...el("wanted").querySelectorAll("li:not(.got)")])[0];
  if (!item) return;
  const thing = svg.querySelector(`.thing[data-name="${item.dataset.name}"]`);
  const ring = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  ring.setAttribute("class", "pointer");
  ring.setAttribute("r", 34);
  ring.setAttribute("transform", thing.getAttribute("transform"));
  svg.append(ring);
  setTimeout(() => ring.remove(), 2800);
  const box = thing.getBoundingClientRect();
  const stage = el("stage").getBoundingClientRect();
  el("stage").scrollBy({ left: box.left - stage.left - stage.width / 2, top: box.top - stage.top - stage.height / 2 });
  sound.tap();
  message(`💡 Look for the ring around the ${THINGS[item.dataset.name][0].toLowerCase()}. -${HINT_SECONDS} seconds`);
  spend(HINT_SECONDS);
}

el("zoom").addEventListener("click", () => {
  const on = el("stage").classList.toggle("zoomed");
  el("zoom").setAttribute("aria-pressed", on);
  el("zoom").textContent = on ? "🔍 Zoom: On" : "🔍 Zoom: Off";
});

game.menu();
