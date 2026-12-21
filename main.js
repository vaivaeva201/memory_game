const  SYMBOLS = [
    {id: "id1", src: "img/id1.jpg", name: "id1" },
    {id: "id2", src: "img/id2.jpg", name: "id2" },
    {id: "id3", src: "img/id3.jpg", name: "id3" },
    {id: "id4", src: "img/id4.jpg", name: "id4" },
    {id: "id5", src: "img/id5.jpg", name: "id5" },
    {id: "id6", src: "img/id6.jpg", name: "id6" },
    {id: "id7", src: "img/id7.jpg", name: "id7" },
    {id: "id8", src: "img/id8.jpg", name: "id8" },
    {id: "id9", src: "img/id9.jpg", name: "id9" },
    {id: "id10", src: "img/id10.jpg", name: "id10" },
    {id: "id11", src: "img/id11.jpg", name: "id11" },
    {id: "id12", src: "img/id12.jpg", name: "id12" },
    {id: "id13", src: "img/id13.jpg", name: "id13" },
    {id: "id14", src: "img/id14.jpg", name: "id14" },
    {id: "id15", src: "img/id15.jpg", name: "id15" },
];

const LEVELS = {
    easy: { pairs: 10, label: "Lengvas" },
    hard: { pairs: 15, label: "Sunkus" }
};


const STORAGE_KEY = "memoryGameScores";
const PLAYER_KEY = "memoryGamePlayer";
const MAX_SCORES = 5;
const MISMATCH_DELAY = 900;
const DEFAULT_NAME = "Žaidėjas";

const nameInput = document.getElementById("player-name");
const difficultySelect = document.getElementById("difficulty");
const startButton = document.getElementById("start-button");
const movesEl = document.getElementById("moves");
const timerEl = document.getElementById("timer");
const pairsEl = document.getElementById("pairs-found");
const boardEl = document.getElementById("game-board");
const messageEl = document.getElementById("game-message");
const leaderboardEl = document.getElementById("leaderboard-list");
const pauseButton = document.getElementById("pause-button");

let firstCard = null;
let secondCard = null;
let locked = false;
let playing = false;
let moves = 0;
let pairsFound = 0;
let totalPairs = LEVELS[difficultySelect.value].pairs;
let startTime = 0;
let timerId = null;
let currentPlayer = DEFAULT_NAME;
let currentLevel = difficultySelect.value;
let paused = false;
let elapsedBeforePause = 0; 

function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function formatTime(totalSeconds) { 
    const m = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const s = String(totalSeconds % 60).padStart(2, "0");
    return `${m}:${s}`;
}

function showMessage(text, type) {
    messageEl.className = type || "";
    messageEl.innerHTML = "";
    const p = document.createElement("p");
    p.textContent = text;
    messageEl.appendChild(p);
}

function updatePairs() {
    pairsEl.textContent = `${pairsFound} / ${totalPairs}`;
}

function startTimer() {
    startTime = Date.now();
    timerId = window.setInterval(() => {
        timerEl.textContent = formatTime(getElapsedSeconds());
    }, 1000);
}

function stopTimer() {
    window.clearInterval(timerId);
    timerId = null;
}

function getElapsedSeconds() {
    return Math.floor((Date.now() - startTime) / 1000);
}

function loadScores() {
    try {
        const data = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
        return Array.isArray(data) ? data : [];
    } catch (e) {
        return [];
    }
}

function saveScore(entry) {
    const scores = loadScores();
    scores.push(entry);
    scores.sort((a, b) => b.points - a.points);
    try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(scores.slice(0, MAX_SCORES)));
    } catch (e) {
        showMessage("Nepavyko išsaugoti rezultato naršyklės atmintyje.", "error");
    }
}

function renderLeaderboard() {
    const scores = loadScores();
    leaderboardEl.innerHTML = "";

    if (scores.length === 0) {
        const li = document.createElement("li");
        li.textContent = "Rezultatų dar nėra";
        leaderboardEl.appendChild(li);
        return;
    }

    scores.forEach((s) => {
        const li = document.createElement("li");
        li.textContent =
            `${s.name} – ${s.points} tšk. ` +
            `(${s.level}, ${s.moves} ėj., ${formatTime(s.seconds)})`;
        leaderboardEl.appendChild(li);
    });
}

function calculateScore(pairs, movesCount, seconds) {
    const penalty = (movesCount - pairs) * 5 + seconds * 2;
    return Math.max(10, pairs * 100 - penalty);
}

function createCard(symbol) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.dataset.symbol = symbol.id;    
    card.dataset.name = symbol.name; 
    card.setAttribute("aria-label", "Uždengta kortelė");

    const inner = document.createElement("span");
    inner.className = "card-inner";

    const cover = document.createElement("span");
    cover.className = "card-face card-front";
    cover.setAttribute("aria-hidden", "true");

    const picture = document.createElement("span");
    picture.className = "card-face card-back";
    picture.setAttribute("aria-hidden", "true");

    const img = document.createElement("img");
    img.src = symbol.src;
    img.alt = "";
    img.draggable = false;
    picture.appendChild(img);

    inner.append(cover, picture);
    card.appendChild(inner);
    return card;
}

function buildBoard(pairs) {
    const chosen = shuffle([...SYMBOLS]).slice(0, pairs);
    const deck = shuffle([...chosen, ...chosen]);

    boardEl.innerHTML = "";
    boardEl.dataset.level = currentLevel;
    deck.forEach((symbol) => boardEl.appendChild(createCard(symbol)));
}

function showPlaceholder() {
    const level = difficultySelect.value;
    const count = LEVELS[level].pairs * 2;

    boardEl.innerHTML = "";
    boardEl.dataset.level = level;

    for (let i = 0; i < count; i++) {
        const slot = document.createElement("div");
        slot.className = "card-slot";
        slot.setAttribute("aria-hidden", "true");
        boardEl.appendChild(slot);
    }
}

function startGame() {
    if (playing && moves > 0) {
        const ok = window.confirm("Žaidimas dar nebaigtas. Pradėti naują?");
        if (!ok) return;
    }

    stopTimer();

    currentPlayer = nameInput.value.trim() || DEFAULT_NAME;
    currentLevel = difficultySelect.value;
    totalPairs = LEVELS[currentLevel].pairs;

    try {
        sessionStorage.setItem(PLAYER_KEY, currentPlayer);
    } catch (e) {  }

    firstCard = null;
    secondCard = null;
    locked = false;
    playing = true;
    moves = 0;
    pairsFound = 0;

    movesEl.textContent = "0";
    timerEl.textContent = "00:00";
    updatePairs();
    buildBoard(totalPairs);

    startButton.textContent = "Pradėti iš naujo";
    showMessage(`${currentPlayer}, atverk pirmą kortelę – laikas startuos tada.`);
}

function onCardClick(event) {
    const card = event.target.closest(".card");
    if (!card || !playing || locked) return;
    if (card.classList.contains("flipped") || card.classList.contains("matched")) return;

    if (timerId === null) startTimer();

    flipCard(card);

    if (!firstCard) {
        firstCard = card;
        return;
    }

    secondCard = card;
    moves++;
    movesEl.textContent = moves;
    checkMatch();
}

function flipCard(card) {
    card.classList.add("flipped");
    card.setAttribute("aria-label", `Kortelė: ${card.dataset.name}`);
}

function unflipCard(card) {
    card.classList.remove("flipped", "wrong");
    card.setAttribute("aria-label", "Uždengta kortelė");
}

function checkMatch() {
    locked = true;

    if (firstCard.dataset.symbol === secondCard.dataset.symbol) {
        const a = firstCard;
        const b = secondCard;
        window.setTimeout(() => {
            a.classList.add("matched");
            b.classList.add("matched");
            a.disabled = true;
            b.disabled = true;
        }, 500);

        pairsFound++;
        updatePairs();
        resetTurn();

        if (pairsFound === totalPairs) {
            window.setTimeout(endGame, 700);
        } else {
            showMessage("Puiku, pora rasta!", "success");
        }
    } else {
        firstCard.classList.add("wrong");
        secondCard.classList.add("wrong");
        showMessage("Nesutampa, bandyk dar kartą.", "error");

        const a = firstCard;
        const b = secondCard;
        window.setTimeout(() => {
            unflipCard(a);
            unflipCard(b);
            resetTurn();
        }, MISMATCH_DELAY);
    }
}

function resetTurn() {
    firstCard = null;
    secondCard = null;
    locked = false;
}

function endGame() {
    stopTimer();
    playing = false;

    const seconds = getElapsedSeconds();
    const points = calculateScore(totalPairs, moves, seconds);

    saveScore({
        name: currentPlayer,
        points: points,
        moves: moves,
        seconds: seconds,
        level: LEVELS[currentLevel].label
    });
    renderLeaderboard();

    showMessage(
        `Sveikiname, ${currentPlayer}! Radai visas poras per ${moves} ėj. ir ${formatTime(seconds)}. ` +
        `Rezultatas: ${points} tšk.`,
        "success"
    );
    startButton.textContent = "Žaisti dar kartą";
}

startButton.addEventListener("click", startGame);
boardEl.addEventListener("click", onCardClick);

difficultySelect.addEventListener("change", () => {
    if (!playing) {
        totalPairs = LEVELS[difficultySelect.value].pairs;
        updatePairs();
        showPlaceholder();
    }
});

nameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") startGame();
});

window.addEventListener("beforeunload", (e) => {
    if (playing && moves > 0) {
        e.preventDefault();
        e.returnValue = "";
    }
});

(function init() {
    try {
        const savedName = sessionStorage.getItem(PLAYER_KEY);
        if (savedName) nameInput.value = savedName;
    } catch (e) {  }

    updatePairs();
    renderLeaderboard();
    showPlaceholder(); 
})();
