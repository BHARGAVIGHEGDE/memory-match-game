// Engine shared by the canvas games: states, game loop, input, sound, particles and saving.
// Uses game-kit.js for storage, the message panel and the sound switch.
const ActionKit = (() => {
  const { el, load, save, sound, message, stats, panel, hidePanel } = GameKit;
  const STEP = 1 / 60;

  /* ---------- Sound: everything is generated, so there are no audio files ---------- */
  const audio = (() => {
    let noiseBuffer = null;
    let ambient = null;

    function output(context, volume, start, length, bus) {
      const gain = context.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      gain.connect(bus || context.destination);
      return gain;
    }

    function tone(from, { to = from, length = 0.15, type = "triangle", volume = 0.1, delay = 0, bus } = {}) {
      if (!sound.isOn()) return;
      const context = sound.context();
      if (!context) return;
      const start = context.currentTime + 0.005 + delay;
      const oscillator = context.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(from, start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + length);
      oscillator.connect(output(context, volume, start, length, bus));
      oscillator.start(start);
      oscillator.stop(start + length);
    }

    function hiss(context) {
      if (!noiseBuffer) {
        noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const source = context.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;
      return source;
    }

    function noise({ length = 0.2, volume = 0.15, cutoff = 1200, type = "lowpass", delay = 0 } = {}) {
      if (!sound.isOn()) return;
      const context = sound.context();
      if (!context) return;
      const start = context.currentTime + 0.005 + delay;
      const source = hiss(context);
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = cutoff;
      source.connect(filter).connect(output(context, volume, start, length));
      source.start(start, Math.random());
      source.stop(start + length);
    }

    // mood: { drone: [frequencies], wind: volume, notes: [midi or 0], beat: seconds, wave, volume }
    function startAmbient(mood) {
      stopAmbient();
      if (!mood || !sound.isOn()) return;
      const context = sound.context();
      if (!context) return;
      const bus = context.createGain();
      bus.gain.value = 1;
      bus.connect(context.destination);
      const nodes = [];
      (mood.drone || []).forEach((frequency) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.value = 0.05;
        oscillator.connect(gain).connect(bus);
        oscillator.start();
        nodes.push(oscillator);
      });
      if (mood.wind) {
        const source = hiss(context);
        const filter = context.createBiquadFilter();
        const gain = context.createGain();
        const sway = context.createOscillator();
        const depth = context.createGain();
        filter.type = "bandpass";
        filter.frequency.value = 320;
        filter.Q.value = 2;
        gain.gain.value = mood.wind;
        sway.frequency.value = 0.13;
        depth.gain.value = 180;
        sway.connect(depth).connect(filter.frequency);
        source.connect(filter).connect(gain).connect(bus);
        source.start();
        sway.start();
        nodes.push(source, sway);
      }
      let step = 0;
      const timer = mood.notes && setInterval(() => {
        const note = mood.notes[step++ % mood.notes.length];
        if (note) tone(440 * 2 ** ((note - 69) / 12), { length: mood.beat * 1.6, type: mood.wave || "triangle", volume: mood.volume || 0.035, bus });
      }, mood.beat * 1000);
      ambient = { bus, nodes, timer };
    }

    function stopAmbient() {
      if (!ambient) return;
      const { bus, nodes, timer } = ambient;
      ambient = null;
      clearInterval(timer);
      nodes.forEach((node) => node.stop());
      bus.disconnect();
    }

    return { tone, noise, startAmbient, stopAmbient };
  })();

  /* ---------- Drawing helpers ---------- */
  function painter(ctx) {
    const g = {
      ctx,
      circle(x, y, r, colour) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
        ctx.fill();
      },
      oval(x, y, rx, ry, colour, turn = 0) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, Math.PI * 2);
        ctx.fill();
      },
      box(x, y, w, h, colour, radius = 0) {
        ctx.fillStyle = colour;
        if (!radius || !ctx.roundRect) { ctx.fillRect(x, y, w, h); return; }
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, radius);
        ctx.fill();
      },
      // points: [x, y, x, y, ...]
      shape(points, colour) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
        ctx.closePath();
        ctx.fill();
      },
      line(points, colour, width = 2) {
        ctx.strokeStyle = colour;
        ctx.lineWidth = width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
        ctx.stroke();
      },
      text(value, x, y, size, colour, align = "center") {
        ctx.font = `bold ${size}px 'Trebuchet MS', Arial, sans-serif`;
        ctx.textAlign = align;
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = colour;
        ctx.fillText(value, x, y);
      },
      glow(x, y, r, colour) {
        const light = ctx.createRadialGradient(x, y, 0, x, y, r);
        light.addColorStop(0, colour);
        light.addColorStop(1, `${colour.slice(0, 7)}00`);
        ctx.fillStyle = light;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      },
      sky(w, h, ...colours) {
        const fill = ctx.createLinearGradient(0, 0, 0, h);
        colours.forEach((colour, i) => fill.addColorStop(i / (colours.length - 1), colour));
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, w, h);
      },
      bar(x, y, w, h, value, colour, back = "#00000080") {
        g.box(x, y, w, h, back, h / 2);
        if (value > 0) g.box(x + 2, y + 2, Math.max(h - 4, (w - 4) * Math.min(1, value)), h - 4, colour, (h - 4) / 2);
      }
    };
    return g;
  }

  /* config:
     key       where progress is saved
     height    height of the world in view; the width follows the shape of the screen
     actions   { name: [key codes] }
     pad       { left: [[action, label]], right: [...], cross: true, always: true }
     intro, how   text for the instructions screen; how is [[control, meaning]]
     levels    { count, word, name(i) } for games with stages
     mood      background sound, or a function that returns it
     start(level), update(dt), draw(g, view), hud()   the game itself */
  function create(config) {
    const canvas = el("screen");
    const ctx = canvas.getContext("2d");
    const g = painter(ctx);
    const view = { w: 800, h: config.height || 450 };
    const progress = { best: 0, unlocked: 0, ...load(config.key, {}) };
    const down = new Set();
    const hits = new Set();
    const pointer = { x: 0, y: 0, down: false, used: false };
    const particles = [];
    let state = "loading";
    let level = 0;
    let shake = 0;
    let carry = 0;
    let lastFrame = 0;
    let time = 0;

    function setState(next) {
      state = next;
      const playing = next === "playing";
      document.body.classList.toggle("is-playing", playing);
      el("pause").disabled = !playing;
      el("restart").disabled = !playing && next !== "paused";
      down.clear();
      hits.clear();
      pointer.down = false;
      if (playing) audio.startAmbient(typeof config.mood === "function" ? config.mood(level) : config.mood);
      else audio.stopAmbient();
    }

    function begin(i = level) {
      level = i;
      particles.length = 0;
      shake = 0;
      hidePanel();
      message("");
      setState("playing");
      config.start(i);
      stats(config.hud());
      if (document.activeElement) document.activeElement.blur();
      if (window.matchMedia("(pointer: coarse)").matches) {
        // A phone on its side only has room for the picture
        const sideways = window.matchMedia("(orientation: landscape) and (max-height: 540px)").matches;
        el(sideways ? "screen" : "stats").scrollIntoView({ block: sideways ? "center" : "start", behavior: "instant" });
      }
    }

    function howTo() {
      const list = document.createElement("ul");
      list.className = "how";
      const touch = window.matchMedia("(pointer: coarse)").matches ? [["Touch", "use the buttons with the picture"]] : [];
      [...touch, ...config.how].forEach(([control, meaning]) => {
        const item = document.createElement("li");
        const name = document.createElement("b");
        name.textContent = control;
        item.append(name, ` ${meaning}`);
        list.append(item);
      });
      return list;
    }

    function menu() {
      setState("menu");
      const extra = document.createElement("div");
      extra.append(howTo());
      if (config.levels && progress.unlocked > 0) {
        const grid = document.createElement("div");
        grid.className = "level-grid";
        grid.style.margin = "12px auto 0";
        for (let i = 0; i < config.levels.count; i++) {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = i + 1;
          button.disabled = i > progress.unlocked;
          button.title = config.levels.name(i);
          button.setAttribute("aria-label", `${config.levels.word} ${i + 1}: ${config.levels.name(i)}${button.disabled ? ", locked" : ""}`);
          if (i < progress.unlocked) button.className = "done";
          button.addEventListener("click", () => begin(i));
          grid.append(button);
        }
        extra.append(grid);
      }
      const from = config.levels ? Math.min(progress.unlocked, config.levels.count - 1) : 0;
      message(progress.best ? `Best score: ${progress.best}` : "");
      panel({
        title: config.title,
        lines: [config.intro],
        buttons: [[from ? `Continue: ${config.levels.word} ${from + 1}` : "Start Game", () => begin(from)]],
        extra
      });
    }

    function pause() {
      if (state !== "playing") return;
      setState("paused");
      panel({
        title: "Paused",
        buttons: [["Resume", () => { hidePanel(); setState("playing"); }], ["Restart", () => begin(), true], ["Menu", menu, true]],
        extra: howTo()
      });
    }

    // Ends the game or stage. extra: { title, lines, score, last }
    function end(won, { title, lines = [], score = 0, last = true, again = "Try Again" }) {
      if (state !== "playing") return;
      setState(won ? "victory" : "gameover");
      const record = score > progress.best;
      if (record) progress.best = score;
      if (won && config.levels) progress.unlocked = Math.max(progress.unlocked, Math.min(level + 1, config.levels.count));
      save(config.key, progress);
      if (won) sound.win(); else audio.tone(200, { to: 45, length: 0.9, type: "sawtooth", volume: 0.12 });
      const buttons = won && !last
        ? [[`Next ${config.levels.word}`, () => begin(level + 1)], ["Replay", () => begin(), true]]
        : [[won ? "Play Again" : again, () => begin(won && config.levels ? 0 : level)], ["Menu", menu, true]];
      message(won ? "Well played! 🎉" : "");
      panel({ title, big: `${score} points`, lines: [...lines, record ? "New best score!" : `Best score: ${progress.best}`], buttons });
    }

    function unlock(i) {
      if (i <= progress.unlocked) return;
      progress.unlocked = i;
      save(config.key, progress);
    }

    /* ---------- Particles ---------- */
    function burst(x, y, { count = 12, colours = ["#fff"], speed = 120, life = 0.6, size = 4, gravity = 0, up = 0 } = {}) {
      for (let i = 0; i < count && particles.length < 400; i++) {
        const angle = Math.random() * Math.PI * 2;
        const force = speed * (0.3 + Math.random() * 0.7);
        const span = life * (0.6 + Math.random() * 0.4);
        particles.push({ x, y, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force - up, life: span, span, size: size * (0.5 + Math.random() * 0.8), gravity, colour: colours[i % colours.length] });
      }
    }

    // Call inside draw, in the same coordinates that burst was given.
    function drawParticles() {
      particles.forEach((bit) => {
        ctx.globalAlpha = Math.max(0, bit.life / bit.span);
        g.circle(bit.x, bit.y, bit.size, bit.colour);
      });
      ctx.globalAlpha = 1;
    }

    /* ---------- Loop ---------- */
    function tick() {
      time += STEP;
      shake = Math.max(0, shake - STEP * 30);
      for (let i = particles.length - 1; i >= 0; i--) {
        const bit = particles[i];
        bit.life -= STEP;
        if (bit.life <= 0) { particles.splice(i, 1); continue; }
        bit.vy += bit.gravity * STEP;
        bit.x += bit.vx * STEP;
        bit.y += bit.vy * STEP;
      }
      config.update(STEP);
      hits.clear();
    }

    function render() {
      const scale = canvas.height / view.h;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.save();
      if (shake && !reducedMotion.matches) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      config.draw(g, view);
      ctx.restore();
    }

    function frame(now) {
      const passed = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
      lastFrame = now;
      if (state === "playing") {
        carry += passed;
        while (carry >= STEP && state === "playing") { tick(); carry -= STEP; }
        if (state === "playing") stats(config.hud());
        render();
      }
      requestAnimationFrame(frame);
    }

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (!canvas.clientWidth) return;
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      view.w = view.h * canvas.width / canvas.height;
      render();
    }

    /* ---------- Input ---------- */
    const codes = {};
    Object.entries(config.actions).forEach(([action, keys]) => keys.forEach((code) => { codes[code] = action; }));

    function press(action) {
      if (state !== "playing") return;
      if (!down.has(action)) hits.add(action);
      down.add(action);
    }

    document.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === "Escape" || event.code === "KeyP") {
        if (state === "playing") pause();
        else if (state === "paused") { hidePanel(); setState("playing"); }
        return;
      }
      const action = codes[event.code];
      if (!action || state !== "playing" || el("panel").contains(event.target)) return;
      event.preventDefault();
      if (!event.repeat) press(action);
    });
    document.addEventListener("keyup", (event) => down.delete(codes[event.code]));

    function place(event) {
      const box = canvas.getBoundingClientRect();
      pointer.x = (event.clientX - box.left) / box.width * view.w;
      pointer.y = (event.clientY - box.top) / box.height * view.h;
      pointer.used = event.pointerType === "mouse";
    }
    canvas.addEventListener("pointermove", place);
    canvas.addEventListener("pointerdown", (event) => {
      place(event);
      if (state !== "playing") return;
      pointer.down = true;
      if (config.tap) config.tap(pointer.x, pointer.y);
    });
    window.addEventListener("pointerup", () => { pointer.down = false; });
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());

    const buttons = {};
    if (config.pad) {
      const pad = el("pad");
      if (config.pad.always) pad.classList.add("always");
      ["left", "right"].forEach((side) => {
        const group = document.createElement("div");
        if (side === "left" && config.pad.cross) group.className = "cross";
        (config.pad[side] || []).forEach(([action, label, name]) => {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = label;
          button.dataset.action = action;
          button.setAttribute("aria-label", name || action);
          button.addEventListener("pointerdown", (event) => {
            press(action);
            // Lets a finger slide off without leaving the action held down
            if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
          });
          ["pointerup", "pointerleave", "pointercancel"].forEach((type) => button.addEventListener(type, () => down.delete(action)));
          button.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); press(action); } });
          button.addEventListener("keyup", () => down.delete(action));
          button.addEventListener("mousedown", (event) => event.preventDefault()); // keeps the focus, and so the keyboard, on the game
          button.addEventListener("contextmenu", (event) => event.preventDefault());
          buttons[action] = button;
          group.append(button);
        });
        pad.append(group);
      });
    }

    el("pause").addEventListener("click", pause);
    el("restart").addEventListener("click", () => begin());
    el("sound").addEventListener("click", () => {
      if (state === "playing" && sound.isOn()) audio.startAmbient(typeof config.mood === "function" ? config.mood(level) : config.mood);
      else audio.stopAmbient();
    });
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const kit = {
      view, pointer, progress, audio, particles, buttons, burst, drawParticles, end, unlock, message, menu, begin, pause, press,
      release: (action) => down.delete(action),
      down: (action) => down.has(action),
      hit: (action) => hits.has(action),
      shake: (amount) => { shake = Math.max(shake, amount); },
      tick, render,
      get state() { return state; },
      get level() { return level; },
      get time() { return time; },
      // The game calls this once its own variables exist
      ready() {
        config.start(0);
        new ResizeObserver(resize).observe(canvas);
        resize();
        stats(config.hud());
        menu();
        requestAnimationFrame(frame);
      }
    };
    return kit;
  }

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const random = (low, high) => low + Math.random() * (high - low);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  return { create, clamp, random, pick, STEP };
})();
