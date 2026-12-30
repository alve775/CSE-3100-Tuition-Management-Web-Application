import mongoose from "mongoose";

// One user who takes one course.
const schema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    course: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Courses",
        required: true,
        index: true // counting the students of a course looks them up by course
    },
    // The lessons this user has finished
    done: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Lecture",
        }
    ],
    createdAt: {
        type: Date,
        default: Date.now
    },
});

// MongoDB itself refuses a second one, even if two requests arrive at the same moment.
// Because the user comes first, this also makes "all courses of a user" fast.
schema.index({ user: 1, course: 1 }, { unique: true });

export const Enrollment = mongoose.model("Enrollment", schema);
