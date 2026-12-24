# Session 7: Today and Notebook

**Goal:** opening the app tells you what to do next, and nothing you've learned gets lost.

**Read:** `docs/product.md` (The three screens, When things come back, Skills), `docs/architecture.md` (Saving), `docs/design.md` (Moments).

## Build

- Today: one recommendation, what else is waiting, and the full list of tickets
- Scheduling and status, as pure functions with tests for awkward dates
- Notebook: write-ups, commands, terms and skills, all searchable
- Export and import, and a way to clear everything that asks first
- Versioned saving with migrations, tested against a saved sample from session 3

## Your calls

- The layout of both screens
- Whether the review intervals feel right once you can see them. Change them if not, and log it
- How "Not covered yet" is shown, so that it's honest without being discouraging
- Whether a write-up can be edited later

## Watch for

- "Today" means the learner's own date, not a universal one. Test around midnight and the clock changes
- Titles and statuses mustn't hint at causes the learner hasn't met
- Importing replaces what's there. Say so, and offer an export first

## Done when

- [ ] Simulating one run a day with three tickets brings each one back three days later
- [ ] Every state in "Moments to get right" that touches these screens has been designed and tested
- [ ] A saved sample from session 3 loads with nothing lost
- [ ] Export, clear, import gives back exactly what was there
- [ ] Damaged data is kept, explained and exportable

**If it's too big:** leave out search, then the terms list.
