# Progress

Loaded at the start of every session. Current state only, under 80 lines. **No answers in this file:** the owner reads it and plays the tickets.

**Now:** two tickets can be played in all three rounds: the learning site, and the projector.
**Next:** Session 6.

| # | Session | Status | What the owner can do afterwards |
|---|---|---|---|
| 1 | Foundation | Done, 2026-12-24, [PR 1](https://github.com/natcassidy/job-prepper/pull/1) | Open the empty app |
| 2 | Engine | Done, 2026-12-24, [PR 2](https://github.com/natcassidy/job-prepper/pull/2) | Nothing new to see |
| 3 | First playable ticket | Done, 2026-12-24, [PR 3](https://github.com/natcassidy/job-prepper/pull/3) | **Play the first ticket, Guided round** |
| 4 | Hints and typing | Done, 2026-12-24, [PR 4](https://github.com/natcassidy/job-prepper/pull/4) | Play the first ticket in all three rounds |
| 5 | The classroom | Done, 2026-12-24, [PR 5](https://github.com/natcassidy/job-prepper/pull/5) | Play the projector ticket |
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

- The ticket format has settled. `src/tickets/site-wont-open.ts` is the model for a server ticket, `blank-projector.ts` for a classroom one.
- The ticket screen is `src/ui/ticket/`. One file per stage, and `guide.ts` turns the engine's next move into words. Hints come from `src/engine/moves.ts`, and the review from `src/engine/review.ts`.
- `Cert:` in the console reads only the computer's Personal store so far. Session 6 needs the trusted roots too.
- For session 7: a ticket played a fourth time opens with the same words as the round that had that fault, which gives it away to anyone who remembers.
- What each playtest changed is in `docs/decisions.md`, from D21 on.
- Renaming an id in a ticket breaks unfinished runs. Changing its wording doesn't. See D20.
- `npm run e2e` reuses a preview already running on port 4317. Stop one left over from another branch first.

## Questions for the owner

- **After session 8:** should the app be hosted, so it opens on any device? It would be public, like this repo.
- **Any time:** does the app want its own name? Session 1 suggests Patchbay, not yet checked against other products.
