import mongoose from "mongoose";

// While the database is down, a request fails after 5 seconds. The default is 30.
const options = { serverSelectionTimeoutMS: 5000 };

// Those 5 seconds also count for the very first connection. The database may still be
// starting then, so try 6 times. Other errors, like a wrong password, stop at once.
const connect = async (triesLeft = 6) => {
    try {
        await mongoose.connect(process.env.DB, options);
    } catch (error) {
        const isUnreachable = error instanceof mongoose.Error.MongooseServerSelectionError;
        if (!isUnreachable || triesLeft === 1) throw error;
        await connect(triesLeft - 1);
    }
};

export const connectDB = async () => {
    console.log("Connecting to MongoDB...");
    try {
        await connect();
        console.log("Connected to MongoDB");
    }
    catch(error) {
        // Some driver versions quote the whole connection string, password included.
        const message = error.message.replaceAll(process.env.DB, "[hidden]");
        console.error("Could not connect to MongoDB: " + message);
        process.exit(1);
    }
}
