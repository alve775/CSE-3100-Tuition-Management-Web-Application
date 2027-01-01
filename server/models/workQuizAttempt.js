import mongoose from "mongoose";

// One graded attempt of a quiz by an enrolled learner.
const schema = new mongoose.Schema(
    {
        quiz: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "WorkQuiz",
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
        answers: {
            type: [Number],
            required: true,
        },
        score: {
            type: Number,
            required: true,
        },
        total: {
            type: Number,
            required: true,
        },
        submittedAt: {
            type: Date,
            default: Date.now,
        },
    },
    { timestamps: true }
);

schema.index({ quiz: 1, user: 1, submittedAt: -1, _id: -1 });
schema.index({ course: 1, user: 1 });

export const WorkQuizAttempt = mongoose.model("WorkQuizAttempt", schema);
