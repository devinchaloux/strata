# For developers

This page shows you how to run Strata, how to get a change in, and how to open Strata from another page or tool.

## Run it locally

Strata is a React, TypeScript, and Vite app. You need Node 24, the version CI uses.

```bash
npm ci           # install exactly what package-lock.json pins
npm run dev      # start the dev server at http://localhost:5173
npm run lint     # ESLint
npm run test:run # the Vitest suite, once
npm run test:e2e # browser tests of the main gestures (CI runs them on app PRs)
npm run build    # typecheck + production build
```

**Tech stack:** React 18 · Vite · TypeScript · Zustand + zundo (undo/redo) · Tailwind CSS · Radix · react-markdown · lucide-react · dnd-kit · Vitest · Playwright (browser tests) · Ajv (tests only) · File System Access API.

The browser tests use Playwright's Chromium. On a new machine, install it once with `npx playwright install chromium`.

## How changes get in

- **Work on a branch and open a pull request into `main`.** Never push to `main` directly.
- **Run `npm run publish-check` before every push.** The repository is public, so every push is a publication. The check stops new content files (analyses, images, audio), secrets, and personal data before you publish them by accident.
- **Expect CI to run lint, the test suite, and a production build** on every push and pull request. CI fails on any comment marked `TEMPORARY`.
- **Ask before you add a dependency.** Every dependency is a decision.
- **Update the docs in the same change.** When you change the format, update the JSON Schema, the TypeScript types, and the plain-language guide together. Record every design decision in `docs/decisions.md` with its reason, and update the log's "Current rulings" to match.
- **Write commit messages as Conventional Commits:** `feat(schema): …`, `fix(editor): …`.

[`CLAUDE.md`](../CLAUDE.md) sets out the same workflow. It doubles as the instructions for Claude Code.

## Releasing

`main` is live: merging a pull request into it ships to everyone at
strata.devinchaloux.com within a minute or two. A tab that's already open
keeps its version until it reloads. So a change that people will notice
waits for the next release, and a release goes out like this:

1. **Gather what ships.** Merge the pull requests that belong together.
   Each has been tried on its own Vercel preview.
2. **Check the gates.** CI is green on each pull request: lint, tests and
   build, plus the browser tests when the app changed.
3. **If the file format changed:** bump `FILE_FORMAT_VERSION` with a
   migration and its test (`src/lib/migrations.ts`). Add a file saved by the
   new build to `src/test/compat/`. Every earlier sample must still open:
   never edit one to make a test pass.
4. **Bump the version and write the notes.** Raise `version` in
   `package.json`, then add the release at the top of `src/lib/releases.ts`
   and `CHANGELOG.md`, the same notes in both. Write each note as what an
   analyst can do now, in a sentence. A test fails if the three disagree.
   Help shows the notes, and the Help menu gets a dot until they're read.
5. **Merge the release pull request**, then open the live site and try the
   thing you changed. Open a file saved before the release, too.
6. **If something's wrong, roll back first.** On Vercel, open the Strata
   project's Deployments, pick the last good production deployment and
   choose Instant Rollback. Then fix it on a branch.

People can tell you what went wrong from Help → Send feedback, or from
**Send this error to us** on the error screen. Either one carries the
version and browser.

## Opening Strata from another page or tool

| To | Address | Notes |
| --- | --- | --- |
| Embed an analysis in a web page | `https://strata.devinchaloux.com/?embed&src=<file address>` | The embed is read-only and sits in an iframe. Add `&focus=<slug>` or `&focus=m:ss-m:ss` to open on one span or stretch. Add `&layers=<name>,<name>` to show only those layers, or `&bare` to drop the title line. Your page can also drive the embed with window messages. |
| Start a new analysis with its details filled in | `https://strata.devinchaloux.com/?new&title=…&artist=…&video=…&bpm=…` | You can also pass `&key=`, `&mode=`, and `&author=`. Every field is optional. The analyst checks the details in the New analysis dialog. Strata saves nothing until they save. |
| Share a link that opens a file in the reading view | Click **Share…** in the app | Put the file online first (Dropbox, OneDrive, Google Drive, GitHub, or any web address). Drive links go through `api/drive.ts`, which needs `GOOGLE_DRIVE_API_KEY` set on Vercel and doesn't run under `npm run dev`. |
| Open your own file and take back the analyst's changes | `https://strata.devinchaloux.com/?src=<file address>&return=<your site's origin>&returnName=<your site's name>` | Open it with `window.open` from your page, so Strata can reach the tab that opened it. Strata opens it in the editor, not the reading view, and adds **Save to** and your site's name to its File menu and sends the file's text to your tab by window message. Answer `strata:save-received` within 10 seconds, then `strata:saved`, `strata:save-refused` or `strata:save-cancelled`. |

For the full details, see "Embedding an Analysis", "Starting an Analysis from a Link" and "Saving Back to the Page That Opened Strata" in [`docs/decisions.md`](decisions.md) and [its archive](decisions-archive.md).

## Where things are documented

- [`schema/`](../schema): the `.strata` JSON Schema, [the plain-language guide to the file](../schema/strata-schema-reference.md), and an example file.
- [How the JSON is structured](json-structure.md): the shape of the data and the reasons behind it.
- [`widgets/`](../widgets): the contract every kind of layer follows, and each widget's spec.
- [`docs/decisions.md`](decisions.md): every design decision and its reason. It is binding: if another doc disagrees with it, follow the decisions log. Entries made before November 2026 are in [`docs/decisions-archive.md`](decisions-archive.md).
- [`docs/vision.md`](vision.md): the original statement of intent, written before the code.
