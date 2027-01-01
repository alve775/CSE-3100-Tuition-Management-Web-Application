import { z } from "zod";
import { number, string, text } from "./fields.js";

const objectId = (label) =>
    z.string().regex(/^[0-9a-fA-F]{24}$/, `Invalid ${label} id`);

export const quizIdParams = z.object({
    quizId: objectId("quiz"),
});

export const assignmentIdParams = z.object({
    assignmentId: objectId("assignment"),
});

export const submissionIdParams = z.object({
    submissionId: objectId("submission"),
});

export const threadIdParams = z.object({
    threadId: objectId("thread"),
});

export const replyIdParams = z.object({
    threadId: objectId("thread"),
    replyId: objectId("reply"),
});

const optionalText = (label, maxLength) =>
    z.preprocess(
        (value) => (value == null ? "" : value),
        string(label)
            .trim()
            .overwrite((value) => value.replaceAll("\r\n", "\n"))
            .max(maxLength, `${label} must be at most ${maxLength} characters`)
    );

const optionalDueDate = z.preprocess(
    (value) => {
        if (value == null || (typeof value === "string" && value.trim() === "")) return null;
        return value;
    },
    z
        .union([
            z.null(),
            z
                .string({ error: "Due date must be a valid date" })
                .trim()
                .refine((val) => !Number.isNaN(Date.parse(val)), "Due date must be a valid date")
                .transform((val) => new Date(val)),
        ])
);

const questionSchema = z
    .object({
        prompt: text("Question", 500),
        options: z
            .array(text("Option", 300), { error: "Options must be a list" })
            .min(2, "Each question must have at least 2 options")
            .max(6, "Each question can have at most 6 options"),
        correctOption: number("Correct answer", (n) =>
            n.int("Correct answer must be a whole number").min(0, "Correct answer is invalid")
        ),
    })
    .superRefine((question, ctx) => {
        if (question.correctOption >= question.options.length) {
            ctx.addIssue({
                code: "custom",
                path: ["correctOption"],
                message: "Correct answer must match one of the options",
            });
        }
    });

export const quizBody = z.object({
    title: text("Title", 200),
    description: optionalText("Description", 2000),
    questions: z
        .array(questionSchema, { error: "Questions must be a list" })
        .min(1, "Add at least one question")
        .max(50, "A quiz can have at most 50 questions"),
});

export const quizAttemptBody = z.object({
    answers: z
        .array(
            z
                .number({ error: "Each answer must be an option number" })
                .int("Each answer must be a whole number")
                .min(0, "Answer choice is invalid"),
            { error: "Answers must be a list" }
        )
        .min(1, "Please answer all questions")
        .max(50, "Too many answers"),
});

export const assignmentBody = z.object({
    title: text("Title", 200),
    instructions: text("Instructions", 10000),
    maxScore: z.preprocess(
        (value) => (value == null || value === "" ? 100 : value),
        number("Max score", (n) =>
            n
                .int("Max score must be a whole number")
                .min(1, "Max score must be at least 1")
                .max(1000, "Max score must be at most 1000")
        )
    ),
    dueDate: optionalDueDate,
});

export const submissionBody = z.object({
    content: text("Submission", 20000),
});

const optionalScore = z.preprocess(
    (value) => {
        if (value == null || (typeof value === "string" && value.trim() === "")) return null;
        if (typeof value === "string") return Number(value);
        return value;
    },
    z.union([
        z.null(),
        z
            .number({ error: "Score must be a number" })
            .min(0, "Score must be 0 or more"),
    ])
);

export const reviewBody = z.object({
    score: optionalScore,
    feedback: text("Feedback", 5000),
});

export const threadBody = z.object({
    title: text("Title", 200),
    body: text("Question", 5000),
});

export const replyBody = z.object({
    body: text("Reply", 3000),
});
