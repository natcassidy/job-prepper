# Session 13: The mixed shift

**Goal:** three tickets arrive at once, and the learner decides what to do first.

**Read:** `docs/feedback.md`, `docs/product.md`, `docs/tickets/README.md`.

Until now, choosing a ticket has told the learner roughly what kind of problem it is. Real work doesn't. This is the closest the app gets to the job.

## Build

- A shift: three tickets from different groups, drawn from what the learner has already met, with causes they've seen least recently
- A queue with the callers' words only. The learner chooses the order and can change it
- An end-of-shift review: the order they chose, who waited, and what they'd do differently
- A last pass over the whole app, and the README

## Your calls

- How waiting has a cost without turning into a score
- Whether a caller can come back with new information halfway through
- When a shift unlocks. Meeting three tickets seems enough
- Anything the first twelve sessions taught you that this brief doesn't know

## Watch for

- There isn't always one right order. The review should weigh how many people are affected and how soon it matters, and accept a sensible choice that differs from ours
- Still no points

## Done when

- [ ] A browser test plays a full shift
- [ ] A shift can be left and resumed
- [ ] The `playtester` agent worked a shift and could defend the order it chose
- [ ] Everything still open in `docs/feedback.md` and `docs/decisions.md` is settled or handed to the owner in a short list

**If it's too big:** cut callers coming back, then the end-of-shift comparison.
