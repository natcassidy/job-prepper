# 7. It says the site isn't safe

**Spoilers.** Id `site-not-safe`. Session 9.

**Teaches:** the browser's error code names the test that failed. Read it before doing anything else.

**Caller:** Marcus. "The browser says the learning site isn't safe. Should I just click through?"

**Chain:** Get to the server (Connection) → Come from someone trusted (Trusted root) → Have nothing missing in between (Intermediate certificate) → Have the right name (Name) → Be in date (Dates). The last four are in the order the browser reports them

| Round | Cause | Affected | Deciding check |
|---|---|---|---|
| Guided | An old link in a welcome email uses the short name `https://lms/` | Anyone who uses that link | `NET::ERR_CERT_COMMON_NAME_INVALID`, and the full name works |
| With hints | The certificate was renewed, but the site is still using the old one | Everyone, since midnight | `NET::ERR_CERT_DATE_INVALID`, while a new certificate sits unused on the server |
| On your own | The site moved to a new server, and the intermediate certificate wasn't copied | Laptops that trust Centre CA but aren't in the domain | `NET::ERR_CERT_AUTHORITY_INVALID`, and the server's Intermediate list is empty |

**Why it works:** ticket 2 introduced the three tests. This one comes back to them from the browser's side and adds two that catch out experienced people.

**Tempting wrong answers:** clicking through. Renewing again in the second round. "It works on mine" in the third.

**Fixes:** correct the link, or add the short name to the certificate next time. Point the site at the new certificate. Install the intermediate on the server, not on each device.

**Prevention:** after every renewal or move, open the site from a laptop that trusts Centre CA and isn't in the domain.

## Checked

Against Chromium 159, which Edge and Chrome build on, and Microsoft's documentation.

- The browser reports the most serious problem: the issuer, then the name, then the dates. [Chromium](https://raw.githubusercontent.com/chromium/chromium/refs/tags/159.0.8154.112/net/cert/cert_status_flags.cc) The words on the page are its own. [Chromium](https://raw.githubusercontent.com/chromium/chromium/refs/tags/159.0.8154.112/components/ssl_errors_strings.grdp)
- It builds the path from what the server sends, and from Windows' Root and Intermediate lists. [Chromium](https://raw.githubusercontent.com/chromium/chromium/refs/tags/159.0.8154.112/net/cert/internal/trust_store_win.cc) If it can't find an issuer, the code is `AUTHORITY_INVALID`
- **It can also fetch a missing one,** if the certificate gives an address for it, but only over plain `http`. [Chromium](https://raw.githubusercontent.com/chromium/chromium/refs/tags/159.0.8154.112/net/cert_net/cert_net_fetcher_url_request.cc) So the third round is true only because the centre's certificates give no web address. The ticket says so on screen
- A server should send the ones in between, and may leave out the root. [RFC 8446](https://datatracker.ietf.org/doc/html/rfc8446#section-4.4.2) IIS takes them from the computer's own Intermediate list. [Microsoft](https://learn.microsoft.com/en-us/troubleshoot/developer/webapps/iis/www-authentication-authorization/configure-intermediate-certificates)
- A renewed certificate isn't used until the site's binding is changed, unless automatic rebinding is on. [Microsoft](https://learn.microsoft.com/en-us/iis/get-started/whats-new-in-iis-85/certificate-rebind-in-iis85)
- The binding is under Sites, Bindings. [Microsoft](https://learn.microsoft.com/en-us/iis/manage/configuring-security/how-to-set-up-ssl-on-iis) `netsh http show sslcert` reads it
- A computer that isn't in the domain can't use Request New Certificate, so this one uses `certreq`. [Microsoft](https://learn.microsoft.com/en-us/windows-server/identity/ad-cs/request-renew-certificates-certificates-mmc)
- The browser has a certificate window of its own, without Windows' path tab. The ticket shows Windows' window, and says how to get to it

## Not confirmed

- Edge's own wording, where it differs from Chromium's. Its changes aren't public
- That a domain puts its issuing CA's certificate on its own computers. The store it fills is documented. That this certificate goes in it is only in answers on Microsoft's forum
- Whether the server has to be restarted, or the binding chosen again, after the certificate in between is added. The fix says it may
- In the lab, whether removing the binding also clears what `netsh` shows. The lab checks, and says what to do if it doesn't
- Firefox, iOS and Android. The ticket has only Edge and Chrome on Windows
- Nobody has run the lab on a real server

## How it plays

- A blind playtester finished all three rounds and named every cause. After the Guided round they said back that the code names the test that failed.
- The first question asks Marcus not to go past the warning, and says why. Before the playtest he asked for that and never got an answer.
- `lms01` isn't in the domain here. If it were, the third round couldn't happen.
- Elena's laptop has the centre's root, because Sam put it there, and nothing else. It gets the warning in all three rounds, so it's the second thing to prove at the end.
