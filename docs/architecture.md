# Architecture

A static site: Vite, React, TypeScript, CSS modules. No server, no accounts, no tracking. It's run on the owner's Mac with `npm run dev`, and it isn't hosted anywhere (D74).

```
src/
  net/          The network and everything that runs on it. No React, no page.
    net.ts        The network as plain data. healthy() is the one with nothing wrong
    flow.ts       Follows traffic through it: links, VLANs, ARP, routes, rules, and the way back
    windows.ts    What Windows prints. powershell/ reads the commands
    ios.ts        The command line of sw01 and rt01: modes, short forms, ?, Tab, syslog lines
    faults.ts     Everything that can be wrong. SPOILERS
    lab.ts        What they're working on: the network, what was typed, what was sent, what's fixed
  ui/
    App.tsx       The bar, the picture, the replay, the open screens
    save.ts       What's kept in the browser
    scene/        The picture. layout.ts says where everything is, packet.ts what a packet does
    screens/      What's on the screens: a desktop, a terminal, the consoles
e2e/            Browser tests. They save pictures in test-results/screens/
docs/           Specs. docs/archive/ is about the version before this one
```

## One network, and everything drawn from it

`Net` is plain data that survives `structuredClone` and JSON: cables with two ends, ports, VLANs, addresses, routes, rules, leases, records. **Nothing in it is output.** Every light, table, reply and page is worked out from it in `flow.ts`, so nothing on screen can disagree with anything else.

```
learner ──► Do (type, plug, unplug, a setting, a page) ──► act(lab, action) ──► the next Lab
                                                              │
                          every picture and screen ◄──────────┴── net, typed, sent, fixed
```

- `act` never changes what it's given. It returns a new `Lab`.
- `settle`, at the end of `act`, does what a network does by itself: a computer whose link comes back asks for its address, a box writes a line about a port that changed, and the lab is `fixed` when every desk opens the site.
- `sent` is what the last action put on the cables. The replay is made from it: `stepsOf` in `packet.ts` turns each trip into steps. A `Sent` is a trip there and back, and can carry a trace's own TTL or what a router said about it. A `Handout` is the part of DHCP that happens before there's an address. And `Packet.tsx` moves along the same curves the cables are drawn with.
- A cable in the wall is part of the way. `run` in `flow.ts` follows a signal from a PC through the socket, the wall, the patch panel and the lead to the switch. The wall and the panel have no lights and no opinion.

## Adding things

- **A fault:** one more entry in `faults.ts`, made by changing the healthy network. It says what was wrong, where it shows, and the fix, and `mend` does that fix. The test plays every one: it has to break something, show what its clues say, and leave nothing behind once it's mended. `/new-fault` has the steps. An `id` is saved, so it never changes.
- **A command:** `windows.ts` or the tree in `ios.ts`. `?` and Tab come from the same tree. Its layout needs a source: `docs/facts.md`.
- **A device or a room:** `net.ts` first, then its place in `layout.ts`, then its drawing. The diagram is drawn by hand, and `diagram.test.ts` holds it against `healthy()`.

## Rules

- `src/net/` never imports React or touches the page. Lint checks that.
- Output matches the real tool: same columns, same spacing, same words.
- A command that isn't there gives the tool's own error, and one line from us about what works here.
- Every button in the picture is a `Use`, which gives it a name, the keyboard and its line at the bottom.
- Windows on a desktop stay in the same order on the page, and `zIndex` puts one in front. Reordering them while the mouse is down loses the click.

## Saving [fixed: updates never lose progress]

One key, `job-prepper-lab`: `{ version: 1, been, fault? }`. `been` is the faults they've had, oldest first. Anything that can't be read counts as empty. When the shape changes, bump `version` and read the old one.

The first version kept its progress under `job-prepper`. Nothing reads that, and nothing may write to it or remove it.

## Scripts

| Script | Does |
|---|---|
| `npm run dev` | Runs the app |
| `npm run check` | Types, lint, unit tests, build |
| `npm run e2e` | Plays it in a real browser, light and dark, with accessibility checks |
| `npm run format` | Fixes formatting, and the lint problems that have a safe fix |
