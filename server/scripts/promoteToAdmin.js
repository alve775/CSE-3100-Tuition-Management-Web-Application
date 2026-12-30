import { User } from "../models/user.js";

// The part of makeAdmin.js that changes the database. It has its own file because
// makeAdmin.js loads .env, and the tests must never do that.
export const promoteToAdmin = async (email) => {
    const user = await User.findOneAndUpdate({ email }, { role: "admin" });

    if (!user) {
        return {
            ok: false,
            message: `There is no account with the email ${email}, so nothing was changed. Sign up on the website first, and write the email exactly as you did there.`,
        };
    }

    return { ok: true, message: `${email} is now an admin.` };
};
