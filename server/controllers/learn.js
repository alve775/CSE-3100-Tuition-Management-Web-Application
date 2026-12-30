import TryCatch from "../middlewares/TryCatch.js";
import { findStoredFile } from "../middlewares/multer.js";
import { createVideoKey } from "../middlewares/videoKey.js";
import { Courses } from "../models/course.js";
import { Enrollment } from "../models/enrollment.js";
import { Lecture, lectureOrder } from "../models/lecture.js";

// Says for each enrollment how far the student is. It asks the database once for the lessons
// of all these courses together, so a long list of courses is not slower than one.
const createEntries = async (enrollments) => {
    const courseIds = enrollments.map(({ course }) => course);
    const lectures = await Lecture.find({ course: { $in: courseIds } })
        .select("course")
        .sort(lectureOrder);
    const lecturesByCourse = Map.groupBy(lectures, ({ course }) => course.toString());

    return enrollments.map(({ course, done }) => {
        const ids = (lecturesByCourse.get(course.toString()) ?? []).map(({ id }) => id);
        const ticks = new Set(done.map(String));

        return {
            course,
            lessons: ids.length,
            // Starts from the lessons and not from the ticks, so a deleted lesson never counts
            done: ids.filter((id) => ticks.has(id)),
            next: ids.find((id) => !ticks.has(id)) ?? ids[0] ?? null,
        };
    });
};

const createEntry = async (enrollment) => (await createEntries([enrollment]))[0];

export const getMyCourses = TryCatch(async(req, res) => {
    const enrollments = await Enrollment.find({ user: req.user._id }).sort({ createdAt: -1, _id: -1 });

    res.json({
        courses: await createEntries(enrollments),
    });
});

export const enroll = TryCatch(async(req, res) => {
    const ids = { user: req.user._id, course: req.course._id };
    let isNew = false;

    // If the site takes money one day, check here that this user has paid for the course.

    try {
        // An "upsert" looks for the enrollment and adds it if there is none, in one step.
        // $setOnInsert only counts for a new one, so joining twice keeps the ticks.
        const result = await Enrollment.updateOne(
            ids,
            { $setOnInsert: { done: [], createdAt: new Date() } },
            { upsert: true }
        );
        isNew = result.upsertedCount === 1;
    } catch (error) {
        // 11000 means the unique index stopped us: another request, like the second half of
        // a double click, was faster. Then the user takes the course already.
        if(error.code !== 11000) throw error;
    }

    const enrollment = await Enrollment.findOne(ids);

    // The teacher may have deleted the course in this very moment. The enrollment would then
    // stay in My courses for ever.
    if(!enrollment || !(await Courses.exists({ _id: req.course._id }))) {
        await Enrollment.deleteOne(ids);
        return res.status(404).json({
            message: "No course with this id"
        });
    }

    res.status(isNew ? 201 : 200).json({
        message: "This course is now in My courses",
        course: await createEntry(enrollment),
    });
});

export const getLecture = (req, res) => {
    const {_id, title, description, course} = req.lecture;

    res.json({
        // Not the whole lecture: where the file is on our disk is nobody's business
        lecture: {_id, title, description, course},
        video: `api/lecture/${req.lecture.id}/video?key=${createVideoKey(req.lecture.id)}`,
    });
};

// hasVideoKey has checked that this visitor may see it.
export const sendVideo = (req, res, next) => {
    const file = findStoredFile(req.lecture.video);
    if(!file) return next(); // errorHandler.js answers 404

    // Only the browser of this visitor may keep a copy, not a proxy that others use too
    res.set("Cache-Control", "private");

    // Also answers Range requests, which ask for a part of the file. Without them nobody
    // can jump in a video, and Safari plays nothing.
    // It passes a missing file on to errorHandler.js, but not a browser that hangs up:
    // that happens all the time while somebody jumps around, and is no error.
    // "allow", because the project itself may be in a folder whose name starts with a dot.
    res.sendFile(file, { dotfiles: "allow" });
};

// $addToSet and $pull change the list inside the database in one step. So ticking twice
// counts once, and two lessons ticked at the same moment both stay.
const changeTicks = (createChange) => TryCatch(async(req, res) => {
    const enrollment = await Enrollment.findByIdAndUpdate(
        req.enrollment._id,
        createChange(req.lecture._id),
        { returnDocument: "after" }
    );

    // The course was deleted after isTaker had found the enrollment
    if(!enrollment) {
        return res.status(404).json({
            message: "No lesson with this id"
        });
    }

    res.json({
        course: await createEntry(enrollment),
    });
});

export const markDone = changeTicks((lectureId) => ({ $addToSet: { done: lectureId } }));
export const markNotDone = changeTicks((lectureId) => ({ $pull: { done: lectureId } }));
