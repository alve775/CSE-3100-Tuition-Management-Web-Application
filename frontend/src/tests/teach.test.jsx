import { act, screen, waitFor, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import {
  adam,
  algebra,
  answerGet,
  asUser,
  ivy,
  networkError,
  openApp,
  physics,
  serverError,
} from "./helpers.jsx";

const numbers = { _id: "l1", title: "Numbers", description: "What a number is" };
const limits = { _id: "l2", title: "Limits", description: "Coming closer" };
const proofs = { _id: "l3", title: "Proofs", description: "Being sure" };

const hers = { ...algebra, owner: ivy._id };
const alsoHers = { ...physics, owner: ivy._id };

// Ivy owns Algebra, which has three lessons, and Physics, which is still empty.
const answers = {
  ...{ "/api/user/me": { user: ivy }, "/api/my/courses": { courses: [] } },
  "/api/course/all": { courses: [hers, alsoHers] },
  "/api/teach/courses": {
    courses: [
      { course: "c1", lessons: 3, students: 12 },
      { course: "c2", lessons: 0, students: 0 },
    ],
  },
  "/api/course/c1/lectures": { lectures: [numbers, limits, proofs] },
  "/api/course/c2/lectures": { lectures: [] },
};

function openAs(person, url, changes) {
  answerGet({ ...answers, ...asUser(person), ...changes });
  return openApp(url);
}

// Makes the next request of this kind wait until the test answers it. A real server needs a
// moment too, and in that moment a second click must not send anything.
function waitForAnswer(method) {
  let answer;
  axios[method].mockReturnValue(new Promise((resolve) => (answer = resolve)));
  return (data) => act(async () => answer({ data }));
}

// Everything on the page itself, without the header and the footer
const page = () => within(screen.getByRole("main"));
const dialog = () => within(screen.getByRole("dialog"));

// The book of one course in the list, with the text below it
const book = async (title) => {
  const heading = await screen.findByRole("heading", { name: title });
  return within(heading.closest("article"));
};

describe("Teach", () => {
  it("finds a course added elsewhere after the site was opened", async () => {
    const user = openAs(ivy, "/account", { "/api/course/all": { courses: [hers] } });
    const header = within(screen.getByRole("banner"));
    const link = await header.findByRole("link", { name: "Teach" });
    answerGet(answers);
    await user.click(link);
    expect((await book("Physics")).getByText("No lessons yet")).toBeInTheDocument();
  });

  it("rechecks a missing course once and shows the empty state if it was deleted", async () => {
    openAs(ivy, "/teach", { "/api/course/all": { courses: [] } });
    await screen.findByText("You have no courses yet.");
    expect(axios.get.mock.calls.filter(([url]) => url.endsWith("/api/course/all"))).toHaveLength(2);
  });

  it("shows a book for every course, with its numbers", async () => {
    openAs(ivy, "/teach");

    const first = await book("Algebra");
    expect(first.getByText("3 lessons")).toBeInTheDocument();
    expect(first.getByText("12 students")).toBeInTheDocument();
    expect(first.getByRole("link")).toHaveAttribute("href", "/teach/c1");

    const second = await book("Physics");
    expect(second.getByText("No lessons yet")).toBeInTheDocument();
    expect(second.getByText("No students yet")).toBeInTheDocument();

    // She knows that these are her own.
    expect(screen.queryByText("Teacher A")).not.toBeInTheDocument();
    expect(page().getByRole("link", { name: "Add a course" })).toHaveAttribute("href", "/teach/new");
  });

  it("says 1 lesson and 1 student", async () => {
    openAs(ivy, "/teach", {
      "/api/teach/courses": { courses: [{ course: "c1", lessons: 1, students: 1 }] },
    });

    const only = await book("Algebra");
    expect(only.getByText("1 lesson")).toBeInTheDocument();
    expect(only.getByText("1 student")).toBeInTheDocument();
    // The server did not send this one, so it is not hers to change.
    expect(screen.queryByRole("heading", { name: "Physics" })).not.toBeInTheDocument();
  });

  it("also shows an admin who the teacher is", async () => {
    openAs(adam, "/teach");

    expect((await book("Algebra")).getByText("Teacher A")).toBeInTheDocument();
  });

  it("says so while the courses load, and when there are none", async () => {
    openAs(ivy, "/teach", { "/api/teach/courses": { courses: [] } });

    expect(await screen.findByText("Loading your courses...")).toBeInTheDocument();
    expect(await screen.findByText("You have no courses yet.")).toBeInTheDocument();
    expect(page().getAllByRole("link", { name: "Add a course" })).toHaveLength(1);
  });

  it.each(["/api/teach/courses", "/api/course/all"])(
    "says so when %s fails, and Try again loads it",
    async (path) => {
      const user = openAs(ivy, "/teach", { [path]: serverError(500, "Database is down") });

      const problem = await screen.findByRole("alert");
      expect(problem).toHaveTextContent("Your courses could not be loaded. Database is down");

      answerGet(answers);
      await user.click(screen.getByRole("button", { name: "Try again" }));
      expect((await book("Algebra")).getByText("3 lessons")).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    }
  );
});

describe("The page of one course", () => {
  it("lists the lessons in order, with links to their pages", async () => {
    openAs(ivy, "/teach/c1");

    expect(await screen.findByRole("heading", { name: "Algebra", level: 1 })).toBeInTheDocument();
    expect(page().getByRole("link", { name: "Teach" })).toHaveAttribute("href", "/teach");
    expect(page().getByRole("link", { name: "Open the course page" })).toHaveAttribute("href", "/courses/c1");

    const list = within(await screen.findByRole("list", { name: "Lessons" }));
    const links = list.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["Numbers", "Limits", "Proofs"]);
    expect(links[1]).toHaveAttribute("href", "/courses/c1/lessons/l2");
    expect(list.getByRole("button", { name: "Edit lesson: Limits" })).toHaveTextContent("Edit");
    expect(list.getByRole("button", { name: "Delete lesson: Limits" })).toHaveTextContent("Delete");
  });

  it("points to the form when there are no lessons", async () => {
    openAs(ivy, "/teach/c2");

    expect(await screen.findByText("Use the form to add the first lesson of this course.")).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Add a lesson" })).toBeInTheDocument();
  });

  it("says so when the lessons cannot be loaded, and Try again loads them", async () => {
    const user = openAs(ivy, "/teach/c1", { "/api/course/c1/lectures": networkError() });
    expect(await screen.findByRole("alert")).toHaveTextContent("The lessons could not be loaded.");

    answerGet(answers);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Limits" })).toBeInTheDocument();
  });

  it.each([
    ["This is not your course", "/teach/c1", { courses: [{ ...algebra, owner: adam._id }] }],
    ["There is no such course", "/teach/nope", { courses: [hers] }],
  ])("says: %s", async (title, url, courses) => {
    openAs(ivy, url, { "/api/course/all": courses });

    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(document.title).toBe("Edit course | Tuition");
    expect(page().getByRole("link", { name: "Teach" })).toHaveAttribute("href", "/teach");
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("lets an admin change a course that nobody owns", async () => {
    openAs(adam, "/teach/c1", { "/api/course/all": { courses: [algebra] } });

    expect(await screen.findByRole("heading", { name: "Algebra", level: 1 })).toBeInTheDocument();
  });

  it("shows an error when the courses cannot be loaded, and Try again opens the page", async () => {
    const user = openAs(ivy, "/teach/c1", { "/api/course/all": serverError(500, "Database is down") });
    expect(await screen.findByRole("alert")).toHaveTextContent("Database is down");

    answerGet(answers);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Algebra", level: 1 })).toBeInTheDocument();
  });
});

describe("Deleting a lesson", () => {
  const deleteButton = (title) => screen.findByRole("button", { name: `Delete lesson: ${title}` });

  it("asks first, and Cancel deletes nothing", async () => {
    const user = openAs(ivy, "/teach/c1");
    await user.click(await deleteButton("Limits"));

    const question = screen.getByRole("dialog", { name: "Delete this lesson?" });
    expect(question).toHaveAccessibleDescription(
      "Limits and its video are deleted for good. This also removes all questions and replies for this lesson."
    );
    await user.click(dialog().getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(axios.delete).not.toHaveBeenCalled();
  });

  it("sends one request, and the focus goes to the next lesson", async () => {
    const user = openAs(ivy, "/teach/c1");
    await user.click(await deleteButton("Limits"));

    const answerDelete = waitForAnswer("delete");
    await user.dblClick(dialog().getByRole("button", { name: "Delete lesson" }));
    expect(dialog().getByRole("button", { name: "Please wait..." })).toBeDisabled();
    answerGet({ ...answers, "/api/course/c1/lectures": { lectures: [numbers, proofs] } });
    await answerDelete({ message: "Lesson deleted" });

    expect(await screen.findByText("Lesson deleted")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("link", { name: "Limits" })).not.toBeInTheDocument());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await deleteButton("Proofs")).toHaveFocus();
    expect(axios.delete).toHaveBeenCalledTimes(1);
    expect(axios.delete.mock.lastCall[0]).toBe("http://api.test/api/lecture/l2");
  });

  it("the focus goes to the lesson before when it was the last one", async () => {
    const user = openAs(ivy, "/teach/c1");
    await user.click(await deleteButton("Proofs"));

    axios.delete.mockResolvedValue({ data: { message: "Lesson deleted" } });
    answerGet({ ...answers, "/api/course/c1/lectures": { lectures: [numbers, limits] } });
    await user.click(dialog().getByRole("button", { name: "Delete lesson" }));

    await waitFor(async () => expect(await deleteButton("Limits")).toHaveFocus());
  });

  it("the focus goes to the form when it was the only one", async () => {
    const user = openAs(ivy, "/teach/c1", { "/api/course/c1/lectures": { lectures: [limits] } });
    await user.click(await deleteButton("Limits"));

    axios.delete.mockResolvedValue({ data: { message: "Lesson deleted" } });
    answerGet({ ...answers, "/api/course/c1/lectures": { lectures: [] } });
    await user.click(dialog().getByRole("button", { name: "Delete lesson" }));

    const form = within(screen.getByRole("form", { name: "Add a lesson" }));
    await waitFor(() => expect(form.getByRole("textbox", { name: "Title" })).toHaveFocus());
  });

  it("closes the form if this lesson was open in it", async () => {
    const user = openAs(ivy, "/teach/c1");
    await user.click(await screen.findByRole("button", { name: "Edit lesson: Limits" }));
    await user.click(await deleteButton("Limits"));

    axios.delete.mockResolvedValue({ data: { message: "Lesson deleted" } });
    answerGet({ ...answers, "/api/course/c1/lectures": { lectures: [numbers, proofs] } });
    await user.click(dialog().getByRole("button", { name: "Delete lesson" }));

    expect(await screen.findByRole("form", { name: "Add a lesson" })).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Edit lesson" })).not.toBeInTheDocument();
  });

  it("leaves the form open if another lesson is in it", async () => {
    const user = openAs(ivy, "/teach/c1");
    await user.click(await screen.findByRole("button", { name: "Edit lesson: Numbers" }));
    await user.click(await deleteButton("Limits"));

    axios.delete.mockResolvedValue({ data: { message: "Lesson deleted" } });
    answerGet({ ...answers, "/api/course/c1/lectures": { lectures: [numbers, proofs] } });
    await user.click(dialog().getByRole("button", { name: "Delete lesson" }));

    await screen.findByText("Lesson deleted");
    expect(screen.getByRole("form", { name: "Edit lesson" })).toBeInTheDocument();
  });

  it("says why it did not work, and the lesson is still there", async () => {
    const user = openAs(ivy, "/teach/c1");
    await user.click(await deleteButton("Limits"));

    axios.delete.mockRejectedValue(networkError());
    await user.click(dialog().getByRole("button", { name: "Delete lesson" }));

    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await deleteButton("Limits")).toBeEnabled();
  });

  it("loads the list again when somebody else was faster", async () => {
    const user = openAs(ivy, "/teach/c1");
    await user.click(await deleteButton("Limits"));

    axios.delete.mockRejectedValue(serverError(404, "No lesson with this id"));
    answerGet({ ...answers, "/api/course/c1/lectures": { lectures: [numbers, proofs] } });
    await user.click(dialog().getByRole("button", { name: "Delete lesson" }));

    expect(await screen.findByText("No lesson with this id")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("link", { name: "Limits" })).not.toBeInTheDocument());
  });
});

describe("Deleting a course", () => {
  const deleteButton = () => screen.findByRole("button", { name: "Delete course" });

  it.each([
    [8, 12, "Algebra, its 8 lessons and their videos are deleted for good. 12 students lose access."],
    [1, 1, "Algebra, its 1 lesson and its video are deleted for good. 1 student loses access."],
    [2, 0, "Algebra, its 2 lessons and their videos are deleted for good."],
    [0, 0, "Algebra is deleted for good."],
  ])("says what is lost with %i lessons and %i students", async (lessons, students, text) => {
    const user = openAs(ivy, "/teach/c1", {
      "/api/teach/courses": { courses: [{ course: "c1", lessons, students }] },
    });
    await user.click(await deleteButton());

    const question = await screen.findByRole("dialog", { name: "Delete this course?" });
    expect(question).toHaveAccessibleDescription(
      text + " This also removes coursework, grades, discussions, certificates, classes, attendance and fee records."
    );
    await user.click(dialog().getByRole("button", { name: "Cancel" }));
    expect(axios.delete).not.toHaveBeenCalled();
  });

  it("asks the server for the numbers only once on a double click", async () => {
    const user = openAs(ivy, "/teach/c1");
    const button = await deleteButton();
    const answerNumbers = waitForAnswer("get");
    await user.dblClick(button);

    const requests = axios.get.mock.calls.filter(([url]) => url.endsWith("/api/teach/courses"));
    expect(requests).toHaveLength(1);
    expect(button).toHaveTextContent("Please wait...");
    expect(button).toHaveFocus();

    await answerNumbers(answers["/api/teach/courses"]);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(button).toHaveTextContent("Delete course");
  });

  it("deletes it with one request and goes to the list", async () => {
    const user = openAs(ivy, "/teach");
    await user.click((await book("Algebra")).getByRole("link"));
    await user.click(await deleteButton());
    await screen.findByRole("dialog");

    const answerDelete = waitForAnswer("delete");
    await user.dblClick(dialog().getByRole("button", { name: "Delete course" }));
    answerGet({
      ...answers,
      "/api/course/all": { courses: [alsoHers] },
      "/api/teach/courses": { courses: [{ course: "c2", lessons: 0, students: 0 }] },
    });
    await answerDelete({ message: "Course deleted" });

    expect(await screen.findByRole("heading", { name: "Teach" })).toBeInTheDocument();
    expect(await screen.findByText("Course deleted")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Physics" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Algebra" })).not.toBeInTheDocument();
    expect(window.location.pathname).toBe("/teach");
    expect(axios.delete).toHaveBeenCalledTimes(1);
    expect(axios.delete.mock.lastCall[0]).toBe("http://api.test/api/course/c1");
  });

  it("removes the book from home even when the catalogue cannot refresh after deletion", async () => {
    const user = openAs(ivy, "/teach/c1");
    await user.click(await deleteButton());
    await screen.findByRole("dialog");
    answerGet({
      ...answers,
      "/api/course/all": networkError(),
      "/api/teach/courses": { courses: [{ course: "c2", lessons: 0, students: 0 }] },
    });
    axios.delete.mockResolvedValue({ data: { message: "Course deleted" } });
    await user.click(dialog().getByRole("button", { name: "Delete course" }));
    await screen.findByRole("heading", { name: "Teach" });
    await user.click(within(screen.getByRole("banner")).getByRole("link", { name: "Tuition" }));
    const shelf = within(await screen.findByRole("region", { name: "Bookshelf" }));
    expect(shelf.getByRole("link", { name: "Physics" })).toBeInTheDocument();
    expect(shelf.queryByRole("link", { name: "Algebra" })).not.toBeInTheDocument();
  });

  it("says why it did not work, and stays on the page", async () => {
    const user = openAs(ivy, "/teach/c1");
    await user.click(await deleteButton());
    await screen.findByRole("dialog");

    axios.delete.mockRejectedValue(serverError(500, "Database is down"));
    await user.click(dialog().getByRole("button", { name: "Delete course" }));

    expect(await screen.findByText("Database is down")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await deleteButton()).toBeEnabled();
  });

  it("does not ask without the real numbers", async () => {
    const user = openAs(ivy, "/teach/c1", { "/api/teach/courses": networkError() });
    await user.click(await deleteButton());

    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says that there is no such course when somebody else was faster", async () => {
    const user = openAs(ivy, "/teach/c1");
    const button = await deleteButton();

    answerGet({ ...answers, "/api/course/all": { courses: [] }, "/api/teach/courses": { courses: [] } });
    await user.click(button);

    expect(await screen.findByRole("heading", { name: "There is no such course" })).toBeInTheDocument();
  });
});
