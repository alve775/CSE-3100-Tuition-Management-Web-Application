import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { deleteCourseWork, deleteLessonWork } from "../controllers/workHelpers.js";
import { Enrollment } from "../models/enrollment.js";
import { LessonThread } from "../models/lessonThread.js";
import { User } from "../models/user.js";
import { WorkAssignment } from "../models/workAssignment.js";
import { WorkQuiz } from "../models/workQuiz.js";
import { WorkQuizAttempt } from "../models/workQuizAttempt.js";
import { WorkSubmission } from "../models/workSubmission.js";
import { api as workApi, createCourse, createLecture, createUser, tokenFor, unknownId } from "./helpers.js";

let owner, ownerToken, otherInstructor, otherInstructorToken, admin, adminToken;
let student, studentToken, peer, peerToken, outsider, outsiderToken;
let course, lecture;

const enrollDirectly = (user, targetCourse) =>
    Enrollment.create({ user: user._id, course: targetCourse._id });

const sampleQuiz = {
    title: "Linear Equations Check",
    description: "Solve each equation for x.",
    questions: [
        {
            prompt: "What is x if 2x = 10?",
            options: ["3", "5", "8"],
            correctOption: 1,
        },
        {
            prompt: "What is x if x + 4 = 7?",
            options: ["3", "11"],
            correctOption: 0,
        },
    ],
};

const sampleAssignment = {
    title: "Proof Reflection",
    instructions: "Explain in your own words why subtracting from both sides preserves equality.",
    maxScore: 20,
    dueDate: "2027-02-15",
};

beforeAll(async () => {
    await WorkSubmission.init();
});

beforeEach(async () => {
    owner = await createUser("instructor", { name: "Prof. Ivy", email: "ivy-secret@example.com" });
    otherInstructor = await createUser("instructor", {
        name: "Other Teacher",
        email: "other-teacher@example.com",
    });
    admin = await createUser("admin", { name: "Admin Adam", email: "adam-secret@example.com" });
    student = await createUser("user", { name: "Ann", email: "ann-secret@example.com" });
    peer = await createUser("user", { name: "Bina", email: "bina-secret@example.com" });
    outsider = await createUser("user", { name: "Outsider", email: "outsider-secret@example.com" });

    ownerToken = tokenFor(owner);
    otherInstructorToken = tokenFor(otherInstructor);
    adminToken = tokenFor(admin);
    studentToken = tokenFor(student);
    peerToken = tokenFor(peer);
    outsiderToken = tokenFor(outsider);

    course = await createCourse({ owner: owner._id });
    lecture = await createLecture(course);
    await enrollDirectly(student, course);
    await enrollDirectly(peer, course);
});

const assertNoPrivateData = (payload) => {
    const raw = JSON.stringify(payload);
    for (const secret of [
        "ivy-secret@example.com",
        "other-teacher@example.com",
        "adam-secret@example.com",
        "ann-secret@example.com",
        "bina-secret@example.com",
        "outsider-secret@example.com",
        "password",
        "uploads/videos/",
    ]) {
        expect(raw).not.toContain(secret);
    }
};

describe("course work access and overview", () => {
    test("blocks visitors (401), unenrolled users (403), and demoted owners (403)", async () => {
        await workApi.get(`/api/course/${course.id}/work`).expect(401);
        await workApi.get(`/api/course/${course.id}/work`).set("token", outsiderToken).expect(403);
        await workApi
            .get(`/api/course/${course.id}/work`)
            .set("token", otherInstructorToken)
            .expect(403);

        await User.updateOne({ _id: owner._id }, { role: "user" });
        await workApi.get(`/api/course/${course.id}/work`).set("token", ownerToken).expect(403);
    });

    test("handles unknown (404) and malformed (400) course ids", async () => {
        await workApi.get(`/api/course/${unknownId}/work`).set("token", ownerToken).expect(404);
        await workApi.get("/api/course/bad-id/work").set("token", ownerToken).expect(400);
    });

    test("returns answer keys to editors only and never leaks answers or private fields to learners", async () => {
        await workApi
            .post(`/api/course/${course.id}/work/quizzes`)
            .set("token", ownerToken)
            .send(sampleQuiz)
            .expect(201);

        const editorRes = await workApi
            .get(`/api/course/${course.id}/work`)
            .set("token", ownerToken)
            .expect(200);

        expect(editorRes.body.canEdit).toBe(true);
        expect(editorRes.body.isTaker).toBe(false);
        expect(editorRes.body.quizzes[0].questions[0].correctOption).toBe(1);
        assertNoPrivateData(editorRes.body);

        const learnerRes = await workApi
            .get(`/api/course/${course.id}/work`)
            .set("token", studentToken)
            .expect(200);

        expect(learnerRes.body.canEdit).toBe(false);
        expect(learnerRes.body.isTaker).toBe(true);
        expect(JSON.stringify(learnerRes.body)).not.toContain("correctOption");
        expect(learnerRes.body.quizzes[0].questions[0]).toEqual({
            _id: expect.any(String),
            prompt: "What is x if 2x = 10?",
            options: ["3", "5", "8"],
        });
        assertNoPrivateData(learnerRes.body);
    });
});

describe("quizzes authoring and server-side grading", () => {
    test("owner and admin can author, edit, and delete quizzes; others get 403", async () => {
        await workApi
            .post(`/api/course/${course.id}/work/quizzes`)
            .set("token", studentToken)
            .send(sampleQuiz)
            .expect(403);
        await workApi
            .post(`/api/course/${course.id}/work/quizzes`)
            .set("token", otherInstructorToken)
            .send(sampleQuiz)
            .expect(403);

        const created = await workApi
            .post(`/api/course/${course.id}/work/quizzes`)
            .set("token", ownerToken)
            .send(sampleQuiz)
            .expect(201);
        const quizId = created.body.quiz._id;
        expect(created.body.quiz.questions).toHaveLength(2);

        const updated = await workApi
            .put(`/api/work/quizzes/${quizId}`)
            .set("token", adminToken)
            .send({
                ...sampleQuiz,
                title: "Updated Linear Equations",
            })
            .expect(200);
        expect(updated.body.quiz.title).toBe("Updated Linear Equations");

        await workApi
            .delete(`/api/work/quizzes/${quizId}`)
            .set("token", studentToken)
            .expect(403);
        await workApi
            .delete(`/api/work/quizzes/${quizId}`)
            .set("token", ownerToken)
            .expect(200);
        expect(await WorkQuiz.countDocuments()).toBe(0);
    });

    test("validates quiz authoring payloads strictly", async () => {
        const noQuestions = await workApi
            .post(`/api/course/${course.id}/work/quizzes`)
            .set("token", ownerToken)
            .send({ title: "Empty", questions: [] })
            .expect(400);
        expect(noQuestions.body.message).toMatch(/at least one question/i);

        const badIndex = await workApi
            .post(`/api/course/${course.id}/work/quizzes`)
            .set("token", ownerToken)
            .send({
                title: "Bad key",
                questions: [{ prompt: "Q1", options: ["A", "B"], correctOption: 5 }],
            })
            .expect(400);
        expect(badIndex.body.message).toMatch(/match one of the options/i);
    });

    test("grades attempts server-side without exposing answers, isolates learner records, and shows editor summary without private leaks", async () => {
        const { body: created } = await workApi
            .post(`/api/course/${course.id}/work/quizzes`)
            .set("token", ownerToken)
            .send(sampleQuiz)
            .expect(201);
        const quizId = created.quiz._id;

        // Unenrolled owner cannot submit a learner attempt
        await workApi
            .post(`/api/work/quizzes/${quizId}/attempts`)
            .set("token", ownerToken)
            .send({ answers: [1, 0] })
            .expect(403);

        // Wrong answer count or out-of-range option -> 400
        await workApi
            .post(`/api/work/quizzes/${quizId}/attempts`)
            .set("token", studentToken)
            .send({ answers: [1] })
            .expect(400);
        await workApi
            .post(`/api/work/quizzes/${quizId}/attempts`)
            .set("token", studentToken)
            .send({ answers: [1, 9] })
            .expect(400);

        // First attempt: 1 of 2 correct (50%)
        const first = await workApi
            .post(`/api/work/quizzes/${quizId}/attempts`)
            .set("token", studentToken)
            .send({ answers: [1, 1] })
            .expect(201);

        expect(first.body.attempt).toMatchObject({
            score: 1,
            total: 2,
            percentage: 50,
            answers: [1, 1],
        });
        expect(first.body.myBestScore).toBe(1);
        expect(first.body.myAttemptsCount).toBe(1);
        expect(JSON.stringify(first.body)).not.toContain("correctOption");

        // Second attempt: 2 of 2 correct (100%)
        const second = await workApi
            .post(`/api/work/quizzes/${quizId}/attempts`)
            .set("token", studentToken)
            .send({ answers: [1, 0] })
            .expect(201);

        expect(second.body.attempt).toMatchObject({
            score: 2,
            total: 2,
            percentage: 100,
        });
        expect(second.body.myBestScore).toBe(2);
        expect(second.body.myAttemptsCount).toBe(2);

        // Another student does not see Ann's attempts
        const peerWork = await workApi
            .get(`/api/course/${course.id}/work`)
            .set("token", peerToken)
            .expect(200);
        expect(peerWork.body.quizzes[0].myAttemptsCount).toBe(0);
        expect(peerWork.body.quizzes[0].myLatestAttempt).toBeNull();
        expect(JSON.stringify(peerWork.body)).not.toContain("correctOption");

        // Student cannot view all attempts
        await workApi
            .get(`/api/work/quizzes/${quizId}/attempts`)
            .set("token", studentToken)
            .expect(403);

        // Editor views attempts with student names only (no emails/passwords)
        const results = await workApi
            .get(`/api/work/quizzes/${quizId}/attempts`)
            .set("token", ownerToken)
            .expect(200);
        expect(results.body.attempts).toHaveLength(2);
        expect(results.body.attempts[0].student).toEqual({ _id: student.id, name: "Ann" });
        assertNoPrivateData(results.body);

        // Deleting quiz cascades attempts
        await workApi.delete(`/api/work/quizzes/${quizId}`).set("token", ownerToken).expect(200);
        expect(await WorkQuizAttempt.countDocuments()).toBe(0);
    });
});

describe("assignments, text submissions, and teacher reviews", () => {
    test("supports authoring, learner text submission, teacher review with feedback, and resubmission reset", async () => {
        const { body: created } = await workApi
            .post(`/api/course/${course.id}/work/assignments`)
            .set("token", ownerToken)
            .send(sampleAssignment)
            .expect(201);
        const assignmentId = created.assignment._id;
        expect(created.assignment.maxScore).toBe(20);

        // Outsider & unenrolled owner cannot submit
        await workApi
            .put(`/api/work/assignments/${assignmentId}/submission`)
            .set("token", outsiderToken)
            .send({ content: "Not enrolled" })
            .expect(403);
        await workApi
            .put(`/api/work/assignments/${assignmentId}/submission`)
            .set("token", ownerToken)
            .send({ content: "Owner not enrolled" })
            .expect(403);

        // Empty submission rejected
        await workApi
            .put(`/api/work/assignments/${assignmentId}/submission`)
            .set("token", studentToken)
            .send({ content: "   " })
            .expect(400);

        // Enrolled learner submits text (201)
        const firstSub = await workApi
            .put(`/api/work/assignments/${assignmentId}/submission`)
            .set("token", studentToken)
            .send({ content: "Subtracting the same number keeps both sides balanced." })
            .expect(201);
        const submissionId = firstSub.body.submission._id;
        expect(firstSub.body.submission.status).toBe("submitted");

        // Peer cannot see Ann's submission or view submissions list
        const peerWork = await workApi
            .get(`/api/course/${course.id}/work`)
            .set("token", peerToken)
            .expect(200);
        expect(peerWork.body.assignments[0].mySubmission).toBeNull();

        await workApi
            .get(`/api/work/assignments/${assignmentId}/submissions`)
            .set("token", peerToken)
            .expect(403);

        // Teacher views submissions without private user data leaks
        const listRes = await workApi
            .get(`/api/work/assignments/${assignmentId}/submissions`)
            .set("token", ownerToken)
            .expect(200);
        expect(listRes.body.submissions).toHaveLength(1);
        expect(listRes.body.submissions[0].student).toEqual({ _id: student.id, name: "Ann" });
        assertNoPrivateData(listRes.body);

        // Score above maxScore rejected
        const tooHigh = await workApi
            .put(`/api/work/submissions/${submissionId}/review`)
            .set("token", ownerToken)
            .send({ score: 25, feedback: "Great work" })
            .expect(400);
        expect(tooHigh.body.message).toMatch(/at most 20/i);

        // Student cannot review own submission
        await workApi
            .put(`/api/work/submissions/${submissionId}/review`)
            .set("token", studentToken)
            .send({ score: 20, feedback: "Self graded" })
            .expect(403);

        // Teacher submits review with score and feedback
        const reviewed = await workApi
            .put(`/api/work/submissions/${submissionId}/review`)
            .set("token", ownerToken)
            .send({ score: 18, feedback: "Clear explanation. Add a numeric example next time." })
            .expect(200);
        expect(reviewed.body.submission).toMatchObject({
            status: "reviewed",
            score: 18,
            feedback: "Clear explanation. Add a numeric example next time.",
            reviewer: { _id: owner.id, name: "Prof. Ivy" },
        });
        assertNoPrivateData(reviewed.body);

        // Learner sees review in course work overview
        const learnerWork = await workApi
            .get(`/api/course/${course.id}/work`)
            .set("token", studentToken)
            .expect(200);
        expect(learnerWork.body.assignments[0].mySubmission).toMatchObject({
            status: "reviewed",
            score: 18,
            feedback: "Clear explanation. Add a numeric example next time.",
            reviewer: { _id: owner.id, name: "Prof. Ivy" },
        });
        assertNoPrivateData(learnerWork.body);

        // Learner updates submission -> 200 and resets status to submitted for fresh review
        const updatedSub = await workApi
            .put(`/api/work/assignments/${assignmentId}/submission`)
            .set("token", studentToken)
            .send({ content: "Updated proof with example: 5 + 2 = 7, so 5 = 7 - 2." })
            .expect(200);
        expect(updatedSub.body.submission).toMatchObject({
            status: "submitted",
            score: null,
            feedback: "",
            reviewer: null,
        });

        // Deleting assignment deletes its submissions
        await workApi
            .delete(`/api/work/assignments/${assignmentId}`)
            .set("token", ownerToken)
            .expect(200);
        expect(await WorkAssignment.countDocuments()).toBe(0);
        expect(await WorkSubmission.countDocuments()).toBe(0);
    });
});

describe("lesson discussion threads and replies", () => {
    test("restricts Q&A and replies strictly to course watchers", async () => {
        await workApi.get(`/api/lecture/${lecture.id}/discussions`).expect(401);
        await workApi
            .get(`/api/lecture/${lecture.id}/discussions`)
            .set("token", outsiderToken)
            .expect(403);
        await workApi
            .get(`/api/lecture/${lecture.id}/discussions`)
            .set("token", otherInstructorToken)
            .expect(403);

        await workApi
            .post(`/api/lecture/${lecture.id}/discussions`)
            .set("token", outsiderToken)
            .send({ title: "Sneaky question", body: "Should be blocked" })
            .expect(403);
    });

    test("watchers can ask questions, reply, see teacher badges, and only authors or editors can delete", async () => {
        // Student posts question
        const created = await workApi
            .post(`/api/lecture/${lecture.id}/discussions`)
            .set("token", studentToken)
            .send({
                title: "Why isolate x first?",
                body: "Does the order of operations matter when rearranging?",
            })
            .expect(201);
        const threadId = created.body.thread._id;
        expect(created.body.thread.author).toEqual({
            _id: student.id,
            name: "Ann",
            isTeacher: false,
        });
        assertNoPrivateData(created.body);

        // Outsider cannot reply
        await workApi
            .post(`/api/work/discussions/${threadId}/replies`)
            .set("token", outsiderToken)
            .send({ body: "Blocked reply" })
            .expect(403);

        // Course owner replies (marked as isTeacher: true)
        const ownerReply = await workApi
            .post(`/api/work/discussions/${threadId}/replies`)
            .set("token", ownerToken)
            .send({ body: "Undo addition and subtraction before division." })
            .expect(201);
        const ownerReplyId = ownerReply.body.reply._id;
        expect(ownerReply.body.reply.author).toEqual({
            _id: owner.id,
            name: "Prof. Ivy",
            isTeacher: true,
        });

        // Peer replies
        const peerReply = await workApi
            .post(`/api/work/discussions/${threadId}/replies`)
            .set("token", peerToken)
            .send({ body: "That makes sense, thank you!" })
            .expect(201);
        const peerReplyId = peerReply.body.reply._id;

        // Listing discussions returns threads with no private data or video path
        const listRes = await workApi
            .get(`/api/lecture/${lecture.id}/discussions`)
            .set("token", studentToken)
            .expect(200);
        expect(listRes.body.threads).toHaveLength(1);
        expect(listRes.body.threads[0].replies).toHaveLength(2);
        expect(listRes.body.threads[0].canDelete).toBe(true);
        expect(listRes.body.threads[0].replies[0].canDelete).toBe(false);
        assertNoPrivateData(listRes.body);

        // Peer cannot delete Ann's thread or owner's reply
        await workApi
            .delete(`/api/work/discussions/${threadId}`)
            .set("token", peerToken)
            .expect(403);
        await workApi
            .delete(`/api/work/discussions/${threadId}/replies/${ownerReplyId}`)
            .set("token", peerToken)
            .expect(403);

        // Peer can delete own reply
        await workApi
            .delete(`/api/work/discussions/${threadId}/replies/${peerReplyId}`)
            .set("token", peerToken)
            .expect(200);

        // Editor (admin/owner) can moderate and delete student's thread
        await workApi
            .delete(`/api/work/discussions/${threadId}`)
            .set("token", ownerToken)
            .expect(200);
        expect(await LessonThread.countDocuments()).toBe(0);
    });
});

describe("cleanup helpers for course and lesson deletions", () => {
    test("deleteLessonWork removes only threads for that lesson, and deleteCourseWork removes all work for that course", async () => {
        const lecture2 = await createLecture(course, { title: "Lecture 2" });
        const otherCourse = await createCourse({ owner: owner._id, title: "Geometry" });
        const otherLecture = await createLecture(otherCourse);
        await enrollDirectly(student, otherCourse);

        const q1 = await workApi
            .post(`/api/course/${course.id}/work/quizzes`)
            .set("token", ownerToken)
            .send(sampleQuiz)
            .expect(201);
        await workApi
            .post(`/api/work/quizzes/${q1.body.quiz._id}/attempts`)
            .set("token", studentToken)
            .send({ answers: [1, 0] })
            .expect(201);
        const a1 = await workApi
            .post(`/api/course/${course.id}/work/assignments`)
            .set("token", ownerToken)
            .send(sampleAssignment)
            .expect(201);
        await workApi
            .put(`/api/work/assignments/${a1.body.assignment._id}/submission`)
            .set("token", studentToken)
            .send({ content: "My work" })
            .expect(201);
        await workApi
            .post(`/api/lecture/${lecture.id}/discussions`)
            .set("token", studentToken)
            .send({ title: "Q on L1", body: "Body 1" })
            .expect(201);
        await workApi
            .post(`/api/lecture/${lecture2.id}/discussions`)
            .set("token", studentToken)
            .send({ title: "Q on L2", body: "Body 2" })
            .expect(201);

        // Other course data that must survive cleanup
        await workApi
            .post(`/api/course/${otherCourse.id}/work/quizzes`)
            .set("token", ownerToken)
            .send(sampleQuiz)
            .expect(201);
        await workApi
            .post(`/api/lecture/${otherLecture.id}/discussions`)
            .set("token", studentToken)
            .send({ title: "Q on other course", body: "Keep me" })
            .expect(201);

        await deleteLessonWork(lecture._id);
        expect(await LessonThread.countDocuments({ lecture: lecture._id })).toBe(0);
        expect(await LessonThread.countDocuments({ lecture: lecture2._id })).toBe(1);

        await deleteCourseWork(course._id);
        expect(await WorkQuiz.countDocuments({ course: course._id })).toBe(0);
        expect(await WorkQuizAttempt.countDocuments({ course: course._id })).toBe(0);
        expect(await WorkAssignment.countDocuments({ course: course._id })).toBe(0);
        expect(await WorkSubmission.countDocuments({ course: course._id })).toBe(0);
        expect(await LessonThread.countDocuments({ course: course._id })).toBe(0);

        // Other course remains untouched
        expect(await WorkQuiz.countDocuments({ course: otherCourse._id })).toBe(1);
        expect(await LessonThread.countDocuments({ course: otherCourse._id })).toBe(1);
    });
});
