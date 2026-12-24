# 2. I can't connect from home

**Spoilers.** Id `cant-connect-from-home`. Session 6.

**Teaches:** a certificate has to pass three tests: in date, from an issuer this computer trusts, and made out to the name you asked for. Each round fails one.

**Caller:** Elena. "The VPN won't connect. I've got a class at ten."

**Chain:** Get online (Home internet) → Find the gateway (DNS) → Reach it (Port 443) → Trust it (Certificate) → Sign in (Account) → Reach the centre (Inside network)

| Round | Cause | Affected | Deciding check |
|---|---|---|---|
| Guided | The VPN server's certificate expired overnight | Everyone working remotely | Error `0x800B0101`, and the certificate's end date was yesterday |
| With hints | Elena's replacement laptop was never joined to the domain, so it doesn't trust the centre's own issuer | One person | Error `0x800B0109`, and the issuer is missing from the laptop's trusted roots |
| On your own | A certificate renewed last week was made out to `vpn01.centre.test`, but people connect to `vpn.centre.test` | Everyone working remotely | Error `0x800B010F`, and the name on the certificate |

**Tempting wrong answers:** "It was only just renewed, so it can't be the certificate." Changing the laptop's clock so an expired certificate looks valid.

**Fixes:** renew and assign the certificate to the VPN service. Install the issuer in the *computer's* trusted roots, ideally by finishing the laptop's normal setup. Reissue with the name people actually use.

**Prevention:** an alert 30 days before expiry. A laptop checklist. A test connection from outside after every renewal.

## Checked

- `0x800B0101` means the server's certificate has expired. `0x800B0109` means the issuer's root isn't installed on the client, typically because it isn't joined to the domain. `0x800B010F` means the name connected to doesn't match the certificate. [Microsoft RRAS blog](https://learn.microsoft.com/en-us/archive/blogs/rrasblog/how-to-debug-sstp-specific-connection-failures)
- Both ends use the *computer* certificate store: Personal on the server, Trusted Root Certification Authorities on the client. Same source.
- `0x800B0101` is `CERT_E_EXPIRED`. Logs may show it as the decimal -2146762495. [Richard Hicks](https://directaccess.richardhicks.com/tag/routing-and-remote-access-service/page/6/)

The Microsoft post is old and archived. The codes are still in use, but confirm the console steps on a current version.

## Check before building

- What the Windows 11 VPN screen shows for each code, word for word
- Which event log and event the client writes, and what it looks like
- Where the certificate is assigned in the Routing and Remote Access console, and the PowerShell equivalent
- Whether restarting the VPN service drops people who are connected. If so, that belongs in the fix's risk
- That port 443 answers normally in all three rounds, which rules out the firewall

**Lab:** a server with Routing and Remote Access set up for SSTP and a certificate you issue yourself. If that proves too long for one sitting, make the lab about reading certificates and leave the VPN out.
