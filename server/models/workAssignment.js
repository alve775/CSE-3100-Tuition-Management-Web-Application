import mongoose from "mongoose";

const schema = new mongoose.Schema(
    {
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Courses",
            required: true,
            index: true,
        },
        title: {
            type: String,
            required: true,
        },
        instructions: {
            type: String,
            required: true,
        },
        maxScore: {
            type: Number,
            required: true,
            default: 100,
        },
        dueDate: {
            type: Date,
            default: null,
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    { timestamps: true }
);

export const workAssignmentOrder = { createdAt: 1, _id: 1 };

export const WorkAssignment = mongoose.model("WorkAssignment", schema);
