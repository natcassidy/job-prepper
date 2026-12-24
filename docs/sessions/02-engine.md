# Session 2: Engine

**Goal:** the first ticket can be played from start to finish by tests, with no screen.

**Read:** `docs/architecture.md` (all), `docs/reference/contract.ts`, `docs/reference/site-wont-open.ts`, `docs/tickets/01-site-wont-open.md`.

## Build

- Move the two reference files into `src/engine/` and `src/tickets/`, delete `docs/reference/`, and fix the links to it
- The `Run`: its state, events and rules
- The simulated machines and the commands this ticket needs, with realistic output, a realistic unknown-command error, and `help`
- The walkthrough check, part of `npm run check`, with planted mistakes that prove it can fail
- Work through "Check before building" in the ticket's brief, using the `fact-checker` agent

## Your calls

- How events, state and results are shaped in code
- How commands are organised, so that session 9 can add ten without touching a central file
- Changes to the contract. This is the cheapest moment to make them. Log anything that isn't obvious
- How much of a real command's output to include when it's long

## Watch for

- The engine never imports React or touches the page. Enforce it with a lint rule
- The ticket's brief describes a surprise in the Guided round. It's deliberate, so keep it
- Actions must not share or change each other's data. Undo depends on it

## Done when

- [ ] All three causes pass the walkthrough check
- [ ] At least six planted mistakes are caught, each by the rule meant to catch it
- [ ] A run saved as JSON halfway through can be loaded and finished
- [ ] A wrong cause returns its reason, thin evidence asks for proof, and a harmful fix blocks closing until it's undone
- [ ] Every fact in the ticket has a source, or has been changed so that it doesn't need one

**If it's too big:** leave out aliases and shortened parameters. Session 4 needs them, not session 3.
