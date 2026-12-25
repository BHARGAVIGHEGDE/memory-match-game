
const symbols = [
  "🐻", "🐼", "🐰", "🦊", "🐸", "🐱",
  "🐶", "🐨", "🦄", "🐥", "🦋", "🐢",
  "🍓", "🍒", "🍉", "🍍", "🍋", "🍇"
];

const board = document.getElementById("game-board");
const timerDisplay = document.getElementById("timer");
const movesDisplay = document.getElementById("moves");
const matchesDisplay = document.getElementById("matches");
const message = document.getElementById("message");
const difficulty = document.getElementById("difficulty");

let firstCard = null;
let secondCard = null;
let lockBoard = false;
let moves = 0;
let matches = 0;
let seconds = 0;
let timer = null;
let started = false;

function shuffle(array) {
  return array.sort(() => Math.random() - 0.5);
}

function formatTime(value) {
  const mins = Math.floor(value / 60);
  const secs = value % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function startTimer() {
  if (started) return;
  started = true;

  timer = setInterval(() => {
    seconds++;
    timerDisplay.textContent = formatTime(seconds);
  }, 1000);
}

function createGame() {
  clearInterval(timer);

  firstCard = null;
  secondCard = null;
  lockBoard = false;
  moves = 0;
  matches = 0;
  seconds = 0;
  started = false;

  movesDisplay.textContent = "0";
  matchesDisplay.textContent = "0";
  timerDisplay.textContent = "00:00";

  message.textContent = "Find all the matching pairs! 💕";

  const pairCount = Number(difficulty.value);
  const selected = symbols.slice(0, pairCount);
  const cards = shuffle([...selected, ...selected]);

  board.innerHTML = "";

  cards.forEach((symbol) => {
    const card = document.createElement("button");
    card.className = "card";
    card.textContent = "❀";
    card.dataset.symbol = symbol;
    card.setAttribute("aria-label", "Hidden card");

    card.addEventListener("click", () => flipCard(card));

    board.appendChild(card);
  });
}

function flipCard(card) {
  if (
    lockBoard ||
    card === firstCard ||
    card.classList.contains("matched") ||
    card.classList.contains("flipped")
  ) return;

  startTimer();

  card.textContent = card.dataset.symbol;
  card.classList.add("flipped");
  card.setAttribute("aria-label", card.dataset.symbol);

  if (!firstCard) {
    firstCard = card;
    return;
  }

  secondCard = card;
  moves++;
  movesDisplay.textContent = moves;

  if (firstCard.dataset.symbol === secondCard.dataset.symbol) {
    firstCard.classList.add("matched");
    secondCard.classList.add("matched");

    matches++;
    matchesDisplay.textContent = matches;

    resetTurn();

    if (matches === Number(difficulty.value)) {
      clearInterval(timer);
      message.textContent =
        `🎉 You won in ${moves} moves and ${formatTime(seconds)}!`;
    }
  } else {
    lockBoard = true;

    setTimeout(() => {
      firstCard.textContent = "❀";
      secondCard.textContent = "❀";

      firstCard.classList.remove("flipped");
      secondCard.classList.remove("flipped");

      firstCard.setAttribute("aria-label", "Hidden card");
      secondCard.setAttribute("aria-label", "Hidden card");

      resetTurn();
    }, 850);
  }
}

function resetTurn() {
  firstCard = null;
  secondCard = null;
  lockBoard = false;
}

document.getElementById("restart").addEventListener("click", createGame);
difficulty.addEventListener("change", createGame);

createGame();
