import mongoose from "mongoose";

// "user" is a student. What each role may do is decided in middlewares/isAuth.js
// and middlewares/courseAccess.js.
export const roles = ["user", "instructor", "admin"];

const schema = new mongoose.Schema({
    name : {
        type : String,
        required : true
    },
    email : {
        type : String,
        required : true,
        unique : true
    },
    password : {
        type : String,
        required : true,
        // Queries skip the hash unless they ask for it with .select("+password")
        select : false
    },
    recoveryHash: { type: String, select: false },
    sessionVersion: { type: Number, default: 0 },
    role : {
        type : String,
        enum : roles,
        default : "user",
    }
    },
    {
    timestamps : true,
    // Runs whenever a user is turned into JSON, e.g. by res.json(user)
    toJSON : {
        versionKey : false, // leaves out __v
        transform : (doc, json) => {
            delete json.password;
            delete json.recoveryHash;
            delete json.sessionVersion;
            // Accounts made before December 2026 still have this field, which nothing uses
            delete json.subscription;
            return json;
        }
    }
    }
);

export const User = mongoose.model("User", schema);
