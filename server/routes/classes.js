import express from "express";
import {
    addBatchMember,
    authorizeGuardian,
    createBatch,
    createFeeRecord,
    createSession,
    deleteBatch,
    deleteFeeRecord,
    deleteSession,
    getBatch,
    getCourseStudents,
    getFees,
    getGuardians,
    getOverview,
    getReports,
    getSchedule,
    getSessionAttendance,
    removeBatchMember,
    revokeGuardian,
    saveSessionAttendance,
    setBatchMembers,
    updateBatch,
    updateFeeRecord,
    updateSession,
} from "../controllers/classes.js";
import { isAuth } from "../middlewares/isAuth.js";
import { validate } from "../middlewares/validate.js";
import {
    addBatchMemberBody,
    attendanceBody,
    batchDetailQuery,
    batchIdParam,
    batchMemberParams,
    batchMembersBody,
    courseIdParam,
    createBatchBody,
    createFeeBody,
    createGuardianBody,
    feeIdParam,
    feesQuery,
    linkIdParam,
    reportsQuery,
    scheduleQuery,
    sessionBody,
    sessionIdParam,
    updateBatchBody,
    updateFeeBody,
    validateQuery,
} from "../validators/classes.js";

const router = express.Router();

// Overview for logged-in users (role- and scope-aware)
router.get("/classes/overview", isAuth, getOverview);

// Enrolled students for an editable course (owner/admin only)
router.get(
    "/classes/courses/:courseId/students",
    isAuth,
    validate({ params: courseIdParam }),
    getCourseStudents
);

// Batches & classrooms attached to courses
router.post("/classes/batches", isAuth, validate({ body: createBatchBody }), createBatch);
router.get(
    "/classes/batches/:batchId",
    isAuth,
    validate({ params: batchIdParam }),
    validateQuery(batchDetailQuery),
    getBatch
);
router.put(
    "/classes/batches/:batchId",
    isAuth,
    validate({ params: batchIdParam, body: updateBatchBody }),
    updateBatch
);
router.delete(
    "/classes/batches/:batchId",
    isAuth,
    validate({ params: batchIdParam }),
    deleteBatch
);

// Batch membership (strictly from enrolled students)
router.put(
    "/classes/batches/:batchId/members",
    isAuth,
    validate({ params: batchIdParam, body: batchMembersBody }),
    setBatchMembers
);
router.post(
    "/classes/batches/:batchId/members",
    isAuth,
    validate({ params: batchIdParam, body: addBatchMemberBody }),
    addBatchMember
);
router.delete(
    "/classes/batches/:batchId/members/:studentId",
    isAuth,
    validate({ params: batchMemberParams }),
    removeBatchMember
);

// Dated class schedule / calendar
router.get("/classes/schedule", isAuth, validateQuery(scheduleQuery), getSchedule);
router.post(
    "/classes/batches/:batchId/sessions",
    isAuth,
    validate({ params: batchIdParam, body: sessionBody }),
    createSession
);
router.put(
    "/classes/sessions/:sessionId",
    isAuth,
    validate({ params: sessionIdParam, body: sessionBody }),
    updateSession
);
router.delete(
    "/classes/sessions/:sessionId",
    isAuth,
    validate({ params: sessionIdParam }),
    deleteSession
);

// Session attendance
router.get(
    "/classes/sessions/:sessionId/attendance",
    isAuth,
    validate({ params: sessionIdParam }),
    validateQuery(batchDetailQuery),
    getSessionAttendance
);
router.put(
    "/classes/sessions/:sessionId/attendance",
    isAuth,
    validate({ params: sessionIdParam, body: attendanceBody }),
    saveSessionAttendance
);

// Per-student monthly fee record ledger (manual demo entries only)
router.get("/classes/fees", isAuth, validateQuery(feesQuery), getFees);
router.post(
    "/classes/batches/:batchId/fees",
    isAuth,
    validate({ params: batchIdParam, body: createFeeBody }),
    createFeeRecord
);
router.put(
    "/classes/fees/:feeId",
    isAuth,
    validate({ params: feeIdParam, body: updateFeeBody }),
    updateFeeRecord
);
router.delete(
    "/classes/fees/:feeId",
    isAuth,
    validate({ params: feeIdParam }),
    deleteFeeRecord
);

// Student reports (progress + attendance + fee summary)
router.get("/classes/reports", isAuth, validateQuery(reportsQuery), getReports);

// Revocable guardian access (student explicitly authorizes an existing account by email)
router.get("/classes/guardians", isAuth, getGuardians);
router.post(
    "/classes/guardians",
    isAuth,
    validate({ body: createGuardianBody }),
    authorizeGuardian
);
router.delete(
    "/classes/guardians/:linkId",
    isAuth,
    validate({ params: linkIdParam }),
    revokeGuardian
);

export default router;
