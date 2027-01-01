import { expect, it } from "vitest";
import { api, createUser, password, tokenFor } from "./helpers.js";

const issue = (token, value = password) =>
    api.post("/api/user/recovery-code").set("token", token).send({ password: value });
const reset = (email, code) =>
    api.post("/api/user/reset-password").send({ email, code, password: "replacement-password" });

it("requires a valid session and the current password to replace a recovery code", async () => {
    const user = await createUser();
    await issue("no").expect(401);
    await issue(tokenFor(user), "wrong").expect(403);
    const { body } = await issue(tokenFor(user)).expect(200);
    expect(body.code).toMatch(/^([A-F0-9]{4}-){7}[A-F0-9]{4}$/);
    const profile = await api.get("/api/user/me").set("token", tokenFor(user)).expect(200);
    expect(profile.body.user).not.toHaveProperty("recoveryHash");
    await issue(tokenFor(user)).expect(200);
    await reset(user.email, body.code).expect(400);
});

it("consumes the right account's code once and expires its earlier sessions", async () => {
    const user = await createUser();
    const token = tokenFor(user);
    const { body: { code } } = await issue(token).expect(200);
    await reset("other@example.org", code).expect(400);
    await reset(user.email, { $ne: null }).expect(400);
    const results = await Promise.all([reset(user.email, code), reset(user.email, code)]);
    expect(results.map(r => r.status).sort()).toEqual([200, 400]);
    await api.get("/api/user/me").set("token", token).expect(401);
    await api.post("/api/user/login").send({ email: user.email, password }).expect(401);
    const login = await api.post("/api/user/login").send({ email: user.email, password: "replacement-password" }).expect(200);
    await api.get("/api/user/me").set("token", login.body.token).expect(200);
});
