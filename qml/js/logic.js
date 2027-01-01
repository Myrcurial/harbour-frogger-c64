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

// --- Scoring and progression ------------------------------------------------
// Reaching an open home slot is worth HOME_POINTS; clearing all five completes
// the level for LEVEL_BONUS. Each level past the first scales traffic speed by
// SPEED_STEP up to SPEED_CAP, so the court gets harder without becoming
// impossible. First-pass values, like the lane tuning above.
var HOME_POINTS = 50
var LEVEL_BONUS = 250
var SPEED_STEP = 0.02
var SPEED_CAP = 2.0

// --- Traffic entities ------------------------------------------------------
// Pixel size per traffic kind. A car is short, a truck runs longer, and a log
// is the widest thing on the river — the frog rides logs, so they are generous.
var KIND_W = { car: 40, truck: 66, log: 100 }
var KIND_H = { car: 18, truck: 22, log: 20 }

// --- Lanes ------------------------------------------------------------------
// Per-lane tuning lives here so balance is in one place. Signed speed is
// pixels/second (negative = leftward). gap is the distance between successive
// entities' left edges and count is how many share the lane; the lane track is
// gap * count, kept longer than the court so an entity wraps off one side and
// back on without a visible seam. Speeds are tuned for the Callback 8020's
// D-pad so a keypad player can time each hop; gaps and counts are first-pass.
var LANES = [
    { row: 0,  type: "start" },
    { row: 1,  type: "road",  speed: -11.5, kind: "car",   color: "#d4453b", gap: 124, count: 5 },
    { row: 2,  type: "road",  speed: 15,    kind: "car",   color: "#d4c345", gap: 116, count: 6 },
    { row: 3,  type: "road",  speed: -18.5, kind: "truck", color: "#45d4d4", gap: 176, count: 4 },
    { row: 4,  type: "road",  speed: 13.5,  kind: "car",   color: "#d445d4", gap: 124, count: 5 },
    { row: 5,  type: "road",  speed: -16,   kind: "car",   color: "#8fd445", gap: 116, count: 6 },
    { row: 6,  type: "median" },
    { row: 7,  type: "river", speed: 11.5,  kind: "log",   color: "#7a5230", gap: 150, count: 4 },
    { row: 8,  type: "river", speed: -14,   kind: "log",   color: "#8f623a", gap: 156, count: 4 },
    { row: 9,  type: "river", speed: 12.5,  kind: "log",   color: "#7a5230", gap: 150, count: 4 },
    { row: 10, type: "river", speed: -12,   kind: "log",   color: "#8f623a", gap: 156, count: 4 },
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

// Build the live traffic for a fresh game: one entry per moving lane, each
// carrying the static lane shape plus a scroll offset that step() advances.
// The opening offset staggers lanes by row so traffic does not all cross in
// lockstep. Traffic is re-derived, never restored, so a reload restarts the
// stream cleanly.
function spawnTraffic() {
    var traffic = []
    for (var i = 0; i < LANES.length; i++) {
        var lane = LANES[i]
        if (lane.type !== "road" && lane.type !== "river") continue
        traffic.push({
            row: lane.row,
            scroll: (lane.row * 53) % (lane.gap * lane.count),
            speed: lane.speed,
            kind: lane.kind,
            color: lane.color,
            gap: lane.gap,
            count: lane.count,
            ew: KIND_W[lane.kind]
        })
    }
    return traffic
}

// Flat render list: one descriptor per entity, each holding a live reference to
// its lane so the view can read the lane's current scroll. Built once per game;
// the Repeater model stays stable while step() mutates scroll in place.
function spawnEntities(traffic) {
    var entities = []
    for (var i = 0; i < traffic.length; i++) {
        var lane = traffic[i]
        for (var s = 0; s < lane.count; s++) {
            entities.push({ lane: lane, slot: s })
        }
    }
    return entities
}

// Left-edge x of one entity in a lane, wrapped onto the lane track. step()
// keeps the scroll in [0, track), so the negative guard is belt-and-braces.
function entityX(lane, slot) {
    var track = lane.gap * lane.count
    var x = (slot * lane.gap + lane.scroll) % track
    if (x < 0) x += track
    return x
}

function createGame() {
    var traffic = spawnTraffic()
    return {
        frogRow: START_ROW,
        frogCol: START_COL,
        frogDrift: 0,
        homes: makeHomes(),
        lives: 3,
        level: 1,
        score: 0,
        best: 0,
        over: false,
        muted: false,
        phosphor: false,
        traffic: traffic,
        entities: spawnEntities(traffic)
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

// Screen position of the frog's top-left corner, in court coordinates. The
// drift is added so a frog carried by a log slides smoothly instead of snapping
// cell to cell.
function frogX(game) {
    return game.frogCol * CELL_W + (CELL_W - FROG_W) / 2 + (game.frogDrift || 0)
}

function frogY(game) {
    return HEIGHT - (game.frogRow + 1) * ROW_H + (ROW_H - FROG_H) / 2
}

// Hop the frog one square in (dRow, dCol); +dRow is toward the homes. Returns
// true when the hop was applied. A fresh hop lands on the grid, so any drift
// picked up from a log is cleared.
function hop(game, dRow, dCol) {
    if (!game || game.over) return false
    var row = game.frogRow + dRow
    var col = game.frogCol + dCol
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return false
    game.frogRow = row
    game.frogCol = col
    game.frogDrift = 0
    return true
}

// Put the frog back at the start without touching lives or score. Used after a
// successful home visit and after a level is cleared.
function respawnFrog(game) {
    game.frogRow = START_ROW
    game.frogCol = START_COL
    game.frogDrift = 0
}

// Traffic speed multiplier for a level. Level 1 runs at base speed; every level
// after that is SPEED_STEP faster, capped at SPEED_CAP.
function speedMul(level) {
    var mul = 1 + (Math.max(1, level) - 1) * SPEED_STEP
    return mul > SPEED_CAP ? SPEED_CAP : mul
}

function allHomesFilled(game) {
    for (var i = 0; i < game.homes.length; i++) if (!game.homes[i]) return false
    return true
}

// Clearing every home slot advances the level: reset the slots, pay the bonus
// and send the frog back to the start. Traffic speeds up via speedMul.
function completeLevel(game) {
    game.level += 1
    game.homes = makeHomes()
    game.score += LEVEL_BONUS
    respawnFrog(game)
}

// Put the frog back at the start after a death, spend a life, and end the game
// once the last life is gone. Returns the cause so the view can pick a sound.
function die(game, cause) {
    game.lives = Math.max(0, (game.lives || 0) - 1)
    respawnFrog(game)
    if (game.lives <= 0) game.over = true
    return cause
}

// Advance traffic by dt seconds and resolve the frog against its lane. Returns
// an event name: "" while the frog is safe, "home" or "level" when the frog
// fills a slot, otherwise the cause of death ("car", "water", "edge" or
// "lost"). Traffic speed scales with the level via speedMul. The frog is
// respawned on death so the next tick starts clean.
function step(game, dt) {
    if (!game || game.over) return ""
    var traffic = game.traffic || []
    var i, s, t
    var mul = speedMul(game.level)
    for (i = 0; i < traffic.length; i++) {
        t = traffic[i]
        var track = t.gap * t.count
        t.scroll = (t.scroll + t.speed * mul * dt) % track
        if (t.scroll < 0) t.scroll += track
    }
    var lane = laneAt(game.frogRow)
    if (!lane) return ""
    if (lane.type === "road") {
        var fx = frogX(game)
        for (i = 0; i < traffic.length; i++) {
            t = traffic[i]
            if (t.row !== game.frogRow) continue
            for (s = 0; s < t.count; s++) {
                var ex = entityX(t, s)
                if (fx < ex + t.ew && ex < fx + FROG_W) return die(game, "car")
            }
        }
        return ""
    }
    if (lane.type === "river") {
        var rx = frogX(game)
        var center = rx + FROG_W / 2
        var rider = null
        for (i = 0; i < traffic.length; i++) {
            t = traffic[i]
            if (t.row !== game.frogRow) continue
            for (s = 0; s < t.count; s++) {
                var lx = entityX(t, s)
                if (center >= lx && center <= lx + t.ew) { rider = t; break }
            }
            if (rider) break
        }
        if (rider) {
            game.frogDrift = (game.frogDrift || 0) + rider.speed * mul * dt
            rx = frogX(game)
        }
        // Carried off the court by a log, or standing in open water.
        if (rx + FROG_W < 0 || rx > WIDTH) return die(game, "edge")
        if (!rider) return die(game, "water")
        return ""
    }
    if (lane.type === "home") {
        var idx = HOME_COLS.indexOf(game.frogCol)
        if (idx >= 0 && !game.homes[idx]) {
            game.homes[idx] = true
            game.score += HOME_POINTS
            if (allHomesFilled(game)) {
                completeLevel(game)
                return "level"
            }
            respawnFrog(game)
            return "home"
        }
        return die(game, "lost")
    }
    return ""
}

// The subset of the game worth persisting. Traffic, entities and drift are
// ephemeral — a restored game rebuilds them fresh — so they stay out of the
// saved blob.
function serialize(game) {
    return {
        frogRow: game.frogRow,
        frogCol: game.frogCol,
        homes: game.homes,
        lives: game.lives,
        level: game.level,
        score: game.score,
        best: game.best,
        over: game.over,
        muted: game.muted,
        phosphor: game.phosphor
    }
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