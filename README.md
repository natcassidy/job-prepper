# Job Prepper

Learn IT troubleshooting by doing it, 20 minutes at a time, in your browser.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/ticket-dark.png">
  <img src="docs/images/ticket-light.png" width="760" alt="A ticket called Nothing on the projector. Class starts in 10 minutes. Four steps run along the top, none of them checked yet: send a picture, carry it, pass it on, show it. Below is a drawing of the classroom, with No signal on the big screen. Beside it is what can be checked and changed on the laptop.">
</picture>

A caller has a problem. You see the chain of steps that have to work, and one of them is broken. You pick a computer, type the command, say what the result means, name the cause, fix it and prove it.

Each ticket comes back twice with a different fault and less help: first with the commands listed and every result explained once you've read it, then without the list, then by yourself. When it's done, a write-up in your own words goes in your Notebook.

There's also a network to work on with your hands. Open a switch, a router or a PC, read its tables, type commands on it and move the cables. Look around when nothing is wrong, then find what is in fourteen calls. Each comes back with the fault somewhere else.

When you've met three tickets, you can work a shift: three people call at once, and you decide who comes first.

**Where it's at:** all twelve tickets can be played in all three rounds, and the app is ready to use every day. Everything that was planned is built. See [progress](docs/progress.md).

Your progress stays in your browser. There are no accounts, no tracking and nothing to pay for.

> **Spoilers:** `docs/tickets/`, `src/tickets/`, `src/network/` and the tests in `src/engine/` and `e2e/` hold every answer, and the briefs in `docs/sessions/` drop hints. If you want to play, don't open them.

## Running it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm run dev
```

Open the address it prints. The app isn't hosted anywhere yet. [Turning that on](docs/architecture.md#hosting) is one setting.

To check your copy:

```bash
npm run check
```

That runs the types, lint, unit tests, a walk through every ticket, and the build. The browser tests need a browser, which you download once:

```bash
npx playwright install chromium
npm run e2e
```

They save a picture of every screen in `test-results/screens/`.

## Building it

The app was built in 13 sessions with [Claude Code](https://docs.claude.com/en/docs/claude-code/overview). Each session had a brief, built one working piece, checked it and opened a pull request. To add to it, write a brief like the ones in [sessions](docs/sessions) and a line in [progress](docs/progress.md). Then:

1. Open a terminal in this folder and start `claude`.
2. Type `/next-session`.
3. Read the pull request, try the app, and merge when you're happy.
4. Write anything that bothered you in [feedback](docs/feedback.md). The next session starts there.
5. Start a fresh Claude Code session for the next one, so it begins with a clear head.

To run a particular session, add its number: `/next-session 5`.

### How much it decides for itself

Sessions make their own calls about how things look, read and work. They log the ones that matter in [decisions](docs/decisions.md). A short list of fixed points in [CLAUDE.md](CLAUDE.md) needs your say first. To give them more or less freedom, edit that list.

Each session also runs separate checkers: one compares technical claims with official documentation, and one plays the tickets as a beginner. They use some extra tokens.

## What's in here

| | |
|---|---|
| [Product](docs/product.md) | What the app does and why |
| [Design](docs/design.md) | How it looks and behaves. The [sketch](docs/design/sketch.html) shows the main screen: open it in a browser |
| [Architecture](docs/architecture.md) | How it's put together |
| [Sessions](docs/sessions) | The 13 briefs. Mild hints |
| [Decisions](docs/decisions.md) | What was decided and why |

Everyone and everything in the tickets is invented.
