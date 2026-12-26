// Shared by the puzzle games: saving, sounds, the message panel, dragging and level progress.
const GameKit = (() => {
  const el = (id) => document.getElementById(id);

  // Storage can be blocked in private browsing, so the games must work without it.
  function load(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value === null ? fallback : value;
    } catch {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch { /* progress lasts until the page closes */ }
  }

  const sound = (() => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    let audio = null;
    let on = true;

    // Browsers only allow audio after a click or key press, so this is called when a sound is due.
    function context() {
      if (!AudioContextClass) return null;
      if (!audio) audio = new AudioContextClass();
      if (audio.state !== "running") audio.resume().catch(() => {});
      return audio;
    }

    // Each note is [frequency, delay in seconds, length in seconds].
    function play(notes, type = "triangle", volume = 0.1) {
      if (!on || !context()) return;
      notes.forEach(([frequency, delay, length]) => {
        const start = audio.currentTime + 0.01 + delay;
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = type;
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(start + length);
      });
    }

    return {
      context,
      isOn: () => on,
      tap: () => play([[440, 0, 0.08]], "sine", 0.06),
      good: () => play([[660, 0, 0.14], [880, 0.09, 0.25]]),
      bad: () => play([[220, 0, 0.18], [165, 0.12, 0.3]], "triangle", 0.12),
      win: () => play([[523, 0, 0.2], [659, 0.12, 0.2], [784, 0.24, 0.2], [1047, 0.36, 0.6]]),
      toggle() {
        on = !on;
        return on;
      }
    };
  })();

  function message(text) {
    el("message").textContent = text;
  }

  // items: [label, value] pairs
  function stats(items) {
    const box = el("stats");
    if (box.children.length !== items.length) {
      box.replaceChildren(...items.map(() => {
        const div = document.createElement("div");
        div.append("", document.createElement("span"));
        return div;
      }));
    }
    items.forEach(([label, value], i) => {
      box.children[i].firstChild.textContent = `${label}: `;
      box.children[i].lastChild.textContent = value;
    });
  }

  function panel({ title, big, lines = [], extra, buttons = [] }) {
    const box = el("panel");
    box.replaceChildren();
    const add = (tag, text, className) => {
      const node = document.createElement(tag);
      node.textContent = text;
      if (className) node.className = className;
      box.append(node);
    };
    add("h2", title);
    if (big !== undefined) add("p", big, "big");
    lines.filter(Boolean).forEach((line) => add("p", line));
    const row = document.createElement("div");
    row.className = "panel-buttons";
    buttons.forEach(([text, action, ghost]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = ghost ? "btn btn-ghost" : "btn";
      button.textContent = text;
      button.addEventListener("click", action);
      row.append(button);
    });
    box.append(row);
    if (extra) box.append(extra);
    box.hidden = false;
    el("stage").inert = true;
    const first = row.querySelector("button");
    if (first) first.focus({ preventScroll: true });
  }

  function hidePanel() {
    el("panel").hidden = true;
    el("stage").inert = false;
  }

  function overlaps(a, b) {
    const p = a.getBoundingClientRect();
    const q = b.getBoundingClientRect();
    return p.left < q.right && p.right > q.left && p.top < q.bottom && p.bottom > q.top;
  }

  // Works with a mouse, a finger, or the arrow keys once the item is focused.
  function draggable(node, onMove) {
    let x = 0;
    let y = 0;
    let from = null;
    node.classList.add("drag");
    node.tabIndex = 0;
    const place = () => {
      node.style.transform = `translate(${x}px, ${y}px)`;
      onMove(node);
    };
    node.addEventListener("pointerdown", (event) => {
      from = [event.clientX - x, event.clientY - y];
      node.setPointerCapture(event.pointerId);
      event.preventDefault();
      node.focus({ preventScroll: true });
    });
    node.addEventListener("pointermove", (event) => {
      if (!from) return;
      x = event.clientX - from[0];
      y = event.clientY - from[1];
      place();
    });
    const drop = () => { from = null; };
    node.addEventListener("pointerup", drop);
    node.addEventListener("pointercancel", drop);
    node.addEventListener("keydown", (event) => {
      const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!move) return;
      event.preventDefault();
      x += move[0] * 24;
      y += move[1] * 24;
      place();
    });
  }

  /* Runs a game made of numbered levels, with unlocking, hints and saved scores.
     config: key, count, intro, name(i), hints(i), load(i), unload(), stats(), hintUsed(n)
     Returns functions that the game calls while a level is being played. */
  function levels(config) {
    let scores = load(config.key, []);
    if (!Array.isArray(scores)) scores = [];
    let current = 0;
    let points = 100;
    let hintsShown = 0;
    let playing = false;

    const total = () => scores.reduce((sum, score) => sum + (score || 0), 0);
    const unlocked = (i) => i === 0 || scores[i - 1] > 0;

    function showStats() {
      stats([
        ["Level", `${current + 1}/${config.count}`],
        ...(config.stats ? config.stats() : [["Points", points]]),
        ["Total", total()]
      ]);
    }

    function stop() {
      playing = false;
      if (config.unload) config.unload();
      el("hint").disabled = true;
      el("restart").disabled = true;
    }

    function start(i, fresh) {
      stop();
      if (fresh || i !== current) {
        points = 100;
        hintsShown = 0;
      }
      current = i;
      playing = true;
      hidePanel();
      el("hint").disabled = false;
      el("restart").disabled = false;
      message(`Level ${i + 1}: ${config.name(i)}`);
      config.load(i);
      showStats();
    }

    function menu() {
      stop();
      const grid = document.createElement("div");
      grid.className = "level-grid";
      for (let i = 0; i < config.count; i++) {
        const button = document.createElement("button");
        const note = document.createElement("small");
        button.type = "button";
        button.disabled = !unlocked(i);
        note.textContent = scores[i] ? scores[i] : unlocked(i) ? "Play" : "🔒";
        button.append(String(i + 1), note);
        button.setAttribute("aria-label", `Level ${i + 1}, ${scores[i] ? `best ${scores[i]} points` : unlocked(i) ? "not finished" : "locked"}`);
        if (scores[i]) button.className = "done";
        button.addEventListener("click", () => start(i, true));
        grid.append(button);
      }
      let next = 0;
      while (next < config.count - 1 && scores[next] > 0) next++;
      message("Choose a level to play.");
      showStats();
      panel({
        title: total() ? "Welcome back!" : "Ready to play?",
        lines: [config.intro],
        buttons: [[`Play Level ${next + 1}`, () => start(next, true)]],
        extra: grid
      });
    }

    el("hint").addEventListener("click", () => {
      if (!playing) return;
      const list = config.hints(current);
      if (config.hintUsed) config.hintUsed();
      if (!list) return;
      if (hintsShown < list.length) {
        hintsShown++;
        points = Math.max(20, points - 25);
        showStats();
      }
      sound.tap();
      message(`💡 ${list[hintsShown - 1]}`);
    });
    el("restart").addEventListener("click", () => { if (playing) start(current, false); });
    el("levels").addEventListener("click", menu);

    return {
      menu,
      showStats,
      isPlaying: () => playing,
      points: () => points,
      penalty(amount) {
        points = Math.max(20, points - amount);
        showStats();
      },
      win(score, lines) {
        if (!playing) return;
        const last = current === config.count - 1;
        const better = score > (scores[current] || 0);
        stop();
        if (better) {
          scores[current] = score;
          save(config.key, scores);
        }
        sound.win();
        showStats();
        message(`Level ${current + 1} complete! 🎉`);
        const replay = ["Play Again", () => start(current, true), true];
        panel({
          title: last ? "You finished the last level!" : "Level complete!",
          big: `${score} points`,
          lines: [...lines, last ? `Total score: ${total()}` : ""],
          buttons: last ? [["All Levels", menu], replay] : [["Next Level", () => start(current + 1, true)], replay]
        });
      },
      lose(title, lines) {
        if (!playing) return;
        stop();
        sound.bad();
        message("Not this time. Have another go!");
        panel({ title, lines, buttons: [["Try Again", () => start(current, false)], ["All Levels", menu, true]] });
      }
    };
  }

  el("sound").addEventListener("click", () => {
    const on = sound.toggle();
    el("sound").textContent = `🔔 Sounds: ${on ? "On" : "Off"}`;
    el("sound").setAttribute("aria-pressed", on);
  });

  return { el, load, save, sound, message, stats, panel, hidePanel, overlaps, draggable, levels };
})();
