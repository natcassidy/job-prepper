# Progress

Loaded at the start of every session. Current state only, under 80 lines. **No answers in this file:** the owner reads it and plays the app.

**Now:** the app is a building with a network in it, in place of the tickets it had before (D73). Two rooms, a rack, and every cable between them. Computers, the switch, the router, the firewall and the servers can all be opened and used. Packets can be watched on their way. One thing can be broken at a time, from six kinds, and found by hand. It's for a desktop browser on the owner's Mac, and it isn't hosted (D74).

**Next:** the owner tries it and says what's missing, in `docs/feedback.md` or in their own words.

## Notes for the next session

- `docs/architecture.md` says where everything is, and how to add a fault, a command or a device.
- The rule that matters most is Fixed 2 in `CLAUDE.md`: nothing says what to do next. The first version kept drifting back to that. So did two rounds of fixes to it.
- A new `Net` field shows up everywhere by itself, if it's read in `flow.ts` and not in a screen.
- Browser tests put a known fault in with `open(page, id)`, through what the app saves. They run in light and dark, at 1440 wide.
- `npm run e2e` reuses a preview that's already running on port 4317. Stop one left over from another branch first.
- Cisco's own pages often don't open from a build machine. Real output is in `networktocode/ntc-templates` on GitHub, under `tests/cisco_ios`. For Microsoft's, the source is in `MicrosoftDocs/windowsserverdocs`, `SupportArticles-docs` and `win32`.
- The first version is in git at `87b6937`, and its briefs are in `docs/archive/`.

## Could come next

In no order, and none of it promised:

- More than one thing broken at once
- Wi-Fi: an access point, and what goes wrong with one
- A second switch, and a loop
- Building it: an empty rack, and the cables in a box
- What the first version covered besides networking: accounts, certificates, storage, a classroom's screen and sound

## Questions for the owner

- **Now:** please use it for a few days, and write anything that bothers you in `docs/feedback.md`, however roughly.
- **Any time:** is there equipment at work that this should look like? A switch of another make, a firewall with a name, a different rack. The drawings and the command line can follow it.
- **Any time:** `docs/archive/` holds the old ticket briefs. Say the word and it goes. It stays in git either way.
