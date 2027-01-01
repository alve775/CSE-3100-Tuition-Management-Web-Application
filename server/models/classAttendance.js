import mongoose from "mongoose";

export const attendanceStatuses = ["present", "absent", "late", "excused"];

// Attendance for one student in one dated class session.
const schema = new mongoose.Schema(
    {
        session: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "ClassSession",
            required: true,
        },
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
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        status: {
            type: String,
            enum: attendanceStatuses,
            required: true,
        },
        note: {
            type: String,
            default: "",
            trim: true,
        },
        markedBy: {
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

schema.index({ session: 1, student: 1 }, { unique: true });
schema.index({ batch: 1, student: 1 });

export const ClassAttendance = mongoose.model("ClassAttendance", schema);
