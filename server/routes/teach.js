import express from 'express'
import { isAuth, isTeacher } from '../middlewares/isAuth.js';
import { checkUploadAccess, isEditor, loadCourse, loadLecture } from '../middlewares/courseAccess.js';
import {
    addLecture,
    createCourse,
    deleteCourse,
    deleteLecture,
    getTeachCourses,
    updateCourse,
    updateLecture,
} from '../controllers/teach.js';
import { uploadImage, uploadVideo } from '../middlewares/multer.js';
import { validate } from '../middlewares/validate.js';
import { courseIdParams, courseBody, lectureBody, lectureIdParams } from '../validators/course.js';

const router = express.Router()

router.get("/teach/courses", isAuth, isTeacher, getTeachCourses);

// The order matters. Everything before the upload runs before a file is saved, so a
// stranger can never make the server save one.
// The body is checked after it, because multer is what reads the form fields.
router.post(
    "/course/new",
    isAuth,
    isTeacher,
    uploadImage,
    checkUploadAccess,
    validate({ body: courseBody }),
    createCourse
);

const courseEditor = [isAuth, validate({ params: courseIdParams }), loadCourse, isEditor];
const lectureEditor = [isAuth, validate({ params: lectureIdParams }), loadLecture, isEditor];

router.post(
    "/course/:id",
    courseEditor,
    uploadVideo,
    checkUploadAccess,
    validate({ body: lectureBody }),
    addLecture
);
router.put(
    "/course/:id",
    courseEditor,
    uploadImage,
    checkUploadAccess,
    validate({ body: courseBody }),
    updateCourse
);
router.delete("/course/:id", courseEditor, deleteCourse);

router.put(
    "/lecture/:id",
    lectureEditor,
    uploadVideo,
    checkUploadAccess,
    validate({ body: lectureBody }),
    updateLecture
);
router.delete("/lecture/:id", lectureEditor, deleteLecture);

export default router;
