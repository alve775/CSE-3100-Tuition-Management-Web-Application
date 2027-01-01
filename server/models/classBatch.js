import mongoose from "mongoose";

// A scheduled cohort of enrolled students within a course, assigned to a classroom.
const schema = new mongoose.Schema(
    {
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Courses",
            required: true,
            index: true,
        },
        name: {
            type: String,
            required: true,
            trim: true,
        },
        classroom: {
            type: String,
            required: true,
            trim: true,
        },
        description: {
            type: String,
            default: "",
            trim: true,
        },
        // Students assigned to this batch. Every member must be enrolled in `course`.
        members: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    {
        timestamps: true,
        toJSON: { versionKey: false },
    }
);

// Prevent duplicate batch names inside the same course, and speed up student lookups.
schema.index({ course: 1, name: 1 }, { unique: true });
schema.index({ members: 1 });

export const ClassBatch = mongoose.model("ClassBatch", schema);
