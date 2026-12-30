import { describe, expect, test } from "vitest";
import { Courses } from "../models/course.js";
import { Lecture } from "../models/lecture.js";
import {
    api,
    courseFields,
    createCourse,
    createUser,
    image,
    lectureFields,
    textFile,
    tokenFor,
    unknownId,
    uploadedFiles,
    video,
} from "./helpers.js";

const tokenOf = async (role) => tokenFor(await createUser(role));

// These send the form without a file. Add one with .attach("file", ...image)
const postCourse = (token, fields = courseFields) =>
    api.post("/api/course/new").set("token", token).field(fields);
const postLecture = (token, courseId) =>
    api.post(`/api/course/${courseId}`).set("token", token).field(lectureFields);

describe("creating a course", () => {
    test("an admin creates a course, and everyone can see it with its image", async () => {
        const answer = await postCourse(await tokenOf("admin")).attach("file", ...image).expect(201);

        const { body } = await api.get("/api/course/all").expect(200);
        expect(body.courses).toEqual([expect.objectContaining(courseFields)]);
        expect(answer.body).toEqual({ message: "Course added", course: body.courses[0] });
        await api.get(`/${body.courses[0].image}`).expect(200).expect("Content-Type", "image/png");
    });

    test("a normal user gets 403", async () => {
        await postCourse(await tokenOf("user")).attach("file", ...image).expect(403);

        expect(await Courses.countDocuments()).toBe(0);
        expect(uploadedFiles()).toEqual([]);
    });

    // The website draws a cover for every course, so a picture is extra.
    test("a course without an image is fine", async () => {
        const { body } = await postCourse(await tokenOf("admin")).expect(201);

        expect(body.course).toMatchObject(courseFields);
        expect(body.course).not.toHaveProperty("image");
    });

    test("a wrong file type gets 400 and is not saved", async () => {
        await postCourse(await tokenOf("admin")).attach("file", ...textFile).expect(400);

        expect(uploadedFiles()).toEqual([]);
    });

    test("missing fields get 400 and the image is deleted again", async () => {
        const onlyTitle = { title: "Algebra" };

        await postCourse(await tokenOf("admin"), onlyTitle).attach("file", ...image).expect(400);

        expect(uploadedFiles()).toEqual([]);
    });
});

describe("listing the courses", () => {
    // The website gives each course a colour by its place in this list.
    test("the oldest is first, and equal dates are sorted by id", async () => {
        const day = (number) => new Date(`2026-01-0${number}`);
        await createCourse({ title: "Fourth", createdAt: day(3) });
        await createCourse({ title: "Third", createdAt: day(2), _id: "65a1f0c2b3d4e5f607182902" });
        await createCourse({ title: "Second", createdAt: day(2), _id: "65a1f0c2b3d4e5f607182901" });
        await createCourse({ title: "First", createdAt: day(1) });

        const { body } = await api.get("/api/course/all").expect(200);

        expect(body.courses.map(({ title }) => title)).toEqual(["First", "Second", "Third", "Fourth"]);
    });
});

describe("opening a course", () => {
    test("an unknown id gets 404", async () => {
        await api.get(`/api/course/${unknownId}`).expect(404);
    });

    test("a malformed id gets 400", async () => {
        await api.get("/api/course/not-an-id").expect(400);
    });
});

describe("listing the lectures of a course", () => {
    const createLecture = (course, title, day, _id) =>
        Lecture.create({
            _id,
            title,
            description: `About ${title}`,
            video: "uploads/videos/secret.mp4",
            course: course._id,
            createdAt: new Date(`2026-01-0${day}`),
        });

    // None of these requests send a token, because the list is public.
    test("everyone sees the lectures of this course, oldest first, without the video", async () => {
        const course = await createCourse();
        const otherCourse = await createCourse();
        const third = await createLecture(course, "Third", 3);
        const first = await createLecture(course, "First", 1);
        const second = await createLecture(course, "Second", 2);
        await createLecture(otherCourse, "Not here", 1);

        const { body } = await api.get(`/api/course/${course.id}/lectures`).expect(200);

        // toEqual also fails on extra keys, so this proves that "video" is not sent.
        expect(body).toEqual({
            lectures: [first, second, third].map(({ id, title, description }) => ({
                _id: id,
                title,
                description,
            })),
        });
    });

    test("lectures with the same date are sorted by id", async () => {
        const course = await createCourse();
        await createLecture(course, "Second", 1, "65a1f0c2b3d4e5f607182902");
        await createLecture(course, "First", 1, "65a1f0c2b3d4e5f607182901");

        const { body } = await api.get(`/api/course/${course.id}/lectures`).expect(200);

        expect(body.lectures.map(({ title }) => title)).toEqual(["First", "Second"]);
    });

    test("a course without lectures gets an empty list", async () => {
        const course = await createCourse();

        const { body } = await api.get(`/api/course/${course.id}/lectures`).expect(200);

        expect(body).toEqual({ lectures: [] });
    });

    test("an unknown course gets 404", async () => {
        const { body } = await api.get(`/api/course/${unknownId}/lectures`).expect(404);

        expect(body).toEqual({ message: "No course with this id" });
    });

    test("a malformed id gets 400", async () => {
        await api.get("/api/course/not-an-id/lectures").expect(400);
    });
});

describe("adding a lecture", () => {
    test("an admin adds a lecture, and its video is not public", async () => {
        const course = await createCourse();

        const { body } = await postLecture(await tokenOf("admin"), course.id)
            .attach("file", ...video)
            .expect(201);

        expect(body.lecture).toMatchObject({ ...lectureFields, course: course.id });
        // The video is really there, but its address does not work.
        expect(uploadedFiles().map((file) => `uploads/${file}`)).toEqual([body.lecture.video]);
        await api.get(`/${body.lecture.video}`).expect(404);
    });

    test("a normal user gets 403", async () => {
        const course = await createCourse();

        await postLecture(await tokenOf("user"), course.id).attach("file", ...video).expect(403);

        expect(uploadedFiles()).toEqual([]);
    });

    test("an unknown course gets 404 and no video is saved", async () => {
        await postLecture(await tokenOf("admin"), unknownId).attach("file", ...video).expect(404);

        expect(uploadedFiles()).toEqual([]);
    });
});
