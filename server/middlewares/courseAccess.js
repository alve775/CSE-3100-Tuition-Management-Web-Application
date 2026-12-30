import TryCatch from "./TryCatch.js";
import { Courses } from "../models/course.js";
import { Enrollment } from "../models/enrollment.js";
import { Lecture } from "../models/lecture.js";
import { User } from "../models/user.js";
import { deleteUpload } from "./multer.js";

// Who may do what with a course. The only place that knows:
//   editor:  an admin, or the instructor who owns the course
//   taker:   a user who joined the course
//   watcher: a taker or an editor
// Use these in a route after isAuth, because they need req.user.

// The role is checked too, so an owner who is a student again can't edit any more.
const canEdit = (user, course) => {
    if (user.role === "admin") return true;
    return user.role === "instructor" && user._id.equals(course.owner);
};

// The same rule as a database query: all courses that this teacher can edit.
export const editableBy = (teacher) => (teacher.role === "admin" ? {} : { owner: teacher._id });

const findEnrollment = (req) => Enrollment.findOne({ user: req.user._id, course: req.course._id });

// For routes where :id is a course. Sets req.course.
export const loadCourse = TryCatch(async (req, res, next) => {
    req.course = await Courses.findById(req.params.id);

    if (!req.course) {
        return res.status(404).json({
            message: "No course with this id"
        });
    }
    next();
});

// For routes where :id is a lesson. Sets req.lecture and the course it belongs to.
export const loadLecture = TryCatch(async (req, res, next) => {
    req.lecture = await Lecture.findById(req.params.id);
    req.course = req.lecture && await Courses.findById(req.lecture.course);

    if (!req.course) {
        return res.status(404).json({
            message: "No lesson with this id"
        });
    }
    next();
});

// The checks below come after loadCourse or loadLecture.

export const isEditor = (req, res, next) => {
    if (!canEdit(req.user, req.course)) {
        return res.status(403).json({
            message: "This is not your course"
        });
    }
    next();
};

// An admin may have changed the uploader's role while the file was in transit.
// Check again before publishing the file, keeping any previous version intact.
export const checkUploadAccess = TryCatch(async (req, res, next) => {
    if (!req.file) return next();
    let user;
    try {
        user = await User.findById(req.user._id).select("role");
    } catch (error) {
        await deleteUpload(req.file);
        throw error;
    }
    if (user && (req.course ? canEdit(user, req.course) : user.role === "admin" || user.role === "instructor")) {
        return next();
    }
    await deleteUpload(req.file);
    res.status(403).json({ message: "You no longer have permission to upload. Please reload the page." });
});

export const isWatcher = TryCatch(async (req, res, next) => {
    if (!canEdit(req.user, req.course) && !(await findEnrollment(req))) {
        return res.status(403).json({
            message: "Take this course to watch its lessons"
        });
    }
    next();
});

// Also sets req.enrollment
export const isTaker = TryCatch(async (req, res, next) => {
    req.enrollment = await findEnrollment(req);

    if (!req.enrollment) {
        return res.status(403).json({
            message: "You are not taking this course"
        });
    }
    next();
});
