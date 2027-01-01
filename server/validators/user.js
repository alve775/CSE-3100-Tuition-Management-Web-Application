import { z } from "zod";
import { roles } from "../models/user.js";
import { idParams, string, text } from "./fields.js";

const maxEmailLength = 254; // the longest address email servers accept
const maxPasswordBytes = 72; // bcrypt ignores everything after this

// Emails are not lowercased here. Older accounts were saved exactly as typed, so
// changing "Rafi@Gmail.com" to "rafi@gmail.com" would stop that user logging in.

export const registerBody = z.object({
    name: text("Name", 100),
    email: text("Email", maxEmailLength).pipe(z.email("Enter a valid email address")),
    password: string("Password")
        .min(8, "Password must be at least 8 characters")
        // Counted in bytes, because letters like "é" or "আ" take more than one.
        .refine((password) => Buffer.byteLength(password, "utf8") <= maxPasswordBytes, {
            error: "Password is too long. Use at most 72 characters, or fewer with emoji or non-English letters",
        }),
});

export const loginBody = z.object({
    // Same rule as <input type="email"> in the browser. It allows a little more than
    // the register rule, so everyone who signed up with our form can still log in.
    email: text("Email", maxEmailLength).pipe(
        z.email({ pattern: z.regexes.html5Email, error: "Enter a valid email address" })
    ),
    // No length rule: older accounts may have a short password.
    password: string("Password").min(1, "Password is required"),
});

export const userIdParams = idParams("account");

export const recoveryBody = loginBody.pick({ password: true });

export const resetBody = registerBody.pick({ password: true }).extend({
    email: loginBody.shape.email,
    code: text("Recovery code", 64).transform((value) => value.replaceAll("-", "").toUpperCase())
        .pipe(z.string().regex(/^[A-F0-9]{32}$/, "Enter your full recovery code")),
});

export const roleBody = z.object({
    role: z.enum(roles, "Role must be user, instructor or admin"),
});

export const verifyBody = z.object({
    // Kept as a string, because a number would lose a zero at the start.
    otp: z
        .string("Enter the 6-digit code from your email")
        .regex(/^[0-9]{6}$/, "Enter the 6-digit code from your email"),
    activationToken: z
        .string("Activation token is missing. Please register again")
        .min(1, "Activation token is missing. Please register again"),
});
