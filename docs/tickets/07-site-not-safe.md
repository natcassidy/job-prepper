# 7. It says the site isn't safe

**Spoilers.** Id `site-not-safe`. Session 9.

**Teaches:** the browser's error code names the test that failed. Read it before doing anything else.

**Caller:** Marcus. "The browser says the learning site isn't safe. Should I just click through?"

**Chain:** Right name (Name) → In date (Validity) → Trusted issuer (Root) → Nothing missing in between (Intermediate) → The site uses the right one (Binding)

| Round | Cause | Affected | Deciding check |
|---|---|---|---|
| Guided | An old link in a welcome email uses the short name `https://lms/` | Anyone who uses that link | `NET::ERR_CERT_COMMON_NAME_INVALID`, and the full name works |
| With hints | The certificate was renewed, but the site is still using the old one | Everyone, since midnight | `NET::ERR_CERT_DATE_INVALID`, while a new certificate sits unused on the server |
| On your own | The server doesn't send the intermediate certificate | Some devices only | `NET::ERR_CERT_AUTHORITY_INVALID` on the devices that don't already have it |

**Why it works:** ticket 2 introduced the three tests. This one comes back to them from the browser's side and adds two that catch out experienced people.

**Tempting wrong answers:** clicking through. Renewing again in the second round. "It works on mine" in the third.

**Fixes:** correct the link, or add the short name to the certificate next time. Point the site at the new certificate. Install the intermediate on the server, not on each device.

**Prevention:** after every renewal, open the site from a device that has never seen it.

## Checked

- `COMMON_NAME_INVALID`: issued for a different name. `DATE_INVALID`: expired, not yet valid, or the device's clock is wrong. `AUTHORITY_INVALID`: the issuer isn't trusted or the chain can't be completed. [SSL Dragon](https://www.ssldragon.com/how-to/fix-ssl-errors/net-err-cert-authority-invalid/), [DigiCert](https://knowledge.digicert.com/troubleshooting/ssl-certificate-browser-errors)
- A missing intermediate gives `AUTHORITY_INVALID`. [SSL.com](https://ssl.com/guide/troubleshooting-ssl-tls-browser-errors-and-warnings/)

## Check before building

- **Which devices really fail in the third round.** Some browsers fetch or remember a missing intermediate and show no error. The split between working and failing devices has to be true, so confirm it for current Edge, Chrome, Firefox, iOS and Android
- Where a site's certificate is chosen in IIS, and the PowerShell for reading it
- Current wording of the warning pages
