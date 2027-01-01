import mongoose from "mongoose";

export const sessionStatuses = ["scheduled", "completed", "cancelled"];

// A single dated class session belonging to a batch.
const schema = new mongoose.Schema(
    {
        batch: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "ClassBatch",
            required: true,
            index: true,
        },
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Courses",
            required: true,
            index: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        // Stored as canonical YYYY-MM-DD so calendar dates never shift across timezones.
        date: {
            type: String,
            required: true,
        },
        // 24-hour HH:MM strings.
        startTime: {
            type: String,
            required: true,
        },
        endTime: {
            type: String,
            required: true,
        },
        // Optional per-session room override. Empty means "use the batch's classroom".
        classroom: {
            type: String,
            default: "",
            trim: true,
        },
        notes: {
            type: String,
            default: "",
            trim: true,
        },
        status: {
            type: String,
            enum: sessionStatuses,
            default: "scheduled",
        },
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

schema.index({ batch: 1, date: 1, startTime: 1 });
schema.index({ course: 1, date: 1 });

export const ClassSession = mongoose.model("ClassSession", schema);
