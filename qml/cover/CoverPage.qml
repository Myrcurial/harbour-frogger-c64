import QtQuick 2.6
import Sailfish.Silica 1.0

CoverBackground {
    Rectangle {
        anchors.fill: parent
        color: "#40318d"
        FontLoader { id: pixel; source: "../fonts/PressStart2P-Regular.ttf" }
        Text {
            anchors.centerIn: parent
            text: "C64\nFROGGER\n\nHOP WITH\nTHE D-PAD"
            horizontalAlignment: Text.AlignHCenter
            color: "#a5a5ff"
            font.family: pixel.name
            font.pixelSize: parent.width / 12
            renderType: Text.NativeRendering
        }
    }
}