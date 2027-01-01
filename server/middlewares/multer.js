import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import multer from 'multer'
import {v4 as uuid} from 'uuid'

// Paths start from this file, so they work from whatever folder the server is started in.
const middlewaresDir = path.dirname(fileURLToPath(import.meta.url));
const serverDir = process.env.TUITION_DEMO_ROOT || path.join(middlewaresDir, "..");
const uploadsDir = path.join(serverDir, "uploads");

// Course images are public: app.js serves this folder at /uploads/images.
export const imagesDir = path.join(uploadsDir, "images");

// Lecture videos are private: never serve this folder publicly.
const videosDir = path.join(uploadsDir, "videos");

fs.mkdirSync(imagesDir, { recursive: true });
fs.mkdirSync(videosDir, { recursive: true });

// Allowed file types, and the extension each one is saved with.
const imageTypes = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};
const videoTypes = {
    "video/mp4": "mp4",
    "video/webm": "webm",
};

const createUpload = (folder, allowedTypes, maxSizeInMB) => {
    const upload = multer({
        storage: multer.diskStorage({
            destination: folder,
            filename(req, file, cb) {
                cb(null, `${uuid()}.${allowedTypes[file.mimetype]}`);
            },
        }),
        limits: { fileSize: maxSizeInMB * 1024 * 1024 },
        fileFilter(req, file, cb) {
            if (allowedTypes[file.mimetype]) {
                return cb(null, true);
            }
            const allowed = Object.values(allowedTypes).join(", ");
            cb(new Error(`Wrong file type. Allowed types: ${allowed}`));
        },
    }).single("file");

    // Run the upload ourselves, so a problem is answered with JSON
    // instead of Express's HTML error page.
    return (req, res, next) => {
        upload(req, res, (error) => {
            if (!error) return next();

            if (error.code === "LIMIT_FILE_SIZE") {
                return res.status(413).json({
                    message: `File is too large. The limit is ${maxSizeInMB} MB`,
                });
            }

            // Only system errors (disk full, no permission) have "syscall".
            // Those are the server's fault, and their message contains private paths.
            if (error.syscall) {
                console.error(error);
                return res.status(500).json({
                    message: "Could not save the file",
                });
            }

            res.status(400).json({
                message: error.message,
            });
        });
    };
};

export const uploadImage = createUpload(imagesDir, imageTypes, 5);
export const uploadVideo = createUpload(videosDir, videoTypes, 500);

// A file that can't be deleted is no reason to fail: the request itself has worked.
// So this only writes it in the log.
const deleteFile = async (file) => {
    try {
        await fs.promises.unlink(file);
    } catch (error) {
        console.error("Could not delete upload:", error.message);
    }
};

// Removes an uploaded file that ended up not being used. Takes req.file.
export const deleteUpload = async (file) => {
    if (file) await deleteFile(file.path);
};

// The database stores files as "uploads/videos/name.mp4". These three work with that path.

// From req.file to that path. Undefined if no file was sent.
export const storedPath = (file) =>
    file && path.relative(serverDir, file.path).split(path.sep).join("/");

// From that path to the place on this computer. Undefined for everything outside the
// uploads folder, so a strange value in the database can never touch another file.
export const findStoredFile = (stored) => {
    if (!stored) return undefined;
    const file = path.resolve(serverDir, stored);
    return file.startsWith(uploadsDir + path.sep) ? file : undefined;
};

export const deleteStoredFile = async (stored) => {
    const file = findStoredFile(stored);
    if (file) await deleteFile(file);
};
