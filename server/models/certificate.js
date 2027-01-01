import crypto from "crypto";
import mongoose from "mongoose";

// Unambiguous characters (no 0/O/1/I) so opaque certificate IDs are easy to read in print
// and type into the public verification form. 16 chars from 32 symbols = 80 bits of entropy.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_GROUPS = 4;
const GROUP_LENGTH = 4;

export const CERTIFICATE_CODE_PREFIX = "CERT";

export const generateCertificateCode = () => {
    const bytes = crypto.randomBytes(CODE_GROUPS * GROUP_LENGTH);
    const groups = [];
    for (let group = 0; group < CODE_GROUPS; group++) {
        let part = "";
        for (let i = 0; i < GROUP_LENGTH; i++) {
            const byte = bytes[group * GROUP_LENGTH + i];
            part += CODE_ALPHABET[byte & 31];
        }
        groups.push(part);
    }
    return `${CERTIFICATE_CODE_PREFIX}-${groups.join("-")}`;
};

// Turns user input into the stored canonical format (e.g. " cert-abcd-... " -> "CERT-ABCD-...").
export const normalizeCertificateCode = (raw) =>
    String(raw ?? "").trim().toUpperCase().replace(/\s+/g, "");

const schema = new mongoose.Schema({
    code: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    course: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Courses",
        required: true,
        index: true,
    },
    // Snapshot of the course lesson count at the moment the certificate was first earned.
    lessonCount: {
        type: Number,
        required: true,
        min: 1,
    },
    issuedAt: {
        type: Date,
        default: Date.now,
        required: true,
    },
});

// One certificate per reader per course; re-requesting returns the existing verifiable ID.
schema.index({ user: 1, course: 1 }, { unique: true });

export const Certificate = mongoose.model("Certificate", schema);
