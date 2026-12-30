import { describe, expect, test } from "vitest";
import { User } from "../models/user.js";
import { api, createUser, tokenFor, unknownId } from "./helpers.js";

const setRole = (token, userId, role) =>
    api.put(`/api/user/${userId}/role`).set("token", token).send({ role });

const roleOf = async (user) => (await User.findById(user._id)).role;

describe("changing a role", () => {
    test.each([
        ["user", "instructor", "Rafi is now an instructor"],
        ["user", "admin", "Rafi is now an admin"],
        ["instructor", "user", "Rafi is now a student"],
        ["instructor", "admin", "Rafi is now an admin"],
        ["admin", "user", "Rafi is now a student"],
        ["admin", "instructor", "Rafi is now an instructor"],
    ])("an admin turns %s into %s", async (before, after, message) => {
        const admin = await createUser("admin", { name: "Mina" });
        const person = await createUser(before, { email: "rafi@example.com" });

        const { body } = await setRole(tokenFor(admin), person.id, after).expect(200);

        expect(body.message).toBe(message);
        expect(body.user).toMatchObject({ _id: person.id, email: person.email, role: after });
        expect(await roleOf(person)).toBe(after);
    });

    test("the answer holds no password hash", async () => {
        const admin = await createUser("admin");
        const person = await createUser();

        const { text } = await setRole(tokenFor(admin), person.id, "instructor").expect(200);

        expect(text).toContain(person.email);
        expect(text).not.toContain("$2"); // every bcrypt hash starts with this
        expect(text).not.toContain('"password"');
    });

    test("it works at once, without logging in again", async () => {
        const admin = await createUser("admin");
        const person = await createUser();
        const token = tokenFor(person); // made while they were a student

        await setRole(tokenFor(admin), person.id, "instructor").expect(200);

        await api.get("/api/teach/courses").set("token", token).expect(200);
    });

    test.each([
        ["an unknown role", { role: "owner" }],
        ["no role", {}],
        ["a database query", { role: { $ne: "user" } }],
    ])("%s gets 400", async (_, body) => {
        const admin = await createUser("admin");
        const person = await createUser();

        const response = await api
            .put(`/api/user/${person.id}/role`)
            .set("token", tokenFor(admin))
            .send(body)
            .expect(400);

        expect(response.body).toEqual({
            message: "Role must be user, instructor or admin",
            errors: [{ field: "role", message: "Role must be user, instructor or admin" }],
        });
        expect(await roleOf(person)).toBe("user");
    });

    test("only the role changes, whatever else is sent", async () => {
        const admin = await createUser("admin");
        const person = await createUser();

        await api
            .put(`/api/user/${person.id}/role`)
            .set("token", tokenFor(admin))
            .send({ role: "instructor", email: "new@example.com", password: "new-password" })
            .expect(200);

        const saved = await User.findById(person._id).select("+password");
        expect(saved.email).toBe(person.email);
        expect(saved.password).toBe(person.password);
    });

    test("an unknown account gets 404", async () => {
        const admin = await createUser("admin");

        const { body } = await setRole(tokenFor(admin), unknownId, "instructor").expect(404);

        expect(body).toEqual({ message: "No account with this id" });
    });

    test("a malformed id gets 400", async () => {
        const admin = await createUser("admin");

        await setRole(tokenFor(admin), "not-an-id", "instructor").expect(400);
    });

    // Without this, the last admin could lock everyone out of the admin work.
    test("an admin cannot change their own role, however the id is written", async () => {
        const admin = await createUser("admin");

        for (const id of [admin.id, admin.id.toUpperCase()]) {
            const { body } = await setRole(tokenFor(admin), id, "user").expect(403);
            expect(body).toEqual({ message: "You cannot change your own role" });
        }
        expect(await roleOf(admin)).toBe("admin");
    });

    test.each(["user", "instructor"])("a %s gets 403, also for their own account", async (role) => {
        const person = await createUser(role);
        const other = await createUser("user", { email: "other@example.com" });

        await setRole(tokenFor(person), person.id, "admin").expect(403);
        await setRole(tokenFor(person), other.id, "admin").expect(403);

        expect(await roleOf(person)).toBe(role);
        expect(await roleOf(other)).toBe("user");
    });

    test("a visitor gets 401", async () => {
        const person = await createUser();

        await api.put(`/api/user/${person.id}/role`).send({ role: "admin" }).expect(401);

        expect(await roleOf(person)).toBe("user");
    });
});

describe("the list of all accounts", () => {
    test("an instructor gets 403 and a visitor 401", async () => {
        const instructor = await createUser("instructor");

        await api.get("/api/user/all-user").set("token", tokenFor(instructor)).expect(403);
        await api.get("/api/user/all-user").expect(401);
    });

    test("it is a plain list with the oldest first, and the unused field is gone", async () => {
        const admin = await createUser("admin");
        const older = await createUser("user");
        // Accounts from before this change still have `subscription` in the database.
        await User.collection.updateOne(
            { _id: older._id },
            { $set: { subscription: [], createdAt: new Date("2025-01-01") } }
        );

        const { body } = await api.get("/api/user/all-user").set("token", tokenFor(admin)).expect(200);

        expect(body.map(({ email }) => email)).toEqual([older.email, admin.email]);
        expect(body[0]).not.toHaveProperty("subscription");
    });
});
