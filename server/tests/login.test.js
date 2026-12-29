import { expect, test, vi } from "vitest";
import { User } from "../models/user.js";
import { api, createUser, password } from "./helpers.js";

const login = (body) => api.post("/api/user/login").send(body);

test("the right password gets a token that works", async () => {
    const user = await createUser();

    const response = await login({ email: user.email, password }).expect(200);

    await api.get("/api/user/me").set("token", response.body.token).expect(200);
});

test("an unknown email and a wrong password get the same 401 answer", async () => {
    const user = await createUser();

    const unknownEmail = await login({ email: "nobody@example.com", password }).expect(401);
    const wrongPassword = await login({ email: user.email, password: "wrong" }).expect(401);

    expect(unknownEmail.body).toEqual(wrongPassword.body);
});

test("a database query instead of an email gets 400", async () => {
    await createUser();

    // In MongoDB this means "any email that is not null", so it would match every user.
    await login({ email: { $ne: null }, password }).expect(400);
});

test("after 10 failed logins, even the right password gets 429", async () => {
    const user = await createUser();
    for (let attempt = 1; attempt <= 10; attempt++) {
        await login({ email: user.email, password: "wrong" }).expect(401);
    }

    await login({ email: user.email, password }).expect(429);
});

test("database failures get 500 and do not use up the login limit", async () => {
    const user = await createUser();
    vi.spyOn(console, "error").mockImplementation(() => {}); // keeps the test output short
    const query = vi.spyOn(User.collection, "findOne").mockRejectedValue(new Error("Fake database failure"));
    for (let attempt = 1; attempt <= 10; attempt++) {
        await login({ email: user.email, password }).expect(500);
    }
    expect(query).toHaveBeenCalledTimes(10);

    query.mockRestore(); // the database is back
    await login({ email: user.email, password }).expect(200);
});
