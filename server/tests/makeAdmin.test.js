import { execFile } from "child_process";
import os from "os";
import path from "path";
import mongoose from "mongoose";
import { describe, expect, test } from "vitest";
import { User } from "../models/user.js";
import { promoteToAdmin } from "../scripts/promoteToAdmin.js";
import { createUser } from "./helpers.js";

const roleOf = async (user) => (await User.findById(user._id)).role;

describe("the function", () => {
    test("makes the account an admin", async () => {
        const user = await createUser();
        const other = await createUser("user", { email: "other@example.com" });

        const result = await promoteToAdmin(user.email);

        expect(result).toEqual({ ok: true, message: "user@example.com is now an admin." });
        expect(await roleOf(user)).toBe("admin");
        expect(await roleOf(other)).toBe("user");
    });

    test("an unknown email changes nothing", async () => {
        const user = await createUser();

        const result = await promoteToAdmin("nobody@example.com");

        expect(result.ok).toBe(false);
        expect(result.message).toContain("nobody@example.com");
        expect(await roleOf(user)).toBe("user");
    });
});

// Runs the real command as its own process. It gets the address of the test database, and
// it starts in a folder without a .env file, so it can never read the real one.
describe("the command", () => {
    const run = (args, DB) =>
        new Promise((resolve) => {
            const script = path.join(import.meta.dirname, "..", "scripts", "makeAdmin.js");
            const options = { cwd: os.tmpdir(), env: { PATH: process.env.PATH, DB } };
            execFile(process.execPath, [script, ...args], options, (error, stdout, stderr) => {
                resolve({ exitCode: error ? error.code : 0, output: stdout + stderr });
            });
        });

    const testDatabase = () => {
        const { host, port, name } = mongoose.connection;
        return `mongodb://${host}:${port}/${name}`;
    };

    test("a known email: success", async () => {
        const user = await createUser();

        const { exitCode, output } = await run([user.email], testDatabase());

        expect(output.trim()).toBe("user@example.com is now an admin.");
        expect(exitCode).toBe(0);
        expect(await roleOf(user)).toBe("admin");
    });

    test("an unknown email: exit code 1", async () => {
        const { exitCode, output } = await run(["nobody@example.com"], testDatabase());

        expect(output).toContain("nobody@example.com");
        expect(exitCode).toBe(1);
    });

    test("no email: explains how to use it, exit code 1", async () => {
        const { exitCode, output } = await run([], testDatabase());

        expect(output).toContain("npm run make-admin -- you@example.com");
        expect(exitCode).toBe(1);
    });

    test("no database: says so without printing the address, exit code 1", async () => {
        // Nothing listens on port 1. The command tries for 5 seconds before it gives up.
        const address = "mongodb://rafi:secret-password@127.0.0.1:1/tuition";

        const { exitCode, output } = await run(["user@example.com"], address);

        expect(output).toContain("Could not");
        expect(output).not.toContain("secret-password");
        expect(output).not.toContain("127.0.0.1");
        expect(exitCode).toBe(1);
    }, 20_000);
});
