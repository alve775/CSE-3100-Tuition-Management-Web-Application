import TryCatch from "../middlewares/TryCatch.js";
import { editableBy } from "../middlewares/courseAccess.js";
import { deleteStoredFile, deleteUpload, storedPath } from "../middlewares/multer.js";
import { readDuration } from "../middlewares/videoDuration.js";
import { Courses, courseOrder } from "../models/course.js";
import { Enrollment } from "../models/enrollment.js";
import { Lecture } from "../models/lecture.js";
import { Certificate } from "../models/certificate.js";
import { ClassBatch } from "../models/classBatch.js";
import { ClassSession } from "../models/classSession.js";
import { ClassAttendance } from "../models/classAttendance.js";
import { ClassFeeRecord } from "../models/classFeeRecord.js";
import { deleteCourseWork, deleteLessonWork } from "./workHelpers.js";

// Counts the lessons or enrollments of many courses with one query.
// Returns a Map from the id of a course to its number. A course with none is not in it.
const countByCourse = async (Model, courseIds) => {
    const counts = await Model.aggregate([
        { $match: { course: { $in: courseIds } } },
        { $group: { _id: "$course", count: { $sum: 1 } } },
    ]);
    return new Map(counts.map(({ _id, count }) => [_id.toString(), count]));
};

export const getTeachCourses = TryCatch(async(req, res) => {
    const courses = await Courses.find(editableBy(req.user)).select("_id").sort(courseOrder);
    const courseIds = courses.map((course) => course._id);

    const [lessons, students] = await Promise.all([
        countByCourse(Lecture, courseIds),
        countByCourse(Enrollment, courseIds),
    ]);

    res.json({
        courses: courses.map(({ id }) => ({
            course: id,
            lessons: lessons.get(id) ?? 0,
            students: students.get(id) ?? 0,
        })),
    });
});

export const createCourse = TryCatch(async(req, res) => {
    const image = req.file;
    const {title, description, category, createdBy, duration, price} = req.body;
    let course;

    try {
        course = await Courses.create({
            title,
            description,
            category,
            createdBy,
            owner: req.user._id,
            image: storedPath(image),
            duration,
            price
        });
    } catch (error) {
        await deleteUpload(image);
        throw error; // errorHandler.js sends the error response
    }

    res.status(201).json({
        message: "Course added",
        course,
    });
});

// Saves the changes to a course or a lesson. `fileField` is the field that holds the path
// of its file, and `newFile` is req.file. Without a new file, the old one stays.
// Returns the changed document, or null if it doesn't exist any more.
const saveChanges = async (Model, id, changes, fileField, newFile) => {
    let document;

    try {
        // "before" gives us the document as it was just before this change. The one that
        // was loaded at the start of the request can be out of date: a big video takes many
        // minutes, and in that time the file may have been replaced from another tab.
        document = await Model.findByIdAndUpdate(
            id,
            newFile ? { ...changes, [fileField]: storedPath(newFile) } : changes,
            { returnDocument: "before", runValidators: true }
        );
    } catch (error) {
        await deleteUpload(newFile);
        throw error; // errorHandler.js sends the error response
    }

    if (!document) {
        await deleteUpload(newFile);
        return null;
    }

    // From here on the new file is in use, so the old one can go.
    if (newFile) {
        await deleteStoredFile(document[fileField]);
        document.set(fileField, storedPath(newFile));
    }

    // Only for the answer: the database already has these values
    return document.set(changes);
};

export const updateCourse = TryCatch(async(req, res) => {
    const {title, description, category, createdBy, duration, price} = req.body;
    const changes = {title, description, category, createdBy, duration, price};

    const course = await saveChanges(Courses, req.course._id, changes, "image", req.file);

    if(!course) {
        return res.status(404).json({
            message: "No course with this id"
        });
    }

    res.json({
        message: "Course saved",
        course,
    });
});

// Deletes everything that belongs to a course.
const deleteContents = async (courseId) => {
    const related = [
        Enrollment, Certificate, ClassAttendance, ClassSession, ClassFeeRecord, ClassBatch,
    ];
    await Promise.all([
        deleteCourseWork(courseId),
        ...related.map(model => model.deleteMany({ course: courseId })),
    ]);

    // One by one, each lesson together with its video. If the database fails half way, every
    // video that is left still has its lesson, so it goes when the course is deleted again.
    for (const { _id } of await Lecture.find({ course: courseId }).select("_id")) {
        const lecture = await Lecture.findByIdAndDelete(_id);
        await deleteStoredFile(lecture?.video);
    }
};

export const deleteCourse = TryCatch(async(req, res) => {
    const id = req.course._id;

    // The course goes after its contents. If something fails before, it is still there and
    // can be deleted again.
    await deleteContents(id);
    const course = await Courses.findByIdAndDelete(id);
    await deleteStoredFile(course?.image);

    // Somebody may have joined, or added a lesson, while we were deleting. From now on
    // nobody can: enroll and addLecture look once more if the course is still there.
    await deleteContents(id);

    res.json({
        message: "Course deleted",
    });
});

export const addLecture = TryCatch(async(req, res) => {
    const video = req.file;

    if(!video) {
        return res.status(400).json({
            message: "Please upload a video for this lesson"
        });
    }

    const {title, description} = req.body;
    let lecture;

    try {
        lecture = await Lecture.create({
            title,
            description,
            video: storedPath(video),
            duration: await readDuration(video.path),
            course: req.course._id
        });
    } catch (error) {
        await deleteUpload(video);
        throw error; // errorHandler.js sends the error response
    }

    // loadCourse found the course before the upload, and a big video takes many minutes. If
    // the course was deleted in that time, nobody could ever see or delete this lesson.
    // Looking before the lesson is saved would leave a moment in which it can still happen.
    if(!(await Courses.exists({ _id: req.course._id }))) {
        await Lecture.deleteOne({ _id: lecture._id });
        await deleteUpload(video);
        return res.status(404).json({
            message: "No course with this id"
        });
    }

    res.status(201).json({
        message: "Lesson added",
        lecture,
    });
});

export const updateLecture = TryCatch(async(req, res) => {
    const {title, description} = req.body;
    const changes = {title, description};

    // Also when it can't be read. Then null replaces the length of the old video.
    if(req.file) changes.duration = await readDuration(req.file.path);

    const lecture = await saveChanges(Lecture, req.lecture._id, changes, "video", req.file);

    if(!lecture) {
        return res.status(404).json({
            message: "No lesson with this id"
        });
    }

    res.json({
        message: "Lesson saved",
        lecture,
    });
});

export const deleteLecture = TryCatch(async(req, res) => {
    const id = req.lecture._id;

    // First take its tick away from everyone who had finished it. If that fails, the lesson
    // and its video are still there, and the teacher can try again.
    await Enrollment.updateMany({ course: req.course._id }, { $pull: { done: id } });
    await deleteLessonWork(id);
    const lecture = await Lecture.findByIdAndDelete(id);
    await deleteStoredFile(lecture?.video);

    res.json({
        message: "Lesson deleted",
    });
});
