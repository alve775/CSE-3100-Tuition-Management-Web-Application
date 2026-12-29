import { defineConfig } from "vitest/config";

export default defineConfig({
    // Vitest normally reads the .env file in this folder. Ours holds real passwords,
    // and the tests never need them, so don't look for .env files at all.
    envDir: false,
    test: {
        include: ["tests/**/*.test.js"],
        setupFiles: ["./tests/setup.js"],
    },
});
