import TryCatch from "../middlewares/TryCatch.js";
import { Courses } from "../models/course.js";
import { Lecture } from "../models/lecture.js";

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

// Public, so it sends only what everyone may see. The video is not part of that.
export const getCourseLectures = TryCatch(async (req, res) => {
  const course = await Courses.findById(req.params.id);

  if (!course) {
    return res.status(404).json({
      message: "No course with this id",
    });
  }

  // Oldest first. _id decides between equal dates, so the order never changes.
  const lectures = await Lecture.find({ course: course._id })
    .select("title description")
    .sort({ createdAt: 1, _id: 1 });

  res.json({
    lectures,
  });
});
