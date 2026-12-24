# Session 5: The classroom

**Goal:** "Nothing on the projector" works in all three rounds, and the room feels like something you can touch.

**Read:** `docs/tickets/03-blank-projector.md`, `docs/product.md` (Classroom tickets), `docs/design.md` (The room, Behaviour, Accessibility), `docs/decisions.md` (D5).

## Build

- The room: laptop, cable, wall panel, projector and screen. Each can be looked at and operated, and the picture always matches the simulated state
- The story clock, with each action's cost shown before it's chosen
- "Get the class going", available from the start
- The ticket, with all three causes and its checked facts

## Your calls

- The drawing style and viewpoint. It has to read at a glance and still work on a phone
- How plugging and unplugging works without dragging
- How the clock looks. Present, but not frightening
- What each action costs, so that cheap checks are clearly the better first move
- Whether the chain and the room are linked, for example by highlighting the laptop when its step is selected

## Watch for

- The room is a control panel first and a picture second. Everything works with the keyboard, and everything has a text description that stays up to date
- Keep the drawing simple and easy to reuse. Tickets 11 and 12 need a mixer, speakers and mics in the same room
- No real product look-alikes

## Done when

- [ ] All three causes pass the walkthrough check
- [ ] The whole ticket can be played with the keyboard only, and with a screen reader's text alone
- [ ] The clock moves only when the learner acts, and running out ends in a late class, not a dead end
- [ ] The class can be got going before the cause is named, and the run carries on afterwards
- [ ] The `fact-checker` and `playtester` agents have both been through it

**If it's too big:** a plain drawing with labelled controls is fine. Cut illustration before interaction.
