import fs from "fs";
import path from "path";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import app from "../app.js";
import { Courses } from "../models/course.js";
import { Lecture } from "../models/lecture.js";
import { User } from "../models/user.js";

// Sends requests to the app, for example: await api.get("/api/course/all")
export const api = request(app);

export const password = "correct-password";

// Saves a user directly in the database, without the sign-up steps.
// Two users with the same role need different emails: createUser("user", { email: "..." })
export const createUser = async (role = "user", { name = "Rafi", email = `${role}@example.com` } = {}) => {
    return User.create({
        name,
        email,
        password: await bcrypt.hash(password, 4), // 4 is the fastest bcrypt allows
        role,
    });
};

export const tokenFor = (user, { secret = process.env.JWT_SECRET, expiresIn = "1h" } = {}) => {
    return jwt.sign({ _id: user._id }, secret, { expiresIn });
};

// What the forms on the website send
export const courseFields = {
    title: "Algebra",
    description: "Equations for beginners",
    category: "Math",
    createdBy: "Ms. Ann",
    duration: 6,
    price: 25,
};
export const lectureFields = { title: "Lecture 1", description: "What is x?" };

// What .attach() needs. The server only looks at the type, so the content can be fake.
export const image = [Buffer.from("fake image"), { filename: "cover.png", contentType: "image/png" }];
export const video = [Buffer.from("fake video"), { filename: "one.mp4", contentType: "video/mp4" }];
export const textFile = [Buffer.from("text"), { filename: "notes.txt", contentType: "text/plain" }];

export const unknownId = new mongoose.Types.ObjectId();

// These two save directly in the database. Lessons are in the order of their dates, so
// each one is a minute younger than the one before.
export const createCourse = (fields) => Courses.create({ ...courseFields, ...fields });

let minutes = 0;
export const createLecture = (course, fields) =>
    Lecture.create({
        ...lectureFields,
        video: "uploads/videos/not-on-disk.mp4",
        course: course._id,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, minutes++)),
        ...fields,
    });

const uploadsDir = path.join(import.meta.dirname, "..", "uploads");

// Uploads made by this test file start with this (see setup.js).
export const uploadPrefix = () => `test-${process.pid}-`;

// Puts a file in the uploads folder without a request. Returns its path as the
// database stores it, for example "uploads/videos/test-123-one.mp4"
export const saveFile = (folder, name, content = `content of ${name}`) => {
    const file = `uploads/${folder}/${uploadPrefix()}${name}`;
    fs.writeFileSync(path.join(uploadsDir, "..", file), content);
    return file;
};

// The files on disk that this test file uploaded, for example ["images/test-123-....png"]
export const uploadedFiles = () => {
    return ["images", "videos"].flatMap((folder) =>
        fs.readdirSync(path.join(uploadsDir, folder))
            .filter((name) => name.startsWith(uploadPrefix()))
            .map((name) => `${folder}/${name}`)
    );
};

// The same files, written as the database stores them
export const storedFiles = () => uploadedFiles().map((file) => `uploads/${file}`);

export const deleteUploadedFiles = () => {
    for (const file of uploadedFiles()) {
        fs.unlinkSync(path.join(uploadsDir, file));
    }
};
