---
name: next-session
description: Runs one build session, starting with what's waiting in docs/feedback.md, checks the result and hands off with a pull request. Use only when the owner asks to start, resume or continue a build session, not for one-off questions or small fixes.
argument-hint: [what to work on]
---

Run one build session, start to finish.

Asked for: $ARGUMENTS

If that's blank, take what's under New in `docs/feedback.md`, most important first. If that's empty too, say so, offer two or three things from “Could come next” in `docs/progress.md`, and stop.

## 1. Get your bearings

- Read `docs/feedback.md`, and the parts of the docs this touches.
- Check the branch and the working tree. If there are changes you didn't make, stop and ask.
- Run `npm run check`. If it's already failing, fix that first and note it.

## 2. Say what you'll do

Ten lines at most: what you'll build, the calls you're making and why, and what you're leaving out. Then start. Don't wait for approval, unless it touches the Fixed list in `CLAUDE.md`.

## 3. Build

- Small commits that each leave the app working. Tests with the code.
- When you make a call a later session would trip over, add it to `docs/decisions.md` then, not at the end.

## 4. Check

- `npm run check` and `npm run e2e`.
- Screenshots at 1440 wide, light and dark. Look at them.
- The `fact-checker` agent on technical content, and the `playtester` agent on anything they can use. Fix what they find, or log why not.

## 5. Hand off

- **`docs/progress.md`:** what's true now, and notes for the next session. Replace old notes, don't pile them up.
- **`docs/feedback.md`:** move what you dealt with to Done.
- **Pull request:** push the branch and open one, with what's new, how to try it, the calls you made and any questions. Don't merge it yourself.
- Tell the owner the same thing in a few lines, then stop.

**No answers** in branch names, commits, the pull request, the progress file or your messages. The owner plays this.
