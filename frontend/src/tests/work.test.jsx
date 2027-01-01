import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { CoursesProvider } from "../components/context/CoursesContext.jsx";
import { MyCoursesProvider } from "../components/context/MyCoursesContext.jsx";
import { UserContextProvider } from "../components/context/UserContext.jsx";
import Work from "../pages/work/Work.jsx";
import { algebra, ann, answerGet, asUser, ivy, serverError } from "./helpers.jsx";

function openWork(url = "/courses/c1/work") {
  render(
    <UserContextProvider>
      <MemoryRouter initialEntries={[url]}>
        <CoursesProvider>
          <MyCoursesProvider>
            <main>
              <Routes>
                <Route path="/courses/:id/work" element={<Work />} />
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

const learnerQuiz = {
  _id: "q1",
  course: "c1",
  title: "Linear Equations Quiz",
  description: "Choose the right value for x.",
  questions: [
    { _id: "qq1", prompt: "2x = 10", options: ["3", "5", "8"] },
    { _id: "qq2", prompt: "x + 4 = 7", options: ["3", "11"] },
  ],
  myLatestAttempt: null,
  myBestScore: null,
  myBestPercentage: null,
  myAttemptsCount: 0,
};

const learnerAssignment = {
  _id: "a1",
  course: "c1",
  title: "Proof Reflection",
  instructions: "Explain why balancing equations works.",
  maxScore: 20,
  dueDate: "2027-02-15T00:00:00.000Z",
  mySubmission: null,
};

const reviewedAssignment = {
  _id: "a2",
  course: "c1",
  title: "Unit 1 Essay",
  instructions: "Summarize linear functions.",
  maxScore: 100,
  dueDate: null,
  mySubmission: {
    _id: "s2",
    assignment: "a2",
    content: "Linear functions have constant slope.",
    status: "reviewed",
    score: 92,
    feedback: "Strong explanation and clear phrasing.",
    submittedAt: "2027-01-01T00:00:00.000Z",
    reviewedAt: "2027-01-02T00:00:00.000Z",
    reviewer: { _id: "u2", name: "Ivy" },
  },
};

describe("Work page (learner)", () => {
  it("submits a quiz for server-side grading and displays score without answer key", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [{ ...algebra, owner: ivy._id }] },
      "/api/course/c1/work": {
        course: { _id: "c1", title: "Algebra" },
        canEdit: false,
        isTaker: true,
        quizzes: [learnerQuiz],
        assignments: [learnerAssignment, reviewedAssignment],
      },
    });
    axios.post.mockResolvedValue({
      data: {
        message: "Quiz submitted",
        attempt: {
          _id: "att1",
          quiz: "q1",
          answers: [1, 0],
          score: 2,
          total: 2,
          percentage: 100,
          submittedAt: "2027-01-01T00:00:00.000Z",
        },
        myAttemptsCount: 1,
        myBestScore: 2,
        myBestPercentage: 100,
      },
    });

    const user = openWork();
    expect(await page().findByRole("heading", { name: "Course work", level: 1 })).toBeInTheDocument();
    expect(page().getByRole("link", { name: "Algebra" })).toHaveAttribute("href", "/courses/c1");
    expect(page().queryByRole("button", { name: "New quiz" })).not.toBeInTheDocument();

    // Missing selection shows inline alert
    await user.click(page().getByRole("button", { name: "Submit quiz" }));
    expect(page().getByRole("alert")).toHaveTextContent(/select an answer for every question/i);
    expect(axios.post).not.toHaveBeenCalled();

    // Answer both questions and submit
    const groups = page().getAllByRole("group");
    await user.click(within(groups[0]).getByLabelText("5"));
    await user.click(within(groups[1]).getByLabelText("3"));
    await user.click(page().getByRole("button", { name: "Submit quiz" }));

    expect(axios.post).toHaveBeenCalledWith(
      "http://api.test/api/work/quizzes/q1/attempts",
      { answers: [1, 0] },
      expect.objectContaining({ headers: { token: "saved-token" } })
    );
    expect(await page().findByText(/Latest score: 2 \/ 2 \(100%\)/)).toBeInTheDocument();
    expect(page().getByRole("button", { name: "Retake quiz" })).toBeInTheDocument();
  });

  it("submits assignment text and renders teacher feedback on reviewed work", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [{ ...algebra, owner: ivy._id }] },
      "/api/course/c1/work": {
        course: { _id: "c1", title: "Algebra" },
        canEdit: false,
        isTaker: true,
        quizzes: [],
        assignments: [learnerAssignment, reviewedAssignment],
      },
    });
    axios.put.mockResolvedValue({
      data: {
        message: "Assignment submitted",
        submission: {
          _id: "s1",
          assignment: "a1",
          content: "Both sides stay equal when we apply the same operation.",
          status: "submitted",
          score: null,
          feedback: "",
          submittedAt: "2027-01-01T00:00:00.000Z",
          reviewedAt: null,
          reviewer: null,
        },
      },
    });

    const user = openWork();
    await page().findByRole("heading", { name: "Course work", level: 1 });
    await user.click(page().getByRole("tab", { name: "Assignments (2)" }));

    // Reviewed assignment displays teacher feedback
    const feedbackRegion = page().getByRole("region", { name: "Teacher feedback" });
    expect(within(feedbackRegion).getByText(/Score: 92 \/ 100/)).toBeInTheDocument();
    expect(within(feedbackRegion).getByText(/Reviewed by Ivy/)).toBeInTheDocument();
    expect(within(feedbackRegion).getByText("Strong explanation and clear phrasing.")).toBeInTheDocument();

    // Submit text for unsubmitted assignment
    const firstCard = page().getByRole("heading", { name: "Proof Reflection" }).closest("article");
    await user.type(
      within(firstCard).getByLabelText("Your response"),
      "Both sides stay equal when we apply the same operation."
    );
    await user.click(within(firstCard).getByRole("button", { name: "Submit assignment" }));

    expect(axios.put).toHaveBeenCalledWith(
      "http://api.test/api/work/assignments/a1/submission",
      { content: "Both sides stay equal when we apply the same operation." },
      expect.objectContaining({ headers: { token: "saved-token" } })
    );
    expect(await within(firstCard).findByText("Submitted")).toBeInTheDocument();
    expect(within(firstCard).getByRole("button", { name: "Update submission" })).toBeInTheDocument();
  });
});

describe("Work page (instructor/editor)", () => {
  it("authors a quiz, views learner attempts, and deletes a quiz", async () => {
    answerGet({
      ...asUser(ivy),
      "/api/course/all": { courses: [{ ...algebra, owner: ivy._id }] },
      "/api/course/c1/work": {
        course: { _id: "c1", title: "Algebra" },
        canEdit: true,
        isTaker: false,
        quizzes: [],
        assignments: [],
      },
      "/api/work/quizzes/q-new/attempts": {
        quiz: { _id: "q-new", title: "Check 1" },
        attempts: [
          {
            _id: "att1",
            student: { _id: "u1", name: "Ann" },
            score: 1,
            total: 1,
            percentage: 100,
            submittedAt: "2027-01-01T00:00:00.000Z",
          },
        ],
      },
    });
    axios.post.mockResolvedValue({
      data: {
        message: "Quiz added",
        quiz: {
          _id: "q-new",
          course: "c1",
          title: "Check 1",
          description: "Warmup",
          questions: [{ _id: "qq1", prompt: "1+1?", options: ["2", "3"], correctOption: 0 }],
          attemptsCount: 1,
          averagePercentage: 100,
        },
      },
    });
    axios.delete.mockResolvedValue({ data: { message: "Quiz deleted" } });

    const user = openWork();
    await page().findByRole("heading", { name: "Course work", level: 1 });
    await user.click(page().getByRole("button", { name: "New quiz" }));

    await user.type(page().getByLabelText("Quiz title"), "Check 1");
    await user.type(page().getByLabelText("Description (optional)"), "Warmup");
    await user.type(page().getByLabelText("Question 1 prompt"), "1+1?");
    await user.type(page().getByLabelText("Question 1 option 1"), "2");
    await user.type(page().getByLabelText("Question 1 option 2"), "3");
    await user.click(page().getByRole("button", { name: "Create quiz" }));

    expect(await page().findByRole("heading", { name: "Check 1" })).toBeInTheDocument();

    // Open Results table
    await user.click(page().getByRole("button", { name: "Results" }));
    expect(await page().findByText("Ann")).toBeInTheDocument();
    expect(page().getByText("1 / 1")).toBeInTheDocument();

    // Delete quiz with confirmation dialog
    await user.click(page().getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Delete quiz" }));
    expect(axios.delete).toHaveBeenCalledWith(
      "http://api.test/api/work/quizzes/q-new",
      expect.objectContaining({ headers: { token: "saved-token" } })
    );
    expect(await page().findByText("No quizzes have been added yet.")).toBeInTheDocument();
  });

  it("creates an assignment and reviews a learner submission with score and feedback", async () => {
    answerGet({
      ...asUser(ivy),
      "/api/course/all": { courses: [{ ...algebra, owner: ivy._id }] },
      "/api/course/c1/work": {
        course: { _id: "c1", title: "Algebra" },
        canEdit: true,
        isTaker: false,
        quizzes: [],
        assignments: [
          {
            _id: "a1",
            course: "c1",
            title: "Proof Reflection",
            instructions: "Explain balancing.",
            maxScore: 20,
            dueDate: null,
            submissionsCount: 1,
            reviewedCount: 0,
          },
        ],
      },
      "/api/work/assignments/a1/submissions": {
        assignment: { _id: "a1", title: "Proof Reflection", maxScore: 20 },
        submissions: [
          {
            _id: "s1",
            assignment: "a1",
            student: { _id: "u1", name: "Ann" },
            content: "Subtracting keeps both sides equal.",
            status: "submitted",
            score: null,
            feedback: "",
            submittedAt: "2027-01-01T00:00:00.000Z",
            reviewedAt: null,
            reviewer: null,
          },
        ],
      },
    });
    axios.put.mockResolvedValue({
      data: {
        message: "Review saved",
        submission: {
          _id: "s1",
          assignment: "a1",
          student: { _id: "u1", name: "Ann" },
          content: "Subtracting keeps both sides equal.",
          status: "reviewed",
          score: 19,
          feedback: "Well argued.",
          submittedAt: "2027-01-01T00:00:00.000Z",
          reviewedAt: "2027-01-02T00:00:00.000Z",
          reviewer: { _id: "u2", name: "Ivy" },
        },
      },
    });

    const user = openWork();
    await page().findByRole("heading", { name: "Course work", level: 1 });
    await user.click(page().getByRole("tab", { name: "Assignments (1)" }));
    await user.click(page().getByRole("button", { name: "Review submissions" }));

    expect(await page().findByText("Subtracting keeps both sides equal.")).toBeInTheDocument();
    await user.type(page().getByLabelText("Score (out of 20)"), "19");
    await user.type(page().getByLabelText("Feedback"), "Well argued.");
    await user.click(page().getByRole("button", { name: "Save review" }));

    expect(axios.put).toHaveBeenCalledWith(
      "http://api.test/api/work/submissions/s1/review",
      { score: 19, feedback: "Well argued." },
      expect.objectContaining({ headers: { token: "saved-token" } })
    );
    expect(await page().findByText("Reviewed")).toBeInTheDocument();
    expect(page().getByText("1 submission (1 reviewed)")).toBeInTheDocument();
  });
});

describe("Work page errors", () => {
  it("leads unenrolled visitors back to the course on 403", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra] },
      "/api/course/c1/work": serverError(403, "Take this course to watch its lessons"),
    });
    openWork();

    expect(
      await page().findByRole("heading", { name: "Take this course to watch its lessons" })
    ).toBeInTheDocument();
    expect(page().getByRole("link", { name: "Open the course" })).toHaveAttribute(
      "href",
      "/courses/c1"
    );
  });

  it("handles unknown course and recoverable server errors", async () => {
    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra] },
      "/api/course/c1/work": serverError(500, "Database is down"),
    });
    const user = openWork();
    expect(
      await page().findByRole("heading", { name: "Course work could not be loaded" })
    ).toBeInTheDocument();

    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra] },
      "/api/course/c1/work": {
        course: { _id: "c1", title: "Algebra" },
        canEdit: false,
        isTaker: true,
        quizzes: [],
        assignments: [],
      },
    });
    await user.click(page().getByRole("button", { name: "Try again" }));
    expect(await page().findByRole("heading", { name: "Course work" })).toBeInTheDocument();
  });
});
