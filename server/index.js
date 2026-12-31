// Keep this import first. Imports run in order, so this fills process.env
// from .env before any other file is loaded.
import 'dotenv/config';
import app from './app.js';
import { checkEnv } from './config/env.js';
import { addMissingDurations } from './database/addMissingDurations.js';
import { connectDB } from './database/db.js';

checkEnv();

// Start accepting requests only once the database is ready.
await connectDB();

const port = process.env.PORT;
const host = process.env.BIND_HOST || 'localhost';

const server = app.listen(port, host, () => {
    console.log(`Server is running on http://${host}:${port}`);
});

// Node stops a request that takes longer than 5 minutes to arrive. A video of 500 MB
// over a slow line needs more time, so allow one hour (in milliseconds).
server.requestTimeout = 60 * 60 * 1000;

// The website works without these lengths, so nobody has to wait for them.
addMissingDurations().catch((error) => {
    console.error("Could not add the lengths of the videos:", error);
});
