import { act, screen, waitFor, within } from "@testing-library/react";
import axios from "axios";
import { beforeEach, describe, expect, it } from "vitest";
import { adam, algebra, ann, answerGet, asUser, ivy, openApp, physics, serverError } from "./helpers.jsx";

const shelf = () => within(screen.getByRole("region", { name: "Bookshelf" }));
const hero = () => within(screen.getByRole("heading", { level: 1 }).closest("section"));
const section = (name) => within(screen.getByRole("heading", { name }).closest("section"));
const curtains = () => document.querySelector(".curtains");

const chemistry = {
  ...algebra,
  _id: "c3",
  title: "Chemistry",
  description: "Atoms and bonds",
  category: "Science",
};
const started = { course: "c1", lessons: 4, done: ["l1"], next: "l2" };
const finished = { course: "c2", lessons: 2, done: ["l1", "l2"], next: null };

describe("Home", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("pulls matches forward by subject, cycles between them and clears on Escape", async () => {
    answerGet({
      ...asUser(adam),
      "/api/course/all": { courses: [algebra, physics, chemistry] },
      "/api/course/c1/lectures": { lectures: [] },
      "/api/course/c2/lectures": { lectures: [] },
      "/api/course/c3/lectures": { lectures: [] },
    });
    const user = openApp("/");
    const search = await screen.findByRole("searchbox", { name: "Search your shelf" });
    await user.type(search, "science");
    expect(shelf().getByRole("link", { name: "Physics" })).toHaveClass("found");
    await user.click(screen.getByRole("button", { name: "Next match" }));
    expect(shelf().getByRole("link", { name: "Chemistry" })).toHaveClass("found");
    expect(screen.getByRole("link", { name: /2 of 2/ })).toHaveAttribute("href", "/courses/c3");
    await user.type(search, " fiction");
    expect(screen.getByText("No matching books")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(search).toHaveValue("");
    expect(document.querySelector(".spine.found")).toBeNull();
  });

  it("shows a visitor closed curtains on the shelf, the learning guide, and the available courses", async () => {
    answerGet({ "/api/course/all": { courses: [algebra, physics] } });
    openApp("/");

    expect(await screen.findByRole("heading", { name: "Take one subject and learn it properly." })).toBeInTheDocument();
    expect(
      screen.getByText("Every student has a shelf here. Log in to open the curtains on yours, or choose your first course from the library.")
    ).toBeInTheDocument();
    expect(shelf().queryAllByRole("link")).toHaveLength(0);
    expect(curtains()).toHaveClass("curtains-closed");
    expect(hero().getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");
    expect(hero().getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");

    expect(screen.getByRole("heading", { name: "How it works" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "A library of courses" })).toBeInTheDocument();
    expect(
      screen.getByText("Each book is a course. Open one to read about the subject and see the lessons inside.")
    ).toBeInTheDocument();
    expect(screen.getByText("When you take a course, its book appears on your shelf.")).toBeInTheDocument();

    expect(await screen.findByRole("heading", { name: "Available in the library" })).toBeInTheDocument();
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByRole("link", { name: /Algebra/ })).toHaveAttribute("href", "/courses/c1");
    expect(within(cards[1]).getByRole("link", { name: /Physics/ })).toHaveAttribute("href", "/courses/c2");

    const cabinet = section("Look it up");
    expect(cabinet.getAllByRole("button").map((drawer) => drawer.textContent)).toEqual(["Maths", "Science"]);
  });

  it("shows empty-library copy and login/register actions to a visitor when there are no courses", async () => {
    answerGet({ "/api/course/all": { courses: [] } });
    openApp("/");

    expect(
      await screen.findByText("Every student has a shelf here. There are no courses in the library yet.")
    ).toBeInTheDocument();
    expect(hero().getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(hero().getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/register");
    expect(hero().queryByRole("link", { name: "Browse courses" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Available in the library" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Look it up" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "How it works" })).toBeInTheDocument();
  });

  it("gives a visitor the guide immediately while the catalogue is still loading", async () => {
    let answerCatalogue;
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/course/all")) {
        return new Promise((resolve) => {
          answerCatalogue = resolve;
        });
      }
      throw new Error(`Unexpected ${url}`);
    });
    openApp("/");

    expect(await screen.findByRole("heading", { name: "Take one subject and learn it properly." })).toBeInTheDocument();
    expect(shelf().queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "How it works" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Available in the library" })).not.toBeInTheDocument();
    expect(hero().getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");

    await waitFor(() => expect(answerCatalogue).toBeDefined());
    await act(async () => answerCatalogue({ data: { courses: [algebra] } }));
    expect(await screen.findByRole("heading", { name: "Available in the library" })).toBeInTheDocument();
    const library = section("Available in the library");
    expect(library.getByRole("link", { name: /Algebra/ })).toHaveAttribute("href", "/courses/c1");
  });

  it("keeps the visitor guide on a catalogue error and retries the library", async () => {
    answerGet({ "/api/course/all": serverError(500, "Database is down") });
    const user = openApp("/");

    expect(await screen.findByRole("heading", { name: "How it works" })).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("The library could not be loaded. Database is down");
    expect(shelf().queryAllByRole("link")).toHaveLength(0);
    expect(hero().getByRole("link", { name: "Browse courses" })).toBeInTheDocument();
    expect(axios.get.mock.calls.some(([url]) => url.endsWith("/lectures"))).toBe(false);

    const library = section("Available in the library");
    answerGet({ "/api/course/all": { courses: [algebra] } });
    await user.click(library.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("article")).toHaveTextContent("Algebra");
    expect(screen.queryByText(/The library could not be loaded/)).not.toBeInTheDocument();
  });

  it("shows a student with no enrollments an empty shelf, learning guide, and library", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [physics] },
      "/api/my/courses": { courses: [] },
    });
    openApp("/");

    expect(await screen.findByRole("heading", { name: "Your shelf is ready." })).toBeInTheDocument();
    expect(await screen.findByText("Choose a course and its book will appear here.")).toBeInTheDocument();
    expect(shelf().queryAllByRole("link")).toHaveLength(0);
    await waitFor(() => expect(curtains()).toHaveClass("curtains-opening"));
    expect(hero().getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");
    expect(screen.queryByRole("link", { name: "Add a course" })).not.toBeInTheDocument();

    expect(screen.getByRole("heading", { name: "How it works" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Available in the library" })).toBeInTheDocument();
    const library = section("Available in the library");
    expect(library.getAllByRole("article")).toHaveLength(1);
    expect(library.getByRole("link", { name: /Physics/ })).toHaveAttribute("href", "/courses/c2");
  });

  it("tells a student with no enrollments when the library is empty", async () => {
    answerGet({ ...asUser(ann), "/api/course/all": { courses: [] } });
    openApp("/");

    expect(
      await screen.findByText("There are no courses in the library yet. When you take one, its book will appear here.")
    ).toBeInTheDocument();
    expect(hero().queryByRole("link", { name: "Browse courses" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Available in the library" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "How it works" })).toBeInTheDocument();
  });

  it("prefers an unfinished course inside and hides enrolled courses from the library", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra, physics, chemistry] },
      "/api/my/courses": { courses: [finished, started] },
      "/api/course/c1/lectures": { lectures: [{ _id: "l1", title: "Numbers" }] },
      "/api/course/c2/lectures": { lectures: [] },
    });
    openApp("/");

    expect(await screen.findByRole("heading", { name: "Your shelf." })).toBeInTheDocument();
    expect(await screen.findByText("Open a book to carry on with your lessons.")).toBeInTheDocument();
    expect(hero().getByRole("link", { name: "My courses" })).toHaveAttribute("href", "/my-courses");
    expect(hero().getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");

    expect(await shelf().findByRole("link", { name: "Physics" })).toHaveAttribute("href", "/courses/c2");
    expect(shelf().getByRole("link", { name: "Algebra" })).toHaveAttribute("href", "/courses/c1");
    expect(shelf().getAllByRole("link")).toHaveLength(2);

    expect(await screen.findByRole("heading", { name: "Inside your courses" })).toBeInTheDocument();
    const inside = section("Inside your courses");
    expect(inside.getByRole("heading", { name: "Algebra" })).toBeInTheDocument();
    expect(inside.getByText("Solve equations")).toBeInTheDocument();
    expect(inside.getByRole("link", { name: "Open this course" })).toHaveAttribute("href", "/courses/c1");
    expect(inside.queryByRole("link", { name: "Edit this course" })).not.toBeInTheDocument();
    expect(await inside.findByText("Numbers")).toBeInTheDocument();
    expect(axios.get.mock.calls.some(([url]) => url.endsWith("/c3/lectures"))).toBe(false);

    expect(await screen.findByRole("heading", { name: "Available in the library" })).toBeInTheDocument();
    const library = section("Available in the library");
    expect(library.getAllByRole("article")).toHaveLength(1);
    expect(library.getByRole("link", { name: /Chemistry/ })).toHaveAttribute("href", "/courses/c3");
  });

  it("falls back to the first book when every enrolled course is finished", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra, physics] },
      "/api/my/courses": { courses: [finished, { ...finished, course: "c1" }] },
      "/api/course/c1/lectures": { lectures: [] },
      "/api/course/c2/lectures": { lectures: [] },
    });
    openApp("/");

    expect(await screen.findByRole("heading", { name: "Inside your courses" })).toBeInTheDocument();
    expect(section("Inside your courses").getByRole("heading", { name: "Physics" })).toBeInTheDocument();
  });

  it("prints the titles on the books of the shelf, and a click opens the course", async () => {
    const ownedAlgebra = { ...algebra, owner: ivy._id };
    answerGet({
      ...asUser(ivy),
      "/api/course/all": { courses: [ownedAlgebra] },
      "/api/course/c1/lectures": { lectures: [] },
    });
    const user = openApp("/");

    const shelfRegion = await screen.findByRole("region", { name: "Bookshelf" });
    const book = await within(shelfRegion).findByRole("link", { name: "Algebra" });
    expect(book).toBeInTheDocument();
    await user.click(book);
    expect(await screen.findByRole("heading", { name: "Algebra", level: 1 })).toBeInTheDocument();
  });

  it("survives a course that lacks some fields", async () => {
    answerGet({ "/api/course/all": { courses: [{ _id: "c1" }] } });
    openApp("/");

    expect(await screen.findByRole("heading", { name: "Available in the library" })).toBeInTheDocument();
    const library = section("Available in the library");
    expect(library.getByRole("link", { name: /Untitled/ })).toHaveAttribute("href", "/courses/c1");
  });

  it("keeps the visitor hidden while auth is still loading", async () => {
    localStorage.setItem("token", "saved-token");
    let answerUser;
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/user/me")) {
        return new Promise((resolve) => {
          answerUser = resolve;
        });
      }
      if (url.endsWith("/api/course/all")) return Promise.resolve({ data: { courses: [algebra] } });
      if (url.endsWith("/api/my/courses")) return Promise.resolve({ data: { courses: [] } });
      throw new Error(`Unexpected ${url}`);
    });
    openApp("/");

    expect(await screen.findByText("Loading...")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Take one subject and learn it properly." })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "How it works" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Available in the library" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Bookshelf" })).not.toBeInTheDocument();

    await waitFor(() => expect(answerUser).toBeDefined());
    await act(async () => answerUser({ data: { user: ann } }));
    expect(await screen.findByRole("heading", { name: "Your shelf is ready." })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "How it works" })).toBeInTheDocument();
  });

  it("gives a new instructor an empty shelf and the teaching guide without other teachers' courses", async () => {
    const otherCourse = { ...algebra, owner: "other-teacher" };
    answerGet({
      ...asUser(ivy),
      "/api/course/all": { courses: [otherCourse] },
      "/api/teach/courses": { courses: [] },
    });
    openApp("/");

    expect(await screen.findByRole("heading", { name: "Your first book belongs here." })).toBeInTheDocument();
    expect(await screen.findByText("Add a course, then upload its first lesson.")).toBeInTheDocument();
    expect(shelf().queryAllByRole("link")).toHaveLength(0);
    await waitFor(() => expect(curtains()).toHaveClass("curtains-opening"));
    expect(hero().getByRole("link", { name: "Add a course" })).toHaveAttribute("href", "/teach/new");
    expect(hero().getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");

    expect(await screen.findByRole("heading", { name: "How to add a course" })).toBeInTheDocument();
    const guide = section("How to add a course");
    expect(guide.getByRole("heading", { name: "Your first course" })).toBeInTheDocument();
    expect(
      guide.getByText("Give your course a title and describe what you will teach. Once you have saved it, you can add lessons.")
    ).toBeInTheDocument();
    expect(guide.getByRole("link", { name: "Add a course" })).toHaveAttribute("href", "/teach/new");
    expect(guide.getByText("Write a description")).toBeInTheDocument();
    expect(guide.getByText("Upload the video")).toBeInTheDocument();

    expect(screen.queryByRole("heading", { name: "Inside the course" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Available in the library" })).not.toBeInTheDocument();
    expect(guide.queryByText("Algebra")).not.toBeInTheDocument();
    // Only the card cabinet has the whole library, for everybody.
    expect(section("Look it up").getByRole("link", { name: "Algebra" })).toBeInTheDocument();
  });

  it("omits Browse courses for a new instructor when the library is empty", async () => {
    answerGet({ ...asUser(ivy), "/api/course/all": { courses: [] } });
    openApp("/");

    expect(await screen.findByText("Add a course, then upload its first lesson.")).toBeInTheDocument();
    expect(hero().getByRole("link", { name: "Add a course" })).toHaveAttribute("href", "/teach/new");
    expect(hero().queryByRole("link", { name: "Browse courses" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "How to add a course" })).toBeInTheDocument();
  });

  it("shows an active instructor only owned courses and an editable course preview", async () => {
    const ownedPhysics = { ...physics, owner: ivy._id };
    const otherAlgebra = { ...algebra, owner: "other-teacher" };
    answerGet({
      ...asUser(ivy),
      "/api/course/all": { courses: [otherAlgebra, ownedPhysics] },
      "/api/course/c2/lectures": { lectures: [{ _id: "l1", title: "Motion" }] },
    });
    openApp("/");

    expect(await screen.findByRole("heading", { name: "The courses you teach." })).toBeInTheDocument();
    expect(await screen.findByText("Open a book to review its lessons or edit the course.")).toBeInTheDocument();
    expect(shelf().getAllByRole("link")).toHaveLength(1);
    expect(shelf().getByRole("link", { name: "Physics" })).toHaveAttribute("href", "/courses/c2");
    expect(hero().getByRole("link", { name: "Add a course" })).toHaveAttribute("href", "/teach/new");
    expect(hero().getByRole("link", { name: "Teach" })).toHaveAttribute("href", "/teach");

    expect(await screen.findByRole("heading", { name: "Inside the course" })).toBeInTheDocument();
    const inside = section("Inside the course");
    expect(inside.getByRole("heading", { name: "Physics" })).toBeInTheDocument();
    expect(inside.getByRole("link", { name: "Edit this course" })).toHaveAttribute("href", "/teach/c2");
    expect(inside.getByRole("link", { name: "Open this course" })).toHaveAttribute("href", "/courses/c2");
    expect(await inside.findByText("Motion")).toBeInTheDocument();
    expect(inside.queryByText("Algebra")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "How to add a course" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Available in the library" })).not.toBeInTheDocument();
    expect(axios.get.mock.calls.some(([url]) => url.endsWith("/c1/lectures"))).toBe(false);
  });

  it.each([
    ["student", ann, { ...algebra }, { courses: [{ course: "c1", lessons: 2, done: [], next: "l1" }] }, "Inside your course"],
    ["instructor", ivy, { ...algebra, owner: ivy._id }, { courses: [] }, "Inside the course"],
  ])(
    "offers a local Try again when the preview lessons fail for a %s",
    async (_, person, course, myCourses, heading) => {
      const base = {
        ...asUser(person),
        "/api/course/all": { courses: [course] },
        "/api/my/courses": myCourses,
        "/api/course/c1/lectures": serverError(500, "Lectures down"),
      };
      answerGet(base);
      const user = openApp("/");

      expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
      const inside = section(heading);
      const alert = await inside.findByRole("alert");
      expect(alert).toHaveTextContent("The lessons could not be loaded.");

      answerGet({
        ...base,
        "/api/course/c1/lectures": { lectures: [{ _id: "l1", title: "Numbers" }] },
      });
      await user.click(within(alert).getByRole("button", { name: "Try again" }));

      expect(await inside.findByText("Numbers")).toBeInTheDocument();
      expect(inside.queryByRole("alert")).not.toBeInTheDocument();
    }
  );

  it("gives an admin an empty library message and the teaching guide", async () => {
    answerGet({ ...asUser(adam), "/api/course/all": { courses: [] } });
    openApp("/");

    expect(await screen.findByRole("heading", { name: "The library is ready." })).toBeInTheDocument();
    expect(await screen.findByText("Add the first course to the library.")).toBeInTheDocument();
    expect(shelf().queryAllByRole("link")).toHaveLength(0);
    await waitFor(() => expect(curtains()).toHaveClass("curtains-opening"));
    expect(hero().getByRole("link", { name: "Add a course" })).toHaveAttribute("href", "/teach/new");
    expect(hero().queryByRole("link", { name: "Teach" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "How to add a course" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Available in the library" })).not.toBeInTheDocument();
  });

  it("shows all 12 books on the admin shelf and the full library preview", async () => {
    const courses = Array.from({ length: 12 }, (_, i) => ({
      ...algebra,
      _id: `c${i}`,
      title: `Book ${i}`,
      description: `Description ${i}`,
    }));
    answerGet({
      ...asUser(adam),
      "/api/course/all": { courses },
      "/api/course/c0/lectures": { lectures: [] },
      "/api/course/c1/lectures": { lectures: [] },
    });
    openApp("/");

    expect(await screen.findByRole("heading", { name: "The course library." })).toBeInTheDocument();
    expect(await screen.findByText("Open a book to review its lessons or manage the course.")).toBeInTheDocument();
    expect(shelf().getAllByRole("link")).toHaveLength(12);
    expect(shelf().getByRole("link", { name: "Book 11" })).toHaveAttribute("href", "/courses/c11");
    expect(hero().getByRole("link", { name: "Add a course" })).toHaveAttribute("href", "/teach/new");
    expect(hero().getByRole("link", { name: "Teach" })).toHaveAttribute("href", "/teach");

    expect(await screen.findByRole("heading", { name: "Inside the courses" })).toBeInTheDocument();
    const inside = section("Inside the courses");
    expect(inside.getByRole("heading", { name: "Book 0" })).toBeInTheDocument();
    expect(inside.getByRole("link", { name: "Edit this course" })).toHaveAttribute("href", "/teach/c0");
    expect(inside.getByRole("link", { name: "Open this course" })).toHaveAttribute("href", "/courses/c0");

    expect(screen.queryByRole("heading", { name: "How to add a course" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Available in the library" })).not.toBeInTheDocument();
  });

  it("reports a library error to an admin and retries it", async () => {
    answerGet({ ...asUser(adam), "/api/course/all": serverError(500, "Database is down") });
    const user = openApp("/");

    expect(await screen.findByRole("alert")).toHaveTextContent("The library could not be loaded. Database is down");
    expect(hero().getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(hero().queryByRole("link", { name: "Browse courses" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "How to add a course" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Available in the library" })).not.toBeInTheDocument();

    answerGet({
      ...asUser(adam),
      "/api/course/all": { courses: [algebra] },
      "/api/course/c1/lectures": { lectures: [] },
    });
    await user.click(hero().getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "The course library." })).toBeInTheDocument();
    expect(shelf().getByRole("link", { name: "Algebra" })).toHaveAttribute("href", "/courses/c1");
  });

  it("reports an enrollment error to a student and keeps Browse courses alongside Try again", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra] },
      "/api/my/courses": serverError(500, "Enrollments down"),
    });
    const user = openApp("/");

    expect(await screen.findByRole("alert")).toHaveTextContent("Your shelf could not be loaded. Enrollments down");
    expect(hero().getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(hero().getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");
    expect(screen.queryByRole("heading", { name: "How it works" })).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Available in the library" })).toBeInTheDocument();

    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra] },
      "/api/my/courses": { courses: [] },
    });
    await user.click(hero().getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Choose a course and its book will appear here.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "How it works" })).toBeInTheDocument();
  });

  it("opens the shelf curtains when a visitor logs in", async () => {
    answerGet({
      "/api/course/all": { courses: [algebra] },
      "/api/my/courses": { courses: [started] },
      "/api/course/c1/lectures": { lectures: [{ _id: "l1", title: "Numbers" }] },
    });
    axios.post.mockResolvedValue({
      data: { message: "Welcome back", token: "ann-token", user: ann },
    });

    const user = openApp("/");
    await screen.findByRole("heading", { name: "Take one subject and learn it properly." });
    expect(curtains()).toHaveClass("curtains-closed");

    await user.click(hero().getByRole("link", { name: "Log in" }));
    await user.type(await screen.findByLabelText("Email"), ann.email);
    await user.type(screen.getByLabelText("Password"), "learn12345");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    await screen.findByRole("region", { name: "Bookshelf" });
    const book = await shelf().findByRole("link", { name: "Algebra" });
    expect(book).toHaveAttribute("href", "/courses/c1");
    await waitFor(() => expect(curtains()).toHaveClass("curtains-opening"));
  });

  it("keeps the curtains closed until the books are on the shelf", async () => {
    answerGet({
      ...asUser(ann),
      "/api/my/courses": { courses: [started] },
      "/api/course/c1/lectures": { lectures: [] },
    });
    const answerRest = axios.get.getMockImplementation();
    let answerCatalogue;
    const catalogue = new Promise((resolve) => {
      answerCatalogue = () => resolve({ data: { courses: [algebra] } });
    });
    axios.get.mockImplementation((url) => (url.endsWith("/api/course/all") ? catalogue : answerRest(url)));
    openApp("/");

    expect(await screen.findByText("Loading your shelf...")).toBeInTheDocument();
    await act(async () => {});
    expect(curtains()).toHaveClass("curtains-closed");

    await act(async () => answerCatalogue());
    expect(await shelf().findByRole("link", { name: "Algebra" })).toBeInTheDocument();
    await waitFor(() => expect(curtains()).toHaveClass("curtains-opening"));
  });

  it("closes the curtains when the login has expired", async () => {
    answerGet({ ...asUser(ann), "/api/course/all": { courses: [algebra] } });
    const answerRest = axios.get.getMockImplementation();
    let refuse;
    const myCourses = new Promise((_, reject) => {
      refuse = () => reject(serverError(401, "Your session has expired. Please log in again."));
    });
    axios.get.mockImplementation((url) => (url.endsWith("/api/my/courses") ? myCourses : answerRest(url)));
    sessionStorage.setItem("curtains-open-for", ann._id);
    openApp("/");

    await waitFor(() => expect(curtains()).toHaveClass("curtains-open"));

    await act(async () => refuse());
    expect(await screen.findByRole("heading", { name: "Take one subject and learn it properly." })).toBeInTheDocument();
    expect(curtains()).toHaveClass("curtains-closed");
  });

  it("opens the curtains again after the next login, also when the home page was not visited in between", async () => {
    answerGet({ "/api/course/all": { courses: [algebra] }, "/api/my/courses": { courses: [] } });
    axios.post.mockResolvedValue({
      data: { message: "Welcome back", token: "ann-token", user: ann },
    });

    sessionStorage.setItem("curtains-open-for", ann._id);
    const user = openApp("/login");
    await user.type(await screen.findByLabelText("Email"), ann.email);
    await user.type(screen.getByLabelText("Password"), "learn12345");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    await screen.findByRole("heading", { name: "Your shelf is ready." });
    await waitFor(() => expect(curtains()).toHaveClass("curtains-opening"));
  });
});
