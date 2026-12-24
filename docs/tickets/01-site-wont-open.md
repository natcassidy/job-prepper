# 1. The learning site won't open

**Spoilers.** Id `site-wont-open`. Sessions 2 to 4.

The full ticket is written: `docs/reference/site-wont-open.ts`. This page is the thinking behind it.

**Teaches:** who's affected tells you where to look.

| Round | Cause | Affected | Deciding check |
|---|---|---|---|
| Guided | The DNS record still has the old address after a server move | Everyone | The DNS server itself gives out the old address |
| With hints | Dana's laptop has a leftover hosts file entry from testing | One person | The laptop's own list has a line for the site |
| On your own | Room 12's PCs were set up with a public DNS server | One room | `ipconfig /all` shows 8.8.8.8 |

**Why it works:** all three are "DNS problems" with the same opening, and each has a different scope. In the Guided round the first fix isn't enough: the laptop still holds a saved answer. That surprise is the best lesson in the ticket, so don't smooth it over.

**Tempting wrong answer:** adding the new address to the hosts file. It works at once, for one person, and it creates the With hints cause for somebody later.

## Checked

- Windows looks in its saved answers, then the hosts file, then asks a DNS server. A hosts entry is returned as an ordinary answer. [Microsoft](https://learn.microsoft.com/en-us/troubleshoot/windows-client/networking/troubleshoot-dns-client-resolution-issues)
- `nslookup` only asks DNS servers. `Resolve-DnsName` follows the same route as Windows apps, so the two can disagree. [Microsoft networking blog](https://techcommunity.microsoft.com/blog/networkingblog/resolve-dnsname-vs-nslookup-in-windows/4483858)
- `Resolve-DnsName` has `-DnsOnly`, `-NoHostsFile`, `-CacheOnly` and `-Server`. [Microsoft](https://learn.microsoft.com/en-us/powershell/module/dnsclient/resolve-dnsname)

## Check before building

- Whether editing the hosts file takes effect at once, or needs the saved answers cleared too
- Exact `nslookup` wording when a public server doesn't know the name
- Exact browser wording and codes for "no address" and "timed out" in current Edge and Chrome
- `Remove-DnsServerResourceRecord` and `Add-DnsServerResourceRecordA` parameters
- Full `Test-NetConnection` output. The throwaway version left out some fields
- The Room 12 fix is shown on one PC. Say clearly that every PC in the room needs it
