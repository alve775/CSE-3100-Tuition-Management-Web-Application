import mongoose from "mongoose";

const questionSchema = new mongoose.Schema({
    prompt: {
        type: String,
        required: true,
    },
    options: {
        type: [String],
        required: true,
    },
    // Zero-based index into `options`. Never exposed to non-editors.
    correctOption: {
        type: Number,
        required: true,
    },
});

const schema = new mongoose.Schema(
    {
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Courses",
            required: true,
            index: true,
        },
        title: {
            type: String,
            required: true,
        },
        description: {
            type: String,
            default: "",
        },
        questions: {
            type: [questionSchema],
            required: true,
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    { timestamps: true }
);

export const workQuizOrder = { createdAt: 1, _id: 1 };

export const WorkQuiz = mongoose.model("WorkQuiz", schema);
