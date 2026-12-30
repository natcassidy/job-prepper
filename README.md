# Job Prepper

Learn networking by looking at it, using it and fixing it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/building-dark.png">
  <img src="docs/images/building-light.png" width="860" alt="A drawing of a small building. On the left are a classroom with two PCs and a staff room with a laptop, each plugged into a socket on the wall. On the right is a rack with a patch panel, a switch, a router, a firewall and two servers, joined by coloured cables. Every link light is on, and every screen shows the learning site.">
</picture>

It's a small building with a network in it. Click a computer to use it. Click the switch or the router for its command line. Click a plug to pull it out. After any command, watch its packets go along the cables, and see what changes at each hop.

Then press **Break something**. One thing goes wrong, and you find it with the same tools you'd have at work.

## Run it

You need [Node](https://nodejs.org) 22.12 or later. In Terminal, in this folder:

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints. After the first time, only the second command is needed. Stop it with Control-C.

It works in a window at least 1080 wide. What you've had so far stays in your browser.

## What works

- **Windows:** `ipconfig`, `ping`, `tracert`, `arp -a`, `route print`, `nslookup`, `Test-NetConnection` and more. Type `help` for the list. The settings are under Network on the taskbar.
- **The switch and the router:** a Cisco command line, with short forms, `?` and Tab. Start with `show interfaces status` or `show ip route`. To change something: `enable`, `configure terminal`, then `interface gi1/0/3`.
- **DNS01:** DNS Manager and DHCP.
- **fw01:** rules, routes and a log, on its own web page.
- **The picture:** two fingers move it, a pinch zooms, and the buttons at the top put it back.

## Check it

```bash
npm run check
```

That runs the types, lint, unit tests and the build. The browser tests need a browser, which you download once:

```bash
npx playwright install chromium
```

```bash
npm run e2e
```

## Change it

It's built with [Claude Code](https://docs.claude.com/en/docs/claude-code/overview). Start `claude` in this folder and say what you want, or write it in [feedback](docs/feedback.md) and type `/next-session`. What it may decide by itself is in [CLAUDE.md](CLAUDE.md).

| | |
|---|---|
| [Product](docs/product.md) | What the app does and why |
| [Design](docs/design.md) | How it looks and behaves |
| [Architecture](docs/architecture.md) | How it's put together |
| [Facts](docs/facts.md) | Where the output comes from. Spoilers |
| [Decisions](docs/decisions.md) | What was decided and why |

Everyone and everything in the building is invented.
