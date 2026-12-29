import { describe, expect, test, vi } from "vitest";
import { User } from "../models/user.js";
import { api, createUser, password, tokenFor } from "./helpers.js";

const getProfile = (token) => api.get("/api/user/me").set("token", token);
const getAllUsers = (token) => api.get("/api/user/all-user").set("token", token);

describe("login token", () => {
    test("a missing token gets 401", async () => {
        await api.get("/api/user/me").expect(401);
    });

    test("a token signed with another secret gets 401", async () => {
        const user = await createUser();

        await getProfile(tokenFor(user, { secret: "a guess" })).expect(401);
    });

    test("an expired token gets 401", async () => {
        const user = await createUser();

        await getProfile(tokenFor(user, { expiresIn: -1 })).expect(401);
    });

    test("the token of a deleted user gets 401", async () => {
        const user = await createUser();
        await user.deleteOne();

        await getProfile(tokenFor(user)).expect(401);
    });

    // The frontend logs people out on 401, so a server problem must not look like one.
    test("a database failure gets 500, not 401", async () => {
        const user = await createUser();
        vi.spyOn(User, "findById").mockRejectedValue(new Error("private database details"));
        vi.spyOn(console, "error").mockImplementation(() => {}); // keeps the output clean

        const response = await getProfile(tokenFor(user)).expect(500);

        expect(response.text).not.toContain("private database details");
    });
});

describe("list of all users", () => {
    test("a normal user gets 403", async () => {
        const user = await createUser();

        await getAllUsers(tokenFor(user)).expect(403);
    });

    test("an admin gets the list", async () => {
        const admin = await createUser("admin");
        const user = await createUser();

        const response = await getAllUsers(tokenFor(admin)).expect(200);

        const emails = response.body.map((person) => person.email);
        expect(emails.sort()).toEqual([admin.email, user.email]);
    });
});

describe("password hashes stay on the server", () => {
    // Every bcrypt hash starts with $2
    const expectNoHash = (response) => {
        expect(response.text).toContain("admin@example.com"); // the user is in the answer
        expect(response.text).not.toContain("$2");
        expect(response.text).not.toContain('"password"');
    };

    test("in the login answer", async () => {
        const { email } = await createUser("admin");

        expectNoHash(await api.post("/api/user/login").send({ email, password }).expect(200));
    });

    test("in the profile", async () => {
        const admin = await createUser("admin");

        expectNoHash(await getProfile(tokenFor(admin)).expect(200));
    });

    test("in the list of all users", async () => {
        const admin = await createUser("admin");

        expectNoHash(await getAllUsers(tokenFor(admin)).expect(200));
    });
});
