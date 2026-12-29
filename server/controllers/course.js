import TryCatch from "../middlewares/TryCatch.js";
import { Courses } from "../models/course.js";

export const getAllCourses = TryCatch(async (req, res) => {
  const courses = await Courses.find();
  res.json({
    courses,
  });
});

export const getSingleCourse = TryCatch(async (req, res) => {
  const course = await Courses.findById(req.params.id);

  if (!course) {
    return res.status(404).json({
      message: "No course with this id",
    });
  }

  res.json({
    course,
  });
});