import mongoose from "mongoose";
import { beforeAll, describe, expect, it } from "vitest";
import { Certificate } from "../models/certificate.js";
import { Courses } from "../models/course.js";
import { Enrollment } from "../models/enrollment.js";
import { Lecture } from "../models/lecture.js";
import { api as recordsApi, createCourse, createLecture, createUser, tokenFor, unknownId } from "./helpers.js";

beforeAll(async () => {
    await Certificate.init();
});

describe("Reading passport (GET /api/passport)", () => {
    it("requires authentication", async () => {
        const res = await recordsApi.get("/api/passport");
        expect(res.status).toBe(401);
    });

    it("derives live completion from current lessons, ignores deleted lesson ticks, and never leaks private fields", async () => {
        const student = await createUser("user", { name: "Nadia Rahman", email: "nadia@private.test" });
        const token = tokenFor(student);

        const finishedCourse = await createCourse({ title: "Linear Algebra", category: "Math" });
        const l1 = await createLecture(finishedCourse, { title: "Vectors" });
        const l2 = await createLecture(finishedCourse, { title: "Matrices" });

        const partialCourse = await createCourse({ title: "Optics", category: "Physics" });
        const p1 = await createLecture(partialCourse, { title: "Reflection" });
        const p2 = await createLecture(partialCourse, { title: "Refraction" });
        const deletedLectureId = new mongoose.Types.ObjectId();

        const emptyCourse = await createCourse({ title: "Draft Course", category: "Other" });

        await Enrollment.create({
            user: student._id,
            course: finishedCourse._id,
            done: [l1._id, l2._id],
            createdAt: new Date("2026-12-01T10:00:00Z"),
        });
        await Enrollment.create({
            user: student._id,
            course: partialCourse._id,
            // Deleted lecture ID in done must not inflate progress or mark course completed
            done: [p1._id, deletedLectureId],
            createdAt: new Date("2026-12-10T10:00:00Z"),
        });
        await Enrollment.create({
            user: student._id,
            course: emptyCourse._id,
            done: [deletedLectureId],
            createdAt: new Date("2026-12-15T10:00:00Z"),
        });

        const res = await recordsApi.get("/api/passport").set("token", token);
        expect(res.status).toBe(200);
        expect(res.body.reader.name).toBe("Nadia Rahman");
        expect(res.body.reader.email).toBeUndefined();
        expect(JSON.stringify(res.body)).not.toContain("nadia@private.test");

        expect(res.body.summary).toEqual({
            enrolledCourses: 3,
            completedCourses: 1,
            inProgressCourses: 1,
            notStartedCourses: 1,
            lessonsCompleted: 3,
            totalLessons: 4,
            certificatesIssued: 0,
            completionRate: 33,
        });

        // Ordered newest enrollment first
        expect(res.body.entries.map((entry) => entry.course.title)).toEqual([
            "Draft Course",
            "Optics",
            "Linear Algebra",
        ]);

        const [emptyEntry, partialEntry, finishedEntry] = res.body.entries;
        expect(emptyEntry).toMatchObject({ lessons: 0, doneCount: 0, percent: 0, completed: false, next: null });
        expect(partialEntry).toMatchObject({
            lessons: 2,
            doneCount: 1,
            percent: 50,
            completed: false,
            next: p2.id,
        });
        expect(finishedEntry).toMatchObject({
            lessons: 2,
            doneCount: 2,
            percent: 100,
            completed: true,
            next: l1.id,
            certificate: null,
        });

        // Adding a new lesson immediately drops finishedCourse back to in-progress
        const l3 = await createLecture(finishedCourse, { title: "Eigenvalues" });
        const afterNewLesson = await recordsApi.get("/api/passport").set("token", token);
        const updated = afterNewLesson.body.entries.find((e) => e.course.title === "Linear Algebra");
        expect(updated).toMatchObject({
            lessons: 3,
            doneCount: 2,
            percent: 67,
            completed: false,
            next: l3.id,
        });
        expect(afterNewLesson.body.summary.completedCourses).toBe(0);
    });

    it("skips enrollments whose courses were deleted", async () => {
        const student = await createUser("user");
        await Enrollment.create({ user: student._id, course: unknownId, done: [] });

        const res = await recordsApi.get("/api/passport").set("token", tokenFor(student));
        expect(res.status).toBe(200);
        expect(res.body.entries).toEqual([]);
        expect(res.body.summary.enrolledCourses).toBe(0);
    });
});

describe("Certificates (POST /api/passport/courses/:id/certificate & GET /api/certificates/:code)", () => {
    it("rejects unauthenticated, invalid course id, non-enrolled, empty course, and incomplete enrollments", async () => {
        const student = await createUser("user", { email: "student@example.com" });
        const token = tokenFor(student);
        const course = await createCourse({ title: "Chemistry" });
        const l1 = await createLecture(course, { title: "Atoms" });
        await createLecture(course, { title: "Bonds" });

        // Unauthenticated
        expect((await recordsApi.post(`/api/passport/courses/${course.id}/certificate`)).status).toBe(401);

        // Invalid MongoDB ObjectId
        expect((await recordsApi.post("/api/passport/courses/not-an-id/certificate").set("token", token)).status).toBe(400);

        // Unknown course
        expect((await recordsApi.post(`/api/passport/courses/${unknownId}/certificate`).set("token", token)).status).toBe(404);

        // Not enrolled
        expect((await recordsApi.post(`/api/passport/courses/${course.id}/certificate`).set("token", token)).status).toBe(403);

        // Enrolled with only 1 of 2 lessons done (plus a stale deleted lecture id)
        await Enrollment.create({
            user: student._id,
            course: course._id,
            done: [l1._id, new mongoose.Types.ObjectId()],
        });
        const incomplete = await recordsApi
            .post(`/api/passport/courses/${course.id}/certificate`)
            .set("token", token);
        expect(incomplete.status).toBe(409);

        // Course with zero lessons cannot issue a certificate
        const emptyCourse = await createCourse({ title: "Empty Course" });
        await Enrollment.create({ user: student._id, course: emptyCourse._id, done: [] });
        const emptyRes = await recordsApi
            .post(`/api/passport/courses/${emptyCourse.id}/certificate`)
            .set("token", token);
        expect(emptyRes.status).toBe(409);
    });

    it("issues a unique opaque ID idempotently and verifies publicly without exposing private data", async () => {
        const student = await createUser("user", { name: "Tariq Hasan", email: "tariq.secret@example.com" });
        const other = await createUser("user", { name: "Mina Roy", email: "mina@example.com" });
        const course = await createCourse({ title: "Calculus", category: "Math", createdBy: "Prof. Karim", duration: 8 });
        const l1 = await createLecture(course, { title: "Limits" });
        const l2 = await createLecture(course, { title: "Derivatives" });

        await Enrollment.create({ user: student._id, course: course._id, done: [l1._id, l2._id] });
        await Enrollment.create({ user: other._id, course: course._id, done: [l1._id, l2._id] });

        const first = await recordsApi
            .post(`/api/passport/courses/${course.id}/certificate`)
            .set("token", tokenFor(student));
        expect(first.status).toBe(201);
        const code = first.body.certificate.code;

        // Opaque format: does not contain MongoDB IDs
        expect(code).toMatch(/^CERT-[A-HJ-NP-Z2-9]{4}(?:-[A-HJ-NP-Z2-9]{4}){3}$/);
        expect(code).not.toContain(student.id);
        expect(code).not.toContain(course.id);

        // Re-requesting is idempotent and keeps the same opaque code & issuedAt
        const second = await recordsApi
            .post(`/api/passport/courses/${course.id}/certificate`)
            .set("token", tokenFor(student));
        expect(second.status).toBe(200);
        expect(second.body.certificate.code).toBe(code);
        expect(second.body.certificate.issuedAt).toBe(first.body.certificate.issuedAt);

        // Different reader gets a distinct opaque ID
        const otherCert = await recordsApi
            .post(`/api/passport/courses/${course.id}/certificate`)
            .set("token", tokenFor(other));
        expect(otherCert.status).toBe(201);
        expect(otherCert.body.certificate.code).not.toBe(code);

        // Public verification works without login and accepts lowercase input
        const verify = await recordsApi.get(`/api/certificates/${code.toLowerCase()}`);
        expect(verify.status).toBe(200);
        expect(verify.body.certificate).toMatchObject({
            code,
            recipientName: "Tariq Hasan",
            courseId: course.id,
            courseTitle: "Calculus",
            courseCategory: "Math",
            instructorName: "Prof. Karim",
            courseDuration: 8,
            lessonCount: 2,
            currentLessonCount: 2,
            allCurrentLessonsCompleted: true,
        });
        expect(verify.body.certificate.email).toBeUndefined();
        expect(verify.body.certificate.user).toBeUndefined();
        expect(verify.body.certificate.userId).toBeUndefined();
        expect(JSON.stringify(verify.body)).not.toContain("tariq.secret@example.com");
        expect(JSON.stringify(verify.body)).not.toContain(student.id);

        // Passport reflects the issued certificate
        const passportRes = await recordsApi.get("/api/passport").set("token", tokenFor(student));
        expect(passportRes.body.summary.certificatesIssued).toBe(1);
        expect(passportRes.body.entries[0].certificate.code).toBe(code);

        // Deleting the course invalidates public verification of orphaned certificates
        await Courses.deleteOne({ _id: course._id });
        const afterDelete = await recordsApi.get(`/api/certificates/${code}`);
        expect(afterDelete.status).toBe(404);
    });

    it("validates public certificate IDs and rejects malformed or unknown codes", async () => {
        const bad = await recordsApi.get("/api/certificates/not-valid!!");
        expect(bad.status).toBe(400);

        const missing = await recordsApi.get("/api/certificates/CERT-AAAA-BBBB-CCCC-DDDD");
        expect(missing.status).toBe(404);
    });
});

describe("Instructor analytics (GET /api/teach/courses/:id/analytics)", () => {
    it("enforces authentication, teacher role, and course ownership", async () => {
        const owner = await createUser("instructor", { email: "owner@example.com" });
        const otherTeacher = await createUser("instructor", { email: "other@example.com" });
        const student = await createUser("user", { email: "student@example.com" });
        const admin = await createUser("admin", { email: "admin@example.com" });
        const course = await createCourse({ owner: owner._id, title: "History" });

        expect((await recordsApi.get(`/api/teach/courses/${course.id}/analytics`)).status).toBe(401);
        expect((await recordsApi.get(`/api/teach/courses/${course.id}/analytics`).set("token", tokenFor(student))).status).toBe(403);
        expect((await recordsApi.get(`/api/teach/courses/${course.id}/analytics`).set("token", tokenFor(otherTeacher))).status).toBe(403);
        expect((await recordsApi.get("/api/teach/courses/bad-id/analytics").set("token", tokenFor(owner))).status).toBe(400);
        expect((await recordsApi.get(`/api/teach/courses/${unknownId}/analytics`).set("token", tokenFor(owner))).status).toBe(404);

        // Owner and admin are authorized
        expect((await recordsApi.get(`/api/teach/courses/${course.id}/analytics`).set("token", tokenFor(owner))).status).toBe(200);
        expect((await recordsApi.get(`/api/teach/courses/${course.id}/analytics`).set("token", tokenFor(admin))).status).toBe(200);
    });

    it("computes real cohort progress, per-lesson completion, drop-off, and omits learner emails/PII", async () => {
        const owner = await createUser("instructor", { email: "teacher@example.com" });
        const s1 = await createUser("user", { name: "Secret Student One", email: "s1@private.test" });
        const s2 = await createUser("user", { name: "Secret Student Two", email: "s2@private.test" });
        const s3 = await createUser("user", { name: "Secret Student Three", email: "s3@private.test" });
        const s4 = await createUser("user", { name: "Secret Student Four", email: "s4@private.test" });

        const course = await createCourse({ owner: owner._id, title: "Algorithms", category: "CS" });
        const l1 = await createLecture(course, { title: "Big O", duration: 600 });
        const l2 = await createLecture(course, { title: "Sorting", duration: 900 });
        const l3 = await createLecture(course, { title: "Graphs", duration: 1200 });
        const deletedLectureId = new mongoose.Types.ObjectId();

        // s1: 3/3 completed (100%)
        await Enrollment.create({
            user: s1._id,
            course: course._id,
            done: [l1._id, l2._id, l3._id],
            createdAt: new Date("2026-11-10T00:00:00Z"),
        });
        // s2: 2/3 completed (67%) + a deleted lecture tick that must be ignored
        await Enrollment.create({
            user: s2._id,
            course: course._id,
            done: [l1._id, l2._id, deletedLectureId],
            createdAt: new Date("2026-11-20T00:00:00Z"),
        });
        // s3: 1/3 completed (33%)
        await Enrollment.create({
            user: s3._id,
            course: course._id,
            done: [l1._id],
            createdAt: new Date("2026-12-05T00:00:00Z"),
        });
        // s4: 0/3 completed (0%)
        await Enrollment.create({
            user: s4._id,
            course: course._id,
            done: [deletedLectureId],
            createdAt: new Date("2026-12-15T00:00:00Z"),
        });

        // Issue a certificate for s1
        const certRes = await recordsApi
            .post(`/api/passport/courses/${course.id}/certificate`)
            .set("token", tokenFor(s1));
        expect(certRes.status).toBe(201);

        const res = await recordsApi
            .get(`/api/teach/courses/${course.id}/analytics`)
            .set("token", tokenFor(owner));

        expect(res.status).toBe(200);
        expect(res.body.summary).toEqual({
            enrolledStudents: 4,
            activeStudents: 3,
            completedStudents: 1,
            inProgressStudents: 2,
            notStartedStudents: 1,
            certificatesIssued: 1,
            completionRate: 25,
            averageProgress: 50,
            totalLessons: 3,
            totalLessonCompletions: 6,
            totalDurationSeconds: 2700,
        });

        expect(res.body.lessons.map(({ position, title, completedCount, completionRate, dropOffCount }) => ({
            position,
            title,
            completedCount,
            completionRate,
            dropOffCount,
        }))).toEqual([
            { position: 1, title: "Big O", completedCount: 3, completionRate: 75, dropOffCount: 0 },
            { position: 2, title: "Sorting", completedCount: 2, completionRate: 50, dropOffCount: 1 },
            { position: 3, title: "Graphs", completedCount: 1, completionRate: 25, dropOffCount: 1 },
        ]);

        expect(res.body.progressDistribution).toEqual([
            { key: "notStarted", label: "Not started", count: 1 },
            { key: "early", label: "1–49%", count: 1 },
            { key: "halfway", label: "50–99%", count: 1 },
            { key: "completed", label: "Completed", count: 1 },
        ]);

        expect(res.body.enrollmentTrend).toEqual([
            { month: "2026-11", count: 2 },
            { month: "2026-12", count: 2 },
        ]);

        // Zero student PII exposed
        const raw = JSON.stringify(res.body);
        expect(raw).not.toContain("s1@private.test");
        expect(raw).not.toContain("Secret Student One");
        expect(raw).not.toContain(s1.id);

        // Removing a lesson immediately updates completion counts live
        await Lecture.deleteOne({ _id: l3._id });
        const afterDelete = await recordsApi
            .get(`/api/teach/courses/${course.id}/analytics`)
            .set("token", tokenFor(owner));
        expect(afterDelete.body.summary.totalLessons).toBe(2);
        expect(afterDelete.body.summary.completedStudents).toBe(2);
        expect(afterDelete.body.summary.completionRate).toBe(50);
    });
});
