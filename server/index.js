// Keep this import first. Imports run in order, so this fills process.env
// from .env before any other file is loaded.
import 'dotenv/config';
import app from './app.js';
import { checkEnv } from './config/env.js';
import { connectDB } from './database/db.js';

checkEnv();

// Start accepting requests only once the database is ready.
await connectDB();

const port = process.env.PORT;

app.listen(port, () => {
    console.log('Server is running on http://localhost:' + port);
});
