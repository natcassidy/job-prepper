# Progress

Loaded at the start of every session. Current state only, under 80 lines. **No answers in this file:** the owner reads it and plays the tickets.

**Now:** all twelve tickets can be played in all three rounds, and three at once in a mixed shift. Checks are typed in every round, and you say what a result means before the app does. There's also a network to open up and work on by hand, with fourteen kinds of fault that turn up in different places. Today says what to do next, and the Notebook keeps what's been learned. Hosting is ready and switched off.
**Next:** nothing is planned. Every brief is built. What comes next is up to the owner: see the questions at the end.

| # | Session | Status | What the owner can do afterwards |
|---|---|---|---|
| 1 | Foundation | Done, 2026-12-24, [PR 1](https://github.com/natcassidy/job-prepper/pull/1) | Open the empty app |
| 2 | Engine | Done, 2026-12-24, [PR 2](https://github.com/natcassidy/job-prepper/pull/2) | Nothing new to see |
| 3 | First playable ticket | Done, 2026-12-24, [PR 3](https://github.com/natcassidy/job-prepper/pull/3) | **Play the first ticket, Guided round** |
| 4 | Hints and typing | Done, 2026-12-24, [PR 4](https://github.com/natcassidy/job-prepper/pull/4) | Play the first ticket in all three rounds |
| 5 | The classroom | Done, 2026-12-24, [PR 5](https://github.com/natcassidy/job-prepper/pull/5) | Play the projector ticket |
| 6 | Connecting from home | Done, 2026-12-24, [PR 6](https://github.com/natcassidy/job-prepper/pull/6) | Play the VPN ticket |
| 7 | Today and Notebook | Done, 2026-12-25, [PR 7](https://github.com/natcassidy/job-prepper/pull/7) | Be told what to practise, and search what they've learned |
| 8 | First version | Done, 2026-12-25, [PR 8](https://github.com/natcassidy/job-prepper/pull/8) | **Use it every day** |
| 9 | Login error, site not safe | Done, 2026-12-25, [PR 9](https://github.com/natcassidy/job-prepper/pull/9) | Play two more tickets |
| 10 | Accounts, classroom PC | Done, 2026-12-26, [PR 10](https://github.com/natcassidy/job-prepper/pull/10) | Play two more tickets |
| 11 | Broke overnight | Done, 2026-12-26, [PR 11](https://github.com/natcassidy/job-prepper/pull/11) | Play three more tickets |
| 12 | Sound | Done, 2026-12-26, [PR 12](https://github.com/natcassidy/job-prepper/pull/12) | Play two more tickets, making twelve |
| 13 | The mixed shift | Done, 2026-12-26, [PR 13](https://github.com/natcassidy/job-prepper/pull/13) | **Work three tickets at once** |
| – | Hands on, asked for by the owner | Done, 2026-12-29, merged without a pull request | **Open the devices on a network and find seven faults.** Work the first round of a ticket without being told what to press |
| – | By hand everywhere, asked for by the owner | Done, 2026-12-29, merged without a pull request | **Type the checks and read the results yourself, from the first round on.** Find fourteen kinds of fault on the network, somewhere else each time |

Status is Not started, In progress or Done, with the date and pull request.

Briefs are in `docs/sessions/`. To plan more, add one there and a line here. `/next-session` takes it from there.

## Notes for the next session

- `/new-ticket` writes a ticket from its brief, and `docs/tickets/README.md` says when one is good enough. The models are `src/tickets/login-error.ts` for a server ticket, `blank-projector.ts` for a classroom one, and `account-keeps-locking.ts` for one whose steps are places to look and not a sequence (D54).
- The ticket screen is `src/ui/ticket/`. One file per stage, and `guide.ts` turns the engine's next move into words. Hints come from `src/engine/moves.ts`, and the review from `src/engine/review.ts`.
- The Network screen is `src/network/` (the simulation, pure) and `src/ui/network/`. It isn't a ticket: no rounds, no evidence, no write-up (D65). A new fault is one more change to the healthy network in `faults.ts`, plus its title in `calls.ts` and its solutions in the test. Each kind has two or three places (D71). Don't change a place's title without need: it's how a found one is remembered.
- Tickets start with the caller's answers in the notes (D66). There's no asking any more.
- No round points at the next move (D68), and there are no check buttons (D70). Guided means that the commands are listed, and that a result is explained once it's been read. `run.showing`, set by “Walk me through the rest”, is the one thing that turns pointing and buttons on. A run starts with `step: ''`, no step open, except on your own.
- What a result shows is asked before it's noted (D69). The wrong readings come from the other faults by themselves: see `src/engine/read.ts`. A fact that has none needs `unlike`, and the walkthrough check says so.
- Browser tests play by hand through `playing` in `e2e/play.ts`: give it a check's label, and it picks the computer, types the command and answers the question.
- What Today offers is decided in `src/progress/schedule.ts`, and what the Notebook shows in `notebook.ts` beside it. Both are pure functions of the finished runs and the date.
- A ticket needs `again`, the caller's words for a review, `skills` from the list in `src/engine/skills.ts`, and `shift`. Each cause needs `stuck`. A mixed shift uses both (D62).
- A shift is `src/engine/shift.ts`, `src/progress/draw.ts` and `src/ui/shift/`. The Ticket screen doesn't know whether its run is in one: see `src/ui/ticket/place.ts`.
- The Notebook's “Not covered yet” gets shorter by itself as tickets are added.
- What each playtest changed is in `docs/decisions.md`, from D21 on. D48 has the nine of session 8, and what was left alone. D51, D52, D55, D59, D61, D64 and D72 have what later sessions changed for every ticket.
- Changing a ticket's world is safe for unfinished runs: they're played again on the new one (D45). Renaming an id still means starting that ticket over.
- Tickets are fetched when they're opened (D57). **Run `npm run cards` after adding one, or after changing a title, caller, round, skill or lab title.** Screens get a ticket with `useTicket` from `src/ui/tickets.ts`, and tests import from `src/tickets/shared/all.ts`. The first page weighs about 190 kB of the 300 it may. The simulation of the network isn't in that: don't import `src/network/play.ts` from a screen that opens first.
- `npm run e2e` reuses a preview already running on port 4317. Stop one left over from another branch first.
- Whether learn.microsoft.com opens depends on the build machine. When it doesn't, the source of its pages is on GitHub: `MicrosoftDocs/windowsserverdocs`, `SupportArticles-docs`, `win32` and `PowerShell-Docs`. Each ticket's brief says what's still open.
- When there's no real example of what a command prints, the console says so in a note. It never makes one up.
- A fix with two commands can have `half`: what's still wrong when only the first was typed. `next` names the fix that has to follow, `forGood` says that work has no undo for it, and `undo` on a cause's `notYet` is for one that did harm this time.

## Questions for the owner

- **Any time:** could someone run the nine labs on a real Windows Server? Until then each one says that nobody has.
- **Now:** please use it for a few days, and write anything that bothers you in `docs/feedback.md`, however roughly.
- **Now:** should the app be hosted, so it opens on any device? It would be public, like this repo. It takes one setting: see Hosting in `docs/architecture.md`.
- **Any time:** does the app want its own name? Session 1 suggests Patchbay, not yet checked against other products.
