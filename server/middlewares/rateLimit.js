import express from "express";
import { MemoryStore, rateLimit } from "express-rate-limit";

// The counters are kept in memory: a restart clears them, and two copies of the
// server would each count on their own. Several copies need a shared store (Redis).
const stores = [];

// max:       how many requests are allowed in each period
// minutes:   how long a period lasts
// message:   start of the error message, before "Please try again in..."
// key:       who the counter belongs to. Without it, each IP address has its own.
// dontCount: gets the response, and returns true if the request should not use up the limit
const createLimit = ({ max, minutes, message, key, dontCount }) => {
    const store = new MemoryStore();
    stores.push(store);

    return rateLimit({
        store,
        limit: max,
        windowMs: minutes * 60 * 1000,
        keyGenerator: key,

        // Every request is counted when it arrives, so sending many at the same moment
        // doesn't help. If dontCount says so, it is taken off again after the response.
        // (The library calls that a "successful" request.)
        // The same goes for our own failures (500 and up), or a database or mail outage
        // would lock people out. That answer never tells if a password was right, so it
        // is no free guess. Somebody who disconnects before the answer stays counted.
        skipSuccessfulRequests: Boolean(dontCount),
        requestWasSuccessful: dontCount && ((req, res) => res.statusCode >= 500 || dontCount(res)),

        // Send the RateLimit and RateLimit-Policy headers, not the old X-RateLimit ones
        standardHeaders: "draft-7",
        legacyHeaders: false,

        // Sent with status 429
        message: (req) => {
            const minutesLeft = Math.max(1, Math.ceil((req.rateLimit.resetTime - Date.now()) / 60000));
            return {
                message: `${message} Please try again in about ${minutesLeft} ${minutesLeft === 1 ? "minute" : "minutes"}.`,
            };
        },
    });
};

// Different spellings of one address must share one counter, or changing a letter to a
// capital would be enough to get around the limit. Only the counter uses this version.
const emailKey = (req) => {
    const email = req.body?.email;

    // This runs before validation, so the email can be missing or not even text.
    // Those requests all share one counter.
    if (typeof email !== "string") return "no email";

    let [name, domain] = email.toLowerCase().replace(/\s/g, "").split("@");

    // Mail for rafi+anything@example.com arrives in the inbox of rafi@example.com
    name = name.split("+")[0];

    // Gmail also ignores dots, and googlemail.com is another name for gmail.com
    if (domain === "gmail.com" || domain === "googlemail.com") {
        name = name.replaceAll(".", "");
        domain = "gmail.com";
    }

    return `${name}@${domain}`;
};

// A loose limit for the whole API. Many students can share one IP address at school.
const generalLimit = createLimit({
    max: 1000,
    minutes: 15,
    message: "Too many requests.",
});

// A browser asks for a video in many small parts, and again after every jump. A class that
// watches together would use up the general limit, so videos are counted on their own.
const videoLimit = createLimit({
    max: 5000,
    minutes: 15,
    message: "Too many video requests.",
});

// Mount this at /api. It is a router for the reason that is explained at the end of this
// file. next("router") leaves it, so a video never reaches the general limit.
export const apiLimit = express.Router();
apiLimit.get("/lecture/:id/video", videoLimit, (req, res, next) => next("router"));
apiLimit.use(generalLimit);

const tooManyLogins = "Too many failed login attempts.";
const isSuccess = (res) => res.statusCode < 400;

const loginLimitPerIp = createLimit({
    max: 10,
    minutes: 15,
    message: tooManyLogins,
    dontCount: isSuccess,
});

// Stops an attacker who guesses one person's password from many IP addresses.
// While this limit is reached, the real owner can't log in either, so it is much higher
// than the limit per IP: one attacker on one IP can't reach it and lock somebody out.
const loginLimitPerEmail = createLimit({
    max: 30,
    minutes: 15,
    message: tooManyLogins,
    key: emailKey,
    dontCount: isSuccess,
});

const tooManySignUps = "Too many sign-up attempts.";
// Validation answers 400 before any email is sent, so typing mistakes are free
const isInvalidForm = (res) => res.statusCode === 400;

const registerLimitPerIp = createLimit({
    max: 5,
    minutes: 60,
    message: tooManySignUps,
    dontCount: isInvalidForm,
});

// Stops anyone from filling one person's inbox with our emails
const registerLimitPerEmail = createLimit({
    max: 3,
    minutes: 60,
    message: tooManySignUps,
    key: emailKey,
    dontCount: isInvalidForm,
});

const verifyLimitPerIp = createLimit({
    max: 20,
    minutes: 15,
    message: "Too many verification attempts.",
});

// Mount this at /api, before the routes. It is a router with the same paths as
// routes/user.js because Express then matches both in exactly the same way. With
// app.use("/api/user/login", ...) the address /api//user/login would skip the limit.
// The IP limit comes first, so a blocked IP can't use up the limit of someone's email.
const router = express.Router();

router.post("/user/login", loginLimitPerIp, loginLimitPerEmail);
router.post("/user/recovery-code", loginLimitPerIp);
router.post("/user/reset-password", loginLimitPerIp, loginLimitPerEmail);
router.post("/user/register", registerLimitPerIp, registerLimitPerEmail);
router.post("/user/verify", verifyLimitPerIp);

export default router;

// For tests: sets every counter back to zero, for example in beforeEach().
// The limits themselves stay on.
export const resetRateLimits = () => Promise.all(stores.map((store) => store.resetAll()));
