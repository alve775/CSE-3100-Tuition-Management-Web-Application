import mongoose from "mongoose";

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
    role : {
        type : String,
        enum : ["user", "admin"],
        default : "user",
    },
    subscription : [
        {
            type : mongoose.Schema.Types.ObjectId,
            ref : "Courses",
        }
        ]
    },
    {
    timestamps : true,
    // Runs whenever a user is turned into JSON, e.g. by res.json(user)
    toJSON : {
        versionKey : false, // leaves out __v
        transform : (doc, json) => {
            delete json.password;
            return json;
        }
    }
    }
);

export const User = mongoose.model("User", schema);