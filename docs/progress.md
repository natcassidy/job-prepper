# Progress

Loaded at the start of every session. Current state only, under 80 lines. **No answers in this file:** the owner reads it and plays the tickets.

**Now:** planning is done. There's no code yet.
**Next:** Session 1.

| # | Session | Status | What the owner can do afterwards |
|---|---|---|---|
| 1 | Foundation | In progress | Open the empty app |
| 2 | Engine | Not started | Nothing new to see |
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

- The ticket format in `docs/reference/` has been tested. The engine that tested it was thrown away, so session 2 writes the real one from the rules in `docs/architecture.md`.
- The sketch in `docs/design/sketch.html` loads its fonts from the internet. The app hosts its own.
- No packages have been chosen or installed. Check current versions.

## Questions for the owner

- **After session 8:** should the app be hosted, so it opens on any device? It would be public, like this repo.
- **Any time:** does the app want its own name?
