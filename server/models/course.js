import mongoose from 'mongoose'

const schema = new mongoose.Schema({
    title: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true
    },
    // Optional: the website draws a cover for every course
    image: {
        type: String
    },
    price: {
        type: Number,
        required: true
    },
    duration: {
        type: Number,
        required: true
    },
    category: {
        type: String,
        required: true
    },
    // The teacher's name as people read it. It is only text: `owner` decides who may edit.
    createdBy: {
        type: String,
        required: true
    },
    // The account that added the course. Courses from before this field have none.
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        index: true // the Teach page looks up courses by owner
    },
    createdAt: {
        type: Date,
        default: Date.now
    },

});

// Oldest first. _id decides between equal dates, so the order never changes: the website
// gives each course a colour by its place in the list.
export const courseOrder = { createdAt: 1, _id: 1 };

export const Courses = mongoose.model("Courses", schema);