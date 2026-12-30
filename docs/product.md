# Product

What the app does and why. Items marked **[fixed]** need the owner's say to change: see `CLAUDE.md`. Everything else is a default.

## Who it's for

One person: the owner. A software developer who wants to learn networking well enough to walk up to a rack, or sit down at a PC, and find what's wrong. They run it on their own Mac, in a desktop browser. There's no phone layout, no hosting and no other user to think about.

**The test of success:** they can stand in front of real equipment and know what each box is, what each light says, and which command answers the question they have.

## The idea [fixed]

A small building you can see and work in. Two rooms, a rack, and every cable between them. Everything in it is what it is in life:

- **The hardware is drawn as it looks.** The back of a PC, a dock, wall sockets, a patch panel, a switch with 24 ports, a router, a firewall, servers from behind. Plugs come out and go in.
- **The software is what you'd really use.** A Windows desktop with its command line and its settings windows. A switch and a router with a Cisco command line. DNS Manager and DHCP on the server. The firewall's own web page.
- **It's one network.** Everything on every screen is worked out from the same model, so a cable you pull shows up in the lights, in the tables, in `ping`, and on the screens in the rooms.

There's nothing between the learner and the network. No callers, no tickets, no questions, no quizzes, no steps to tick off, no points, and nothing that says what to do next.

## What there is to do

**Look around.** Nothing's broken when it opens. Point at anything and the bottom line says what it is. Click a computer or a box to use it. Click a plug to pull it out, and click a socket to put it in, or drag it there.

**Watch packets.** After any command or page that sent something, *Watch the packets* plays it back along the real cables, one hop at a time. Beside it is what's written on the packet: the MAC addresses, the VLAN tag, the IP addresses, the TTL. What changed at a hop is marked. A broadcast goes everywhere it really goes, for ARP and for DHCP. A trace goes one hop further each time, and what a router says about a packet comes back as a packet. When something stops one, the replay shows where and not why.

**Break something.** One thing goes wrong, anywhere, or of a kind they choose: cables, the switch, addresses, routing, DNS, the firewall. The app says only what anybody could see from the doorway: which screens don't have the site. Finding it is up to them, with the same tools they'd have at work.

**Fix it.** By hand or by command, in whatever way really works. The app notices when every screen has the site again. Then a card says what was wrong, where it showed, and the usual fix. If their way left something behind that would trip somebody up later, it says that it works, but not the way it was, and what's different.

**Start over** puts the same trouble back as it was at first. *Nothing: make it all work*, under **Break something**, goes back to a network with nothing wrong.

**Show the answer** is always there and costs nothing. It says the same, and leaves the network broken, so it can still be fixed by hand.

**Diagram** is how the network was built: addresses, VLANs, routes, ranges. It's the drawing every network should have, and it never changes. Comparing it with what's there is half of troubleshooting.

## What's in the network

| | |
|---|---|
| Room 12, VLAN 12 | `RM12-TEACH` and `RM12-01` |
| Staff room, VLAN 8 | `LT-DANA`, a laptop in a dock |
| Rack | Patch panel, `sw01`, `rt01`, `fw01`, `DNS01`, `LMS01` |

It has no way out to the internet, and nothing in it pretends otherwise. Everyone and everything in it is invented.

## What it says, and how

- Plain words, Canadian spelling. The technical word is used wherever a real screen uses it, and explained by what it does.
- Say what something is, not what to do with it.
- Output is what the real thing prints. When there's no source for it, the console says that in a note and doesn't make one up.
- A note under a command explains a result that means something other than it seems. It never says what's wrong with the network.

## What's kept

Which faults they've had, so the next one is new, and the one that's open. That's all, and it stays in the browser. Progress from the first version is left alone where it was **[fixed]**.

## Left out on purpose

- Wi-Fi, the internet, IPv6, spanning tree with more than one switch, routing protocols. Each would be a good addition, one at a time.
- Accounts, certificates, storage, projectors and sound. The first version had tickets about them. What was learned is in `docs/archive/`.
