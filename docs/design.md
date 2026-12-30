# Design

How it looks and behaves. The values are in `src/tokens.css`.

## What it should feel like

Standing in the building with a laptop in your hands. The picture is the interface. There's one bar above it and one line below it, and nothing else until something is opened.

## The picture

- **One drawing, one scale.** Two rooms on the left, the rack on the right, and the cables in the wall between them. The buttons at the top move the camera. So do two fingers on a trackpad, or dragging the picture, and a pinch zooms.
- **Everything has its real shape and place.** Rack units are the same height, ports are numbered as on a real switch (odd on top, even below), and servers are seen from behind, where their cables go.
- **A cable's colour says where it belongs:** blue for Room 12, yellow for the staff room, grey between the network's own boxes, green for the servers. The label on it matches both of its ends.
- **Lights tell the truth.** A link light is on when there's a link, and both ends agree. Nothing blinks for decoration.
- **The screens in the rooms are live.** They show what the browser on that computer would show now. That's the whole trouble report.
- **Only what's useful is a button.** Computers, boxes and plugs. A plug can be clicked or dragged, and both do the same. With a cable in the hand, only free sockets are, and they're outlined.

## The screens

What's been opened is on the right, inside the edge of a monitor, with a tab for each. The picture stays beside it.

- Windows looks like Windows: a desktop, a taskbar, windows that move, overlap and fill the screen. Its command line wraps long lines and finishes a word with Tab. It's drawn from scratch, with no logos or icons of Microsoft's.
- A console is dark, and nothing in its output is marked or coloured by meaning. Lines that a box writes by itself are amber.
- The firewall's page is no particular maker's.
- Screens are always light or always dark, as the real ones are. The app around them follows the Mac's theme.

## Colour and type

- Red and green mean cut off and working. Yellow means a cable in the hand, or a packet on its way. Blue is for whatever can be pressed.
- Text is at least 4.5:1 and outlines at least 3:1. Colour never says something alone: there's a word or a shape as well.
- Atkinson Hyperlegible Next and Mono, shipped with the app. `l`, `1`, `I`, `0` and `O` are easy to tell apart, which matters among addresses.
- A console table is 80 characters wide, so its letters are as big as the pane allows.

## How it behaves

- **Desktop only.** Made for a 1440 wide window, and nothing is lost down to 1080. Never spend time on a phone size.
- Everything works from the keyboard. Escape lets go of a cable.
- With reduced motion, the camera jumps and packets go from socket to socket.
- Nothing pops up over the picture while something is broken. The one card, at the end, can be put away.
- The bottom line and the replay have a fixed height, so the picture doesn't move while they point at things or step through a replay.
- The focus is never lost. It stays with the cable when one is pulled, dropped or put in, and goes back to the button when the card is closed.
