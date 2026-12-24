# Session 4: Hints and typing

**Goal:** the first ticket works in all three rounds, and typing feels forgiving.

**Read:** `docs/product.md` (Three rounds, Help inside a run), `docs/architecture.md` (Commands, Engine rules), `docs/design.md` (Console, Hint, Moments).

## Build

- With hints: free choice, explanations on request, and the three-level hint
- On your own: the console as the main tool, with a machine picker, history, completion and `help`
- "Ask why" with its written answer, and "Copy for Claude"
- The end-of-run review: what you did, which checks decided it, and where you went the long way round
- "Show me", for someone who wants to stop and see the rest

## Your calls

- How far completion goes before it starts giving answers away
- How the review is drawn. A line of what happened, with the deciding moments marked, is one idea
- Hint wording. Most can be worked out from the cause's `path`. Write one by hand where the automatic one reads badly

## Watch for

- PowerShell ignores case, accepts shortened parameter names, and has aliases such as `tnc`. People paste commands with odd spacing and curly quotes
- On a phone, turn off automatic capitals and corrections in the console
- "Copy for Claude" must never include the cause, or anything the learner hasn't found yet
- A typed fix before the cause is named is held, not refused

## Done when

- [ ] All three causes can be played in their own rounds, start to finish
- [ ] A table of typed variations all work: different case, shortened names, aliases, extra spaces, curly quotes
- [ ] An equivalent command we didn't plan for still teaches the right fact, with a test that shows it
- [ ] An unknown command shows PowerShell's error and one helpful line
- [ ] Using a hint in the last round ends in "Done with help"
- [ ] The `playtester` agent played rounds two and three

**If it's too big:** move the review to session 8 and show a plain list of actions for now.
