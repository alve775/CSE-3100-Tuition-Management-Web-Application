import { expect, test } from "vitest";
import { api } from "./helpers.js";

// Express normally answers errors with an HTML page. Our frontend needs JSON.
const onlyAMessage = { message: expect.any(String) };

test("an unknown address gets 404 with a JSON message", async () => {
    const response = await api.get("/api/nothing-here").expect(404);

    expect(response.body).toEqual(onlyAMessage);
});

test("malformed JSON gets 400 with a JSON message that does not repeat the request", async () => {
    const response = await api
        .post("/api/user/login")
        .type("json")
        .send('{"password": my-secret}')
        .expect(400);

    expect(response.body).toEqual(onlyAMessage);
    expect(response.text).not.toContain("my-secret");
});
