const assert = require("assert")
const fs = require("fs")
const path = require("path")
const source = fs.readFileSync(path.join(__dirname, "../qml/js/logic.js"), "utf8").replace(".pragma library", "")
const L = new Function(source + "; return { createGame, resetGame, hop, frogX, frogY, restore, laneAt, makeHomes, clampInt, step, die, serialize, spawnTraffic, spawnEntities, entityX, respawnFrog, speedMul, allHomesFilled, completeLevel, KIND_W, KIND_H, WIDTH, HEIGHT, COLS, ROWS, CELL_W, ROW_H, START_ROW, HOME_ROW, MEDIAN_ROW, ROAD_FIRST, ROAD_LAST, RIVER_FIRST, RIVER_LAST, FROG_W, FROG_H, START_COL, HOMES, HOME_COLS, HOME_POINTS, LEVEL_BONUS, SPEED_STEP, SPEED_CAP, LANES }")()

// --- fresh game shape ---
let game = L.createGame()
assert.strictEqual(game.frogRow, L.START_ROW)
assert.strictEqual(game.frogCol, L.START_COL)
assert.strictEqual(game.homes.length, L.HOMES)
assert.strictEqual(game.lives, 3)
assert.strictEqual(game.level, 1)
assert.strictEqual(game.score, 0)
assert.strictEqual(game.over, false)

// --- lane layout covers every row ---
assert.strictEqual(L.LANES.length, L.ROWS)
assert.strictEqual(L.laneAt(L.START_ROW).type, "start")
assert.strictEqual(L.laneAt(L.MEDIAN_ROW).type, "median")
assert.strictEqual(L.laneAt(L.HOME_ROW).type, "home")
assert.strictEqual(L.laneAt(L.ROAD_FIRST).type, "road")
assert.strictEqual(L.laneAt(L.ROAD_LAST).type, "road")
assert.strictEqual(L.laneAt(L.RIVER_FIRST).type, "river")
assert.strictEqual(L.laneAt(L.RIVER_LAST).type, "river")

// --- hop moves the frog one square ---
game = L.createGame()
assert.strictEqual(L.hop(game, 1, 0), true)
assert.strictEqual(game.frogRow, L.START_ROW + 1)
assert.strictEqual(game.frogCol, L.START_COL)
assert.strictEqual(L.hop(game, 0, -1), true)
assert.strictEqual(game.frogCol, L.START_COL - 1)
assert.strictEqual(L.hop(game, 0, 1), true)
assert.strictEqual(game.frogCol, L.START_COL)
assert.strictEqual(L.hop(game, -1, 0), true)
assert.strictEqual(game.frogRow, L.START_ROW)

// --- hop is refused off the board ---
game = L.createGame()
game.frogRow = 0
assert.strictEqual(L.hop(game, -1, 0), false)
assert.strictEqual(game.frogRow, 0)
game.frogCol = 0
assert.strictEqual(L.hop(game, 0, -1), false)
assert.strictEqual(game.frogCol, 0)
game.frogRow = L.ROWS - 1
game.frogCol = L.COLS - 1
assert.strictEqual(L.hop(game, 1, 0), false)
assert.strictEqual(game.frogRow, L.ROWS - 1)
assert.strictEqual(L.hop(game, 0, 1), false)
assert.strictEqual(game.frogCol, L.COLS - 1)

// --- frog maps to screen coords inside the court ---
game = L.createGame()
const fx = L.frogX(game)
const fy = L.frogY(game)
assert.ok(fx >= 0 && fx + L.FROG_W <= L.WIDTH)
assert.ok(fy >= 0 && fy + L.FROG_H <= L.HEIGHT)
game.frogRow = L.HOME_ROW
assert.ok(L.frogY(game) < fy, "a higher row sits higher on screen")

// --- step keeps the frog safe on the start row (no traffic lives there) ---
game = L.createGame()
assert.strictEqual(L.step(game, 0.016), "")

// --- restore round trip ---
game = L.createGame()
game.frogRow = 5
game.frogCol = 3
game.homes[0] = true
game.homes[2] = true
game.score = 250
game.best = 999
game.lives = 2
game.level = 3
game.muted = true
game.phosphor = true
const restored = L.restore(JSON.stringify(game))
assert.strictEqual(restored.frogRow, 5)
assert.strictEqual(restored.frogCol, 3)
assert.strictEqual(restored.homes[0], true)
assert.strictEqual(restored.homes[2], true)
assert.strictEqual(restored.homes[1], false)
assert.strictEqual(restored.score, 250)
assert.strictEqual(restored.best, 999)
assert.strictEqual(restored.lives, 2)
assert.strictEqual(restored.level, 3)
assert.strictEqual(restored.muted, true)
assert.strictEqual(restored.phosphor, true)
assert.strictEqual(L.restore(JSON.stringify(restored)).score, 250)

// --- restore rejects junk ---
assert.strictEqual(L.restore("not json").lives, 3)
assert.strictEqual(L.restore("").frogRow, L.START_ROW)
const broken = JSON.parse(JSON.stringify(game))
broken.homes = "not an array"
assert.strictEqual(L.restore(JSON.stringify(broken)).lives, 3)

// --- resetGame keeps best and settings ---
game = L.createGame()
game.best = 500
game.muted = true
game.phosphor = true
const reset = L.resetGame(game)
assert.strictEqual(reset.score, 0)
assert.strictEqual(reset.best, 500)
assert.strictEqual(reset.level, 1)
assert.strictEqual(reset.muted, true)
assert.strictEqual(reset.phosphor, true)

// --- traffic covers every moving lane, with a track that clears the court ---
game = L.createGame()
let movingLanes = 0
let totalEntities = 0
for (const lane of L.LANES) {
    if (lane.type === "road" || lane.type === "river") {
        movingLanes++
        totalEntities += lane.count
    }
}
assert.strictEqual(game.traffic.length, movingLanes)
assert.strictEqual(game.entities.length, totalEntities)
for (const t of game.traffic) {
    assert.ok(t.gap > t.ew, "entities within a lane do not overlap")
    assert.ok(t.gap * t.count > L.WIDTH + t.ew, "the lane track clears the court")
    assert.ok(t.scroll >= 0 && t.scroll < t.gap * t.count, "scroll stays on the track")
}

// --- step scrolls traffic and keeps the frog safe on the start row ---
game = L.createGame()
const scrollBefore = game.traffic.map(t => t.scroll)
assert.strictEqual(L.step(game, 0.5), "")
let scrolled = false
for (let i = 0; i < game.traffic.length; i++) {
    if (game.traffic[i].scroll !== scrollBefore[i]) { scrolled = true; break }
}
assert.ok(scrolled, "traffic scrolls with step")

// --- a car kills the frog on the road and respawns it ---
game = L.createGame()
game.frogRow = L.ROAD_FIRST
game.frogCol = L.START_COL
game.traffic[0].scroll = 195
assert.strictEqual(L.step(game, 0.016), "car")
assert.strictEqual(game.frogRow, L.START_ROW)
assert.strictEqual(game.frogCol, L.START_COL)
assert.strictEqual(game.frogDrift, 0)

// --- open water drowns the frog ---
game = L.createGame()
game.frogRow = L.RIVER_FIRST
game.frogCol = L.START_COL
game.traffic[5].scroll = 100
assert.strictEqual(L.step(game, 0.016), "water")
assert.strictEqual(game.frogRow, L.START_ROW)

// --- the frog rides a log and drifts with it ---
game = L.createGame()
game.frogRow = L.RIVER_FIRST
game.frogCol = L.START_COL
game.traffic[5].scroll = 8
assert.strictEqual(L.step(game, 0.1), "")
assert.ok(game.frogDrift > 0, "the frog drifts downstream with the log")

// --- a log carries the frog off the court ---
game = L.createGame()
game.frogRow = L.RIVER_FIRST
game.frogCol = L.COLS - 1
game.frogDrift = 60
assert.ok(L.frogX(game) > L.WIDTH)
assert.strictEqual(L.step(game, 0.016), "edge")
assert.strictEqual(game.frogRow, L.START_ROW)
assert.strictEqual(game.frogDrift, 0)

// --- serialize omits ephemeral traffic; restore rebuilds it ---
game = L.createGame()
game.score = 120
const blob = JSON.parse(JSON.stringify(L.serialize(game)))
assert.strictEqual(blob.score, 120)
assert.strictEqual(blob.traffic, undefined)
assert.strictEqual(blob.entities, undefined)
assert.strictEqual(blob.frogDrift, undefined)
const revived = L.restore(JSON.stringify(L.serialize(game)))
assert.strictEqual(revived.traffic.length, game.traffic.length)
assert.strictEqual(revived.entities.length, game.entities.length)
assert.strictEqual(revived.frogDrift, 0)

// --- die spends a life and ends the game at zero ---
game = L.createGame()
game.lives = 1
assert.strictEqual(L.die(game, "car"), "car")
assert.strictEqual(game.lives, 0)
assert.strictEqual(game.over, true)
assert.strictEqual(game.frogRow, L.START_ROW)
assert.strictEqual(L.step(game, 0.016), "", "an over game no longer steps")

// --- reaching an open home slot scores, fills the slot and respawns ---
game = L.createGame()
game.frogRow = L.HOME_ROW
game.frogCol = L.HOME_COLS[2]
assert.strictEqual(L.step(game, 0.016), "home")
assert.strictEqual(game.homes[2], true)
assert.strictEqual(game.score, L.HOME_POINTS)
assert.strictEqual(game.frogRow, L.START_ROW)
assert.strictEqual(game.over, false)

// --- a filled slot or a gap on the home row is fatal ---
game = L.createGame()
game.frogRow = L.HOME_ROW
game.frogCol = L.HOME_COLS[0]
game.homes[0] = true
assert.strictEqual(L.step(game, 0.016), "lost")
assert.strictEqual(game.lives, 2)
game = L.createGame()
game.frogRow = L.HOME_ROW
game.frogCol = 0
assert.strictEqual(L.step(game, 0.016), "lost")
assert.strictEqual(game.lives, 2)

// --- clearing the last home completes the level ---
game = L.createGame()
game.homes = [true, true, true, true, false]
game.score = 200
game.frogRow = L.HOME_ROW
game.frogCol = L.HOME_COLS[4]
assert.strictEqual(L.step(game, 0.016), "level")
assert.strictEqual(game.level, 2)
assert.strictEqual(game.homes.filter(Boolean).length, 0)
assert.strictEqual(game.score, 200 + L.HOME_POINTS + L.LEVEL_BONUS)
assert.strictEqual(game.frogRow, L.START_ROW)

// --- speedMul scales with level and caps out ---
assert.strictEqual(L.speedMul(1), 1.0)
assert.ok(L.speedMul(2) > 1.0)
assert.ok(L.speedMul(3) > L.speedMul(2))
assert.strictEqual(L.speedMul(99), L.SPEED_CAP)

// --- a higher level scrolls traffic further in the same dt ---
game = L.createGame()
const slowBefore = game.traffic[0].scroll
L.step(game, 0.5)
const slowDelta = Math.abs(game.traffic[0].scroll - slowBefore)
game = L.createGame()
game.level = 5
const fastBefore = game.traffic[0].scroll
L.step(game, 0.5)
const fastDelta = Math.abs(game.traffic[0].scroll - fastBefore)
assert.ok(fastDelta > slowDelta, "level 5 traffic outpaces level 1 traffic")

console.log("logic: all checks passed")