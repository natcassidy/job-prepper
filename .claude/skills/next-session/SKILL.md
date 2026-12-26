---
name: next-session
description: Runs one build session from its brief in docs/sessions, checks the result and hands off with a pull request. Use only when the owner asks to start, resume or continue a build session, not for one-off questions or small fixes.
argument-hint: [session-number]
---

Run one build session, start to finish.

Session asked for: $ARGUMENTS

If that's blank, resume the session marked In progress in `docs/progress.md`. If there isn't one, take the first that's Not started. If every session is done, say so, name the questions still open for the owner in that file, and stop.

## 1. Get your bearings

- Read `docs/feedback.md`, then the brief, then the parts of the docs the brief names. Not everything.
- Check the branch and the working tree. If there are changes you didn't make, stop and ask.
- If the last session's pull request is still open, branch from its branch and say so in yours.
- If the app exists, run `npm run check`. If it's already failing, fix that first and note it.

## 2. Say what you'll do

Ten lines at most: what you'll build, the calls you're making and why, and what you're leaving out. Then start. Don't wait for approval, unless it touches the Fixed list in `CLAUDE.md`.

## 3. Build

- Work on `session/NN-short-name`.
- Make small commits that each leave the app working. Write tests with the code.
- Mark the session In progress in `docs/progress.md` with your first commit.
- When you make a call a later session would trip over, add it to `docs/decisions.md` then, not at the end.

## 4. Check

- Take the "Done when" list one item at a time. Confirm each by doing it, not by remembering it.
- Run `npm run check` and `npm run e2e`.
- Take screenshots at 1280 and 390 wide, light and dark, and look at them.
- Run the agents the brief names. Fix what they find, or log why not.

## 5. Hand off

- **`docs/progress.md`:** status, date, and notes for the next session. Replace old notes, don't pile them up.
- **`docs/feedback.md`:** move what you dealt with to Done.
- **Pull request:** push the branch and open one. If you can't open it from here, push and give the owner the link. Don't merge it yourself.
- **In the pull request:** what's new, how to try it in three steps, the calls you made, what you left out, and any questions, Fixed ones first.
- Tell the owner the same thing in a few lines, then stop. One session per run.

**No answers** in branch names, commits, the pull request, the progress file or your messages. The owner plays these tickets.

## If you're running out of room

Finish the piece you're on and get it passing. Leave the session In progress with exact notes on what's done and what's next, and hand off as above. A clean stop is worth more than a rushed finish.
