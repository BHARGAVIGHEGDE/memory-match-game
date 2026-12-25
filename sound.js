// All music and sounds are generated in the browser, so there are no audio files to load.
const GameSound = (() => {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;

  const STEP = 0.3; // seconds per note
  // One row per bar, 8 notes per bar. 0 is a rest. Numbers are MIDI notes (60 = middle C).
  const MELODY = [
    76, 0, 79, 0, 84, 0, 79, 0,
    76, 0, 72, 0, 74, 76, 0, 0,
    77, 0, 81, 0, 84, 0, 81, 0,
    79, 0, 74, 0, 76, 74, 0, 0,
    76, 0, 79, 0, 84, 0, 86, 0,
    88, 0, 84, 0, 81, 79, 0, 0,
    77, 0, 81, 0, 79, 0, 77, 0,
    74, 0, 79, 0, 72, 0, 0, 0
  ];
  const CHORDS = [
    [48, 55, 64], [45, 52, 60], [41, 53, 57], [43, 50, 59],
    [48, 55, 64], [45, 52, 60], [41, 53, 57], [43, 50, 59]
  ];

  let context = null;
  let musicBus = null;
  let scheduler = null;
  let step = 0;
  let nextStepTime = 0;
  let musicOn = true;
  let effectsOn = true;
  let gameRunning = false;

  // Browsers only allow audio after a click, so this is called from click handlers.
  function unlock() {
    if (!AudioContextClass) return false;
    if (!context) context = new AudioContextClass();
    if (context.state !== "running") context.resume().catch(() => {});
    return true;
  }

  function playNote(note, start, length, volume, type, output) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(output);
    oscillator.start(start);
    oscillator.stop(start + length);
  }

  function scheduleMusic() {
    nextStepTime = Math.max(nextStepTime, context.currentTime);
    while (nextStepTime < context.currentTime + 0.5) {
      const chord = CHORDS[Math.floor(step / 8)];
      const beat = step % 8;
      if (MELODY[step]) {
        playNote(MELODY[step], nextStepTime, 0.7, 0.07, "sine", musicBus);
      }
      if (beat % 2 === 0) {
        playNote(chord[[0, 1, 2, 1][beat / 2]], nextStepTime, 0.9, 0.06, "triangle", musicBus);
      }
      step = (step + 1) % MELODY.length;
      nextStepTime += STEP;
    }
  }

  function playMusic() {
    if (scheduler || !musicOn || !unlock()) return;
    musicBus = context.createGain();
    musicBus.connect(context.destination);
    step = 0;
    nextStepTime = context.currentTime + 0.1;
    scheduleMusic();
    scheduler = setInterval(scheduleMusic, 100);
  }

  function silenceMusic() {
    if (!scheduler) return;
    clearInterval(scheduler);
    scheduler = null;
    const oldBus = musicBus;
    oldBus.gain.setTargetAtTime(0, context.currentTime, 0.05);
    setTimeout(() => oldBus.disconnect(), 400);
  }

  // Each entry is [note, delay in seconds, length in seconds].
  function playEffect(notes) {
    if (!effectsOn || !unlock()) return;
    const now = context.currentTime + 0.02;
    notes.forEach(([note, delay, length]) => {
      playNote(note, now + delay, length, 0.13, "triangle", context.destination);
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (!context) return;
    const change = document.hidden ? context.suspend() : context.resume();
    change.catch(() => {});
  });

  return {
    startMusic() {
      gameRunning = true;
      playMusic();
    },
    stopMusic() {
      gameRunning = false;
      silenceMusic();
    },
    match() {
      playEffect([[79, 0, 0.3], [84, 0.09, 0.3], [88, 0.18, 0.6]]);
    },
    win() {
      playEffect([
        [72, 0, 0.3], [76, 0.15, 0.3], [79, 0.3, 0.3], [84, 0.45, 0.5],
        [79, 0.75, 0.3], [84, 0.95, 1.8], [88, 0.95, 1.8], [91, 0.95, 1.8]
      ]);
    },
    toggleMusic() {
      musicOn = !musicOn;
      if (!musicOn) silenceMusic();
      else if (gameRunning) playMusic();
      return musicOn;
    },
    toggleEffects() {
      effectsOn = !effectsOn;
      return effectsOn;
    }
  };
})();
