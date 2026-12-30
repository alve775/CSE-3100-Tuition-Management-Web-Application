// Makes an existing account an admin. Run it in the server folder:
//   npm run make-admin -- you@example.com
import "dotenv/config"; // fills process.env from .env
import mongoose from "mongoose";
import { promoteToAdmin } from "./promoteToAdmin.js";

const email = process.argv[2]?.trim();

// exitCode instead of process.exit(), so that "finally" can still close the connection.
// 1 tells the terminal that it did not work.
if (!email) {
    console.error("Which account? Write its email at the end: npm run make-admin -- you@example.com");
    process.exitCode = 1;
} else {
    try {
        await mongoose.connect(process.env.DB, {
            serverSelectionTimeoutMS: 5000,
            autoIndex: false, // the server makes the indexes, not this script
        });

        const { ok, message } = await promoteToAdmin(email);
        if (ok) {
            console.log(message);
        } else {
            console.error(message);
            process.exitCode = 1;
        }
    } catch {
        // Don't print the error itself: it can contain the address of the database,
        // and that has a password in it.
        console.error("Could not use the database, so nothing was changed. Check that MongoDB is running and that DB in server/.env is right.");
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}
