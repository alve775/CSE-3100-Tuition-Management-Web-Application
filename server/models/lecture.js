import mongoose from "mongoose";

const schema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  video: {
    type: String,
    required: true,
  },
  // How long the video is, in seconds. Null or missing if nobody knows.
  duration: {
    type: Number,
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Courses",
    required: true,
    index: true, // every visit to a course page looks up lectures by course
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// The order of the lessons in a course: oldest first. _id decides between equal dates,
// so the order never changes.
export const lectureOrder = { createdAt: 1, _id: 1 };

export const Lecture = mongoose.model("Lecture", schema);
