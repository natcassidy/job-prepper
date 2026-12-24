# 6. This classroom PC won't let me in

**Spoilers.** Id `pc-wont-let-me-in`. Session 10.

**Teaches:** find out exactly what's refusing, and compare with someone or somewhere it works.

**Caller:** Dana. "The teaching PC in Room 12 won't let me in." She doesn't say into *what*.

**Chain:** Reach the network (Cable) → Find a domain controller (Network) → Be trusted by it (Computer account) → Agree on the time (Clock) → Accept the person (User account)

| Round | Cause | Early split | Deciding check |
|---|---|---|---|
| Guided | The PC has lost its trust with the domain after being restored from an old image | Nobody can sign in there, and Dana is fine elsewhere | The message on screen, then `Test-ComputerSecureChannel` returns False |
| With hints | The PC is off the network. People who have used it before can still get in | Priya can sign in and Dana can't | The network cable is in a dead socket |
| On your own | The clock went back years when the PC's battery died | Dana *can* sign in to Windows. It's the learning site that refuses | The date on the PC |

**Why it works:** in the second round, "it works for Priya" makes everyone suspect Dana's account. Windows remembers people who have signed in before and lets them in without the network.

**Tempting wrong answers:** resetting Dana's password. Blaming the site's certificate in the third round.

## A trap for the author

It's widely repeated that a wrong clock stops people signing in to a domain. Microsoft's own notes say otherwise for sign-in: the domain controller sends back the right time, and the PC tries again with it. They were written for older versions, so treat the question as open rather than settled. [Microsoft](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2003/cc780011(v=ws.10))

So this ticket uses a symptom that's certain. With the date years out, every secure site shows a date warning. Don't claim that Windows sign-in fails because of the clock unless you've confirmed it.

## Checked

- The default allowed clock difference is 5 minutes. [Microsoft](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/maximum-tolerance-for-computer-clock-synchronization)
- `NET::ERR_CERT_DATE_INVALID` can mean the certificate has expired, isn't valid yet, or that this device's clock is wrong. [SSL Dragon](https://www.ssldragon.com/how-to/fix-ssl-errors/net-err-cert-authority-invalid/)

## Check before building

- Both sign-in messages on Windows 11, word for word: broken trust, and domain not available
- `Test-ComputerSecureChannel -Repair`: what it needs, and that it works from a local administrator account
- How many past sign-ins Windows remembers by default
- Whether `w32tm /resync` refuses a correction of several years. [Microsoft](https://support.microsoft.com/en-us/kb/884776) describes limits on large changes. If it refuses, setting the date by hand first is part of the fix
- What Edge shows when the clock is far behind. It may be a page about the clock rather than the certificate
