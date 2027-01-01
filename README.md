# CSE 3100 Tuition and Learning Library

A course project for CSE 3100. It is a small e-learning website: instructors upload courses, and students take them and watch the lessons. It has two parts:

- `server/`: an API made with Express and MongoDB
- `frontend/`: a website made with React and Vite

## Try the local demo

Use Node.js 22.13 or later and run these commands from the repository root. Skip both installs if the dependencies are already present.

```sh
(cd frontend && npm ci)
(cd server && npm ci)
cd server
npm run demo
```

Open [the demo login](http://localhost:5174/login) and choose **Student**, **Teacher**, **Guardian** or **Admin**. Switch accounts through **Account → Log out**. No external account, API key, email setup or payment is required. The first install may download a MongoDB binary for local use. If the port is busy, run `DEMO_PORT=5180 npm run demo` and open the printed address.

- **Student** — Search the shelf for Programming. Continue Web Development to try video notes and the discussion for Structure with HTML. Open Coursework to take the quiz and submit the reading list. Data Structures is already complete, so you can issue a certificate in **Account → Reading passport**.
- **Teacher** — Open Web Development through Teach to review submissions, manage quizzes and see enrollment and lesson statistics. Go to **Classes** for the Morning group in Room 204. Choose a date on the monthly calendar or use the chronological list to take attendance.
- **Guardian** — Check the linked student's schedule, attendance, scores and sample fee ledger. The student can revoke access in **Classes → My Classes → Guardian Access**.
- **Admin** — Browse the entire library and manage roles under People.

The demo binds to the local machine, generates its own secrets and uses a temporary database and uploads folder. Registration shows its test code on screen. The sample accounts share the password `library-demo` for trying the recovery flow. Use fictional information only. Stop with Ctrl+C to discard server data, including issued certificates. Study notes, bookmarks, resume times and preferences stay in this browser until cleared. A fresh demo creates new user IDs.

For a persistent installation see [Setup](#setup). The normal server keeps its existing email verification flow.

## What works today

- Sign up with a 6-digit code (OTP) sent by email
- Log in, log out, and see your name and email on the account page
- A personal bookshelf on the home page. Visitors see closed curtains in front of it. Logging in draws them open to reveal the courses a student joined, the courses an instructor teaches, or the full library for admins.
- Below the shelf: a book whose pages you turn to look into the courses, a card cabinet with a drawer for every subject, and a library card. A visitor writes a name on the card and creates an account with it.
- A course list, and a page for each course with a list of its lessons and the length of each video. Both are open to everyone.
- An About page
- Take a course, watch its lessons, tick them off and see how far you are
- Search your shelf by title or subject. Press Enter to open a match or Escape to clear the search. Optional locally generated sounds are off by default.
- Toggle the reading lamp, save timestamped notes and bookmarks, and resume a video in this browser. These items are stored per account and lesson in browser storage. They can be read by someone with access to the browser profile.
- Take automatically scored quizzes, submit text assignments for review and discuss a lesson with classmates and teachers.
- Collect completion stamps, issue a certificate after finishing every lesson and print it or save it as a PDF. Anyone with its ID can verify the recipient name, course and instructor. Course deletion removes the certificate.
- Manage batches, classroom schedules, attendance and monthly sample fee records. Class reports show lesson progress, attendance, average best quiz scores and graded assignment averages. Instructors see enrollment and completion analytics for courses they manage.
- Grant read-only guardian access to another existing account by email and revoke it at any time. Guardians see the linked student's class reports, schedule and sample ledger. Written submissions, teacher feedback and personal notes remain outside the family view.
- Create a single-use recovery code in Account while signed in. Save it privately before losing your password. Creating another code replaces it. Use **Forgot your password?** to redeem it and invalidate earlier sign-ins.
- Add, edit and delete courses and their lessons
- See all accounts and change their roles

Every account has one of three roles:

| | Student | Instructor | Admin |
|---|---|---|---|
| Take a course, watch it, tick off lessons | yes | yes | yes |
| Add a course | no | yes | yes |
| Edit or delete a course and its lessons | no | only their own | every course |
| See all accounts and change roles | no | no | yes, but not their own role |

New accounts are students. An admin makes instructors on the People page.

## Scope

- **Enrollment is free.** Prices are illustrative. Monthly fee records are manual demo entries only. There is no checkout, payment gateway or transfer of funds.
- Lessons stay in the order in which they were added. Course ownership transfers and account deletion are still unavailable.

## Tech stack

| Part | Main tools |
|---|---|
| Server | Node.js, Express 4, MongoDB with Mongoose, JWT, bcrypt, Zod, Multer (uploads), Mediabunny (length of a video), Nodemailer (email) |
| Frontend | React 18, Vite, React Router, Axios |
| Tests | Vitest, Supertest (server), Testing Library (frontend) |

## Folder layout

```text
server/
  index.js        starts the server: loads .env, connects to MongoDB, listens
  app.js          builds the Express app
  config/         checks that .env is complete
  database/       MongoDB connection, and the lengths of older videos
  demo/           temporary local demo, sample users, classes and generated video clips
  routes/         API addresses
  validators/     rules for the data in each request
  controllers/    what each route does
  middlewares/    login check, who may do what, uploads, length of a video, rate limits, email, errors
  models/         MongoDB data models
  scripts/        the command that makes an admin
  uploads/        uploaded files, created when the server starts, not in git
  tests/          tests
frontend/
  src/App.jsx     page addresses
  src/pages/      one folder per page
  src/components/ header, footer, books, forms, questions, login state, course lists
  src/assets/     pictures of the blank books, the curtains and the card cabinet
  src/App.css     colours, fonts and shared styles
  src/api.js      sends requests to the API and explains its errors
  src/roles.js    student, instructor and admin
  src/config.js   address of the API, name of the site
  src/format.js   how a price, a duration, a date and the length of a video are written
  src/tests/      tests
art/              the 3D scenes behind the pictures of the curtains and the cabinet
```

## Setup

These instructions apply to the persistent server. For the free sample environment, use [the local demo](#try-the-local-demo).

### 1. What you need

- **Node.js 22.13 or newer.** Use version 22, 24 or 26. The test tools do not support 23 and 25.
- **MongoDB**, one of these:
  - on your computer: [install MongoDB Community](https://www.mongodb.com/docs/manual/installation/) and start it
  - online: a free [MongoDB Atlas](https://www.mongodb.com/docs/atlas/) cluster. Allow your IP address in its network settings.
- **A Gmail account** to send the sign-up codes.

### 2. Get the code

```sh
git clone https://github.com/alve775/CSE-3100-Tuition-Management-Web-Application.git
cd CSE-3100-Tuition-Management-Web-Application
```

### 3. Set up the server

```sh
cd server
npm install
cp .env.example .env
```

`npm install` also downloads a copy of MongoDB (about 160 MB) that only the tests use.

Now open `server/.env` and fill in the empty values:

| Name | Value |
|---|---|
| `PORT` | Keep `5001`. Port 5000 is the usual choice, but macOS uses it for AirPlay. |
| `BIND_HOST` | Defaults to `localhost` so only this computer can connect to the API. Keep this setting for local use. |
| `DB` | MongoDB address. On your computer: `mongodb://127.0.0.1:27017/tuition`. For Atlas, copy the address it gives you and put a database name such as `tuition` after the host: `...mongodb.net/tuition` |
| `JWT_SECRET` | A random secret, see below |
| `Activation_secret` | Another random secret, not the same one |
| `Gmail` | The Gmail address that sends the codes |
| `Password` | A Gmail **app password**, not your normal password |
| `CLIENT_URL` | Keep `http://localhost:5173`. Browsers can use the API only from this address. |

Write the names exactly as shown, including capital letters.

**Secrets:** run this twice, once for each secret, and copy the results:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**Gmail app password:** turn on 2-Step Verification in your Google account, then create a password at <https://myaccount.google.com/apppasswords>. Write its 16 letters without spaces.

Start the server:

```sh
npm run dev
```

You should see `Connected to MongoDB` and `Server is running on http://localhost:5001`. If not:

- If a value is missing in `.env`, the server stops and prints its name.
- If it cannot reach MongoDB, it tries for about 30 seconds and then stops. Check that MongoDB is running or, for Atlas, that your IP address is allowed.

After you change `.env`, stop the server with Ctrl+C and start it again. It does not notice that change by itself.

### 4. Set up the frontend

Open a second terminal in the project folder:

```sh
cd frontend
npm install
npm run dev
```

The frontend needs no `.env` file unless the API has another address. In that case, copy `frontend/.env.example` to `frontend/.env`, change `VITE_SERVER_URL`, and restart it.

### 5. Open the site

- Website: <http://localhost:5173>
- API: <http://localhost:5001> shows "Server is working"

If the website says it cannot reach the server, check that the server is running. Also check the address in the browser: if port 5173 was busy, Vite uses 5174, and you must put that address in `CLIENT_URL` and restart the server.

## Make the first admin

Only an admin can change roles, so the first admin is made with a command.

1. Sign up on the website and enter the code from the email.
2. Run this in `server/`, with your own email:

```sh
npm run make-admin -- you@example.com
```

It should say `you@example.com is now an admin.` If it finds no account, check the email you signed up with. The server uses the new role immediately. Refresh an open page to see the new menu.

After that, use the People page of the website to make other people instructors or admins.

## Add a course

Log in as an instructor or admin and open **Teach** on the website. Add the course there, and then its lessons. A picture is optional: jpg, png or webp, up to 5 MB. A lesson needs a video: mp4 or webm, up to 500 MB. Videos from a phone are often `.mov` files, so convert those first.

The server reads from the file how long a video is, and the list of lessons shows it, for example "12:34". You don't type it in. Lessons from before the server could do this get their length when it starts. If a file does not tell its length, the list shows only the title.

`price` and `duration` are plain numbers in the database. The website shows the price in taka and the duration in weeks, for example "৳ 500" and "12 weeks". A price of 0 says "Free". To change this, edit `frontend/src/format.js`.

You can also use the API. Log in to get a token, which is the long text after `"token":` in the answer. Then send it in a header named `token`:

```sh
curl -X POST http://localhost:5001/api/user/login \
  -H "Content-Type: application/json" \
  -d '{"email": "you@example.com", "password": "your-password"}'

curl -X POST http://localhost:5001/api/course/new \
  -H "token: PASTE_YOUR_TOKEN_HERE" \
  -F "title=Web Development" \
  -F "description=Learn HTML, CSS and JavaScript" \
  -F "category=Programming" \
  -F "createdBy=CSE 3100" \
  -F "price=500" \
  -F "duration=12"
```

A picture or video goes in a field named `file`. Write its type too, because `curl` does not know all of them: `-F "file=@lesson.mp4;type=video/mp4"`.

If the server stops in the middle of an upload, half a file can stay in `server/uploads/`. No course uses it, so you can delete it. `npm run dev` also restarts the server when you save a code file, so don't do that while a big video uploads.

## Change the look

Every course is shown as a clothbound book with gold lettering. These files are in `frontend/`:

- **Colours and fonts** are set at the top of `src/App.css`. The fonts are npm packages, loaded in `src/main.jsx`. If you change the page background (`--wall`), also change `theme-color` in `index.html`.
- **Name of the site:** `siteName` in `src/config.js`, and the `<title>` in `index.html`.
- **Cloth colours** come from `src/components/book/cloths.js` (navy, oxblood, plum, slate and sand). A course keeps its catalogue colour on personal shelves and covers.
- **Shelf contents** come from `src/pages/home/useShelfCourses.js`. Visitors see closed curtains in front of the shelf. Logging in opens them to frame the books inside (or an empty shelf, ready for the first book). Longer shelves scroll horizontally by touch, keyboard or arrow buttons.
- **Curtains** are in `src/components/book/Curtains.jsx`. They open once after each login, in each tab. There are two rendered pictures, one closed and one open, and `drawOpening.js` moves the cloth from one to the other. How long that takes is set at the top of that file. The pictures come from a 3D scene in the folder `art/curtains/`, next to `frontend/`. Its README says how to change the cloth and make new pictures.
- **Book with turning pages:** `src/pages/home/LookInside.jsx` decides what is on the pages. `src/components/book/TurningBook.jsx` turns them, and how long that takes is set at the top of `usePageTurn.js`.
- **Card cabinet:** `src/pages/home/Cabinet.jsx`. Every category gets a drawer by itself. The closed cabinet is a picture from a 3D scene in `art/cabinet/`, which has its own README too.
- **Library card:** `src/pages/home/LibraryCard.jsx`. The font of the name is `--pen` in `src/App.css`.
- **Symbol on a book:** `src/components/book/symbols.js`. It looks for English and Bangla words such as "physics" or "গণিত", first in the title and then in the category. If nothing matches, the book gets a star. To add a word, put it in the list in small letters.

Each course gets a separate spine in `src/components/book/Shelf.jsx`, styled in `shelf.css`. The book covers still use the rendered cloth images.

## API

For everything except "Everyone" and "Key", send a login token in the `token` header. In the "Who" column:

- **User**: anyone who is logged in
- **Teacher**: an instructor or an admin
- **Editor**: an admin, or the instructor who added the course. Courses from before December 2026 have no owner, so only admins can edit those.
- **Taker**: a user who joined the course
- **Watcher**: a taker or an editor
- **Key**: anyone with a key for this video, see the security notes

The API says "lecture" where the website says "lesson".

| Method | Path | Who | Body | Status codes |
|---|---|---|---|---|
| GET | `/` | Everyone | none | 200 |
| POST | `/api/user/register` | Everyone | JSON: `name`, `email`, `password` (8 characters or more) | 200 code sent, 400, 409 email has an account, 422 mail server refused the address, 429, 500 email not sent |
| POST | `/api/user/verify` | Everyone | JSON: `otp` (as text), `activationToken` (from register) | 200 account made, 400 wrong or old code, 409 email has an account, 429 |
| POST | `/api/user/login` | Everyone | JSON: `email`, `password` | 200 with `token` and `user`, 400, 401 wrong email or password, 429 |
| POST | `/api/user/recovery-code` | User | JSON `password` | 200 with single-use code, 400, 403, 409, 429 |
| POST | `/api/user/reset-password` | Everyone | JSON `email`, `code`, `password` | 200, 400, 429 |
| GET | `/api/passport` | User | none | 200, 401 |
| POST | `/api/passport/courses/:id/certificate` | Taker | none | 201 issued, 200 existing, 409 unfinished |
| GET | `/api/certificates/:code` | Everyone | none | 200, 400, 404 |
| GET | `/api/teach/courses/:id/analytics` | Editor | none | 200, 400, 401, 403, 404 |
| GET | `/api/course/:id/work` | Watcher | none | 200, 400, 401, 403, 404 |
| GET | `/api/lecture/:id/discussions` | Watcher | none | 200, 400, 401, 403, 404 |
| GET | `/api/classes/overview` | User | none | 200, 401 |
| GET | `/api/user/me` | User | none | 200, 401 |
| GET | `/api/user/all-user` | Admin | none | 200, 401, 403 |
| PUT | `/api/user/:id/role` | Admin | JSON: `role` (`user`, `instructor` or `admin`) | 200 with `user`, 400, 401, 403 also for your own account, 404 |
| GET | `/api/course/all` | Everyone | none | 200, oldest first |
| GET | `/api/course/:id` | Everyone | none | 200, 400, 404 |
| GET | `/api/course/:id/lectures` | Everyone | none | 200 with `lectures`: the `_id`, `title`, `description` and `duration` of each, oldest first, 400, 404 |
| GET | `/api/teach/courses` | Teacher | none | 200 with `courses`: the id of each course you can edit, and its number of `lessons` and `students`, 401, 403 |
| POST | `/api/course/new` | Teacher | Form: `title`, `description`, `category`, `createdBy`, `price`, `duration`, and if you like a `file` (jpg, png or webp, up to 5 MB) | 201 with `course`, 400, 401, 403, 413 file too large |
| PUT | `/api/course/:id` | Editor | the same Form. Without a `file`, the old picture stays. | 200 with `course`, 400, 401, 403, 404, 413 |
| DELETE | `/api/course/:id` | Editor | none | 200, 400, 401, 403, 404 |
| POST | `/api/course/:id` | Editor | Form: `title`, `description`, `file` (mp4 or webm, up to 500 MB) | 201 with `lecture`, 400, 401, 403, 404, 413 file too large |
| PUT | `/api/lecture/:id` | Editor | the same Form. Without a `file`, the old video stays. | 200 with `lecture`, 400, 401, 403, 404, 413 |
| DELETE | `/api/lecture/:id` | Editor | none | 200, 400, 401, 403, 404 |
| POST | `/api/course/:id/enroll` | User | none | 201 joined, 200 you already take it, both with `course`, 400, 401, 404 |
| GET | `/api/my/courses` | User | none | 200 with `courses`, the last joined first, 401 |
| GET | `/api/lecture/:id` | Watcher | none | 200 with `lecture` and `video`, the address of the video, 400, 401, 403, 404 |
| GET | `/api/lecture/:id/video?key=...` | Key | none | 200 the file, 206 a part of it, 400, 403 no key or an old one, 404, 416 a part that is not in the file |
| PUT | `/api/lecture/:id/done` | Taker | none | 200 with `course`, 400, 401, 403, 404 |
| DELETE | `/api/lecture/:id/done` | Taker | none | 200 with `course`, 400, 401, 403, 404 |
| GET | `/uploads/images/:name` | Everyone | none | 200, 404 |

"Form" means `multipart/form-data`, which is what `curl -F` sends.

See [work routes](server/routes/work.js) for authoring, quiz attempts, submissions, reviews and discussion replies. See [class routes](server/routes/classes.js) for batches, sessions, attendance, the demo ledger and guardian grants. The schedule, fees and reports endpoints accept `scope=student`, `scope=manage` or `scope=guardian`. Guardian requests require a linked `studentId`. The timetable uses Bangladesh local dates and 24-hour times.

The `duration` of a course is in weeks, and you choose it. The `duration` of a lecture is the length of its video in seconds, and the server reads it from the file. It is `null` or missing if nobody knows it.

`enroll`, `done` and `/api/my/courses` say how far you are in a course like this: `{ "course": "its id", "lessons": 8, "done": ["ids of finished lessons"], "next": "id of the lesson to open next" }`. `next` is `null` if there are no lessons.

What the codes mean on every route:

- 400: something in the request is missing or wrong
- 401: no token, or the token is not valid. Log in again.
- 403: you are logged in, but you may not do this. The `message` says why.
- 404: not found
- 429: too many requests. Wait and try again. Every `/api` route can answer this, see the rate limits below.
- 500: a problem on the server. The details are in the server's terminal.

Errors are JSON with a `message`. When the data you sent is wrong, there is also an `errors` list with the name of each wrong field.

## Security notes

- **Never commit `.env`.** It holds your database address, secrets and email password. Git ignores it. Only `.env.example`, with empty values, belongs in git.
- **Sign-up codes** have 6 digits, work once, and expire after 5 minutes. After 5 wrong tries you must register again. The database stores only a hash of the code.
- **Passwords** are stored as bcrypt hashes, never as plain text.
- **Recovery** stores a hash of the one-time code. Resetting a password revokes previous login tokens. Existing temporary video links expire independently.
- **Login tokens** work for 15 days. Logging out clears the token across tabs in this browser and cancels active lesson uploads. A copy of the token elsewhere remains valid until it expires.
- **Roles** are checked in the database for every request. Signing up always makes a student, and only an admin or the `make-admin` command changes a role.
- **Uploads** require an instructor who owns the course or an admin. The server checks permission before accepting a file and again before publishing it. If the uploader lost access during the transfer, the server discards the new file.
- **Lecture videos** are not public. A player cannot send the login token, so the server gives everyone who may watch a lesson an address with a key in it. The key works for that one lesson and for 6 hours. Whoever has the address can watch until then, and people can save a video while they watch it. The titles, descriptions and lengths of lectures and the images of courses are public.
- **Rate limits** slow down password guessing and email spam:

| What | Limit |
|---|---|
| Failed logins | 10 per IP address and 30 per email, in 15 minutes |
| Sign-ups | 5 per IP address and 3 per email, in 1 hour. Forms with a mistake do not count. |
| Checking a code | 20 per IP address, in 15 minutes |
| Playing videos | 5000 per IP address, in 15 minutes. One video takes many requests. |
| All other API requests together | 1000 per IP address, in 15 minutes |

The limits are kept in memory, so restarting the server clears them. If you put the server online behind a proxy, read the comment about `trust proxy` in `server/app.js` first.

## Scripts

Run these inside `server/`:

| Command | What it does |
|---|---|
| `npm run dev` | Starts the server and restarts it when you change a file |
| `npm run demo` | Launches the sample database, local API and demo website together |
| `npm start` | Starts the server without restarting on changes |
| `npm run make-admin -- you@example.com` | Makes that account an admin |
| `npm test` | Runs the tests. They use their own temporary database, need no `.env`, and send no email. |

The server has no lint or build script. It runs directly from the source files.

Run these inside `frontend/`:

| Command | What it does |
|---|---|
| `npm run dev` | Starts the website for development |
| `npm test` | Runs the tests |
| `npm run lint` | Checks the code with ESLint |
| `npm run build` | Makes the final website in `dist/` |
| `npm run preview` | Shows the built website on <http://localhost:4173>. Add this address to `CLIENT_URL`, after a comma, or the API will refuse it. |
