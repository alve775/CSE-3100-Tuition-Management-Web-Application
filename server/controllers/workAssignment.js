import TryCatch from "../middlewares/TryCatch.js";
import { Courses } from "../models/course.js";
import { WorkAssignment } from "../models/workAssignment.js";
import { WorkSubmission } from "../models/workSubmission.js";
import { loadUsersMap, publicPerson } from "./workHelpers.js";

export const serializeAssignment = (assignment, { stats = null, mySubmission } = {}) => ({
    _id: assignment.id,
    course: assignment.course.toString(),
    title: assignment.title,
    instructions: assignment.instructions,
    maxScore: assignment.maxScore,
    dueDate: assignment.dueDate,
    createdAt: assignment.createdAt,
    updatedAt: assignment.updatedAt,
    ...(stats ?? {}),
    ...(mySubmission !== undefined ? { mySubmission } : {}),
});

export const serializeSubmission = (submission, usersMap, { includeStudent = false } = {}) => ({
    _id: submission.id,
    assignment: submission.assignment.toString(),
    content: submission.content,
    status: submission.status,
    score: submission.score,
    feedback: submission.feedback,
    submittedAt: submission.submittedAt,
    reviewedAt: submission.reviewedAt,
    reviewer: publicPerson(submission.reviewedBy, usersMap),
    ...(includeStudent ? { student: publicPerson(submission.user, usersMap) } : {}),
});

export const createAssignment = TryCatch(async (req, res) => {
    const { title, instructions, maxScore, dueDate } = req.body;

    const assignment = await WorkAssignment.create({
        course: req.course._id,
        title,
        instructions,
        maxScore,
        dueDate,
        createdBy: req.user._id,
    });

    if (!(await Courses.exists({ _id: req.course._id }))) {
        await WorkAssignment.deleteOne({ _id: assignment._id });
        return res.status(404).json({ message: "No course with this id" });
    }

    res.status(201).json({
        message: "Assignment added",
        assignment: serializeAssignment(assignment, {
            stats: { submissionsCount: 0, reviewedCount: 0 },
        }),
    });
});

export const updateAssignment = TryCatch(async (req, res) => {
    const { title, instructions, maxScore, dueDate } = req.body;

    const assignment = await WorkAssignment.findByIdAndUpdate(
        req.workAssignment._id,
        { title, instructions, maxScore, dueDate },
        { returnDocument: "after", runValidators: true }
    );

    if (!assignment) {
        return res.status(404).json({ message: "No assignment with this id" });
    }

    res.json({
        message: "Assignment saved",
        assignment: serializeAssignment(assignment),
    });
});

export const deleteAssignment = TryCatch(async (req, res) => {
    const id = req.workAssignment._id;

    await WorkSubmission.deleteMany({ assignment: id });
    await WorkAssignment.findByIdAndDelete(id);
    await WorkSubmission.deleteMany({ assignment: id });

    res.json({ message: "Assignment deleted" });
});

export const submitAssignment = TryCatch(async (req, res) => {
    const filter = { assignment: req.workAssignment._id, user: req.user._id };
    const update = {
        $set: {
            course: req.course._id,
            content: req.body.content,
            status: "submitted",
            score: null,
            feedback: "",
            reviewedBy: null,
            reviewedAt: null,
            submittedAt: new Date(),
        },
    };

    let isNew = false;
    try {
        const result = await WorkSubmission.updateOne(filter, update, { upsert: true });
        isNew = result.upsertedCount === 1;
    } catch (error) {
        if (error.code !== 11000) throw error;
        // Another concurrent request created the document first; update it now.
        await WorkSubmission.updateOne(filter, update);
    }

    const submission = await WorkSubmission.findOne(filter);
    if (
        !submission ||
        !(await WorkAssignment.exists({ _id: req.workAssignment._id })) ||
        !(await Courses.exists({ _id: req.course._id }))
    ) {
        await WorkSubmission.deleteOne(filter);
        return res.status(404).json({ message: "No assignment with this id" });
    }

    res.status(isNew ? 201 : 200).json({
        message: isNew ? "Assignment submitted" : "Submission updated",
        submission: serializeSubmission(submission, new Map(), { includeStudent: false }),
    });
});

export const getAssignmentSubmissions = TryCatch(async (req, res) => {
    const submissions = await WorkSubmission.find({ assignment: req.workAssignment._id }).sort({
        submittedAt: -1,
        _id: -1,
    });
    const usersMap = await loadUsersMap(
        submissions.flatMap((submission) => [submission.user, submission.reviewedBy])
    );

    res.json({
        assignment: {
            _id: req.workAssignment.id,
            title: req.workAssignment.title,
            maxScore: req.workAssignment.maxScore,
        },
        submissions: submissions.map((submission) =>
            serializeSubmission(submission, usersMap, { includeStudent: true })
        ),
    });
});

export const reviewSubmission = TryCatch(async (req, res) => {
    const { score, feedback } = req.body;
    const maxScore = req.workAssignment.maxScore;

    if (score !== null && score > maxScore) {
        const message = `Score must be at most ${maxScore}`;
        return res.status(400).json({
            message,
            errors: [{ field: "score", message }],
        });
    }

    const submission = await WorkSubmission.findByIdAndUpdate(
        req.workSubmission._id,
        {
            status: "reviewed",
            score,
            feedback,
            reviewedBy: req.user._id,
            reviewedAt: new Date(),
        },
        { returnDocument: "after", runValidators: true }
    );

    if (!submission) {
        return res.status(404).json({ message: "No submission with this id" });
    }

    const usersMap = await loadUsersMap([submission.user, submission.reviewedBy]);

    res.json({
        message: "Review saved",
        submission: serializeSubmission(submission, usersMap, { includeStudent: true }),
    });
});
