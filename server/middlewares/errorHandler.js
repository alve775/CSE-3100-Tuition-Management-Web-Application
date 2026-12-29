import { STATUS_CODES } from "http";
import mongoose from "mongoose";

const { ValidationError, CastError } = mongoose.Error;

// For errors caused by the request itself. Returns the status and message to send,
// or undefined if the error is not the client's fault.
// The messages are our own, because error.message can contain private details. For
// broken JSON it even quotes a part of the request, which could be a password.
const getClientError = (error) => {
    // These two come from express.json()
    if (error.type === "entity.parse.failed") {
        return { status: 400, message: "The request is not valid JSON" };
    }
    if (error.type === "entity.too.large") {
        return { status: 413, message: "The request is too large" };
    }

    // These come from the database models. Usually validate.js finds the problem first.
    if (error instanceof ValidationError) {
        const fields = Object.keys(error.errors).join(", ");
        return { status: 400, message: `Missing or invalid: ${fields}` };
    }
    if (error instanceof CastError) {
        return { status: 400, message: `Invalid value for ${error.path}` };
    }
    // MongoDB's code for a value that must be unique but is already taken
    if (error.code === 11000) {
        return { status: 409, message: "This already exists" };
    }

    // Express gives its other errors about bad requests a status from 400 to 499,
    // for example 400 "Bad Request" for an address it can't decode.
    if (error.status >= 400 && error.status < 500) {
        return { status: error.status, message: STATUS_CODES[error.status] ?? "Bad Request" };
    }
};

// Runs when no route matched the request.
export const notFound = (req, res) => {
    res.status(404).json({
        message: "This address does not exist on the server",
    });
};

// Answers every error in the app. Express knows this is an error handler because
// it has four parameters, so keep `next` even if you stop using it.
export const errorHandler = (error, req, res, next) => {
    // A part of the answer was already sent, so it's too late for another one.
    // Express then closes the connection, and the client sees that something broke.
    if (res.headersSent) return next(error);

    let answer = getClientError(error);

    if (!answer) {
        // Our own fault. The details are only for our log. Log the stack and not the whole
        // error, because database errors can also contain the document, with its password hash.
        console.error(`${req.method} ${req.path} failed:`, error.stack || error);
        answer = { status: 500, message: "Something went wrong on the server. Please try again later." };
    }

    // .type() is needed because a failed image request has already set an image type
    res.status(answer.status).type("json").json({
        message: answer.message,
    });
};
