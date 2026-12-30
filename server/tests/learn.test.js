import { beforeEach, describe, expect, test, vi } from "vitest";
import { Enrollment } from "../models/enrollment.js";
import { Lecture } from "../models/lecture.js";
import { User } from "../models/user.js";
import { api, createCourse, createLecture, createUser, tokenFor, unknownId } from "./helpers.js";

let student, token, course;

beforeEach(async () => {
    student = await createUser();
    token = tokenFor(student);
    course = await createCourse();
});

const enroll = (courseId, as = token) => api.post(`/api/course/${courseId}/enroll`).set("token", as);
const myCourses = (as = token) => api.get("/api/my/courses").set("token", as);
const openLesson = (lecture, as = token) => api.get(`/api/lecture/${lecture.id}`).set("token", as);
const tick = (lecture, as = token) => api.put(`/api/lecture/${lecture.id}/done`).set("token", as);
const untick = (lecture, as = token) => api.delete(`/api/lecture/${lecture.id}/done`).set("token", as);

const emptyEntry = () => ({ course: course.id, lessons: 0, done: [], next: null });

describe("joining a course", () => {
    test("the first time 201, after that 200, and there is one enrollment", async () => {
        const answer = { message: "This course is now in My courses", course: emptyEntry() };

        const first = await enroll(course.id).expect(201);
        const joinedAt = (await Enrollment.findOne()).createdAt;
        const second = await enroll(course.id).expect(200);

        expect(first.body).toEqual(answer);
        expect(second.body).toEqual(answer);
        const enrollments = await Enrollment.find();
        expect(enrollments).toHaveLength(1);
        expect(enrollments[0].user).toEqual(student._id);
        expect(enrollments[0].createdAt).toEqual(joinedAt);
        expect(joinedAt).toEqual(expect.any(Date));
    });

    test("joining again keeps the ticks", async () => {
        const lecture = await createLecture(course);
        await enroll(course.id).expect(201);
        await tick(lecture).expect(200);

        const { body } = await enroll(course.id).expect(200);

        expect(body.course.done).toEqual([lecture.id]);
    });

    test("five clicks at the same moment make one enrollment", async () => {
        const answers = await Promise.all([1, 2, 3, 4, 5].map(() => enroll(course.id)));

        expect(answers.map(({ status }) => status).sort()).toEqual([200, 200, 200, 200, 201]);
        expect(await Enrollment.countDocuments()).toBe(1);
    });

    // Whether MongoDB reports this in the test above depends on luck, so make it happen.
    test("the error of the unique index means: already takes it", async () => {
        await enroll(course.id).expect(201);
        vi.spyOn(Enrollment, "updateOne").mockRejectedValue(Object.assign(new Error("dup"), { code: 11000 }));

        await enroll(course.id).expect(200);
    });

    test("the database refuses a second enrollment", async () => {
        const fields = { user: student._id, course: course._id };
        await Enrollment.create(fields);

        await expect(Enrollment.create(fields)).rejects.toMatchObject({ code: 11000 });
    });

    test.each(["instructor", "admin"])("an %s can take a course too", async (role) => {
        await enroll(course.id, tokenFor(await createUser(role))).expect(201);
    });

    test("an unknown course gets 404, a malformed id 400 and a visitor 401", async () => {
        const { body } = await enroll(unknownId).expect(404);
        expect(body).toEqual({ message: "No course with this id" });

        await enroll("not-an-id").expect(400);
        await api.post(`/api/course/${course.id}/enroll`).expect(401);
        expect(await Enrollment.countDocuments()).toBe(0);
    });
});

describe("how far a student is", () => {
    let first, second, third;

    beforeEach(async () => {
        // Saved in another order than their dates, because the dates decide
        third = await createLecture(course, { createdAt: new Date("2026-02-03") });
        first = await createLecture(course, { createdAt: new Date("2026-02-01") });
        second = await createLecture(course, { createdAt: new Date("2026-02-02") });
        await enroll(course.id).expect(201);
    });

    const entry = async () => (await myCourses().expect(200)).body.courses[0];

    test("nothing done: the first lesson is next", async () => {
        expect(await entry()).toEqual({ course: course.id, lessons: 3, done: [], next: first.id });
    });

    test("some done out of order: the first one that is not done is next", async () => {
        await tick(third).expect(200);
        const { body } = await tick(first).expect(200);

        const expected = { course: course.id, lessons: 3, done: [first.id, third.id], next: second.id };
        expect(body).toEqual({ course: expected });
        expect(await entry()).toEqual(expected);
    });

    test("all done: the first lesson is next again", async () => {
        for (const lecture of [first, second, third]) await tick(lecture).expect(200);

        expect(await entry()).toEqual({
            course: course.id,
            lessons: 3,
            done: [first.id, second.id, third.id],
            next: first.id,
        });
    });

    test("ticking twice counts once, and unticking twice is fine", async () => {
        await tick(first).expect(200);
        const ticked = await tick(first).expect(200);
        expect(ticked.body.course.done).toEqual([first.id]);
        expect((await Enrollment.findOne()).done).toHaveLength(1);

        await untick(first).expect(200);
        const unticked = await untick(first).expect(200);
        expect(unticked.body).toEqual({
            course: { course: course.id, lessons: 3, done: [], next: first.id },
        });
    });

    test("two lessons ticked at the same moment both count", async () => {
        await Promise.all([tick(first), tick(second)]);

        expect((await entry()).done).toEqual([first.id, second.id]);
    });

    test("a deleted lesson is not counted, even if its tick is still there", async () => {
        await tick(first).expect(200);
        await Lecture.deleteOne({ _id: first._id }); // around the API, so the tick stays

        expect(await entry()).toEqual({ course: course.id, lessons: 2, done: [], next: second.id });
    });

    test("the ticks of one student are not those of another", async () => {
        const other = tokenFor(await createUser("user", { email: "other@example.com" }));
        await enroll(course.id, other).expect(201);

        await tick(first).expect(200);

        const { body } = await myCourses(other).expect(200);
        expect(body.courses[0].done).toEqual([]);
    });
});

describe("the list of my courses", () => {
    test("the last joined is first, and only my own are there", async () => {
        const [second, third] = [await createCourse(), await createCourse()];
        const other = await createUser("user", { email: "other@example.com" });
        const join = (user, { _id }, day) =>
            Enrollment.create({ user: user._id, course: _id, createdAt: new Date(`2026-01-0${day}`) });
        await join(student, second, 2);
        await join(student, course, 1);
        await join(student, third, 3);
        await join(other, course, 4);

        const { body } = await myCourses().expect(200);

        expect(body.courses.map((one) => one.course)).toEqual([third.id, second.id, course.id]);
    });

    test("many courses need as few queries as one", async () => {
        const countQueries = async () => {
            const find = vi.spyOn(Lecture.collection, "find");
            await myCourses().expect(200);
            const count = find.mock.calls.length;
            find.mockRestore();
            return count;
        };
        await enroll(course.id).expect(201);
        const forOne = await countQueries();
        for (let number = 2; number <= 5; number++) {
            const another = await createCourse();
            await createLecture(another);
            await enroll(another.id).expect(201);
        }

        expect(forOne).toBeGreaterThan(0);
        expect(await countQueries()).toBe(forOne);
    });

    test("no courses gets an empty list, and a visitor 401", async () => {
        const { body } = await myCourses().expect(200);
        expect(body).toEqual({ courses: [] });

        await api.get("/api/my/courses").expect(401);
    });
});

describe("who may open and tick off a lesson", () => {
    let lecture, owner;

    beforeEach(async () => {
        owner = await createUser("instructor", { email: "owner@example.com" });
        course = await createCourse({ owner: owner._id });
        lecture = await createLecture(course);
    });

    const notWatching = { message: "Take this course to watch its lessons" };
    const notTaking = { message: "You are not taking this course" };

    test("a taker may do both", async () => {
        await enroll(course.id).expect(201);

        const { body } = await openLesson(lecture).expect(200);

        // toEqual also fails on extra keys, so the path of the file is not sent
        expect(body).toEqual({
            lecture: {
                _id: lecture.id,
                title: lecture.title,
                description: lecture.description,
                course: course.id,
            },
            video: expect.stringMatching(new RegExp(`^api/lecture/${lecture.id}/video\\?key=[\\w.-]+$`)),
        });
        await tick(lecture).expect(200);
        await untick(lecture).expect(200);
    });

    test("an editor who does not take the course may open it, but has nothing to tick off", async () => {
        const admin = await createUser("admin");

        for (const editor of [owner, admin]) {
            const as = tokenFor(editor);
            await openLesson(lecture, as).expect(200);
            expect((await tick(lecture, as).expect(403)).body).toEqual(notTaking);
            expect((await untick(lecture, as).expect(403)).body).toEqual(notTaking);
        }
        expect(await Enrollment.countDocuments()).toBe(0);
    });

    test("a student and another instructor who don't take it may do nothing", async () => {
        const other = await createUser("instructor", { email: "other@example.com" });

        for (const as of [token, tokenFor(other)]) {
            expect((await openLesson(lecture, as).expect(403)).body).toEqual(notWatching);
            expect((await tick(lecture, as).expect(403)).body).toEqual(notTaking);
            expect((await untick(lecture, as).expect(403)).body).toEqual(notTaking);
        }
    });

    test("taking one course does not open another", async () => {
        const otherCourse = await createCourse();
        await enroll(otherCourse.id).expect(201);

        await openLesson(lecture).expect(403);
        await tick(lecture).expect(403);
    });

    test("an owner who is a student again may not open it any more", async () => {
        await User.updateOne({ _id: owner._id }, { role: "user" });

        await openLesson(lecture, tokenFor(owner)).expect(403);
    });

    test("a visitor gets 401 everywhere", async () => {
        await api.get(`/api/lecture/${lecture.id}`).expect(401);
        await api.put(`/api/lecture/${lecture.id}/done`).expect(401);
        await api.delete(`/api/lecture/${lecture.id}/done`).expect(401);
    });

    test("an unknown lesson gets 404 and a malformed id 400", async () => {
        const unknown = { id: unknownId };
        for (const request of [openLesson, tick, untick]) {
            const { body } = await request(unknown).expect(404);
            expect(body).toEqual({ message: "No lesson with this id" });
            await request({ id: "not-an-id" }).expect(400);
        }
    });
});
