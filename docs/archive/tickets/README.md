# Tickets

**Spoilers.** This folder holds the answers. If you're here to play, stop reading.

## The twelve

| # | Ticket | Group | The idea it teaches | Session |
|---|---|---|---|---|
| 1 | The learning site won't open | Can't reach it | Who's affected tells you where to look | 2 to 4 |
| 2 | I can't connect from home | Can't reach it | A certificate has to pass three tests | 6 |
| 3 | Nothing on the projector | Classroom | Follow the picture, cheapest check first | 5 |
| 4 | I get an error when I log in | Can't reach it | One symptom, three causes: test from both ends | 9 |
| 5 | My account keeps locking | Can't get in | Find what's still using the old password | 10 |
| 6 | This classroom PC won't let me in | Can't get in | Read exactly what's refusing, and compare | 10 |
| 7 | It says the site isn't safe | Can't get in | The error code names the test that failed | 9 |
| 8 | Attendance died overnight | Broke overnight | What changed is a lead, not proof | 11 |
| 9 | My students can't hand in their work | Broke overnight | "No space" can mean three different things | 11 |
| 10 | Our course folder is gone | Broke overnight | How old is the copy, and what's missing from it? | 11 |
| 11 | Remote students hear themselves | Classroom | Whoever hears the echo isn't causing it | 12 |
| 12 | Remote students can't hear me | Classroom | Split the chain in half with one thing the caller knows | 12 |

## What each brief gives you

The caller, the chain, three causes, the facts already checked, and what still needs checking. It doesn't give you every line of text. Writing the caller, the checks and the explanations is **your call**, within the quality bar below. So is replacing a cause with a better one, if you log it.

`src/tickets/site-wont-open.ts` shows how much detail a finished ticket needs.

## Quality bar

A ticket is done when all of these are true. `/new-ticket` goes through them in order.

**The puzzle**

1. **One idea.** You can say what it teaches in a sentence, and the playtester says it back after the Guided round without being asked. An explanation (`means`) may teach how to think about a result, but never says which step is broken or which button to press.
2. **Same opening, different causes.** The caller's first words fit any of the three.
3. **An early split.** What the caller says, or a cheap check, separates the causes quickly. Usually it's who's affected. It's never enough to prove one.
4. **One deciding check per cause.** After it, there's no doubt. One check can decide all three, if what it shows is different each time.
5. **A tempting wrong answer,** with a reason sensible people fall for it. The same goes for one of the fixes.
6. **Every wrong answer is ruled out by something on screen,** not by our say-so.
7. **Something to read in every check.** What a result shows is picked from a list, and the wrong ones come from the other faults by themselves. When none does, the fact needs `unlike`: a misreading somebody could really make, and that's never true where the fact is. A change list always needs them, since another fault's story would give that round away. The walkthrough check fails without.

**The truth**

8. **Every technical claim has a source.** Commands, output, codes, menu names and behaviour. Nothing under "Check before building" is left open.
9. **Nothing claims more than it shows.** A second screen turning up makes a bad cable unlikely, not impossible. Most of what the fact-checker finds is of this kind.
10. **Every line is true whenever it can appear:** in all three rounds, and again after the fix, when the learner checks their work.
11. **One fault, worked out once.** A message, a log and a certificate about the same fault come from the same rule in `src/world/`, so they can't disagree.
12. **Prevention that's a real change:** a checklist, an alert, a setting. Never "be more careful".

**The check**

13. **The walkthrough check passes** for every cause.
14. **The playtester finished all three rounds** without outside knowledge, and the reasons for anything they got stuck on are fixed or written down.
15. **The lab has been read through step by step** for gaps, and says whether anyone has run it on a real machine.

## Checking facts

"Checked" in a brief means the linked source said so when this was planned, in December 2026. Some pages were read in full and others only as search extracts, so open the page before you rely on its exact wording. "Check before building" means it comes from general knowledge and could be wrong.

- Microsoft Learn and vendor documentation settle a claim. Forum posts and blogs can support one.
- Watch for version differences. We assume Windows Server 2025 and Windows 11.
- If something can't be confirmed, change the ticket so it doesn't rely on it.
- Update numbers and app names are invented. Make sure an invented KB number isn't a real one.

## The shared world

Reuse these, so the place feels consistent. Nothing here is real. `.test` names can't exist on the internet, and `203.0.113.x` is reserved for examples.

**The place:** a training centre. Never give it a full name.

| Person | Role | Sounds like |
|---|---|---|
| Dana | Instructor | Friendly, brief, usually between classes |
| Priya | Instructor | Precise. Notices details and mentions them if asked |
| Marcus | Course coordinator | Helpful. Tends to have already tried something |
| Elena | Instructor, teaches from home | Patient, a bit apologetic |
| Sam | Your team lead | Who you'd escalate to |

| Machine | Address | What it is |
|---|---|---|
| `dns01` | 10.20.0.10 | DNS server |
| `dc01` | 10.20.0.11 | Domain controller |
| `lms01` | 10.20.4.32 | Learning site, `lms.centre.test`. Was 10.20.4.15 |
| `db01` | 10.20.4.40 | Database for the learning site |
| `files01` | 10.20.4.50 | Shared folders. Laptops know `\\files01\Courses` as `S:` |
| `app01`, `app02` | 10.20.4.60, .61 | Attendance app: live and test |
| `mail01` | 10.20.4.70 | Mail |
| `nas01` | 10.20.6.10 | Backup storage: `\\nas01\backups` and `\\nas01\archive`. Nothing can be typed on it |
| `vpn01` | 203.0.113.10 | VPN server, `vpn.centre.test`. Known by both names on the internet |
| Laptops at home | 192.168.x.x | Elena 192.168.1.23, Marcus 192.168.0.14 |
| Staff laptops | 10.20.8.x | Dana .51, Priya .64, Marcus .70. Elena's own is .93 when she brings it in |
| Room 12 | 10.20.12.x | Teaching PC `RM12-TEACH` .5, student PCs from `RM12-01` .20. Its cable belongs in socket 12-03 |
| Sound in Room 12 | None | A clip-on mic, its receiver, a mixer and two speakers. A laptop knows the lot as `Room 12 (USB)`. The mixer has a row TO SPEAKERS and a row TO LAPTOP, and cancels echo, so the call app doesn't |

**Certificates:** `Centre CA` is the root. It signs `Centre Issuing CA`, which signs the learning site's certificate. The VPN server's comes straight from the root. A computer in the domain has both. Both are in `src/world/centre.ts`.

**The domain:** `centre.test`, `CENTRE\name` for short. Staff laptops and most servers are in it. `lms01` isn't, so nothing is put on it automatically. People sign in with their first name. You're `support`. The domain files its computers under Staff laptops, Teaching PCs, Student PCs, Exam PCs and Servers.

**Its rules:** five wrong passwords in 30 minutes lock an account for eight hours. A password lasts 120 days.

**Every night:** the updates go on the live servers on the second Tuesday, and on the test server two days later. A script copies `lms01` and `files01` to dated folders on `nas01` at one. Attendance restarts at four. `files01` keeps snapshots from seven and noon on weekdays.

Each ticket has its own date and doesn't depend on the others.
