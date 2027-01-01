import mongoose from "mongoose";

const replySchema = new mongoose.Schema({
    author: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    body: {
        type: String,
        required: true,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

// One Q&A thread belonging to a specific lesson.
const schema = new mongoose.Schema(
    {
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Courses",
            required: true,
            index: true,
        },
        lecture: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Lecture",
            required: true,
            index: true,
        },
        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        title: {
            type: String,
            required: true,
        },
        body: {
            type: String,
            required: true,
        },
        replies: {
            type: [replySchema],
            default: [],
        },
    },
    { timestamps: true }
);

schema.index({ lecture: 1, createdAt: -1, _id: -1 });

export const lessonThreadOrder = { createdAt: -1, _id: -1 };

export const LessonThread = mongoose.model("LessonThread", schema);
