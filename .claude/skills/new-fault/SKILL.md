---
name: new-fault
description: Adds one new thing that can go wrong to the network, from settled facts to a tested, checked fault. Use when the owner asks for more to break or for a new kind of trouble. Not for wording fixes.
argument-hint: [what should break]
---

Add one fault, start to finish.

Asked for: $ARGUMENTS

If that's blank, choose something the network can already show and nothing in `src/net/faults.ts` covers.

Everything here is a spoiler. No answers in commits, branch names, `docs/progress.md`, `docs/decisions.md` or anything you say to the owner.

## 1. Settle the facts

- What does the real thing do? Look for the maker's own words or an RFC, and add the link to `docs/facts.md`.
- What does it look like from each desk, on the box itself, and from the box next to it? Which other faults look the same, and what tells them apart?
- If the model can't show it yet, extend `net.ts` and `flow.ts` first, with a test. Never fake a symptom.

## 2. Write it

In `src/net/faults.ts`, as a change to the healthy network:

- `was`: what was wrong, in two sentences. The second says why that mattered.
- `seen`: two or three places where it showed. With a command, `shows` is text it really prints.
- `fix`: the usual one, as it's done at work.
- `mend`: the same, done. It has to leave nothing behind.

Would somebody meet it at work? Can it be found with what's on the screens? If either answer is no, choose something else.

## 3. Check it

1. `npm run check`. The test plays every fault: it has to break something, show what it says, and be mended.
2. Break it in the app and find it by hand, as if you didn't know. Look at the replay as well.
3. The `fact-checker` agent on the texts and the symptoms.
4. The `playtester` agent, if it's a new kind of trouble.
