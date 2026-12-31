import TryCatch from "../middlewares/TryCatch.js";
import { Courses, courseOrder } from "../models/course.js";
import { Lecture, lectureOrder } from "../models/lecture.js";

export const getAllCourses = TryCatch(async (req, res) => {
  const courses = await Courses.find().sort(courseOrder);
  res.json({
    courses,
  });
});

export const getSingleCourse = (req, res) => {
  // loadCourse has just read this course from the database
  res.json({
    course: req.course,
  });
};

// Public, so it sends only what everyone may see. The video is not part of that, only its length.
export const getCourseLectures = TryCatch(async (req, res) => {
  const lectures = await Lecture.find({ course: req.course._id })
    .select("title description duration")
    .sort(lectureOrder);

  res.json({
    lectures,
  });
});
