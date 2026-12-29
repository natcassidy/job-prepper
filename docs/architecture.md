# Architecture

Everything here is a **default** unless marked. Improve it when you have a reason, and log the change.

## Stack

- Vite, React and TypeScript in strict mode. Current stable versions.
- Plain CSS with custom properties, in CSS modules. No component library: the interface is small and specific.
- Vitest for the engine and tickets. Playwright with axe for the screens.
- No state library. The engine is a reducer.
- Hash routes: `#today`, `#ticket/<id>`, `#shift`, `#shift/<id>` for one of its calls, `#lab/<id>`, `#notebook`. The app has to work from any folder on any static host.

## Layout

```
src/
  engine/      Pure TypeScript. No React, no DOM.
    contract.ts    The shape of a ticket
    run.ts         One play-through: state, events, rules
    learn.ts       Turns observations into facts
    moves.ts       What to do next, and the hints that lead there
    walk.ts        The walkthrough check
    review.ts      What the learner did, for the end of the run
    shift.ts       Three runs on one clock, and the look back at their order
  world/       What the simulated machines do
    perform.ts     The one way in: an action goes in, output and observations come out
    console.ts     Finds and runs a typed command
    names.ts       How a name turns into an address
    vpn.ts         Whether a laptop outside can connect, and what it can reach once it does
    storage.ts     Drives, folders, limits, and the copies kept of them
    updates.ts     Updates, and what a restart finishes
    centre.ts      What every ticket knows about the centre, such as who issues its certificates
    room.ts        The classroom's picture: what's on the big screen, and every control
    sound.ts       The classroom's sound: who hears whom, and every control
    classroom.ts   Picks between the two
    powershell/    Reading a line, matching parameters, laying out output and errors
    commands/      One file per command family: dns, network, certificates, ...
    things/        Browsers, documents, settings, classroom equipment
  tickets/     One file per ticket, fetched when it's needed. Spoilers.
    shared/        Cards for Today, and what more than one ticket uses
  network/     The network that can be opened up, and what's wrong in each call. Spoilers.
  terms/       Plain-language definitions, one file per subject
  progress/    Saving, scheduling, status, and which calls a shift gets
  ui/          Screens and parts
e2e/           Browser tests. They save screenshots in test-results/screens/
docs/          Specs. Nothing here ships.
```

Lint rules: `engine/`, `world/` and `tickets/` never import from `ui/` or React, and never use the page (`window`, `document`, `localStorage` and so on).

**Nothing keeps a central list.** Files in `world/commands/`, `world/things/` and `tickets/` are found by folder. To add a command, a thing or a ticket, add a file.

**A ticket is fetched when it's opened.** Today works from `tickets/shared/cards.json`, which holds each ticket's title, caller and rounds. `npm run cards` writes it from the tickets, and a unit test fails when it's out of date. The other tickets are fetched once the first screen is up, so the app still works if the connection goes. In the interface, `useTicket` waits for one and `useTickets` for all. Tests import them from `tickets/shared/all.ts`.

**Nothing changes the world it's given.** A command or a thing that changes something returns a `change` function. `perform` runs that on a copy. That's what makes undo, and holding back a typed fix, simple.

## How it fits together

```
ticket ──► world (healthy, then changed by the cause)
             │
learner ──► action ──► perform(world, action) ──► output to show
             │                                 ├─► observations ──► facts ──► notes, evidence
             │                                 └─► new world (fixes only)
             └── a button and a typed command make the same action
```

Two ideas carry the design:

1. **One path for clicking and typing.** A check holds a command string, and runs it through the same interpreter as the console. So the walk-through, the hints and what a learner types can't drift apart.
2. **Explanations belong to facts, not to buttons.** An action returns observations, such as "a lookup from this PC returned this address". Facts match observations. So a learner who types an equivalent command we didn't think of still learns the fact and sees the explanation.

## A mixed shift

A shift is three ordinary runs and one clock. `engine/shift.ts` passes each event to the run it's for, works out how many story minutes it took, and adds them to the time the other two have waited. Nothing in a run knows about the others. It only has `elsewhere`, the minutes that went on other calls, which the class clock takes off.

- `progress/draw.ts` picks the calls. It's a pure function of the finished runs and the moment the shift begins.
- Every ticket has a `shift`: what it's about, so that two calls don't collide, the words of a caller who tries again, their words when time has run out (`late`, for tickets with a deadline and no class clock), and the answer that says how many are stuck. Every cause has `stuck`: who couldn't work, how many, and how soon it mattered.
- `judge` weighs those for the look back. It compares two calls only when the difference is clear.
- The Ticket screen doesn't know where its run is kept. `ui/ticket/place.ts` has the two places: by itself, or in the shift.

## The network

`src/network/` is separate from the ticket engine. A ticket's world only has to answer the checks its author thought of. This one has to answer anything, so it works like a network does.

- `net.ts` is the whole network as plain data: cables with two ends, ports, VLANs, addresses, routes, rules, leases, records. `healthy()` is the one with nothing wrong.
- `flow.ts` follows traffic through it: who can hear whom, which gateway, which route, which rule, and the way back. Lights, tables and commands all come from here, so they can't disagree.
- `windows.ts` prints what each command would. The words and the columns are checked: see `docs/tickets/network.md`.
- `play.ts` is one call being worked on: what was typed, tested and changed. `act` takes an action and gives back the next state.
- `faults.ts` has fourteen kinds of fault, each in two or three places. Each is a change to the healthy network and nothing else. The first place is the one the call on the list describes. `calls.ts` has only their titles, for the list.

A finished call is saved under `network`, by kind of fault, with the commands that were typed and the places it's been found. The places are kept by title, so changing a title means that place counts as new. One that's half done lives as long as the tab does. When the page is loaded again it starts over with the same fault, which `sessionStorage` remembers.

## The contract

`src/engine/contract.ts` defines a ticket. `src/tickets/site-wont-open.ts` is a complete one.

They were tested before any app code existed: a server ticket and a classroom ticket, three causes each, played start to finish by a throwaway engine. Six planted mistakes were all caught. The throwaway code isn't in the repo.

`World` grows as tickets need it. Add an optional part, and keep it plain data that survives `structuredClone` and JSON.

## Engine rules

A `Run` holds the ticket, cause, round, stage, world, a log of actions with their output, known facts, step marks, the named cause, fixes applied, help used and the write-up. It must survive a round trip through JSON, because it's saved after every action.

A run starts with everything the caller knows in its notes.

| Event | Rule |
|---|---|
| `ask` | Nothing any more. A run saved before D66 can have some in its log, and they keep their place |
| `act` | The only way to read or change the world. Then learn facts, including ones worked out from others |
| `read` | What the learner says a result shows. All of it has to be right, or picking everything would be the way to do it. Only then do the facts go in the notes, with whatever follows from them. `engine/read.ts` makes the list: what's true, and what the same action teaches with another fault or none. A run from before D69 has no `reads` and learns as it used to |
| `point` | Marks the part of a result that says so, after a wrong reading. Counts as help |
| `mark` | Needs a known fact that shows that step in that state. In the On your own round it's allowed without one, and recorded |
| `name` | Takes one to three notes as proof. Right cause plus one complete `provenBy` set unlocks fixes. Right cause with less asks for what goes with the notes they picked. Wrong cause returns its `notThese` reason, and the learner's own notes that back it up |
| `fix` | Runs the fix's actions and records it, so it can be undone |
| `fix`, again | A fix marked `again`, such as a restart, can be done more than once |
| `undo` | Restores the world from before that fix, then makes any later fixes again. Typing the opposite of a fix does the same. For a fix that's `forGood`, the reply says that work has no way back |
| `hint` | Next level for the next unfinished move in `path`, or for naming the cause once the notes prove it. Counts as help |
| `show` | From here on, the screen points at each move. Nothing else turns that on, in any round (D68). Counts as help |
| `move` | Puts the console on another computer |
| `close` | Needs every `goal` to pass in checks the learner ran after the last fix, no change still in place that does harm, whatever the cause (`harm`) or this time (`undo` on a `notYet`), and no repair that's only half done |

**The class clock.** Only classroom tickets have one. It adds up the story minutes of everything in the log until something shows on the big screen, and then it stops. Going below zero only means the class starts late. How long a thing takes is set in `world/things/`, never in a ticket.

**Changes made early.** In the On your own round a learner may type a command, or work a control, that changes something before naming the cause. Hold it: "This would change something. What do you think is wrong first?" That habit is worth more than the realism. After the cause is named, typed changes work. One that does the same as a listed fix counts as that fix, even over several commands, so a harmful one is still caught. When two fixes end the same, the one whose words were typed counts. A fix can say which option it `needs`: typed without it, it works and can't stay. `nearly` finds a fix that's half typed, or has a wrong value in it, so that hints can say which.

## Commands

- Case doesn't matter. Accept full parameter names, clear shortenings and common aliases, as PowerShell does.
- Output matches the real tool: same columns, same spacing, same wording. Leave out lines only if the real tool can be asked to.
- An unknown command gives PowerShell's own error, then one line from us: what this console understands.
- `help` lists the commands that work here. In the On your own round it lists them without saying which matter.
- The machine is part of every command. The same lookup on two laptops can differ, and often that's the lesson.
- Every command's output format has a source, noted in its file.
- Output is Windows PowerShell 5.1's, on a computer set to English (Canada). Columns are as narrow as they can be, so they fit a phone. The real width follows the window.
- A name nobody has gets a line about its spelling, and never a fact. A fact about a lookup always gives the name it's about.
- A pipe can reshape objects (`Select-Object`, `Format-Table`, `Format-List`). A fact is learned only if the column that shows it is still on screen.
- The console window is 120 wide. A table cuts off what doesn't fit, and a list wraps it, as the real one does. Give an observation the `text` it rests on if a table could cut that off.

## Inside and outside

- A machine marked `away` is on someone's home network. It reaches 10.x addresses, and the centre's own names, only while its VPN would connect. So a repaired VPN opens the learning site by itself.
- `whyNot` in `world/vpn.ts` works out whether a connection fails, and why. The VPN screen, the event log and the certificate view all ask it or its `tests`, so they can't disagree. A fault logs its own failures with `tryAndLog`.
- What a service has been told to use and what it's using can differ until it restarts, so the world keeps both.

## The room

- There are two drawings of Room 12: one for the picture, one for the sound. A ticket has `room` or `sound` in its world, and `world/classroom.ts` picks between them.
- `world/room.ts` works out what's on the big screen from the state of every part, and lists the controls. `world/things/room.ts` says what each control shows, what it changes and how long it takes. `world/sound.ts` and `world/things/sound.ts` do the same for a voice going out to the call, and the students' own coming back.
- No sound is ever played. Meters say in words whether they move, and people say what they hear.
- Something that's tried and put back is a look. It returns how the room was meanwhile, and the drawing shows that with the result.
- Setting something to what it already was changes nothing and says so, which teaches the same as looking.
- To add a part: add it to `VideoRoom` or `SoundRoom` and its `partNames`, give it controls, then give it a place in `ui/ticket/Room.module.css` and a drawing in `videoDrawing.tsx` or `soundDrawing.tsx`.

## Labs

A ticket's `lab` has a title, what you need, and steps under Set it up, Break it, Find it and Put it back. Each step says what to do, what to type and what you should see. `ui/lab/Lab.tsx` shows it at `#lab/<id>`. Nothing in it is checked or saved.

`tried` stays false until a person has done the lab on a real machine, and the page says so until then. A lab shows every fault, so Today lists it only after all three rounds, and the page asks first if someone opens it sooner.

## The walkthrough check

This is what keeps 36 causes honest. For every ticket and every cause, it plays the run and fails the build unless:

1. The healthy world passes every goal, and the cause breaks at least one
2. Every question has an answer, and no answer names the broken step
3. Every check on the path teaches something, and highlighted text really appears in the output
4. Every mark on the path has evidence behind it
5. The path proves the cause, and what the caller says isn't enough to
6. No check calls the broken step working, or blames a healthy one
7. Every other cause on the list has a reason it doesn't fit
8. Each solution works, and no part of it is enough alone
9. No other safe fix solves it
10. In a classroom ticket, one of the ways offered always gets the class going, and the example fits in the time
11. Once it's solved, no check calls anything broken. A log can still show what happened earlier
12. Everything a check teaches has a wrong reading beside it, so there's something to read

It also checks that ids point at things that exist, that every command is one the console knows, that undo leaves no trace, and that a run saved and loaded at any point carries on the same.

Test the check itself with planted mistakes, in `src/engine/walk.test.ts`. A check that can't fail proves nothing. `npm run walk` prints one line per cause, using ids only for the ticket and the round so it doesn't give answers away.

## Saving [fixed: updates never lose progress]

- One `localStorage` key, `job-prepper`, holding `{ version, runs, current, writeUps, settings }`. `current` has one unfinished run per ticket. An unfinished shift is under `shift`, with runs of its own, and the past ones are under `shifts`. The shape and its rules are in `src/progress/store.ts`, and the samples in `src/progress/samples/`.
- Every change of shape bumps `version` and adds a migration. Keep a saved sample of each old version in the tests and prove it still loads. It's at version 2, which added the commands a run used. A new part that older data can do without, such as `shifts`, needs no new version.
- The schedule isn't saved. `src/progress/schedule.ts` works it out from the finished runs and today's date, and `src/progress/notebook.ts` does the same for the Notebook.
- If the data can't be read, copy it to `job-prepper-unreadable` before doing anything else, tell the learner, and offer it as a file. A second one goes to `job-prepper-unreadable-2`, and so on. If it can't be copied, nothing is saved over it.
- When a ticket's world has changed since a run was left unfinished, `catchUp` in `src/engine/run.ts` plays its log again on today's ticket. Only when that can't be done does the ticket start over.
- Export and import as a JSON file. That's also how someone moves to another computer.
- Save finished runs as results, not full logs. Only the unfinished run keeps its log.
- Reads and writes can throw. The app still works without storage and says that progress won't be kept.

## Scripts

| Script | Does |
|---|---|
| `npm run dev` | Runs the app locally |
| `npm run check` | Types, lint, unit tests, walkthrough check, build |
| `npm run e2e` | Playwright: plays runs in a real browser, with accessibility checks |
| `npm run walk` | The walkthrough check alone |
| `npm run cards` | Writes the list that Today uses, after a ticket is added or its title, caller or rounds change |
| `npm run format` | Fixes formatting, and the lint problems that have a safe fix |

## Hosting

Off until the owner says otherwise. Everything else is ready: GitHub Pages is free for a public repo, and the app is static.

**To turn it on**, in the repo on GitHub, choose Settings > Pages > Build and deployment > Source > **GitHub Actions**. That's the only step. The next merge to `main` puts the app at `https://<owner>.github.io/<repo>/`, or run the Publish workflow by hand to do it right away.

**To turn it off**, choose Unpublish site on the same page, then set Source to Deploy from a branch with None as the branch.

- `.github/workflows/publish.yml` runs on every merge. It asks GitHub whether Pages is on and stops if it isn't. When it is, it runs `npm run check` first, so a broken build is never published.
- The site would be public, like the repo. It has no analytics, and it asks for nothing from anywhere else.
- Progress belongs to one browser at one address. It doesn't move from a local copy to the hosted one by itself: use Save a copy and Load a copy in the Notebook.
- Once a page has loaded, the app needs no network. Closing it and opening it again does. There's no service worker, for the reason in D47.
