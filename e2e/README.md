# Aster Plot E2E (Playwright)

Tests run against Power BI service using **your own account**. Nothing is shared and no credentials are stored.

## Prerequisites
- Node.js, Microsoft Edge, `npm install`
- A Power BI account that can import reports into My workspace and use developer visuals
- `e2e/.env` copied from `.env.example` (set `E2E_HOST` to your Power BI host)

## Run
1. `npm run e2e:login` – opens a dedicated Edge profile (kept under `%TEMP%`, outside the repo). Sign in by hand, including MFA. The session is reused until it expires.
2. `npm run e2e` – packages the visual and runs the full suite. `npm run e2e:seed` runs only the seed test.

## What a run does
- Enables developer mode for your account and restores the previous setting afterwards.
- Uploads a uniquely named copy of `testdata/AsterPlotE2E.pbix` (`AsterPlotE2E-<user>-<timestamp>`) to My workspace.
- Imports the freshly built visual (renamed "Aster Plot E2E <version>") and verifies it is the one loaded.
- Runs the specs in one report tab with real pointer input.

## Layout
- `pages/` Page Objects, `fixtures/` sign-in, report setup and teardown, `specs/` tests, `testdata/` fixture PBIX (data embedded) and the expected rows (`datasets.ts`).

## Limitations
- Uploaded copies (report + semantic model) are not deleted automatically; remove them from My workspace when done.
- Only one run per browser profile at a time (guarded by a lock file).
