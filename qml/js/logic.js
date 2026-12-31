.pragma library

// --- Board geometry --------------------------------------------------------
// The court is a 13 x 12 grid of 32 x 36 cells. Rows count from the bottom:
// row 0 is the frog's start, row 11 holds the home slots.
var WIDTH = 416
var HEIGHT = 432
var COLS = 13
var ROWS = 12
var CELL_W = WIDTH / COLS
var ROW_H = HEIGHT / ROWS

// Horizontal bands, bottom to top.
var START_ROW = 0
var ROAD_FIRST = 1
var ROAD_LAST = 5
var MEDIAN_ROW = 6
var RIVER_FIRST = 7
var RIVER_LAST = 10
var HOME_ROW = 11

// --- Frog + homes ----------------------------------------------------------
var FROG_W = 26
var FROG_H = 26
var START_COL = 6
var HOMES = 5
var HOME_COLS = [2, 4, 6, 8, 10]

// --- Lanes ------------------------------------------------------------------
// Per-lane tuning lives here so balance is in one place. Signed speed is
// pixels/second (negative = leftward). Movement, wrapping and collision are
// added by the core-loop phase; the layout is declared now so the board can
// render and the fairness knobs stay together.
var LANES = [
    { row: 0,  type: "start" },
    { row: 1,  type: "road",  speed: -70,  kind: "car",   color: "#d4453b" },
    { row: 2,  type: "road",  speed: 90,   kind: "car",   color: "#d4c345" },
    { row: 3,  type: "road",  speed: -110, kind: "truck", color: "#45d4d4" },
    { row: 4,  type: "road",  speed: 80,   kind: "car",   color: "#d445d4" },
    { row: 5,  type: "road",  speed: -95,  kind: "car",   color: "#8fd445" },
    { row: 6,  type: "median" },
    { row: 7,  type: "river", speed: 45,   kind: "log",   color: "#7a5230" },
    { row: 8,  type: "river", speed: -55,  kind: "log",   color: "#8f623a" },
    { row: 9,  type: "river", speed: 50,   kind: "log",   color: "#7a5230" },
    { row: 10, type: "river", speed: -48,  kind: "log",   color: "#8f623a" },
    { row: 11, type: "home" }
]

function laneAt(row) {
    for (var i = 0; i < LANES.length; i++) if (LANES[i].row === row) return LANES[i]
    return null
}

function makeHomes() {
    var homes = []
    for (var i = 0; i < HOMES; i++) homes.push(false)
    return homes
}

function createGame() {
    return {
        frogRow: START_ROW,
        frogCol: START_COL,
        homes: makeHomes(),
        lives: 3,
        level: 1,
        score: 0,
        best: 0,
        over: false,
        muted: false,
        phosphor: false
    }
}

function resetGame(oldGame) {
    var game = createGame()
    if (oldGame) {
        game.best = oldGame.best || 0
        game.muted = !!oldGame.muted
        game.phosphor = !!oldGame.phosphor
    }
    return game
}

// Screen position of the frog's top-left corner, in court coordinates.
function frogX(game) {
    return game.frogCol * CELL_W + (CELL_W - FROG_W) / 2
}

function frogY(game) {
    return HEIGHT - (game.frogRow + 1) * ROW_H + (ROW_H - FROG_H) / 2
}

// Hop the frog one square in (dRow, dCol); +dRow is toward the homes.
// Returns true when the hop was applied. This is the raw move only — edge
// and collision death, and riding logs, arrive with the core-loop phase.
function hop(game, dRow, dCol) {
    if (!game || game.over) return false
    var row = game.frogRow + dRow
    var col = game.frogCol + dCol
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return false
    game.frogRow = row
    game.frogCol = col
    return true
}

// Placeholder for the core-loop phase: will advance traffic and logs and
// resolve collisions. Returns an event name, or "" when nothing happened.
function step(game, dt) {
    if (!game || game.over) return ""
    return ""
}

function restore(text) {
    var game = createGame()
    if (!text) return game
    var saved = null
    try { saved = JSON.parse(text) } catch (e) { return game }
    if (!saved || !Array.isArray(saved.homes)) return game
    game.frogRow = clampInt(saved.frogRow, 0, ROWS - 1, START_ROW)
    game.frogCol = clampInt(saved.frogCol, 0, COLS - 1, START_COL)
    game.homes = []
    for (var i = 0; i < HOMES; i++) game.homes.push(!!saved.homes[i])
    game.lives = clampInt(saved.lives, 0, 9, 3)
    game.level = Math.max(1, Number(saved.level) || 1)
    game.score = Math.max(0, Number(saved.score) || 0)
    game.best = Math.max(game.score, Number(saved.best) || 0)
    game.over = !!saved.over
    game.muted = !!saved.muted
    game.phosphor = !!saved.phosphor
    return game
}

function clampInt(value, lo, hi, fallback) {
    var n = Number(value)
    if (isNaN(n)) n = fallback
    n = Math.round(n)
    return Math.max(lo, Math.min(hi, n))
}