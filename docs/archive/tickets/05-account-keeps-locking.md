# 5. My account keeps locking

**Spoilers.** Id `account-keeps-locking`. Session 10.

**Teaches:** a lockout is a symptom. Something is still using an old password, and unlocking the account doesn't stop it.

**Caller:** Priya. "You unlocked my account an hour ago, and it's happened again." She says that her password changed only if she's asked.

**Chain:** Nobody else is trying (Lockout event) → Her laptop has the right password (Saved passwords) → So does every other PC (Open sessions) → So does her phone (Mail) → The rule is a fair one (Lockout policy)

These are places to look, not a sequence, so the ticket has `places: true`. The line above the chain says so, and the Guided round goes where the last note points instead of along the chain.

| Round | Cause | Deciding check |
|---|---|---|
| Guided | She's still signed in on the Room 12 teaching PC, from before three password changes in one week | The lockout event names that PC, and `quser` on it shows her as Disc |
| With hints | Her own laptop has a password from January saved for `files01` | The event names her laptop, and Credential Manager shows the date |
| On your own | An old phone is switched on again, and checks her mail with an old password | The event names the *mail server*. The mail server's own log shows two phones for her, and one refused |

**Why it works:** in the third round the obvious reading of the evidence is wrong. The event names whichever computer passed the bad password on.

**Tempting wrong answers:** unlocking again and hoping. A new password, which adds more places with an old one. Turning lockouts off for everyone.

**Fixes:** sign her out there, delete the saved password, or take her mail off the old phone. *Then* unlock. Each fix does both, in that order. The account stays locked until someone unlocks it, or for eight hours.

**Prevention:** a short list to work through when changing a password: other PCs, saved passwords, every phone. Classroom PCs that sign people out at the end of the day.

**Escalate** if the event names a computer nobody recognises. "Someone is trying to guess her password" is offered in every round and is never true. What rules it out says when to go to Sam.

## Why every old password is at least three changes old

A domain controller doesn't count a password that was right one or two changes ago. So "she changed it yesterday, and the old one locks her out" may not be true at all. Each source here has a password from three changes back, which counts either way. `world/lockout.ts` works it out from the dates, and the ticket never says why.

## Checked

Against Microsoft's documentation source on GitHub, because learn.microsoft.com didn't open from the build machine.

- Events 4740, 4723, 4724 and 4767, and that lockouts are audited by default. [Events to monitor](https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/appendix-l--events-to-monitor), [audit policy](https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/security-best-practices/advanced-audit-policy-configuration)
- `quser`'s columns and what Disc means, `logoff`, and `cmdkey` with `/list`, `/delete` and a `/pass` that asks. [quser](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/quser), [logoff](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/logoff), [cmdkey](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/cmdkey)
- Windows sends a saved password by itself, and asks for another if it's refused. So a folder with an old one saved *doesn't open*, and Priya says so. [Credentials processes](https://learn.microsoft.com/en-us/windows-server/security/windows-authentication/credentials-processes-in-windows-authentication)
- A disconnected session keeps its programs running
- 401.1 in IIS is a failed sign-in. The number after it says why: 1326 is a wrong password, 1909 a locked account. [HTTP status codes in IIS](https://learn.microsoft.com/en-us/troubleshoot/developer/webapps/iis/health-diagnostic-performance/http-status-code)
- **A locked account refuses the right password too.** The mail log says “until the account locked” for the phone that's fine

## Not confirmed

- Whether today's domain controllers still don't count the last two passwords. It's documented for older ones, and reports since then disagree. No cause depends on it. One note says “usually”, and not to rely on it
- That the event names the mail server when it was a phone. Several sources say so, and none of them is Microsoft
- That Credential Manager shows when a saved password was last changed. A screenshot does, and Microsoft's pages don't mention it
- `cmdkey`'s exact output, the exact spacing of `quser`, and the order of the last fields of `Get-ADDefaultDomainPasswordPolicy`
- Nobody has run the lab on a real server

## How it plays

- A blind playtester finished all three rounds and named every cause. The third round's twist was what they'd keep.
- They had half guessed it, because the first two rounds had used up the other places. The mixed shift is the answer to that.
- The re-check at the end lets half an hour go by. After an unlock and nothing else, the account locks again in eleven minutes.
