# 5. My account keeps locking

**Spoilers.** Id `account-keeps-locking`. Session 10.

**Teaches:** a lockout is a symptom. Something is still using the old password, and unlocking the account doesn't stop it.

**Caller:** Priya. "You unlocked me an hour ago and it's happened again." Her password has changed three times since Monday, and she says so only if asked what changed.

**Chain:** For her account to stay open, the right password has to be in use: In the domain (Active Directory) → On her laptop (Saved passwords) → On other computers (Open sessions) → On her phone (Mail)

It's a set of places more than a sequence. So the steps have no cable between them (D53), and the Guided round says why it jumps.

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

## Checked

Against Microsoft's pages, by a second pair of eyes, in December 2026. The links are in the ticket's sources and here.

- Event 4740: its lines, its wording and what Caller Computer Name holds. The name can be a go-between.
- A disconnected session, a saved password and a phone are all on Microsoft's list of common causes.
- The count goes back to 0 after the observation window, and also when [the right password is used](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-sams/88decaa2-40f0-4476-8d63-c64919ee0344).
- Ten tries five minutes apart take under an hour and never leave a gap of half an hour, so round three adds up.
- Errors 1326 and 1909, word for word. A threshold of 0 means that accounts never lock.
- A phone's mail app signs in at the mail server with a plain name and password by default, and the mail server asks the domain.
- 401 means refused, and not always because of a wrong password. So the ticket goes by the ones from before the account locked.
- Windows has no setting that signs people out of a PC after an hour without use. It only locks. So the write-up restarts the classroom PCs in the evening.

## Not confirmed

- That the last two passwords still don't count on Server 2025. The page is about Server 2003, and nothing newer says otherwise. Three changes is enough either way.
- That Windows prefers a saved password to the one she signed in with. Two of Microsoft's pages say so and one says the reverse. The lab would show it.
- How often a refused phone tries again. Every five minutes is ours.
- How soon the domain notices, and refuses a phone that was connected when the account locked. [It can take hours](https://learn.microsoft.com/en-us/troubleshoot/exchange/client-connectivity/eas-devices-still-sync-with-disabled-account). In the ticket it's at once.
- In rounds one and two her phone has the right password and signs in now and then, which would set the count back. So a real session would have to use up its ten tries in a burst. The ticket says that the count goes back, and doesn't go into this.
- The exact columns of `quser` and the words of `cmdkey /delete`, and how Credential Manager writes a date.
- The whole lab. Nobody has run it, and it depends on Windows using a saved password for 127.0.0.1.

## How it plays

- The Guided round goes from the log straight to the PC it names, which is the third place. It says why.
- Unlocking first is offered, and it works for an hour. The second test at the end is the account that afternoon, so that nobody can close the ticket on it.
- Every place exists in every round and has a date. Comparing that date with the last change of password is the whole skill.
