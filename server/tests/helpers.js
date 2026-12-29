import fs from "fs";
import path from "path";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";
import app from "../app.js";
import { User } from "../models/user.js";

// Sends requests to the app, for example: await api.get("/api/course/all")
export const api = request(app);

export const password = "correct-password";

// Saves a user directly in the database, without the sign-up steps.
export const createUser = async (role = "user") => {
    return User.create({
        name: "Rafi",
        email: `${role}@example.com`,
        password: await bcrypt.hash(password, 4), // 4 is the fastest bcrypt allows
        role,
    });
};

export const tokenFor = (user, { secret = process.env.JWT_SECRET, expiresIn = "1h" } = {}) => {
    return jwt.sign({ _id: user._id }, secret, { expiresIn });
};

const uploadsDir = path.join(import.meta.dirname, "..", "uploads");

// Uploads made by this test file start with this (see setup.js).
export const uploadPrefix = () => `test-${process.pid}-`;

// The files on disk that this test file uploaded, for example ["images/test-123-....png"]
export const uploadedFiles = () => {
    return ["images", "videos"].flatMap((folder) =>
        fs.readdirSync(path.join(uploadsDir, folder))
            .filter((name) => name.startsWith(uploadPrefix()))
            .map((name) => `${folder}/${name}`)
    );
};

export const deleteUploadedFiles = () => {
    for (const file of uploadedFiles()) {
        fs.unlinkSync(path.join(uploadsDir, file));
    }
};
