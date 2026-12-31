import QtQuick 2.6

// Top-down C64-style frog, drawn from blocks so it reads at any scale.
Item {
    id: root
    width: 26
    height: 26
    property color tint: "#33ff66"
    property color eye: "#031205"

    // back legs
    Rectangle { x: 1; y: 18; width: 6; height: 6; color: root.tint }
    Rectangle { x: 19; y: 18; width: 6; height: 6; color: root.tint }
    // front legs
    Rectangle { x: 3; y: 5; width: 5; height: 4; color: root.tint }
    Rectangle { x: 18; y: 5; width: 5; height: 4; color: root.tint }
    // body
    Rectangle { x: 6; y: 7; width: 14; height: 13; color: root.tint }
    // head
    Rectangle { x: 8; y: 1; width: 10; height: 7; color: root.tint }
    // eyes
    Rectangle { x: 8; y: 1; width: 3; height: 3; color: root.eye }
    Rectangle { x: 15; y: 1; width: 3; height: 3; color: root.eye }
}