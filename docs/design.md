# Design

How the app looks and behaves. `docs/design/sketch.html` shows the main screen in this style: open it in a browser. The levels **[fixed]**, **[default]** and **[your call]** are explained in `CLAUDE.md`.

## What it should feel like

A well-kept workbench. Quiet, legible, everything within reach. It looks like a tool someone would use at work, not a game and not a hacker film.

One thing is allowed to be loud: the cable that runs through the chain. Everything else stays quiet so the cable can speak.

## The cable [default]

The chain is drawn as a signal path. A cable runs through the steps from left to right.

- **Live:** thick, solid and coloured. It runs out of every step proven to work and into the next one.
- **Unknown:** thin, grey and dashed everywhere else.
- **Broken:** it stops at the broken step, with a visible gap after it.
- **Fixed:** the gap closes and the whole cable goes live. This is the only moment of celebration in the app.

The cable shows how far the signal gets, which is exactly what the learner is trying to find out. It's information, not decoration.

Steps can be proven out of order. Only draw a live cable out of a step that has been tested. Never fill in one that hasn't.

## Colour

CSS custom properties, with light and dark values. Contrast was measured: text pairs are at least 4.5:1 and control outlines at least 3:1.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bench` | `#ECEDEE` | `#121416` | Page |
| `--panel` | `#FFFFFF` | `#1C1F22` | Work surfaces |
| `--ink` | `#1A1C1E` | `#ECEEF0` | Text |
| `--ink-2` | `#565B61` | `#A7ADB4` | Secondary text |
| `--line` | `#D3D6D9` | `#33383D` | Dividers |
| `--edge` | `#7D838A` | `#757C84` | Control outlines |
| `--cable` | `#3B3FD8` | `#A3A8FF` | The cable, the main button, focus, the selected step |
| `--cable-tint` | `#ECECFC` | `#262A4D` | Behind the selected step |
| `--on-cable` | `#FFFFFF` | `#121416` | Text on the main button |
| `--good` / `--good-tint` | `#19703A` / `#E2F2E7` | `#7ED49A` / `#17321F` | Working |
| `--bad` / `--bad-tint` | `#B3231A` / `#FBE8E6` | `#FF9C92` / `#40201D` | Broken |
| `--clock` / `--clock-tint` | `#7E5200` / `#FBEFD6` | `#F0C267` / `#3A2C10` | Class clock |
| `--mark` | `#FFE48A` | `#5C4A00` | The part of a document that matters |
| `--term` | `#15171A` | `#0B0C0E` | Console, dark in both themes |
| `--term-ink` / `--term-dim` | `#E9EBED` / `#A3A9B0` | same | Console text |
| `--term-mark` | `#6A5200` | same | The part of the output that matters |

Rules:

- Green, red and amber mean working, broken and time. Don't use them for anything else.
- Status always has an icon and a word as well as a colour. **[fixed]**
- `--cable` marks the one thing to do next. One main button per screen.

## Type

- **Interface:** Atkinson Hyperlegible Next. **Console:** Atkinson Hyperlegible Mono. Both are open source. Host them with the app, for example through Fontsource. Fall back to `system-ui` and `ui-monospace`.
- They were designed for low vision, so `l`, `1` and `I`, and `0` and `O`, are easy to tell apart. That matters in an app full of server names and addresses.
- Sizes: 28 page title, 20 step title, 16 body, 14 secondary and console, 13 smallest. Line height 1.5 for text, 1.55 in the console.
- Weights: 400 and 600. No all-caps labels and no letter-spaced headings.

## Shape and space

- 4px grid. Gaps of 8, 12, 16, 24 and 32.
- Corners: 6px for controls, 10px for panels.
- 1px lines. No shadows except on something that floats, such as a term's definition.

## The Ticket screen

Wide (1000px and up):

```
┌──────────────────────────────────────────────────────────────────┐
│ The learning site won't open     The call  [Check]  Fix  Write up │
├──────────────────────────────────────────────────────────────────┤
│ For Dana to open the site, each of these has to work              │
│  ●━━━━━━━━━━━━◉ ─ ─ ─ ─ ─ ○ ─ ─ ─ ─ ─ ○ ─ ─ ─ ─ ─ ○              │
│  Get online   Find the    Get through  Trust the   Get an         │
│  Network      address DNS Firewall     site        answer         │
│  Working      Checking    Not checked  Not checked Not checked    │
├───────────────────────────────────────────┬──────────────────────┤
│ Find the address                          │ Dana, instructor     │
│ DNS turns a site's name into...           │ "It just spins..."   │
│ Computer [Dana's laptop v]                │                      │
│ ┌───────────────────────────────────────┐ │ What does it tell    │
│ │ PS> Resolve-DnsName lms.centre.test   │ │ you? [ ] ... [ ] ... │
│ │ ...                       10.20.4.15  │ │ [Add to my notes]    │
│ │ PS> _                                 │ │ Working or broken?   │
│ └───────────────────────────────────────┘ │                      │
│ Open on it: [The server list] [...]       │ Notes, and [Hint]    │
└───────────────────────────────────────────┴──────────────────────┘
```

The question is beside the console, so the result and what it could mean are read together, with the prompt still in sight at 1280 by 800. On a narrow screen it goes under the console.

- **700 to 999px:** notes move below the work area.
- **Under 700px:** the chain becomes a vertical list with the cable down the left side. The open step expands in place. Notes and the caller sit behind a button that shows how many notes there are. Reading and reviewing must be comfortable on a phone. Typing commands there only has to be possible.

Nothing scrolls sideways except console output, inside its own box.

## Parts

**Chain step.** States: not checked, selected, working, broken. Plain label, technical term under it, status under that. The whole step is one button.

**Ways to test it.** In the Guided round each step lists the commands that can test it. Each opens to what it's for and how it's written. It never says which to run, on which computer, or what it will show. Check buttons are only there after “Walk me through the rest”.

**Reading a result.** “What does that tell you?”, two to four tick boxes in no telling order, and “Add to my notes”. It never says how many are right, except that there's something else in it as well. After a wrong one, “Show me where to look” marks the part of the output that says so.

**Console.** Always dark, because the ones at work are. It names the machine it's on, such as "Dana's laptop", since where you run a check matters as much as what you run. Output appears at once. No fake typing delay. The prompt stays in sight, and “More below” says when there's more output than fits. If the highlighted part is outside the visible width, scroll the console to it, because on a phone it usually will be.

**Certificate.** A table with two columns: “The certificate says” and “On this laptop”. Each row is one of the tests, so the learner compares left with right: the name, the dates, the issuer. The left side uses the words on the General tab of Windows' own window, and the warning Windows gives goes above. In the Guided round, only what fails is marked. It keeps its two columns on a phone.

**Explanation.** Sits directly under the output, in the interface typeface, so the machine's words and ours never blur together. One or two sentences.

**Notes.** Facts collected so far, newest last, in the learner's words where possible. Selecting a note shows the output it came from. The same list becomes the evidence picker in Fix.

**Naming the cause.** Radio list of causes, then "What proves it?" with the notes as tick boxes. One button: "Name the cause".

**Fix card.** What it does, the exact command or control, what else it could affect, how to undo it. The button repeats the action: "Point the record at the new server".

**The room.** Classroom tickets replace the console with a drawing of the room. Everything the learner could touch in real life is a control: the laptop, the cable, the wall panel, the projector, the mixer. It's a flat line drawing where each part is a button with its name and what's known about it. The big screen is the one part that lights up. On a phone the same parts stand in a column. No real product look-alikes.

**Class clock.** One line under the title, in the clock colours: “Class starts in 8½ minutes. The clock only moves when you do something.” Beside it, “Start the class another way”. Buttons that take time say how much. Each result says what it took and what's left. Once the class can start, the line says so and the costs disappear.

**Hint.** One button. Each press goes one level further and says how far it went.

**The queue.** Three cards side by side, or stacked when narrow. Each has the caller, their words, where the call stands and one button. No icons or colours that would say what kind of problem it is, or which is worst.

**The other calls.** While one is worked on, a quiet box above the chain says how far into the shift it is and how the other two stand. When a caller tries again, their words appear there and are read out. They also appear once under the result the learner is reading.

**The shift's timeline.** One row for each call. A dashed line is waiting, a filled bar is time spent on it, and an outlined green one is when people could work again. The two bars differ in shape as well as colour. An upright line is when somebody needed it, if that fell within the shift. Each row says the same in a sentence, so the drawing is an extra.

**The plan.** Network screen. A flat line drawing of each device, in the room it's in, and each is a button. Under its name it says what the learner's tests showed: “Answered”, “Passed it on”, “No answer”, “Not tested”. When something else was stopped, a device on the way says what it passed on, such as “Passed on DNS”. A computer that isn't the one testing now keeps how the site did on it. A computer that can't send at all says “Couldn't send”, and a server that answers in part says to what. The live cable runs from the computer they tested from. On a phone the same devices stand in a column, and wide tables become lists. The plan never shows a fault nobody has tested for.

**A device.** Tabs, because it's one thing with several sides. The first is always the box itself. A light says “Light on” as well as changing colour. Tables use the terms that real equipment uses, and one sentence above says what the table is for. Buttons to change something sit in the row they change. On a wide screen the plan stays in sight beside the device. What came of a change follows along at the bottom of it, and names what's different.

**Write-up.** Three fields with real questions as labels. After saving, theirs and the model sit side by side, or stacked when narrow.

## Behaviour

- **Focus** moves to the new output after a check, and to the first field when a stage opens. It never jumps to the top.
- **Keyboard:** everything works without a mouse. Arrow keys move along the chain. `/` jumps to the console. `?` lists shortcuts. No drag-only controls anywhere. **[fixed]**
- **Undo:** marks, evidence and fixes can all be changed until the ticket closes.
- **Motion:** the cable extending (about 250ms) and panels opening. Nothing moves unless the learner did something. Off under `prefers-reduced-motion`.
- **Leaving:** a run saves after every action. Coming back lands on the same step.

## Accessibility [fixed]

WCAG 2.2 AA, checked by automated tests and by hand with a keyboard and a screen reader. A lot of workplace software has accessibility rules of its own, so this is part of the subject as well as good practice.

- The chain is an ordered list. Each step's name, term and status are read together.
- New output and explanations are announced politely, once.
- The room has a text description that updates as things change.
- Touch targets are at least 44px on phones.
- Works at 200% zoom without losing anything.

## Moments to get right

| Moment | What it should do |
|---|---|
| First visit | One sentence on how it works, then Start. No tour |
| Nothing due | Say so, and offer the next new ticket or a review early |
| Closing a ticket | The cable goes live, the caller confirms, then straight to the write-up |
| Giving up | “Walk me through the rest” highlights each move from there on, and says why. Counts as done with help |
| Unknown command | The real PowerShell error, then one line from us on what works here |
| Saved data can't be read | Say so, keep the original, offer to export it. Never start fresh silently |

## Yours to design

How “Walk me through the rest” highlights a move, the end-of-run review, the Today and Notebook layouts, icons, and any transition not listed above. Keep the cable the only loud thing on screen.
