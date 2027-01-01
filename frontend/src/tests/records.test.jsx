import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { UserContextProvider } from "../components/context/UserContext.jsx";
import Analytics from "../pages/records/Analytics.jsx";
import Certificate from "../pages/records/Certificate.jsx";
import Passport from "../pages/records/Passport.jsx";
import {
  algebra,
  ann,
  answerGet,
  asUser,
  ivy,
  openApp,
  physics,
  serverError,
} from "./helpers.jsx";

const renderRecordsApp = (initialEntry) => {
  render(
    <UserContextProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <main>
          <Routes>
            <Route path="/passport" element={<Passport />} />
            <Route path="/certificates" element={<Certificate />} />
            <Route path="/certificates/:code" element={<Certificate />} />
            <Route path="/teach/:id/analytics" element={<Analytics />} />
            <Route path="/teach" element={<p>Teach home</p>} />
            <Route path="/teach/:id" element={<p>Edit course page</p>} />
            <Route path="/courses/:id" element={<p>Course page</p>} />
            <Route path="/courses/:id/lessons/:lessonId" element={<p>Lesson page</p>} />
            <Route path="/my-courses" element={<p>My courses page</p>} />
            <Route path="/courses" element={<p>All courses page</p>} />
          </Routes>
        </main>
      </MemoryRouter>
    </UserContextProvider>
  );
  return userEvent.setup();
};

const samplePassport = {
  reader: { name: "Ann", memberSince: "2026-10-05T00:00:00.000Z" },
  summary: {
    enrolledCourses: 2,
    completedCourses: 1,
    inProgressCourses: 1,
    notStartedCourses: 0,
    lessonsCompleted: 5,
    totalLessons: 10,
    certificatesIssued: 0,
    completionRate: 50,
  },
  entries: [
    {
      course: { _id: "c1", title: "Algebra", category: "Maths", createdBy: "Teacher A", duration: 12 },
      enrolledAt: "2026-11-01T00:00:00.000Z",
      lessons: 2,
      doneCount: 2,
      percent: 100,
      completed: true,
      next: "l1",
      certificate: null,
    },
    {
      course: { _id: "c2", title: "Physics", category: "Science", createdBy: "Teacher B", duration: 6 },
      enrolledAt: "2026-11-12T00:00:00.000Z",
      lessons: 8,
      doneCount: 3,
      percent: 38,
      completed: false,
      next: "p4",
      certificate: null,
    },
  ],
};

const sampleCertificate = {
  code: "CERT-ABCD-EFGH-JKLM-NPQR",
  recipientName: "Ann",
  courseId: "c1",
  courseTitle: "Algebra",
  courseCategory: "Maths",
  instructorName: "Teacher A",
  courseDuration: 12,
  lessonCount: 2,
  currentLessonCount: 2,
  allCurrentLessonsCompleted: true,
  issuedAt: "2026-12-20T00:00:00.000Z",
};

const sampleAnalytics = {
  course: {
    _id: "c1",
    title: "Algebra",
    category: "Maths",
    createdBy: "Ivy",
    duration: 12,
    createdAt: "2026-10-01T00:00:00.000Z",
  },
  summary: {
    enrolledStudents: 4,
    activeStudents: 3,
    completedStudents: 1,
    inProgressStudents: 2,
    notStartedStudents: 1,
    certificatesIssued: 1,
    completionRate: 25,
    averageProgress: 50,
    totalLessons: 2,
    totalLessonCompletions: 5,
    totalDurationSeconds: 1500,
  },
  progressDistribution: [
    { key: "notStarted", label: "Not started", count: 1 },
    { key: "early", label: "1–49%", count: 1 },
    { key: "halfway", label: "50–99%", count: 1 },
    { key: "completed", label: "Completed", count: 1 },
  ],
  enrollmentTrend: [
    { month: "2026-11", count: 2 },
    { month: "2026-12", count: 2 },
  ],
  lessons: [
    { _id: "l1", position: 1, title: "Equations", duration: 600, completedCount: 3, completionRate: 75, dropOffCount: 0 },
    { _id: "l2", position: 2, title: "Quadratics", duration: 900, completedCount: 1, completionRate: 25, dropOffCount: 2 },
  ],
};

describe("My courses completion stamp and Passport link", () => {
  it("stamps only finished books and provides a Reading passport link", async () => {
    const chemistry = { ...algebra, _id: "c3", title: "Chemistry" };
    const biology = { ...algebra, _id: "c4", title: "Biology" };

    answerGet({
      ...asUser(ann),
      "/api/course/all": { courses: [algebra, physics, chemistry, biology] },
      "/api/my/courses": {
        courses: [
          { course: "c3", lessons: 2, done: ["n1", "n2"], next: "n1" }, // finished
          { course: "c1", lessons: 8, done: ["l1", "l2"], next: "l3" }, // partial
          { course: "c2", lessons: 1, done: [], next: "m1" }, // not started
          { course: "c4", lessons: 0, done: [], next: null }, // empty (must not be stamped)
        ],
      },
    });

    openApp("/my-courses");
    const main = within(screen.getByRole("main"));
    await main.findByRole("heading", { name: "Chemistry" });

    // Top-level Reading passport link
    expect(main.getByRole("link", { name: "Reading passport" })).toHaveAttribute("href", "/passport");

    // Physical completion stamp only appears on Chemistry
    const stampedTitles = [...document.querySelectorAll(".my-course-stamp")].map((stamp) =>
      within(stamp.closest(".my-course-item")).getByRole("heading").textContent
    );
    expect(stampedTitles).toEqual(["Chemistry"]);

    // Finished course also offers direct Passport link in its footer
    expect(main.getByRole("link", { name: "Reading passport for Chemistry" })).toHaveAttribute("href", "/passport");
    expect(main.queryByRole("link", { name: "Reading passport for Biology" })).not.toBeInTheDocument();
  });
});

describe("Reading passport (/passport)", () => {
  it("shows reader summary, stamps completed courses, filters log, and issues a certificate", async () => {
    answerGet({
      ...asUser(ann),
      "/api/passport": samplePassport,
      [`/api/certificates/${sampleCertificate.code}`]: { certificate: sampleCertificate },
    });
    axios.post.mockResolvedValueOnce({
      data: { message: "Certificate issued", certificate: sampleCertificate },
    });

    const user = renderRecordsApp("/passport");

    expect(await screen.findByText("Ann")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Completed stamps" })).toBeInTheDocument();
    expect(screen.getByText(/50% of your enrolled courses/)).toBeInTheDocument();

    // Filter reading log to In progress only
    await user.click(screen.getByRole("button", { name: "In progress" }));
    const logSection = screen.getByRole("heading", { name: "Reading log" }).closest("section");
    expect(within(logSection).getByRole("link", { name: "Physics" })).toBeInTheDocument();
    expect(within(logSection).queryByRole("link", { name: "Algebra" })).not.toBeInTheDocument();

    // Issue certificate navigates straight to the public certificate page
    await user.click(screen.getByRole("button", { name: "Issue certificate for Algebra" }));
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining("/api/passport/courses/c1/certificate"),
      undefined,
      expect.objectContaining({ headers: expect.objectContaining({ token: "saved-token" }) })
    );
    expect(await screen.findByRole("heading", { name: "Certificate of Completion" })).toBeInTheDocument();
    expect(screen.getByText(sampleCertificate.code)).toBeInTheDocument();
  });

  it("recovers from errors with Try again", async () => {
    answerGet({
      ...asUser(ann),
      "/api/passport": serverError(500, "Passport store unavailable"),
    });

    const user = renderRecordsApp("/passport");
    expect(await screen.findByRole("alert")).toHaveTextContent("Passport store unavailable");

    answerGet({ ...asUser(ann), "/api/passport": samplePassport });
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Reading ledger" })).toBeInTheDocument();
  });
});

describe("Public certificate verification & print (/certificates/:code?)", () => {
  it("verifies a certificate publicly without login and supports printing", async () => {
    answerGet({
      [`/api/certificates/${sampleCertificate.code}`]: { certificate: sampleCertificate },
    });
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});

    const user = renderRecordsApp("/certificates");
    expect(await screen.findByRole("heading", { name: "Verify a completion certificate" })).toBeInTheDocument();

    // Empty submit shows inline validation error
    await user.click(screen.getByRole("button", { name: "Verify" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a certificate ID to verify.");

    // Lowercase input is normalized and verified publicly
    await user.type(screen.getByLabelText("Certificate ID"), "  cert-abcd-efgh-jklm-npqr  ");
    await user.click(screen.getByRole("button", { name: "Verify" }));

    expect(await screen.findByRole("heading", { name: "Certificate of Completion" })).toBeInTheDocument();
    expect(screen.getByText("Ann")).toBeInTheDocument();
    expect(screen.getByText("Algebra")).toBeInTheDocument();
    expect(screen.getByText("Teacher A")).toBeInTheDocument();
    expect(screen.getByText(sampleCertificate.code)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Print / Save PDF" }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it("shows a curriculum note when new lessons were added after issuance and handles unknown codes", async () => {
    answerGet({
      [`/api/certificates/${sampleCertificate.code}`]: {
        certificate: {
          ...sampleCertificate,
          lessonCount: 2,
          currentLessonCount: 3,
          allCurrentLessonsCompleted: false,
        },
      },
      "/api/certificates/CERT-9999-9999-9999-9999": serverError(404, "No certificate found with this ID"),
    });

    const user = renderRecordsApp(`/certificates/${sampleCertificate.code}`);
    expect(await screen.findByText(/The course currently lists 3 lessons/)).toBeInTheDocument();

    const input = screen.getByLabelText("Certificate ID");
    await user.clear(input);
    await user.type(input, "CERT-9999-9999-9999-9999");
    await user.click(screen.getByRole("button", { name: "Verify" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("No certificate found with this ID");
  });
});

describe("Instructor analytics (/teach/:id/analytics)", () => {
  it("renders real enrollment KPIs, cohort distribution, and per-lesson drop-off", async () => {
    answerGet({
      ...asUser(ivy),
      "/api/teach/courses/c1/analytics": sampleAnalytics,
    });

    renderRecordsApp("/teach/c1/analytics");

    expect(await screen.findByRole("heading", { name: "Algebra" })).toBeInTheDocument();
    expect(screen.getByText("Enrolled students")).toBeInTheDocument();
    expect(screen.getByText("25:00 total video", { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/Largest drop-off occurs at lesson 2 \(Quadratics\): 2 learners/)).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "3 / 4" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "1 / 4" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit course" })).toHaveAttribute("href", "/teach/c1");
  });

  it("handles unauthorized (403) course analytics cleanly", async () => {
    answerGet({
      ...asUser(ivy),
      "/api/teach/courses/c2/analytics": serverError(403, "This is not your course"),
    });

    renderRecordsApp("/teach/c2/analytics");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This is not your course");
    expect(within(alert).getByRole("link", { name: "Teach" })).toHaveAttribute("href", "/teach");
  });
});
