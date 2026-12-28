# 6. This classroom PC won't let me in

**Spoilers.** Id `pc-wont-let-me-in`. Session 10.

**Teaches:** find out exactly what's refusing, and compare with someone or somewhere it works.

**Caller:** Dana. "The teaching PC in Room 12 won't let me in." She doesn't say into *what*.

**Chain:** Be on the network (Cable) → Find the domain (Domain controller) → Be known to the domain (Computer account) → Accept the person (User account) → Have the right time (Clock)

| Round | Cause | Early split | Deciding check |
|---|---|---|---|
| Guided | The PC has lost its trust with the domain after being restored from an old image | Nobody can sign in there, and Dana is fine elsewhere | The message on screen, then `Test-ComputerSecureChannel` returns False |
| With hints | The PC is off the network. People who have used it before can still get in | Priya can sign in and Dana can't | The network cable is in a dead socket |
| On your own | The clock went back years after a power cut, and the service that would correct it had been turned off | Dana *can* sign in to Windows. It's the learning site that refuses | The date on the PC, and the time service's start type |

**Why it works:** in the second round, "it works for Priya" makes everyone suspect Dana's account. Windows remembers people who have signed in before and lets them in without the network.

**Tempting wrong answers:** resetting Dana's password. Blaming the site's certificate in the third round.

## A trap for the author

It's widely repeated that a wrong clock stops people signing in to a domain. Microsoft's own notes say otherwise for sign-in: the domain controller sends back the right time, and the PC tries again with it. They were written for older versions, so treat the question as open rather than settled. [Microsoft](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2003/cc780011(v=ws.10))

So this ticket uses a symptom that's certain. With the date years out, every secure site shows a date warning. Don't claim that Windows sign-in fails because of the clock unless you've confirmed it.

## Checked

Against the linked pages, in December 2026. Nobody has tried any of it on real Windows.

- The broken trust message, word for word, and an older password on the PC as a listed cause. The PC changes its own password every 30 days. [Microsoft](https://learn.microsoft.com/en-us/troubleshoot/windows-server/windows-security/broken-trust-relationship-domain-joined-device-its-domain-secure-channel-issues)
- `Test-ComputerSecureChannel` gives True or False, and `-Repair -Credential` works from the PC's own administrator with a domain account that's allowed to do it. [Microsoft](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/test-computersecurechannel) Microsoft's steps for an old image end with a restart, so the console says to restart, and the last test does. [Microsoft](https://learn.microsoft.com/en-us/troubleshoot/windows-server/windows-security/active-directory-has-newer-password-value-than-client-device)
- Windows keeps ten saved sign-ins by default. [Microsoft](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/interactive-logon-number-of-previous-logons-to-cache-in-case-domain-controller-is-not-available) A PC may also use one with the network up, so somebody getting in on a PC they've used before proves nothing about the domain. The last test uses Marcus, who's new to that PC.
- A PC in a domain accepts a correction of any size, so with the time service on, the clock would have put itself right. That's why the third round needs two faults. Outside a domain the limit is 15 hours. [Microsoft](https://learn.microsoft.com/en-us/windows-server/networking/windows-time-service/windows-time-service-tools-and-settings)
- In a domain the time service starts even when it's set to Manual. Only Disabled stops it. [Microsoft](https://learn.microsoft.com/en-us/troubleshoot/windows-client/active-directory/w32time-not-start-on-workgroup)
- Windows 11 also learns the time from secure connections, and Windows Server 2025 doesn't, so the lab allows for both. [Microsoft](https://learn.microsoft.com/en-us/troubleshoot/windows-server/active-directory/sts-recommendations-for-windows-server)
- With the clock far behind, Chromium shows a page about the clock instead of the usual warning, with these words and `NET::ERR_CERT_DATE_INVALID`. [Chromium](https://raw.githubusercontent.com/chromium/chromium/main/components/security_interstitials_strings.grdp)

## Not confirmed

- That Windows 11 signs Dana in with its clock eight years behind. Old notes say that the PC tries again with the domain controller's time, and she has a saved sign-in there as well, so there are two ways in. Try it on a real PC first if anyone can.
- “We can't sign you in with this credential because your domain isn't available” is quoted word for word by people on Microsoft's own forum. No reference page has it.
- What ping, `ipconfig` and `w32tm /query` print with no cable. The words are the ones people quote.
- What a real PC's clock says after its battery has died. It depends on the PC. 2019 is ours.

## How it plays

- The clock comes last in the chain, because Windows can let people in without it, and a secure site can't be opened. It used to come before the person, and then a broken step was followed by one that worked.
- “It works for Priya” is the trap of the second round, and the playtester said it's what they'll remember. Keep the network icon on the sign-in screen: it's what gives it away.
- The first test at the end is the caller's whole morning, signing in and then opening the site, so it fits all three rounds.
