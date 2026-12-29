# Product

What the app does and why. Items marked **[fixed]**, **[default]** or **[your call]** use the levels in `CLAUDE.md`. Unmarked items are defaults.

## Who it's for

A software developer with a few years' experience. They can debug code, read logs and reason about systems. They haven't run Windows servers, managed certificates or stood in a classroom while a projector says "No signal". They have about 20 minutes a day, in a browser, usually on a laptop.

**The test of success:** a week later, facing the same kind of fault with a different cause, they find it alone and can explain it in plain words.

## The idea: a chain with one broken step [fixed]

Every ticket is a list of steps that all have to work, in order. One is broken.

- For Dana to open the site: get online, find the address, get through the firewall, trust the certificate, get an answer.
- For the class to see the slides: the laptop sends a picture, the cable carries it, the switcher passes it on, the projector shows it.

This is how good troubleshooters think, and it solves the biggest interface problem too. A beginner facing an empty console has no idea what to type. A beginner facing five labelled steps can always pick one and test it. The chain is the map, the navigation, the progress bar and the lesson.

## One run, stage by stage [fixed]

A run is one ticket, about 20 minutes.

### The call

What the caller said, all at once: their opening words, then their answers to a few questions that have been asked already. What matters is in the notes from the start. There's nothing to pick, so the first thing the learner does is a check.

The learner used to choose the questions. The owner wants to practise the technical side, not interviewing: see D66.

Who's affected is still the most useful thing to know. One person points to their computer or account. One room points to what that room shares. Everyone points to a server or something else shared. Every ticket says it.

### Check

Choose a step in the chain. None is open to begin with, so the first choice is the learner's too. Then test it by hand: pick a computer, and type a command or open a window on it. In a classroom, choose a part of the room and do something with it. The output is what a real one prints, and nothing in it is marked.

**Then say what it tells you.** Under a result with something new in it, the learner picks what it shows from a short list. The wrong ones are what the same check would have shown with something else the matter. Only a right reading goes in the notes, and only then does the app say anything about it. After a wrong one they can be shown where to look.

The learner then marks the step Working or Broken. If nothing in their notes supports the mark, the app asks "What tells you that?" It doesn't say which check would settle it. That's what a hint is for.

### Fix

1. **Name the cause.** Choose from a short list and pick the notes that prove it.
   - Wrong cause: the app says which note rules it out. If none does, it calls that a guess and says there's a check they haven't run that would tell. No penalty, but the review counts them.
   - Right cause, thin evidence: "You may be right. What would prove it?"
2. **Choose a fix.** Each one shows exactly what it will run, what else it could affect and how to undo it.
3. **Prove it worked.** The learner re-runs the check that failed. The ticket can't close until that passes.

Some fixes work but shouldn't be used, such as turning the firewall off. The app lets the learner try them, explains the damage, and asks them to undo it before closing.

### Write up

Three short fields: what was wrong, what fixed it, how to stop it happening again. Then the model answer appears beside theirs, with a list of points to tick off. The learner judges their own answer. Their version is saved to the Notebook.

## Three rounds [fixed]

Each round hides a different cause behind the same opening, so an answer can't be memorised.

| | Guided | With hints | On your own |
|---|---|---|---|
| What to do next | The learner decides | The learner decides | The learner decides |
| Testing a step | Typed. The step lists the commands that can test it, and how each is written | Typed. The console's own help says what there is | Typed |
| Reading a result | The learner says what it shows | The learner says what it shows | The learner says what it shows |
| Explanations | Once they've read it right | When asked, and when a fix falls short | In the review at the end |
| Making a fix | Typed, from an example about something else | Typed, from the command's name | Typed |
| Hints | Three levels | Three levels | Same three levels, but using one means "done with help" |
| Marking a step with no evidence | Asks for evidence | Asks for evidence | Allowed, and shown in the review |

**Hints** have three levels: a nudge ("You haven't tested the name yet"), a narrower one ("Compare what this PC gets with what the DNS server says"), then the exact check. They come from the cause's `path`, so most need no extra writing.

**Nothing points at the next move** in any round. Guided means that the commands are listed, and that a result is explained once it's been read. Someone who wants to be walked through it can choose “Walk me through the rest”: from there the app highlights each move and says why, and running a check is a button.

**Why this order:** people keep more when help is removed gradually. Guided used to be a solved example, with every move highlighted. The owner played it and learned nothing from it: see D2 and D68 to D70 in `docs/decisions.md`.

## The network

A screen of its own, for the hands. A plan shows three computers, a switch, a router, a firewall and two servers. Each opens into what there is to see at work: the front or back of the box with its lights and cables, and the pages someone would pull up on their own screen, such as a route table, a list of ports or firewall rules. Every computer has a command line.

- **Look around** has nothing wrong with it. It's for seeing what healthy looks like, and for breaking things.
- **Fourteen calls** have one kind of fault each, on the same network. The app never says where to look. There are three hints, and the third gives it away. A list of what to try, nearest first, is the same for every call.
- **It moves.** Each kind of fault can happen in two or three places. A call that's played again is somewhere they haven't been yet, for as long as there is one.
- **Another call** opens once they've found three. It's one of the kinds they've found, in another place, and nobody says which. There's always another.
- **It really works.** Every table, light and command is worked out from the same network, and any change counts, including a bad one.
- **The plan is the chain.** The cable is drawn live as far as the learner's own tests got. A change clears it.
- **It's over** when the site opens again on the caller's computer and for everyone else. Then it says what was wrong, a short way to it, and how to stop it happening again. If it opens on a computer where it always did, the app says why that's no proof.
- **The Notebook keeps it:** what was wrong, the short way, and the commands they typed.

It has no rounds, no evidence to pick, no write-up and no place in the schedule. Today only names the next one that hasn't been found. Those belong to tickets. See D65.

## Classroom tickets

Same screen, two differences.

**A story clock.** "Class starts in 10 minutes." The clock moves when the learner acts, not while they read or think. Looking at a screen costs half a minute. Restarting a projector costs four. The lesson is to try cheap checks first, without the stress of a real countdown. Running out isn't failure: the class starts late, the caller says so, and the review shows where the minutes went.

**Start the class first. [fixed]** In a server ticket you diagnose, then fix. With a room full of people you restore service first, by any harmless means, and find the cause afterwards. So “Start the class another way” is available from the start. Once the class is running, the clock stops and the learner carries on to the real cause.

## The mixed shift

Choosing a ticket tells the learner roughly what kind of problem it is. Real work doesn't. So once they've met three tickets, they can work three at once.

- **Three calls,** from three callers, about three different things, in the callers' own words. The queue says nothing about what kind of problem each one is.
- **Only causes they've met,** and the one seen longest ago. A new one would use up a round that's still to come. It's On your own for a ticket that has been through its rounds, and With hints for one that hasn't.
- **One clock.** A minute on one call is a minute the others wait. On a server a check takes a minute and a change takes two. In a classroom each thing has its own cost. Asking, reading and thinking are free, so finding out who's worst off costs nothing.
- **Any order,** and they can change their mind at any time. A caller who has heard nothing for a while tries again, in their own words, and once more when their time runs out.
- **The look back** shows who waited and for how long. The learner says why they chose that order, and only then sees ours. Ours weighs how many people were stuck and how soon that mattered. It says who needed it sooner, and when two could go either way. It never says that an order was wrong.

It isn't a score. No number is kept, and nothing is unlocked by it. The learner's words go in the Notebook, with the order they took.

A shift is an extra. It never moves the next round, but a call worked On your own counts as a review.

## The four screens

### Today

One recommendation with one button. Below it, what else is waiting. Nothing else competes.

Today picks the first that applies:

1. An unfinished shift
2. An unfinished run
3. A review that's two or more days overdue
4. A new ticket, if fewer than three tickets are in progress
5. Whatever has been due longest

When there's a choice, alternate between servers and classrooms. The learner can always open any ticket from the full list.

With three tickets and one run a day, this brings each ticket back three days later, which is the spacing we want. When none of these apply, Today says that nothing is due and offers a new ticket, or the next review early. After a ticket has been closed that day, it says that's enough for today and shows what comes next more quietly.

“In progress” means with rounds still to play. A day is the learner's own calendar day.

### Ticket

The run itself. See `docs/design.md`.

### Shift

What it is and one button, then the queue, then the look back. Each call is worked on the Ticket screen, with one line above it about the others.

### Notebook

Everything the learner has collected, searchable:

- **Write-ups:** their own words, newest first, each under the cause they found. They can be changed later
- **Shifts:** the order they took the calls in, and what they'd do differently
- **Commands:** every command they've run, what it answers, and where they used it
- **Network:** the faults they've found on the network, and a short way to each
- **Terms:** plain definitions, added as they come up
- **Skills:** each marked Not started, Under way, Done with help or Done alone
- **Your progress:** save a copy, load a copy, or clear everything. It asks before it replaces or deletes anything

It's a cheat sheet they wrote themselves. It should be useful to open at work.

## When things come back

| After | It returns |
|---|---|
| Guided | With hints, the next day at the earliest |
| With hints | On your own, two days later |
| On your own, no help | A review in 7 days, then 21, then 60 |
| On your own, with help, or two wrong causes | Again in 2 days, with a different cause |

A review is an "On your own" run with the cause seen least recently. It opens with words that fit every fault, so they don't give it away. Doing one early starts the same wait again. It doesn't earn a longer one.

**Status.** A ticket is Done alone when its latest "On your own" run was finished without hints. A later run that needs help moves it back to Done with help. Until the first "On your own" run, it's Under way. A skill takes the lowest status among its tickets that have been started.

## Skills

Covered: networks, DNS, VPN, firewalls, certificates, accounts and Active Directory, Windows desktops, Windows servers, patching, storage, backup and recovery, classroom video, classroom audio. Listening to callers and writing things up are practised in every ticket, so they don't have a status of their own.

**Not covered yet,** and the Notebook says so: disk imaging, virtual machines, learning management systems, SQL, Power Apps, mobile devices, and any skill above that no ticket practises yet. An honest gap is more useful than a hidden one.

## Help inside a run

- **Terms:** any underlined word opens two sentences in terms a developer knows. "DNS turns a name into an address, like service discovery with a cache."
- **Ask why:** every check has a written reason. It comes after the result has been read. The Guided round has explained it by then, so there it only gives the reason for the check. Below it, "Copy for Claude" copies the caller's words, the notes so far, the last output and the learner's question, ready to paste into Claude. The copied text never includes the cause. There's no live AI call in the app: see D6 in `docs/decisions.md`.
- **Lab:** server tickets end with an optional exercise on a real Windows Server. The app teaches what to check and why. The lab gives the feel of the real tools.

## Voice

Plain, short and calm, like a good colleague at the next desk.

| Instead of | Say |
|---|---|
| Incorrect! | Not this time. Priya is in the site right now, so the server is up. |
| Great job! You crushed it! | Closed. Everyone can get in again. |
| Execute diagnostic | Look up the name |
| Error: insufficient evidence | You may be right. What would prove it? |
| You failed to meet the deadline | The class started four minutes late. Restarting the projector took most of it. |

- Say what happened and what it means. Don't praise or scold.
- Plain words first, technical term second.
- Callers sound like people: busy, vague, sometimes wrong. Never stupid, and never the joke.
- Canadian spelling.

## Not building

Accounts, leaderboards, marking by AI, connections to real machines, or a full copy of Windows. If a feature doesn't help someone find the broken step, explain it or remember it, leave it out.
