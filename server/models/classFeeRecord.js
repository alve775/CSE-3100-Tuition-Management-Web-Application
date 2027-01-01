import mongoose from "mongoose";

export const feeStatuses = ["unpaid", "partial", "paid", "waived"];

// Manual demo monthly tuition fee ledger entry for one student in one batch.
// These entries are for offline/manual tracking only — no payment processing or charging.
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
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        // Billing month in canonical YYYY-MM format (e.g. "2027-01").
        month: {
            type: String,
            required: true,
        },
        amount: {
            type: Number,
            required: true,
            min: 0,
        },
        paidAmount: {
            type: Number,
            default: 0,
            min: 0,
        },
        status: {
            type: String,
            enum: feeStatuses,
            default: "unpaid",
        },
        dueDate: {
            type: String,
            default: "",
        },
        paidDate: {
            type: String,
            default: "",
        },
        note: {
            type: String,
            default: "",
            trim: true,
        },
        recordedBy: {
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

// One manual monthly ledger entry per student per batch per month.
schema.index({ batch: 1, student: 1, month: 1 }, { unique: true });

export const ClassFeeRecord = mongoose.model("ClassFeeRecord", schema);
