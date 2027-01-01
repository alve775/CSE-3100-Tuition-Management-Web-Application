import TryCatch from "../middlewares/TryCatch.js";
import { Enrollment } from "../models/enrollment.js";
import { WorkAssignment, workAssignmentOrder } from "../models/workAssignment.js";
import { WorkQuiz, workQuizOrder } from "../models/workQuiz.js";
import { WorkQuizAttempt } from "../models/workQuizAttempt.js";
import { WorkSubmission } from "../models/workSubmission.js";
import { serializeAssignment, serializeSubmission } from "./workAssignment.js";
import { canEditCourse, loadUsersMap, percentageFor } from "./workHelpers.js";
import { serializeQuiz, serializeQuizAttempt } from "./workQuiz.js";

export const getCourseWork = TryCatch(async (req, res) => {
    const courseId = req.course._id;
    const editor = canEditCourse(req.user, req.course);

    const [quizzes, assignments, enrollment] = await Promise.all([
        WorkQuiz.find({ course: courseId }).sort(workQuizOrder),
        WorkAssignment.find({ course: courseId }).sort(workAssignmentOrder),
        Enrollment.findOne({ user: req.user._id, course: courseId }).select("_id"),
    ]);

    const isTaker = Boolean(enrollment);

    // Aggregate quiz & assignment counts for editors in two queries total.
    const quizStatsMap = new Map();
    const assignmentStatsMap = new Map();
    if (editor) {
        const [quizStats, assignmentStats] = await Promise.all([
            WorkQuizAttempt.aggregate([
                { $match: { course: courseId } },
                {
                    $group: {
                        _id: "$quiz",
                        attemptsCount: { $sum: 1 },
                        averageRatio: {
                            $avg: {
                                $cond: [{ $gt: ["$total", 0] }, { $divide: ["$score", "$total"] }, 0],
                            },
                        },
                    },
                },
            ]),
            WorkSubmission.aggregate([
                { $match: { course: courseId } },
                {
                    $group: {
                        _id: "$assignment",
                        submissionsCount: { $sum: 1 },
                        reviewedCount: {
                            $sum: { $cond: [{ $eq: ["$status", "reviewed"] }, 1, 0] },
                        },
                    },
                },
            ]),
        ]);

        for (const item of quizStats) {
            quizStatsMap.set(item._id.toString(), {
                attemptsCount: item.attemptsCount,
                averagePercentage: Math.round(item.averageRatio * 100),
            });
        }
        for (const item of assignmentStats) {
            assignmentStatsMap.set(item._id.toString(), {
                submissionsCount: item.submissionsCount,
                reviewedCount: item.reviewedCount,
            });
        }
    }

    // Load only the logged-in user's own quiz attempts and assignment submissions.
    const myQuizMap = new Map();
    const mySubmissionMap = new Map();
    if (isTaker) {
        const [myAttempts, mySubmissions] = await Promise.all([
            WorkQuizAttempt.find({ course: courseId, user: req.user._id }).sort({
                submittedAt: -1,
                _id: -1,
            }),
            WorkSubmission.find({ course: courseId, user: req.user._id }),
        ]);

        for (const attempt of myAttempts) {
            const key = attempt.quiz.toString();
            const pct = percentageFor(attempt.score, attempt.total);
            const current = myQuizMap.get(key);
            if (!current) {
                myQuizMap.set(key, {
                    myLatestAttempt: serializeQuizAttempt(attempt),
                    myBestScore: attempt.score,
                    myBestPercentage: pct,
                    myAttemptsCount: 1,
                });
            } else {
                current.myAttemptsCount += 1;
                if (
                    pct > current.myBestPercentage ||
                    (pct === current.myBestPercentage && attempt.score > current.myBestScore)
                ) {
                    current.myBestPercentage = pct;
                    current.myBestScore = attempt.score;
                }
            }
        }

        const reviewersMap = await loadUsersMap(mySubmissions.map((sub) => sub.reviewedBy));
        for (const submission of mySubmissions) {
            mySubmissionMap.set(
                submission.assignment.toString(),
                serializeSubmission(submission, reviewersMap, { includeStudent: false })
            );
        }
    }

    res.json({
        course: {
            _id: req.course.id,
            title: req.course.title,
        },
        canEdit: editor,
        isTaker,
        quizzes: quizzes.map((quiz) =>
            serializeQuiz(quiz, {
                includeAnswers: editor,
                stats: editor
                    ? quizStatsMap.get(quiz.id) ?? { attemptsCount: 0, averagePercentage: null }
                    : null,
                mySummary: isTaker
                    ? myQuizMap.get(quiz.id) ?? {
                          myLatestAttempt: null,
                          myBestScore: null,
                          myBestPercentage: null,
                          myAttemptsCount: 0,
                      }
                    : null,
            })
        ),
        assignments: assignments.map((assignment) =>
            serializeAssignment(assignment, {
                stats: editor
                    ? assignmentStatsMap.get(assignment.id) ?? {
                          submissionsCount: 0,
                          reviewedCount: 0,
                      }
                    : null,
                mySubmission: isTaker ? mySubmissionMap.get(assignment.id) ?? null : undefined,
            })
        ),
    });
});
