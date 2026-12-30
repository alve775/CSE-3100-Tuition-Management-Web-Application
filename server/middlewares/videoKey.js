import jwt from "jsonwebtoken";

// <video src="..."> can't send the token header, so a video has no login check. Instead its
// address ends with ?key=..., and only people who may watch the lesson are given a key.
// A key is a JWT like the login token, but for one lesson only and for a short time.

// "audience" says what a token is for, and "subject" says what it is about. Login tokens
// have neither, so they never work as a key.
const optionsFor = (lectureId) => ({ audience: "video", subject: lectureId });

export const createVideoKey = (lectureId) =>
    jwt.sign({}, process.env.JWT_SECRET, { ...optionsFor(lectureId), expiresIn: "6h" });

// For the route of the video itself, where :id is the lesson
export const hasVideoKey = (req, res, next) => {
    try {
        // Throws if the key is missing, changed, too old, or for something else
        jwt.verify(req.query.key, process.env.JWT_SECRET, optionsFor(req.params.id));
    } catch {
        return res.status(403).json({
            message: "This video link has expired. Please reload the page."
        });
    }
    next();
};
