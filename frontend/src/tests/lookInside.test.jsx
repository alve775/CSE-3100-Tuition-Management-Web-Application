import { act, screen, waitFor, within } from "@testing-library/react";
import axios from "axios";
import { beforeEach, describe, expect, it } from "vitest";
import { algebra, ann, answerGet, asUser, deviceIs, ivy, openApp, physics, serverError } from "./helpers.jsx";

const chemistry = { ...algebra, _id: "c3", title: "Chemistry", description: "Atoms and bonds", createdBy: "Teacher B" };
const lessons = {
  "/api/course/c1/lectures": { lectures: [{ _id: "l1", title: "Numbers", duration: 494 }] },
  "/api/course/c2/lectures": { lectures: [{ _id: "l2", title: "Motion" }, { _id: "l3", title: "Light" }] },
  "/api/course/c3/lectures": { lectures: [] },
};

const section = () => document.querySelector(".look-inside");
const inside = () => within(section());
const next = () => inside().getByRole("button", { name: "Next page" });
const previous = () => inside().getByRole("button", { name: "Previous page" });
const factsOf = () => [...section().querySelectorAll("dl > div")].map((row) => row.textContent);

// Ids of the courses whose lessons the site asked for, in this order
const asked = () =>
  axios.get.mock.calls.map(([url]) => url.match(/course\/(.+)\/lectures$/)?.[1]).filter(Boolean);

describe("The book on the home page", () => {
  beforeEach(() => {
    deviceIs({ lessMotion: true }); // pages turn at once
  });

  it("leads a visitor from the guide through the courses of the library", async () => {
    answerGet({ "/api/course/all": { courses: [algebra, physics, chemistry] }, ...lessons });
    const user = openApp("/");

    expect(await screen.findByRole("heading", { name: "Look inside", level: 2 })).toBeInTheDocument();
    expect(inside().getByRole("heading", { name: "A library of courses" })).toBeInTheDocument();
    expect(inside().getByRole("heading", { name: "How it works" })).toBeInTheDocument();
    expect(inside().getAllByRole("listitem").map((step) => step.textContent)).toEqual([
      "Choose a course",
      "Read the lesson list",
      "Take the course",
      "Watch a lesson",
      "Mark it as done",
      "Return to your shelf",
    ]);
    expect(await inside().findByText("Turn the page or choose a course from the index.")).toBeInTheDocument();

    await user.click(next());
    expect(inside().getByRole("heading", { name: "Algebra" })).toBeInTheDocument();
    expect(inside().getByText("Solve equations")).toBeInTheDocument();
    expect(factsOf()).toEqual(["TeacherTeacher A", "Length12 weeks", "Price৳ 4,500"]);
    expect(inside().getByRole("link", { name: "Open this course" })).toHaveAttribute("href", "/courses/c1");
    expect(await inside().findByText("Numbers")).toBeInTheDocument();
    expect(inside().getByText("8:14")).toBeInTheDocument();
    expect(inside().queryByRole("link", { name: "Numbers" })).not.toBeInTheDocument();

    await user.click(next());
    expect(inside().getByRole("heading", { name: "Physics" })).toBeInTheDocument();
    expect(factsOf()).toContain("PriceFree");
    await user.click(next());
    expect(inside().getByRole("heading", { name: "Chemistry" })).toBeInTheDocument();
    expect(await inside().findByText("The lessons of this course are not listed yet.")).toBeInTheDocument();
    expect(next()).toBeDisabled();
  });

  it("jumps from the guide to a chosen course and keeps the index in sync with the arrows", async () => {
    answerGet({ "/api/course/all": { courses: [algebra, physics, chemistry] }, ...lessons });
    const user = openApp("/");
    const index = await screen.findByRole("combobox", { name: "Course index" });
    expect(index).toHaveDisplayValue("How it works");
    await user.selectOptions(index, "Chemistry");
    expect(inside().getByRole("heading", { name: "Chemistry" })).toBeInTheDocument();
    expect(await inside().findByText("The lessons of this course are not listed yet.")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    await user.click(previous());
    expect(index).toHaveDisplayValue("Physics");
    expect(await inside().findByText("Motion")).toBeInTheDocument();
  });

  it("opens the chosen course at its title page even from a phone's second page", async () => {
    deviceIs({ narrow: true, lessMotion: true });
    answerGet({ "/api/course/all": { courses: [algebra, physics] }, ...lessons });
    const user = openApp("/");
    const index = await screen.findByRole("combobox", { name: "Course index" });
    await user.click(next());
    await user.selectOptions(index, "Physics");
    expect(inside().getByRole("heading", { name: "Physics" })).toBeInTheDocument();
    await user.click(next());
    expect(await inside().findByText("Light")).toBeInTheDocument();
    expect(next()).toBeDisabled();
  });

  it("asks for the lessons of a course only once, and before a reader gets there", async () => {
    answerGet({ "/api/course/all": { courses: [algebra, physics, chemistry] }, ...lessons });
    const user = openApp("/");
    await waitFor(() => expect(asked()).toEqual(["c1"]));

    await user.click(next());
    await waitFor(() => expect(asked()).toEqual(["c1", "c2"]));
    await user.click(next());
    await waitFor(() => expect(asked()).toEqual(["c1", "c2", "c3"]));
    await user.click(previous());
    await user.click(previous());
    await act(async () => {});
    expect(asked()).toEqual(["c1", "c2", "c3"]);
  });

  it("shows only the guide while there are no courses", async () => {
    answerGet({ "/api/course/all": { courses: [] } });
    openApp("/");
    expect(await screen.findByRole("heading", { name: "Look inside" })).toBeInTheDocument();
    await screen.findByText(/There are no courses in the library yet/);
    expect(inside().queryByRole("button")).not.toBeInTheDocument();
    expect(inside().queryByRole("combobox")).not.toBeInTheDocument();
    expect(inside().queryByText(/Turn the page/)).not.toBeInTheDocument();
    expect(asked()).toEqual([]);
  });

  it("opens at the first unfinished course of a student, in the order of the shelf", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra, physics, chemistry] },
      "/api/my/courses": {
        courses: [
          { course: "c3", lessons: 1, done: ["l9"], next: null },
          { course: "c2", lessons: 2, done: ["l2"], next: "l3" },
        ],
      },
      ...lessons,
    });
    const user = openApp("/");

    expect(await screen.findByRole("heading", { name: "Inside your courses", level: 2 })).toBeInTheDocument();
    expect(inside().getByRole("heading", { name: "Physics" })).toBeInTheDocument();
    expect(factsOf()).toEqual(["TeacherTeacher A", "Length1 week"]); // no price, they have it already
    expect(await inside().findByText("Motion")).toBeInTheDocument();
    expect(next()).toBeDisabled();

    // What is done has a tick, and every title leads to its lesson.
    const [motion, light] = inside().getAllByRole("listitem");
    expect(motion).toHaveTextContent("Motion, done");
    expect(light).not.toHaveTextContent("done");
    expect(within(light).getByRole("link", { name: "Light" })).toHaveAttribute("href", "/courses/c2/lessons/l3");

    await user.click(previous());
    expect(inside().getByRole("heading", { name: "Chemistry" })).toBeInTheDocument();
    expect(previous()).toBeDisabled();
    expect(inside().queryByText("How it works")).not.toBeInTheDocument();
    expect(asked().sort()).toEqual(["c2", "c3"]);
  });

  it("lets instructors leaf through their own courses, to open or edit them", async () => {
    answerGet({
      ...asUser(ivy),
      "/api/course/all": { courses: [{ ...algebra, owner: ivy._id }, chemistry, { ...physics, owner: ivy._id }] },
      ...lessons,
    });
    const user = openApp("/");

    expect(await screen.findByRole("heading", { name: "Inside the courses", level: 2 })).toBeInTheDocument();
    expect(await inside().findByRole("link", { name: "Numbers" })).toHaveAttribute("href", "/courses/c1/lessons/l1");
    expect(factsOf()).toContain("Price৳ 4,500");
    await user.click(next());
    expect(inside().getByRole("heading", { name: "Physics" })).toBeInTheDocument();
    expect(inside().getByRole("link", { name: "Edit this course" })).toHaveAttribute("href", "/teach/c2");
    expect(inside().getByRole("link", { name: "Open this course" })).toHaveAttribute("href", "/courses/c2");
    expect(next()).toBeDisabled();
  });

  it("asks again only for the course whose lessons could not be loaded", async () => {
    const answers = { "/api/course/all": { courses: [algebra, physics] }, ...lessons };
    answerGet({ ...answers, "/api/course/c1/lectures": serverError(500, "Lessons are down") });
    const user = openApp("/");
    await waitFor(() => expect(asked()).toEqual(["c1"]));
    await user.click(next());
    expect(await inside().findByRole("alert")).toHaveTextContent("The lessons could not be loaded.");
    await waitFor(() => expect(asked()).toEqual(["c1", "c2"]));

    answerGet(answers);
    await user.click(inside().getByRole("button", { name: "Try again" }));
    expect(await inside().findByText("Numbers")).toBeInTheDocument();
    expect(inside().queryByRole("alert")).not.toBeInTheDocument();
    expect(asked()).toEqual(["c1", "c2", "c1"]);
  });

  it.each([
    [8, undefined],
    [9, "1 more lesson"],
    [12, "4 more lessons"],
  ])("shows 8 lessons at most, and says how many of %s are left", async (count, rest) => {
    const lectures = Array.from({ length: count }, (_, i) => ({ _id: `l${i}`, title: `Lesson ${i + 1}` }));
    answerGet({ "/api/course/all": { courses: [algebra] }, "/api/course/c1/lectures": { lectures } });
    const user = openApp("/");
    await waitFor(() => expect(asked()).toEqual(["c1"]));
    await user.click(next());
    expect(await inside().findByText("Lesson 8")).toBeInTheDocument();
    expect(inside().queryByText("Lesson 9")).not.toBeInTheDocument();
    if (rest) expect(inside().getByText(rest)).toBeInTheDocument();
    else expect(inside().queryByText(/more lesson/)).not.toBeInTheDocument();
  });

  it("leaves out what a course does not have", async () => {
    answerGet({ "/api/course/all": { courses: [{ _id: "c1" }] }, ...lessons });
    const user = openApp("/");
    await waitFor(() => expect(asked()).toEqual(["c1"]));
    await user.click(next());
    expect(inside().getByRole("heading", { name: "Untitled" })).toBeInTheDocument();
    expect(factsOf()).toEqual([]);
  });
});
