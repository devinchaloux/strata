# Saved files that must keep opening

Each file here is a `.strata` analysis as some earlier version of Strata
saved it. `src/test/compat.test.ts` opens every one on every run. Each must
load with no notices, come out at the current format, pass the JSON Schema,
keep every span it had, and survive a save and reopen. It also fails when a
format version has no sample here. So **a format change adds its own sample
file in the same PR**, saved by the new build.

The files are `.json` rather than `.strata` so the publish check reads them
as test data. Each one is synthetic or already public:

| File | Format | Where it came from |
| --- | --- | --- |
| `format-1-alive.json` | 1 | A frozen copy of the bundled demo, `public/demos/alive.strata`, as first published. |
| `format-2-alive.json` | 2 | The same demo, through the 1 → 2 migration. No format-2 build was kept to save it. |
| `format-3-streams.json` | 3 | The demo with a Streams block added, saved by the app itself on 2026-11-29 (Download, in headless Chromium). |
| `format-3-sections.json` | 3 | The demo with streams made of sections (a ramp, a way of playing, a role of the file's own, a pattern), saved by the app itself on 2026-11-30 (Download, in headless Chromium). |

Never edit a file here to make a test pass. A sample is a promise to
everyone who saved a file in that version: if one stops opening, the bug is
in the code.
