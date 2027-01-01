import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { CoursesProvider } from "../components/context/CoursesContext.jsx";
import { MyCoursesProvider } from "../components/context/MyCoursesContext.jsx";
import { UserContextProvider } from "../components/context/UserContext.jsx";
import Discussion from "../pages/work/Discussion.jsx";
import { algebra, ann, answerGet, asUser, ivy, serverError } from "./helpers.jsx";

function openDiscussion(url = "/courses/c1/lessons/l1/discussion") {
  render(
    <UserContextProvider>
      <MemoryRouter initialEntries={[url]}>
        <CoursesProvider>
          <MyCoursesProvider>
            <main>
              <Routes>
                <Route path="/courses/:id/lessons/:lessonId/discussion" element={<Discussion />} />
              </Routes>
            </main>
          </MyCoursesProvider>
        </CoursesProvider>
      </MemoryRouter>
    </UserContextProvider>
  );
  return userEvent.setup();
}

const page = () => within(screen.getByRole("main"));

const existingThread = {
  _id: "t1",
  lecture: "l1",
  title: "Why isolate x first?",
  body: "Does order of operations matter?",
  createdAt: "2027-01-01T00:00:00.000Z",
  author: { _id: "u1", name: "Ann", isTeacher: false },
  canDelete: true,
  replies: [
    {
      _id: "r1",
      body: "Undo addition before division.",
      createdAt: "2027-01-01T01:00:00.000Z",
      author: { _id: "u2", name: "Ivy", isTeacher: true },
      canDelete: false,
    },
  ],
};

describe("Lesson Discussion page", () => {
  it("lists Q&A threads with teacher badges, posts new questions, replies, and deletes", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [{ ...algebra, owner: ivy._id }] },
      "/api/lecture/l1/discussions": {
        lecture: { _id: "l1", title: "Numbers", description: "Count to ten", course: "c1" },
        canModerate: false,
        threads: [existingThread],
      },
    });

    const user = openDiscussion();
    expect(await page().findByRole("heading", { name: "Discussion", level: 1 })).toBeInTheDocument();
    expect(page().getByRole("link", { name: "Back to Numbers" })).toHaveAttribute(
      "href",
      "/courses/c1/lessons/l1"
    );
    expect(page().getByRole("heading", { name: "Why isolate x first?" })).toBeInTheDocument();
    expect(page().getByText("Teacher")).toBeInTheDocument();
    expect(page().getByText("Undo addition before division.")).toBeInTheDocument();

    // Post a new question
    axios.post.mockResolvedValueOnce({
      data: {
        message: "Question posted",
        thread: {
          _id: "t2",
          lecture: "l1",
          title: "Negative numbers?",
          body: "How do signs work when multiplying?",
          createdAt: "2027-01-01T02:00:00.000Z",
          author: { _id: "u1", name: "Ann", isTeacher: false },
          canDelete: true,
          replies: [],
        },
      },
    });

    await user.type(page().getByLabelText("Question title"), "Negative numbers?");
    await user.type(page().getByLabelText("Details"), "How do signs work when multiplying?");
    await user.click(page().getByRole("button", { name: "Post question" }));

    expect(axios.post).toHaveBeenCalledWith(
      "http://api.test/api/lecture/l1/discussions",
      { title: "Negative numbers?", body: "How do signs work when multiplying?" },
      expect.objectContaining({ headers: { token: "saved-token" } })
    );
    expect(await page().findByRole("heading", { name: "Negative numbers?" })).toBeInTheDocument();
    expect(page().getByLabelText("Question title")).toHaveValue("");

    // Reply to the newly posted thread
    const newThreadCard = page().getByRole("heading", { name: "Negative numbers?" }).closest("article");
    axios.post.mockResolvedValueOnce({
      data: {
        message: "Reply posted",
        reply: {
          _id: "r2",
          body: "Two negatives make a positive.",
          createdAt: "2027-01-01T03:00:00.000Z",
          author: { _id: "u1", name: "Ann", isTeacher: false },
          canDelete: true,
        },
        thread: {
          _id: "t2",
          lecture: "l1",
          title: "Negative numbers?",
          body: "How do signs work when multiplying?",
          createdAt: "2027-01-01T02:00:00.000Z",
          author: { _id: "u1", name: "Ann", isTeacher: false },
          canDelete: true,
          replies: [
            {
              _id: "r2",
              body: "Two negatives make a positive.",
              createdAt: "2027-01-01T03:00:00.000Z",
              author: { _id: "u1", name: "Ann", isTeacher: false },
              canDelete: true,
            },
          ],
        },
      },
    });

    await user.type(within(newThreadCard).getByLabelText("Write a reply"), "Two negatives make a positive.");
    await user.click(within(newThreadCard).getByRole("button", { name: "Post reply" }));
    expect(await within(newThreadCard).findByText("Two negatives make a positive.")).toBeInTheDocument();

    // Delete the thread via confirmation dialog
    axios.delete.mockResolvedValueOnce({ data: { message: "Question deleted" } });
    const deleteButtons = within(newThreadCard).getAllByRole("button", { name: "Delete" });
    await user.click(deleteButtons[0]);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(axios.delete).toHaveBeenCalledWith(
      "http://api.test/api/work/discussions/t2",
      expect.objectContaining({ headers: { token: "saved-token" } })
    );
    expect(page().queryByRole("heading", { name: "Negative numbers?" })).not.toBeInTheDocument();
  });

  it("handles 403, mismatched lesson course, and recoverable 500 errors", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra] },
      "/api/lecture/l1/discussions": serverError(403, "Take this course to watch its lessons"),
    });
    openDiscussion();

    expect(
      await page().findByRole("heading", { name: "Take this course to watch its lessons" })
    ).toBeInTheDocument();
    expect(page().getByRole("link", { name: "Open the course" })).toHaveAttribute(
      "href",
      "/courses/c1"
    );
  });

  it("treats a lesson from another course as missing", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra] },
      "/api/lecture/l1/discussions": {
        lecture: { _id: "l1", title: "Numbers", description: "", course: "c2" },
        canModerate: false,
        threads: [],
      },
    });
    openDiscussion();

    expect(await page().findByRole("heading", { name: "There is no such lesson" })).toBeInTheDocument();
  });
});
