# Architecture

Everything here is a **default** unless marked. Improve it when you have a reason, and log the change.

## Stack

- Vite, React and TypeScript in strict mode. Current stable versions.
- Plain CSS with custom properties, in CSS modules. No component library: the interface is small and specific.
- Vitest for the engine and tickets. Playwright with axe for the screens.
- No state library. The engine is a reducer.
- Hash routes: `#today`, `#ticket/<id>`, `#notebook`. The app has to work from any folder on any static host.

## Layout

```
src/
  engine/      Pure TypeScript. No React, no DOM.
    contract.ts    The shape of a ticket
    run.ts         One play-through: state, events, rules
    learn.ts       Turns observations into facts
    walk.ts        The walkthrough check
  world/       What the simulated machines do
    commands/      One file per command family: dns, network, certificates, ...
    things/        Documents, screens, classroom equipment
  tickets/     One file per ticket. Spoilers.
  terms/       Plain-language definitions
  progress/    Saving, scheduling, status
  ui/          Screens and parts
e2e/           Browser tests. They save screenshots in test-results/screens/
docs/          Specs. Nothing here ships.
```

Lint rule: `engine/`, `world/` and `tickets/` never import from `ui/` or React.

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

1. **One path for clicking and typing.** A check button holds a command string and runs it through the same interpreter as the console. So the Guided round and the On your own round can't drift apart.
2. **Explanations belong to facts, not to buttons.** An action returns observations, such as "a lookup from this PC returned this address". Facts match observations. So a learner who types an equivalent command we didn't think of still learns the fact and sees the explanation.

## The contract

`docs/reference/contract.ts` defines a ticket. `docs/reference/site-wont-open.ts` is a complete one. Session 2 moves both into `src/`.

They were tested before any app code existed: a server ticket and a classroom ticket, three causes each, played start to finish by a throwaway engine. Six planted mistakes were all caught. The throwaway code isn't in the repo.

`World` grows as tickets need it. Add an optional part, and keep it plain data that survives `structuredClone` and JSON.

## Engine rules

A `Run` holds the ticket, cause, round, stage, world, questions asked, a log of actions with their output, known facts, step marks, the named cause, fixes applied, help used and the write-up. It must survive a round trip through JSON, because it's saved after every action.

| Event | Rule |
|---|---|
| `ask` | Adds the answer's facts. Each question once |
| `act` | The only way to read or change the world. Then learn facts, including ones worked out from others |
| `mark` | Needs a known fact that shows that step in that state. In the On your own round it's allowed without one, and recorded |
| `name` | Right cause plus one complete `provenBy` set unlocks fixes. Right cause with less asks for proof. Wrong cause returns its `notThese` reason |
| `fix` | Runs the fix's actions and records it, so it can be undone |
| `undo` | Restores the world from before that fix |
| `hint` | Next level for the next unfinished move in `path`. Counts as help |
| `close` | Needs every `goal` to pass in checks the learner ran after the last fix, and no fix with `harm` still in place |

**Typed fixes.** In the On your own round a learner may type a command that changes something before naming the cause. Hold it: "This would change something. What do you think is wrong first?" That habit is worth more than the realism.

## Commands

- Case doesn't matter. Accept full parameter names, clear shortenings and common aliases, as PowerShell does.
- Output matches the real tool: same columns, same spacing, same wording. Leave out lines only if the real tool can be asked to.
- An unknown command gives PowerShell's own error, then one line from us: what this console understands.
- `help` lists the commands that work here. In the On your own round it lists them without saying which matter.
- The machine is part of every command. The same lookup on two laptops can differ, and often that's the lesson.
- Every command's output format has a source, noted in its file.

## The walkthrough check

This is what keeps 36 causes honest. For every ticket and every cause, it plays the run and fails the build unless:

1. The healthy world passes every goal, and the cause breaks at least one
2. Every question has an answer
3. Every check on the path teaches something, and highlighted text really appears in the output
4. Every mark on the path has evidence behind it
5. The path proves the cause
6. No check calls the broken step working, or blames a healthy one
7. Every other cause on the list has a reason it doesn't fit
8. Each solution works, and no part of it is enough alone
9. No other safe fix solves it

Test the check itself with planted mistakes. A check that can't fail proves nothing. `npm run walk` prints one line per cause, using ids only for the ticket and the round so it doesn't give answers away.

## Saving [fixed: updates never lose progress]

- One `localStorage` key, `job-prepper`, holding `{ version, runs, current, writeUps, settings }`.
- Every change of shape bumps `version` and adds a migration. Keep a saved sample of each old version in the tests and prove it still loads.
- If the data can't be read, copy it to a backup key before doing anything else, and tell the learner.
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
| `npm run format` | Fixes formatting, and the lint problems that have a safe fix |

## Hosting

Local until the owner says otherwise. When they do, GitHub Pages is the simplest choice: the repo is already there and the app is static. Session 8 prepares it without turning it on.
