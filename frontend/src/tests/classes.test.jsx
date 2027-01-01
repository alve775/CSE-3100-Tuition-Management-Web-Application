import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { UserContextProvider } from "../components/context/UserContext.jsx";
import Classes from "../pages/classes/Classes.jsx";
import { ann, answerGet, asUser, ivy, serverError } from "./helpers.jsx";

const gina = { _id: "u4", name: "Gina Guardian", email: "gina@example.com", role: "user" };

const courseA = {
  _id: "c1",
  title: "Algebra 101",
  category: "Maths",
  createdBy: "Ivy",
  enrolledCount: 2,
  batchCount: 1,
};

const batchA = {
  _id: "b1",
  name: "Morning A",
  classroom: "Room 204",
  description: "Sun/Tue cohort",
  course: { _id: "c1", title: "Algebra 101", category: "Maths", createdBy: "Ivy" },
  memberCount: 1,
  members: [{ _id: "u1", name: "Ann", email: "ann@example.com" }],
  sessionCount: 1,
};

const sampleSession = {
  _id: "s1",
  title: "Linear Equations Workshop",
  date: "2027-01-12",
  startTime: "10:00",
  endTime: "11:30",
  classroom: "Room 204",
  classroomOverride: "",
  notes: "Bring graph paper",
  status: "scheduled",
  batch: { _id: "b1", name: "Morning A", classroom: "Room 204" },
  course: { _id: "c1", title: "Algebra 101", category: "Maths", createdBy: "Ivy" },
  memberCount: 1,
  attendanceSummary: { marked: 1, present: 1, late: 0, absent: 0, excused: 0 },
  attendance: { status: "present", note: "On time" },
};

const sampleFee = {
  _id: "f1",
  month: "2027-01",
  amount: 3000,
  paidAmount: 1500,
  balance: 1500,
  status: "partial",
  dueDate: "2027-01-10",
  paidDate: "",
  note: "Demo partial receipt",
  demoOnly: true,
  student: { _id: "u1", name: "Ann", email: "ann@example.com" },
  batch: { _id: "b1", name: "Morning A", classroom: "Room 204" },
  course: { _id: "c1", title: "Algebra 101", category: "Maths", createdBy: "Ivy" },
};

const sampleReport = {
  student: { _id: "u1", name: "Ann", email: "ann@example.com" },
  batch: { _id: "b1", name: "Morning A", classroom: "Room 204" },
  course: { _id: "c1", title: "Algebra 101", category: "Maths", createdBy: "Ivy" },
  progress: { completedLessons: 2, totalLessons: 3, percent: 67 },
  attendance: {
    totalSessions: 2,
    markedSessions: 2,
    unmarkedSessions: 0,
    present: 1,
    late: 1,
    absent: 0,
    excused: 0,
    rate: 100,
    recent: [
      {
        sessionId: "s1",
        title: "Linear Equations Workshop",
        date: "2027-01-12",
        startTime: "10:00",
        endTime: "11:30",
        status: "present",
        note: "On time",
      },
    ],
  },
  fees: {
    totalBilled: 3000,
    totalPaid: 1500,
    balanceDue: 1500,
    recordCount: 1,
    unpaidCount: 1,
    demoOnly: true,
  },
};

function openClasses(person, answers) {
  answerGet({ ...asUser(person), ...answers });
  render(
    <UserContextProvider>
      <MemoryRouter initialEntries={["/classes"]}>
        <Classes />
      </MemoryRouter>
    </UserContextProvider>
  );
  return userEvent.setup();
}

describe("Classes page loading and errors", () => {
  it("shows a retryable alert when overview fails to load", async () => {
    const user = openClasses(ann, {
      "/api/classes/overview": serverError(500, "Database unavailable"),
    });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Classes could not be loaded/);
    expect(alert).toHaveTextContent(/Database unavailable/);

    answerGet({
      ...asUser(ann),
      "/api/classes/overview": {
        canManage: false,
        today: "2027-01-01",
        managedCourses: [],
        managedBatches: [],
        myBatches: [],
        guardians: [],
        wards: [],
      },
      "/api/classes/schedule?scope=student": { scope: "student", sessions: [] },
    });

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "My Batches" })).toBeInTheDocument();
  });
});

describe("Instructor management workflow", () => {
  const managerOverview = {
    canManage: true,
    today: "2027-01-05",
    managedCourses: [courseA],
    managedBatches: [batchA],
    myBatches: [],
    guardians: [],
    wards: [],
  };

  it("creates a batch with classroom name and updates enrolled student roster", async () => {
    const user = openClasses(ivy, {
      "/api/classes/overview": managerOverview,
      "/api/classes/courses/c1/students": {
        students: [
          { _id: "u1", name: "Ann", email: "ann@example.com" },
          { _id: "u5", name: "Ben", email: "ben@example.com" },
        ],
      },
    });

    expect(await screen.findByRole("heading", { level: 1, name: "Classes" })).toBeInTheDocument();
    expect(screen.getByText("Room 204")).toBeInTheDocument();

    // Create a new batch
    axios.post.mockResolvedValueOnce({ data: { message: "Batch created", batch: batchA } });
    await user.click(screen.getByRole("button", { name: "New batch" }));
    await user.type(screen.getByLabelText("Batch name"), "Evening B");
    await user.type(screen.getByLabelText("Classroom name"), "Lab 3");
    await user.click(screen.getByRole("button", { name: "Create batch" }));

    expect(axios.post).toHaveBeenCalledWith(
      "http://api.test/api/classes/batches",
      expect.objectContaining({
        courseId: "c1",
        name: "Evening B",
        classroom: "Lab 3",
      }),
      { headers: { token: "saved-token" } }
    );

    // Manage roster from enrolled students
    axios.put.mockResolvedValueOnce({ data: { message: "Batch roster updated", batch: batchA } });
    await user.click(screen.getByRole("button", { name: "Manage roster" }));
    const benCheckbox = await screen.findByLabelText(/Ben/);
    await user.click(benCheckbox);
    await user.click(screen.getByRole("button", { name: "Save roster" }));

    expect(axios.put).toHaveBeenCalledWith(
      "http://api.test/api/classes/batches/b1/members",
      { studentIds: ["u1", "u5"] },
      { headers: { token: "saved-token" } }
    );
  });

  it("schedules a dated session, marks attendance, adds manual demo fee, and shows student reports", async () => {
    const user = openClasses(ivy, {
      "/api/classes/overview": managerOverview,
      "/api/classes/schedule?scope=manage": { scope: "manage", sessions: [sampleSession] },
      "/api/classes/sessions/s1/attendance": {
        access: "manage",
        session: sampleSession,
        records: [{ student: { _id: "u1", name: "Ann", email: "ann@example.com" }, status: null, note: "" }],
      },
      "/api/classes/fees?scope=manage": {
        scope: "manage",
        demoOnly: true,
        records: [sampleFee],
        summary: { totalAmount: 3000, totalPaid: 1500, totalBalance: 1500 },
      },
      "/api/classes/reports?scope=manage": {
        scope: "manage",
        reports: [sampleReport],
      },
    });

    // Switch to Schedule & Attendance tab
    await user.click(await screen.findByRole("tab", { name: "Schedule & Attendance" }));
    expect(await screen.findByText("12 Jan 2027")).toBeInTheDocument();
    expect(screen.getByText("Linear Equations Workshop")).toBeInTheDocument();

    // Mark attendance
    axios.put.mockResolvedValueOnce({ data: { message: "Attendance saved", records: [] } });
    await user.click(screen.getByRole("button", { name: "Attendance" }));
    const statusSelect = await screen.findByLabelText("Attendance status for Ann");
    await user.selectOptions(statusSelect, "late");
    await user.type(screen.getByLabelText("Attendance note for Ann"), "Traffic delay");
    await user.click(screen.getByRole("button", { name: "Save attendance" }));

    expect(axios.put).toHaveBeenCalledWith(
      "http://api.test/api/classes/sessions/s1/attendance",
      { entries: [{ studentId: "u1", status: "late", note: "Traffic delay" }] },
      { headers: { token: "saved-token" } }
    );

    // Switch to Fee Ledger (Demo) tab and verify manual demo notice + create record
    await user.click(screen.getByRole("tab", { name: "Fee Ledger (Demo)" }));
    expect(await screen.findByText(/Manual demo entries only/i)).toBeInTheDocument();
    expect(screen.getByText(/No payment gateway/i)).toBeInTheDocument();
    expect(screen.getByText("Jan 2027")).toBeInTheDocument();

    axios.post.mockResolvedValueOnce({ data: { message: "Demo fee record added", record: sampleFee } });
    await user.click(screen.getByRole("button", { name: "Add demo fee record" }));
    await user.type(screen.getByLabelText("Monthly fee amount (৳)"), "2500");
    await user.selectOptions(screen.getByLabelText("Status"), "paid");
    await user.click(screen.getByRole("button", { name: "Save demo record" }));

    expect(axios.post).toHaveBeenCalledWith(
      "http://api.test/api/classes/batches/b1/fees",
      expect.objectContaining({
        studentId: "u1",
        month: "2027-01",
        amount: "2500",
        paidAmount: "2500",
        status: "paid",
      }),
      { headers: { token: "saved-token" } }
    );

    // Switch to Student Reports tab
    await user.click(screen.getByRole("tab", { name: "Student Reports" }));
    expect(await screen.findByText("67%")).toBeInTheDocument();
    expect(screen.getByText("2 of 3 lessons completed")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
  });
});

describe("Student and guardian workflows", () => {
  it("lets a student view own schedule/fees/reports and authorize & revoke a guardian", async () => {
    const guardianLink = {
      _id: "g1",
      guardian: { _id: "u4", name: "Gina Guardian", email: "gina@example.com" },
      label: "Mother",
      status: "active",
      createdAt: "2027-01-01T10:00:00.000Z",
      revokedAt: null,
    };

    const user = openClasses(ann, {
      "/api/classes/overview": {
        canManage: false,
        today: "2027-01-05",
        managedCourses: [],
        managedBatches: [],
        myBatches: [{ ...batchA, members: undefined }],
        guardians: [guardianLink],
        wards: [],
      },
      "/api/classes/schedule?scope=student": { scope: "student", sessions: [sampleSession] },
      "/api/classes/fees?scope=student": {
        scope: "student",
        demoOnly: true,
        records: [sampleFee],
        summary: { totalAmount: 3000, totalPaid: 1500, totalBalance: 1500 },
      },
      "/api/classes/reports?scope=student": { scope: "student", reports: [sampleReport] },
    });

    // Student sees own batch and schedule with attendance pill, no manage buttons
    expect(await screen.findByText("Morning A")).toBeInTheDocument();
    expect(screen.getByText("Attendance: Present")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Schedule session" })).not.toBeInTheDocument();

    // Student fee ledger is read-only
    await user.click(screen.getByRole("tab", { name: "Fee Ledger (Demo)" }));
    expect(await screen.findByText(/Manual demo entries only/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add demo fee record" })).not.toBeInTheDocument();

    // Guardian Access tab: authorize a guardian email & revoke existing link
    await user.click(screen.getByRole("tab", { name: "Guardian Access" }));
    expect(await screen.findByText("Gina Guardian")).toBeInTheDocument();

    axios.post.mockResolvedValueOnce({
      data: { message: "Read-only guardian access granted to Parent Two", link: guardianLink },
    });
    await user.type(screen.getByLabelText("Guardian account email"), "dad@example.com");
    await user.type(screen.getByLabelText("Relationship label (optional)"), "Father");
    await user.click(screen.getByRole("button", { name: "Grant read-only access" }));

    expect(axios.post).toHaveBeenCalledWith(
      "http://api.test/api/classes/guardians",
      { email: "dad@example.com", label: "Father" },
      { headers: { token: "saved-token" } }
    );

    // Revoke access with confirm dialog
    axios.delete.mockResolvedValueOnce({
      data: { message: "Guardian access revoked", link: { ...guardianLink, status: "revoked" } },
    });
    await user.click(screen.getByRole("button", { name: "Revoke access" }));
    const dialog = screen.getByRole("dialog", { name: /Revoke access for Gina Guardian/i });
    await user.click(within(dialog).getByRole("button", { name: "Revoke access" }));

    expect(axios.delete).toHaveBeenCalledWith("http://api.test/api/classes/guardians/g1", {
      headers: { token: "saved-token" },
    });
  });

  it("shows read-only guardian view for an authorized ward without any edit controls", async () => {
    const user = openClasses(gina, {
      "/api/classes/overview": {
        canManage: false,
        today: "2027-01-05",
        managedCourses: [],
        managedBatches: [],
        myBatches: [],
        guardians: [],
        wards: [
          {
            _id: "g1",
            student: { _id: "u1", name: "Ann", email: "ann@example.com" },
            label: "Mother",
            createdAt: "2027-01-01T10:00:00.000Z",
            batches: [{ ...batchA, members: undefined }],
          },
        ],
      },
      "/api/classes/schedule?scope=guardian&studentId=u1": {
        scope: "guardian",
        ward: { _id: "u1", name: "Ann", email: "ann@example.com" },
        sessions: [sampleSession],
      },
      "/api/classes/fees?scope=guardian&studentId=u1": {
        scope: "guardian",
        ward: { _id: "u1", name: "Ann", email: "ann@example.com" },
        demoOnly: true,
        records: [sampleFee],
        summary: { totalAmount: 3000, totalPaid: 1500, totalBalance: 1500 },
      },
      "/api/classes/reports?scope=guardian&studentId=u1": {
        scope: "guardian",
        ward: { _id: "u1", name: "Ann", email: "ann@example.com" },
        reports: [sampleReport],
      },
    });

    // Opens directly into Guardian View because gina has no own batches and 1 ward
    expect(await screen.findByText(/Read-only guardian view/i)).toBeInTheDocument();
    expect(screen.getByText("Linear Equations Workshop")).toBeInTheDocument();
    expect(screen.getByText("Attendance: Present")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Schedule session" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Attendance" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Fee Ledger (Demo)" }));
    expect(await screen.findByText("Demo partial receipt")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add demo fee record" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Progress & Attendance" }));
    expect(await screen.findByText("67%")).toBeInTheDocument();
    expect(screen.getByText("2 of 3 lessons completed")).toBeInTheDocument();
  });
});
