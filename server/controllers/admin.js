import TryCatch from "../middlewares/TryCatch.js";
import { deleteUpload } from "../middlewares/multer.js";
import { Courses } from "../models/course.js";
import { Lecture } from "../models/lecture.js";

export const createCourse = TryCatch(async(req, res) => {
    const image = req.file;

    if(!image) {
        return res.status(400).json({
            message: "Please upload a course image"
        });
    }

    const {title, description, category, createdBy, duration, price} = req.body;

    try {
        await Courses.create({
            title,
            description,
            category,
            createdBy,
            image: `uploads/images/${image.filename}`,
            duration,
            price
        });
    } catch (error) {
        await deleteUpload(image);
        throw error; // errorHandler.js sends the error response
    }

    res.status(201).json({
        message: "Course Created Successfully",
    }) 
});

export const addLecture = TryCatch(async(req, res) => {
    const video = req.file;
    let lecture;

    try {
        const course = await Courses.findById(req.params.id);

        if(!course) {
            // The video was saved before we could check the course.
            await deleteUpload(video);
            return res.status(404).json({
                message: "No course with this id"
            }); 
        }

        if(!video) {
            return res.status(400).json({
                message: "Please upload a lecture video"
            });
        }

        const {title, description} = req.body; 

        lecture = await Lecture.create({
            title,
            description,
            video: `uploads/videos/${video.filename}`,
            course: course._id //req.params.id
        });
    } catch (error) {
        await deleteUpload(video);
        throw error; // errorHandler.js sends the error response
    }

    res.status(201).json({
        message: "Lecture Added",
        lecture,
    });
});
