# Session 3: First playable ticket

**Goal:** someone who has never seen the app can finish the Guided round of "The learning site won't open", and explain what was wrong.

This is the session that decides whether the product works. Spend the time on the screen.

**Read:** `docs/design.md` (all), `docs/product.md` (One run, Three rounds, Voice), and open `docs/design/sketch.html`.

## Build

- The Ticket screen: the chain with its cable, the open step, checks, console, explanation, notes
- All four stages, Ask to Write up, in the Guided round
- Terms that open where they're underlined
- Saving: the unfinished run and finished runs survive a reload. Keep it simple but versioned. Session 7 builds on it
- Today's Start button opens this ticket

## Your calls

- How the next move is highlighted without feeling like a tutorial pasted on top
- Where the caller, the notes and the stages sit at each width
- How choosing evidence feels. It should be quick, and it should make the learner think
- What happens on screen when the cable finally goes live

## Watch for

- Focus after every action. Test with the keyboard only
- The console's highlight has to be in view on a narrow screen
- Nothing in the page title or address gives the cause away
- Only the cable is loud. If something else catches the eye first, quieten it

## Done when

- [ ] A browser test plays the whole Guided round with the keyboard, and another with the mouse
- [ ] Reloading at any stage comes back to the same place
- [ ] No accessibility violations at any stage, in either theme
- [ ] The `playtester` agent finished without outside knowledge, and explained the fault correctly in its own words
- [ ] Its three biggest confusions are fixed, or logged with a reason

**If it's too big:** simplify the write-up to three plain fields and a model answer. Don't cut the chain, the explanations or the evidence step.

**Afterwards, tell the owner it's playable.** Say how to start it, and nothing about the answer.
