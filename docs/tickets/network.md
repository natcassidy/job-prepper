# The network, and its seven faults

**Spoilers.** This isn't a ticket. It's the Network screen: `src/network/` and `src/ui/network/`. D65 says how it differs. Built.

**Teaches:** what an address, a VLAN, a route, a name, a lease and a firewall rule each do, by opening the device that has them. And one habit: test outwards from the caller, and follow the first thing that fails.

## The healthy network

| Device | Where | What it does |
|---|---|---|
| `RM12-TEACH`, 10.20.12.5 | Room 12, `sw01` port 3 | The PC most callers have trouble with |
| `RM12-01`, 10.20.12.20 | Room 12, `sw01` port 4 | A neighbour to compare it with |
| `LT-DANA`, 10.20.8.51 | Staff room, `sw01` port 6 | Another VLAN, and it always works |
| `sw01` | Cupboard | VLAN 8 is the staff room and VLAN 12 is Room 12. Port 8 is the trunk to `rt01`. Ports 1, 2, 5 and 7 are spare: off, and in VLAN 1 |
| `rt01` | Cupboard | The gateway of both VLANs, 10.20.8.1 and 10.20.12.1. It passes DHCP on to `dns01` |
| `fw01` | Server room | Joined to `rt01` by 10.20.255.0/30. Rules are read from the top, and what no rule fits is denied |
| `dns01`, 10.20.0.10 | Server room | DNS and DHCP |
| `lms01`, 10.20.4.32 | Server room | The learning site, on port 443 |

It has no way out to the internet. Nothing in it pretends otherwise.

## The faults

A call is over when the site opens again in the caller's browser.

| Call | What's wrong | The deciding test | What fixes it |
|---|---|---|---|
| 1 | Cable 12-03 has come out of port 3 of `sw01` | `ipconfig` says Media disconnected, and the cable is in at the PC | Plug it in again, or set up a spare port for it |
| 2 | The PC's address was typed in, without a gateway | It can ping its neighbour, and nothing in another network | Go back to automatic, or type 10.20.12.1 |
| 3 | The trunk on port 8 carries VLAN 8 only | Room 12 can't ping its gateway, and the staff room uses the same cable | Let the trunk carry VLAN 12 |
| 4 | The DHCP scope for Room 12 is full | 169.254 on the PC, a proper address next door, and none free on `dns01` | A longer range, or a lease removed, and then `ipconfig /renew` |
| 5 | `fw01` has a route to 10.20.21.0 instead of 10.20.12.0 | `tracert` stops after `rt01`, and `rt01` itself gets an answer from `lms01` | Add the right route |
| 6 | The cable was moved to port 5, which is in VLAN 1 | 169.254 with the light on, and a neighbour in VLAN 12 | Put port 5 in VLAN 12, and renew or replug |
| 7 | An old rule at the top of the firewall blocks Room 12 from the site | Ping answers and port 443 doesn't, from Room 12 only | Turn the rule off, or move it down |

**Pairs worth comparing.** 4 and 6 both show 169.254, and the neighbour's port tells them apart. 3 and 5 both take out a whole room, and the gateway tells them apart.

**Tempting wrong answers:** taking a light for a working connection (6). Giving the PC a typed address that happens to work, which hides the real trouble (4 and 6). Looking only at the way there, and not at the way back (5). Allowing more on the firewall below the rule that blocks (7).

## Checked

- “Reply from [its own address]: Destination host unreachable.” counts as received, with 0% loss. [Real output](https://github.com/danielzzz/node-ping/issues/17). It means that ARP got no answer. [Microsoft](https://raw.githubusercontent.com/MicrosoftDocs/SupportArticles-docs/main/support/windows-server/networking/troubleshoot-tcp-ip-communication-guidance.md)
- `tracert`: the heading, “reports: Destination net unreachable.” and “Trace complete.” [Microsoft](https://raw.githubusercontent.com/MicrosoftDocs/SupportArticles-docs/main/support/windows-server/networking/trace-route-troubleshoot-tcp-ip-problems.md)
- `Test-NetConnection` when it fails: both warnings, their order, the fields and the spacing. [Real output](https://github.com/Azure-Samples/azuresandbox/issues/145). The names of the statuses are [.NET's](https://raw.githubusercontent.com/dotnet/dotnet-api-docs/main/xml/System.Net.NetworkInformation/IPStatus.xml)
- `nslookup` when nothing answers: one timeout, the server, four more, and “timed-out”. [1](https://github.com/pi-hole/pi-hole/issues/4187), [2](https://github.com/OutlineFoundation/outline-apps/issues/1777), [3](https://github.com/amnezia-vpn/amnezia-client/issues/2655)
- `arp -a`: the heading, the types and the 224.0.0.22 row. [Real output](https://github.com/kellyjonbrazil/jc/issues/1014)
- `route print`: On-link, the order of the rows, 331 for loopback, and Default under Persistent Routes. [Real output](https://github.com/microsoft/Windows-Containers/issues/386). A metric of 25 for a gigabit card. [Microsoft](https://raw.githubusercontent.com/MicrosoftDocs/SupportArticles-docs/main/support/windows-server/networking/automatic-metric-for-ipv4-routes.md)
- What Chrome says with no network, no answer and a refusal. [Its strings](https://raw.githubusercontent.com/chromium/chromium/main/components/error_page_strings.grdp). When the DNS server is silent and there's no way out to a public one, it says “No internet” and `DNS_PROBE_FINISHED_NO_INTERNET`. [How it decides](https://raw.githubusercontent.com/chromium/chromium/main/chrome/browser/net/dns_probe_service_factory.cc)
- A lease lasts a set time, and the address stays taken until then. [Microsoft](https://raw.githubusercontent.com/MicrosoftDocs/windowsserverdocs/main/WindowsServerDocs/networking/technologies/dhcp/dhcp-top.md)

- A computer checks an address before it takes it, and turns down one that's in use. The server then lists it as `BAD_ADDRESS`. [Microsoft](https://raw.githubusercontent.com/MicrosoftDocs/SupportArticles-docs/main/support/windows-server/networking/event-4199-windows-client-cannot-get-ip-address-dhcp-server.md)

## Not confirmed

These are used, and nobody has seen them on a real machine or an opened page yet.

- The metric of 281 for a gateway that was typed in. One informal guide gives it
- “General failure” for a PC with a 169.254 address and no gateway, and how `tracert` lays that row out
- What `Test-NetConnection` prints when it works, and after a failed look-up. When the PC has no way to send at all, the console says so in a note and prints nothing
- The messages of `ipconfig /renew` when it fails
- The labels in Windows Settings, and Edge's own wording
- Whether `arp -a` always goes in order of address
- Clients renew a lease by asking the server directly, so the firewall allows DHCP from both rooms and not only from the router. The standard that says so, RFC 2131, couldn't be opened

**What real ones do differently.** Many firewalls stay silent in a trace and don't say “unreachable”. Windows' own firewall usually stops a ping from the PC next door. The screen says both.

**The device pages** are plain tables, and look like no particular maker's. Real switches and routers show the same columns under other names.

## How it plays

- A blind playtester finished all seven without hints, in 8 to 15 steps each. Calls 3, 5 and 6 felt like real work.
- Call 1 gave itself away at the PC, which said that the far end of its cable was loose. Now the learner has to follow the cable.
- In call 5, the caller had already checked the address and the gateway. In call 7, they mentioned the exams.
- In calls 4 and 6, the right fix looked wrong until the PC asked for an address again. The screen now says that it hasn't.
- In call 6, putting the port in the staff VLAN works, and ends the call. It's named as something to tidy up.
