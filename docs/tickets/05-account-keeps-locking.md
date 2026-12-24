# 5. My account keeps locking

**Spoilers.** Id `account-keeps-locking`. Session 10.

**Teaches:** a lockout is a symptom. Something is still using the old password, and unlocking the account doesn't stop it.

**Caller:** Priya. "You unlocked me an hour ago and it's happened again." She changed her password yesterday, and says so only if asked what changed.

**Chain:** every place that signs in as Priya has to use the new password. Account is open (Active Directory) → Her laptop (Saved passwords) → Other PCs (Open sessions) → Her phone (Mail) → Nobody else is trying (Security)

This is a set of places more than a sequence. How the chain shows that is **your call**. Proving steps out of order should feel normal here.

| Round | Cause | Deciding check |
|---|---|---|
| Guided | She's still signed in on a Room 12 PC, with a drive connected using the old password | The lockout event names that PC |
| With hints | Her own laptop has the old password saved for a shared folder | The event names her laptop, and the saved password is listed there |
| On your own | Her phone's mail app still has the old password | The event names the *mail server*, not the phone |

**Why it works:** in the third round the obvious reading of the evidence is wrong. The event names whichever machine passed the bad password on.

**Tempting wrong answers:** unlocking again and hoping. Resetting the password, which adds more places with an old one. Raising the number of allowed attempts.

**Fixes:** sign her out there, update the saved password, or update the phone. *Then* unlock.

**Prevention:** a short list to work through when changing a password: phone, saved passwords, other PCs.

**Escalate** if the event names a computer nobody recognises. That could be an attack. Include this as a cause that's offered but not true here.

## Checked

- Lockouts are logged as event 4740 on a domain controller, with a "Caller Computer Name". [Microsoft](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4740)
- That name isn't always the real source. [Microsoft archive](https://learn.microsoft.com/en-us/archive/blogs/pie/the-source-of-my-account-lockouts-are-my-domain-controllers) When it's blank or unexpected, sign-in is coming through another system. [Petri](https://petri.com/?p=774221)
- `Search-ADAccount -LockedOut` lists locked accounts. `Unlock-ADAccount` unlocks one. [TechTarget](https://www.techtarget.com/searchwindowsserver/tip/How-to-fix-Active-Directory-account-lockouts-with-PowerShell)

## Check before building

- Which domain controller records 4740, and the event's exact layout
- That an open session with an old password really does cause lockouts, and through what
- What the event shows for a phone, given how mail is set up in our world
- The output of `cmdkey /list`
