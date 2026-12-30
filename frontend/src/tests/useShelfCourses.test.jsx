import { act, render, waitFor } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import { clothFor } from "../components/book/cloths.js";
import { CoursesData, CoursesProvider } from "../components/context/CoursesContext.jsx";
import { MyCoursesProvider } from "../components/context/MyCoursesContext.jsx";
import { UserContextProvider, UserData } from "../components/context/UserContext.jsx";
import { useShelfCourses } from "../pages/home/useShelfCourses.js";
import {
  adam,
  algebra,
  ann,
  answerGet,
  asUser,
  ivy,
  networkError,
  physics,
  serverError,
} from "./helpers.jsx";

const chemistry = { ...algebra, _id: "c3", title: "Chemistry", owner: ivy._id };
const biology = { ...algebra, _id: "c4", title: "Biology", owner: "other-instructor" };

const started = { course: "c1", lessons: 4, done: ["l1"], next: "l2" };
const joined = { course: "c2", lessons: 2, done: [], next: "l3" };
const newest = { course: "c3", lessons: 1, done: [], next: "l4" };

function laterAnswer() {
  const later = {};
  later.promise = new Promise((resolve, reject) => {
    later.answer = (data) => act(async () => resolve({ data }));
    later.fail = (error) => act(async () => reject(error));
  });
  return later;
}

const callsTo = (path) => axios.get.mock.calls.filter(([url]) => url.endsWith(path));

function mountShelf(initialVisible = true) {
  let shelf, me, catalogue;
  const renders = [];

  const Controls = () => {
    me = UserData();
    catalogue = CoursesData();
    return null;
  };

  const ShelfProbe = () => {
    shelf = useShelfCourses();
    renders.push({
      loading: shelf.loading,
      error: shelf.error,
      ids: shelf.courses.map(({ _id }) => _id),
    });
    return null;
  };

  const tree = (visible) => (
    <UserContextProvider>
      <CoursesProvider>
        <MyCoursesProvider>
          <Controls />
          {visible && <ShelfProbe />}
        </MyCoursesProvider>
      </CoursesProvider>
    </UserContextProvider>
  );

  const view = render(tree(initialVisible));

  return {
    get shelf() {
      return shelf;
    },
    get me() {
      return me;
    },
    get catalogue() {
      return catalogue;
    },
    renders,
    loaded: () => waitFor(() => expect(shelf.loading).toBe(false)),
    setVisible: (visible) => view.rerender(tree(visible)),
  };
}

describe("useShelfCourses", () => {
  it("returns the full catalogue for visitors with original cloths and no unrelated fetches", async () => {
    answerGet({ "/api/course/all": { courses: [algebra, physics, chemistry] } });
    const app = mountShelf();
    expect(app.shelf.loading).toBe(true);
    await app.loaded();

    expect(app.shelf.error).toBe("");
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1", "c2", "c3"]);
    expect(app.shelf.courses.map(({ cloth }) => cloth)).toEqual([clothFor(0), clothFor(1), clothFor(2)]);
    expect(callsTo("/api/my/courses")).toHaveLength(0);
    expect(callsTo("/api/teach/courses")).toHaveLength(0);
  });

  it("returns the full catalogue for admins and ignores enrollment failures", async () => {
    answerGet({
      ...asUser(adam),
      "/api/course/all": { courses: [algebra, biology, chemistry] },
      "/api/my/courses": serverError(500, "Enrollments down"),
    });
    const app = mountShelf();
    await app.loaded();

    expect(app.shelf.error).toBe("");
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1", "c4", "c3"]);
    expect(app.shelf.courses.map(({ cloth }) => cloth)).toEqual([clothFor(0), clothFor(1), clothFor(2)]);
    expect(callsTo("/api/teach/courses")).toHaveLength(0);
  });

  it("returns only owned courses for instructors, preserving catalogue cloth", async () => {
    const ownedPhysics = { ...physics, owner: ivy._id };
    answerGet({
      ...asUser(ivy),
      "/api/course/all": { courses: [algebra, ownedPhysics, biology, chemistry] },
      "/api/my/courses": serverError(500, "Enrollments down"),
    });
    const app = mountShelf();
    await app.loaded();

    expect(app.shelf.error).toBe("");
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c2", "c3"]);
    expect(app.shelf.courses.map(({ cloth }) => cloth)).toEqual([clothFor(1), clothFor(3)]);
    expect(callsTo("/api/teach/courses")).toHaveLength(0);
  });

  it("returns student enrollments in entry order while preserving catalogue cloth", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra, physics, chemistry] },
      "/api/my/courses": { courses: [newest, joined] },
    });
    const app = mountShelf();
    await app.loaded();

    expect(app.shelf.error).toBe("");
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c3", "c2"]);
    expect(app.shelf.courses.map(({ cloth }) => cloth)).toEqual([clothFor(2), clothFor(1)]);
    // Initial mount should rely on MyCoursesProvider's fetch without a duplicate call.
    expect(callsTo("/api/my/courses")).toHaveLength(1);
    expect(callsTo("/api/course/all")).toHaveLength(1);
  });

  it("distinguishes pending and empty states for instructors and students", async () => {
    answerGet({
      ...asUser(ivy),
      "/api/course/all": { courses: [algebra, biology] },
    });
    const instructorApp = mountShelf();
    expect(instructorApp.shelf).toMatchObject({ courses: [], loading: true, error: "" });
    await instructorApp.loaded();
    expect(instructorApp.shelf).toMatchObject({ courses: [], loading: false, error: "" });

    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra, physics] },
      "/api/my/courses": { courses: [] },
    });
    const studentApp = mountShelf();
    expect(studentApp.shelf).toMatchObject({ courses: [], loading: true, error: "" });
    await studentApp.loaded();
    expect(studentApp.shelf).toMatchObject({ courses: [], loading: false, error: "" });
  });

  it("never flashes catalogue courses while auth or enrollments are still resolving", async () => {
    localStorage.setItem("token", "saved-token");
    const userReply = laterAnswer();
    const myReply = laterAnswer();
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/course/all")) return Promise.resolve({ data: { courses: [algebra, physics] } });
      if (url.endsWith("/api/user/me")) return userReply.promise;
      if (url.endsWith("/api/my/courses")) return myReply.promise;
      throw new Error(`Unexpected ${url}`);
    });

    const app = mountShelf();
    // Wait until /api/course/all has settled while /api/user/me is still pending.
    await waitFor(() => expect(app.catalogue.loading).toBe(false));
    expect(app.shelf).toMatchObject({ loading: true, error: "", courses: [] });

    await userReply.answer({ user: ann });
    expect(app.shelf).toMatchObject({ loading: true, error: "", courses: [] });

    await myReply.answer({ courses: [joined] });
    await app.loaded();
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c2"]);

    // Never showed c1 (unowned/unenrolled) and never showed an empty non-loading state before c2 arrived.
    expect(app.renders.some(({ ids }) => ids.includes("c1"))).toBe(false);
    expect(app.renders.some(({ loading, ids }) => !loading && ids.length === 0)).toBe(false);
  });

  it("never flashes wrong courses when logging in, logging out, or switching accounts", async () => {
    answerGet({ "/api/course/all": { courses: [algebra, physics] } });
    const app = mountShelf();
    await app.loaded();
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1", "c2"]);

    // Visitor logs in as student Ann: must go straight to loading, never flash catalogue or empty-ready.
    const annEnrollments = laterAnswer();
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/my/courses")) return annEnrollments.promise;
      throw new Error(`Unexpected ${url}`);
    });
    axios.post.mockResolvedValue({ data: { message: "Welcome", token: "ann-token", user: ann } });
    app.renders.length = 0;

    await act(() => app.me.loginUser(ann.email, "password1"));
    expect(app.shelf).toMatchObject({ loading: true, courses: [] });
    await annEnrollments.answer({ courses: [joined] });
    await app.loaded();
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c2"]);
    expect(app.renders.some(({ loading, ids }) => !loading && ids.includes("c1"))).toBe(false);
    expect(app.renders.some(({ loading, ids }) => !loading && ids.length === 0)).toBe(false);

    // Cross-tab token swap to instructor Ivy: must stay loading until Ivy resolves, never flash visitor catalogue or Ann's c2.
    const ivyUser = laterAnswer();
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/user/me")) return ivyUser.promise;
      if (url.endsWith("/api/my/courses")) return Promise.resolve({ data: { courses: [] } });
      throw new Error(`Unexpected ${url}`);
    });
    app.renders.length = 0;
    localStorage.setItem("token", "ivy-token");
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: "token" }));
    });
    expect(app.shelf).toMatchObject({ loading: true, courses: [] });

    await ivyUser.answer({ user: ivy });
    await app.loaded();
    expect(app.shelf).toMatchObject({ loading: false, error: "", courses: [] });
    expect(app.renders.some(({ ids }) => ids.length > 0)).toBe(false);

    // Logout returns to visitor catalogue cleanly.
    await act(async () => app.me.logoutUser(() => {}));
    await app.loaded();
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1", "c2"]);
  });

  it("reports catalogue errors and retries cleanly for visitors and instructors", async () => {
    answerGet({ "/api/course/all": serverError(500, "Database is down") });
    const app = mountShelf();
    await app.loaded();
    expect(app.shelf).toMatchObject({ courses: [], loading: false, error: "Database is down" });

    answerGet({ "/api/course/all": { courses: [algebra] } });
    await act(async () => app.shelf.retry());
    await app.loaded();
    expect(app.shelf.error).toBe("");
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1"]);
  });

  it.each(["/api/course/all", "/api/my/courses"])(
    "reports %s error for students and retries only the failed request",
    async (failingPath) => {
      answerGet({
        ...asUser(ann),
        "/api/course/all": { courses: [algebra, physics] },
        "/api/my/courses": { courses: [started] },
        [failingPath]: serverError(500, "Service down"),
      });
      const app = mountShelf();
      await app.loaded();
      expect(app.shelf).toMatchObject({ courses: [], loading: false, error: "Service down" });

      axios.get.mockClear();
      answerGet({
        ...asUser(ann),
        "/api/course/all": { courses: [algebra, physics] },
        "/api/my/courses": { courses: [started] },
      });
      await act(async () => app.shelf.retry());
      await app.loaded();

      expect(app.shelf.error).toBe("");
      expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1"]);
      expect(callsTo(failingPath)).toHaveLength(1);
      const otherPath = failingPath === "/api/course/all" ? "/api/my/courses" : "/api/course/all";
      expect(callsTo(otherPath)).toHaveLength(0);
    }
  );

  it("retries both catalogue and enrollments when both fail for a student", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": serverError(500, "Catalogue down"),
      "/api/my/courses": serverError(500, "Enrollments down"),
    });
    const app = mountShelf();
    await app.loaded();
    expect(app.shelf).toMatchObject({ courses: [], loading: false, error: "Catalogue down" });

    axios.get.mockClear();
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra, physics] },
      "/api/my/courses": { courses: [joined] },
    });
    await act(async () => app.shelf.retry());
    await app.loaded();

    expect(app.shelf.error).toBe("");
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c2"]);
    expect(callsTo("/api/course/all")).toHaveLength(1);
    expect(callsTo("/api/my/courses")).toHaveLength(1);
  });

  it("skips a deleted course id in student enrollments after checking the catalogue once", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra] },
      "/api/my/courses": { courses: [{ ...joined, course: "gone" }, started] },
    });
    const app = mountShelf();
    await app.loaded();

    expect(app.shelf.error).toBe("");
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1"]);
    expect(callsTo("/api/course/all")).toHaveLength(2);
  });

  it("uses cached enrollments on return to home, refreshes quietly, and finds newly created courses", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra, physics] },
      "/api/my/courses": { courses: [started] },
    });
    const app = mountShelf();
    await app.loaded();
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1"]);
    expect(callsTo("/api/my/courses")).toHaveLength(1);

    // Leave home and come back while a background refresh is in flight.
    app.setVisible(false);
    axios.get.mockClear();
    const refreshed = laterAnswer();
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/my/courses")) return refreshed.promise;
      if (url.endsWith("/api/course/all")) return Promise.resolve({ data: { courses: [algebra, physics, chemistry] } });
      throw new Error(`Unexpected ${url}`);
    });

    app.setVisible(true);
    // Cached course is shown immediately while refresh runs in background.
    expect(app.shelf.loading).toBe(false);
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1"]);
    expect(callsTo("/api/my/courses")).toHaveLength(1);

    // Returning enrollment includes a course created elsewhere; catalogue lookup resolves it.
    await refreshed.answer({ courses: [newest, started] });
    await waitFor(() => expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c3", "c1"]));
    expect(app.shelf.courses.map(({ cloth }) => cloth)).toEqual([clothFor(2), clothFor(0)]);
  });

  it("keeps cached enrollments if background refresh fails on return to home", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra, physics] },
      "/api/my/courses": { courses: [started] },
    });
    const app = mountShelf();
    await app.loaded();

    app.setVisible(false);
    answerGet({ ...asUser(ann), "/api/my/courses": networkError() });
    app.setVisible(true);

    await waitFor(() => expect(callsTo("/api/my/courses")).toHaveLength(2));
    expect(app.shelf).toMatchObject({ loading: false, error: "" });
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1"]);
  });

  it("reuses provider cache with zero refetches when non-students return to home", async () => {
    const ownedPhysics = { ...physics, owner: ivy._id };
    answerGet({
      ...asUser(ivy),
      "/api/course/all": { courses: [algebra, ownedPhysics] },
    });
    const app = mountShelf();
    await app.loaded();
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c2"]);

    axios.get.mockClear();
    app.setVisible(false);
    app.setVisible(true);

    expect(app.shelf.loading).toBe(false);
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c2"]);
    expect(axios.get).not.toHaveBeenCalled();
  });

  it("reflects rememberCourse additions/edits and removeCourse deletions immediately", async () => {
    const ownedAlgebra = { ...algebra, owner: ivy._id };
    answerGet({
      ...asUser(ivy),
      "/api/course/all": { courses: [ownedAlgebra, biology] },
    });
    const app = mountShelf();
    await app.loaded();
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1"]);

    axios.get.mockClear();
    // Adding a course owned by Ivy appears with its new catalogue cloth.
    act(() => app.catalogue.rememberCourse(chemistry));
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c1", "c3"]);
    expect(app.shelf.courses[1].cloth).toEqual(clothFor(2));

    // Editing preserves cloth.
    act(() => app.catalogue.rememberCourse({ ...chemistry, title: "Organic Chemistry" }));
    expect(app.shelf.courses[1].title).toBe("Organic Chemistry");
    expect(app.shelf.courses[1].cloth).toEqual(clothFor(2));

    // Deleting removes it immediately.
    act(() => app.catalogue.removeCourse("c1"));
    expect(app.shelf.courses.map(({ _id }) => _id)).toEqual(["c3"]);
    expect(axios.get).not.toHaveBeenCalled();
  });
});
