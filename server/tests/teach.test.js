import fs from "fs";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { Courses } from "../models/course.js";
import { Enrollment } from "../models/enrollment.js";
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
    textFile,
    tokenFor,
    unknownId,
    video,
} from "./helpers.js";

// Everyone in the table "Who can do what" of the design, with their login token.
// A visitor has no token at all.
let owner, people;

beforeEach(async () => {
    owner = await createUser("instructor", { name: "Ann", email: "ann@example.com" });
    const other = await createUser("instructor", { name: "Bob", email: "bob@example.com" });
    people = {
        visitor: undefined,
        student: tokenFor(await createUser("user")),
        owner: tokenFor(owner),
        "another instructor": tokenFor(other),
        admin: tokenFor(await createUser("admin")),
    };
});

const send = (method, address, who) => {
    const request = api[method](address);
    return people[who] ? request.set("token", people[who]) : request;
};

// These send a form without a file. Add one with .attach("file", ...image)
const postCourse = (who, fields = courseFields) => send("post", "/api/course/new", who).field(fields);
const putCourse = (who, id, fields = courseFields) => send("put", `/api/course/${id}`, who).field(fields);
const postLecture = (who, id, fields = lectureFields) => send("post", `/api/course/${id}`, who).field(fields);
const putLecture = (who, id, fields = lectureFields) => send("put", `/api/lecture/${id}`, who).field(fields);

const notYours = { message: "This is not your course" };

describe("adding a course", () => {
    test.each(["owner", "another instructor", "admin"])("%s may add one", async (who) => {
        await postCourse(who).expect(201);

        expect(await Courses.countDocuments()).toBe(1);
    });

    test.each([
        ["visitor", 401, "Please log in"],
        ["student", 403, "Only instructors can do this"],
    ])("a %s gets %i, and the picture is never saved", async (who, status, message) => {
        const saveNothing = vi.spyOn(fs, "createWriteStream");

        const { body } = await postCourse(who).attach("file", ...image).expect(status);

        expect(body).toEqual({ message });
        expect(await Courses.countDocuments()).toBe(0);
        expect(saveNothing).not.toHaveBeenCalled(); // not even for a moment
    });

    test("the owner is the one who sent it, whatever the form says", async () => {
        const { body } = await postCourse("owner", { ...courseFields, owner: unknownId.toString() }).expect(201);

        expect(body.course.owner).toBe(owner.id);
    });
});

describe("line breaks in a text", () => {
    // 4999 characters in the form, where a line break counts as one. The browser sends two.
    const asSent = "ab\r\n".repeat(1666) + "c";

    test("a text that fits in the form is not too long for the server", async () => {
        const res = await postCourse("owner", { ...courseFields, description: asSent }).expect(201);

        expect(res.body.course.description).toBe("ab\n".repeat(1666) + "c");
    });

    test("the same goes for a lesson", async () => {
        const lecture = await createLecture(await createCourse({ owner: owner._id }));

        await putLecture("owner", lecture._id, { ...lectureFields, description: asSent }).expect(200);
    });
});

describe("only an editor changes a course", () => {
    let course, lecture;

    beforeEach(async () => {
        course = await createCourse({ owner: owner._id });
        lecture = await createLecture(course);
    });

    // Every request that needs an editor
    const actions = [
        ["editing a course", (who) => putCourse(who, course.id).attach("file", ...image), 200],
        ["deleting a course", (who) => send("delete", `/api/course/${course.id}`, who), 200],
        ["adding a lesson", (who) => postLecture(who, course.id).attach("file", ...video), 201],
        ["editing a lesson", (who) => putLecture(who, lecture.id).attach("file", ...video), 200],
        ["deleting a lesson", (who) => send("delete", `/api/lecture/${lecture.id}`, who), 200],
    ];

    describe.each(actions)("%s", (_, act, success) => {
        test.each(["owner", "admin"])("%s may do it", async (who) => {
            vi.spyOn(console, "error").mockImplementation(() => {}); // the old files are made up

            await act(who).expect(success);
        });

        test.each([
            ["visitor", 401, "Please log in"],
            ["student", 403, notYours.message],
            ["another instructor", 403, notYours.message],
        ])("%s gets %i, and nothing changes", async (who, status, message) => {
            const saveNothing = vi.spyOn(fs, "createWriteStream");

            const { body } = await act(who).expect(status);

            expect(body).toEqual({ message });
            expect(saveNothing).not.toHaveBeenCalled();
            expect((await Courses.findById(course._id)).toJSON()).toEqual(course.toJSON());
            expect((await Lecture.find()).map((one) => one.toJSON())).toEqual([lecture.toJSON()]);
        });

        test("an owner who is a student again gets 403", async () => {
            await User.updateOne({ _id: owner._id }, { role: "user" });

            const { body } = await act("owner").expect(403);

            expect(body).toEqual(notYours);
        });

        // Courses from before this field existed
        test("without an owner, an instructor gets 403 and an admin may do it", async () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            await Courses.updateOne({ _id: course._id }, { $unset: { owner: 1 } });

            await act("owner").expect(403);
            await act("admin").expect(success);
        });
    });

    test.each([
        ["put", "course", "No course with this id"],
        ["delete", "course", "No course with this id"],
        ["post", "course", "No course with this id"],
        ["put", "lecture", "No lesson with this id"],
        ["delete", "lecture", "No lesson with this id"],
    ])("%s with an unknown %s id gets 404, a malformed one 400", async (method, kind, message) => {
        const { body } = await send(method, `/api/${kind}/${unknownId}`, "admin").expect(404);
        expect(body).toEqual({ message });

        await send(method, `/api/${kind}/not-an-id`, "admin").expect(400);
    });
});

describe("editing a course", () => {
    const changed = { ...courseFields, title: "Algebra 2", price: 0 };

    test("without a file it keeps the picture, the owner and the date", async () => {
        const picture = saveFile("images", "old.png");
        const course = await createCourse({
            owner: owner._id,
            image: picture,
            createdAt: new Date("2026-01-01"),
        });
        const extra = { owner: unknownId.toString(), createdAt: "2020-01-01", image: "uploads/images/x.png" };

        const { body } = await putCourse("admin", course.id, { ...changed, ...extra }).expect(200);

        expect(body.message).toBe("Course saved");
        const expected = { ...course.toJSON(), ...changed };
        expect((await Courses.findById(course._id)).toJSON()).toEqual(expected);
        expect(body.course).toEqual(JSON.parse(JSON.stringify(expected)));
        expect(storedFiles()).toEqual([picture]);
    });

    test("a new picture replaces the old one, also on disk", async () => {
        const course = await createCourse({ owner: owner._id, image: saveFile("images", "old.png") });

        const { body } = await putCourse("owner", course.id).attach("file", ...image).expect(200);

        expect(body.course.image).not.toBe(course.image);
        expect(storedFiles()).toEqual([body.course.image]);
        await api.get(`/${body.course.image}`).expect(200);
    });

    test("a first picture for a course without one", async () => {
        const course = await createCourse({ owner: owner._id });

        const { body } = await putCourse("owner", course.id).attach("file", ...image).expect(200);

        expect(storedFiles()).toEqual([body.course.image]);
    });

    test.each([
        ["wrong fields", { ...courseFields, title: " " }, image],
        ["a wrong file type", courseFields, textFile],
    ])("%s: 400, the old picture stays and no new one is left", async (_, fields, file) => {
        const picture = saveFile("images", "old.png");
        const course = await createCourse({ owner: owner._id, image: picture });

        await putCourse("owner", course.id, fields).attach("file", ...file).expect(400);

        expect((await Courses.findById(course._id)).toJSON()).toEqual(course.toJSON());
        expect(storedFiles()).toEqual([picture]);
    });

    test("a database failure keeps the old picture and leaves no new one", async () => {
        const picture = saveFile("images", "old.png");
        const course = await createCourse({ owner: owner._id, image: picture });
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(Courses, "findByIdAndUpdate").mockRejectedValue(new Error("Fake database failure"));

        await putCourse("owner", course.id).attach("file", ...image).expect(500);

        expect(storedFiles()).toEqual([picture]);
    });
});

describe("lessons", () => {
    let course;

    beforeEach(async () => {
        course = await createCourse({ owner: owner._id });
    });

    test("adding one answers with the lesson", async () => {
        const { body } = await postLecture("owner", course.id).attach("file", ...video).expect(201);

        expect(body.message).toBe("Lesson added");
        expect(body.lecture).toMatchObject({ ...lectureFields, course: course.id });
    });

    test("adding one without a video gets 400", async () => {
        await postLecture("owner", course.id).expect(400);

        expect(await Lecture.countDocuments()).toBe(0);
    });

    test("editing without a file keeps the video, the course and the date", async () => {
        const lecture = await createLecture(course, { video: saveFile("videos", "old.mp4") });
        const changed = { title: "Lesson one", description: "New text" };
        const extra = { course: unknownId.toString(), createdAt: "2020-01-01", video: "uploads/videos/x.mp4" };

        const { body } = await putLecture("owner", lecture.id, { ...changed, ...extra }).expect(200);

        expect(body.message).toBe("Lesson saved");
        const expected = { ...lecture.toJSON(), ...changed };
        expect((await Lecture.findById(lecture._id)).toJSON()).toEqual(expected);
        expect(body.lecture).toEqual(JSON.parse(JSON.stringify(expected)));
        expect(storedFiles()).toEqual([lecture.video]);
    });

    test("a new video replaces the old one, also on disk", async () => {
        const lecture = await createLecture(course, { video: saveFile("videos", "old.mp4") });

        const { body } = await putLecture("owner", lecture.id).attach("file", ...video).expect(200);

        expect(body.lecture.video).not.toBe(lecture.video);
        expect(storedFiles()).toEqual([body.lecture.video]);
    });

    test.each([
        ["wrong fields", { title: "Only a title" }, video],
        ["a wrong file type", lectureFields, textFile],
    ])("%s: 400, the old video stays and no new one is left", async (_, fields, file) => {
        const lecture = await createLecture(course, { video: saveFile("videos", "old.mp4") });

        await putLecture("owner", lecture.id, fields).attach("file", ...file).expect(400);

        expect((await Lecture.findById(lecture._id)).toJSON()).toEqual(lecture.toJSON());
        expect(storedFiles()).toEqual([lecture.video]);
    });

    test("deleting one also deletes its video and its ticks, and nothing else", async () => {
        const [first, second] = [
            await createLecture(course, { video: saveFile("videos", "first.mp4") }),
            await createLecture(course, { video: saveFile("videos", "second.mp4") }),
        ];
        await Enrollment.create({ user: owner._id, course: course._id, done: [first._id, second._id] });

        const { body } = await send("delete", `/api/lecture/${first.id}`, "owner").expect(200);

        expect(body).toEqual({ message: "Lesson deleted" });
        expect((await Lecture.find()).map(({ id }) => id)).toEqual([second.id]);
        expect((await Enrollment.findOne()).done.map(String)).toEqual([second.id]);
        expect(storedFiles()).toEqual([second.video]);
    });
});

describe("deleting a course", () => {
    test("deletes its lessons, enrollments and files, and leaves other courses alone", async () => {
        const student = await User.findOne({ role: "user" });
        const createFullCourse = async (name) => {
            const course = await createCourse({ owner: owner._id, image: saveFile("images", `${name}.png`) });
            const lectures = [
                await createLecture(course, { video: saveFile("videos", `${name}-1.mp4`) }),
                await createLecture(course, { video: saveFile("videos", `${name}-2.mp4`) }),
            ];
            await Enrollment.create({ user: student._id, course: course._id, done: [lectures[0]._id] });
            return { course, lectures };
        };
        const deleted = await createFullCourse("deleted");
        const kept = await createFullCourse("kept");

        const { body } = await send("delete", `/api/course/${deleted.course.id}`, "owner").expect(200);

        expect(body).toEqual({ message: "Course deleted" });
        expect((await Courses.find()).map(({ id }) => id)).toEqual([kept.course.id]);
        expect((await Lecture.find()).map(({ id }) => id)).toEqual(kept.lectures.map(({ id }) => id));
        expect((await Enrollment.find()).map(({ course }) => course.toString())).toEqual([kept.course.id]);
        expect(storedFiles()).toEqual([kept.course.image, ...kept.lectures.map((one) => one.video)]);
    });

    test("a course without a picture and lessons", async () => {
        const course = await createCourse({ owner: owner._id });

        await send("delete", `/api/course/${course.id}`, "owner").expect(200);

        expect(await Courses.countDocuments()).toBe(0);
    });
});

describe("the list of courses to teach", () => {
    test("an instructor gets their own courses with two numbers, an admin gets all", async () => {
        const [algebra, empty, foreign] = [
            await createCourse({ owner: owner._id, createdAt: new Date("2026-01-01") }),
            await createCourse({ owner: owner._id, createdAt: new Date("2026-01-02") }),
            await createCourse({ createdAt: new Date("2026-01-03") }),
        ];
        await createLecture(algebra);
        await createLecture(algebra);
        await createLecture(foreign);
        const student = await User.findOne({ role: "user" });
        await Enrollment.create({ user: student._id, course: algebra._id });
        await Enrollment.create({ user: owner._id, course: algebra._id });
        await Enrollment.create({ user: student._id, course: foreign._id });

        const own = await send("get", "/api/teach/courses", "owner").expect(200);
        const all = await send("get", "/api/teach/courses", "admin").expect(200);
        const none = await send("get", "/api/teach/courses", "another instructor").expect(200);

        const ownCourses = [
            { course: algebra.id, lessons: 2, students: 2 },
            { course: empty.id, lessons: 0, students: 0 },
        ];
        expect(own.body).toEqual({ courses: ownCourses });
        expect(all.body).toEqual({
            courses: [...ownCourses, { course: foreign.id, lessons: 1, students: 1 }],
        });
        expect(none.body).toEqual({ courses: [] });
    });

    test("a student gets 403 and a visitor 401", async () => {
        const { body } = await send("get", "/api/teach/courses", "student").expect(403);
        expect(body).toEqual({ message: "Only instructors can do this" });

        await send("get", "/api/teach/courses", "visitor").expect(401);
    });
});
