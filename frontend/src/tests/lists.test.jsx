import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { beforeEach, describe, expect, it } from "vitest";
import { useLessons } from "../components/book/useLessons.js";
import { CoursesData, CoursesProvider } from "../components/context/CoursesContext.jsx";
import { MyCoursesData, MyCoursesProvider } from "../components/context/MyCoursesContext.jsx";
import { UserContextProvider, UserData } from "../components/context/UserContext.jsx";
import { algebra, ann, answerGet, asUser, ivy, networkError, physics, serverError } from "./helpers.jsx";

// The lists that many pages share. These tests use them directly, without a page.

// A request that waits until the test answers it
function laterAnswer() {
  const later = {};
  later.promise = new Promise((resolve) => {
    later.answer = (data) => act(async () => resolve({ data }));
  });
  return later;
}

const started = { course: "c1", lessons: 2, done: ["l1"], next: "l2" };
const joined = { course: "c2", lessons: 3, done: [], next: "l5" };

describe("My courses", () => {
  // What the providers give to a page. "renders" has every state that a page has shown.
  let my, me, renders;
  const Page = () => {
    my = MyCoursesData();
    me = UserData();
    renders.push({ name: me.user?.name, loading: my.loading, count: my.entries.length });
    return null;
  };

  function openPage() {
    renders = [];
    render(
      <UserContextProvider>
        <MyCoursesProvider>
          <Page />
        </MyCoursesProvider>
      </UserContextProvider>
    );
  }
  const loaded = () => waitFor(() => expect(my.loading).toBe(false));

  async function logIn(person, token) {
    axios.post.mockResolvedValue({ data: { message: `Welcome back ${person.name}`, token, user: person } });
    await act(() => me.loginUser(person.email, "password1"));
  }

  it("is empty for a visitor, and asks the server nothing", async () => {
    openPage();
    await loaded();

    expect(my.entries).toEqual([]);
    expect(my.error).toBe("");
    expect(axios.get).not.toHaveBeenCalled();
  });

  it("loads the entries, and says that it is loading until they are there", async () => {
    answerGet({ ...asUser(ann), "/api/my/courses": { courses: [started] } });
    openPage();
    expect(my.loading).toBe(true);
    await loaded();

    expect(my.entryFor("c1")).toEqual(started);
    expect(my.entryFor("c2")).toBeUndefined();
    // Otherwise a course page would show "Take this course" for a moment.
    expect(renders.filter(({ loading, count }) => !loading && count === 0)).toEqual([]);
  });

  it("gives the error, and trying again loads the entries", async () => {
    answerGet({ ...asUser(ann), "/api/my/courses": serverError(500, "Database is down") });
    openPage();
    await loaded();
    expect(my.error).toBe("Database is down");

    answerGet({ "/api/my/courses": { courses: [started] } });
    await act(() => my.refreshMyCourses());
    expect(my.error).toBe("");
    expect(my.entries).toEqual([started]);
  });

  it("refreshes quietly, and keeps the old list if that fails", async () => {
    answerGet({ ...asUser(ann), "/api/my/courses": { courses: [started] } });
    openPage();
    await loaded();
    renders = [];

    answerGet({ "/api/my/courses": networkError() });
    await act(() => my.refreshMyCourses());
    expect(my.entries).toEqual([started]);
    expect(my.error).toBe("");

    answerGet({ "/api/my/courses": { courses: [joined, started] } });
    await act(() => my.refreshMyCourses());
    expect(my.entries).toEqual([joined, started]);
    expect(renders.some(({ loading }) => loading)).toBe(false);
  });

  it("clears a list error when a course is successfully joined", async () => {
    answerGet({ ...asUser(ann), "/api/my/courses": networkError() });
    openPage();
    await loaded();
    expect(my.error).toBeTruthy();
    axios.post.mockResolvedValue({ data: { message: "Joined", course: joined } });
    await act(() => my.takeCourse("c2"));
    await act(() => my.refreshMyCourses());
    expect(my.entries).toEqual([joined]);
    expect(my.error).toBe("");
  });

  describe("of somebody who takes one course", () => {
    beforeEach(async () => {
      answerGet({ ...asUser(ann), "/api/my/courses": { courses: [started] } });
      openPage();
      await loaded();
    });

    it("joins a course, and puts it first", async () => {
      axios.post.mockResolvedValue({
        data: { message: "This course is now in My courses", course: joined },
      });
      let entry;
      await act(async () => (entry = await my.takeCourse("c2")));

      expect(entry).toEqual(joined);
      expect(my.entries).toEqual([joined, started]);
      expect(await screen.findByText("This course is now in My courses")).toBeInTheDocument();
      expect(axios.post).toHaveBeenCalledWith("http://api.test/api/course/c2/enroll", undefined, {
        headers: { token: "saved-token" },
      });
    });

    it("says why a course could not be joined", async () => {
      axios.post.mockRejectedValue(serverError(404, "No course with this id"));
      let entry;
      await act(async () => (entry = await my.takeCourse("c2")));

      expect(entry).toBeUndefined();
      expect(my.entries).toEqual([started]);
      expect(await screen.findByText("No course with this id")).toBeInTheDocument();
    });

    it("ticks off a lesson, and takes the tick away again", async () => {
      const finished = { ...started, done: ["l1", "l2"], next: "l1" };
      axios.put.mockResolvedValue({ data: { course: finished } });
      axios.delete.mockResolvedValue({ data: { course: started } });
      let worked;

      await act(async () => (worked = await my.markDone("l2", true)));
      expect(worked).toBe(true);
      expect(my.entries).toEqual([finished]);
      expect(axios.put.mock.lastCall[0]).toBe("http://api.test/api/lecture/l2/done");

      await act(async () => (worked = await my.markDone("l2", false)));
      expect(worked).toBe(true);
      expect(my.entries).toEqual([started]);
      expect(axios.delete.mock.lastCall[0]).toBe("http://api.test/api/lecture/l2/done");
    });

    it("says why a lesson could not be ticked off", async () => {
      axios.put.mockRejectedValue(networkError());
      let worked;
      await act(async () => (worked = await my.markDone("l2", true)));

      expect(worked).toBe(false);
      expect(my.entries).toEqual([started]);
      expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
    });

    it("keeps a saved tick when an older list arrives late", async () => {
      const old = laterAnswer();
      axios.get.mockReturnValueOnce(old.promise);
      act(() => void my.refreshMyCourses());
      const finished = { ...started, done: ["l1", "l2"], next: "l1" };
      axios.put.mockResolvedValue({ data: { course: finished } });
      await act(() => my.markDone("l2", true));
      await old.answer({ courses: [started] });
      expect(my.entries).toEqual([finished]);
    });

    it("keeps a new enrollment when an older list arrives late", async () => {
      const old = laterAnswer();
      axios.get.mockReturnValueOnce(old.promise);
      act(() => void my.refreshMyCourses());
      axios.post.mockResolvedValue({ data: { course: joined, message: "Joined" } });
      await act(() => my.takeCourse("c2"));
      await old.answer({ courses: [started] });
      expect(my.entries).toEqual([joined, started]);
    });

    it("says only once that the login ended", async () => {
      axios.put.mockRejectedValue(serverError(401, "Your session has expired. Please log in again."));
      await act(() => my.markDone("l2", true));

      expect(await screen.findAllByText(/session has expired/)).toHaveLength(1);
      expect(me.user).toBeNull();
      expect(my.entries).toEqual([]);
    });

    it("is empty after logging out", async () => {
      const refreshFromOldPage = my.refreshMyCourses;
      await act(async () => me.logoutUser(() => {}));
      axios.get.mockClear();
      await act(() => refreshFromOldPage());

      expect(axios.get).not.toHaveBeenCalled();
      expect(my.entries).toEqual([]);
      expect(my.loading).toBe(false);
    });

    it("ignores a late answer for the user before", async () => {
      const forAnn = laterAnswer();
      const forIvy = laterAnswer();
      axios.get.mockImplementation((url, { headers }) =>
        headers.token === "ivys-token" ? forIvy.promise : forAnn.promise
      );
      act(() => void my.refreshMyCourses());
      await act(async () => me.logoutUser(() => {}));
      await logIn(ivy, "ivys-token");

      await forAnn.answer({ courses: [started] });
      expect(my.entries).toEqual([]);
      expect(my.loading).toBe(true);

      await forIvy.answer({ courses: [joined] });
      expect(my.entries).toEqual([joined]);
    });

    it("ignores an old page's refresh after another account signs in", async () => {
      const previousRefresh = my.refreshMyCourses;
      await act(async () => me.logoutUser(() => {}));
      const next = laterAnswer();
      axios.get.mockReturnValue(next.promise);
      await logIn(ivy, "ivys-token");
      axios.get.mockClear();
      act(() => void previousRefresh());
      expect(axios.get).not.toHaveBeenCalled();
      await next.answer({ courses: [joined] });
      expect(my.entries).toEqual([joined]);
    });
  });
});

describe("The course list", () => {
  it.each(["loadCourses", "refreshCourses"])("a late %s cannot undo a course save", async (method) => {
    answerGet({ "/api/course/all": { courses: [algebra] } });
    const { result } = renderHook(() => CoursesData(), { wrapper: CoursesProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));
    const old = laterAnswer();
    axios.get.mockReturnValueOnce(old.promise);
    act(() => void result.current[method]());
    act(() => result.current.rememberCourse(physics));
    await old.answer({ courses: [algebra] });
    expect(result.current.loading).toBe(false);
    expect(result.current.courses.map(({ title }) => title)).toEqual(["Algebra", "Physics"]);
  });

  it("refreshes quietly, and keeps the old list if that fails", async () => {
    answerGet({ "/api/course/all": { courses: [algebra] } });
    const { result } = renderHook(() => CoursesData(), { wrapper: CoursesProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));
    const titles = () => result.current.courses.map(({ title }) => title);

    answerGet({ "/api/course/all": networkError() });
    await act(() => result.current.refreshCourses());
    expect(titles()).toEqual(["Algebra"]);
    expect(result.current.error).toBe("");

    const later = laterAnswer();
    axios.get.mockReturnValue(later.promise);
    act(() => void result.current.refreshCourses());
    expect(result.current.loading).toBe(false);
    expect(titles()).toEqual(["Algebra"]);

    await later.answer({ courses: [algebra, physics] });
    expect(titles()).toEqual(["Algebra", "Physics"]);
  });
});

describe("The lessons of a course", () => {
  const numbers = { _id: "l1", title: "Numbers", description: "" };
  const letters = { _id: "l2", title: "Letters", description: "" };
  const open = (id) => renderHook(({ id }) => useLessons(id), { initialProps: { id } });

  it("loads them again, and keeps the old ones until the new ones are there", async () => {
    answerGet({ "/api/course/c1/lectures": { lectures: [numbers] } });
    const { result } = open("c1");
    expect(result.current.lessons).toBeNull();
    await waitFor(() => expect(result.current.lessons).toEqual([numbers]));

    answerGet({ "/api/course/c1/lectures": networkError() });
    await act(() => result.current.loadLessons());
    expect(result.current).toMatchObject({ lessons: [numbers], failed: false });

    answerGet({ "/api/course/c1/lectures": { lectures: [numbers, letters] } });
    await act(() => result.current.loadLessons());
    expect(result.current.lessons).toEqual([numbers, letters]);
  });

  it("says when there is nothing to show, and works after trying again", async () => {
    answerGet({ "/api/course/c1/lectures": networkError() });
    const { result } = open("c1");
    await waitFor(() => expect(result.current).toMatchObject({ lessons: null, failed: true }));

    answerGet({ "/api/course/c1/lectures": { lectures: [numbers] } });
    await act(() => result.current.loadLessons());
    expect(result.current).toMatchObject({ lessons: [numbers], failed: false });
  });

  it("ignores a late answer for the course before, and waits while the id is not known", async () => {
    const first = laterAnswer();
    axios.get.mockReturnValue(first.promise);
    const { result, rerender } = open("c1");

    answerGet({ "/api/course/c2/lectures": { lectures: [letters] } });
    rerender({ id: "c2" });
    await waitFor(() => expect(result.current.lessons).toEqual([letters]));
    await first.answer({ lectures: [numbers] });
    expect(result.current.lessons).toEqual([letters]);

    axios.get.mockClear();
    rerender({ id: undefined });
    expect(result.current).toMatchObject({ lessons: null, failed: false });
    expect(axios.get).not.toHaveBeenCalled();
  });
});
