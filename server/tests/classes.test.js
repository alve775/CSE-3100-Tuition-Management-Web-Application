import { beforeAll, describe, expect, it } from "vitest";
import { ClassAttendance } from "../models/classAttendance.js";
import { ClassBatch } from "../models/classBatch.js";
import { ClassFeeRecord } from "../models/classFeeRecord.js";
import { ClassSession } from "../models/classSession.js";
import { Courses } from "../models/course.js";
import { Enrollment } from "../models/enrollment.js";
import { GuardianLink } from "../models/guardianLink.js";
import { User } from "../models/user.js";
import { api as classesApi, createCourse, createLecture, createUser, tokenFor, unknownId } from "./helpers.js";

const auth = (user) => ({ token: tokenFor(user) });

const setupScenario = async () => {
    const admin = await createUser("admin", { name: "Adam Admin", email: "adam@example.com" });
    const owner = await createUser("instructor", { name: "Ivy Owner", email: "ivy@example.com" });
    const otherTeacher = await createUser("instructor", {
        name: "Owen Other",
        email: "owen@example.com",
    });
    const studentA = await createUser("user", { name: "Ann Student", email: "ann@example.com" });
    const studentB = await createUser("user", { name: "Ben Student", email: "ben@example.com" });
    const outsider = await createUser("user", {
        name: "Uma Outsider",
        email: "uma@example.com",
    });
    const guardian = await createUser("user", {
        name: "Gina Guardian",
        email: "gina@example.com",
    });

    const algebra = await createCourse({
        title: "Algebra 101",
        owner: owner._id,
        createdBy: owner.name,
    });
    const physics = await createCourse({
        title: "Physics 101",
        owner: otherTeacher._id,
        createdBy: otherTeacher.name,
    });

    const lec1 = await createLecture(algebra, { title: "Linear Equations" });
    const lec2 = await createLecture(algebra, { title: "Quadratics" });
    const lec3 = await createLecture(algebra, { title: "Polynomials" });

    // studentA and studentB are enrolled in algebra; studentA completed 2 of 3 lessons
    await Enrollment.create({ user: studentA._id, course: algebra._id, done: [lec1._id, lec2._id] });
    await Enrollment.create({ user: studentB._id, course: algebra._id, done: [lec1._id] });

    return {
        admin,
        owner,
        otherTeacher,
        studentA,
        studentB,
        outsider,
        guardian,
        algebra,
        physics,
        lectures: [lec1, lec2, lec3],
    };
};

beforeAll(async () => {
    await Promise.all([
        ClassBatch.init(),
        ClassSession.init(),
        ClassAttendance.init(),
        ClassFeeRecord.init(),
        GuardianLink.init(),
    ]);
});

describe("Authentication and input validation", () => {
    it("rejects unauthenticated requests with 401", async () => {
        const res = await classesApi.get("/api/classes/overview");
        expect(res.status).toBe(401);
    });

    it("rejects malformed ids and invalid dates/times with 400", async () => {
        const { owner, algebra } = await setupScenario();

        const badCourse = await classesApi
            .get("/api/classes/courses/not-an-id/students")
            .set(auth(owner));
        expect(badCourse.status).toBe(400);

        const batchRes = await classesApi
            .post("/api/classes/batches")
            .set(auth(owner))
            .send({
                courseId: algebra._id.toString(),
                name: "Morning A",
                classroom: "Room 204",
            });
        expect(batchRes.status).toBe(201);
        const batchId = batchRes.body.batch._id;

        // Invalid calendar date (Feb 30 does not exist)
        const badDate = await classesApi
            .post(`/api/classes/batches/${batchId}/sessions`)
            .set(auth(owner))
            .send({
                title: "Session 1",
                date: "2027-02-30",
                startTime: "10:00",
                endTime: "11:30",
            });
        expect(badDate.status).toBe(400);
        expect(badDate.body.message).toMatch(/valid date/i);

        // End time before start time
        const badTime = await classesApi
            .post(`/api/classes/batches/${batchId}/sessions`)
            .set(auth(owner))
            .send({
                title: "Session 1",
                date: "2027-02-15",
                startTime: "14:00",
                endTime: "13:00",
            });
        expect(badTime.status).toBe(400);
        expect(badTime.body.message).toMatch(/after start time/i);
    });
});

describe("Owner/admin-managed batches, classrooms, and enrolled membership", () => {
    it("lets course owner and admin create, update, and delete batches with classrooms", async () => {
        const { admin, owner, otherTeacher, studentA, studentB, outsider, algebra } =
            await setupScenario();

        // Owner sees enrolled students for their course only
        const enrolledRes = await classesApi
            .get(`/api/classes/courses/${algebra._id}/students`)
            .set(auth(owner));
        expect(enrolledRes.status).toBe(200);
        expect(enrolledRes.body.students.map((s) => s.email)).toEqual([
            "ann@example.com",
            "ben@example.com",
        ]);

        // Another instructor cannot list enrolled students or create a batch on owner's course
        const otherList = await classesApi
            .get(`/api/classes/courses/${algebra._id}/students`)
            .set(auth(otherTeacher));
        expect(otherList.status).toBe(403);

        const otherCreate = await classesApi
            .post("/api/classes/batches")
            .set(auth(otherTeacher))
            .send({
                courseId: algebra._id.toString(),
                name: "Hijack Batch",
                classroom: "Room 999",
            });
        expect(otherCreate.status).toBe(403);

        // Student cannot create a batch
        const studentCreate = await classesApi
            .post("/api/classes/batches")
            .set(auth(studentA))
            .send({
                courseId: algebra._id.toString(),
                name: "Student Batch",
                classroom: "Room 1",
            });
        expect(studentCreate.status).toBe(403);

        // Rejects adding unenrolled student on batch creation
        const unenrolledCreate = await classesApi
            .post("/api/classes/batches")
            .set(auth(owner))
            .send({
                courseId: algebra._id.toString(),
                name: "Morning A",
                classroom: "Room 204",
                memberIds: [studentA._id.toString(), outsider._id.toString()],
            });
        expect(unenrolledCreate.status).toBe(400);
        expect(unenrolledCreate.body.message).toMatch(/enrolled/i);

        // Owner creates batch with enrolled studentA
        const created = await classesApi
            .post("/api/classes/batches")
            .set(auth(owner))
            .send({
                courseId: algebra._id.toString(),
                name: "Morning A",
                classroom: "Room 204",
                description: "Sun/Tue/Thu morning cohort",
                memberIds: [studentA._id.toString()],
            });
        expect(created.status).toBe(201);
        expect(created.body.batch.classroom).toBe("Room 204");
        expect(created.body.batch.members).toHaveLength(1);
        const batchId = created.body.batch._id;

        // Duplicate batch name in same course returns 409
        const duplicate = await classesApi
            .post("/api/classes/batches")
            .set(auth(owner))
            .send({
                courseId: algebra._id.toString(),
                name: "Morning A",
                classroom: "Room 205",
            });
        expect(duplicate.status).toBe(409);

        // Admin can edit classroom name and add enrolled studentB
        const updated = await classesApi
            .put(`/api/classes/batches/${batchId}`)
            .set(auth(admin))
            .send({
                name: "Morning A",
                classroom: "Hall 3B",
                description: "Moved to larger room",
            });
        expect(updated.status).toBe(200);
        expect(updated.body.batch.classroom).toBe("Hall 3B");

        const added = await classesApi
            .post(`/api/classes/batches/${batchId}/members`)
            .set(auth(admin))
            .send({ studentId: studentB._id.toString() });
        expect(added.status).toBe(200);
        expect(added.body.batch.memberCount).toBe(2);

        // Cannot add unenrolled outsider via members endpoint
        const badAdd = await classesApi
            .post(`/api/classes/batches/${batchId}/members`)
            .set(auth(owner))
            .send({ studentId: outsider._id.toString() });
        expect(badAdd.status).toBe(400);

        // Remove studentB and verify memberCount drops to 1
        const removed = await classesApi
            .delete(`/api/classes/batches/${batchId}/members/${studentB._id}`)
            .set(auth(owner));
        expect(removed.status).toBe(200);
        expect(removed.body.batch.memberCount).toBe(1);

        // Deleting batch cascades to sessions, attendance, and fees
        const sess = await classesApi
            .post(`/api/classes/batches/${batchId}/sessions`)
            .set(auth(owner))
            .send({
                title: "Intro",
                date: "2027-01-10",
                startTime: "09:00",
                endTime: "10:00",
            });
        await classesApi
            .put(`/api/classes/sessions/${sess.body.session._id}/attendance`)
            .set(auth(owner))
            .send({ entries: [{ studentId: studentA._id.toString(), status: "present" }] });
        await classesApi
            .post(`/api/classes/batches/${batchId}/fees`)
            .set(auth(owner))
            .send({
                studentId: studentA._id.toString(),
                month: "2027-01",
                amount: 2000,
                status: "unpaid",
            });

        const delRes = await classesApi.delete(`/api/classes/batches/${batchId}`).set(auth(owner));
        expect(delRes.status).toBe(200);
        expect(await ClassSession.countDocuments({ batch: batchId })).toBe(0);
        expect(await ClassAttendance.countDocuments({ batch: batchId })).toBe(0);
        expect(await ClassFeeRecord.countDocuments({ batch: batchId })).toBe(0);
    });

    it("revokes management rights immediately if an instructor is demoted to student", async () => {
        const { owner, algebra } = await setupScenario();
        await User.findByIdAndUpdate(owner._id, { role: "user" });

        const res = await classesApi
            .post("/api/classes/batches")
            .set(auth(owner))
            .send({
                courseId: algebra._id.toString(),
                name: "Demoted Batch",
                classroom: "Room 101",
            });
        expect(res.status).toBe(403);
    });
});

describe("Schedule, attendance, manual demo fees, reports, and strict student scoping", () => {
    it("enforces scope so students only see their own data and never unrelated students", async () => {
        const { owner, otherTeacher, studentA, studentB, outsider, algebra } =
            await setupScenario();

        // Create batch with studentA and studentB
        const batchRes = await classesApi
            .post("/api/classes/batches")
            .set(auth(owner))
            .send({
                courseId: algebra._id.toString(),
                name: "Evening Batch",
                classroom: "Room 301",
                memberIds: [studentA._id.toString(), studentB._id.toString()],
            });
        const batchId = batchRes.body.batch._id;

        // Create two dated sessions (and one cancelled session)
        const s1 = await classesApi
            .post(`/api/classes/batches/${batchId}/sessions`)
            .set(auth(owner))
            .send({
                title: "Week 1 Review",
                date: "2027-01-12",
                startTime: "18:00",
                endTime: "19:30",
            });
        const s2 = await classesApi
            .post(`/api/classes/batches/${batchId}/sessions`)
            .set(auth(owner))
            .send({
                title: "Week 2 Practice",
                date: "2027-01-19",
                startTime: "18:00",
                endTime: "19:30",
                classroom: "Lab 1",
            });
        await classesApi
            .post(`/api/classes/batches/${batchId}/sessions`)
            .set(auth(owner))
            .send({
                title: "Cancelled Holiday Class",
                date: "2027-01-26",
                startTime: "18:00",
                endTime: "19:30",
                status: "cancelled",
            });
        expect(s1.status).toBe(201);
        expect(s2.status).toBe(201);

        // Mark attendance: studentA present & late, studentB absent & present
        const att1 = await classesApi
            .put(`/api/classes/sessions/${s1.body.session._id}/attendance`)
            .set(auth(owner))
            .send({
                entries: [
                    { studentId: studentA._id.toString(), status: "present", note: "On time" },
                    { studentId: studentB._id.toString(), status: "absent", note: "Sick" },
                ],
            });
        expect(att1.status).toBe(200);

        const att2 = await classesApi
            .put(`/api/classes/sessions/${s2.body.session._id}/attendance`)
            .set(auth(owner))
            .send({
                entries: [
                    { studentId: studentA._id.toString(), status: "late", note: "Traffic" },
                    { studentId: studentB._id.toString(), status: "present" },
                ],
            });
        expect(att2.status).toBe(200);

        // Reject marking attendance for outsider not in batch
        const badAtt = await classesApi
            .put(`/api/classes/sessions/${s1.body.session._id}/attendance`)
            .set(auth(owner))
            .send({ entries: [{ studentId: outsider._id.toString(), status: "present" }] });
        expect(badAtt.status).toBe(400);

        // Add manual demo monthly fee records for studentA and studentB
        const feeA = await classesApi
            .post(`/api/classes/batches/${batchId}/fees`)
            .set(auth(owner))
            .send({
                studentId: studentA._id.toString(),
                month: "2027-01",
                amount: 3000,
                paidAmount: 1500,
                status: "partial",
                dueDate: "2027-01-10",
                note: "Demo partial cash entry",
            });
        expect(feeA.status).toBe(201);
        expect(feeA.body.record.demoOnly).toBe(true);
        expect(feeA.body.record.balance).toBe(1500);

        // Duplicate student + batch + month rejected with 409
        const dupFee = await classesApi
            .post(`/api/classes/batches/${batchId}/fees`)
            .set(auth(owner))
            .send({
                studentId: studentA._id.toString(),
                month: "2027-01",
                amount: 3000,
                status: "unpaid",
            });
        expect(dupFee.status).toBe(409);

        // Inconsistent fee status/paidAmount rejected with 400
        const badFee = await classesApi
            .post(`/api/classes/batches/${batchId}/fees`)
            .set(auth(owner))
            .send({
                studentId: studentB._id.toString(),
                month: "2027-01",
                amount: 3000,
                paidAmount: 500,
                status: "unpaid",
            });
        expect(badFee.status).toBe(400);

        const feeB = await classesApi
            .post(`/api/classes/batches/${batchId}/fees`)
            .set(auth(owner))
            .send({
                studentId: studentB._id.toString(),
                month: "2027-01",
                amount: 3000,
                status: "paid",
                paidDate: "2027-01-05",
                note: "Demo paid entry",
            });
        expect(feeB.status).toBe(201);
        expect(feeB.body.record.paidAmount).toBe(3000);
        expect(feeB.body.record.balance).toBe(0);

        // --- Verify studentA sees ONLY studentA's own data ---
        const ovA = await classesApi.get("/api/classes/overview").set(auth(studentA));
        expect(ovA.status).toBe(200);
        expect(ovA.body.canManage).toBe(false);
        expect(ovA.body.myBatches).toHaveLength(1);
        expect(ovA.body.myBatches[0].members).toBeUndefined(); // No other students' PII

        const batchDetailA = await classesApi
            .get(`/api/classes/batches/${batchId}`)
            .set(auth(studentA));
        expect(batchDetailA.status).toBe(200);
        expect(batchDetailA.body.access).toBe("student");
        expect(batchDetailA.body.batch.members).toBeUndefined();
        expect(batchDetailA.body.sessions[0].attendance.status).toBe("present");
        expect(batchDetailA.body.sessions[1].classroom).toBe("Lab 1");

        const sessAttA = await classesApi
            .get(`/api/classes/sessions/${s1.body.session._id}/attendance`)
            .set(auth(studentA));
        expect(sessAttA.status).toBe(200);
        expect(sessAttA.body.records).toHaveLength(1);
        expect(sessAttA.body.records[0].student.email).toBe("ann@example.com");

        const feesA = await classesApi
            .get("/api/classes/fees?scope=student")
            .set(auth(studentA));
        expect(feesA.status).toBe(200);
        expect(feesA.body.demoOnly).toBe(true);
        expect(feesA.body.records).toHaveLength(1);
        expect(feesA.body.records[0].student.email).toBe("ann@example.com");
        expect(feesA.body.summary.totalBalance).toBe(1500);

        // StudentA cannot peek at studentB's fees or reports
        const peekFees = await classesApi
            .get(`/api/classes/fees?scope=student&studentId=${studentB._id}`)
            .set(auth(studentA));
        expect(peekFees.status).toBe(403);

        const peekReports = await classesApi
            .get(`/api/classes/reports?scope=student&studentId=${studentB._id}`)
            .set(auth(studentA));
        expect(peekReports.status).toBe(403);

        // StudentA report combines progress (2/3 lessons = 67%), attendance (2/2 = 100%, 1 present, 1 late), fees
        const reportsA = await classesApi
            .get("/api/classes/reports?scope=student")
            .set(auth(studentA));
        expect(reportsA.status).toBe(200);
        expect(reportsA.body.reports).toHaveLength(1);
        const rep = reportsA.body.reports[0];
        expect(rep.student.email).toBe("ann@example.com");
        expect(rep.progress).toEqual({ completedLessons: 2, totalLessons: 3, percent: 67 });
        expect(rep.attendance.totalSessions).toBe(2); // cancelled session excluded
        expect(rep.attendance.markedSessions).toBe(2);
        expect(rep.attendance.present).toBe(1);
        expect(rep.attendance.late).toBe(1);
        expect(rep.attendance.absent).toBe(0);
        expect(rep.attendance.rate).toBe(100);
        expect(rep.fees.balanceDue).toBe(1500);

        // Outsider cannot view batch, schedule, attendance, fees, or reports of this batch
        const outBatch = await classesApi
            .get(`/api/classes/batches/${batchId}`)
            .set(auth(outsider));
        expect(outBatch.status).toBe(403);

        const outAtt = await classesApi
            .get(`/api/classes/sessions/${s1.body.session._id}/attendance`)
            .set(auth(outsider));
        expect(outAtt.status).toBe(403);

        // Unrelated instructor cannot view owner's managed fees or reports
        const otherReports = await classesApi
            .get(`/api/classes/reports?scope=manage&batchId=${batchId}`)
            .set(auth(otherTeacher));
        expect(otherReports.status).toBe(403);
    });
});

describe("Guardian access via revocable link to an existing account", () => {
    it("grants read-only ward access by email, hides unrelated students, and immediately blocks on revoke", async () => {
        const { owner, studentA, studentB, guardian, algebra } = await setupScenario();

        // Setup batch, session, attendance, and fee for both studentA and studentB
        const batchRes = await classesApi
            .post("/api/classes/batches")
            .set(auth(owner))
            .send({
                courseId: algebra._id.toString(),
                name: "Weekend Cohort",
                classroom: "Room 105",
                memberIds: [studentA._id.toString(), studentB._id.toString()],
            });
        const batchId = batchRes.body.batch._id;

        const sessRes = await classesApi
            .post(`/api/classes/batches/${batchId}/sessions`)
            .set(auth(owner))
            .send({
                title: "Saturday Drill",
                date: "2027-01-16",
                startTime: "10:00",
                endTime: "11:30",
            });
        const sessionId = sessRes.body.session._id;

        await classesApi
            .put(`/api/classes/sessions/${sessionId}/attendance`)
            .set(auth(owner))
            .send({
                entries: [
                    { studentId: studentA._id.toString(), status: "present" },
                    { studentId: studentB._id.toString(), status: "absent" },
                ],
            });

        const feeResA = await classesApi
            .post(`/api/classes/batches/${batchId}/fees`)
            .set(auth(owner))
            .send({
                studentId: studentA._id.toString(),
                month: "2027-01",
                amount: 2500,
                status: "unpaid",
            });
        await classesApi
            .post(`/api/classes/batches/${batchId}/fees`)
            .set(auth(owner))
            .send({
                studentId: studentB._id.toString(),
                month: "2027-01",
                amount: 2500,
                status: "paid",
            });

        // Before authorization, guardian gets 403 on all ward queries
        const beforeReport = await classesApi
            .get(`/api/classes/reports?scope=guardian&studentId=${studentA._id}`)
            .set(auth(guardian));
        expect(beforeReport.status).toBe(403);

        // Validation: unknown email -> 404; self-link -> 400
        const missingEmail = await classesApi
            .post("/api/classes/guardians")
            .set(auth(studentA))
            .send({ email: "nobody@example.com", label: "Parent" });
        expect(missingEmail.status).toBe(404);

        const selfLink = await classesApi
            .post("/api/classes/guardians")
            .set(auth(studentA))
            .send({ email: "ann@example.com" });
        expect(selfLink.status).toBe(400);

        // StudentA explicitly authorizes guardian using case-varied email
        const granted = await classesApi
            .post("/api/classes/guardians")
            .set(auth(studentA))
            .send({ email: "GINA@example.com", label: "Mother" });
        expect(granted.status).toBe(201);
        expect(granted.body.link.status).toBe("active");
        const linkId = granted.body.link._id;

        // Duplicate active link returns 409
        const dupLink = await classesApi
            .post("/api/classes/guardians")
            .set(auth(studentA))
            .send({ email: "gina@example.com" });
        expect(dupLink.status).toBe(409);

        // Guardian sees studentA in wards list with studentA's batches (no other students' PII)
        const gOverview = await classesApi.get("/api/classes/overview").set(auth(guardian));
        expect(gOverview.status).toBe(200);
        expect(gOverview.body.wards).toHaveLength(1);
        expect(gOverview.body.wards[0].student.email).toBe("ann@example.com");
        expect(gOverview.body.wards[0].batches).toHaveLength(1);
        expect(gOverview.body.wards[0].batches[0].classroom).toBe("Room 105");
        expect(gOverview.body.wards[0].batches[0].members).toBeUndefined();

        // Guardian reads studentA's schedule, attendance, fees, and report
        const gSchedule = await classesApi
            .get(`/api/classes/schedule?scope=guardian&studentId=${studentA._id}`)
            .set(auth(guardian));
        expect(gSchedule.status).toBe(200);
        expect(gSchedule.body.sessions).toHaveLength(1);
        expect(gSchedule.body.sessions[0].attendance.status).toBe("present");

        const gFees = await classesApi
            .get(`/api/classes/fees?scope=guardian&studentId=${studentA._id}`)
            .set(auth(guardian));
        expect(gFees.status).toBe(200);
        expect(gFees.body.records).toHaveLength(1);
        expect(gFees.body.records[0].student.email).toBe("ann@example.com");

        const gReports = await classesApi
            .get(`/api/classes/reports?scope=guardian&studentId=${studentA._id}`)
            .set(auth(guardian));
        expect(gReports.status).toBe(200);
        expect(gReports.body.reports).toHaveLength(1);
        expect(gReports.body.reports[0].student.email).toBe("ann@example.com");
        expect(gReports.body.reports[0].progress.completedLessons).toBe(2);
        expect(gReports.body.reports[0].attendance.rate).toBe(100);

        // Guardian CANNOT view unrelated studentB's data
        const gOther = await classesApi
            .get(`/api/classes/reports?scope=guardian&studentId=${studentB._id}`)
            .set(auth(guardian));
        expect(gOther.status).toBe(403);

        // Guardian CANNOT mutate anything (strictly read-only)
        const gMutateFee = await classesApi
            .put(`/api/classes/fees/${feeResA.body.record._id}`)
            .set(auth(guardian))
            .send({ amount: 0, status: "waived" });
        expect(gMutateFee.status).toBe(403);

        const gMutateAtt = await classesApi
            .put(`/api/classes/sessions/${sessionId}/attendance`)
            .set(auth(guardian))
            .send({ entries: [{ studentId: studentA._id.toString(), status: "absent" }] });
        expect(gMutateAtt.status).toBe(403);

        // Guardian CANNOT revoke studentA's link
        const gRevoke = await classesApi
            .delete(`/api/classes/guardians/${linkId}`)
            .set(auth(guardian));
        expect(gRevoke.status).toBe(403);

        // StudentA revokes guardian link -> guardian access ends immediately
        const revoked = await classesApi
            .delete(`/api/classes/guardians/${linkId}`)
            .set(auth(studentA));
        expect(revoked.status).toBe(200);
        expect(revoked.body.link.status).toBe("revoked");

        const afterRevokeReport = await classesApi
            .get(`/api/classes/reports?scope=guardian&studentId=${studentA._id}`)
            .set(auth(guardian));
        expect(afterRevokeReport.status).toBe(403);

        const afterRevokeSchedule = await classesApi
            .get(`/api/classes/schedule?scope=guardian&studentId=${studentA._id}`)
            .set(auth(guardian));
        expect(afterRevokeSchedule.status).toBe(403);

        const afterRevokeFees = await classesApi
            .get(`/api/classes/fees?scope=guardian&studentId=${studentA._id}`)
            .set(auth(guardian));
        expect(afterRevokeFees.status).toBe(403);

        // StudentA can re-authorize the same guardian later
        const reGranted = await classesApi
            .post("/api/classes/guardians")
            .set(auth(studentA))
            .send({ email: "gina@example.com", label: "Mother" });
        expect(reGranted.status).toBe(201);
        expect(reGranted.body.link.status).toBe("active");
    });

    it("gracefully ignores orphaned batches when a parent course is deleted", async () => {
        const { owner, studentA, algebra } = await setupScenario();
        const batchRes = await classesApi
            .post("/api/classes/batches")
            .set(auth(owner))
            .send({
                courseId: algebra._id.toString(),
                name: "Orphan Test Batch",
                classroom: "Room 9",
                memberIds: [studentA._id.toString()],
            });
        expect(batchRes.status).toBe(201);

        // Simulate course deletion before teach.js cleanup is wired
        await Courses.deleteOne({ _id: algebra._id });

        const ovStudent = await classesApi.get("/api/classes/overview").set(auth(studentA));
        expect(ovStudent.status).toBe(200);
        expect(ovStudent.body.myBatches).toEqual([]);

        const repStudent = await classesApi
            .get("/api/classes/reports?scope=student")
            .set(auth(studentA));
        expect(repStudent.status).toBe(200);
        expect(repStudent.body.reports).toEqual([]);

        const missingBatch = await classesApi
            .get(`/api/classes/batches/${unknownId}`)
            .set(auth(owner));
        expect(missingBatch.status).toBe(404);
    });

    it("supports bulk roster replacement, session/fee updates & deletes, and date-range schedule filtering", async () => {
        const { owner, studentA, studentB, outsider, algebra } = await setupScenario();

        const batchRes = await classesApi
            .post("/api/classes/batches")
            .set(auth(owner))
            .send({
                courseId: algebra._id.toString(),
                name: "Lab Group",
                classroom: "Lab 2",
            });
        const batchId = batchRes.body.batch._id;

        // Bulk roster replace rejects unenrolled outsider
        const badRoster = await classesApi
            .put(`/api/classes/batches/${batchId}/members`)
            .set(auth(owner))
            .send({ studentIds: [studentA._id.toString(), outsider._id.toString()] });
        expect(badRoster.status).toBe(400);

        // Bulk roster replace succeeds for enrolled students
        const okRoster = await classesApi
            .put(`/api/classes/batches/${batchId}/members`)
            .set(auth(owner))
            .send({ studentIds: [studentA._id.toString(), studentB._id.toString()] });
        expect(okRoster.status).toBe(200);
        expect(okRoster.body.batch.memberCount).toBe(2);

        // Create two sessions on different dates
        const s1 = await classesApi
            .post(`/api/classes/batches/${batchId}/sessions`)
            .set(auth(owner))
            .send({
                title: "Jan Session",
                date: "2027-01-10",
                startTime: "09:00",
                endTime: "10:00",
            });
        const s2 = await classesApi
            .post(`/api/classes/batches/${batchId}/sessions`)
            .set(auth(owner))
            .send({
                title: "Feb Session",
                date: "2027-02-10",
                startTime: "09:00",
                endTime: "10:00",
            });

        // Date-range filtering returns only the matching session
        const filtered = await classesApi
            .get("/api/classes/schedule?scope=manage&from=2027-02-01&to=2027-02-28")
            .set(auth(owner));
        expect(filtered.status).toBe(200);
        expect(filtered.body.sessions.map((s) => s.title)).toEqual(["Feb Session"]);

        // Update session status and title
        const updatedSess = await classesApi
            .put(`/api/classes/sessions/${s1.body.session._id}`)
            .set(auth(owner))
            .send({
                title: "Jan Session (Done)",
                date: "2027-01-10",
                startTime: "09:00",
                endTime: "10:30",
                status: "completed",
            });
        expect(updatedSess.status).toBe(200);
        expect(updatedSess.body.session.status).toBe("completed");

        // Mark attendance then delete session -> cascades attendance removal
        await classesApi
            .put(`/api/classes/sessions/${s1.body.session._id}/attendance`)
            .set(auth(owner))
            .send({ entries: [{ studentId: studentA._id.toString(), status: "present" }] });
        const delSess = await classesApi
            .delete(`/api/classes/sessions/${s1.body.session._id}`)
            .set(auth(owner));
        expect(delSess.status).toBe(200);
        expect(await ClassAttendance.countDocuments({ session: s1.body.session._id })).toBe(0);
        expect(await ClassSession.countDocuments({ _id: s2.body.session._id })).toBe(1);

        // Create, update, and delete manual demo fee record
        const fee = await classesApi
            .post(`/api/classes/batches/${batchId}/fees`)
            .set(auth(owner))
            .send({
                studentId: studentA._id.toString(),
                month: "2027-02",
                amount: 4000,
                status: "unpaid",
            });
        expect(fee.status).toBe(201);

        const updatedFee = await classesApi
            .put(`/api/classes/fees/${fee.body.record._id}`)
            .set(auth(owner))
            .send({
                amount: 4000,
                paidAmount: 4000,
                status: "paid",
                paidDate: "2027-02-04",
                note: "Paid in cash (demo)",
            });
        expect(updatedFee.status).toBe(200);
        expect(updatedFee.body.record.balance).toBe(0);

        const delFee = await classesApi
            .delete(`/api/classes/fees/${fee.body.record._id}`)
            .set(auth(owner));
        expect(delFee.status).toBe(200);
        expect(await ClassFeeRecord.countDocuments({ _id: fee.body.record._id })).toBe(0);
    });
});
