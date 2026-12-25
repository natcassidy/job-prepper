# 2. I can't connect from home

**Spoilers.** Id `cant-connect-from-home`. Session 6.

**Teaches:** a certificate has to pass three tests: made out to the name you asked for, from an issuer this computer trusts, and in date. Each round fails one. That's the order Windows' own window shows them in, so the ticket keeps to it.

**Caller:** Elena. "The VPN won't connect, and I've got a class at ten."

**Chain:** Get online (Home internet) → Find the gateway (DNS) → Reach it (Port 443) → Trust it (Certificate) → Sign in (Account) → Reach the centre (Inside network)

| Round | Cause | Affected | Deciding check |
|---|---|---|---|
| Guided | The VPN server's certificate expired overnight | Everyone working remotely | The certificate's end date was yesterday. The code is `0x800B0101` |
| With hints | Elena's replacement laptop was never joined to the domain, so it doesn't trust the centre's own issuer | One person | The issuer isn't on the laptop's list. The code is `0x800B0109` |
| On your own | The certificate put in last week, when the server was rebuilt, was made out to `vpn01.centre.test`, but people connect to `vpn.centre.test` | Everyone working remotely | The name on the certificate. The code is `0x800B010F` |

**Dates:** 10 March, 14 April and 12 May 2026, all Tuesdays. The certificate from the first round is still there in the second. In the third, the server has been rebuilt.

One check, opening the certificate the server shows, decides all three. All three break the same step, on purpose: the lesson is what's inside it.

**Tempting wrong answers:** "It was only just renewed, so it can't be the certificate." Changing the laptop's clock so an expired certificate looks valid. Adding the issuer to Elena's own trusted list, which the VPN doesn't read. Pointing one laptop at the other name.

**What the playtester said after the Guided round,** without being asked: "A certificate gets three tests: is it in date, do I trust who issued it, is it made out to the name I asked for."

**Fixes:** request a new certificate for the name people use, choose it for the VPN service and restart that. Or add the issuer to the *computer's* trusted roots, and finish the laptop's setup later.

**Prevention:** an alert 30 days before expiry. A laptop checklist. A test connection from outside after every renewal.

**Lab:** certificates on a web server, with no VPN. See D36.

## Checked

The pages on learn.microsoft.com were opened, and each line checked against them. Richard Hicks's blog and Microsoft's list of roots were read as search extracts.

- **What each code means:** `0x800B0101` the certificate has expired, `0x800B0109` the issuer's root isn't installed on the client, `0x800B010F` the name doesn't match. The issuer has to be in the *computer's* store, and joining the domain normally puts it there. [Microsoft RRAS blog](https://learn.microsoft.com/en-us/archive/blogs/rrasblog/how-to-debug-sstp-specific-connection-failures)
- **The words for each code,** letter for letter: [the three certificate ones](https://learn.microsoft.com/en-us/windows/win32/com/com-error-codes-4), [a refused connection](https://learn.microsoft.com/en-us/windows/win32/debug/system-error-codes--1000-1299-) and [a name that isn't found](https://learn.microsoft.com/en-us/windows/win32/rras/routing-and-remote-access-error-codes)
- **The event:** Application log, source RasClient, ID 20227, with the code as an ordinary signed number. [Microsoft](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-r2-and-2008/cc733854(v=ws.10)), and [Richard Hicks](https://directaccess.richardhicks.com/tag/routing-and-remote-access-service/page/6/) for -2146762495
- **The name on it is the one people connect to,** which can differ from the server's own. [Microsoft](https://learn.microsoft.com/en-us/windows-server/remote/remote-access/tutorial-aovpn-deploy-create-certificates)
- **The certificate is checked before anyone signs in.** [Microsoft RRAS blog](https://learn.microsoft.com/en-us/archive/blogs/rrasblog/how-sstp-based-vpn-connection-works)
- **Choosing the certificate:** Routing and Remote Access > the server's Properties > Security > SSL Certificate Binding. It takes a restart of the `RemoteAccess` service. [Richard Hicks](https://directaccess.richardhicks.com/2022/02/10/always-on-vpn-sstp-certificate-renewal)
- **That restart disconnects people.** [Microsoft](https://learn.microsoft.com/en-us/previous-versions/tn-archive/dd897119(v=technet.10))
- **On Windows Server 2025 it can hang** once someone has connected. One well-known specialist reports this, and Microsoft's own list of known issues doesn't have it. [Richard Hicks](https://directaccess.richardhicks.com/2026/03/03/remoteaccess-service-hangs-in-windows-server-2025/)
- **Request New Certificate** is under All Tasks on Personal, in the computer's certificates. A name of your choosing needs a template that allows it. [Microsoft](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-R2-and-2008/ff625722(v=ws.10))
- **"Windows does not have enough information to verify this certificate"** goes with an issuer Windows can't find. [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/2196170/certificate-issue-windows-does-not-have-enough-inf)
- **Signing in fails when a clock is more than five minutes out,** by default. That's the Kerberos limit. [Microsoft](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/maximum-tolerance-for-computer-clock-synchronization)
- **The two Microsoft roots** in the trusted list have their real thumbprints and end dates. [Microsoft](https://microsoft.com/pkiops/docs/repository.htm)

## True here, not everywhere

- **There are more than three tests.** Windows can also ask whether the certificate has been withdrawn, and it has to be one meant for servers. A laptop outside that can't reach the centre's list of withdrawn certificates fails with `0x80092013`. Here it can reach it. The ticket says three matter most, not that there are only three.
- **The centre issues its own certificate for the VPN.** Many places buy that one, so that any laptop trusts it. The With hints round couldn't happen there.
- **The laptop trusts the issuer through joining the domain.** Device management can do the same job.

## Not confirmed

Nothing a learner decides depends on these. They'd be worth ten minutes with a Windows 11 laptop.

- The exact words on the Windows 11 VPN page. "Can't connect to" and the message are both real, but not seen together on that page.
- "This certificate has expired or is not yet valid" at the top of the certificate window. Close variants were seen.
- The certificate window says nothing about a wrong name. It isn't told which name was asked for, so it can't. No source says so in words.
- That "not enough information to verify" means an unknown issuer. The answer on Microsoft's own forum points there without saying it outright.
- What `Import-Certificate` prints, and the error when a VPN connection's name is wrong.
- In the lab: that IIS Manager offers a certificate that's about to run out, and what `certutil -error` prints for these three codes.
