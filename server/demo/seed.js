import { copyFile } from "node:fs/promises";
import { join } from "node:path";
import bcrypt from "bcrypt";
import { User } from "../models/user.js";
import { Courses } from "../models/course.js";
import { Lecture } from "../models/lecture.js";
import { Enrollment } from "../models/enrollment.js";
import { ClassBatch } from "../models/classBatch.js";
import { ClassSession } from "../models/classSession.js";
import { ClassAttendance } from "../models/classAttendance.js";
import { ClassFeeRecord } from "../models/classFeeRecord.js";
import { GuardianLink } from "../models/guardianLink.js";
import { WorkQuiz } from "../models/workQuiz.js";
import { WorkAssignment } from "../models/workAssignment.js";
import { WorkSubmission } from "../models/workSubmission.js";
import { LessonThread } from "../models/lessonThread.js";
import { readDuration } from "../middlewares/videoDuration.js";
import { classDate } from "../controllers/classDate.js";

const books = [
  ["Web Development", "Programming", "Build a working site from a blank page and one line of HTML.", 12, 4500,
    ["What a web page is", "Structure with HTML", "Style with CSS", "Pages that fit a phone", "First steps in JavaScript", "Talking to a server", "Saving data", "Putting it online"]],
  ["Data Structures", "Programming", "Lists, trees and graphs, and when each one helps.", 10, 4000,
    ["Counting the steps", "Arrays and lists", "Stacks and queues", "Hash tables", "Trees", "Heaps", "Graphs"]],
  ["Higher Mathematics", "Maths", "Functions, calculus and proof, taught from first ideas.", 16, 5000,
    ["What a function is", "Limits", "The derivative", "Using derivatives", "The integral", "Vectors", "How to write a proof"]],
  ["Physics", "Science", "Motion, light and energy, with experiments at home.", 14, 5000,
    ["Measuring things", "Motion in a line", "Force", "Energy", "Waves", "Light", "Electric current"]],
  ["Statistics", "Maths", "Learn to interpret numbers and question conclusions.", 8, 0,
    ["Asking a clear question", "Averages", "Spread", "Chance", "Samples", "When a result means something"]],
  ["পদার্থবিজ্ঞান প্রথম পত্র", "Science", "গতি, আলো ও শক্তি।", 14, 3500,
    ["পরিমাপ", "গতি", "বল", "কাজ ও শক্তি", "তরঙ্গ"]],
];

export async function seed() {
  const password = await bcrypt.hash("library-demo", 10);
  const [teacher, student, guardian, peer] = await User.create([
    ["Imran Hossain", "teacher", "instructor"], ["Sadia Rahman", "student", "user"],
    ["Nadia Rahman", "guardian", "user"], ["Arif Khan", "peer", "user"], ["Demo Admin", "admin", "admin"],
  ].map(([name, account, role]) => ({ name, email: account + "@example.test", role, password })));

  const courses = [];
  for (const [i, [title, category, description, duration, price, titles]] of books.entries()) {
    const course = await Courses.create({ title, category, description, duration, price, owner: teacher._id, createdBy: teacher.name });
    courses.push(course);
    const lessons = [];
    for (const [j, name] of titles.entries()) {
      const filename = `${i + 1}-${j + 1}.mp4`;
      const video = "uploads/videos/" + filename;
      const file = join(process.env.TUITION_DEMO_ROOT, video);
      await copyFile(join(import.meta.dirname, "videos", filename), file);
      const lecture = await Lecture.create({
        title: name, course: course._id, description: "Sample clip for trying the reading desk.",
        duration: await readDuration(file), video,
      });
      lessons.push(lecture._id);
    }
    if (i < 3) await Enrollment.create({
      course: course._id, user: student._id, done: i === 1 ? lessons : lessons.slice(0, 1),
      createdAt: new Date(Date.now() - (i + 1) * 86400000),
    });
  }

  const course = courses[0]._id;
  await Enrollment.create({ course, user: peer._id, done: [] });
  const lecture = await Lecture.findOne({ course, title: "Structure with HTML" });
  await LessonThread.create({
    course, lecture: lecture._id, author: peer._id, title: "When should I use a section?",
    body: "Should each paragraph have its own section?",
    replies: [{ author: teacher._id, body: "Group paragraphs that belong under one heading into a section." }],
  });
  await WorkQuiz.create({
    course, createdBy: teacher._id, title: "HTML essentials",
    questions: [
      { prompt: "Which element marks the main heading?", options: ["<h1>", "<title>", "<p>"], correctOption: 0 },
      { prompt: "Which attribute sets a link’s destination?", options: ["src", "href", "alt"], correctOption: 1 },
    ],
  });
  const assignment = await WorkAssignment.create({
    course, createdBy: teacher._id, title: "Build a reading list", maxScore: 10,
    instructions: "Write HTML for a heading and an ordered list of two books. Paste your markup below.",
  });
  await WorkSubmission.create({
    course, user: peer._id, assignment: assignment._id,
    content: "<h1>My reading list</h1>\n<ol><li>Gitanjali</li><li>The Secret Garden</li></ol>",
  });
  await GuardianLink.create({ student: student._id, guardian: guardian._id, label: "Family" });
  const { _id: batch } = await ClassBatch.create({
    course, name: "Morning group", classroom: "Room 204", members: [student._id, peer._id], createdBy: teacher._id,
  });
  const day = offset => classDate(new Date(Date.now() + offset * 86400000));
  for (const offset of [-1, 1, 5]) {
    const session = await ClassSession.create({
      course, batch, date: day(offset), startTime: "09:00", endTime: "10:00", createdBy: teacher._id,
      title: offset < 0 ? "HTML basics" : offset === 1 ? "CSS workshop" : "Responsive layouts",
      status: offset < 0 ? "completed" : "scheduled",
    });
    if (offset < 0) await ClassAttendance.create({
      course, batch, session: session._id, student: student._id, markedBy: teacher._id, status: "present",
    });
  }
  await ClassFeeRecord.create({
    course, batch, student: student._id, month: day(0).slice(0, 7), amount: 1200, status: "waived",
    note: "Sample record only", recordedBy: teacher._id,
  });
}
