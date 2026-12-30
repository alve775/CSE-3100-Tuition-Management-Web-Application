import { once } from "events";
import http from "http";
import { expect, vi } from "vitest";
import app from "../app.js";
import { lectureFields, uploadedFiles } from "./helpers.js";

// Supertest sends a whole request at once. This is a client on a slow line: it sends the
// first half of a video over a real connection and waits until the server is saving it.
// Then the test can do something else, and call one of these:
//   finish()  sends the second half, and returns { status, body }
//   cut()     breaks the connection
// At the end, call stop() to stop the server.
export const startUpload = async (method, address, token) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(lectureFields)) form.append(name, value);
    form.append("file", new Blob([Buffer.alloc(1_000_000)], { type: "video/mp4" }), "big.mp4");

    // Response knows how to write a form as bytes
    const encoded = new Response(form);
    const bytes = Buffer.from(await encoded.arrayBuffer());
    const half = Math.floor(bytes.length / 2);

    const server = app.listen(0, "127.0.0.1"); // 0 means: any free port
    await once(server, "listening");

    const filesBefore = uploadedFiles().length;
    const request = http.request({
        host: "127.0.0.1",
        port: server.address().port,
        method,
        path: address,
        headers: {
            token,
            "Content-Type": encoded.headers.get("Content-Type"),
            "Content-Length": bytes.length,
        },
    });
    const answered = once(request, "response");
    answered.catch(() => {}); // cut() makes this fail, on purpose
    request.write(bytes.subarray(0, half));
    await vi.waitFor(() => expect(uploadedFiles()).toHaveLength(filesBefore + 1), { interval: 10 });

    return {
        port: server.address().port,
        finish: async () => {
            request.end(bytes.subarray(half));
            const [response] = await answered;
            return { status: response.statusCode, body: JSON.parse((await response.toArray()).join("")) };
        },
        cut: () => request.destroy(),
        stop: () => {
            server.closeAllConnections();
            server.close();
        },
    };
};
