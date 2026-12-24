# Session 1: Foundation

**Goal:** an empty app that builds, checks itself, and already looks like this product.

**Read:** `docs/design.md` (Colour, Type, Shape, Moments), `docs/architecture.md` (Stack, Layout, Scripts), and open `docs/design/sketch.html`.

## Build

- Vite, React and strict TypeScript, with the scripts in `docs/architecture.md`. Leave out `walk`, which arrives in session 2
- The colour, type and spacing tokens, following the system's light or dark setting. Fonts hosted with the app
- The shell: Today and Notebook, hash routes, a page for unknown addresses, and an error screen that offers a way back
- Today on a first visit, and an empty Notebook, with real wording
- Unit tests and browser tests, including automated accessibility checks
- GitHub Actions that run `check` and `e2e` on every pull request
- README: how to run the app, tested from a fresh clone

## Your calls

- Lint and format tools
- A small hash router of your own, or a library
- What Today says to someone who has never opened it. One sentence and one button is plenty
- A name and mark for the app. "Job Prepper" is the repo's name and doesn't have to be the product's. Suggest one if you have a good idea, and leave the choice to the owner

## Watch for

- Use current stable versions, and check them rather than relying on memory
- The app must work from a subfolder, since GitHub Pages would serve it from one

## Done when

- [ ] On a fresh clone, install, `npm run check` and `npm run e2e` all pass
- [ ] The browser tests open every screen at 1280 and 390 wide, light and dark, with no accessibility violations and no sideways scrolling
- [ ] The checks pass on the pull request itself
- [ ] You've looked at the screenshots, and they belong next to the sketch

**If it's too big:** drop the error screen's polish, then the Notebook's empty state.
