# Job Prepper

An app for learning networking by seeing it and working on it. It's one picture of a small building: PCs, wall sockets, a patch panel, a switch, a router, a firewall and servers, with every cable between them. Click a computer to use it, a box to type at its command line, a plug to pull it out. Break something, and find it the way you would at work.

It's for its owner, a software developer, and it runs only on their Mac, in a desktop browser.

## Starting a session

The owner says what they want in their own words, or types `/next-session` to have you start with whatever is waiting in `docs/feedback.md`.

Current state, loaded every time: @docs/progress.md

Read these when you need them, not all at once:

| File | What it settles |
|---|---|
| `docs/product.md` | What the app does and why, and what it leaves out |
| `docs/design.md` | How it looks and behaves |
| `docs/architecture.md` | How it's put together, and how to add a fault, a command or a device |
| `docs/facts.md` | Where the output and the behaviour come from, and what nobody has confirmed |
| `docs/decisions.md` | What was decided and why, from D73 on. Add to it |
| `docs/feedback.md` | The owner's notes. They outrank the docs |
| `docs/archive/` | The first version, made of tickets. Not how the app is now |

## Who decides what

You're trusted to make judgement calls. Three levels:

- **Fixed:** the list below. Ask the owner before changing any of it.
- **Default:** a choice the docs made. If you have a better idea, use it, and log why in `docs/decisions.md`.
- **Yours:** everything else. Decide and move on. Log it only if a later session would trip over it.

When something is unclear, pick the option that's easiest to undo, note it and keep going.

### Fixed

1. The picture is the interface. The hardware is drawn as it looks, and the software as it's used.
2. Nothing stands between the learner and the network. No tickets, callers, quizzes, questions, checklists or points, and nothing that says what to do next.
3. Trouble is shown, never described. What was wrong is said once it's fixed, or when they ask.
4. Everything on screen is worked out from one model of the network, so nothing can disagree.
5. Technical content is checked against primary sources. Wrong output is worse than none.
6. The app is a static site. No server, accounts, tracking, keys or paid services. Desktop only.
7. An update never loses what's saved in the browser, the first version's progress included.
8. This repo is public. People, places, hostnames and addresses are fictional. No personal details, real organisations or secrets, in files or in git history.
9. Nothing goes live (hosting, domains, releases) without the owner's yes.

## Working rules

- **Keep answers out of sight.** The owner plays this too. Never reveal a fault in commit messages, branch names, pull requests, `docs/progress.md`, `docs/decisions.md` or anything you say to the owner. Spoilers live only in `src/net/`, `docs/facts.md`, `docs/archive/`, and tests.
- **`npm run check` is green before you hand off,** and so is `npm run e2e`. Don't skip, delete or loosen a test to get there. If a test is wrong, fix it and say so in the decision log.
- **Look at what you built.** Take screenshots at 1440 wide, in light and dark, and look at them before you call it done. Never at phone sizes.
- **Don't grade your own work.** Use the `fact-checker` agent on technical content and the `playtester` agent on anything they can use.
- **Finish small.** A working part beats a broken whole.

## Words

- A **fault** is the one thing that's broken. A **clue** is somewhere it shows. A **desk** is a computer somebody sits at.
- A **lead** is a cable you can pull. The cable in the wall isn't one.
- The interface uses plain words and Canadian spelling, and the real term wherever a real screen has it.
