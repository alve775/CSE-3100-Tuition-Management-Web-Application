import express from 'express'
import { getAllCourses, getSingleCourse } from '../controllers/course.js';
import { validate } from '../middlewares/validate.js';
import { courseIdParams } from '../validators/course.js';

const router = express.Router()

router.get("/course/all", getAllCourses);
router.get("/course/:id", validate({ params: courseIdParams }), getSingleCourse);

export default router;

 