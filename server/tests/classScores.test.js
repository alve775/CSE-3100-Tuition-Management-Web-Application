import { expect, test } from "vitest";
import { api, createCourse, createUser, tokenFor } from "./helpers.js";
import { ClassBatch } from "../models/classBatch.js";
import { GuardianLink } from "../models/guardianLink.js";
import { Enrollment } from "../models/enrollment.js";
import { WorkQuizAttempt } from "../models/workQuizAttempt.js";
import { WorkAssignment } from "../models/workAssignment.js";
import { WorkSubmission } from "../models/workSubmission.js";

test("family reports share averages for one learner, without answers or individual feedback", async () => {
    const owner = await createUser("instructor");
    const student = await createUser();
    const guardian = await createUser("user", { email: "family@example.test" });
    const { _id: course } = await createCourse({ owner: owner._id });
    await ClassBatch.create({
        course, members: [student._id, guardian._id], classroom: "101", name: "Group A", createdBy: owner._id,
    });
    const enrollment = { course, user: student._id };
    await Enrollment.create([enrollment, { course, user: guardian._id }]);
    const link = await GuardianLink.create({ student: student._id, guardian: guardian._id });
    const attempt = { ...enrollment, quiz: student._id, answers: [0, 1], total: 2 };
    await WorkQuizAttempt.create([
        { ...attempt, score: 2 }, { ...attempt, score: 0 },
        { ...attempt, quiz: owner._id, score: 1 }, { ...attempt, user: guardian._id, score: 0 },
    ]);
    const assignment = await WorkAssignment.create({
        course, title: "Homework", instructions: "Write a paragraph", maxScore: 10, createdBy: owner._id,
    });
    await WorkSubmission.create({
        ...enrollment, assignment: assignment._id, status: "reviewed", score: 8,
        feedback: "Private feedback", content: "Private submission",
    });
    const report = () => api.get("/api/classes/reports").set("token", tokenFor(guardian))
        .query({ scope: "guardian", studentId: student.id });
    const { body } = await report().expect(200);
    expect(body.reports).toHaveLength(1);
    expect(body.reports[0].scores).toEqual({
        quizzes: { count: 2, percent: 75 }, assignments: { count: 1, percent: 80 },
    });
    expect(JSON.stringify(body)).not.toMatch(/answers|Private feedback|Private submission/);
    await api.delete(`/api/classes/guardians/${link.id}`).set("token", tokenFor(student)).expect(200);
    await report().expect(403);
});
