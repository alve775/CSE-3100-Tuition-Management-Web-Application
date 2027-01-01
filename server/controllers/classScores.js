import mongoose from "mongoose";
import { WorkQuizAttempt } from "../models/workQuizAttempt.js";
import { WorkAssignment } from "../models/workAssignment.js";
import { WorkSubmission } from "../models/workSubmission.js";

// The caller has already checked who may appear in the report. Keep answers and
// written feedback private, and give each quiz equal weight even with retakes.
export async function classScores(courseIds, studentIds) {
    const ids = values => values.map(value => new mongoose.Types.ObjectId(value));
    const filter = { course: { $in: ids(courseIds) }, user: { $in: ids(studentIds) } };
    const [quizzes, assignments] = await Promise.all([
        WorkQuizAttempt.aggregate([
            { $match: { ...filter, total: { $gt: 0 } } },
            { $group: {
                _id: { course: "$course", student: "$user", quiz: "$quiz" },
                best: { $max: { $divide: ["$score", "$total"] } },
            } },
            { $group: {
                _id: { course: "$_id.course", student: "$_id.student" },
                average: { $avg: "$best" }, count: { $sum: 1 },
            } },
        ]),
        WorkSubmission.aggregate([
            { $match: { ...filter, status: "reviewed", score: { $ne: null } } },
            { $lookup: {
                from: WorkAssignment.collection.name, localField: "assignment",
                foreignField: "_id", as: "task",
            } },
            { $unwind: "$task" },
            { $match: { "task.maxScore": { $gt: 0 }, $expr: { $eq: ["$task.course", "$course"] } } },
            { $group: {
                _id: { course: "$course", student: "$user" },
                average: { $avg: { $divide: ["$score", "$task.maxScore"] } }, count: { $sum: 1 },
            } },
        ]),
    ]);
    const results = new Map();
    for (const [name, rows] of Object.entries({ quizzes, assignments })) {
        for (const { _id, average, count } of rows) {
            const key = `${_id.course}:${_id.student}`;
            const scores = results.get(key) ?? {};
            scores[name] = { count, percent: Math.round(average * 100) };
            results.set(key, scores);
        }
    }
    return results;
}
