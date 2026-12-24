# 1. The learning site won't open

**Spoilers.** Id `site-wont-open`. Sessions 2 to 4.

The full ticket is written: `src/tickets/site-wont-open.ts`. This page is the thinking behind it.

**Teaches:** who's affected tells you where to look.

| Round | Cause | Affected | Deciding check |
|---|---|---|---|
| Guided | The DNS record still has the old address after a server move | Everyone | The DNS server itself gives out the old address |
| With hints | Dana's laptop has a leftover hosts file entry from testing | One person | The laptop's own list has a line for the site |
| On your own | Room 12's PCs were set up with a public DNS server | One room | `ipconfig /all` shows 8.8.8.8 |

**Why it works:** all three are "DNS problems" with the same opening, and each has a different scope. In the Guided round the first fix isn't enough: the laptop still holds a saved answer. That surprise is the best lesson in the ticket, so don't smooth it over.

**Tempting wrong answer:** adding the new address to the hosts file. It works for one person, and it creates the With hints cause for somebody later.

## Checked

- Windows looks in its saved answers, then the hosts file, then asks a DNS server. A hosts entry is returned as an ordinary answer. [Microsoft](https://learn.microsoft.com/en-us/troubleshoot/windows-client/networking/troubleshoot-dns-client-resolution-issues)
- `nslookup` only asks DNS servers. `Resolve-DnsName` follows the same route as Windows apps, so the two can disagree. [Microsoft networking blog](https://techcommunity.microsoft.com/blog/networkingblog/resolve-dnsname-vs-nslookup-in-windows/4483858)
- `Resolve-DnsName` has `-DnsOnly`, `-NoHostsFile`, `-CacheOnly` and `-Server`. `-DnsOnly` leaves out two older ways of finding a name, LLMNR and NetBIOS. It doesn't skip the saved answers or the hosts file. [Microsoft](https://learn.microsoft.com/en-us/powershell/module/dnsclient/resolve-dnsname)
- `Add-DnsServerResourceRecordA` and `Remove-DnsServerResourceRecord` take the zone, then the name. Remove deletes every matching record unless it's given the data, and `-Force` skips the question. [Add](https://learn.microsoft.com/en-us/powershell/module/dnsserver/add-dnsserverresourcerecorda), [Remove](https://learn.microsoft.com/en-us/powershell/module/dnsserver/remove-dnsserverresourcerecord)
- `nslookup` says "Non-existent domain" when a server answers that there's no such name, and "DNS request timed out" when nothing answers. [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/1612202/azure-vms-cannot-access-internet-even-after-nsg-ru)
- Chrome's wording and codes come from Chromium's own text. Edge says "Hmm… can't reach this page" instead.
- Browsers check the certificate's list of names and ignore its subject, so the check shows the list. [Eric Lawrence](https://textslashplain.com/2017/03/10/chrome-deprecates-subject-cn-matching/)

The pages on learn.microsoft.com were opened in session 6, and each line checked against them. The two blogs, and what Chrome and Edge say, are from search extracts.

## Not confirmed

Nothing a learner decides depends on these, but they'd be worth ten minutes with a Windows VM.

- **Edge has a DNS client of its own** unless a [policy](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-policies/builtindnsclientenabled) turns it off. It may not use the answers Windows has saved, so a real browser might recover before `/flushdns`, or hold on for longer. The ticket assumes the centre has it turned off, and says that browsers can keep answers of their own.
- Whether a hosts file edit always works at once.
- Whether `ipconfig /flushdns` needs an administrator. The ticket says it might.
- The exact spacing of `Resolve-DnsName`, and how Windows writes AM and PM in English (Canada).

```
Resolve-DnsName lms.centre.test
Test-NetConnection 10.20.4.15 -Port 443
[cultureinfo]::GetCultureInfo('en-CA').DateTimeFormat.PMDesignator
```
