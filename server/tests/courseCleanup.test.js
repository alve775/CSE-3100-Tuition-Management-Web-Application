import { expect, test } from "vitest";
import mongoose from "mongoose";
import { api, createCourse, createLecture, createUser, saveFile, tokenFor } from "./helpers.js";
import { LessonThread } from "../models/lessonThread.js";

test("deleting a lesson removes only that lesson’s questions", async () => {
    const owner = await createUser("instructor");
    const course = await createCourse({ owner: owner._id });
    const first = await createLecture(course, { video: saveFile("videos", "first.mp4") });
    const second = await createLecture(course);
    for (const lecture of [first, second]) {
        await LessonThread.create({
            course: course._id, lecture: lecture._id, author: owner._id, title: "Question", body: "Why?",
        });
    }
    await api.delete(`/api/lecture/${first.id}`).set("token", tokenFor(owner)).expect(200);
    expect(await LessonThread.distinct("lecture")).toEqual([second._id]);
});

test("deleting a course clears every course-scoped collection without touching other courses", async () => {
    const owner = await createUser("instructor");
    const course = await createCourse({ owner: owner._id });
    const other = await createCourse({ owner: owner._id });
    // Use minimal fixtures so adding required fields does not hide new collections from this check.
    const models = Object.values(mongoose.models).filter(model =>
        model.schema.path("course") && model.modelName !== "Lecture"
    );
    for (const model of models) {
        await model.collection.insertMany([course, other].map(({ _id }) => ({
            course: _id, user: owner._id, student: owner._id, batch: _id, session: _id,
            assignment: _id, code: _id.toString(),
        })));
    }
    await api.delete(`/api/course/${course.id}`).set("token", tokenFor(owner)).expect(200);
    for (const model of models) {
        expect(await model.distinct("course"), model.modelName).toEqual([other._id]);
    }
});
