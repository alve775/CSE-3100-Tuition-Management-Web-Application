# Tuition library handoff

The current feature pass is in the working tree. Keep enrollment free and the monthly ledger manual and illustrative. Do not add a payment gateway or require a new service.
Start the [local demo](README.md#try-the-local-demo) with `cd server && npm run demo`. It runs on localhost port 5174 with separate temporary storage. Never enable its on-screen registration code in the persistent server.

- Page routes and permissions live in `frontend/src/App.jsx`. API registration lives in `server/app.js`.
- The desk in `pages/lesson` stores notes, bookmarks, lamp and playback position in browser storage. Course completion still uses the enrollment record.
- The work, records and classes pages have matching API route files. A student's guardian grant is revocable and read-only. Reports share averages, never the submitted text.
- Keep course cleanup in `server/controllers/teach.js` current when adding dependent collections. Use `server/tests/courseCleanup.test.js` to verify it.
- Recovery uses a saved code. The test accounts use fictional addresses and share the demo password in the README.

Run `git status -sb` and `git log -3 --oneline` to see what has changed since then.
The [design notes](docs/superpowers/specs/2027-01-01-landing-page-design.md)
describe the three additions and the [README](README.md#setup) covers local setup.

## What to preserve

- Keep the navy curtains and personal shelf above the new sections. Visitors see closed
  curtains. Login opens them once per tab. Returning home or refreshing keeps them open.
  See `frontend/src/components/book/useCurtains.js`.
- The book, subject cabinet and library card are all part of the chosen design.
  Start in `frontend/src/pages/home/home.jsx`. The shelf depends on the signed-in
  user's role, while the cabinet uses the full catalogue.
- In `LookInside.jsx` and `TurningBook.jsx`, keep the page text accessible and retain
  the arrows, drag and swipe controls. Each strip needs its own perspective for WebKit.
- In `Cabinet.jsx`, each subject opens its own drawer. Hide the cabinet when the
  catalogue is empty. The artwork and its measurements come from [the cabinet scene](art/cabinet/README.md).
- In `LibraryCard.jsx`, visitors can pass their name to registration. Members see
  their own name and join date. Both the header and the member card link to Account.
- Use real video lengths. Course duration is in weeks and lesson duration is in seconds.
  `server/middlewares/videoDuration.js` reads uploads and replacements.
  `server/database/addMissingDurations.js` fills missing values after startup.
  Leave the length blank when it cannot be read. The public lesson list omits video URLs.

## How to check a change

Run these commands from the repository root after installing dependencies in both folders.
The server tests use temporary MongoDB and need permission to listen on local ports.

```sh
(cd frontend && npm test -- --maxWorkers=3 && npm run lint && npm run build)
(cd server && npm test -- --maxWorkers=2)
```

Generated sample clips live in `server/demo/videos`. The regular server starts without sample data.
See [Add a course](README.md#add-a-course) to populate a persistent installation. Keep credentials, real uploads and database files out of Git.

For a visual check, try a guest and a signed-in student, then an instructor or admin.
Check the curtain opening after login, turn a page, switch subjects and follow a course
link. Try the card with a long name at 320 px, check keyboard navigation and repeat with
reduced motion. Replace a lesson video and check that the list shows the new length.
