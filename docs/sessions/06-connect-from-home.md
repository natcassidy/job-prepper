# Session 6: Connecting from home

**Goal:** "I can't connect from home" works in all three rounds. Afterwards the learner can name the three tests any certificate has to pass.

**Read:** `docs/tickets/02-cant-connect-from-home.md`, `docs/tickets/README.md`, `docs/product.md` (Help inside a run).

## Build

- The ticket, with every item under "Check before building" settled
- A certificate view: who it's for, who issued it, its dates, and whether this computer trusts the issuer
- The lab format, with lab exercises for this ticket and the first one
- Terms: certificate, issuer, trusted root, gateway, and any others that come up

## Your calls

- How a certificate is shown. Close enough to the Windows one that the learner would recognise it at work, and clear enough to read at a glance
- Whether the VPN lab is realistic for one sitting. The brief has a fallback
- Improvements to "Quality bar" in `docs/tickets/README.md`, now that you've finished three tickets

## Watch for

- Port 443 answers normally in all three rounds. The learner should be able to rule out the firewall
- The error codes are the clue. Show them where Windows really shows them

## Done when

- [ ] All three causes pass the walkthrough check
- [ ] The `fact-checker` agent has confirmed every code, message, store and console path against a primary source
- [ ] After round one, the `playtester` agent could list the three tests without prompting
- [ ] Both labs have been read through step by step for gaps. Say plainly in the lab that it hasn't been run on a real machine, unless it has

**If it's too big:** ship the ticket without its lab.

**Leave behind:** a `/new-ticket` skill in `.claude/skills/`, based on what you've learned, so that writing a ticket is a repeatable job.
