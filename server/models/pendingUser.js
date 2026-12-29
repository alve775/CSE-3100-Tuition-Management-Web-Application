import mongoose from "mongoose";

// A sign-up that is still waiting for its emailed code.
// It becomes a real User only after the code has been checked.
const schema = new mongoose.Schema({
    name : {
        type : String,
        required : true
    },
    // Not unique on purpose: every registration gets its own document, so nobody
    // can overwrite someone else's sign-up by registering the same email again.
    email : {
        type : String,
        required : true
    },
    password : {
        type : String,
        required : true,
        // Queries skip both hashes unless they ask for them with .select()
        select : false
    },
    otpHash : {
        type : String,
        required : true,
        select : false
    },
    // How many times a code has been tried for this sign-up
    attempts : {
        type : Number,
        default : 0
    },
    expiresAt : {
        type : Date,
        required : true
    }
    },
    {
    // Runs whenever a pending user is turned into JSON, e.g. by res.json()
    toJSON : {
        versionKey : false, // leaves out __v
        transform : (doc, json) => {
            delete json.password;
            delete json.otpHash;
            return json;
        }
    }
    }
);

// MongoDB deletes each document once its expiresAt time has passed. It only looks
// about once a minute, so verifyUser checks expiresAt as well.
schema.index({ expiresAt : 1 }, { expireAfterSeconds : 0 });

export const PendingUser = mongoose.model("PendingUser", schema);
