---
name: new-ticket
description: Writes one ticket from its brief in docs/tickets, from settled facts to a playable, checked ticket. Use inside a build session that adds a ticket, or when the owner asks for a new ticket or a new cause. Not for small wording fixes.
argument-hint: [ticket-number]
---

Write one ticket, start to finish.

Ticket asked for: $ARGUMENTS

If that's blank, take the first ticket the current session's brief asks for that has no file in `src/tickets/`.

**Read:** its brief in `docs/tickets/`, then `docs/tickets/README.md`. Then read one finished ticket all the way through: `src/tickets/cant-connect-from-home.ts` for a server ticket, `blank-projector.ts` for a classroom one. The format is `src/engine/contract.ts`.

Everything here is a spoiler. No answers in commits, branch names, the pull request, `docs/progress.md`, `docs/decisions.md` or anything you say to the owner.

## 1. Settle the facts first

- Go through "Check before building" in the brief. For each item, find what the maker says and write it under "Checked" with its link. Say whether you read the page or only a search extract.
- Look for the logic as well as the words. Would this fault really give these symptoms, to these people? Could another cause on the list look the same?
- If something can't be confirmed, change the ticket so it doesn't rely on it, and list it under "Not confirmed" in the brief.

## 2. Plan it on one page

Write this down before any code. It's quicker to fix here.

- **The idea,** in one sentence.
- **The chain:** four to six steps. Each has a plain verb first and the technical term second. The faults should sit where the lesson is, even if that's one step for all three.
- **Three causes.** For each: who's affected, what they say, the one deciding check and the fix. The learner plays them in order, so give each round its own date and make sure the story still holds from one to the next.
- **The early split.** Which cheap check separates them? What the caller knows is in the notes from the start, so it can point somewhere but never settle it.
- **Two or three decoys,** and what on screen rules out each one.
- **A tempting fix that doesn't work,** and one that works but shouldn't be left in place.
- **Three things to prove at the end:** where it failed, what the caller really wanted, and a second person.

## 3. Build the world, then the ticket

- Give the machines state, not output. A console works out what to print from the world, so one change by a cause shows up everywhere and nothing can disagree with itself.
- If one fault shows in several places, such as a message and a log, work them all out from one function. `whyNot` in `src/world/vpn.ts` is the pattern.
- New commands go in `src/world/commands/`, new things to look at in `src/world/things/`. They're picked up by themselves. Say what each command's output is based on in its `source`, and take its name out of `src/world/real.ts`.
- An observation counts only if the learner could see it. Give the columns it's in, and the text itself if a table might cut it off.
- Write the facts before the checks. Explanations belong to facts, so a typed command teaches the same as a button.
- Fill in `shift` for the ticket and `stuck` for each cause: what it's about, what the caller says if nobody gets back to them, what they say once the time they needed it by has passed, and how many people are stuck. A mixed shift draws from every ticket.
- Put new words in `src/terms/`, two sentences each, in terms a developer knows.
- Run `npm run cards` once the ticket has a title, a caller and its rounds. Today lists tickets from what that writes.

Run `npm run walk` often. It says which rule a cause breaks, and it's right more often than you'd think.

## 4. Read it back as the learner

The walkthrough check can't see these. Go through every line and ask:

- **Does it claim more than was shown?** "The firewall lets this through", not "The firewall is fine".
- **Is it still true after the fix?** The same line appears when they check their work.
- **Is it true in the other two rounds?** A fact can turn up in all three.
- **Does the caller give away the answer,** or say something they couldn't know?
- **Does a hint name the cause** before the third press?
- **Is the first thing the caller says the same problem** in all three rounds? And does `again`, their opening for a review, fit all three without leaning towards one?
- **Is every sound way to prove it accepted?** List each set of notes that settles it, not just yours, and a doubt for each part.

## 5. Write the lab, for a server ticket

A lab uses a virtual machine someone can throw away. It fits in one sitting, and leaves out anything whose setup is longer than its lesson.

Read it through one step at a time, as someone with only what's on the page:

- What do they type in place of each name in capitals?
- What if their computer differs: another network name, IPv6, a second DNS server?
- What do they see when it worked? What if they see something else?
- Does a saved copy, an open window or a time limit spoil a later step?
- Does "Put it back" undo every step, including what a command left behind by itself?

Leave `tried: false` until a person has done it on a real machine. The page says so by itself.

## 6. Check it

1. Unit tests for any new world rules, and for the fixes that should and shouldn't work.
2. A browser test that plays each round and saves pictures. Look at them at both sizes, light and dark.
3. The `fact-checker` agent on the ticket, its lab and any new command.
4. The `playtester` agent on all three rounds, on a build it can't see the source of. Straight after the Guided round, ask what they learned, without prompting. If the one idea isn't in the answer, the round isn't done.
5. Fix what they find, or write down why not. Then run `npm run check` and `npm run e2e`.
6. Go through "Quality bar" in `docs/tickets/README.md`, one line at a time.

Update the brief so it matches what you built, and add any new machine or person to the shared world.
