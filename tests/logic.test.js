const assert = require("assert")
const fs = require("fs")
const path = require("path")
const source = fs.readFileSync(path.join(__dirname, "../qml/js/logic.js"), "utf8").replace(".pragma library", "")
const L = new Function(source + "; return { createGame, resetGame, hop, frogX, frogY, restore, laneAt, makeHomes, clampInt, step, WIDTH, HEIGHT, COLS, ROWS, CELL_W, ROW_H, START_ROW, HOME_ROW, MEDIAN_ROW, ROAD_FIRST, ROAD_LAST, RIVER_FIRST, RIVER_LAST, FROG_W, FROG_H, START_COL, HOMES, HOME_COLS, LANES }")()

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

// --- step is a no-op placeholder until the core-loop phase ---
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

console.log("logic: all checks passed")