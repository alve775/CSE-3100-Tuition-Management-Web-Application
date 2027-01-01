import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import TryCatch from "../middlewares/TryCatch.js";
import { User } from "../models/user.js";

const digest = (code) => createHash("sha256").update(code).digest("hex");

// A saved, single-use recovery code works even without a mail provider.
export const issueCode = TryCatch(async (req, res) => {
    const user = await User.findById(req.user._id).select("+password");
    if (!user || !await bcrypt.compare(req.body.password, user.password)) {
        return res.status(403).json({ message: "Check your current password." });
    }
    const code = randomBytes(16).toString("hex").toUpperCase();
    const result = await User.updateOne(
        { _id: user._id, password: user.password },
        { $set: { recoveryHash: digest(code) } }
    );
    if (!result.matchedCount) return res.status(409).json({ message: "Please log in again." });
    res.set("Cache-Control", "no-store").json({ code: code.match(/.{4}/g).join("-") });
});

export const resetPassword = TryCatch(async (req, res) => {
    const { email, code, password } = req.body;
    // Consume and rotate credentials together, so concurrent submissions can only win once.
    const result = await User.updateOne(
        { email, recoveryHash: digest(code) },
        { $set: { password: await bcrypt.hash(password, 10) }, $unset: { recoveryHash: 1 }, $inc: { sessionVersion: 1 } }
    );
    if (!result.matchedCount) {
        return res.status(400).json({ message: "Check your email address and recovery code." });
    }
    res.json({ message: "Password changed. Log in and save a new recovery code." });
});
