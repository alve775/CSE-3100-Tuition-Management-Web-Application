// Deleting when something goes wrong, or while somebody else uses the same course.
// Two requests rarely meet at exactly the wrong moment. So these tests put the other
// request into the middle of the first one: a stand-in does its work and then calls the
// real method.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { Courses } from "../models/course.js";
import { Enrollment } from "../models/enrollment.js";
import { Lecture } from "../models/lecture.js";
import {
    api,
    createCourse,
    createLecture,
    createUser,
    lectureFields,
    saveFile,
    storedFiles,
    tokenFor,
    video,
} from "./helpers.js";

let owner, token, course, lecture;

beforeEach(async () => {
    owner = await createUser("instructor");
    token = tokenFor(owner);
    course = await createCourse({ owner: owner._id, image: saveFile("images", "cover.png") });
    lecture = await createLecture(course, { video: saveFile("videos", "one.mp4") });
});

const deleteCourse = () => api.delete(`/api/course/${course.id}`).set("token", token);
const deleteLecture = () => api.delete(`/api/lecture/${lecture.id}`).set("token", token);

const expectNothingLeft = async () => {
    expect(await Courses.countDocuments()).toBe(0);
    expect(await Lecture.countDocuments()).toBe(0);
    expect(await Enrollment.countDocuments()).toBe(0);
    expect(storedFiles()).toEqual([]);
};

// Whatever stays behind has to be reachable, or its file would fill the disk for ever.
describe("the database fails half way, so the teacher tries again", () => {
    const failOnce = (Model, method) => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(Model, method).mockRejectedValueOnce(new Error("Fake database failure"));
    };

    test.each([
        ["the ticks", Enrollment, "updateMany"],
        ["the lesson", Lecture, "findByIdAndDelete"],
    ])("a lesson, when %s could not be deleted at first", async (_, Model, method) => {
        failOnce(Model, method);

        await deleteLecture().expect(500);
        await deleteLecture().expect(200);

        expect(await Lecture.countDocuments()).toBe(0);
        expect(storedFiles()).toEqual([course.image]);
    });

    test.each([
        ["the enrollments", Enrollment, "deleteMany"],
        ["a lesson", Lecture, "findByIdAndDelete"],
        ["the course", Courses, "findByIdAndDelete"],
    ])("a course, when %s could not be deleted at first", async (_, Model, method) => {
        failOnce(Model, method);

        await deleteCourse().expect(500);
        await deleteCourse().expect(200);

        await expectNothingLeft();
    });
});

describe("a course is deleted while", () => {
    test("another tab adds a lesson: that lesson goes too", async () => {
        const realDelete = Courses.findByIdAndDelete.bind(Courses);
        vi.spyOn(Courses, "findByIdAndDelete").mockImplementationOnce(async (id) => {
            await createLecture(course, { video: saveFile("videos", "late.mp4") });
            await Enrollment.create({ user: owner._id, course: course._id });
            return realDelete(id);
        });

        await deleteCourse().expect(200);

        await expectNothingLeft();
    });

    test("another tab adds a lesson a moment too late: 404, and that lesson does not stay", async () => {
        const realCreate = Lecture.create.bind(Lecture);
        vi.spyOn(Lecture, "create").mockImplementationOnce(async (fields) => {
            // Only the course, because the delete request has already looked for lessons
            await Courses.deleteOne({ _id: course._id });
            return realCreate(fields);
        });

        const { body } = await api
            .post(`/api/course/${course.id}`)
            .set("token", token)
            .field(lectureFields)
            .attach("file", ...video)
            .expect(404);

        expect(body).toEqual({ message: "No course with this id" });
        expect((await Lecture.find()).map(({ id }) => id)).toEqual([lecture.id]);
        expect(storedFiles()).toEqual([course.image, lecture.video]);
    });

    test.each([
        ["just before", true],
        ["just after", false],
    ])("somebody joins %s it: 404, and they don't take a course that is gone", async (_, isBefore) => {
        const realUpdate = Enrollment.updateOne.bind(Enrollment);
        vi.spyOn(Enrollment, "updateOne").mockImplementationOnce(async (...args) => {
            if (!isBefore) await deleteCourse().expect(200);
            const result = await realUpdate(...args);
            if (isBefore) await deleteCourse().expect(200);
            return result;
        });

        const { body } = await api
            .post(`/api/course/${course.id}/enroll`)
            .set("token", token)
            .expect(404);

        expect(body).toEqual({ message: "No course with this id" });
        await expectNothingLeft();
    });

    test("somebody ticks off a lesson: 404", async () => {
        await Enrollment.create({ user: owner._id, course: course._id });
        const realUpdate = Enrollment.findByIdAndUpdate.bind(Enrollment);
        vi.spyOn(Enrollment, "findByIdAndUpdate").mockImplementationOnce(async (...args) => {
            await deleteCourse().expect(200);
            return realUpdate(...args);
        });

        const { body } = await api
            .put(`/api/lecture/${lecture.id}/done`)
            .set("token", token)
            .expect(404);

        expect(body).toEqual({ message: "No lesson with this id" });
    });
});
