import { deleteUpload } from "./multer.js";

// Checks a request against zod schemas before it reaches the controller.
// Use it in a route like this: validate({ params: someSchema, body: someSchema })
// You can pass one of them or both.
export const validate = (schemas) => async (req, res, next) => {
    const errors = [];

    for (const part of ["params", "body"]) {
        if (!schemas[part]) continue;

        const result = schemas[part].safeParse(req[part]);

        if (result.success) {
            // Use the checked values from now on. Fields the schema doesn't know are gone.
            req[part] = result.data;
        } else {
            for (const issue of result.error.issues) {
                errors.push({ field: issue.path.join("."), message: issue.message });
            }
        }
    }

    if (errors.length === 0) return next();

    // On upload routes the file is already saved by now, so don't leave it behind.
    await deleteUpload(req.file);

    res.status(400).json({
        message: errors[0].message, // one sentence for the toast
        errors, // every problem, with its field name
    });
};
