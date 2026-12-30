import { once } from "events";
import fs from "fs";
import http from "http";
import path from "path";
import jwt from "jsonwebtoken";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import app from "../app.js";
import { Lecture } from "../models/lecture.js";
import { api, createCourse, createLecture, createUser, saveFile, tokenFor } from "./helpers.js";

const content = "0123456789abcdefghij"; // the "video", so we can see which bytes arrive
const expired = { message: "This video link has expired. Please reload the page." };

let owner, course, lecture;

beforeEach(async () => {
    owner = await createUser("instructor");
    course = await createCourse({ owner: owner._id });
    lecture = await createLecture(course, { video: saveFile("videos", "one.mp4", content) });
});

// The address that the lesson page puts in <video src>
const videoAddress = async (one = lecture) => {
    const { body } = await api.get(`/api/lecture/${one.id}`).set("token", tokenFor(owner)).expect(200);
    return `/${body.video}`;
};
const keyIn = (address) => new URLSearchParams(address.split("?")[1]).get("key");
const getVideo = (key, one = lecture) => api.get(`/api/lecture/${one.id}/video`).query({ key });

describe("playing a video", () => {
    test("the whole file, without a login token", async () => {
        const response = await api.get(await videoAddress()).expect(200);

        expect(response.body.toString()).toBe(content);
        expect(response.headers).toMatchObject({
            "content-type": "video/mp4",
            "accept-ranges": "bytes",
            "cache-control": "private",
            // The website is on another origin, and without this browsers refuse the video
            "cross-origin-resource-policy": "cross-origin",
        });
    });

    test.each([
        ["bytes=5-9", "56789", "bytes 5-9/20"],
        ["bytes=15-", "fghij", "bytes 15-19/20"],
        ["bytes=-3", "hij", "bytes 17-19/20"],
    ])("a part of it (%s) gets 206 with exactly those bytes", async (range, bytes, contentRange) => {
        const response = await api.get(await videoAddress()).set("Range", range).expect(206);

        expect(response.body.toString()).toBe(bytes);
        expect(response.headers["content-range"]).toBe(contentRange);
    });

    test("a part after the end gets 416 as JSON", async () => {
        const { body } = await api.get(await videoAddress()).set("Range", "bytes=50-").expect(416);

        expect(body).toEqual({ message: expect.any(String) });
    });

    test("a file that is missing on disk gets 404 as JSON", async () => {
        const address = await videoAddress();
        fs.unlinkSync(path.join(import.meta.dirname, "..", lecture.video));

        const { body } = await api.get(address).expect(404);

        expect(body).toEqual({ message: expect.any(String) });
    });

    test("a path outside the uploads folder gets 404", async () => {
        const address = await videoAddress();
        await Lecture.updateOne({ _id: lecture._id }, { video: "uploads/../package.json" });

        await api.get(address).expect(404);
    });

    test("a deleted lesson gets 404, even with a good key", async () => {
        const address = await videoAddress();
        await lecture.deleteOne();

        const { body } = await api.get(address).expect(404);

        expect(body).toEqual({ message: "No lesson with this id" });
    });

    test("a malformed id gets 400", async () => {
        await api.get("/api/lecture/not-an-id/video").expect(400);
    });
});

describe("the key", () => {
    const sign = (options, secret = process.env.JWT_SECRET) =>
        jwt.sign({}, secret, { subject: lecture.id, audience: "video", expiresIn: "6h", ...options });

    test("works for 6 hours", async () => {
        const { exp, iat } = jwt.decode(keyIn(await videoAddress()));

        expect(exp - iat).toBe(6 * 60 * 60);
    });

    test("a key made like ours works, so the tests below fail for the right reason", async () => {
        await getVideo(sign()).expect(200);
    });

    test.each([
        ["no key", () => undefined],
        ["not a key at all", () => "abc"],
        ["a key signed with another secret", () => sign({}, "a guess")],
        ["an expired key", () => sign({ expiresIn: -1 })],
        ["a key for something else", () => sign({ audience: "picture" })],
        ["two keys", () => [sign(), sign()]],
        ["the login token of the owner", () => tokenFor(owner)],
    ])("%s gets 403", async (_, makeKey) => {
        const { body } = await getVideo(makeKey()).expect(403);

        expect(body).toEqual(expired);
    });

    test("the key of one lesson does not open another of the same course", async () => {
        const other = await createLecture(course, { video: saveFile("videos", "two.mp4") });

        const { body } = await getVideo(keyIn(await videoAddress()), other).expect(403);

        expect(body).toEqual(expired);
    });

    test("it is not a login token", async () => {
        const key = keyIn(await videoAddress());

        for (const address of ["/api/user/me", "/api/my/courses", `/api/lecture/${lecture.id}`]) {
            const { body } = await api.get(address).set("token", key).expect(401);
            expect(body).toEqual({ message: "Your session has expired. Please log in again." });
        }
    });
});

describe("the rate limits", () => {
    const limitOf = (response) => response.headers.ratelimit.split(", ").slice(0, 2);

    test("videos have their own limit and do not use up the general one", async () => {
        const address = await videoAddress(); // the first request of the general limit
        await api.get(address).set("Range", "bytes=0-1").expect(206);
        // Express accepts this spelling too, so it must not get around the limit
        const video = await api.get(address.replace("/api/", "/API//")).expect(200);

        const other = await api.get("/api/course/all").expect(200);

        expect(limitOf(video)).toEqual(["limit=5000", "remaining=4998"]);
        expect(limitOf(other)).toEqual(["limit=1000", "remaining=998"]);
    });

    test("without a good key it counts as well", async () => {
        await getVideo("abc").expect(403);

        expect(limitOf(await getVideo("abc").expect(403))).toEqual(["limit=5000", "remaining=4998"]);
    });
});

// Browsers do this all the time while somebody jumps around in a video.
describe("the browser cancels", () => {
    let server;

    beforeEach(async () => {
        server = app.listen(0, "127.0.0.1"); // 0 means: any free port
        await once(server, "listening");
    });

    afterEach(() => {
        app.set("env", "test");
        server.closeAllConnections();
        server.close();
    });

    test("nothing goes to the error log, and the server goes on", async () => {
        // Too big for the buffers between server and client, so the server is still sending
        const big = saveFile("videos", "big.mp4", Buffer.alloc(30_000_000));
        await Lecture.updateOne({ _id: lecture._id }, { video: big });
        const address = await videoAddress();
        app.set("env", "development"); // Express logs nothing in tests, and we want to see it
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        const closed = new Promise((resolve) => {
            server.once("request", (req, res) => res.once("close", () => resolve(res)));
        });

        const request = http.get({ host: "127.0.0.1", port: server.address().port, path: address });
        const [response] = await once(request, "response");
        response.on("error", () => {});
        await once(response, "data");
        request.destroy();

        expect((await closed).writableFinished).toBe(false); // it really was half way
        await new Promise((resolve) => setTimeout(resolve, 50)); // time for a late error
        expect(log).not.toHaveBeenCalled();
        await api.get(address).set("Range", "bytes=0-9").expect(206);
    });
});
