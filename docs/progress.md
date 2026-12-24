# Progress

Loaded at the start of every session. Current state only, under 80 lines. **No answers in this file:** the owner reads it and plays the tickets.

**Now:** the empty app runs, and checks itself on every pull request.
**Next:** Session 2.

| # | Session | Status | What the owner can do afterwards |
|---|---|---|---|
| 1 | Foundation | Done, 2026-12-24, [PR 1](https://github.com/natcassidy/job-prepper/pull/1) | Open the empty app |
| 2 | Engine | In progress | Nothing new to see |
| 3 | First playable ticket | In progress | **Play the first ticket, Guided round** |
| 4 | Hints and typing | In progress | Play the first ticket in all three rounds |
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

- The ticket format in `docs/reference/` has been tested. The engine that tested it was thrown away, so session 2 writes the real one from the rules in `docs/architecture.md`.
- `npm run walk` doesn't exist yet. Session 2 adds it, and adds it to `check` in `package.json`.
- The lint rule that keeps React and `ui/` out of `engine/`, `world/` and `tickets/` is already in `biome.json`. It covers imports only, so session 2 still has to stop those folders using the page (`window`, `document`).
- Session 3: replace the "still being built" line on Today with Start, add `#ticket/<id>` to `src/ui/route.ts`, and build on `src/ui/parts/Chain.tsx`.
- `npm run e2e` saves a picture of every screen, at both widths and in both themes, in `test-results/screens/`.

## Questions for the owner

- **After session 8:** should the app be hosted, so it opens on any device? It would be public, like this repo.
- **Any time:** does the app want its own name? Session 1 suggests Patchbay, not yet checked against other products.
