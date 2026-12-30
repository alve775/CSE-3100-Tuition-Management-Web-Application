import fs from "fs";
import path from "path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { deleteStoredFile } from "../middlewares/multer.js";
import { Courses } from "../models/course.js";
import { Lecture } from "../models/lecture.js";
import { User } from "../models/user.js";
import {
    api,
    courseFields,
    createCourse,
    createLecture,
    createUser,
    image,
    lectureFields,
    saveFile,
    storedFiles,
    tokenFor,
    video,
} from "./helpers.js";
import { startUpload } from "./slowUpload.js";

let token, course, lecture, upload;

beforeEach(async () => {
    const owner = await createUser("instructor");
    token = tokenFor(owner);
    course = await createCourse({ owner: owner._id });
    lecture = await createLecture(course, { video: saveFile("videos", "old.mp4") });
});

afterEach(() => upload?.stop());

// A video can upload for many minutes, and other people don't wait for it.
describe("something changes while a video uploads", () => {
    test.each(["POST", "PUT"])("%s discards the upload if the instructor loses access", async (method) => {
        const url = method === "POST" ? `/api/course/${course.id}` : `/api/lecture/${lecture.id}`;
        upload = await startUpload(method, url, token);
        await User.updateOne({ _id: course.owner }, { role: "user" });

        expect((await upload.finish()).status).toBe(403);
        expect(storedFiles()).toEqual([lecture.video]);
        expect(await Lecture.countDocuments()).toBe(1);
        expect((await Lecture.findById(lecture.id)).video).toBe(lecture.video);
    });

    test("the course is deleted: 404, and no lesson or video is left", async () => {
        upload = await startUpload("POST", `/api/course/${course.id}`, token);
        await api.delete(`/api/course/${course.id}`).set("token", token).expect(200);

        const { status, body } = await upload.finish();

        expect({ status, body }).toEqual({ status: 404, body: { message: "No course with this id" } });
        expect(await Lecture.countDocuments()).toBe(0);
        expect(storedFiles()).toEqual([]);
    });

    test("the lesson is deleted: 404, and no video is left", async () => {
        upload = await startUpload("PUT", `/api/lecture/${lecture.id}`, token);
        await api.delete(`/api/lecture/${lecture.id}`).set("token", token).expect(200);

        const { status, body } = await upload.finish();

        expect({ status, body }).toEqual({ status: 404, body: { message: "No lesson with this id" } });
        expect(await Lecture.countDocuments()).toBe(0);
        expect(storedFiles()).toEqual([]);
    });

    test("its video is replaced from another tab: only the last one is left", async () => {
        upload = await startUpload("PUT", `/api/lecture/${lecture.id}`, token);
        await api
            .put(`/api/lecture/${lecture.id}`)
            .set("token", token)
            .field(lectureFields)
            .attach("file", ...video)
            .expect(200);

        const { status, body } = await upload.finish();

        expect(status).toBe(200);
        expect(storedFiles()).toEqual([body.lecture.video]);
    });

    test("the old video stays until the new one is complete", async () => {
        upload = await startUpload("PUT", `/api/lecture/${lecture.id}`, token);

        expect(storedFiles()).toContain(lecture.video);
        expect((await Lecture.findById(lecture._id)).video).toBe(lecture.video);
    });
});

describe("the connection breaks half way", () => {
    test.each([
        ["a new lesson", "POST", () => `/api/course/${course.id}`],
        ["a new video for a lesson", "PUT", () => `/api/lecture/${lecture.id}`],
    ])("%s: no half file stays, nothing changes and the server goes on", async (_, method, address) => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        upload = await startUpload(method, address(), token);
        expect(storedFiles()).toHaveLength(2);

        upload.cut();

        await vi.waitFor(() => expect(storedFiles()).toEqual([lecture.video]), { interval: 10 });
        const lectures = (await Lecture.find()).map((one) => one.toJSON());
        expect(lectures).toEqual([lecture.toJSON()]);
        await fetch(`http://127.0.0.1:${upload.port}/`).then(({ status }) => expect(status).toBe(200));
        expect(log).not.toHaveBeenCalled(); // a lost connection is not our problem
    });
});

describe("the database fails after the upload", () => {
    test.each([
        ["a new course", Courses, () => "/api/course/new", courseFields, image],
        ["a new lesson", Lecture, () => `/api/course/${course.id}`, lectureFields, video],
    ])("%s: 500, and its file does not stay", async (_, Model, address, fields, file) => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(Model, "create").mockRejectedValue(new Error("Fake database failure"));

        await api
            .post(address())
            .set("token", token)
            .field(fields)
            .attach("file", ...file)
            .expect(500);

        expect(storedFiles()).toEqual([lecture.video]);
    });
});

test("a picture above 5 MB: 413, the old one stays and no new one is left", async () => {
    const picture = saveFile("images", "old.png");
    await Courses.updateOne({ _id: course._id }, { image: picture });
    const tooLarge = Buffer.alloc(5 * 1024 * 1024 + 1);

    await api
        .put(`/api/course/${course.id}`)
        .set("token", token)
        .field(courseFields)
        .attach("file", tooLarge, { filename: "big.png", contentType: "image/png" })
        .expect(413);

    expect((await Courses.findById(course._id)).image).toBe(picture);
    expect(storedFiles()).toEqual([picture, lecture.video]);
});

describe("deleting a stored file", () => {
    test("only works inside the uploads folder", async () => {
        const outside = path.join(import.meta.dirname, "..", "package.json");
        const unlink = vi.spyOn(fs.promises, "unlink").mockResolvedValue();

        for (const file of ["package.json", "uploads/../package.json", outside, "uploads", undefined]) {
            await deleteStoredFile(file);
        }
        expect(unlink).not.toHaveBeenCalled();

        await deleteStoredFile("uploads/videos/one.mp4");
        expect(unlink).toHaveBeenCalledOnce();
    });

    test("a file that is already gone is only written in the log", async () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        await Courses.updateOne({ _id: course._id }, { image: "uploads/images/gone.png" });

        await api.delete(`/api/course/${course.id}`).set("token", token).expect(200);

        expect(log).toHaveBeenCalledOnce();
    });
});
