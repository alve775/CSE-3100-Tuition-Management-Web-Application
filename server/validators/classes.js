import { z } from "zod";
import { attendanceStatuses } from "../models/classAttendance.js";
import { feeStatuses } from "../models/classFeeRecord.js";
import { sessionStatuses } from "../models/classSession.js";
import { number, string, text } from "./fields.js";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const dateRegex = /^(\d{4})-(\d{2})-(\d{2})$/;
const monthRegex = /^(\d{4})-(\d{2})$/;
const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const isRealDate = (value) => {
    const match = dateRegex.exec(value);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
        return false;
    }
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
        parsed.getUTCFullYear() === year &&
        parsed.getUTCMonth() === month - 1 &&
        parsed.getUTCDate() === day
    );
};

const isValidMonth = (value) => {
    const match = monthRegex.exec(value);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    return year >= 2000 && year <= 2100 && month >= 1 && month <= 12;
};

export const objectId = (label) =>
    string(label).regex(objectIdRegex, `Invalid ${label} id`);

const optionalText = (label, maxLength) =>
    string(label)
        .nullish()
        .transform((value) => (value == null ? "" : value.trim().replaceAll("\r\n", "\n")))
        .refine((value) => value.length <= maxLength, {
            error: `${label} must be at most ${maxLength} characters`,
        });

const calendarDate = (label) =>
    string(label)
        .trim()
        .refine(isRealDate, { error: `${label} must be a valid date (YYYY-MM-DD)` });

const optionalCalendarDate = (label) =>
    string(label)
        .nullish()
        .transform((value) => (value == null ? "" : value.trim()))
        .refine((value) => value === "" || isRealDate(value), {
            error: `${label} must be a valid date (YYYY-MM-DD)`,
        });

const billingMonth = (label) =>
    string(label)
        .trim()
        .refine(isValidMonth, { error: `${label} must be a valid month (YYYY-MM)` });

const clockTime = (label) =>
    string(label)
        .trim()
        .regex(timeRegex, `${label} must be a valid 24-hour time (HH:MM)`);

// Param schemas
export const courseIdParam = z.object({ courseId: objectId("course") });
export const batchIdParam = z.object({ batchId: objectId("batch") });
export const batchMemberParams = z.object({
    batchId: objectId("batch"),
    studentId: objectId("student"),
});
export const sessionIdParam = z.object({ sessionId: objectId("session") });
export const feeIdParam = z.object({ feeId: objectId("fee record") });
export const linkIdParam = z.object({ linkId: objectId("guardian link") });

// Batch schemas
export const createBatchBody = z.object({
    courseId: objectId("course"),
    name: text("Batch name", 120),
    classroom: text("Classroom", 120),
    description: optionalText("Description", 500),
    memberIds: z
        .array(objectId("student"), { error: "Members must be a list of student ids" })
        .max(500, "A batch can have at most 500 students")
        .optional()
        .default([]),
});

export const updateBatchBody = z.object({
    name: text("Batch name", 120),
    classroom: text("Classroom", 120),
    description: optionalText("Description", 500),
});

export const batchMembersBody = z.object({
    studentIds: z
        .array(objectId("student"), { error: "Student list must be an array of ids" })
        .max(500, "A batch can have at most 500 students"),
});

export const addBatchMemberBody = z.object({
    studentId: objectId("student"),
});

// Session schemas
const validateTimeOrder = (data, ctx) => {
    if (data.endTime <= data.startTime) {
        ctx.addIssue({
            code: "custom",
            path: ["endTime"],
            message: "End time must be after start time",
        });
    }
};

export const sessionBody = z
    .object({
        title: text("Session title", 160),
        date: calendarDate("Date"),
        startTime: clockTime("Start time"),
        endTime: clockTime("End time"),
        classroom: optionalText("Classroom", 120),
        notes: optionalText("Notes", 1000),
        status: z
            .enum(sessionStatuses, "Status must be scheduled, completed or cancelled")
            .optional()
            .default("scheduled"),
    })
    .superRefine(validateTimeOrder);

// Attendance schema
export const attendanceBody = z.object({
    entries: z
        .array(
            z.object({
                studentId: objectId("student"),
                status: z.enum(
                    attendanceStatuses,
                    "Attendance status must be present, absent, late or excused"
                ),
                note: optionalText("Note", 300),
            }),
            { error: "Attendance entries must be a list" }
        )
        .min(1, "Provide at least one attendance entry")
        .max(500, "Too many attendance entries"),
});

// Fee ledger schemas (manual demo entries only)
const validateFeeConsistency = (data, ctx) => {
    if (data.paidAmount > data.amount) {
        ctx.addIssue({
            code: "custom",
            path: ["paidAmount"],
            message: "Paid amount cannot exceed the monthly fee amount",
        });
        return;
    }

    if (data.status === "unpaid" && data.paidAmount > 0) {
        ctx.addIssue({
            code: "custom",
            path: ["paidAmount"],
            message: "Unpaid records must have a paid amount of 0",
        });
    } else if (data.status === "paid" && data.paidAmount !== data.amount) {
        ctx.addIssue({
            code: "custom",
            path: ["paidAmount"],
            message: "Paid records must have paid amount equal to the fee amount",
        });
    } else if (
        data.status === "partial" &&
        (data.paidAmount <= 0 || data.paidAmount >= data.amount)
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["paidAmount"],
            message: "Partial records need a paid amount greater than 0 and less than the fee amount",
        });
    }
};

const roundMoney = (n) => Math.round(n * 100) / 100;

const feeAmount = number("Fee amount", (n) =>
    n.min(0, "Fee amount must be 0 or more").max(10_000_000, "Fee amount is too large")
).transform(roundMoney);

const optionalPaidAmount = z
    .union([
        z.literal(""),
        number("Paid amount", (n) =>
            n.min(0, "Paid amount must be 0 or more").max(10_000_000, "Paid amount is too large")
        ),
    ])
    .nullish()
    .transform((value) => (value == null || value === "" ? undefined : roundMoney(value)));

const normalizeFeeValues = (data) => {
    const status = data.status ?? "unpaid";
    let paidAmount = data.paidAmount;
    if (paidAmount === undefined) {
        paidAmount = status === "paid" ? data.amount : 0;
    }
    return { ...data, status, paidAmount };
};

export const createFeeBody = z
    .object({
        studentId: objectId("student"),
        month: billingMonth("Billing month"),
        amount: feeAmount,
        paidAmount: optionalPaidAmount,
        status: z
            .enum(feeStatuses, "Status must be unpaid, partial, paid or waived")
            .optional()
            .default("unpaid"),
        dueDate: optionalCalendarDate("Due date"),
        paidDate: optionalCalendarDate("Paid date"),
        note: optionalText("Note", 500),
    })
    .transform(normalizeFeeValues)
    .superRefine(validateFeeConsistency);

export const updateFeeBody = z
    .object({
        amount: feeAmount,
        paidAmount: optionalPaidAmount,
        status: z.enum(feeStatuses, "Status must be unpaid, partial, paid or waived"),
        dueDate: optionalCalendarDate("Due date"),
        paidDate: optionalCalendarDate("Paid date"),
        note: optionalText("Note", 500),
    })
    .transform(normalizeFeeValues)
    .superRefine(validateFeeConsistency);

// Guardian link schema
const maxEmailLength = 254;
export const createGuardianBody = z.object({
    email: text("Guardian email", maxEmailLength).pipe(
        z.email({ pattern: z.regexes.html5Email, error: "Enter a valid email address" })
    ),
    label: optionalText("Relationship label", 60),
});

// Query schemas (validated via local validateQuery middleware)
const scopeEnum = z.enum(["manage", "student", "guardian"], "Invalid view scope");

export const batchDetailQuery = z.object({
    studentId: objectId("student").optional(),
});

export const scheduleQuery = z.object({
    scope: scopeEnum.optional(),
    batchId: objectId("batch").optional(),
    studentId: objectId("student").optional(),
    from: calendarDate("From date").optional(),
    to: calendarDate("To date").optional(),
});

export const feesQuery = z.object({
    scope: scopeEnum.optional(),
    batchId: objectId("batch").optional(),
    studentId: objectId("student").optional(),
    month: billingMonth("Billing month").optional(),
});

export const reportsQuery = z.object({
    scope: scopeEnum.optional(),
    batchId: objectId("batch").optional(),
    studentId: objectId("student").optional(),
});

export const validateQuery = (schema) => (req, res, next) => {
    // Express query values can be strings or arrays; reject unexpected shapes cleanly.
    const cleanInput = {};
    for (const [key, value] of Object.entries(req.query ?? {})) {
        if (value !== "" && value !== undefined) {
            cleanInput[key] = value;
        }
    }
    const result = schema.safeParse(cleanInput);
    if (result.success) {
        req.validatedQuery = result.data;
        return next();
    }
    const errors = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
    }));
    return res.status(400).json({
        message: errors[0].message,
        errors,
    });
};
