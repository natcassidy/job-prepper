# 5. My account keeps locking

**Spoilers.** Id `account-keeps-locking`. Session 10.

**Teaches:** a lockout is a symptom. Something is still using the old password, and unlocking the account doesn't stop it.

**Caller:** Priya. "You unlocked me an hour ago and it's happened again." Her password has changed three times since Monday, and she says so only if asked what changed.

**Chain:** For her account to stay open, the right password has to be in use: In the domain (Active Directory) → On her laptop (Saved passwords) → On other computers (Open sessions) → On her phone (Mail)

It's a set of places more than a sequence. The picture is still a chain (D53), and the Guided round says why it jumps.

| Round | Cause | Deciding check |
|---|---|---|
| Guided | She's still signed in on a Room 12 PC since Friday, before the changes | The lockout event names that PC |
| With hints | Her own laptop has the old password saved for a shared folder | The event names her laptop, and the saved password is listed there |
| On your own | Her phone's mail app still has the old password | The event names the *mail server*, not the phone |

**Why it works:** in the third round the obvious reading of the evidence is wrong. The event names whichever machine passed the bad password on.

**Tempting wrong answers:** unlocking again and hoping. Resetting the password, which adds more places with an old one. Raising the number of allowed attempts.

**Fixes:** sign her out there, update the saved password, or update the phone. *Then* unlock.

**Prevention:** a short list to work through when changing a password: phone, saved passwords, other PCs.

**Escalate** if the event names a computer nobody recognises. That could be an attack. It's offered as a cause and isn't true here.

## Why three changes

A domain controller refuses a wrong password that matches one of the last two, and doesn't count it. So a single change of password doesn't lock anyone out, whatever most guides say. [Microsoft](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2003/cc780271(v=ws.10)) Here the old one ran out on Monday, Priya forgot the new one, Sam gave her another on Tuesday, and she had to change that at once. Anything that still has last week's is three behind. The rule is in `src/world/passwords.ts`.

@@CHECKED@@

## How it plays

- The Guided round goes from the log straight to the PC it names, which is the third place. It says why.
- Unlocking first is offered, and it works for an hour. The second test at the end is the account an hour later, so that nobody can close the ticket on it.
- Every place exists in every round and has a date. Comparing that date with the last change of password is the whole skill.
