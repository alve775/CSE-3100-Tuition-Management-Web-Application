import TryCatch from "../middlewares/TryCatch.js";
import { Courses } from "../models/course.js";
import { Lecture } from "../models/lecture.js";
import { LessonThread } from "../models/lessonThread.js";
import { User } from "../models/user.js";
import { WorkAssignment } from "../models/workAssignment.js";
import { WorkQuiz } from "../models/workQuiz.js";
import { WorkQuizAttempt } from "../models/workQuizAttempt.js";
import { WorkSubmission } from "../models/workSubmission.js";

// Mirrors the rule in middlewares/courseAccess.js without editing shared middleware.
export const canEditCourse = (user, course) => {
    if (!user || !course) return false;
    if (user.role === "admin") return true;
    return user.role === "instructor" && Boolean(course.owner) && user._id.equals(course.owner);
};

export const percentageFor = (score, total) =>
    total > 0 ? Math.round((score / total) * 100) : 0;

// Loads only non-private user fields (`name` and `role`) for a set of user ids.
// Never selects email or password.
export const loadUsersMap = async (ids) => {
    const unique = [...new Set(ids.filter(Boolean).map(String))];
    if (unique.length === 0) return new Map();

    const users = await User.find({ _id: { $in: unique } }).select("name role");
    return new Map(users.map((user) => [user.id, user]));
};

export const publicPerson = (userId, usersMap) => {
    if (!userId) return null;
    const key = String(userId);
    const user = usersMap.get(key);
    return {
        _id: key,
        name: user?.name ?? "Deleted user",
    };
};

export const publicAuthor = (userId, usersMap, course) => {
    const key = String(userId);
    const user = usersMap.get(key);
    return {
        _id: key,
        name: user?.name ?? "Deleted user",
        isTeacher: user ? canEditCourse(user, course) : false,
    };
};

// Route loaders: load the work document and its parent course so courseAccess.js
// middleware (`isEditor`, `isWatcher`, `isTaker`) can run unchanged afterwards.

export const loadQuiz = TryCatch(async (req, res, next) => {
    req.workQuiz = await WorkQuiz.findById(req.params.quizId);
    req.course = req.workQuiz && (await Courses.findById(req.workQuiz.course));

    if (!req.course) {
        return res.status(404).json({ message: "No quiz with this id" });
    }
    next();
});

export const loadAssignment = TryCatch(async (req, res, next) => {
    req.workAssignment = await WorkAssignment.findById(req.params.assignmentId);
    req.course = req.workAssignment && (await Courses.findById(req.workAssignment.course));

    if (!req.course) {
        return res.status(404).json({ message: "No assignment with this id" });
    }
    next();
});

export const loadSubmission = TryCatch(async (req, res, next) => {
    req.workSubmission = await WorkSubmission.findById(req.params.submissionId);
    req.workAssignment =
        req.workSubmission && (await WorkAssignment.findById(req.workSubmission.assignment));
    req.course =
        req.workAssignment &&
        req.workSubmission.course.equals(req.workAssignment.course) &&
        (await Courses.findById(req.workAssignment.course));

    if (!req.course) {
        return res.status(404).json({ message: "No submission with this id" });
    }
    next();
});

export const loadThread = TryCatch(async (req, res, next) => {
    req.lessonThread = await LessonThread.findById(req.params.threadId);
    req.lecture = req.lessonThread && (await Lecture.findById(req.lessonThread.lecture));
    req.course =
        req.lecture &&
        req.lessonThread.course.equals(req.lecture.course) &&
        (await Courses.findById(req.lecture.course));

    if (!req.course) {
        return res.status(404).json({ message: "No discussion thread with this id" });
    }
    next();
});

// Remove dependent records when deleting a course or lesson.
export const deleteCourseWork = async (courseId) => {
    await Promise.all([
        WorkQuizAttempt.deleteMany({ course: courseId }),
        WorkQuiz.deleteMany({ course: courseId }),
        WorkSubmission.deleteMany({ course: courseId }),
        WorkAssignment.deleteMany({ course: courseId }),
        LessonThread.deleteMany({ course: courseId }),
    ]);
};

export const deleteLessonWork = async (lectureId) => {
    await LessonThread.deleteMany({ lecture: lectureId });
};
