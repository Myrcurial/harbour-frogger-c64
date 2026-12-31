import QtQuick 2.6
import QtMultimedia 5.6

Item {
    id: root

    function play(name) {
        var effect = name === "hop" ? hop : name === "death" ? death
                    : name === "splash" ? splash : name === "point" ? point
                    : name === "level" ? level : name === "over" ? over
                    : name === "coin" ? coin : hop
        effect.play()
    }

    SoundEffect { id: hop; source: "sounds/hop.wav"; volume: 0.5 }
    SoundEffect { id: death; source: "sounds/death.wav"; volume: 0.7 }
    SoundEffect { id: splash; source: "sounds/splash.wav"; volume: 0.6 }
    SoundEffect { id: point; source: "sounds/point.wav"; volume: 0.6 }
    SoundEffect { id: level; source: "sounds/level.wav"; volume: 0.6 }
    SoundEffect { id: over; source: "sounds/over.wav" }
    SoundEffect { id: coin; source: "sounds/coin.wav"; volume: 0.5 }
}