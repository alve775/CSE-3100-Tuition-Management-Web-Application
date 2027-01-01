import jwt from "jsonwebtoken";
import { User } from '../models/user.js';
import TryCatch from "./TryCatch.js";

// 401 means "log in (again)": the frontend then deletes its saved token.
// So only send it when the token really is no use any more.
export const isAuth = TryCatch(async(req, res, next) => {
    const token = req.headers.token;
    if(!token) {
        return res.status(401).json({
            message: "Please log in"
        });
    }

    let userId, version;
    try {
        // Throws if the token has expired, was changed or is not a token at all
        ({ _id: userId, version = 0 } = jwt.verify(token, process.env.JWT_SECRET));

        // The key of a video (videoKey.js) is signed with the same secret, but it does not
        // say who somebody is. So it is no login token.
        if(!userId) throw new Error("This token has no user");
    } catch {
        return res.status(401).json({
            message: "Your session has expired. Please log in again."
        });
    }

    // Outside the try above on purpose: if the database fails, the token may still be
    // good. TryCatch passes that error on, and the answer is 500.
    const user = await User.findById(userId);
    if(!user) {
        return res.status(401).json({
            message: "This account no longer exists"
        });
    }

    if (version !== user.sessionVersion) {
        return res.status(401).json({ message: "Your password changed. Please log in again." });
    }
    req.user = user;
    next();
});

// Use these two after isAuth, which sets req.user.
// 403 means "we know who you are, but you may not do this".

// A teacher is an instructor or an admin. This does not say whose course it is: for
// that, use isEditor from courseAccess.js.
export const isTeacher = (req, res, next) => {
    if(req.user.role !== "instructor" && req.user.role !== "admin") {
        return res.status(403).json({
            message: "Only instructors can do this"
        });
    }
    next();
};

export const isAdmin = (req, res, next) => {
    if(req.user.role !== "admin") {
        return res.status(403).json({
            message: "You are not an admin"
        });
    }
    next();
};
