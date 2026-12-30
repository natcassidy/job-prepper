# Facts

**Spoilers.** Where the output and the behaviour come from, what nobody has confirmed, and what's simpler than the real thing.

Checked in December 2026, from a build machine that can't open cisco.com, learn.microsoft.com or rfc-editor.org. So three grades:

- **Opened:** the page or file was read.
- **Extract:** only a search result's words were seen. Open the page before relying on it for something new.
- **Not confirmed:** used in the app, and nobody has found a source.

## Cisco: sw01 and rt01

Real output is in [ntc-templates](https://github.com/networktocode/ntc-templates/tree/master/tests/cisco_ios). The guides cover IOS 15 and IOS XE, which suits a 2960-X and a 2911.

| What | Grade | Source |
|---|---|---|
| The layout of `show vlan brief`, `show mac address-table`, `show interfaces status`, `show ip interface brief`, `show ip route`, `show cdp neighbors` | Opened | ntc-templates, the folder named after each |
| A port with subinterfaces says “802.1Q Virtual LAN, Vlan ID  1.” and a subinterface has its own number, with nothing after it | Opened | ntc-templates, `show_interfaces/cisco_ios_show_interfaces3.raw` |
| Routes are listed under the old classful networks | Opened | ntc-templates, `show_ip_route/cisco_ios_show_ip_route.raw` |
| The order of the log lines when a cable is pulled | Opened | ntc-templates |
| A router with no route answers “host unreachable”, and not “net” as RFC 1812 asks | Extract | [IP Services](https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-addressing/b-ip-addressing/m_iap-ipserv-xe.html), [ping and traceroute](https://www.cisco.com/c/en/us/support/docs/ios-nx-os-software/ios-software-releases-121-mainline/12778-ping-traceroute.html) |
| Proxy ARP is on by default, and hides a mask that's too wide. That's why rt01 has `no ip proxy-arp` | Extract | [Proxy ARP](https://www.cisco.com/c/en/us/support/docs/ip/dynamic-address-allocation-resolution/13718-5.html) |
| Without `add`, `switchport trunk allowed vlan` replaces the list. All means 1 to 4094 | Extract | [2960-X trunks](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15-2_2_e/vlan/configuration_guide/b_vlan_1522e_2960x_cg/b_vlan_152ex_2960-x_cg_chapter_0100.html) |
| VLANs 1 to 1005 are in the running config only when VTP is transparent. That's why sw01 has `vtp mode transparent` | Extract | [2960-X VLANs](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15-2_3_e/consolidated_guide/b_1523e_consolidated_2960x_cg/m_vlan_vlan_cg_2960-x.html) |
| `ip helper-address` goes on the side the clients are on, and there can be several | Extract | [DHCP relay](https://www.cisco.com/en/US/docs/ios/12_4t/ip_addr/configuration/guide/htdhcpre.html) |
| A static route goes when its interface is down | Extract | [Static routes](https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/ip-routing/b-ip-routing/m_iri-iprouting.html) |
| `disabled` is a port that was shut down, `notconnect` one with no link | Extract | [Cisco Learning Network](https://learningnetwork.cisco.com/thread/56331) |
| A TTL that starts at 255, and `.!!!!` for the first ping | Extract | Cisco Community, so a forum |

**Not confirmed:**

- Whether a Cisco router says anything when ARP gets no answer. The app has it silent, which two forum answers support. fw01 says “host unreachable”, as RFC 1812 asks.
- The layout of `show interfaces trunk`. There's no sample of it.
- The words of “Command rejected: Bad VLAN allowed list.”, and that a number over 4094 is refused at the `^`.
- That the list is kept while a port isn't a trunk.
- That a subinterface shows “administratively down” when the port it's on is shut. One forum answer says so.
- That a ping from an interface that's down is refused. It rests on the message's own words.

## Windows

| What | Grade | Source |
|---|---|---|
| “Destination host unreachable.” from the PC's own address means that ARP got no answer | Opened | [Microsoft](https://raw.githubusercontent.com/MicrosoftDocs/SupportArticles-docs/main/support/windows-server/networking/troubleshoot-tcp-ip-communication-guidance.md) |
| It counts as received, with 0% loss | Opened | [Real output](https://github.com/danielzzz/node-ping/issues/17) |
| `tracert`: the heading, “reports:”, “Trace complete.”, 30 hops, stars | Opened | [Microsoft](https://raw.githubusercontent.com/MicrosoftDocs/SupportArticles-docs/main/support/windows-server/networking/trace-route-troubleshoot-tcp-ip-problems.md), [and the command](https://raw.githubusercontent.com/MicrosoftDocs/windowsserverdocs/main/WindowsServerDocs/administration/windows-commands/tracert.md) |
| `Test-NetConnection` when it fails: the warnings, their order and the fields | Opened | [Real output](https://github.com/Azure-Samples/azuresandbox/issues/145), [the statuses](https://raw.githubusercontent.com/dotnet/dotnet-api-docs/main/xml/System.Net.NetworkInformation/IPStatus.xml) |
| `nslookup` when nothing answers | Opened | [1](https://github.com/pi-hole/pi-hole/issues/4187), [2](https://github.com/OutlineFoundation/outline-apps/issues/1777), [3](https://github.com/amnezia-vpn/amnezia-client/issues/2655) |
| `arp -a`: the heading, the types, the 224.0.0.22 row | Opened | [Real output](https://github.com/kellyjonbrazil/jc/issues/1014) |
| `route print`: On-link, the order, 331 for loopback, Default under Persistent Routes. 25 for a gigabit card | Opened | [Real output](https://github.com/microsoft/Windows-Containers/issues/386), [Microsoft](https://raw.githubusercontent.com/MicrosoftDocs/SupportArticles-docs/main/support/windows-server/networking/automatic-metric-for-ipv4-routes.md) |
| “Autoconfiguration IPv4 Address” for 169.254 | Opened | [Microsoft](https://raw.githubusercontent.com/MicrosoftDocs/SupportArticles-docs/main/support/windows-server/networking/blank-default-gateway-configure-static-ip-address.md) |
| `/renew` is only for a card that's set to automatic. `/release` and `/renew` is the pair for a PC that moved | Opened | [ipconfig](https://raw.githubusercontent.com/MicrosoftDocs/windowsserverdocs/main/WindowsServerDocs/administration/windows-commands/ipconfig.md), [moved client](https://raw.githubusercontent.com/MicrosoftDocs/SupportArticles-docs/main/support/windows-server/networking/dhcp-client-fail-obtain-valid-ip-address.md) |
| Windows keeps what it looked up. The app doesn't, and the answer about a wrong record says so | Opened | The `ipconfig` page above |
| A record that a computer writes itself has the date and hour of its last refresh | Opened | [Aging and scavenging](https://raw.githubusercontent.com/MicrosoftDocs/windowsserverdocs/main/WindowsServerDocs/networking/dns/aging-scavenging.md) |
| An address that's in use is turned down, and listed as `BAD_ADDRESS` | Opened | [Microsoft](https://raw.githubusercontent.com/MicrosoftDocs/SupportArticles-docs/main/support/windows-server/networking/event-4199-windows-client-cannot-get-ip-address-dhcp-server.md) |
| A PC renews by asking the server directly, so the firewall lets DHCP in from both rooms. One question and one yes, with no offer | Extract | RFC 2131, section 4.4.5 |
| Without an address it asks from 0.0.0.0 to 255.255.255.255: discover, offer, request, acknowledge | Opened | [DHCP basics](https://raw.githubusercontent.com/MicrosoftDocs/windowsserverdocs/main/WindowsServerDocs/troubleshoot/dynamic-host-configuration-protocol-basics.md) |
| 169.254 is what's left when no DHCP server answers. An address conflict can end there too | Extract | Microsoft's KB 220874 |
| A trace sends a TTL of 1, then one more each time, and the router answers “Time Exceeded” | Opened | The `tracert` page above |

**Not confirmed.** One look at a real Windows 11 PC and a real DNS and DHCP server would settle most of these:

- Whether `ipconfig /renew` alone falls back to a broadcast at once when the server can't be reached, and that it then asks from its own address. In the app it works, with a note that `/release` first is the surer way.
- The messages of `/renew` and `/release` when they fail, and what `/release` leaves on screen.
- What Windows does with a typed address that something else has. The app refuses it and says that Windows wouldn't.
- What Windows says about a gateway outside its own network. The app takes it silently.
- “General failure” with no gateway, and how `tracert` lays that row out.
- `Test-NetConnection` when it works, and after a failed look-up.
- `nslookup`: “Non-existent domain”. Microsoft's page writes “Nonexistent domain”, in a table.
- The metric of 281 for a gateway that was typed in.
- The labels in Network Connections, the IPv4 window, DNS Manager and DHCP, and the format of a date in DNS Manager.
- How long Windows waits before it asks for an address again. The app waits a few seconds.

## Chrome

All opened, in Chromium's source: [strings](https://raw.githubusercontent.com/chromium/chromium/main/components/error_page_strings.grdp), [which error gets which](https://raw.githubusercontent.com/chromium/chromium/main/components/error_page/common/localized_error.cc), [certificates](https://raw.githubusercontent.com/chromium/chromium/main/components/ssl_errors_strings.grdp), [the DNS probe](https://raw.githubusercontent.com/chromium/chromium/main/chrome/browser/net/dns_probe_service_factory.cc), [Windows' errors](https://raw.githubusercontent.com/chromium/chromium/main/net/base/net_errors_win.cc).

- When a name fails, Chrome looks up google.com, here and at a public server. This building has no way out, so it says “No internet” for a typo and for a dead DNS server alike. With a way out, a dead one gives `DNS_PROBE_FINISHED_BAD_CONFIG`, and a typo `DNS_PROBE_FINISHED_NXDOMAIN`.
- With no route at all, it says `ERR_ADDRESS_UNREACHABLE`.
- **Not confirmed:** which error it shows when a router further on says “unreachable”. The app says it took too long.

## Simpler than the real thing

- The switch has no spanning tree delay. A port works the moment its light is on.
- A replay shows DHCP as one question and one answer. Without an address, a real one has two of each. The last step says so.
- A replay shows one packet for each hop of a trace. A real one sends three.
- Tables never age. A neighbour is remembered for as long as it's there.
- fw01 answers a trace, and says “unreachable”. Many firewalls do neither. fw01 is no maker's in particular.
- fw01 passes a request on before it finds that there's no way back. Some check first, and drop it on arrival.
- Windows' own firewall usually stops a ping from the PC next door. Here it doesn't.
- The hardware is drawn from what such boxes have in common. Nobody looked up sources for its texts, apart from the server's second power supply and its management port (extract).
