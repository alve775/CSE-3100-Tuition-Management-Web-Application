import express from 'express'
import { isAuth, isAdmin } from '../middlewares/isAuth.js';
import { createCourse, addLecture } from '../controllers/admin.js';
import { uploadImage, uploadVideo } from '../middlewares/multer.js';
import { validate } from '../middlewares/validate.js';
import { courseIdParams, courseBody, lectureBody } from '../validators/course.js';

const router = express.Router()

// The order matters. Everything before the upload runs before a file is saved.
// The body is checked after it, because multer is what reads the form fields.
router.post(
    "/course/new",
    isAuth,
    isAdmin,
    uploadImage,
    validate({ body: courseBody }),
    createCourse
);
router.post(
    "/course/:id",
    isAuth,
    isAdmin,
    validate({ params: courseIdParams }),
    uploadVideo,
    validate({ body: lectureBody }),
    addLecture
);

export default router;  