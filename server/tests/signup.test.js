import crypto from "crypto";
import jwt from "jsonwebtoken";
import { expect, test, vi } from "vitest";
import sendMail from "../middlewares/sendMail.js"; // the stand-in from setup.js
import app from "../app.js";
import { PendingUser } from "../models/pendingUser.js";
import { User } from "../models/user.js";
import { api, createUser, password } from "./helpers.js";

const newUser = { name: "Rafi", email: "rafi@example.com", password };

// Fills in the sign-up form. Returns what the user has afterwards: the token from
// the answer and the code from the email.
const register = async () => {
    const response = await api.post("/api/user/register").send(newUser).expect(200);
    const [, , { otp }] = sendMail.mock.lastCall;
    return { activationToken: response.body.activationToken, otp };
};

const verify = (signUp) => api.post("/api/user/verify").send(signUp);

test("only the isolated demo displays the OTP, even if a normal signup requests demo mode", async () => {
    const normal = await api.post("/api/user/register").send({ ...newUser, localDemo: true }).expect(200);
    expect(normal.body).not.toHaveProperty("demoCode");
    expect(sendMail).toHaveBeenCalledTimes(1);
    app.locals.localDemo = true;
    try {
        const { body } = await api.post("/api/user/register")
            .send({ ...newUser, email: "sample@example.test" }).expect(200);
        expect(sendMail).toHaveBeenCalledTimes(1);
        expect(body.demoCode).toMatch(/^\d{6}$/);
        await verify({ activationToken: body.activationToken, otp: body.demoCode }).expect(200);
    } finally {
        delete app.locals.localDemo;
    }
});

// Makes an activation token for the waiting sign-up, with a lifetime of our choice.
const signActivationToken = async (options) => {
    const { id } = await PendingUser.findOne();
    return jwt.sign({ pendingUserId: id }, process.env.Activation_secret, options);
};

// Makes every email fail like nodemailer does. `command` is the step that failed, and
// `responseCode` is the mail server's answer (missing if there was no answer).
const failEmails = (details) => {
    sendMail.mockRejectedValue(Object.assign(new Error("Fake mail failure"), details));
    vi.spyOn(console, "error").mockImplementation(() => {}); // keeps the test output short
};

const wrongCodeFor = ({ otp }) => (otp === "000000" ? "111111" : "000000");

test("a new user registers, verifies the emailed code and logs in", async () => {
    const signUp = await register();
    expect(sendMail.mock.lastCall[0]).toBe(newUser.email);

    await verify(signUp).expect(200);

    await api.post("/api/user/login").send({ email: newUser.email, password }).expect(200);
});

test("the activation token holds only an id, not the code or the password hash", async () => {
    const { activationToken } = await register();
    const pendingUser = await PendingUser.findOne();

    expect(jwt.decode(activationToken)).toEqual({
        pendingUserId: pendingUser.id,
        iat: expect.any(Number), // when it was made
        exp: expect.any(Number), // when it expires
    });
});

test("a wrong code gets 400 and creates no account", async () => {
    const signUp = await register();

    await verify({ ...signUp, otp: wrongCodeFor(signUp) }).expect(400);

    expect(await User.countDocuments()).toBe(0);
});

test("a code that starts with zeros keeps them and works", async () => {
    vi.spyOn(crypto, "randomInt").mockReturnValue(42);
    const signUp = await register();
    expect(signUp.otp).toBe("000042");

    await verify(signUp).expect(200);
});

test("the sixth attempt gets 429, even with the right code", async () => {
    const signUp = await register();
    for (let attempt = 1; attempt <= 5; attempt++) {
        await verify({ ...signUp, otp: wrongCodeFor(signUp) }).expect(400);
    }

    const response = await verify(signUp).expect(429);

    // The rate limit also answers 429, so check that this is the limit for one code.
    expect(response.body.message).toMatch(/too many wrong codes/i);
    expect(await User.countDocuments()).toBe(0);
});

// The time limit is checked twice: in the token and in the database.
// Each of these two tests lets only one of them expire.
test("an expired activation token gets 400", async () => {
    const { otp } = await register();
    const activationToken = await signActivationToken({ expiresIn: -1 });

    await verify({ activationToken, otp }).expect(400);
});

test("a code older than five minutes gets 400, even if the token is still valid", async () => {
    const { otp } = await register();
    const activationToken = await signActivationToken({ expiresIn: "1h" });

    vi.setSystemTime(Date.now() + 5 * 60 * 1000 + 1000);

    await verify({ activationToken, otp }).expect(400);
});

test("an activation token works only once", async () => {
    const signUp = await register();
    await verify(signUp).expect(200);

    await verify(signUp).expect(400);
});

test("registering an email that already has an account gets 409 and sends no email", async () => {
    const user = await createUser();

    await api.post("/api/user/register").send({ ...newUser, email: user.email }).expect(409);

    expect(sendMail).not.toHaveBeenCalled();
});

test("when two sign-ups use the same email, only the first to verify gets the account", async () => {
    const first = await register();
    const second = await register();

    await verify(first).expect(200);
    await verify(second).expect(409);

    expect(await User.countDocuments()).toBe(1);
});

test("an address the mail server refuses gets 422, and 429 after three tries", async () => {
    failEmails({ command: "RCPT TO", responseCode: 553 });
    const refused = { ...newUser, email: "a@b-.co" }; // validation allows this one
    for (let attempt = 1; attempt <= 3; attempt++) {
        await api.post("/api/user/register").send(refused).expect(422);
    }

    await api.post("/api/user/register").send(refused).expect(429);

    expect(sendMail).toHaveBeenCalledTimes(3);
    expect(await PendingUser.countDocuments()).toBe(0);
});

test("after five different refused addresses, every sign-up gets 429", async () => {
    failEmails({ command: "RCPT TO", responseCode: 550 });
    for (let attempt = 1; attempt <= 5; attempt++) {
        const email = `nobody${attempt}@example.com`;
        await api.post("/api/user/register").send({ ...newUser, email }).expect(422);
    }

    await api.post("/api/user/register").send(newUser).expect(429);
});

// These are not the visitor's fault, so they must not use up the sign-up limit.
test.each([
    ["a temporary refusal", { command: "RCPT TO", responseCode: 450 }],
    ["a failed login to the mail server", { command: "AUTH PLAIN", responseCode: 535 }],
    ["no connection to the mail server", { command: "CONN", code: "ESOCKET" }],
])("%s gets 500 every time, and signing up works afterwards", async (_, details) => {
    failEmails(details);
    for (let attempt = 1; attempt <= 5; attempt++) {
        await api.post("/api/user/register").send(newUser).expect(500);
    }
    expect(await PendingUser.countDocuments()).toBe(0);

    sendMail.mockReset(); // the mail server is back
    await register();
});
