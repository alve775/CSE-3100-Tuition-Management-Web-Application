import { z } from "zod";
import { number, text } from "./fields.js";

// For every route with :id in its path. A MongoDB id is 24 hexadecimal characters.
export const courseIdParams = z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid course id"),
});

export const courseBody = z.object({
    title: text("Title", 200),
    description: text("Description", 5000),
    category: text("Category", 100),
    createdBy: text("Creator name", 100),
    price: number("Price", (n) => n.min(0, "Price must be 0 or more")),
    duration: number("Duration", (n) => n.positive("Duration must be more than 0")),
});

export const lectureBody = z.object({
    title: text("Title", 200),
    description: text("Description", 5000),
});
