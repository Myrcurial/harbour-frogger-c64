# C64 Frogger for Sailfish OS

Frogger with an 8-bit home computer look, made for the Commodore
Callback 8020. D-pad-first: hop the frog with the D-pad (up / down /
left / right) across a highway of traffic and a river of drifting logs
to the home slots at the top.

Each hop commits — you cannot change direction mid-hop. Touch traffic,
open water, or the screen edges and you lose a frog. Fill every home
slot to clear the level; each cleared level runs faster.

| C64 blue | Green phosphor |
| --- | --- |
| ![C64 blue gameplay](docs/c64-blue.png) | ![Green phosphor gameplay](docs/green-phosphor.png) |

## Controls

| Input | Does |
| --- | --- |
| D-pad up / down / left / right | Hop the frog one square |
| OK or 0 | Start a game / confirm |
| 6 | Insert an arcade credit |
| 4 | Open or close the top-ten table without losing an active game |
| 3 | Switch between C64 blue and green phosphor |
| # | Sound on or off |

While idle, the title, a frog preview and the high-score table cycle. A
qualifying game-over score asks for three initials. High scores are
stored locally on this device.

This game is D-pad-first; it does not use the accelerometer or request
the Camera permission.

## Install on the phone

Download the `.noarch.rpm` from
[Releases](https://github.com/Myrcurial/harbour-frogger-c64/releases).

1. In Settings, allow untrusted software.
2. Copy the RPM to the phone and open it.

## Develop

- `./build.sh` builds the RPM into `dist/` (needs `rpmbuild`)
- `./tests/run.sh` checks the Frogger logic, keys, and QML rendering
- `python3 tools/make-assets.py` regenerates the sound effects and icons
- Qt 5.6 compatibility is required on the phone

## License

[MIT](LICENSE). The bundled Press Start 2P font is under the SIL Open Font
License; see `qml/fonts/OFL.txt`.