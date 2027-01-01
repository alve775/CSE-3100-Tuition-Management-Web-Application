import express from "express";
import { isAuth, isTeacher } from "../middlewares/isAuth.js";
import { isEditor, isTaker, loadCourse } from "../middlewares/courseAccess.js";
import { validate } from "../middlewares/validate.js";
import {
    getCourseAnalytics,
    getPassport,
    issueCertificate,
    verifyCertificate,
} from "../controllers/records.js";
import { certificateCodeParams, courseIdParams } from "../validators/records.js";

const router = express.Router();

// Reading passport for the signed-in reader
router.get("/passport", isAuth, getPassport);

// Issue (or fetch existing) verifiable opaque certificate for a completed course
router.post(
    "/passport/courses/:id/certificate",
    isAuth,
    validate({ params: courseIdParams }),
    loadCourse,
    isTaker,
    issueCertificate
);

// Public certificate verification by unique opaque ID (exposes no private user data)
router.get(
    "/certificates/:code",
    validate({ params: certificateCodeParams }),
    verifyCertificate
);

// Instructor / admin course analytics derived from real enrollments and lesson completions
router.get(
    "/teach/courses/:id/analytics",
    isAuth,
    isTeacher,
    validate({ params: courseIdParams }),
    loadCourse,
    isEditor,
    getCourseAnalytics
);

export default router;
