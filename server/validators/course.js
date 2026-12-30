import { z } from "zod";
import { idParams, number, text } from "./fields.js";

export const courseIdParams = idParams("course");
export const lectureIdParams = idParams("lesson");

// Fields that are not listed here never reach the controller. So nobody can send an
// `owner` and give a course to somebody else.
// The labels are the words on the website's form, because the errors are shown there.
export const courseBody = z.object({
    title: text("Title", 200),
    description: text("Description", 5000),
    category: text("Category", 100),
    createdBy: text("Teacher", 100),
    price: number("Price", (n) => n.min(0, "Price must be 0 or more")),
    duration: number("Length", (n) => n.positive("Length must be more than 0")),
});

export const lectureBody = z.object({
    title: text("Title", 200),
    description: text("Description", 5000),
});
