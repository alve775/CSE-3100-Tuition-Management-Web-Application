import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import {
  adam,
  algebra,
  ann,
  answerGet,
  asUser,
  ivy,
  networkError,
  openApp,
  physics,
  serverError,
} from "./helpers.jsx";

const contents = [
  { _id: "l1", title: "Numbers", description: "Count to ten.\nThen go on." },
  { _id: "l2", title: "Letters", description: "A letter is a number we do not know yet." },
  { _id: "l3", title: "Equations", description: "Both sides are the same." },
];
const lecture = (index, key = "k") => ({
  lecture: { ...contents[index], course: "c1" },
  video: `api/lecture/${contents[index]._id}/video?key=${key}`,
});
const entry = (...done) => ({ course: "c1", lessons: 3, done, next: "l1" });

const answers = (person, ...entries) => ({
  ...asUser(person),
  "/api/my/courses": { courses: entries },
  "/api/course/all": { courses: [{ ...algebra, owner: ivy._id }, physics] },
  "/api/course/c1/lectures": { lectures: contents },
  "/api/lecture/l1": lecture(0),
  "/api/lecture/l2": lecture(1),
  "/api/lecture/l3": lecture(2),
});

const page = () => within(screen.getByRole("main"));
const video = () => document.querySelector("video");
const title = (name) => page().findByRole("heading", { name, level: 1 });
const doneBox = () => page().getByRole("checkbox", { name: "Done" });
const lessonLink = (name) => page().getByRole("link", { name });

// Opens a lesson and waits until its video is there
async function openLesson(id) {
  const user = openApp(`/courses/c1/lessons/${id}`);
  await waitFor(() => expect(video()).toBeInTheDocument());
  return user;
}

// Makes requests of this kind wait. Gives back a list of functions that answer them.
function waitWith(method) {
  const replies = [];
  axios[method].mockImplementation(
    () => new Promise((resolve, reject) => {
      replies.push((data) =>
        act(async () => (data instanceof Error ? reject(data) : resolve({ data })))
      );
    })
  );
  return replies;
}

describe("Lesson", () => {
  it("shows the video, the text, and the contents with this lesson marked", async () => {
    answerGet(answers(ann, entry("l1")));
    await openLesson("l2");

    expect(await title("Letters")).toBeInTheDocument();
    expect(page().getByText("A letter is a number we do not know yet.")).toBeInTheDocument();
    expect(video()).toHaveAttribute("src", "http://api.test/api/lecture/l2/video?key=k");
    expect(video()).toHaveAttribute("controls");
    expect(document.title).toBe("Letters | Tuition");
    expect(page().getByRole("link", { name: "Algebra" })).toHaveAttribute("href", "/courses/c1");

    expect(page().getByText("1 of 3 lessons done")).toBeInTheDocument();
    const list = within(page().getByRole("list"));
    expect(list.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/courses/c1/lessons/l1",
      "/courses/c1/lessons/l3",
    ]);
    expect(list.getByText("Letters")).toHaveAttribute("aria-current", "page");
    expect(lessonLink(/^Numbers\W+done$/)).toBeInTheDocument();
  });

  it("Next lesson opens the next one, with the focus on its title and never the old video", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");

    const replies = waitWith("get");
    await user.click(lessonLink("Next lesson"));
    expect(await title("Letters")).toHaveFocus();
    expect(window.location.pathname).toBe("/courses/c1/lessons/l2");
    expect(video()).not.toBeInTheDocument();

    await replies[0](lecture(1));
    expect(video()).toHaveAttribute("src", "http://api.test/api/lecture/l2/video?key=k");
  });

  it("keeps the focus when a lesson is opened from the contents", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");
    await user.click(lessonLink("Equations"));

    expect(await title("Equations")).toHaveFocus();
  });

  it("ignores a late answer for a lesson that is not open any more", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");

    const replies = waitWith("get");
    await user.click(lessonLink("Letters"));
    await user.click(lessonLink("Equations"));
    await replies[1](lecture(2));
    await replies[0](lecture(1));

    expect(await title("Equations")).toBeInTheDocument();
    expect(video()).toHaveAttribute("src", "http://api.test/api/lecture/l3/video?key=k");
  });

  it("works without the contents, if those cannot be loaded", async () => {
    answerGet({ ...answers(ann, entry()), "/api/course/c1/lectures": networkError() });
    await openLesson("l1");

    expect(await title("Numbers")).toBeInTheDocument();
    expect(page().getByRole("alert")).toHaveTextContent("The lessons could not be loaded");
    expect(doneBox()).not.toBeChecked();
    expect(page().queryByText(/last lesson|finished/)).not.toBeInTheDocument();
  });
});

describe("Ticking off a lesson", () => {
  it("shows the tick at once, everywhere on the page", async () => {
    answerGet(answers(ann, entry("l1")));
    const replies = waitWith("put");
    const user = await openLesson("l2");
    expect(doneBox()).not.toBeChecked();

    await user.click(doneBox());
    expect(doneBox()).toBeChecked();
    expect(page().getByText("2 of 3 lessons done")).toBeInTheDocument();
    expect(axios.put.mock.lastCall[0]).toBe("http://api.test/api/lecture/l2/done");

    await replies[0]({ course: entry("l1", "l2") });
    expect(doneBox()).toBeChecked();
  });

  it("takes the tick away again", async () => {
    answerGet(answers(ann, entry("l1", "l2")));
    axios.delete.mockResolvedValue({ data: { course: entry("l1") } });
    const user = await openLesson("l2");
    await user.click(doneBox());

    expect(doneBox()).not.toBeChecked();
    expect(axios.delete.mock.lastCall[0]).toBe("http://api.test/api/lecture/l2/done");
    expect(await page().findByText("1 of 3 lessons done")).toBeInTheDocument();
  });

  it("goes back and says why, if it could not be saved", async () => {
    answerGet(answers(ann, entry()));
    const replies = waitWith("put");
    const user = await openLesson("l1");
    await user.click(doneBox());
    expect(doneBox()).toBeChecked();

    await replies[0](networkError());
    expect(doneBox()).not.toBeChecked();
    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
  });

  it("sends quick clicks one after the other, and the last one counts", async () => {
    answerGet(answers(ann, entry()));
    const on = waitWith("put");
    const off = waitWith("delete");
    const user = await openLesson("l1");

    await user.click(doneBox());
    await user.click(doneBox());
    expect(doneBox()).not.toBeChecked();
    // Two requests on their way together could arrive in the wrong order.
    expect(axios.delete).not.toHaveBeenCalled();

    await on[0]({ course: entry("l1") });
    expect(doneBox()).not.toBeChecked();
    await off[0]({ course: entry() });
    expect(doneBox()).not.toBeChecked();
  });

  it("never sends a queued tick under a different login", async () => {
    answerGet(answers(ann, entry()));
    const on = waitWith("put");
    const user = await openLesson("l1");
    await user.click(doneBox());
    await user.click(doneBox());
    localStorage.setItem("token", "different-login");
    await on[0]({ course: entry("l1") });
    expect(axios.delete).not.toHaveBeenCalled();
  });

  it("happens by itself when the video ends, but only once", async () => {
    answerGet(answers(ann, entry()));
    axios.put.mockResolvedValue({ data: { course: entry("l1") } });
    await openLesson("l1");

    fireEvent.ended(video());
    expect(doneBox()).toBeChecked();
    await waitFor(() => expect(axios.put).toHaveBeenCalledTimes(1));

    fireEvent.ended(video());
    expect(axios.put).toHaveBeenCalledTimes(1);
  });

  it("is not there for somebody who only edits the course", async () => {
    answerGet(answers(ivy));
    await openLesson("l1");

    fireEvent.ended(video());
    expect(axios.put).not.toHaveBeenCalled();
    expect(page().queryByRole("checkbox")).not.toBeInTheDocument();
    expect(page().queryByText(/lessons done/)).not.toBeInTheDocument();
    expect(lessonLink("Next lesson")).toBeInTheDocument();
  });

  it("is there for an admin who takes the course", async () => {
    answerGet(answers(adam, entry("l1")));
    await openLesson("l1");

    expect(doneBox()).toBeChecked();
  });

  it("still works for a student when My courses could not be loaded", async () => {
    answerGet({ ...answers(ann), "/api/my/courses": serverError(500, "Oops") });
    axios.put.mockResolvedValue({ data: { course: entry("l1", "l2") } });
    const user = await openLesson("l2");
    await user.click(doneBox());

    expect(await page().findByText("2 of 3 lessons done")).toBeInTheDocument();
  });
});

describe("The last lesson", () => {
  it("says that the course is finished, as soon as everything is done", async () => {
    answerGet(answers(ann, entry("l1", "l2")));
    axios.put.mockResolvedValue({ data: { course: entry("l1", "l2", "l3") } });
    const user = await openLesson("l3");
    expect(page().getByText("This is the last lesson.")).toBeInTheDocument();
    expect(page().queryByRole("link", { name: /Next lesson|Go to lesson/ })).not.toBeInTheDocument();

    await user.click(doneBox());
    expect(page().getByText("You finished this course")).toBeInTheDocument();
    expect(page().getByRole("link", { name: "My courses" })).toHaveAttribute("href", "/my-courses");
  });

  it.each([
    [["l1", "l3"], "This is the last lesson. 1 lesson is not done yet.", 2],
    [["l1"], "This is the last lesson. 2 lessons are not done yet.", 2],
    [[], "This is the last lesson. 3 lessons are not done yet.", 1],
  ])("with %j done, it leads to the first open one", async (done, text, number) => {
    answerGet(answers(ann, entry(...done)));
    await openLesson("l3");

    expect(page().getByText(text)).toBeInTheDocument();
    const link = lessonLink(`Go to lesson ${number}`);
    expect(link).toHaveAttribute("href", `/courses/c1/lessons/l${number}`);
  });

  it("says nothing about that to somebody who only edits the course", async () => {
    answerGet(answers(ivy));
    await openLesson("l3");

    expect(page().queryByText(/last lesson|finished/)).not.toBeInTheDocument();
    expect(page().queryByRole("link", { name: "Next lesson" })).not.toBeInTheDocument();
  });
});

describe("A video that cannot be played", () => {
  // As if it stopped here because its address is too old
  function stopAt(second) {
    video().currentTime = second;
    fireEvent.error(video());
  }
  const tryAgain = () => page().getByRole("button", { name: "Try again" });

  it("gets a new address, and goes on at the same second", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");
    stopAt(42);
    expect(page().getByRole("alert")).toHaveTextContent("This video could not be played.");
    expect(video()).not.toBeInTheDocument();

    answerGet({ ...answers(ann, entry()), "/api/lecture/l1": lecture(0, "new") });
    await user.click(tryAgain());
    await waitFor(() => expect(video()).toBeInTheDocument());
    expect(video()).toHaveAttribute("src", "http://api.test/api/lecture/l1/video?key=new");
    expect(video()).toHaveFocus();
    fireEvent.loadedMetadata(video());
    expect(video().currentTime).toBe(42);
  });

  it("still knows the second when the next try fails too", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");
    stopAt(42);
    await user.click(tryAgain());
    await waitFor(() => expect(video()).toBeInTheDocument());
    stopAt(0);
    await user.click(tryAgain());

    await waitFor(() => expect(video()).toBeInTheDocument());
    fireEvent.loadedMetadata(video());
    expect(video().currentTime).toBe(42);
  });

  it("keeps the page and the button while there is no connection", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");
    stopAt(42);
    answerGet({ "/api/lecture/l1": networkError() });
    await user.click(tryAgain());

    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
    expect(await title("Numbers")).toBeInTheDocument();
    expect(tryAgain()).toHaveFocus();
  });

  it("says so when the lesson was deleted in the meantime", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");
    stopAt(42);
    answerGet({ "/api/lecture/l1": serverError(404, "No lesson with this id") });
    await user.click(tryAgain());

    expect(await title("There is no such lesson")).toBeInTheDocument();
  });

  it("is forgotten in the next lesson", async () => {
    answerGet(answers(ann, entry()));
    const user = await openLesson("l1");
    stopAt(42);
    await user.click(lessonLink("Next lesson"));

    await waitFor(() => expect(video()).toBeInTheDocument());
    expect(page().queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.loadedMetadata(video());
    expect(video().currentTime).toBe(0);
  });
});

describe("A lesson that cannot be shown", () => {
  it("waits for permission before showing controls to someone without an enrollment", async () => {
    const data = answers(ann);
    let deny;
    const protectedLesson = new Promise((_, reject) => (deny = reject));
    axios.get.mockImplementation(async (url) => {
      const path = new URL(url).pathname;
      return path === "/api/lecture/l1" ? protectedLesson : { data: data[path] };
    });
    openApp("/courses/c1/lessons/l1");
    await waitFor(() => expect(axios.get.mock.calls.some(([url]) => url.endsWith("/lectures"))).toBe(true));
    await act(async () => {});
    expect(page().queryByRole("checkbox")).not.toBeInTheDocument();
    expect(page().queryByRole("link", { name: "Next lesson" })).not.toBeInTheDocument();
    expect(page().getByText("Loading lesson...")).toBeInTheDocument();
    await act(async () => deny(serverError(403, "Take this course to watch its lessons")));
    expect(lessonLink("Open the course")).toBeInTheDocument();
  });

  it("leads somebody who does not take the course to its page", async () => {
    const message = "Take this course to watch its lessons";
    answerGet({ ...answers(ann), "/api/lecture/l1": serverError(403, message) });
    openApp("/courses/c1/lessons/l1");

    expect(await title(message)).toBeInTheDocument();
    expect(lessonLink("Open the course")).toHaveAttribute("href", "/courses/c1");
  });

  it.each([
    ["was deleted", serverError(404, "No lesson with this id")],
    ["has an address that cannot be right", serverError(400, "Invalid lesson id")],
    ["belongs to another course", { ...lecture(0), lecture: { ...contents[0], course: "c2" } }],
  ])("says so when it %s", async (_, answer) => {
    answerGet({ ...answers(ann, entry()), "/api/lecture/l1": answer });
    openApp("/courses/c1/lessons/l1");

    expect(await title("There is no such lesson")).toBeInTheDocument();
    expect(page().getByText("The teacher may have removed it.")).toBeInTheDocument();
    expect(lessonLink("Back to the course")).toHaveAttribute("href", "/courses/c1");
    expect(video()).not.toBeInTheDocument();
    expect(document.title).toBe("Lesson | Tuition");
  });

  it.each(["/api/lecture/l1", "/api/course/all"])("says when %s fails, and Try again helps", async (path) => {
    answerGet({ ...answers(ann, entry()), [path]: serverError(500, "Database is down") });
    const user = openApp("/courses/c1/lessons/l1");
    expect(await title("This lesson could not be loaded")).toBeInTheDocument();
    expect(page().getByText("Database is down")).toBeInTheDocument();

    answerGet(answers(ann, entry()));
    await user.click(page().getByRole("button", { name: "Try again" }));
    expect(await title("Numbers")).toBeInTheDocument();
    expect(page().queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says when there is not even such a course", async () => {
    answerGet(answers(ann));
    openApp("/courses/nope/lessons/l1");

    expect(await title("There is no such course")).toBeInTheDocument();
    expect(page().getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");
  });
});
