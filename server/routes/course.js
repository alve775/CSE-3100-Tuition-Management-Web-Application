import express from 'express'
import { getAllCourses, getCourseLectures, getSingleCourse } from '../controllers/course.js';
import { loadCourse } from '../middlewares/courseAccess.js';
import { validate } from '../middlewares/validate.js';
import { courseIdParams } from '../validators/course.js';

const router = express.Router()

router.get("/course/all", getAllCourses);
router.get("/course/:id", validate({ params: courseIdParams }), loadCourse, getSingleCourse);
router.get("/course/:id/lectures", validate({ params: courseIdParams }), loadCourse, getCourseLectures);

export default router;
