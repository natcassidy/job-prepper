# Decisions

What was decided and why, so later sessions don't reopen it by accident or repeat a mistake. Newest at the bottom.

**Add an entry when** you change a default, change the plan, or make a choice a later session would trip over. Small choices don't need one. Keep causes out of it: say "ticket 4, third round" and put the details in the ticket's own file.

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

## D3. Clicking and typing share one path
Planning. Default.
**Decided:** a check button holds a command, and runs it through the same interpreter as the console.
**Because:** round one teaches the exact commands round three asks for, and the two can't drift apart.
**Instead of:** scripted output attached to each button.
**To undo:** hard once tickets exist.

## D4. The ticket format was tested first
Planning. Default.
**Decided:** start from `docs/reference/contract.ts`.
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
