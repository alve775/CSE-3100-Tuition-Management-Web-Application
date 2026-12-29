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

    let decodedData;
    try {
        // Throws if the token has expired, was changed or is not a token at all
        decodedData = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return res.status(401).json({
            message: "Your session has expired. Please log in again."
        });
    }

    // Outside the try above on purpose: if the database fails, the token may still be
    // good. TryCatch passes that error on, and the answer is 500.
    const user = await User.findById(decodedData._id);
    if(!user) {
        return res.status(401).json({
            message: "This account no longer exists"
        });
    }

    req.user = user;
    next();
});

// Use this after isAuth, which sets req.user.
// 403 means "we know who you are, but you may not do this".
export const isAdmin = (req, res, next) => {
    if(req.user.role !== "admin") {
        return res.status(403).json({
            message: "You are not an admin"
        });
    }
    next();
};
