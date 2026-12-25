# Progress

Loaded at the start of every session. Current state only, under 80 lines. **No answers in this file:** the owner reads it and plays the tickets.

**Now:** the first ticket can be played from start to finish in code, in all three rounds. There's no screen for it yet.
**Next:** Session 3.

| # | Session | Status | What the owner can do afterwards |
|---|---|---|---|
| 1 | Foundation | Done, 2026-12-24, [PR 1](https://github.com/natcassidy/job-prepper/pull/1) | Open the empty app |
| 2 | Engine | Done, 2026-12-24, [PR 2](https://github.com/natcassidy/job-prepper/pull/2) | Nothing new to see |
| 3 | First playable ticket | Not started | **Play the first ticket, Guided round** |
| 4 | Hints and typing | Not started | Play the first ticket in all three rounds |
| 5 | The classroom | Not started | Play the projector ticket |
| 6 | Connecting from home | Not started | Play the VPN ticket |
| 7 | Today and Notebook | Not started | Be told what to practise, and search what they've learned |
| 8 | First version | Not started | **Use it every day** |
| 9 | Login error, site not safe | Not started | Two more tickets |
| 10 | Accounts, classroom PC | Not started | Two more tickets |
| 11 | Broke overnight | Not started | Three more tickets |
| 12 | Sound | Not started | Two more tickets, making twelve |
| 13 | The mixed shift | Not started | **Work three tickets at once** |

Status is Not started, In progress or Done, with the date and pull request.

**Order.** 1 to 8 go in order. 9 to 12 can go in any order, or side by side on separate branches: each adds its own tickets. Expect a small conflict in this file if they overlap. 13 comes last.

Briefs are in `docs/sessions/`.

## Notes for the next session

- The engine is `play(ticket, run, event)`. `src/engine/moves.ts` says what a guided learner should do next.
- `npm run walk` plays every ticket in every round and tries to break it. It's part of `check`.
- Add a command, a thing or a ticket by adding a file. Nothing keeps a central list.
- Session 3: replace the "still being built" line on Today with Start, add `#ticket/<id>` to `src/ui/route.ts`, and build on `src/ui/parts/Chain.tsx`.
- `npm run e2e` saves a picture of every screen, at both widths and in both themes, in `test-results/screens/`.

## Questions for the owner

- **After session 8:** should the app be hosted, so it opens on any device? It would be public, like this repo.
- **Any time:** does the app want its own name? Session 1 suggests Patchbay, not yet checked against other products.
