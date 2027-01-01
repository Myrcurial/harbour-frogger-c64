import QtQuick 2.6
import "js/logic.js" as Logic

Rectangle {
    id: screen
    width: 480
    height: 640
    color: look.border
    focus: true

    property var state: Logic.createGame()
    property int revision: 0
    property bool phosphor: state.phosphor
    property bool muted: state.muted
    property string arcadeMode: "splash"
    property string returnMode: "splash"
    property bool pauseAttract: false
    property int attractStep: 0
    property int credits: 0
    property var highScores: []
    property int pendingScore: 0
    property string initials: "AAA"
    property int initialIndex: 0
    property bool confirmNew: false
    property string notice: ""
    property real lastTick: 0

    signal save(string json)
    signal scoresSave(string json)
    signal sound(string name)

    readonly property var look: phosphor ? {
        border: "#000000", paper: "#031205", ink: "#33ff66", dim: "#1c9c40",
        cell: "#08240d", water: "#0e3d1e"
    } : {
        border: "#7869c4", paper: "#40318d", ink: "#a5a5ff", dim: "#7869c4",
        cell: "#352879", water: "#2c3a8f"
    }

    function refresh(saveNow) {
        revision++
        if (saveNow) saveState()
    }

    function saveState() {
        state.muted = muted
        state.phosphor = phosphor
        save(JSON.stringify(Logic.serialize(state)))
    }

    function say(name) {
        if (!muted) sound(name)
    }

    function restoreScores(text) {
        try {
            var parsed = JSON.parse(text)
            if (Array.isArray(parsed)) highScores = parsed.slice(0, 10)
        } catch (e) {}
    }

    function qualifies(value) {
        return value > 0 && (highScores.length < 10
                || value > highScores[highScores.length - 1].score)
    }

    function saveHighScore() {
        var entry = { initials: initials, score: pendingScore }
        var next = highScores.slice(0)
        next.push(entry)
        next.sort(function (a, b) { return b.score - a.score })
        highScores = next.slice(0, 10)
        scoresSave(JSON.stringify(highScores))
        arcadeMode = credits > 0 ? "ready" : "over"
    }

    function beginScoreEntry(value) {
        if (!qualifies(value)) {
            arcadeMode = credits > 0 ? "ready" : "over"
            return
        }
        pendingScore = value
        initials = "AAA"
        initialIndex = 0
        arcadeMode = "initials"
    }

    function adjustInitial(direction) {
        var code = initials.charCodeAt(initialIndex) + direction
        if (code > 90) code = 65
        if (code < 65) code = 90
        initials = initials.substring(0, initialIndex) + String.fromCharCode(code)
                   + initials.substring(initialIndex + 1)
    }

    function confirmInitial() {
        if (initialIndex < 2) initialIndex++
        else saveHighScore()
    }

    function insertCredit() {
        credits++
        if (arcadeMode !== "playing" && arcadeMode !== "initials") {
            arcadeMode = "ready"
            pauseAttract = false
        }
    }

    function startArcade() {
        if (credits <= 0) return
        credits--
        state = Logic.resetGame(state)
        state.phosphor = phosphor
        state.muted = muted
        arcadeMode = "playing"
        refresh(true)
    }

    function cycleAttract() {
        if (arcadeMode === "splash") arcadeMode = "attract"
        else if (arcadeMode === "attract") arcadeMode = "highscores"
        else arcadeMode = "splash"
    }

    function restore(text) {
        state = Logic.restore(text)
        phosphor = state.phosphor
        muted = state.muted
        confirmNew = false
        notice = ""
        noticeTimer.stop()
        refresh(false)
    }

    function newGame() {
        state = Logic.resetGame(state)
        state.phosphor = phosphor
        state.muted = muted
        confirmNew = false
        notice = "NEW GAME"
        noticeTimer.restart()
        refresh(true)
    }

    function askNewGame() {
        if (confirmNew) {
            newGame()
        } else {
            confirmNew = true
            notice = "PRESS 2 AGAIN"
            noticeTimer.restart()
            refresh(false)
        }
    }

    function hopFrog(dRow, dCol) {
        if (arcadeMode !== "playing") return
        if (Logic.hop(state, dRow, dCol)) {
            say("hop")
            refresh(false)
        }
    }

    function laneColor(row) {
        var lane = Logic.laneAt(row)
        var type = lane ? lane.type : "start"
        if (type === "road") return look.cell
        if (type === "river") return look.water
        if (type === "median") return look.dim
        if (type === "home") return look.paper
        return look.cell
    }

    function tick() {
        var now = Date.now()
        var dt = lastTick > 0 ? Math.min((now - lastTick) / 1000, 0.05) : 0.016
        lastTick = now
        if (arcadeMode !== "playing") return
        var event = Logic.step(state, dt)
        // Traffic scrolls every frame, so redraw each tick; only persist on a
        // meaningful outcome (a death), never on the every-frame path.
        if (event === "") {
            refresh(false)
        } else {
            onStepEvent(event)
            refresh(true)
        }
    }

    function onStepEvent(event) {
        if (event === "car" || event === "lost") say("death")
        else if (event === "water" || event === "edge") say("splash")
        else if (event === "home") say("point")
        else if (event === "level") say("level")
        if (state.over) beginGameOver()
    }

    // The last life is gone: bank the score as best, sound the game over, and
    // hand off to the high-score / credit flow that already ends an arcade run.
    function beginGameOver() {
        if (state.score > state.best) state.best = state.score
        say("over")
        beginScoreEntry(state.score)
    }
    Timer {
        interval: 16
        repeat: true
        running: Qt.application.active
        onTriggered: screen.tick()
    }

    Timer {
        id: noticeTimer
        interval: 1300
        onTriggered: {
            screen.notice = ""
            screen.refresh(false)
        }
    }

    Timer {
        id: arcadeTimer
        interval: 2600
        repeat: true
        running: Qt.application.active && screen.arcadeMode !== "ready"
                 && screen.arcadeMode !== "playing" && screen.arcadeMode !== "initials"
                 && screen.arcadeMode !== "over" && !screen.pauseAttract
        onTriggered: screen.cycleAttract()
    }

    Timer {
        interval: 280
        repeat: true
        running: Qt.application.active && screen.arcadeMode === "attract"
        onTriggered: screen.attractStep++
    }

    Keys.onPressed: {
        var key = event.key
        if (key === Qt.Key_4) {
            event.accepted = true
            if (event.isAutoRepeat) return
            if (arcadeMode === "highscores") {
                arcadeMode = returnMode
                pauseAttract = false
            } else {
                returnMode = arcadeMode
                arcadeMode = "highscores"
                pauseAttract = true
            }
            return
        }
        if (key === Qt.Key_6) {
            event.accepted = true
            if (!event.isAutoRepeat) insertCredit()
            return
        }
        if (arcadeMode === "initials") {
            event.accepted = true
            if (event.isAutoRepeat) return
            if (key === Qt.Key_7 || key === Qt.Key_Left) adjustInitial(-1)
            else if (key === Qt.Key_9 || key === Qt.Key_Right) adjustInitial(1)
            else if (key === Qt.Key_5 || key === Qt.Key_Select || key === Qt.Key_0
                     || key === Qt.Key_Return || key === Qt.Key_Enter) confirmInitial()
            return
        }
        if (arcadeMode === "highscores") {
            event.accepted = true
            arcadeMode = returnMode
            pauseAttract = false
            return
        }
        if (arcadeMode === "over") {
            event.accepted = true
            arcadeMode = "splash"
            pauseAttract = false
            return
        }
        if ((arcadeMode === "splash" || arcadeMode === "attract")
                && key !== Qt.Key_3 && key !== Qt.Key_NumberSign) return
        if (arcadeMode === "ready" && (key === Qt.Key_0 || key === Qt.Key_Select
                || key === Qt.Key_Return || key === Qt.Key_Enter)) {
            event.accepted = true
            if (!event.isAutoRepeat) startArcade()
            return
        }
        if (arcadeMode !== "playing" && key !== Qt.Key_2 && key !== Qt.Key_3
                && key !== Qt.Key_NumberSign) return
        // The Callback 8020's inverted-T D-pad sends number keys (5 up, 8 down,
        // 7 left, 9 right) rather than arrow codes — the same mapping 2048 uses
        // on the device, so a keyboard and the hardware D-pad both play.
        if (key === Qt.Key_Up || key === Qt.Key_5) {
            event.accepted = true
            if (!event.isAutoRepeat) hopFrog(1, 0)
        } else if (key === Qt.Key_Down || key === Qt.Key_8) {
            event.accepted = true
            if (!event.isAutoRepeat) hopFrog(-1, 0)
        } else if (key === Qt.Key_Left || key === Qt.Key_7) {
            event.accepted = true
            if (!event.isAutoRepeat) hopFrog(0, -1)
        } else if (key === Qt.Key_Right || key === Qt.Key_9) {
            event.accepted = true
            if (!event.isAutoRepeat) hopFrog(0, 1)
        } else if (key === Qt.Key_2) {
            event.accepted = true
            if (!event.isAutoRepeat) askNewGame()
        } else if (key === Qt.Key_3) {
            event.accepted = true
            if (!event.isAutoRepeat) {
                phosphor = !phosphor
                refresh(true)
            }
        } else if (key === Qt.Key_NumberSign) {
            event.accepted = true
            if (!event.isAutoRepeat) {
                muted = !muted
                notice = muted ? "SOUND OFF" : "SOUND ON"
                noticeTimer.restart()
                refresh(true)
            }
        } else {
            return
        }
    }

    Rectangle {
        x: 16; y: 16; width: 448; height: 608
        color: screen.look.paper
        border.color: screen.look.dim
        border.width: 2
    }

    PixelText {
        x: 28; y: 26; width: 424; height: 24
        text: "**** C64 FROGGER ****"
        horizontalAlignment: Text.AlignHCenter
        font.pixelSize: 14
    }

    Row {
        x: 30; y: 56; spacing: 6
        Repeater {
            model: [
                { label: "SCORE" },
                { label: "BEST" },
                { label: "LEVEL" },
                { label: "LIVES" }
            ]
            delegate: Rectangle {
                width: 100; height: 40
                color: screen.look.cell
                border.color: screen.look.dim
                border.width: 2
                PixelText {
                    anchors.horizontalCenter: parent.horizontalCenter
                    y: 5
                    text: modelData.label
                    font.pixelSize: 9
                    color: screen.look.dim
                }
                PixelText {
                    anchors.horizontalCenter: parent.horizontalCenter
                    y: 20
                    font.pixelSize: 14
                    text: {
                        screen.revision
                        if (index === 0) return screen.state.score
                        if (index === 1) return screen.state.best
                        if (index === 2) return screen.state.level
                        return screen.state.lives
                    }
                }
            }
        }
    }

    Rectangle {
        id: court
        x: 32; y: 100; width: Logic.WIDTH; height: Logic.HEIGHT
        color: screen.phosphor ? screen.look.paper : "#000000"
        border.color: screen.look.dim
        border.width: 2
        clip: true

        Repeater {
            model: Logic.ROWS
            delegate: Rectangle {
                x: 0
                y: Logic.HEIGHT - (index + 1) * Logic.ROW_H
                width: Logic.WIDTH
                height: Logic.ROW_H
                color: screen.laneColor(index)
            }
        }

        Repeater {
            model: Logic.HOME_COLS.length
            delegate: Rectangle {
                x: Logic.HOME_COLS[index] * Logic.CELL_W + 3
                y: Logic.HEIGHT - (Logic.HOME_ROW + 1) * Logic.ROW_H + 3
                width: Logic.CELL_W - 6
                height: Logic.ROW_H - 6
                color: {
                    screen.revision
                    return screen.state.homes[index]
                            ? screen.look.ink : screen.look.cell
                }
                border.color: screen.look.dim
                border.width: 1
            }
        }

        // The model itself carries the revision (the same trick Breakout uses
        // for its bricks) so the Repeater rebuilds every tick. A delegate-level
        // binding does not re-evaluate on a revision bump in this Qt, so the
        // scroll would otherwise be frozen; entityX below reads each lane's
        // live scroll when the delegate is (re)created.
        Repeater {
            model: { screen.revision; return screen.state.entities.slice(0) }
            delegate: Rectangle {
                x: Logic.entityX(modelData.lane, modelData.slot)
                y: Logic.HEIGHT - (modelData.lane.row + 1) * Logic.ROW_H
                        + (Logic.ROW_H - Logic.KIND_H[modelData.lane.kind]) / 2
                width: modelData.lane.ew
                height: Logic.KIND_H[modelData.lane.kind]
                // Phosphor mode repaints traffic in the palette (the SI and
                // Breakout convention); lane.color is the full-colour C64 look.
                color: screen.phosphor ? screen.look.ink : modelData.lane.color
                border.color: screen.phosphor ? Qt.darker(screen.look.ink, 1.5)
                        : Qt.darker(modelData.lane.color, 1.5)
                border.width: 2
            }
        }

        Frog {
            x: { screen.revision; return Logic.frogX(screen.state) }
            y: { screen.revision; return Logic.frogY(screen.state) }
            tint: screen.phosphor ? screen.look.ink : "#33ff66"
            eye: screen.phosphor ? screen.look.paper : "#000000"
        }
    }

    PixelText {
        x: 24; y: 536; width: 432; height: 16
        text: {
            screen.revision
            return screen.notice || ("LEVEL " + screen.state.level)
        }
        font.pixelSize: 10
        horizontalAlignment: Text.AlignHCenter
        color: screen.notice ? screen.look.ink : screen.look.dim
    }

    PixelText {
        objectName: "controlLinePrimary"
        x: 32; y: 554; width: 416; height: 16
        text: "D-PAD TO HOP"
        font.pixelSize: 12
        horizontalAlignment: Text.AlignHCenter
        color: screen.look.ink
    }

    PixelText {
        objectName: "controlLineSecondary"
        x: 32; y: 570; width: 416; height: 16
        text: "REACH THE HOME SLOTS"
        font.pixelSize: 12
        horizontalAlignment: Text.AlignHCenter
        color: screen.look.ink
    }

    PixelText {
        objectName: "controlLineModes"
        x: 32; y: 586; width: 416; height: 16
        text: "4 SCORES   6 CREDIT"
        font.pixelSize: 12
        horizontalAlignment: Text.AlignHCenter
        color: screen.look.ink
    }

    PixelText {
        objectName: "controlLineActions"
        x: 32; y: 602; width: 416; height: 16
        text: "3 COLOR   # SOUND"
        font.pixelSize: 12
        horizontalAlignment: Text.AlignHCenter
        color: screen.look.ink
    }

    Rectangle {
        anchors.fill: parent
        z: 10
        visible: screen.arcadeMode !== "playing"
        color: screen.look.paper
        border.color: screen.look.ink
        border.width: 3

        MouseArea { anchors.fill: parent; onClicked: {} }

        Column {
            anchors.centerIn: parent
            width: parent.width - 36
            spacing: 22
            PixelText {
                anchors.horizontalCenter: parent.horizontalCenter
                text: "**** C64 FROGGER ****"
                font.pixelSize: 14
            }
            PixelText {
                anchors.horizontalCenter: parent.horizontalCenter
                text: screen.arcadeMode === "attract" ? "HOP TO THE HOMES"
                    : screen.arcadeMode === "highscores" ? "TOP 10 SCORES"
                    : screen.arcadeMode === "ready" ? "READY PLAYER 1"
                    : screen.arcadeMode === "initials" ? "NEW HIGH SCORE"
                    : screen.arcadeMode === "over" ? "GAME OVER"
                    : "INSERT COIN"
                font.pixelSize: 14
            }
            Item {
                width: parent.width
                height: 130
                visible: screen.arcadeMode === "attract"
                Repeater {
                    model: 11
                    delegate: Frog {
                        x: 30 + index * 34
                        y: 50 + ((screen.attractStep + index) % 3) * 12
                        tint: screen.phosphor ? screen.look.ink
                              : ["#33ff66", "#a5a5ff", "#ff55ff"][(screen.attractStep + index) % 3]
                        eye: screen.phosphor ? screen.look.paper : "#000000"
                    }
                }
            }
            Column {
                width: parent.width
                visible: screen.arcadeMode === "highscores"
                spacing: 9
                Repeater {
                    model: 10
                    Row {
                        anchors.horizontalCenter: parent.horizontalCenter
                        spacing: 24
                        PixelText { width: 28; text: (index + 1) + "."; font.pixelSize: 12 }
                        PixelText {
                            width: 80
                            text: index < screen.highScores.length
                                  ? screen.highScores[index].initials : "---"
                            font.pixelSize: 12
                        }
                        PixelText {
                            width: 110
                            horizontalAlignment: Text.AlignRight
                            text: index < screen.highScores.length
                                  ? screen.highScores[index].score : "-----"
                            font.pixelSize: 12
                        }
                    }
                }
            }
            PixelText {
                anchors.horizontalCenter: parent.horizontalCenter
                visible: screen.arcadeMode === "initials"
                text: screen.initials.substring(0, screen.initialIndex) + "[" +
                      screen.initials.charAt(screen.initialIndex) + "]" +
                      screen.initials.substring(screen.initialIndex + 1) + "   " + screen.pendingScore
                font.pixelSize: 14
            }
            PixelText {
                objectName: "arcadePrompt"
                anchors.horizontalCenter: parent.horizontalCenter
                horizontalAlignment: Text.AlignHCenter
                text: screen.arcadeMode === "highscores" ? "4 BACK"
                    : screen.arcadeMode === "initials" ? "7/9 LETTER   5 SELECT"
                    : screen.arcadeMode === "ready" ? "PRESS OK OR 0 TO PLAY"
                    : screen.arcadeMode === "over" ? "6 INSERT COIN"
                    : screen.arcadeMode === "attract" ? "4 HIGH SCORES   6 INSERT COIN"
                    : "6 INSERT COIN   4 HIGH SCORES"
                font.pixelSize: 11
            }
            PixelText {
                anchors.horizontalCenter: parent.horizontalCenter
                visible: screen.arcadeMode === "ready"
                text: "CREDITS " + screen.credits
                font.pixelSize: 11
            }
        }
    }
}