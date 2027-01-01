import TryCatch from "../middlewares/TryCatch.js";
import { Courses } from "../models/course.js";
import { Lecture } from "../models/lecture.js";
import { LessonThread, lessonThreadOrder } from "../models/lessonThread.js";
import { canEditCourse, loadUsersMap, publicAuthor } from "./workHelpers.js";

const serializeReply = (reply, usersMap, course, currentUser, canModerate) => ({
    _id: reply.id,
    body: reply.body,
    createdAt: reply.createdAt,
    author: publicAuthor(reply.author, usersMap, course),
    canDelete: canModerate || reply.author.equals(currentUser._id),
});

const serializeThread = (thread, usersMap, course, currentUser, canModerate) => ({
    _id: thread.id,
    lecture: thread.lecture.toString(),
    title: thread.title,
    body: thread.body,
    createdAt: thread.createdAt,
    author: publicAuthor(thread.author, usersMap, course),
    canDelete: canModerate || thread.author.equals(currentUser._id),
    replies: thread.replies.map((reply) =>
        serializeReply(reply, usersMap, course, currentUser, canModerate)
    ),
});

export const getLessonDiscussions = TryCatch(async (req, res) => {
    const threads = await LessonThread.find({ lecture: req.lecture._id }).sort(lessonThreadOrder);
    const authorIds = threads.flatMap((thread) => [
        thread.author,
        ...thread.replies.map((reply) => reply.author),
    ]);
    const usersMap = await loadUsersMap(authorIds);
    const canModerate = canEditCourse(req.user, req.course);

    res.json({
        lecture: {
            _id: req.lecture.id,
            title: req.lecture.title,
            description: req.lecture.description,
            course: req.course.id,
        },
        canModerate,
        threads: threads.map((thread) =>
            serializeThread(thread, usersMap, req.course, req.user, canModerate)
        ),
    });
});

export const createThread = TryCatch(async (req, res) => {
    const { title, body } = req.body;

    const thread = await LessonThread.create({
        course: req.course._id,
        lecture: req.lecture._id,
        author: req.user._id,
        title,
        body,
    });

    if (
        !(await Lecture.exists({ _id: req.lecture._id })) ||
        !(await Courses.exists({ _id: req.course._id }))
    ) {
        await LessonThread.deleteOne({ _id: thread._id });
        return res.status(404).json({ message: "No lesson with this id" });
    }

    const usersMap = new Map([[req.user.id, req.user]]);
    const canModerate = canEditCourse(req.user, req.course);

    res.status(201).json({
        message: "Question posted",
        thread: serializeThread(thread, usersMap, req.course, req.user, canModerate),
    });
});

export const addReply = TryCatch(async (req, res) => {
    const newReply = {
        author: req.user._id,
        body: req.body.body,
        createdAt: new Date(),
    };

    const thread = await LessonThread.findByIdAndUpdate(
        req.lessonThread._id,
        { $push: { replies: newReply } },
        { returnDocument: "after", runValidators: true }
    );

    if (!thread) {
        return res.status(404).json({ message: "No discussion thread with this id" });
    }

    const authorIds = [thread.author, ...thread.replies.map((reply) => reply.author)];
    const usersMap = await loadUsersMap(authorIds);
    const canModerate = canEditCourse(req.user, req.course);
    const savedReply = thread.replies[thread.replies.length - 1];

    res.status(201).json({
        message: "Reply posted",
        reply: serializeReply(savedReply, usersMap, req.course, req.user, canModerate),
        thread: serializeThread(thread, usersMap, req.course, req.user, canModerate),
    });
});

export const deleteThread = TryCatch(async (req, res) => {
    const canDelete =
        canEditCourse(req.user, req.course) || req.lessonThread.author.equals(req.user._id);

    if (!canDelete) {
        return res.status(403).json({ message: "You cannot delete this question" });
    }

    await LessonThread.findByIdAndDelete(req.lessonThread._id);

    res.json({ message: "Question deleted" });
});

export const deleteReply = TryCatch(async (req, res) => {
    const reply = req.lessonThread.replies.id(req.params.replyId);
    if (!reply) {
        return res.status(404).json({ message: "No reply with this id" });
    }

    const canDelete = canEditCourse(req.user, req.course) || reply.author.equals(req.user._id);
    if (!canDelete) {
        return res.status(403).json({ message: "You cannot delete this reply" });
    }

    await LessonThread.findByIdAndUpdate(req.lessonThread._id, {
        $pull: { replies: { _id: reply._id } },
    });

    res.json({ message: "Reply deleted" });
});
