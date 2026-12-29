# Job Prepper

A browser app for learning IT troubleshooting by working realistic tickets. It's for software developers who want to get good at Windows infrastructure and classroom AV support.

The core idea: every ticket is a chain of steps that all have to work, and one of them is broken. The learner finds the broken step, proves it, fixes it and writes it up. The same screen handles a dead website and a blank projector. Beside the tickets there's a network to work on directly: devices to open, tables to read, commands to type and cables to move.

## Starting a session

The owner starts a build session with `/next-session`, or by asking for one in their own words. That skill finds the next brief in `docs/sessions/`, sees it through and hands off. If they ask for something else, do that instead.

Current state, loaded every time: @docs/progress.md

Read these when the brief points to them, not all at once:

| File | What it settles |
|---|---|
| `docs/product.md` | What the app does and why: stages, rounds, screens, scheduling, voice |
| `docs/design.md` | How it looks and behaves, with `docs/design/sketch.html` as the visual reference |
| `docs/architecture.md` | Stack, engine rules, tests, saving |
| `docs/tickets/README.md` | How to write a ticket, plus the shared people, machines and addresses |
| `docs/tickets/NN-*.md` | One brief per ticket. **These hold the answers.** |
| `docs/decisions.md` | What was decided and why. Add to it. |
| `docs/feedback.md` | The owner's notes. They outrank the docs. |

## Who decides what

You're trusted to make judgement calls. Three levels:

- **Fixed:** the list below. Ask the owner before changing any of it.
- **Default:** a choice the docs made. If you have a better idea, use it, and log why in `docs/decisions.md`.
- **Yours:** everything else, including anything marked "your call". Decide and move on. Log it only if a later session would trip over it.

You can also change the plan itself: split a session, reorder the later ones, or replace a weak cause with a better one. Log it and update `docs/progress.md`.

When something is unclear, pick the option that's easiest to undo, note it and keep going. If you reach something Fixed and the owner isn't there, finish everything around it and put the question at the top of the pull request.

### Fixed

1. The chain is the interface. The learner always sees which steps work, which one is broken and what's still unknown.
2. A run has four stages: The call, Check, Fix, Write up. What the caller knows is given at the start, so nobody practises picking questions. Each ticket has three rounds: Guided, With hints, On your own. Each round uses a different cause.
3. Fixes unlock only after the learner names the cause and points to evidence. A ticket closes only after they re-run the check that failed.
4. No points, streaks, badges or leaderboards. The only measure is whether they solved it alone.
5. Technical content is checked against primary sources before a ticket counts as done. Wrong output is worse than no ticket.
6. The app is a static site. No server, accounts, tracking, keys or paid services. Progress stays in the learner's browser.
7. An update never loses saved progress.
8. This repo is public. People, places, hostnames and addresses are fictional. No personal details, real organisations or secrets, in files or in git history.
9. Nothing goes live (hosting, domains, releases) without the owner's yes.

## Working rules

- **Keep answers out of sight.** The owner plays these tickets too. Never reveal a cause in commit messages, branch names, pull requests, `docs/progress.md` or anything you say to the owner. Spoilers live only in `docs/tickets/`, `src/tickets/`, `src/network/` and tests that play a ticket or a call.
- **`npm run check` is green before you hand off.** Don't skip, delete or loosen a test to get there. If a test is wrong, fix it and say so in the decision log.
- **Look at what you built.** For anything visible, take screenshots at 1280 and 390 wide, in light and dark, and look at them before you call it done.
- **Don't grade your own work.** Use the `fact-checker` agent on ticket content and the `playtester` agent on anything playable.
- **Finish small.** A working part of a brief beats a broken whole. Each brief says what to cut first.

## Words

- A **session** is a build session (you). A **run** is one play-through of a ticket (the learner).
- A **ticket** has several **causes**. A **step** is one link in the chain. A **check** is something the learner does to test a step. A **fact** is what they learn from it.
- The interface uses plain words and Canadian spelling: "Find the address", then "DNS" in smaller type.
