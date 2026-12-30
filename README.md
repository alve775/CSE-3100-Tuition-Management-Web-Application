# CSE 3100 E-Learning Site

A course project for CSE 3100. It is a small e-learning website: visitors can look at courses, and students can create an account and log in. It has two parts:

- `server/`: an API made with Express and MongoDB
- `frontend/`: a website made with React and Vite

The repository name says "Tuition Management", but the tuition features are not built. See [What is not built yet](#what-is-not-built-yet).

## What works today

- Sign up with a 6-digit code (OTP) sent by email
- Log in, log out, and see your name and email on the account page
- A home page with the courses as books on a shelf. The shelf has room for the first 9 courses.
- A course list, and a page for each course with a list of its lessons. Both are open to everyone.
- An About page
- For admins, through the API only: create a course with an image, add a lecture video to a course, and list all users

## What is not built yet

- **Watching lectures.** An admin can upload a lecture video, and the course page lists the lesson titles, but no page or API route plays the video.
- **Payments and enrolment.** A course has a price, but nobody can buy or join a course.
- **An admin page.** Admin work is done with API requests, for example with `curl`.
- **Editing or deleting** courses, lectures and users.
- **Password reset.**
- **Tuition features:** batches, attendance and monthly fees.

## Tech stack

| Part | Main tools |
|---|---|
| Server | Node.js, Express 4, MongoDB with Mongoose, JWT, bcrypt, Zod, Multer (uploads), Nodemailer (email) |
| Frontend | React 18, Vite, React Router, Axios |
| Tests | Vitest, Supertest (server), Testing Library (frontend) |

## Folder layout

```text
server/
  index.js        starts the server: loads .env, connects to MongoDB, listens
  app.js          builds the Express app
  config/         checks that .env is complete
  database/       MongoDB connection
  routes/         API addresses
  validators/     rules for the data in each request
  controllers/    what each route does
  middlewares/    login check, uploads, rate limits, email, errors
  models/         MongoDB data models
  uploads/        uploaded files, created when the server starts, not in git
  tests/          tests
frontend/
  src/App.jsx     page addresses
  src/pages/      one folder per page
  src/components/ header, footer, books, login state, course list
  src/assets/     pictures of the blank books
  src/App.css     colours, fonts and shared styles
  src/config.js   address of the API, name of the site
  src/format.js   how a price and a duration are written
  src/tests/      tests
```

## Setup

The commands are for a macOS or Linux terminal.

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

Every new account is a normal user. To make an admin, change the account in MongoDB.

1. Sign up on the website and enter the code from the email.
2. Set `role` to `admin` on your user, in the `users` collection. You can edit it in MongoDB Compass or on the Atlas website, or use [`mongosh`](https://www.mongodb.com/docs/mongodb-shell/) with the same address as `DB`:

```sh
mongosh "mongodb://127.0.0.1:27017/tuition" --eval 'db.users.updateOne({ email: "you@example.com" }, { $set: { role: "admin" } })'
```

It should say `matchedCount: 1`. If it says 0, the email is not exactly the one you signed up with. The change works at once, without logging in again.

## Create a course

First log in to get a token. It is the long text after `"token":` in the answer.

```sh
curl -X POST http://localhost:5001/api/user/login \
  -H "Content-Type: application/json" \
  -d '{"email": "you@example.com", "password": "your-password"}'
```

Then send the course. The token goes in a header named `token`, and the image goes in a field named `file`. Run this in a folder that has a picture named `cover.jpg`:

```sh
curl -X POST http://localhost:5001/api/course/new \
  -H "token: PASTE_YOUR_TOKEN_HERE" \
  -F "title=Web Development" \
  -F "description=Learn HTML, CSS and JavaScript" \
  -F "category=Programming" \
  -F "createdBy=CSE 3100" \
  -F "price=500" \
  -F "duration=12" \
  -F "file=@cover.jpg"
```

For a `.webp` picture, write `-F "file=@cover.webp;type=image/webp"`, because `curl` does not know that type.

The answer is `{"message":"Course Created Successfully"}`, and the course is now on <http://localhost:5173/courses>. `price` and `duration` are plain numbers in the database. The website shows the price in taka and the duration in weeks, so this course says "৳ 500" and "12 weeks". A price of 0 says "Free". To change this, edit `frontend/src/format.js`.

To add a lecture, use the course's `_id` from <http://localhost:5001/api/course/all>. Keep the `;type=video/mp4` part, because `curl` does not know video types either:

```sh
curl -X POST http://localhost:5001/api/course/PASTE_COURSE_ID_HERE \
  -H "token: PASTE_YOUR_TOKEN_HERE" \
  -F "title=Lesson 1" \
  -F "description=Your first HTML page" \
  -F "file=@lesson.mp4;type=video/mp4"
```

The website lists the lessons of a course in the order in which you added them.

## Change the look

Every course is shown as a clothbound book with gold lettering. These files are in `frontend/`:

- **Colours and fonts:** the variables at the top of `src/App.css`. The fonts are npm packages, loaded in `src/main.jsx`. If you change the page background (`--wall`), also change `theme-color` in `index.html`. The wall in the picture of the shelf has the same colour, but it is part of the picture.
- **Name of the site:** `siteName` in `src/config.js`, and the `<title>` in `index.html`.
- **Cloth of a book:** `src/components/book/cloths.js`. It depends on the place of the course in the list: the first course gets the first cloth, and after the last cloth it starts again. Keep the order, because the books in the picture of the shelf have the same colours.
- **Symbol on a book:** `src/components/book/symbols.js`. It looks for English and Bangla words such as "physics" or "গণিত", first in the title and then in the category. If nothing matches, the book gets a star. To add a word, put it in the list in small letters.

A new course needs no design work. Its title and symbol are drawn on a picture of a blank book.

## API

"User" means you must send a login token in the `token` header. "Admin" means the token must belong to an admin.

| Method | Path | Who | Body | Status codes |
|---|---|---|---|---|
| GET | `/` | Everyone | none | 200 |
| POST | `/api/user/register` | Everyone | JSON: `name`, `email`, `password` (8 characters or more) | 200 code sent, 400, 409 email has an account, 422 mail server refused the address, 429, 500 email not sent |
| POST | `/api/user/verify` | Everyone | JSON: `otp` (as text), `activationToken` (from register) | 200 account made, 400 wrong or old code, 409 email has an account, 429 |
| POST | `/api/user/login` | Everyone | JSON: `email`, `password` | 200 with `token` and `user`, 400, 401 wrong email or password, 429 |
| GET | `/api/user/me` | User | none | 200, 401 |
| GET | `/api/user/all-user` | Admin | none | 200, 401, 403 |
| GET | `/api/course/all` | Everyone | none | 200 |
| GET | `/api/course/:id` | Everyone | none | 200, 400, 404 |
| GET | `/api/course/:id/lectures` | Everyone | none | 200 with `lectures`: the `_id`, `title` and `description` of each, oldest first, 400, 404 |
| POST | `/api/course/new` | Admin | Form: `title`, `description`, `category`, `createdBy`, `price`, `duration`, `file` (jpg, png or webp, up to 5 MB) | 201, 400, 401, 403, 413 file too large |
| POST | `/api/course/:id` | Admin | Form: `title`, `description`, `file` (mp4 or webm, up to 500 MB) | 201, 400, 401, 403, 404, 413 file too large |
| GET | `/uploads/images/:name` | Everyone | none | 200, 404 |

"Form" means `multipart/form-data`, which is what `curl -F` sends.

What the codes mean on every route:

- 400: something in the request is missing or wrong
- 401: no token, or the token is not valid. Log in again.
- 403: you are logged in, but you are not an admin
- 404: not found
- 429: too many requests. Wait and try again. Every `/api` route can answer this, see the rate limits below.
- 500: a problem on the server. The details are in the server's terminal.

Errors are JSON with a `message`. When the data you sent is wrong, there is also an `errors` list with the name of each wrong field.

## Security notes

- **Never commit `.env`.** It holds your database address, secrets and email password. Git ignores it. Only `.env.example`, with empty values, belongs in git.
- **Sign-up codes** have 6 digits, work once, and expire after 5 minutes. After 5 wrong tries you must register again. The database stores only a hash of the code.
- **Passwords** are stored as bcrypt hashes, never as plain text.
- **Login tokens** work for 15 days. Logging out only deletes the token from your browser.
- **Lecture videos** are not public. Only course images can be opened by address. The titles and descriptions of lectures are public.
- **Rate limits** slow down password guessing and email spam:

| What | Limit |
|---|---|
| Failed logins | 10 per IP address and 30 per email, in 15 minutes |
| Sign-ups | 5 per IP address and 3 per email, in 1 hour. Forms with a mistake do not count. |
| Checking a code | 20 per IP address, in 15 minutes |
| All API requests together | 1000 per IP address, in 15 minutes |

The limits are kept in memory, so restarting the server clears them. If you put the server online behind a proxy, read the comment about `trust proxy` in `server/app.js` first.

## Scripts

Run these inside `server/`:

| Command | What it does |
|---|---|
| `npm run dev` | Starts the server and restarts it when you change a file |
| `npm start` | Starts the server without restarting on changes |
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
