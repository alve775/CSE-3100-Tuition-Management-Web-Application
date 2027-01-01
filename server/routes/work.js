import express from "express";
import {
    createAssignment,
    deleteAssignment,
    getAssignmentSubmissions,
    reviewSubmission,
    submitAssignment,
    updateAssignment,
} from "../controllers/workAssignment.js";
import {
    addReply,
    createThread,
    deleteReply,
    deleteThread,
    getLessonDiscussions,
} from "../controllers/workDiscussion.js";
import {
    loadAssignment,
    loadQuiz,
    loadSubmission,
    loadThread,
} from "../controllers/workHelpers.js";
import { getCourseWork } from "../controllers/workOverview.js";
import {
    createQuiz,
    deleteQuiz,
    getQuizAttempts,
    submitQuizAttempt,
    updateQuiz,
} from "../controllers/workQuiz.js";
import {
    isEditor,
    isTaker,
    isWatcher,
    loadCourse,
    loadLecture,
} from "../middlewares/courseAccess.js";
import { isAuth } from "../middlewares/isAuth.js";
import { validate } from "../middlewares/validate.js";
import { courseIdParams, lectureIdParams } from "../validators/course.js";
import {
    assignmentBody,
    assignmentIdParams,
    quizAttemptBody,
    quizBody,
    quizIdParams,
    replyBody,
    replyIdParams,
    reviewBody,
    submissionBody,
    submissionIdParams,
    threadBody,
    threadIdParams,
} from "../validators/work.js";

const router = express.Router();

const courseWatcher = [isAuth, validate({ params: courseIdParams }), loadCourse, isWatcher];
const courseEditor = [isAuth, validate({ params: courseIdParams }), loadCourse, isEditor];

const quizEditor = [isAuth, validate({ params: quizIdParams }), loadQuiz, isEditor];
const quizTaker = [isAuth, validate({ params: quizIdParams }), loadQuiz, isTaker];

const assignmentEditor = [
    isAuth,
    validate({ params: assignmentIdParams }),
    loadAssignment,
    isEditor,
];
const assignmentTaker = [
    isAuth,
    validate({ params: assignmentIdParams }),
    loadAssignment,
    isTaker,
];

const submissionEditor = [
    isAuth,
    validate({ params: submissionIdParams }),
    loadSubmission,
    isEditor,
];

const lectureWatcher = [isAuth, validate({ params: lectureIdParams }), loadLecture, isWatcher];
const threadWatcher = [isAuth, validate({ params: threadIdParams }), loadThread, isWatcher];

// Course work overview (quizzes + assignments)
router.get("/course/:id/work", courseWatcher, getCourseWork);

// Quizzes: instructor/admin authoring + enrolled learner server-side grading
router.post("/course/:id/work/quizzes", courseEditor, validate({ body: quizBody }), createQuiz);
router.put("/work/quizzes/:quizId", quizEditor, validate({ body: quizBody }), updateQuiz);
router.delete("/work/quizzes/:quizId", quizEditor, deleteQuiz);
router.post(
    "/work/quizzes/:quizId/attempts",
    quizTaker,
    validate({ body: quizAttemptBody }),
    submitQuizAttempt
);
router.get("/work/quizzes/:quizId/attempts", quizEditor, getQuizAttempts);

// Assignments: instructor/admin authoring, learner text submissions, teacher review with feedback
router.post(
    "/course/:id/work/assignments",
    courseEditor,
    validate({ body: assignmentBody }),
    createAssignment
);
router.put(
    "/work/assignments/:assignmentId",
    assignmentEditor,
    validate({ body: assignmentBody }),
    updateAssignment
);
router.delete("/work/assignments/:assignmentId", assignmentEditor, deleteAssignment);
router.put(
    "/work/assignments/:assignmentId/submission",
    assignmentTaker,
    validate({ body: submissionBody }),
    submitAssignment
);
router.get("/work/assignments/:assignmentId/submissions", assignmentEditor, getAssignmentSubmissions);
router.put(
    "/work/submissions/:submissionId/review",
    submissionEditor,
    validate({ body: reviewBody }),
    reviewSubmission
);

// Lesson discussion threads (Q&A and replies by watchers only)
router.get("/lecture/:id/discussions", lectureWatcher, getLessonDiscussions);
router.post(
    "/lecture/:id/discussions",
    lectureWatcher,
    validate({ body: threadBody }),
    createThread
);
router.post(
    "/work/discussions/:threadId/replies",
    threadWatcher,
    validate({ body: replyBody }),
    addReply
);
router.delete("/work/discussions/:threadId", threadWatcher, deleteThread);
router.delete(
    "/work/discussions/:threadId/replies/:replyId",
    isAuth,
    validate({ params: replyIdParams }),
    loadThread,
    isWatcher,
    deleteReply
);

export default router;
