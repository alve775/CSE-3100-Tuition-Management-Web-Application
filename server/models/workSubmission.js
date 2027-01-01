import mongoose from "mongoose";

// One learner's text submission (and optional teacher review) for one assignment.
const schema = new mongoose.Schema(
    {
        assignment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "WorkAssignment",
            required: true,
            index: true,
        },
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Courses",
            required: true,
            index: true,
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        content: {
            type: String,
            required: true,
        },
        status: {
            type: String,
            enum: ["submitted", "reviewed"],
            default: "submitted",
        },
        score: {
            type: Number,
            default: null,
        },
        feedback: {
            type: String,
            default: "",
        },
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        reviewedAt: {
            type: Date,
            default: null,
        },
        submittedAt: {
            type: Date,
            default: Date.now,
        },
    },
    { timestamps: true }
);

// One active submission per learner per assignment; resubmitting updates it.
schema.index({ assignment: 1, user: 1 }, { unique: true });
schema.index({ course: 1, user: 1 });

export const WorkSubmission = mongoose.model("WorkSubmission", schema);
