import { findStoredFile } from "../middlewares/multer.js";
import { readDuration } from "../middlewares/videoDuration.js";
import { Lecture } from "../models/lecture.js";

// Lessons from before the website showed how long a video is don't have a length yet. This
// reads it from their videos, one after the other.
export const addMissingDurations = async () => {
    // null also finds the lessons without this field
    for await (const { _id, video } of Lecture.find({ duration: null }).select("video")) {
        const file = findStoredFile(video);
        const duration = file && (await readDuration(file));

        // Asks for the video once more: if a teacher has just replaced it, this is not its length.
        if (duration) await Lecture.updateOne({ _id, video }, { duration });
    }
};
