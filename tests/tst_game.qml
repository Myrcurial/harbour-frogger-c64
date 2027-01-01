import QtQuick 2.6
import QtTest 1.2
import "../qml"

Item {
    width: 480
    height: 640

    GameScreen { id: game }

    TestCase {
        name: "Frogger"
        when: windowShown

        function reset() {
            game.restore("")
            game.arcadeMode = "playing"
            game.forceActiveFocus()
        }

        function test_frog_hops_with_dpad() {
            reset()
            var row0 = game.state.frogRow
            var col0 = game.state.frogCol
            keyClick(Qt.Key_Up)
            compare(game.state.frogRow, row0 + 1)
            compare(game.state.frogCol, col0)
            keyClick(Qt.Key_Left)
            compare(game.state.frogCol, col0 - 1)
            keyClick(Qt.Key_Right)
            compare(game.state.frogCol, col0)
            keyClick(Qt.Key_Down)
            compare(game.state.frogRow, row0)
        }

        // The Callback 8020's inverted-T D-pad sends number keys, not arrow
        // codes: 5 up, 8 down, 7 left, 9 right — the mapping 2048 uses.
        function test_frog_hops_with_device_keys() {
            reset()
            var row0 = game.state.frogRow
            var col0 = game.state.frogCol
            keyClick(Qt.Key_5)
            compare(game.state.frogRow, row0 + 1)
            compare(game.state.frogCol, col0)
            keyClick(Qt.Key_7)
            compare(game.state.frogCol, col0 - 1)
            keyClick(Qt.Key_9)
            compare(game.state.frogCol, col0)
            keyClick(Qt.Key_8)
            compare(game.state.frogRow, row0)
        }

        function test_hop_plays_sound() {
            reset()
            var played = []
            var catcher = function (name) { played.push(name) }
            game.sound.connect(catcher)
            keyClick(Qt.Key_Up)
            compare(played.length, 1)
            compare(played[0], "hop")
            game.sound.disconnect(catcher)
        }

        function test_color_and_sound_persist() {
            reset()
            var saved = ""
            var catcher = function (json) { saved = json }
            game.save.connect(catcher)
            keyClick(Qt.Key_3)
            keyClick(Qt.Key_NumberSign)
            verify(game.phosphor)
            verify(game.muted)
            verify(JSON.parse(saved).phosphor)
            verify(JSON.parse(saved).muted)
            game.save.disconnect(catcher)
        }

        function test_mute_silences_effects() {
            reset()
            var played = []
            var catcher = function (name) { played.push(name) }
            game.sound.connect(catcher)
            keyClick(Qt.Key_NumberSign)
            verify(game.muted)
            keyClick(Qt.Key_Up)
            compare(played.length, 0)
            keyClick(Qt.Key_NumberSign)
            verify(!game.muted)
            keyClick(Qt.Key_Up)
            compare(played.length, 1)
            compare(played[0], "hop")
            game.sound.disconnect(catcher)
        }

        function test_new_game_requires_two_presses() {
            reset()
            game.state.score = 240
            game.refresh(false)
            keyClick(Qt.Key_2)
            compare(game.state.score, 240)
            keyClick(Qt.Key_2)
            compare(game.state.score, 0)
            compare(game.state.lives, 3)
        }

        function test_high_score_initials() {
            reset()
            game.arcadeMode = "splash"
            keyClick(Qt.Key_6)
            compare(game.arcadeMode, "ready")
            keyClick(Qt.Key_0)
            compare(game.arcadeMode, "playing")
            keyClick(Qt.Key_4)
            compare(game.arcadeMode, "highscores")
            keyClick(Qt.Key_4)
            compare(game.arcadeMode, "playing")
            var storedScores = ""
            var scoreCatcher = function (json) { storedScores = json }
            game.scoresSave.connect(scoreCatcher)
            game.beginScoreEntry(250)
            keyClick(Qt.Key_9)
            keyClick(Qt.Key_5)
            keyClick(Qt.Key_5)
            keyClick(Qt.Key_5)
            compare(game.highScores.length, 1)
            compare(game.highScores[0].initials, "BAA")
            compare(game.highScores[0].score, 250)
            compare(JSON.parse(storedScores)[0].score, 250)
            game.scoresSave.disconnect(scoreCatcher)
        }

        function test_reaching_home_scores_and_respawns() {
            reset()
            var played = []
            var catcher = function (name) { played.push(name) }
            game.sound.connect(catcher)
            game.state.frogRow = 11
            game.state.frogCol = 6
            game.tick()
            verify(game.state.homes[2])
            compare(game.state.score, 50)
            compare(game.state.frogRow, 0)
            compare(played.length, 1)
            compare(played[0], "point")
            game.sound.disconnect(catcher)
        }

        function test_last_life_ends_the_game() {
            reset()
            game.state.lives = 1
            game.state.frogRow = 7
            game.state.frogCol = 6
            game.state.frogDrift = 300
            game.tick()
            verify(game.state.over)
            compare(game.state.lives, 0)
            verify(game.arcadeMode !== "playing")
        }

        // The full arcade cycle: the last life ends the run, Key 6 drops in a
        // quarter, and the next start spends it for a fresh three-lives game.
        function test_game_over_returns_to_credits() {
            reset()
            game.credits = 0
            game.state.lives = 1
            game.state.frogRow = 7
            game.state.frogCol = 6
            game.state.frogDrift = 300
            game.tick()
            verify(game.state.over)
            compare(game.state.lives, 0)
            compare(game.arcadeMode, "over")
            keyClick(Qt.Key_6)
            compare(game.credits, 1)
            compare(game.arcadeMode, "ready")
            keyClick(Qt.Key_0)
            compare(game.arcadeMode, "playing")
            compare(game.state.lives, 3)
            compare(game.state.score, 0)
            verify(!game.state.over)
            compare(game.credits, 0)
        }

        function test_screenshot() {
            reset()
            function capture(file) {
                var done = false
                game.grabToImage(function (result) { done = result.saveToFile(file) })
                tryVerify(function () { return done })
            }
            capture("tests/shot-frogger-playing.png")
            game.arcadeMode = "splash"
            capture("tests/shot-frogger-splash.png")
            game.arcadeMode = "ready"
            var primary = findChild(game, "controlLinePrimary")
            var secondary = findChild(game, "controlLineSecondary")
            var modes = findChild(game, "controlLineModes")
            var actions = findChild(game, "controlLineActions")
            var prompt = findChild(game, "arcadePrompt")
            compare(prompt.text, "PRESS OK OR 0 TO PLAY")
            for (var i = 0; i < 4; i++) {
                var line = [primary, secondary, modes, actions][i]
                compare(line.font.pixelSize, 12)
                verify(line.x >= 16 && line.x + line.width <= 464)
                verify(line.paintedWidth <= line.width)
            }
            capture("tests/shot-frogger-ready.png")
        }
    }
}