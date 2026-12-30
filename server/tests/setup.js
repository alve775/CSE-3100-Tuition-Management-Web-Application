// Runs before every test file (see "setupFiles" in vitest.config.js).
// Never import index.js in a test: it loads .env and connects to the real database.
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, afterEach, beforeAll, beforeEach, vi } from "vitest";
import { resetRateLimits } from "../middlewares/rateLimit.js";
import { Enrollment } from "../models/enrollment.js";
import { User } from "../models/user.js";
import { deleteUploadedFiles, uploadPrefix } from "./helpers.js";

// Made-up secrets, only for signing tokens in the tests.
process.env.JWT_SECRET = "fake-login-secret";
process.env.Activation_secret = "fake-activation-secret";

// No test sends a real email. This stand-in remembers what would have been sent.
vi.mock("../middlewares/sendMail.js", () => ({ default: vi.fn() }));

// The app names uploads with uuid. Adding a prefix shows which files are ours, so the
// tests can delete those and never touch a real upload in the same folder.
vi.mock("uuid", async (importOriginal) => {
    const { v4 } = await importOriginal();
    return { v4: () => uploadPrefix() + v4() };
});

let database;

beforeAll(async () => {
    // A real MongoDB that keeps its data in memory. Every test file gets its own.
    database = await MongoMemoryServer.create();
    const address = database.getUri();

    // The tests delete everything in the database, so refuse any other computer.
    // Don't print the address, because a real one contains a password.
    if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\//.test(address)) {
        throw new Error("Stopped: the tests may only use a database on this computer.");
    }

    await mongoose.connect(address);
    // Wait until MongoDB enforces that emails are unique, and that a user has at most
    // one enrollment per course.
    await Promise.all([User.init(), Enrollment.init()]);
}, 120_000); // the first run may have to download MongoDB

// Every test starts with an empty database and all rate limits at zero.
beforeEach(async () => {
    await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany()));
    await resetRateLimits();
});

afterEach(() => {
    vi.resetAllMocks(); // if a test made sendMail fail, it works again in the next one
    vi.restoreAllMocks();
    vi.useRealTimers();
    deleteUploadedFiles();
});

afterAll(async () => {
    await mongoose.disconnect();
    await database?.stop();
});
