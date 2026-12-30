import express from 'express'
import helmet from 'helmet';
import { isAuth } from '../middlewares/isAuth.js';
import { isTaker, isWatcher, loadCourse, loadLecture } from '../middlewares/courseAccess.js';
import { hasVideoKey } from '../middlewares/videoKey.js';
import {
    enroll,
    getLecture,
    getMyCourses,
    markDone,
    markNotDone,
    sendVideo,
} from '../controllers/learn.js';
import { validate } from '../middlewares/validate.js';
import { courseIdParams, lectureIdParams } from '../validators/course.js';

const router = express.Router()

router.get("/my/courses", isAuth, getMyCourses);
router.post("/course/:id/enroll", isAuth, validate({ params: courseIdParams }), loadCourse, enroll);

const lectureId = validate({ params: lectureIdParams });

router.get("/lecture/:id", isAuth, lectureId, loadLecture, isWatcher, getLecture);

// The only route here without isAuth: the key in the address takes its place.
// By default helmet stops other websites from showing our files, and the frontend counts
// as another website, so allow it here like for the course images in app.js.
router.get(
    "/lecture/:id/video",
    helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }),
    lectureId,
    hasVideoKey,
    loadLecture,
    sendVideo
);

router.put("/lecture/:id/done", isAuth, lectureId, loadLecture, isTaker, markDone);
router.delete("/lecture/:id/done", isAuth, lectureId, loadLecture, isTaker, markNotDone);

export default router;
