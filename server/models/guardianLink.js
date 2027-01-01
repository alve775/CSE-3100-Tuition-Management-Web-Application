import mongoose from "mongoose";

export const guardianLinkStatuses = ["active", "revoked"];

// Revocable read-only access granted explicitly by a student to an existing account.
const schema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        guardian: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        // Optional relationship label chosen by the student (e.g., "Mother", "Father").
        label: {
            type: String,
            default: "",
            trim: true,
        },
        status: {
            type: String,
            enum: guardianLinkStatuses,
            default: "active",
        },
        revokedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        toJSON: { versionKey: false },
    }
);

// At most one active link between the same student and guardian at a time,
// while preserving revoked link history.
schema.index(
    { student: 1, guardian: 1 },
    { unique: true, partialFilterExpression: { status: "active" } }
);

export const GuardianLink = mongoose.model("GuardianLink", schema);
