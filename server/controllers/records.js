import TryCatch from "../middlewares/TryCatch.js";
import {
    Certificate,
    generateCertificateCode,
} from "../models/certificate.js";
import { Courses } from "../models/course.js";
import { Enrollment } from "../models/enrollment.js";
import { Lecture, lectureOrder } from "../models/lecture.js";
import { User } from "../models/user.js";

// Derives completion strictly from the course's current lessons so deleted lessons never
// inflate progress and courses with 0 lessons are never treated as completed.
const deriveProgress = (lectures, doneIds) => {
    const currentIds = lectures.map(({ id }) => id);
    const ticks = new Set((doneIds ?? []).map(String));
    const done = currentIds.filter((id) => ticks.has(id));
    const total = currentIds.length;
    const completed = total > 0 && done.length === total;
    const percent = total > 0 ? Math.round((done.length / total) * 100) : 0;
    const next = currentIds.find((id) => !ticks.has(id)) ?? currentIds[0] ?? null;

    return {
        lessons: total,
        doneCount: done.length,
        done,
        completed,
        percent,
        next,
    };
};

// Formats public certificate data with zero private account fields (no email, userId, role).
const formatPublicCertificate = ({ certificate, user, course, currentLessonCount, allCurrentLessonsCompleted }) => ({
    code: certificate.code,
    recipientName: user.name,
    courseId: course._id.toString(),
    courseTitle: course.title,
    courseCategory: course.category,
    instructorName: course.createdBy,
    courseDuration: course.duration,
    lessonCount: certificate.lessonCount,
    currentLessonCount,
    allCurrentLessonsCompleted,
    issuedAt: certificate.issuedAt,
});

// GET /api/passport
// Returns the signed-in reader's reading passport, derived live from real enrollments and
// current lessons across every enrolled course.
export const getPassport = TryCatch(async (req, res) => {
    const enrollments = await Enrollment.find({ user: req.user._id }).sort({ createdAt: -1, _id: -1 });
    const enrolledCourseIds = enrollments.map(({ course }) => course);

    const [courses, lectures, certificates] = enrolledCourseIds.length
        ? await Promise.all([
            Courses.find({ _id: { $in: enrolledCourseIds } })
                .select("title category createdBy duration"),
            Lecture.find({ course: { $in: enrolledCourseIds } })
                .select("course duration")
                .sort(lectureOrder),
            Certificate.find({ user: req.user._id, course: { $in: enrolledCourseIds } })
                .select("course code issuedAt lessonCount"),
        ])
        : [[], [], []];

    const courseById = new Map(courses.map((course) => [course.id, course]));
    const lecturesByCourse = Map.groupBy(lectures, ({ course }) => course.toString());
    const certByCourse = new Map(certificates.map((cert) => [cert.course.toString(), cert]));

    const entries = [];
    let completedCourses = 0;
    let inProgressCourses = 0;
    let notStartedCourses = 0;
    let lessonsCompleted = 0;
    let totalLessons = 0;
    let certificatesIssued = 0;

    for (const enrollment of enrollments) {
        const courseId = enrollment.course.toString();
        const course = courseById.get(courseId);
        // Skip orphaned enrollments whose course has been deleted.
        if (!course) continue;

        const courseLectures = lecturesByCourse.get(courseId) ?? [];
        const progress = deriveProgress(courseLectures, enrollment.done);
        const cert = certByCourse.get(courseId) ?? null;

        if (progress.completed) {
            completedCourses++;
        } else if (progress.doneCount > 0) {
            inProgressCourses++;
        } else {
            notStartedCourses++;
        }

        lessonsCompleted += progress.doneCount;
        totalLessons += progress.lessons;
        if (cert) certificatesIssued++;

        entries.push({
            course: {
                _id: course._id,
                title: course.title,
                category: course.category,
                createdBy: course.createdBy,
                duration: course.duration,
            },
            enrolledAt: enrollment.createdAt,
            lessons: progress.lessons,
            doneCount: progress.doneCount,
            percent: progress.percent,
            completed: progress.completed,
            next: progress.next,
            certificate: cert
                ? {
                    code: cert.code,
                    issuedAt: cert.issuedAt,
                }
                : null,
        });
    }

    const enrolledCourses = entries.length;
    const completionRate = enrolledCourses > 0
        ? Math.round((completedCourses / enrolledCourses) * 100)
        : 0;

    res.json({
        reader: {
            name: req.user.name,
            memberSince: req.user.createdAt ?? null,
        },
        summary: {
            enrolledCourses,
            completedCourses,
            inProgressCourses,
            notStartedCourses,
            lessonsCompleted,
            totalLessons,
            certificatesIssued,
            completionRate,
        },
        entries,
    });
});

// POST /api/passport/courses/:id/certificate
// Issues (or returns existing) verifiable opaque certificate ID for a completed course.
export const issueCertificate = TryCatch(async (req, res) => {
    const course = req.course;
    const enrollment = req.enrollment;

    const lectures = await Lecture.find({ course: course._id })
        .select("_id")
        .sort(lectureOrder);
    const progress = deriveProgress(lectures, enrollment.done);

    if (!progress.completed) {
        return res.status(409).json({
            message: progress.lessons === 0
                ? "This course has no lessons yet, so a certificate cannot be issued"
                : "Complete all lessons in this course to earn a certificate",
        });
    }

    let certificate = await Certificate.findOne({
        user: req.user._id,
        course: course._id,
    });
    let created = false;

    if (!certificate) {
        for (let attempt = 0; attempt < 5; attempt++) {
            try {
                certificate = await Certificate.create({
                    code: generateCertificateCode(),
                    user: req.user._id,
                    course: course._id,
                    lessonCount: progress.lessons,
                    issuedAt: new Date(),
                });
                created = true;
                break;
            } catch (error) {
                if (error.code !== 11000) throw error;
                // Either a concurrent request already issued this user's certificate for this
                // course, or an astronomically rare code collision happened.
                const existing = await Certificate.findOne({
                    user: req.user._id,
                    course: course._id,
                });
                if (existing) {
                    certificate = existing;
                    break;
                }
            }
        }
    }

    if (!certificate) {
        return res.status(500).json({
            message: "Could not issue a certificate right now. Please try again.",
        });
    }

    // Re-check that the course wasn't deleted mid-request.
    if (!(await Courses.exists({ _id: course._id }))) {
        if (created) await Certificate.deleteOne({ _id: certificate._id });
        return res.status(404).json({
            message: "No course with this id",
        });
    }

    res.status(created ? 201 : 200).json({
        message: created ? "Certificate issued" : "Certificate ready",
        certificate: formatPublicCertificate({
            certificate,
            user: req.user,
            course,
            currentLessonCount: progress.lessons,
            allCurrentLessonsCompleted: progress.completed,
        }),
    });
});

// GET /api/certificates/:code
// Public certificate lookup by opaque verification ID. Returns no private user fields.
export const verifyCertificate = TryCatch(async (req, res) => {
    const certificate = await Certificate.findOne({ code: req.params.code });
    if (!certificate) {
        return res.status(404).json({
            message: "No certificate found with this ID",
        });
    }

    const [user, course, enrollment, lectures] = await Promise.all([
        User.findById(certificate.user).select("name"),
        Courses.findById(certificate.course).select("title category createdBy duration"),
        Enrollment.findOne({ user: certificate.user, course: certificate.course }).select("done"),
        Lecture.find({ course: certificate.course }).select("_id").sort(lectureOrder),
    ]);

    // If the underlying course, user, or enrollment no longer exists, do not verify an orphan.
    if (!user || !course || !enrollment) {
        return res.status(404).json({
            message: "No certificate found with this ID",
        });
    }

    const progress = deriveProgress(lectures, enrollment.done);

    res.json({
        certificate: formatPublicCertificate({
            certificate,
            user,
            course,
            currentLessonCount: progress.lessons,
            allCurrentLessonsCompleted: progress.completed,
        }),
    });
});

// GET /api/teach/courses/:id/analytics
// Authorized course-owner/admin analytics derived live from real enrollments and current lessons.
// Exposes aggregate progress and per-lesson breakdown only — never learner emails or PII.
export const getCourseAnalytics = TryCatch(async (req, res) => {
    const course = req.course;

    const [lectures, enrollments] = await Promise.all([
        Lecture.find({ course: course._id })
            .select("title duration createdAt")
            .sort(lectureOrder),
        Enrollment.find({ course: course._id })
            .select("user done createdAt")
            .sort({ createdAt: 1, _id: 1 }),
    ]);

    const enrolledUserIds = enrollments.map(({ user }) => user);
    const certificatesIssued = enrolledUserIds.length
        ? await Certificate.countDocuments({
            course: course._id,
            user: { $in: enrolledUserIds },
        })
        : 0;

    const lectureIds = lectures.map(({ id }) => id);
    const totalLessons = lectureIds.length;
    const perLessonCounts = new Map(lectureIds.map((id) => [id, 0]));

    let activeStudents = 0;
    let completedStudents = 0;
    let inProgressStudents = 0;
    let notStartedStudents = 0;
    let totalLessonCompletions = 0;
    let percentSum = 0;

    const distribution = {
        notStarted: 0,
        early: 0,
        halfway: 0,
        completed: 0,
    };

    const enrollmentsByMonth = new Map();

    for (const enrollment of enrollments) {
        const progress = deriveProgress(lectures, enrollment.done);
        totalLessonCompletions += progress.doneCount;
        percentSum += progress.percent;

        for (const doneId of progress.done) {
            perLessonCounts.set(doneId, (perLessonCounts.get(doneId) ?? 0) + 1);
        }

        if (progress.doneCount > 0) activeStudents++;

        if (progress.completed) {
            completedStudents++;
            distribution.completed++;
        } else if (progress.doneCount === 0) {
            notStartedStudents++;
            distribution.notStarted++;
        } else {
            inProgressStudents++;
            if (progress.percent < 50) {
                distribution.early++;
            } else {
                distribution.halfway++;
            }
        }

        if (enrollment.createdAt) {
            const date = new Date(enrollment.createdAt);
            const monthKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
            enrollmentsByMonth.set(monthKey, (enrollmentsByMonth.get(monthKey) ?? 0) + 1);
        }
    }

    const enrolledStudents = enrollments.length;
    const completionRate = enrolledStudents > 0
        ? Math.round((completedStudents / enrolledStudents) * 100)
        : 0;
    const averageProgress = enrolledStudents > 0 && totalLessons > 0
        ? Math.round(percentSum / enrolledStudents)
        : 0;

    let knownDurationCount = 0;
    let totalDurationSeconds = 0;
    for (const lecture of lectures) {
        if (typeof lecture.duration === "number" && Number.isFinite(lecture.duration)) {
            totalDurationSeconds += lecture.duration;
            knownDurationCount++;
        }
    }

    let previousCompleted = null;
    const lessonStats = lectures.map((lecture, index) => {
        const completedCount = perLessonCounts.get(lecture.id) ?? 0;
        const lessonRate = enrolledStudents > 0
            ? Math.round((completedCount / enrolledStudents) * 100)
            : 0;
        const dropOffCount = previousCompleted === null
            ? 0
            : Math.max(0, previousCompleted - completedCount);
        previousCompleted = completedCount;

        return {
            _id: lecture._id,
            position: index + 1,
            title: lecture.title,
            duration: typeof lecture.duration === "number" ? lecture.duration : null,
            completedCount,
            completionRate: lessonRate,
            dropOffCount,
        };
    });

    const enrollmentTrend = [...enrollmentsByMonth.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-6)
        .map(([month, count]) => ({ month, count }));

    res.json({
        course: {
            _id: course._id,
            title: course.title,
            category: course.category,
            createdBy: course.createdBy,
            duration: course.duration,
            createdAt: course.createdAt,
        },
        summary: {
            enrolledStudents,
            activeStudents,
            completedStudents,
            inProgressStudents,
            notStartedStudents,
            certificatesIssued,
            completionRate,
            averageProgress,
            totalLessons,
            totalLessonCompletions,
            totalDurationSeconds: knownDurationCount > 0 ? totalDurationSeconds : null,
        },
        progressDistribution: [
            { key: "notStarted", label: "Not started", count: distribution.notStarted },
            { key: "early", label: "1–49%", count: distribution.early },
            { key: "halfway", label: "50–99%", count: distribution.halfway },
            { key: "completed", label: "Completed", count: distribution.completed },
        ],
        enrollmentTrend,
        lessons: lessonStats,
    });
});
