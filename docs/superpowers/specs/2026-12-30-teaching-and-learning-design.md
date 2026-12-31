# Teaching and learning

Agreed on 30 December 2026. It builds on the [Library redesign](2026-12-30-library-redesign-design.md),
and every design rule in that document still holds.

## Why

The site could show courses, but nobody could add one from a page, join one or watch one. After this,
an instructor uploads a course, a student takes it, and an admin looks after both.

## Who can do what

| | Student (`user`) | Instructor (`instructor`) | Admin (`admin`) |
|---|---|---|---|
| Take a course, watch it, tick off lessons | yes | yes | yes |
| Add a course | no | yes | yes |
| Edit or delete a course and its lessons | no | only their own | every course |
| See all accounts and change roles | no | no | yes, but not their own role |

Four words with an exact meaning in this document:

- **teacher**: a user whose role is `instructor` or `admin`
- **editor** of a course: an admin, or the instructor who owns it. An instructor who becomes a student
  again is no longer an editor.
- **taker** of a course: a user who joined it
- **watcher** of a course: a taker or an editor

New accounts are students. An admin makes instructors on the People page. The first admin is made with
`npm run make-admin -- you@example.com` in `server/`.

**There is no payment.** The price is shown, and joining is one click. Where a price is above 0, the
course page says "No payment is taken on this site."

## Data

- **User**: `role` is `user`, `instructor` or `admin`. The never used field `subscription` goes away.
- **Courses**: new field `owner`, the id of the account that added it. Older courses have none, and only
  admins can edit those. `image` is no longer required, because every course already gets a drawn cover.
- **Lecture**: new field `duration`, the length of the video in seconds. The server reads it from the file,
  and it is null if the file does not tell. Older lessons get theirs when the server starts. Lessons are in
  the order in which they were added.
- **Enrollment** (new): `user`, `course`, `done` (ids of finished lessons), `createdAt`. A user has at
  most one per course, and the database enforces that.

The code says "lecture" where people read "lesson". That is how the project started, so keep it.

## API

Every route below needs the login token in the `token` header, except the video itself. "Form" is
`multipart/form-data`, with the file in the field `file`.

| Method and path | Who | Body | Answer |
|---|---|---|---|
| `GET /api/teach/courses` | teacher | | 200 `{ courses: [{ course, lessons, students }] }`: the id of each course and two numbers. An instructor gets their own courses, an admin gets all. |
| `POST /api/course/new` | teacher | Form: `title`, `description`, `category`, `createdBy`, `price`, `duration`, optional image | 201 `{ message: "Course added", course }` |
| `PUT /api/course/:id` | editor | the same Form. No image means: keep the old one. | 200 `{ message: "Course saved", course }` |
| `DELETE /api/course/:id` | editor | | 200 `{ message: "Course deleted" }` |
| `POST /api/course/:id` | editor | Form: `title`, `description`, video | 201 `{ message: "Lesson added", lecture }` |
| `PUT /api/lecture/:id` | editor | Form: `title`, `description`, optional video | 200 `{ message: "Lesson saved", lecture }` |
| `DELETE /api/lecture/:id` | editor | | 200 `{ message: "Lesson deleted" }` |
| `GET /api/my/courses` | user | | 200 `{ courses: [entry] }`, the last joined first |
| `POST /api/course/:id/enroll` | user | | 201, or 200 if they already take it: `{ message: "This course is now in My courses", course: entry }` |
| `GET /api/lecture/:id` | watcher | | 200 `{ lecture: { _id, title, description, course }, video }` |
| `GET /api/lecture/:id/video?key=...` | whoever has the key | | the file, 200 or 206 |
| `PUT /api/lecture/:id/done` | taker | | 200 `{ course: entry }` |
| `DELETE /api/lecture/:id/done` | taker | | 200 `{ course: entry }` |
| `PUT /api/user/:id/role` | admin | JSON: `role` | 200 `{ message: "Rafi is now an instructor", user }` |

An **entry** says how far a student is in one course:

```js
{
  course: "65a1...",       // id of the course
  lessons: 8,              // how many lessons it has now
  done: ["65b2...", ...],  // ids of the finished ones
  next: "65b4...",         // open this one next: the first that is not done, or the first
                           // lesson when all are done. null when there are no lessons.
}
```

`video` is an address on the API without a slash in front, like `image`: `api/lecture/<id>/video?key=...`

Routes that already exist keep working: `GET /api/course/all` (now oldest first, and with `owner`),
`GET /api/course/:id`, `GET /api/course/:id/lectures`, `GET /api/user/all-user`.

### Errors

The form of an error does not change: `{ message }`, and for wrong fields also `errors: [{ field, message }]`.

| Status | Message | When |
|---|---|---|
| 401 | as today | no token, or a bad one |
| 403 | Only instructors can do this | not a teacher |
| 403 | This is not your course | not an editor |
| 403 | Take this course to watch its lessons | not a watcher |
| 403 | You are not taking this course | ticking off a lesson without being a taker |
| 403 | You cannot change your own role | an admin and their own account |
| 403 | This video link has expired. Please reload the page. | the key is missing, wrong or too old |
| 404 | No course with this id / No lesson with this id / No account with this id | |

An upload route checks in this order: login, id, does it exist, may they, and only then the file and the
fields. So a stranger can never make the server save a file.

### Videos stay private

`<video src>` cannot send a header, so the login token cannot protect the file. Instead
`GET /api/lecture/:id` gives a watcher an address with a key in it. The key is a JWT that works for one
lesson and for 6 hours. A key is not a login token and a login token is not a key.

The video route answers `Range` requests. Without that, jumping in a video does not work, and Safari
plays nothing.

### Files

Deleting a lesson or a course also deletes its files, its ticks and its enrollments. Replacing a picture
or video deletes the old file, but only after the new one is saved. A failed request leaves no file behind.

## Pages

| Address | For | What it is |
|---|---|---|
| `/courses/:id` | everyone | as today, plus joining and going on |
| `/my-courses` | logged in | the books they are taking, with a ribbon that shows how far they are |
| `/courses/:id/lessons/:lessonId` | logged in | one lesson: the video, its text, the contents |
| `/teach` | teacher | the books they may edit |
| `/teach/new` | teacher | a form, with the cover appearing beside it |
| `/teach/:id` | editor | lessons, details, delete |
| `/people` | admin | all accounts, with their role |

A logged-out visitor who opens a page for logged-in people goes to the login page, and after logging in
to the page they wanted. Someone with the wrong role sees "This page is for instructors" or "This page is
for admins", with a link to the courses.

### Header and account page

Logged in, the header has: Courses, My courses, Teach (teachers), People (admins), About, Account. On a
phone (760px and less) only Courses, My courses and Account stay. The account page is the way to the
others: its right page lists My courses, Teach and People like a table of contents. The library card also
says the role.

### Course page

Under the description, depending on who looks:

| Who | What they see |
|---|---|
| Logged out | button "Log in to take this course", and "New here? Create account" |
| Logged in, not taking it | button "Take this course" |
| Taking it, nothing done | button "Start" |
| Taking it, some done | "3 of 8 lessons done", button "Continue" |
| Taking it, all done | "You finished this course", button "Watch again" |
| Taking it, no lessons | "You are taking this course. It has no lessons yet." |
| Editor | quiet button "Edit this course". The owner does not see "Take this course". |

While we do not know yet who is looking, nothing is there, so the wrong button never flashes. For a
watcher the titles in the contents are links, and finished lessons have a tick.

### My courses

The same grid of books as on the courses page. Below each book: "3 of 8 lessons done" and a link "Start",
"Continue" or "Watch again" to the right lesson. A silk ribbon hangs out under the book. It gets longer
with every finished lesson, and it is not there when nothing is done. The ribbon is the one new ornament
of these pages.

### Lesson page

An open book with a wide left page. Left: the video, the title, the text, a checkbox "Done" and a button
"Next lesson". Right: the contents, with ticks and the current lesson marked. When a video ends, the
lesson is ticked off by itself. After the last lesson it says "You finished this course", if that is true.

### Teach

The same grid of books, with "8 lessons" and "12 students" below each, and for an admin also the teacher.
A button "Add a course".

**The form for a course** stands on paper. Beside it lies the closed book, and its cover shows the title
and the symbol while the instructor types. Fields: title, category (suggests the ones that exist), teacher
(filled in with their own name), length in weeks, price in taka (0 means free), description, picture
(optional). After adding a course they go straight to its page to add the first lesson.

**The page of one course** has three parts. First an open book: the lessons on the left, each with "Edit"
and "Delete", and on the right the form "Add a lesson". "Edit" puts that lesson in the form. While a video
uploads, the form shows how far it is and can be cancelled. Then the details, the same form as above. Last,
"Delete this course".

Deleting always asks first and says what is lost: "Algebra, its 8 lessons and their videos are deleted for
good. 12 students lose access."

### People

A register on paper: name, email, date joined and role. A field finds people by name or email. A new role is
saved at once. Making someone an admin asks first. An admin sees their own role but cannot change it.

## What must not go wrong

1. A big upload loses its connection. The form keeps what was typed and says what happened, and the server
   keeps no half file.
2. A phone video (`.mov`) or a file above 500 MB. The form says so before it starts to upload.
3. A double click on "Take this course" or "Add lesson". There is one enrollment and one lesson.
4. A student opens a lesson that the teacher just deleted. The page says so and leads back to the course.
5. The login runs out while someone is working. They come to the login page, and after that back.
6. Very long titles, titles in capitals and Bangla titles, everywhere a title can be.

## Not included

Payment, quizzes and certificates, changing the order of lessons, deleting accounts, password reset, and
giving a course to another instructor.

## Other choices

- **A separate instructor login page**: more pages, and one person could need two accounts. A role on the
  account does the same.
- **Anyone may choose "instructor" when signing up**: simpler, but then every stranger could publish on the
  site. So an admin decides.
- **Videos from YouTube instead of uploads**: saves disk space, but then every video is public or needs a
  Google account. Uploading already existed in the server.
