import { z } from "zod";

// Building blocks shared by the schemas in this folder.

// A value that must be a string. This is also what stops NoSQL injection:
// an object like {"$ne": null} is not a string, so it never reaches a query.
export const string = (label) =>
    z.string({
        error: (issue) =>
            issue.input == null ? `${label} is required` : `${label} must be text`,
    });

// For a route with :id in its path. A MongoDB id is 24 hexadecimal characters.
export const idParams = (label) =>
    z.object({
        id: z.string().regex(/^[0-9a-fA-F]{24}$/, `Invalid ${label} id`),
    });

// Text with the spaces around it removed. It can't be empty.
export const text = (label, maxLength) =>
    string(label)
        .trim()
        // Browsers send a line break as two characters, but count it as one in the form.
        .overwrite((value) => value.replaceAll("\r\n", "\n"))
        .min(1, `${label} is required`)
        .max(maxLength, `${label} must be at most ${maxLength} characters`);

// Multipart forms send numbers as strings, so "25" has to become 25.
const toNumber = (value) => {
    if (typeof value !== "string") return value;
    if (value.trim() === "") return undefined; // Number("") would be 0
    return Number(value); // "abc" becomes NaN, which z.number() rejects
};

// Pass extra rules with addRules, for example: (n) => n.min(0, "Too low")
export const number = (label, addRules) =>
    z.preprocess(
        toNumber,
        addRules(
            z.number({
                error: (issue) =>
                    issue.input == null ? `${label} is required` : `${label} must be a number`,
            })
        )
    );
