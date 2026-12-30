# Decisions

What was decided and why, so later sessions don't reopen it by accident or repeat a mistake. Newest at the bottom.

**Add an entry when** you change a default, change the plan, or make a choice a later session would trip over. Small choices don't need one. Keep answers out of it: say "one of the switch faults" and put the details in `src/net/faults.ts`.

**D1 to D72 are about the first version, which was made of tickets.** D73 replaced it. They're kept because some of the reasons still hold, and they bind nobody.

```
## D12. Short title
Session 5. Changes a default.
**Decided:** what you're doing.
**Because:** the reason, in a sentence or two.
**Instead of:** what you turned down.
**To undo:** what it would take.
```

---

## D1. One chain, one screen, for servers and classrooms
Planning.
**Decided:** the chain of steps is the main interface for every ticket.
**Because:** a beginner facing an empty console doesn't know what to type, but can always pick a labelled step and test it. Following a signal from one end to the other is also how both trades really work.
**Instead of:** a separate console for each tool. That tests people without teaching them.
**To undo:** Fixed. Ask the owner.

## D2. Help fades over three rounds
Planning.
**Decided:** Guided, then With hints, then On your own, with a different cause each time.
**Because:** in one study, beginners tracing electrical faults did better when they saw a solved example before a problem, but not when it came after ([van Gog, Kester and Paas, 2011](https://search.worldcat.org/oclc/5902249537)). In another, staff at a financial services company did best when help faded gradually, most of all on delayed tests ([Kissane and others, 2008](https://ro.uow.edu.au/era/622)). Both are single studies in other fields, so the owner's experience should outrank them.
**Instead of:** starting with a challenge.
**To undo:** Fixed. Ask the owner.
**Since then:** the owner asked for the first round not to point at anything (D68). The order and the causes are the same.

## D3. Clicking and typing share one path
Planning. Default.
**Decided:** a check button holds a command, and runs it through the same interpreter as the console.
**Because:** round one teaches the exact commands round three asks for, and the two can't drift apart.
**Instead of:** scripted output attached to each button.
**To undo:** hard once tickets exist.

## D4. The ticket format was tested first
Planning. Default.
**Decided:** start from the tested shape, now `src/engine/contract.ts`.
**Because:** a server ticket and a classroom ticket were both written in it and played through by a throwaway engine, three causes each. All six runs passed, 227 checks in all, and six planted mistakes were caught.
**Instead of:** letting the format grow ticket by ticket, which would mean rewriting early tickets.
**To undo:** change it freely until Session 5. After that, a change means updating every ticket.

## D5. The class clock moves with actions, not time
Planning. Default.
**Decided:** each action in a classroom ticket costs story minutes. Thinking and reading are free.
**Because:** the lesson is to try cheap checks first. A real countdown would teach rushing, and would punish slow readers.
**Instead of:** a live timer.
**To undo:** easy.

## D6. "Ask why" has no live AI
Planning. Changes the earlier plan.
**Decided:** every check has a written reason. A "Copy for Claude" button copies the situation and the learner's question, to paste into Claude.
**Because:** the app is a public static site. A live call would need a key, and a key in a public site can be stolen and run up a bill.
**Instead of:** calling an AI service from the page.
**To undo:** possible later with a key that stays on the owner's computer. Ask the owner, since it costs money.

## D7. Answers stay out of sight
Planning.
**Decided:** ids, addresses, commit messages, pull requests and progress notes never name a cause.
**Because:** the owner reads those, and also plays the tickets.
**To undo:** Fixed. Ask the owner.

## D8. Ticket 6 changed from the first plan
Planning.
**Decided:** the ticket about a classroom PC was redesigned around symptoms that are certain.
**Because:** the popular explanation for one of its faults doesn't match Microsoft's own notes. Details are in the ticket's file.
**To undo:** only with a primary source, or a test on real machines.

## D9. Atkinson Hyperlegible for all text
Planning. Default.
**Decided:** the Next and Mono versions, hosted with the app.
**Because:** they were designed so that similar characters look different, which matters when reading `l`, `1`, `I`, `0` and `O` in server names.
**Instead of:** a system font.
**To undo:** easy. It's two tokens.

## D10. Biome for lint and format
Session 1. Your call in the brief.
**Decided:** one tool, Biome, for both. It also stops `engine/`, `world/` and `tickets/` from importing React or `ui/`. That rule was tested with a planted mistake.
**Because:** it's one dependency with one settings file, and it doesn't need to keep step with TypeScript's version.
**Instead of:** ESLint and Prettier with their plugins.
**To undo:** easy. It leaves Markdown and `docs/` alone.

## D11. No Start button until there's something to start
Session 1. Changes a default, for now.
**Decided:** Today says the first ticket is still being built. Session 3 replaces that line with Start.
**Because:** a button that leads nowhere is worse than none.
**Instead of:** a Start button that opens an empty page.
**To undo:** session 3 does.

## D12. Today explains the idea with a lamp
Session 1.
**Decided:** a first visit shows a small example chain about a lamp that won't light, drawn by `src/ui/parts/Chain.tsx`. Session 3 should build on that part for real tickets.
**Because:** the picture explains a ticket faster than words, and an everyday example can't give anything away.
**Instead of:** a preview of a real ticket.
**To undo:** easy.

## D13. Browser tests use the built app and plant their own faults
Session 1.
**Decided:** `npm run e2e` builds the app and serves it from `/job-prepper/`, as GitHub Pages would. To test the error screen, a test swaps one sentence in the built script for an error. Every browser test also fails if the page logs an error or contacts another site.
**Because:** it tests what would ship, and the app carries no code that exists only for tests.
**Instead of:** testing the development server, or a hidden address that crashes on purpose.
**To undo:** easy. If the planted sentence is reworded, the test says the fault wasn't planted.

## D14. A run is one log, and every entry holds its reply
Session 2. Your call in the brief.
**Decided:** `play(ticket, run, event)` returns the next run. Everything the learner did sits in one list, each with what came back. Notes, asked questions and the state of each goal are read from it.
**Because:** the screen, the end-of-run review and a reload all need the same history, and one list can't disagree with itself.
**Instead of:** separate lists for questions, actions and hints.
**To undo:** hard once runs are saved. Session 3 saves them.

## D15. Changes to the ticket format
Session 2. Changes a default.
**Decided:** a ticket has a `number` for its place in the list. A cause has the caller's `thanks`, and `notYet` for when a fix is right but isn't enough. Each `notThese` reason lists the notes that back it up. A browser window is its own kind of output. A DNS name can have more than one address.
**Because:** the walkthrough check can now prove that every wrong answer is ruled out by something on screen, which the quality bar asks for.
**Instead of:** trusting the text.
**To undo:** easy until session 5.

## D16. Three notes at most as proof
Session 2.
**Decided:** naming a cause takes one to three notes. With none, or more than three, the app asks again and says nothing about whether the cause is right.
**Because:** ticking everything would always include the right evidence, so it would teach nothing.
**Instead of:** any number.
**To undo:** easy. It's `mostProof` in `src/engine/run.ts`.

## D17. One unfinished run per ticket
Session 3. Changes a default.
**Decided:** `current` in the saved data holds an unfinished run for each ticket, not one run for the whole app.
**Because:** starting a second ticket would otherwise throw away the first, and session 13 needs three at once.
**Instead of:** a single unfinished run.
**To undo:** hard, now that it's saved.

## D18. What came back is above, what you can do is below
Session 3. Changes a default. The sketch has it the other way round.
**Decided:** in Check, the last result sits under the step's title, then its explanation, then the checks, then Working or Broken.
**Because:** it's the order things are read and done in, by eye, by keyboard and by screen reader. On a phone the next button is where the reading ends. It's also how a console works, which the On your own round needs.
**Instead of:** checks above their output.
**To undo:** easy.

## D19. Guided highlights the real control
Session 3. Your call in the brief.
**Decided:** a line starting “Next:” gives the reason, and the control itself takes the main button's colour. There's a “Go to” button only when the control is somewhere else on the screen. It never picks the cause or the evidence.
**Because:** one button that always does the next thing can be pressed without reading. Finding the control among the others is the practice.
**Instead of:** pop-ups pointing at the screen, or a Next button.
**To undo:** easy.
**Since then:** only after “Show me the rest”. See D68.

## D20. A ticket that changes under an unfinished run
Session 3.
**Decided:** if a saved run names something the ticket no longer has, the app says so and offers to start it again. Finished runs and write-ups are kept.
**Because:** an update never loses finished progress, but half a run of a ticket that no longer exists can't be carried on.
**Instead of:** crashing, or guessing.
**To undo:** easy. The rule is `fits` in `src/engine/run.ts`. Changing wording is always safe. Renaming ids isn't.

## D21. Thin evidence says what's still in doubt
Session 3, after the first playtest. Changes a default.
**Decided:** each cause lists every set of notes that settles it, and a doubt for each note that counts. Choosing too little gets that doubt back as a question, with a check that would answer it.
**Because:** the playtester had the right cause and good notes, was turned down, and started guessing which notes the app wanted. The question teaches. The guessing didn't.
**Instead of:** one exact set, or a general "not enough yet".
**To undo:** easy. The walkthrough check insists on a doubt for each note.

## D22. The guide says what to do, then why
Session 3, after the first playtest.
**Decided:** the “Next:” line starts with the action and then gives the reason. When the next thing is on another part of the screen, the line comes after the reply, so it's the last thing read.
**Because:** the reason came first, and the playtester acted on the reason.
**Instead of:** the reason alone.
**To undo:** easy.

## D23. Hints come from the next useful move
Session 4. Your call in the brief.
**Decided:** each press of Hint goes one level further on the same move: a nudge, something narrower, then the exact thing to do. Once a learner's notes prove a cause, the hint is to name it, however they got there. “Show me the rest” turns the run into a guided one from that point.
**Because:** the engine already knows the next move, so most hints need no extra writing and can't go out of date.
**Instead of:** hand-written hints for every check in every round.
**To undo:** easy.

## D24. What the console will and won't do
Session 4.
**Decided:** it says when a real command is missing, instead of calling it unknown. Tab finishes commands, parameters and paths, but never a name, an address or a service. Its own remarks sit under the line they belong to and stay there. A mistyped name says so and adds no note. The prompt names the computer, the way a remote PowerShell session does.
**Because:** calling a real command unknown would teach something false, and completing an address would give away what to look for. The second playtester lost remarks that disappeared, collected a false note from a typing slip, and typed on the wrong computer.
**Instead of:** a fuller imitation of PowerShell.
**To undo:** easy.

## D25. On your own explains nothing until the end
Session 4.
**Decided:** results aren't highlighted or explained, and there's no “Ask why”. New notes are still listed. The explanations come in the review, beside what the learner did.
**Because:** a highlight says which part matters, and working that out is the skill in this round.
**Instead of:** the same output as the other rounds.
**To undo:** easy.

## D26. A typed change waits for a cause
Session 4. The rule was already in the plan. This is how it looks.
**Decided:** a command that would change something is held, and the reply asks what's wrong first. Once the cause is named, Fix offers to run it. The fix cards are still there in this round, with their buttons.
**Because:** the held command was often right, so making someone type it again would feel like a punishment. The cards show the risk of each change and how to undo it, which a console doesn't.
**Instead of:** refusing it, or hiding the cards.
**To undo:** easy.

## D27. Every fix is seen on a second computer
Session 4, after the second playtest. Changes the first ticket.
**Decided:** the ticket's second check runs on a computer that shares whatever is broken. If one is fixed and the other isn't, the ticket stays open.
**Because:** it used to be a laptop that had never failed in some rounds, so it proved nothing. Both the playtester and the fact-checker said so.
**Instead of:** saying in the write-up that other computers need the change too.
**To undo:** easy.

## D28. The last new fault can be guessed
Session 4. A known limit.
**Decided:** leave it, and add another wrong answer to the first ticket's list. After the three rounds, any of the faults can come back, and the app says so.
**Because:** each round has a cause of its own, so by the third a careful player has crossed two off. The evidence step still makes them prove it.
**Instead of:** more causes per ticket, which would be a lot of writing for one guess.
**To undo:** easy.

## D29. Classroom tickets have a clock, and costs belong to the room
Session 5. Changes the ticket format, at the last cheap moment.
**Decided:** a ticket can have a `clock`: how long there is, what counts as the class going, and which checks might get it going. How long something takes is set once, by the thing itself in `src/world/things/`. The fields for this on checks, fixes and causes are gone.
**Because:** in the last round there are no check buttons, so the cost has to belong to the action. Setting it in one place means a ticket can't disagree with the room, and tickets 11 and 12 get the costs for free.
**Instead of:** minutes on every check and fix.
**To undo:** hard after session 12.

## D30. Getting the class going means trying something and putting it back
Session 5.
**Decided:** the same two ways are offered in every round. Each is a check: do it, see what shows, and leave the room as it was. The class can start as soon as anything shows, and the clock stops for good. In the story, the class keeps that picture between checks.
**Because:** the class has to come first, and a changed room would spoil the evidence for the cause. Offering the same two ways every time gives nothing away. Swapping one thing and swapping it back is also how a careful person tests a part.
**Instead of:** leaving the change in place, or a workaround written for each cause.
**To undo:** easy.

## D31. The room is buttons first and a drawing second
Session 5. Your call in the brief.
**Decided:** a flat drawing of the front of the room. Every part is an ordinary button with its name and what's known about it, joined by lines. Nothing is dragged: a cable is moved with a button that says where to. A caption tells a screen reader how the parts connect and what each one shows.
**Because:** it has to work by keyboard, by voice and on a phone, and the names are what the learner needs at work.
**Instead of:** a realistic picture with places to click.
**To undo:** easy. The drawing is in `src/ui/ticket/Room.tsx`.

## D32. A part says “Not looked at” until someone looks
Session 5.
**Decided:** the drawing shows only what anyone could see from the door. The rest appears once the learner has looked.
**Because:** otherwise the drawing would give away the answer, and looking would be pointless.
**Instead of:** drawing the true state of everything.
**To undo:** easy.

## D33. Today offers the ticket last played, and lists the others
Session 5. Session 7 replaces it.
**Decided:** Today offers the next round of the ticket last played until its three rounds are done, then the first ticket with rounds left. Under that is a plain list of the others.
**Because:** there are two now, and both have to be reachable.
**Instead of:** building the schedule early.
**To undo:** easy.

## D34. What the first classroom playtest changed
Session 5. A blind playtest of all three rounds, and a fact-check.
**Decided:** each result says what it took and how long is left, because the clock may have scrolled away. Looking at a part and changing it are two separate groups of buttons. Doing something in the room says what's on the big screen straight after. A change held back earlier is offered last, and only if it isn't one of the cards. The projector's own sockets are HDMI and VGA, so they can't be mixed up with buttons 1 and 2. What a check proves is worded no more strongly than the evidence.
**Because:** the playtester ran out of time without seeing it, found the same change offered twice, and was turned away with sound proof. The fact-checker found eight explanations that claimed too much.
**Kept:** checks cost nothing once the class is going. That's the reward for getting it going first.
**To undo:** easy.

## D35. A certificate is shown beside what it's compared with
Session 6. Your call in the brief.
**Decided:** the certificate view has two columns, the certificate and this laptop, with one row for each thing to compare. It borrows the words on the left from Windows' own window, and Windows' warning where there is one.
**Because:** the real window shows one side only. The skill is comparing it with what this computer knows, so the view puts the two next to each other and leaves the comparing to the learner.
**Instead of:** a copy of the Windows window, or a tick or a cross on each row, which would do the thinking for them.
**To undo:** easy. It's in `src/ui/ticket/Output.tsx`.

## D36. The lab about the VPN leaves out the VPN
Session 6. The brief offers this as a fallback.
**Decided:** its lab uses a web server on one virtual machine.
**Because:** setting up a VPN server, a second network and a client takes far longer than one sitting, and the lesson doesn't need it. What the learner sees instead comes back in ticket 7.
**Instead of:** Routing and Remote Access with SSTP.
**To undo:** easy. Someone who has run the longer one can write it up.

## D37. Labs come after the third round, on a page of their own
Session 6.
**Decided:** Today lists a ticket's lab once all three rounds are done. Opening it sooner gives a warning and a choice.
**Because:** a lab shows every fault, so it would spoil the rounds still to come. And it's read in another window, or on a phone beside the machine, so it needs its own address.
**Instead of:** showing it at the end of each run.
**To undo:** easy.

## D38. Every lab says it hasn't been run
Session 6. Asked for in the brief.
**Decided:** each lab carries `tried: false`, and the page says so in plain words near the top. Only a person who has done it from start to finish on a real machine changes that.
**Because:** nothing in the build sessions can run Windows Server. Someone following steps on a real machine should know how far to trust them.
**To undo:** set it to true, one lab at a time.

## D39. What the VPN ticket's playtest changed
Session 6. A blind playtest of all three rounds and the lab, and a fact-check.
**Decided, for every ticket:** when proof isn't complete, the app follows the notes the learner picked and asks for what goes with them. Hints then help with the proof, not the cause they already have. Typing the opposite of a change undoes it. Notes found after a change sit under their own heading, because they can say the opposite of earlier ones.
**Decided, for this one:** each round has its own date, about a month apart, so the caller's story holds together from one to the next. The certificate view and the text go in the same order.
**Because:** the playtester was turned away with sound proof, and then couldn't close a ticket that was fixed.
**Kept:** opening something with the mouse is still offered beside the console, as it would be at work. The notes still say what a result means. The names of all the causes and fixes are on show from the Guided round, so the third round can be half guessed (D28).
**To undo:** easy.

## D40. The review intervals stay, and an early review doesn't stretch them
Session 7. Your call in the brief.
**Decided:** 1 day, 2 days, then reviews after 7, 21 and 60 days, as planned. A review done before its day starts the same wait again. One that needed help sends the ticket back to 2 days, and the reviews begin again from 7.
**Because:** played out over four months at one run a day, nothing comes back more than four days late, even with twelve tickets and help needed one time in four. A test plays that out. Without the early rule, someone could play a ticket three days in a row and not see it again for two months.
**Instead of:** a formula that adapts to each person. There are too few runs to learn from.
**To undo:** easy. The numbers are at the top of `src/progress/schedule.ts`, and nothing about the schedule is saved.

## D41. Every ticket has a second opening
Session 7. Adds a field to the contract.
**Decided:** `again` holds the caller's opening words for a review. They have to fit all three causes, and a test checks that they're the same for each.
**Because:** a review used to open with the words of the round that had that fault, so anyone who remembered them knew the answer before asking anything.
**Instead of:** mixing up the three openings, which would sometimes say something that isn't true.
**To undo:** easy, but the clue comes back.

## D42. Callers and write-ups aren't listed as skills
Session 7. Changes the list in `docs/product.md`.
**Decided:** the Notebook lists skills that a ticket practises on purpose. Working with callers and writing up are in every ticket, so it says that in a sentence instead.
**Because:** a skill has the lowest status of its tickets. These two would only ever have copied the weakest ticket, whatever it was about.
**Instead of:** two lines that say nothing.
**To undo:** easy. The list is in `src/engine/skills.ts`.

## D43. The Notebook shows only what has come up
Session 7.
**Decided:** commands, terms and the tickets behind a skill appear once the learner has met them. “Not covered yet” includes any skill no ticket practises so far, and says plainly to learn it somewhere else.
**Because:** a full list of commands and terms would hint at tickets not yet played. A gap named in one plain sentence is useful, and a long list of empty circles would only be discouraging.
**Instead of:** showing everything greyed out.
**To undo:** easy.

## D44. A finished run remembers the commands used in it
Session 7. Saved data is now version 2.
**Decided:** the lines that were run are kept with the result. For runs from before this, the Notebook uses the worked example of that round.
**Because:** “where did I use that?” is the question the Notebook should answer, and the log is thrown away when a run finishes.
**Instead of:** keeping whole logs, which would grow without end.
**To undo:** easy. An older app can't read the new data, but this one reads both.

## D45. An unfinished run is played again when its ticket changes
Session 7. Replaces part of D20.
**Decided:** when a run no longer fits its ticket, the app plays its log again on today's ticket, and carries on from there. If that can't be done, it says that the ticket has been rewritten and starts it over.
**Because:** a run left unfinished in session 3 loaded, looked fine, and then crashed at the very last check. The world had grown since then. A run is lost progress too.
**Instead of:** a migration for every ticket that changes, which someone would forget.
**To undo:** easy.

## D46. Hosting is one switch, and it's off
Session 8. Asked for in the brief.
**Decided:** a workflow builds, checks and publishes the app after every merge, but only if GitHub Pages is on. The owner turns it on in the repo's settings. The steps are in `docs/architecture.md`.
**Because:** nothing goes live without the owner's yes, and turning it on shouldn't need another session.
**Instead of:** leaving the workflow out, or having it switch Pages on by itself.
**To undo:** easy. Delete `.github/workflows/publish.yml`.
**Not tested:** the publishing half can't run until Pages is on, so its first run will also be its first test.

## D47. No service worker
Session 8. Your call in the brief.
**Decided:** the app works offline once it has loaded, because everything it needs comes with the first page. It isn't saved for opening offline the next day. A test plays with the network cut off, and another fails if the first page grows past 300 kB.
**Because:** a service worker is a second copy of the app that has to be kept up to date. When that goes wrong, someone is stuck on an old version, and that's harder to fix than being offline is to live with.
**Instead of:** an installable app.
**To undo:** easy to add once it's hosted and someone wants it.

## D48. What nine playtests changed
Session 8. Three blind playtests, one for each ticket, all three rounds each, on a laptop and a phone, with and without a mouse. All nine rounds were finished.
**Decided:**
- A wrong cause used to be answered with the fact that rules it out, even one the learner had never looked up. Two guesses could solve a ticket. Now a guess is called a guess, with a check to try, and the review counts wrong causes.
- Outside the Guided round, nothing said that the steps could be opened, or what to do after marking one. The first screen says so now, and a step marked Working offers the one after it.
- When a change goes in and the ticket still fails, the With hints round says why. On your own, that waits for the review.
- Mistyped commands no longer count as checks or go in the Notebook. One that ends in an error still does when the error is the answer.
- Write-ups are headed by the cause, because three with the same title looked alike.
- The Notebook collects the terms that were in the notes and the model answer. It used to miss most of a classroom ticket's.
- After a ticket has been closed, Today says that's enough, instead of “Ready for a new one” over a big button.
- About thirty sentences that nobody would say out loud.
**Removed:** “Ask why” in the Guided round. All three testers said it repeated the line above it word for word. The question for Claude stays.
**Left, and why:**
- The list of causes is the same in each round, so by the third it can be half guessed. A longer list would help a little and be harder to read. The mixed shift in session 13 is the real answer.
- One tester thought that notes should compare less for the learner in the last round. The notes are what makes a proof possible, so they stay as they are.
- Notes can be pressed to see where they came from, and they don't look it. Underlining them all was worse.
**To undo:** easy, one at a time.

## D49. The four screen sizes and colours are tested side by side
Session 8.
**Decided:** the browser tests run as four jobs in GitHub, one each for wide and narrow, light and dark.
**Because:** they took over four minutes in one job, and each new ticket adds more.
**To undo:** easy. It's the matrix in `.github/workflows/check.yml`.

## D50. Ticket 7's chain changed
Session 9. The brief leaves the chain open once the facts are settled.
**Decided:** its five steps are now: get to the server, come from someone trusted, have nothing missing in between, have the right name, be in date. The first is new. Which certificate the site uses is looked up under the dates, and isn't a step of its own.
**Because:** a warning about a certificate can only come after the browser has reached the server, and beginners often take it for a network fault. The other four are the browser's own tests, in the order it reports them, so a code also says that the steps before it passed. They had another order until a playtester was told one thing by the picture and another by the text.
**Instead of:** the brief's chain, which started at the name and ended at the site's settings.
**To undo:** a morning's work.

## D51. What the checks of ticket 4 changed everywhere
Session 9. One fact-check and one blind playtest of all three rounds. All three were finished.
**Decided:**
- Two checks add up to a note only when nothing was changed between them. Before, a failure from before the fix and a pass from after it could be put together into something that wasn't true. The walkthrough check now also reads every check again once a ticket is solved.
- The review and “What proved it” mark only the notes that settled the cause. Other notes that were picked are listed as fitting without proving it.
- The Guided round says so when a step can't be settled yet, instead of saying that everything before it works.
- The tick on a check that has been run is grey. Green means working, and a test that has been run may well have failed.
- Long lines in a list, such as a log's, wrap under where they start. On a phone they used to run off to the side.
- Facts can now name what matters in more than one kind of output, so a test that shows two things teaches both.
**Left:** the tester could half guess the last round from the list of causes in the first two. That's D48 again, and the mixed shift is still the answer.
**To undo:** easy, one at a time.

## D52. What the playtest of ticket 7 changed everywhere
Session 9. One blind playtest of all three rounds. All three were finished.
**Decided:**
- A line that prints nothing, such as a path the console doesn't have, isn't counted as a check in the review.
- `help` and a command's name also lists the places that command can look, and Tab finishes the name.
- Lists that start further in, such as those from `netsh`, wrap on a phone like the others.
**Because:** the tester lost count of checks to paths they were guessing at, and nothing on screen said which ones exist.
**Not changed:** each result still replaces the last one on the page, and reloading forgets what was picked under “Name the cause” until it's sent.
**To undo:** each is a few lines.

## D53. Ticket 6's third round and its chain changed
Session 10.
**Decided:** the third round has a different cause from the one in the first brief, and the step that went with the old one is gone from the chain. The ticket's brief says which, and why. That's a spoiler.
**Because:** checked against Microsoft's documentation, the fault would have gone away by itself.
**To undo:** a day's work, and it would teach something that isn't true.

## D54. A ticket's steps can be places instead of a sequence
Session 10. For ticket 5.
**Decided:** a ticket with `places: true` has steps that can be looked at in any order. The line above the chain says so, and the Guided round goes where the last note points.
**Because:** some faults have no first link. The guidance used to say “the steps before it have to work first”, which wasn't true there.
**Instead of:** forcing an order on it, or a second kind of screen. The chain is still the interface.
**To undo:** easy. It only changes wording.

## D55. What the checks of tickets 5 and 6 changed everywhere
Session 10. One fact-check and one blind playtest each. Both testers finished all three rounds and named every cause.
**Decided:**
- The chain doesn't turn green while a change that can't stay is in place, or when something seen since the last change shows a step broken.
- A step that was checked, without that settling it, says “Looked at” instead of “Not checked”.
- “Put it right” shows no result until something has been changed. An old one read as if it had just come in.
- A change that did nothing, such as a command that failed, says so instead of “In place”.
- Typing the first half of a two-part fix gets an answer: the hint and the review say what's still to do. Typed fixes that fall short are explained in the review like the others.
- Notes found since the *last* change are listed apart. It used to be the first change, so two that disagree could end up side by side.
- Long sentences in a console wrap. On a phone, an error used to open on an empty black box.
- `/` goes from the computer menu to the console.
**Left, and why:**
- The list of causes gives away something about the next round. That's D48 again.
- The Hint button counts as help without asking first. It says so beside it.
- Each result still replaces the last one.
**To undo:** easy, one at a time.

## D56. Sessions 10 to 13 are built in one go
2026-12-26. The owner asked for the rest, and for the pull requests to be merged.
**Decided:** one pull request for each session, merged once its checks are green. Everything else in the hand-off stays the same.
**Instead of:** stopping after each session, and leaving the merging to the owner.
**To undo:** nothing to undo. The next session goes back to the usual way.

## D57. Tickets are fetched when they're needed
Session 11.
**Decided:** the first page carries a card for each ticket: its title, caller, rounds and skills. The ticket itself is fetched when it's opened, and the rest follow in the background once the page is still. `npm run cards` writes the cards to `src/tickets/shared/cards.json`, and a test fails when they're out of date.
**Because:** ten tickets put the first page over the 300 kB it may weigh. Its code went from 237 kB to 155 kB.
**Instead of:** raising the limit. The cards are in git, and not made during the build, so that the tests, the build and the editor all read the same thing.
**To undo:** easy. `src/tickets/shared/all.ts` still has every ticket at once, for the tests.

## D58. What tickets 8 to 10 needed from the world
Session 11. No causes here.
**Decided:**
- Ticket 9 has a new title. The first one wasn't true in every round, and answered the first question.
- The nightly backup is a script that copies to dated folders, and not Windows Server Backup. What that prints couldn't be checked.
- Ticket 8's steps stand in the order Windows does them, which isn't the brief's. All its rounds are on one morning.
- Sizes, dates and limits have a view of their own, with bars, so a pattern is easy to see. Lists in the console can be sorted, and cut to the first or the last few.
- `help` lists only places every computer has, and a machine without a console, such as a storage box, isn't in the console's list.
- Tickets 9 and 10 aren't linked. Each is easier to come back to by itself.
**To undo:** each on its own.

## D59. What the checks of tickets 8 to 10 changed everywhere
Session 11. One fact-check of all three, and two blind playtests. Both testers finished every round and named every cause. Nearly everything they found was in the Fix stage.
**Decided:**
- Some fixes can't be undone at work. The app still goes back, and says that at work there'd be no way back.
- A fix that did nothing, or that something else got in the way of, can be done again.
- A ticket doesn't close while a repair is half done, or while a change that did harm this time is still in place. Before, only a fix that's always harmful stopped it.
- A fix can be followed by another before there's anything to see. The guide goes on to that one, instead of sending the learner to check.
- A step can fail only because another one is broken. Marking that one gets its own answer, not “your notes don't say so”.
- The review judges a fix by how things stood at that moment, and not by how they ended.
- Tab offers the few values that some options take, such as the names of the logs.
**Changed in a test:** `run.test.ts` now expects the place of a harmful change in the log, where it used to expect the fix's name. Something typed can do harm too, and has no name.
**Left, and why:**
- Every round shows the same causes and fixes, so the last one can be reached by crossing off. That's D48 again.
- Two notes that say opposite things can stand side by side, when one is from before a change. They're listed apart (D55).
- Wide tables in the console scroll sideways on a phone, as in a real one.
**To undo:** easy, one at a time.

## D60. How a room sounds without a sound
Session 12. No causes here.
**Decided:**
- Nothing is ever played. Meters say in words whether they move, and people say what they hear. So the tickets are the same for someone who can't hear.
- One function works out who hears what. The meters, the drawing and the people all ask it, so they can't disagree.
- Room 12 has a second drawing, for sound. The first one, with the projector, is as it was.
- The mixer has two rows of knobs, TO SPEAKERS and TO LAPTOP, in plain words. The engineers' names for them are in the glossary.
- The call app is nobody's in particular. It has a list of people and one page of sound settings.
- The echo ticket's steps are places to look, and each says what has to be true for there to be no echo. The brief had them follow the sound round, which reads oddly for something that shouldn't be there.
**Instead of:** playing sound as an extra. It would have helped few, and needed recordings.
**To undo:** easy to add sound later, as long as it isn't the only clue.

## D61. What the checks of tickets 11 and 12 changed everywhere
Session 12. One fact-check and one blind playtest of both, and a blind replay of ticket 10, which session 11 had promised. Both testers finished every round and named every cause.
**Decided:**
- Naming the cause settles the chain: only its own step stays broken. A step that was marked broken by mistake goes by what the notes say.
- When two changes set the same control, the first says “Replaced by a later change”. Both used to say “In place”. That label is now “Done” everywhere, because “in place” sounded like “back where it belongs”.
- Undoing a change says when a later one was made from it and went with it. It used to say that the other was still there.
- Closing too early names the checks that are left. If they passed before the last change, it says to look again.
- After a change, the drawing of the sound waits until someone has asked the students. It used to give the answer first.
- A step can count as looked at because of something typed, and not only because of its own checks.
- After a step is marked, the next move is read out to someone who can't see it appear.
- A name with a space in it and no quotes gets an answer about the quotes. It's the slip that everybody makes.
- “Listening” has a definition for programs. It no longer opens on a microphone.
- Help about one command wraps.
**Changed in a test:** `room.spec.ts` expects the new words for closing too early. The two sound tests of the browser follow sentences that were reworded.
**Left, and why:**
- The last round can be guessed by crossing off. That's D48 again, and the mixed shift is the answer to it.
- The broken step stays red while a class is running on a stopgap. It *is* still broken.
- The drawing says “Not looked at” about a part that somebody has only talked about.
**To undo:** easy, one at a time.

## D62. How the mixed shift works
Session 13.
**Decided:**
- A shift opens once there are three finished tickets from three callers, about three different things. Any three won't do: two calls about one server would be one problem.
- It draws only causes the learner has met. A new one would use up a round that's still to come, and that round is worth more by itself.
- With hints for a ticket that hasn't been through its rounds, On your own for one that has. Only the second kind counts as a review. The next round of a ticket never moves.
- Waiting costs minutes, and nothing else. A check takes one and a change takes two, and a class clock runs while you're elsewhere. Asking is free, because finding out who's worst off is what we want people to do first.
- A caller who has heard nothing for a while tries again, and once more when their time runs out. They say how it's going, never what's wrong.
- Our order is a view, and comes after the learner has written theirs. It weighs how many people were stuck and how soon that mattered. It only speaks up when the difference is clear and at least three minutes went on something less pressing, or when it came too late for somebody.
- Each call is on a day of its own. Moving them all to one date would have meant changing what's on every machine.
**Because:** triage is the skill here. A clock with a penalty would teach hurry, and a mark would teach guessing what we think.
**Instead of:** a score for the order, a countdown, new causes, or a fourth round for every ticket.
**To undo:** easy. The weights are in `pull` in `src/engine/shift.ts`, and the pick is in `src/progress/draw.ts`.

## D63. A shift needs no new version of the saved data
Session 13.
**Decided:** `shift` and `shifts` are optional parts, and the version stays at 2. A saved sample from session 13 is in the tests with the older ones.
**Because:** there's nothing to migrate: older data has no shifts, and reads as before. But a version number that goes up makes an older copy of the app refuse the file, and someone with a hosted copy and a local one could meet that.
**To undo:** not needed. The next change that older data can't do without still bumps the version.

## D64. What the shift's playtest changed
Session 13. The playtester worked two shifts to the end without hints and could defend the order. Most of what went wrong was in the look back.
**Changed in the shift:**
- The look back approved of a shift in which a class started late and somebody missed their time. Now it says who needed it sooner, and marks that moment in the timeline. When the order was fine, it says so and points to leaving a call half done.
- It counts minutes spent elsewhere until the pressing call works, not until it was first opened. The last 15 minutes before somebody needs it never count against turning to them.
- A class about to start comes first in our order, just above something everyone is stuck on. Getting it going takes a few minutes. The two can still go either way.
- “People could work again” counts from the change that did it, not from the last time the learner made sure.
- Callers try again after 7, 9 and 11 minutes and not all at eight, and once more when their time runs out. The queue says how long ago that was. Their words also appear under the result the learner is reading, because the box above the chain can be out of sight.
- The queue shows what a caller said about who's stuck.
- A shift that isn't open yet names the tickets that would open it. Asking the console for help takes no time. The same ticket opened by itself says that the shift's call is kept apart.
**Changed for every ticket:**
- One command's usual table showed what the learner needed and put nothing in the notes. A column that shows a shorter form of its property now counts as seen. Every command in every ticket was compared with its full list, and this was the only one.
- One note in the projector ticket is enough proof by itself, where it took two that said the same thing.
- The steps of a chain line up when one name takes two lines.
**Left alone:**
- The Notebook keeps no minutes and compares no shifts. That would be a score.
- With the keyboard, another call is 10 to 12 presses of Tab away from the console, and `Your other calls` is a region a screen reader can jump to.
- Two calls that both finish in time say nothing about which was better. There may be nothing to say.
**Open for the owner:** the weights in `pull` are our opinion of whose problem comes first at a training centre. Someone who works there may see it differently.

## D65. A network to work on directly
Asked for by the owner, outside the session plan: “more hands-on, more like actual networky type stuff”, with devices to click on and what you'd pull up on a computer.
**Decided:**
- A screen of its own, beside the tickets. A plan of eight devices, and each opens into its front or back, its tables and its settings. The computers have a command line.
- One simulated network behind everything. A ticket only answers the checks its author thought of. Here the learner can do anything, so lights, tables, commands and the browser are all worked out from the same cables, ports, addresses, routes and rules.
- “Look around” has nothing wrong. Seven calls have one fault each, and nothing on the screen points at it. Three hints, and the third gives it away. The list of what to try is the same for every call.
- Changes aren't held back until the cause is named, and there's no write-up. That's different from Fixed 3, which is about tickets. A call still ends only when what failed works again, and for everyone.
- The switch, router and firewall have pages with plain tables, and not one maker's command line. The words are the ones all makers use: next hop, trunk, prefix length, deny.
- Tables use the real terms, with a sentence above that says what the table is for. Plain words come first in tickets. Here the point is to recognise the thing at work.
- Its results are an optional part of the saved record, so the version stays at 2, as in D63. Done alone stays done alone.
**Because:** the owner played the first Guided round and learned nothing from pressing what was highlighted.
**Instead of:** more tickets, or a picture on top of the ones there are. Neither would let them do something nobody planned for.
**Left out:** a half-finished call is lost when the tab is closed. Wi-Fi, IPv6, and a second switch.
**To undo:** easy. `src/network/`, `src/ui/network/` and one link each in the header and on Today.

## D66. The caller's answers come first
Asked for by the owner: “I don't care about figuring out the best question to ask a user. I need to learn the technical skills.” This changes Fixed 2, by their word.
**Decided:**
- The first stage is called The call. It shows the caller's words and everything they know, and there's nothing to pick. What matters is in the notes before the first check.
- Answers with nothing in them are left out.
- No cause can be proven with what the caller says alone. The walkthrough check fails if one can.
- A round that was left unfinished gets the caller's notes too. Its questions keep their place in its log, so nothing else in it moves.
- In a shift, the list of calls says who can't work from the start. Choosing the order is still the learner's.
**Because:** most of the twelve tickets opened with two or three questions, and the app said which. That was the part that felt like clicking.
**Changed in tests:** the ones that pressed a question press a check. Three that counted notes now count from what the caller said.
**To undo:** some work. The questions are still in each ticket, without the reasons for asking them.

## D67. What the reviews of the network changed
A fact-check of everything it prints and explains, and a blind playtest of all seven calls. The playtester finished every one without a hint, and said the wrong turns were the best part.
**Changed:**
- A computer that can't send anything is marked itself: “Couldn't send”. The plan used to put “No answer” on a healthy device further along.
- A server that answers one thing and not another says so, such as “Ping, not 443”.
- A call ends on any computer that couldn't open the site, not only on the one the caller named.
- A right change that needs one more step says what's still old, so nobody undoes it.
- Two callers did the learner's first checks for them, and one named the cause. They now say only what somebody in the room would.
- What a “Change” button opens comes into sight and takes focus. What's said about a change stays in sight. Focus is never lost when a button goes away.
- The plan is a third shorter, so a device and the plan fit on one screen. On a phone, a wide table becomes a list, with nothing off the side.
- `ping`, `tracert` and `nslookup` don't guess about an option they don't know. They say so. The ones in tickets had the same fault.
- `nslookup` waits four times after it names a silent server, in tickets too. All three real print-outs we found do.
**Left as it is:** a wrong fix that happens to work still ends a call, and is named under “Still worth tidying up”. The routers show plain tables, for the reason in D65.
**To undo:** easy, each by itself.

## D68. The first round doesn't point either
Asked for by the owner. They played the Guided round, where it was “just clicking the answer that's highlighted”, and it “tells me what to click next”. Asked whether the first round should stop: “Remove highlights.” This changes D2, by their word.
**Decided:**
- No “Next:” line, no highlighted control and no cable pointing the way, in any round. The learner picks the step, the check, the mark, the cause and the fix.
- What's left of guiding is the explaining. In the Guided round, what a result means is right under it. In the other two you ask.
- Hints are on every screen of the first round too. “Show me the rest” is the one way to be led, and it says so before you choose it.
- The learner can name the cause as soon as their notes prove it, however they got there. The first round used to insist on its own path.
- The review at the end says how many checks it took, as in the other rounds.
- An explanation may teach how to think about a result. It may not say which step is broken: that's the learner's to mark. Two did.
- Check opens with no step chosen, and asks where to start. On your own is as it was: the console is the workspace there.
- A mark without evidence, a guess and thin proof are still questioned, in every round. The reply no longer names the check to run. It was a level 3 hint that nobody asked for.
- “Go on to” the following step is gone. The chain is right there.
- On screen the round is called “Round 1, explained”, since nothing guides any more. The docs and the saved id keep Guided.
- A ticket is “Under way” until its first round on your own. It said “Done with help” after a first round without a single hint.
**Because:** pressing what's highlighted takes no thought. The studies in D2 were about people reading a solved example, not clicking through one, and both came with the note that the owner's experience outranks them.
**Instead of:** a fourth round, or a setting to turn the highlighting off.
**Found by the playtest:** the last five above, and a message that was wrong: “The answer is in another step”, on the step that was broken. The playtester finished three first rounds without needing a hint.
**Left as it is:** two findings that go together still make a note by themselves, and a few results say where a fault can't be. Both are the explaining that this round is for.
**Kept:** the marked line in a check's output. It shows which part the explanation is about, once the check has been chosen and run.
**Saved runs:** nothing changes in what's saved. A first round that was half done carries on, without the pointing.
**Changed in tests:** the ones that followed the guide now click the steps and open the fixes themselves. A new one checks that nothing is highlighted until it's asked for.
**To undo:** easy. `next` in `src/ui/ticket/Ticket.tsx`.

## D69. Say what it means, then it's explained
Asked for by the owner. After a review of the app as a learner they said yes to this proposal: “Make tickets work like the Network screen: you pick the computer, type the command and say what the result means before the app explains it. Remove the yellow marks and the giveaways too.”
**Decided:**
- Under a result with something new in it, the app asks “What does that tell you?”. Nothing goes in the notes until it's read right. This is in every round, because it's the skill, and not a hint.
- The wrong readings aren't written by hand. They're what the same action would have taught with another fault, or with none. So each is something a person could really see at work. `unlike` on a fact is for when there isn't one.
- All of a reading has to be right. When there's more in the result, the app says so and leaves it to be found.
- No line in an output is marked. “Show me where to look” marks it after a wrong reading, and counts as help.
- A change list never offers another fault's story. It would give that round away.
- Once the cause is named, nothing is asked. A result is there then to prove the fix.
- What a caller says never shows which step is broken. The walkthrough check fails if it does.
**Because:** the output was marked, explained and noted by itself. A learner could finish a round without reading any of it.
**Instead of:** a text box that the app would have to judge, or a quiz at the end.
**Known:** some results have only two things to choose from, so a guess is right half the time. Marking a step and naming the cause still need the notes behind them.
**Saved runs:** one from before keeps its notes, and isn't asked. Nothing changes in the version: `reads` on a run is optional.
**To undo:** some work. `src/engine/read.ts` and `Reading.tsx`.

## D70. The first two rounds are typed as well
The other half of what they said yes to in D69.
**Decided:**
- There are no check buttons in any round. Every ticket has the console, and what can be opened on each computer is under it. A classroom has its room.
- What's taken away from round to round: Guided lists the commands that can test a step and how each is written, With hints has only the console's own help, and On your own explains nothing until the end.
- Fixes are typed too. Guided shows an example about something else, With hints only the command's name. What's done in a window is a button on the card, “Do this part”. In a classroom you do it in the room or on the card.
- “Walk me through the rest” brings the buttons and the pointing back. It's the old Guided round for whoever wants it.
- At 1280 by 800 the question and the marks sit beside the console, so the output, the question and the prompt are in sight together.
- Hints leave alone a step that's settled, and go for what the proof still needs. A result that hasn't been read comes before anything new.
**Because:** the Network screen was the part that taught something, and the tickets were the part that didn't.
**Instead of:** leaving Guided as it was and calling the console advanced.
**To undo:** some work. `typing` in `src/ui/ticket/Ticket.tsx` is what every screen asks.

## D71. The network's faults move
The owner said yes to this as well: “Add more network faults that vary each time.”
**Decided:**
- Fourteen kinds of fault in place of seven, each in two or three places. The first place is the one on the list. A call that's played again is somewhere else, and one they haven't had comes first.
- “Another call” opens after three kinds have been found. It draws from those and doesn't say which.
- What's saved is the kind, and the places by title. The ids of the first seven haven't changed, so nobody's progress has.
- The plan stays beside whatever is open, so the tables and the picture are seen together.
- The Notebook has a Network part. Commands typed there go under Commands. Today says how many have been found, and names the next.
**Because:** a fault that never moves is remembered, not found.
**Instead of:** faults made up at random. Each needs its own explanation, short way and hints, and those have to be checked.
**To undo:** easy. `src/network/faults.ts`.

## D72. What the checks of D69 to D71 changed
Two blind playtests, one of the tickets and one of the network, and a fact-check of what the new faults say.
**Tickets:**
- A typed fix that works too widely can't stay: `needs` on a fix names the option that limits it.
- When two fixes end the same, the one whose words were typed counts. The app used to take the first on the list, and then said something about a fix that nobody made.
- A right command with a wrong value in it, or half of a fix, gets a hint about that. Both used to get the hint for a fix that was never tried.
- The change list has today's date at the top, or “last night” means nothing.
- `ping` averages 0ms when every reply took less than one.
- The review says whether each check of the fix worked.
- “Get the class going” is “Start the class another way”, and “Show me the rest” is “Walk me through the rest”. Both were taken for something else.
**Network:**
- What came of a change follows along beside the device, and names each setting that's different. It was under the plan, out of sight.
- A route with nowhere to go is listed as set and not in use, and says why. It used to vanish.
- “Passed on DNS” in place of “Passed it on”, when something else was stopped. The plan keeps how the site did on each computer until something changes.
- When the site opens on a computer where it always did, the app says why the call isn't over.
- A call that's loaded again keeps its fault.
- Several explanations claimed more than was true everywhere. They now say “this firewall”, “most likely” and so on.
**Left as it is:**
- A learner who already knows the answer can name a cause without the test that sets it apart, if other notes prove it.
- On a phone, one wide table in a ticket scrolls sideways in its own box.
- `-Force` and `-RRType A` in an example aren't explained.
- What's half typed on a fix card is lost when the window goes from wide to narrow.
**Changed in tests:** every browser test that pressed a check now picks the computer, types the command and reads the result, through `playing` in `e2e/play.ts`. “In your notes now” became the note itself. Four expected words that aren't there any more: the round's old introduction, “Done, and it changed nothing” for a typed fix, one hint, and Today's heading. No check was dropped.
**To undo:** easy, each by itself.

## D73. A building in place of tickets
The owner asked for it: “It's supposed to be a way for me to learn some networking stuff with visuals … I don't want to do ticketing … just drop all these questions and answers that clutter this up. I think this needs to be totally redesigned, even the questions.”
**Decided:**
- The app is one picture of a building and its network, with the hardware drawn as it looks and the software as it's used. Everything can be opened, typed at, unplugged and changed.
- Tickets, callers, the chain, the stages, the rounds, hints, evidence, write-ups, the schedule, the Notebook and shifts are gone, with their code. So are fixed points 1 to 4 of `CLAUDE.md`, which described them.
- Trouble is shown and never described: the screens in the rooms have the site or they don't. What was wrong is said once it's fixed, or when they ask.
- The simulation of the network is kept, and grew: wall sockets and a patch panel, a 24-port switch, a real command line on the switch and the router, and a record of every packet sent, for the replay.
- The rest of what the tickets covered isn't in the app: accounts, certificates, storage, projectors, sound, VPN. The research is in `docs/archive/`.
**Because:** D65 to D71 kept moving the tickets towards hands-on work, one note at a time. The owner wanted the hands-on part, and none of the rest.
**Instead of:** taking the questions out of the tickets. A ticket without them is a list of steps.
**To undo:** the old app is at commit `87b6937`.

## D74. Desktop only, and not hosted
The owner: “This doesnt need to be designed for mobile, this is just something only i will run locally on my mac.”
**Decided:** no layout under 1080 wide, no phone in the tests, and no workflow that publishes. The Publish workflow, which was switched off, is removed.
**Because:** a picture this wide has nothing to gain from a phone, and a workflow that nobody will switch on is one more thing to keep working.
**To undo:** easy for hosting: `git show 87b6937:.github/workflows/publish.yml`. The layout would be a lot of work.

## D75. Nothing tells them what to do
**Decided:** the app has four things to say: what they're pointing at, which screens don't have the site, what a packet did, and what was wrong once it's over. A replay says where a packet stopped, not why. A note under a command explains a reading that's easy to get wrong, and never the fault.
**Because:** every earlier version drifted back to prompting. This is the line it shouldn't cross.
**To undo:** ask the owner.

## D76. Class names in the stylesheets, not elements
**Decided:** buttons, inputs and the like get a class of their own.
**Because:** Biome's rule about the order of selectors can't tell that `.tabs button` and `.table button` never meet. Naming them cleared 23 warnings without turning the rule off.
**To undo:** no reason to.

## D77. What the fact check of D73 changed
Two checkers read the network, one for Cisco and one for Windows, the browser and the hardware.
**Decided:**
- Where a default setting on real equipment would hide a mistake, the setting that doesn't is in the box's own running config, where a learner can see it.
- What a router says when it can't pass something on depends on its maker: rt01 does as Cisco's guides say, and fw01 as the standard does.
- `ipconfig /release` is there. A trunk's list, helper addresses and the classes in a route table work as they do on a real box.
- The browser says exactly what Chrome's source says, even where it helps a learner less.
- `docs/facts.md` grades every source: opened, seen only in a search result, or not confirmed.
**Because:** wrong output is worse than none. The primary sites don't open from a build machine, so the grades say how far to trust each line.
**Changed in tests:** two expected values were wrong: the browser's code for an unknown name, and the words when an address is taken.
**To undo:** easy, each by itself.

## D78. What the playtest of D73 changed
Somebody who hadn't seen the app played three breaks. They found all three without the answer.
**Decided:**
- **The replay shows the whole trip.** DHCP starts at the computer that asks, a trace goes one hop further each time, and a packet that's stopped is drawn where it was stopped.
- **There's a way back to a network that works.** *Reset* put the same trouble back, and nothing else did better. It's called *Start over* while something is broken, and *Nothing: make it all work* is under *Break something*. The answer can be opened again after it's closed.
- **A fix that leaves something odd isn't called “Fixed”.** It says that it works, but not as it was.
- **PowerShell** finishes words with Tab, wraps long lines, and its windows can fill the screen.
- **Dragging works,** for plugs and for the picture. Everybody tries it.
- Cables, console ports and the cable tray say what they are.
- A made-up address gets a note about what it means. D75 allows that: it explains a reading, and not the trouble.
**Not changed:** with a screen open, the whole building is small during a replay. Following the packet with the camera would lose the overview, and a pinch zooms in at any time.
**Changed in tests:** *Reset* became *Start over* in the test that breaks something.
**To undo:** easy, each by itself.
