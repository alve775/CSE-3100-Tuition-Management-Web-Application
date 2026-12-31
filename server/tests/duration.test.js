import fs from "fs";
import path from "path";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { addMissingDurations } from "../database/addMissingDurations.js";
import { Lecture } from "../models/lecture.js";
import {
    api,
    createCourse,
    createLecture,
    createUser,
    lectureFields,
    saveFile,
    tokenFor,
    video,
} from "./helpers.js";

// Real videos, made with ffmpeg. The fake one of the other tests has no length to read.
const realVideo = (name, type) => [
    path.join(import.meta.dirname, "videos", name),
    { contentType: `video/${type}` },
];
const threeSeconds = realVideo("3-seconds.mp4", "mp4");
const fourSeconds = realVideo("4-seconds.webm", "webm");
// A browser that records the screen does not write the length into the file.
const recorded = realVideo("5-seconds-recorded.webm", "webm");

let token, course;

beforeEach(async () => {
    const owner = await createUser("instructor");
    token = tokenFor(owner);
    course = await createCourse({ owner: owner._id });
});

const send = (method, address, file) => {
    const sent = api[method](address).set("token", token).field(lectureFields);
    return file ? sent.attach("file", ...file) : sent;
};

// Returns the id of the new lesson
const addLesson = async (file) => {
    const { body } = await send("post", `/api/course/${course.id}`, file).expect(201);
    return body.lecture._id;
};
const editLesson = (id, file) => send("put", `/api/lecture/${id}`, file).expect(200);

// In seconds, as every visitor gets them with the list of lessons
const durations = async () => {
    const { body } = await api.get(`/api/course/${course.id}/lectures`).expect(200);
    return body.lectures.map(({ duration }) => duration);
};

describe("the length of a video", () => {
    test.each([
        ["an mp4", threeSeconds, 3],
        ["a webm", fourSeconds, 4],
        ["a recording that does not say its length", recorded, 5],
    ])("%s: everyone sees it in the list of lessons", async (_, file, seconds) => {
        await addLesson(file);

        expect(await durations()).toEqual([seconds]);
    });

    test("a video that can't be read is saved without one", async () => {
        await addLesson(video);

        expect(await durations()).toEqual([null]);
    });

    test("it stays when only the title changes", async () => {
        await editLesson(await addLesson(threeSeconds));

        expect(await durations()).toEqual([3]);
    });

    test("a new video brings its own", async () => {
        await editLesson(await addLesson(threeSeconds), fourSeconds);

        expect(await durations()).toEqual([4]);
    });

    test("a new video that can't be read does not keep the old one", async () => {
        await editLesson(await addLesson(threeSeconds), video);

        expect(await durations()).toEqual([null]);
    });
});

// The server does this every time it starts.
describe("lessons that have no length yet", () => {
    const saveVideo = (name, [file]) => saveFile("videos", name, fs.readFileSync(file));

    test("get it from their video", async () => {
        await createLecture(course, { video: saveVideo("one.mp4", threeSeconds) });
        await createLecture(course, { video: saveVideo("two.webm", fourSeconds), duration: null });

        await addMissingDurations();

        expect(await durations()).toEqual([3, 4]);
    });

    test("a video that is gone, somewhere else or damaged does not stop the others", async () => {
        await createLecture(course, { video: "uploads/videos/gone.mp4" });
        await createLecture(course, { video: "package.json" });
        await createLecture(course, { video: saveFile("videos", "damaged.mp4") });
        await createLecture(course, { video: saveVideo("good.mp4", threeSeconds) });

        await addMissingDurations();

        expect(await durations()).toEqual([undefined, undefined, undefined, 3]);
    });

    test("a length that is known is not read again", async () => {
        await createLecture(course, { video: saveVideo("known.mp4", threeSeconds), duration: 99 });

        await addMissingDurations();

        expect(await durations()).toEqual([99]);
    });

    test("a teacher replaces the video in this moment: the new length stays", async () => {
        const lecture = await createLecture(course, { video: saveVideo("old.mp4", threeSeconds) });
        const update = Lecture.updateOne.bind(Lecture);
        vi.spyOn(Lecture, "updateOne").mockImplementationOnce(async (...change) => {
            await editLesson(lecture.id, fourSeconds);
            return update(...change);
        });

        await addMissingDurations();

        expect(Lecture.updateOne).toHaveBeenCalledOnce();
        expect(await durations()).toEqual([4]);
    });
});
