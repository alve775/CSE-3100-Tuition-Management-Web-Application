import crypto from 'crypto';
import { User } from "../models/user.js";
import { PendingUser } from "../models/pendingUser.js";
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import sendMail from "../middlewares/sendMail.js";
import TryCatch from "../middlewares/TryCatch.js";


const OTP_LIFETIME_MINUTES = 5;
const MAX_OTP_ATTEMPTS = 5;

// Six random digits. It stays a string so that zeros at the start are kept.
const createOtp = () => crypto.randomInt(0, 1000000).toString().padStart(6, "0");

// A plain hash of a 6-digit code is easy to undo by trying all million codes.
// This hash also needs the secret, so a leaked database does not reveal the codes.
// The id makes the hash different for every sign-up, even if two get the same code.
const hashOtp = (otp, pendingUserId) => {
    return crypto
        .createHmac("sha256", process.env.Activation_secret)
        .update(`${pendingUserId}:${otp}`)
        .digest("hex");
};

const isCorrectOtp = (otp, pendingUser) => {
    if(typeof otp !== "string") return false;

    // Unlike ===, this takes the same time however many characters match,
    // so response times give no hints about the right code.
    return crypto.timingSafeEqual(
        Buffer.from(hashOtp(otp, pendingUser._id)),
        Buffer.from(pendingUser.otpHash)
    );
};

const register = TryCatch(async(req, res) => {
    const {email, name, password} = req.body;

    const existingUser = await User.findOne({email});
    if(existingUser) {
        return res.status(409).json({
            message: "User already exists",
        });
    }

    const otp = createOtp();

    const pendingUser = new PendingUser({
        name,
        email,
        password: await bcrypt.hash(password, 10),
        expiresAt: new Date(Date.now() + OTP_LIFETIME_MINUTES * 60 * 1000),
    });
    pendingUser.otpHash = hashOtp(otp, pendingUser._id);
    await pendingUser.save();

    try {
        if (!req.app.locals.localDemo) await sendMail(
            pendingUser.email,
            "Confirm your email",
            {
                name: pendingUser.name,
                otp,
                expiresInMinutes: OTP_LIFETIME_MINUTES,
            }
        );
    } catch (error) {
        // Without the email nobody can finish this sign-up, so remove it.
        // The details stay in our log because they describe our mail server.
        console.error("Could not send the OTP email:", error.message);
        await PendingUser.deleteOne({_id: pendingUser._id});

        // "RCPT TO" is the step where the mail server accepts or refuses the address. A code
        // from 500 to 599 means no for good, and 400 to 499 means try again later.
        // This must not be a 400 or 500: rateLimit.js doesn't count those as sign-up attempts,
        // so anyone could repeat it without end.
        if(error.command === "RCPT TO" && error.responseCode >= 500 && error.responseCode <= 599) {
            return res.status(422).json({
                message: "We could not send an email to this address. Please check it.",
            });
        }

        return res.status(500).json({
            message: "Could not send the verification email. Please try again later.",
        });
    }

    // Anyone can read what is inside a JWT, so it holds only the id.
    const activationToken = jwt.sign(
        {pendingUserId: pendingUser._id},
        process.env.Activation_secret,
        {expiresIn: `${OTP_LIFETIME_MINUTES}m`}
    );

    res.status(200).json({
        ...(req.app.locals.localDemo
            ? { message: "Use the local demo code", demoCode: otp }
            : { message: "OTP sent to your email" }),
        activationToken
    });
});

export const verifyUser = TryCatch(async(req, res) => {
    const {otp, activationToken} = req.body;
    const expiredMessage = "This code has expired or was already used. Please log in or register again.";

    let pendingUserId;
    try {
        // Throws if the token has expired, was changed or is missing
        ({pendingUserId} = jwt.verify(activationToken, process.env.Activation_secret));
    } catch {
        return res.status(400).json({
            message: expiredMessage,
        });
    }

    // Count the attempt before checking the code. MongoDB adds 1 in a single step,
    // so guesses sent at the same moment still get different attempt numbers.
    const pendingUser = await PendingUser.findOneAndUpdate(
        {_id: pendingUserId, expiresAt: {$gt: new Date()}},
        {$inc: {attempts: 1}},
        {returnDocument: "after"}
    ).select("+password +otpHash");

    if(!pendingUser) {
        return res.status(400).json({
            message: expiredMessage,
        });
    }

    if(pendingUser.attempts > MAX_OTP_ATTEMPTS) {
        return res.status(429).json({
            message: "Too many wrong codes. Please register again.",
        });
    }

    if(!isCorrectOtp(otp, pendingUser)) {
        return res.status(400).json({
            message: "Invalid OTP",
        });
    }

    try {
        await User.create({
            name: pendingUser.name,
            email: pendingUser.email,
            password: pendingUser.password
        });
    } catch (error) {
        // 11000 means the unique email is taken: another request made the account first
        if(error.code !== 11000) throw error;

        await PendingUser.deleteOne({_id: pendingUser._id});
        return res.status(409).json({
            message: "An account with this email already exists. Please log in.",
        });
    }

    await PendingUser.deleteOne({_id: pendingUser._id});
    res.status(200).json({
        message: "User registered successfully",
    });
});

export const alluser = TryCatch(async(req, res) => {
    // Oldest first. _id decides between equal dates, so the order never changes.
    const users = await User.find({}).sort({createdAt: 1, _id: 1});
    res.status(200).json(users);
});

const roleNames = {
    user: "a student",
    instructor: "an instructor",
    admin: "an admin",
};

export const updateRole = TryCatch(async(req, res) => {
    const {id} = req.params;
    const {role} = req.body;

    // Otherwise the only admin could lock everyone out of the admin work by mistake
    if(req.user._id.equals(id)) {
        return res.status(403).json({
            message: "You cannot change your own role",
        });
    }

    const user = await User.findByIdAndUpdate(id, {role}, {returnDocument: "after"});
    if(!user) {
        return res.status(404).json({
            message: "No account with this id",
        });
    }

    res.json({
        message: `${user.name} is now ${roleNames[role]}`,
        user,
    });
});

// loginUser compares with this when nobody has the email. Comparing is slow on purpose,
// so skipping it would answer faster and show which emails have an account.
// The 10 must be the same as in register, or the time would be different again.
const dummyHash = bcrypt.hashSync("nobody has this password", 10);

export const loginUser = TryCatch(async(req, res) => {
    const{email, password} = req.body;

    // The model hides the password hash by default, so ask for it here to compare
    const user = await User.findOne({email}).select("+password");
    const isCorrectPassword = await bcrypt.compare(password, user ? user.password : dummyHash);

    // One answer for both mistakes, so nobody can find out which emails have an account
    if(!user || !isCorrectPassword) {
        return res.status(401).json({
            message: "Wrong email or password"
        });
    }

    const token = jwt.sign({_id: user._id, version: user.sessionVersion}, process.env.JWT_SECRET,{
        expiresIn: "15d"
    });
    res.json({
        message: `Welcome back ${user.name}`,
        token,
        user
    });
});

export const myProfile = (req, res) => {
    // isAuth has just loaded this user from the database
    res.json({user: req.user});
};

export default register;
