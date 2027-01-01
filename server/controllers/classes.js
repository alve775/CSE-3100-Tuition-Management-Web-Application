import TryCatch from "../middlewares/TryCatch.js";
import { editableBy } from "../middlewares/courseAccess.js";
import { ClassAttendance } from "../models/classAttendance.js";
import { ClassBatch } from "../models/classBatch.js";
import { ClassFeeRecord } from "../models/classFeeRecord.js";
import { ClassSession } from "../models/classSession.js";
import { Courses, courseOrder } from "../models/course.js";
import { Enrollment } from "../models/enrollment.js";
import { GuardianLink } from "../models/guardianLink.js";
import { Lecture } from "../models/lecture.js";
import { User } from "../models/user.js";
import { classScores } from "./classScores.js";
import { classDate } from "./classDate.js";

const isTeacher = (user) => user?.role === "admin" || user?.role === "instructor";

const canEditCourse = (user, course) => {
    if (!user || !course) return false;
    if (user.role === "admin") return true;
    return user.role === "instructor" && Boolean(course.owner) && user._id.equals(course.owner);
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const roundMoney = (value) => Math.round(value * 100) / 100;

const toUserSummary = (user) =>
    user
        ? {
              _id: user._id,
              name: user.name,
              email: user.email,
          }
        : null;

const toCourseSummary = (course) =>
    course
        ? {
              _id: course._id,
              title: course.title,
              category: course.category,
              createdBy: course.createdBy,
          }
        : null;

const toBatchSummaryForManager = (batch, course, members, sessionCount = 0) => ({
    _id: batch._id,
    name: batch.name,
    classroom: batch.classroom,
    description: batch.description,
    course: toCourseSummary(course),
    memberCount: members.length,
    members: members.map(toUserSummary),
    sessionCount,
    createdAt: batch.createdAt,
});

// Never includes other students' PII in student/guardian views.
const toBatchSummaryForViewer = (batch, course, memberCount) => ({
    _id: batch._id,
    name: batch.name,
    classroom: batch.classroom,
    description: batch.description,
    course: toCourseSummary(course),
    memberCount,
    createdAt: batch.createdAt,
});


const getActiveGuardianLink = (guardianId, studentId) =>
    GuardianLink.findOne({
        student: studentId,
        guardian: guardianId,
        status: "active",
    });

// Returns only batches where `studentId` is a member AND enrolled in an existing course.
const getStudentBatchesAndCourses = async (studentId) => {
    const enrollments = await Enrollment.find({ user: studentId }).select("course done createdAt");
    if (enrollments.length === 0) {
        return { batches: [], courseMap: new Map(), enrollmentByCourse: new Map() };
    }

    const enrolledCourseIds = enrollments.map((e) => e.course);
    const courses = await Courses.find({ _id: { $in: enrolledCourseIds } })
        .select("title category createdBy owner")
        .sort(courseOrder);
    const courseMap = new Map(courses.map((c) => [c._id.toString(), c]));
    const existingCourseIds = courses.map((c) => c._id);

    const enrollmentByCourse = new Map(
        enrollments
            .filter((e) => courseMap.has(e.course.toString()))
            .map((e) => [e.course.toString(), e])
    );

    if (existingCourseIds.length === 0) {
        return { batches: [], courseMap, enrollmentByCourse };
    }

    const batches = await ClassBatch.find({
        members: studentId,
        course: { $in: existingCourseIds },
    }).sort({ createdAt: 1, _id: 1 });

    return { batches, courseMap, enrollmentByCourse };
};

// Returns enrolled member User docs for a batch, filtering out anyone no longer enrolled
// or deleted from the Users collection.
const getEnrolledBatchMembers = async (batch) => {
    if (!batch.members || batch.members.length === 0) return [];
    const enrollments = await Enrollment.find({
        course: batch.course,
        user: { $in: batch.members },
    }).select("user");
    const enrolledIds = enrollments.map((e) => e.user);
    if (enrolledIds.length === 0) return [];
    return User.find({ _id: { $in: enrolledIds } })
        .select("name email")
        .sort({ name: 1, _id: 1 });
};

// Resolves managed batches for an instructor/admin, verifying course edit rights.
const resolveManagedBatches = async (user, batchId) => {
    if (!isTeacher(user)) {
        return { error: { status: 403, message: "Only instructors and admins can manage classes" } };
    }

    const courses = await Courses.find(editableBy(user))
        .select("title category createdBy owner")
        .sort(courseOrder);
    const courseMap = new Map(courses.map((c) => [c._id.toString(), c]));

    if (batchId) {
        const batch = await ClassBatch.findById(batchId);
        if (!batch) {
            return { error: { status: 404, message: "No batch with this id" } };
        }
        const course = await Courses.findById(batch.course).select("title category createdBy owner");
        if (!course) {
            return { error: { status: 404, message: "No course with this id" } };
        }
        if (!canEditCourse(user, course)) {
            return { error: { status: 403, message: "This is not your course" } };
        }
        courseMap.set(course._id.toString(), course);
        return { batches: [batch], courseMap };
    }

    const courseIds = courses.map((c) => c._id);
    const batches =
        courseIds.length > 0
            ? await ClassBatch.find({ course: { $in: courseIds } }).sort({ createdAt: 1, _id: 1 })
            : [];

    return { batches, courseMap };
};

// Shared scope resolver for schedule, fees, and reports endpoints.
const resolveScope = async (req, { scope, batchId, studentId }) => {
    const resolvedScope = scope ?? "student";

    if (resolvedScope === "manage") {
        const managed = await resolveManagedBatches(req.user, batchId);
        if (managed.error) return managed;
        return {
            scope: "manage",
            targetStudentId: studentId ?? null,
            ward: null,
            batches: managed.batches,
            courseMap: managed.courseMap,
        };
    }

    if (resolvedScope === "guardian") {
        if (!studentId) {
            return { error: { status: 400, message: "Select a linked student for guardian view" } };
        }
        const link = await getActiveGuardianLink(req.user._id, studentId);
        if (!link) {
            return {
                error: {
                    status: 403,
                    message: "You do not have active guardian access for this student",
                },
            };
        }
        const ward = await User.findById(studentId).select("name email");
        if (!ward) {
            return { error: { status: 404, message: "Linked student account no longer exists" } };
        }
        const { batches, courseMap, enrollmentByCourse } = await getStudentBatchesAndCourses(
            ward._id
        );
        let filteredBatches = batches;
        if (batchId) {
            const match = batches.find((b) => b._id.toString() === batchId);
            if (!match) {
                return { error: { status: 403, message: "You do not have access to this batch" } };
            }
            filteredBatches = [match];
        }
        return {
            scope: "guardian",
            targetStudentId: ward._id.toString(),
            ward: toUserSummary(ward),
            batches: filteredBatches,
            courseMap,
            enrollmentByCourse,
        };
    }

    // Student scope (self only)
    if (studentId && studentId !== req.user._id.toString()) {
        return { error: { status: 403, message: "You can only view your own class records" } };
    }

    const { batches, courseMap, enrollmentByCourse } = await getStudentBatchesAndCourses(
        req.user._id
    );
    let filteredBatches = batches;
    if (batchId) {
        const match = batches.find((b) => b._id.toString() === batchId);
        if (!match) {
            return { error: { status: 403, message: "You do not have access to this batch" } };
        }
        filteredBatches = [match];
    }

    return {
        scope: "student",
        targetStudentId: req.user._id.toString(),
        ward: null,
        batches: filteredBatches,
        courseMap,
        enrollmentByCourse,
    };
};

// Loads a batch and its course, verifying the logged-in user can edit that course.
const loadEditableBatch = async (req, batchId) => {
    const batch = await ClassBatch.findById(batchId);
    if (!batch) {
        return { error: { status: 404, message: "No batch with this id" } };
    }
    const course = await Courses.findById(batch.course).select("title category createdBy owner");
    if (!course) {
        return { error: { status: 404, message: "No course with this id" } };
    }
    if (!canEditCourse(req.user, course)) {
        return { error: { status: 403, message: "This is not your course" } };
    }
    return { batch, course };
};

const summarizeFees = (records) => {
    let totalAmount = 0;
    let totalPaid = 0;
    let totalBalance = 0;
    const counts = { unpaid: 0, partial: 0, paid: 0, waived: 0 };

    for (const record of records) {
        counts[record.status] = (counts[record.status] ?? 0) + 1;
        if (record.status !== "waived") {
            totalAmount += record.amount;
            totalBalance += Math.max(0, record.amount - record.paidAmount);
        }
        totalPaid += record.paidAmount;
    }

    return {
        totalAmount: roundMoney(totalAmount),
        totalPaid: roundMoney(totalPaid),
        totalBalance: roundMoney(totalBalance),
        counts,
    };
};

// GET /api/classes/overview
export const getOverview = TryCatch(async (req, res) => {
    const canManage = isTeacher(req.user);

    // 1. Managed courses & batches (for instructors/admins only)
    let managedCourses = [];
    let managedBatches = [];

    if (canManage) {
        const courses = await Courses.find(editableBy(req.user))
            .select("title category createdBy owner")
            .sort(courseOrder);
        const courseIds = courses.map((c) => c._id);
        const courseMap = new Map(courses.map((c) => [c._id.toString(), c]));

        const [enrollments, batches, sessionCounts] = await Promise.all([
            courseIds.length > 0
                ? Enrollment.find({ course: { $in: courseIds } }).select("course user")
                : [],
            courseIds.length > 0
                ? ClassBatch.find({ course: { $in: courseIds } }).sort({ createdAt: 1, _id: 1 })
                : [],
            courseIds.length > 0
                ? ClassSession.aggregate([
                      { $match: { course: { $in: courseIds } } },
                      { $group: { _id: "$batch", count: { $sum: 1 } } },
                  ])
                : [],
        ]);

        const enrolledByCourse = new Map();
        for (const enrollment of enrollments) {
            const key = enrollment.course.toString();
            if (!enrolledByCourse.has(key)) enrolledByCourse.set(key, new Set());
            enrolledByCourse.get(key).add(enrollment.user.toString());
        }

        const batchCountByCourse = new Map();
        const allMemberIds = new Set();
        for (const batch of batches) {
            const key = batch.course.toString();
            batchCountByCourse.set(key, (batchCountByCourse.get(key) ?? 0) + 1);
            for (const memberId of batch.members) {
                allMemberIds.add(memberId.toString());
            }
        }

        const memberDocs =
            allMemberIds.size > 0
                ? await User.find({ _id: { $in: [...allMemberIds] } })
                      .select("name email")
                      .sort({ name: 1, _id: 1 })
                : [];
        const userMap = new Map(memberDocs.map((u) => [u._id.toString(), u]));
        const sessionCountMap = new Map(sessionCounts.map((s) => [s._id.toString(), s.count]));

        managedCourses = courses.map((course) => {
            const id = course._id.toString();
            return {
                _id: course._id,
                title: course.title,
                category: course.category,
                createdBy: course.createdBy,
                enrolledCount: enrolledByCourse.get(id)?.size ?? 0,
                batchCount: batchCountByCourse.get(id) ?? 0,
            };
        });

        managedBatches = batches.map((batch) => {
            const courseKey = batch.course.toString();
            const enrolledSet = enrolledByCourse.get(courseKey) ?? new Set();
            const activeMembers = batch.members
                .map((id) => id.toString())
                .filter((id) => enrolledSet.has(id) && userMap.has(id))
                .map((id) => userMap.get(id));

            return toBatchSummaryForManager(
                batch,
                courseMap.get(courseKey),
                activeMembers,
                sessionCountMap.get(batch._id.toString()) ?? 0
            );
        });
    }

    // 2. Student's own batches (enrolled + member)
    const { batches: studentBatches, courseMap: studentCourseMap } =
        await getStudentBatchesAndCourses(req.user._id);

    const myBatches = studentBatches.map((batch) =>
        toBatchSummaryForViewer(
            batch,
            studentCourseMap.get(batch.course.toString()),
            batch.members.length
        )
    );

    // 3. Guardian links (granted by me, and wards who granted access to me)
    const [grantedLinks, wardLinks] = await Promise.all([
        GuardianLink.find({ student: req.user._id })
            .populate("guardian", "name email")
            .sort({ status: 1, createdAt: -1 }),
        GuardianLink.find({ guardian: req.user._id, status: "active" })
            .populate("student", "name email")
            .sort({ createdAt: -1 }),
    ]);

    const guardians = grantedLinks
        .filter((link) => link.guardian)
        .map((link) => ({
            _id: link._id,
            guardian: toUserSummary(link.guardian),
            label: link.label,
            status: link.status,
            createdAt: link.createdAt,
            revokedAt: link.revokedAt,
        }));

    const validWardLinks = wardLinks.filter((link) => link.student);
    const wards = await Promise.all(
        validWardLinks.map(async (link) => {
            const { batches: wardBatches, courseMap: wardCourseMap } =
                await getStudentBatchesAndCourses(link.student._id);
            return {
                _id: link._id,
                student: toUserSummary(link.student),
                label: link.label,
                createdAt: link.createdAt,
                batches: wardBatches.map((batch) =>
                    toBatchSummaryForViewer(
                        batch,
                        wardCourseMap.get(batch.course.toString()),
                        batch.members.length
                    )
                ),
            };
        })
    );

    res.json({
        canManage,
        today: classDate(),
        managedCourses,
        managedBatches,
        myBatches,
        guardians,
        wards,
    });
});

// GET /api/classes/courses/:courseId/students
export const getCourseStudents = TryCatch(async (req, res) => {
    const course = await Courses.findById(req.params.courseId).select("title owner");
    if (!course) {
        return res.status(404).json({ message: "No course with this id" });
    }
    if (!canEditCourse(req.user, course)) {
        return res.status(403).json({ message: "This is not your course" });
    }

    const enrollments = await Enrollment.find({ course: course._id })
        .populate("user", "name email")
        .sort({ createdAt: 1, _id: 1 });

    const students = enrollments
        .filter((e) => e.user)
        .map((e) => ({
            _id: e.user._id,
            name: e.user.name,
            email: e.user.email,
            enrolledAt: e.createdAt,
        }));

    res.json({ students });
});

// POST /api/classes/batches
export const createBatch = TryCatch(async (req, res) => {
    const { courseId, name, classroom, description, memberIds } = req.body;

    const course = await Courses.findById(courseId).select("title category createdBy owner");
    if (!course) {
        return res.status(404).json({ message: "No course with this id" });
    }
    if (!canEditCourse(req.user, course)) {
        return res.status(403).json({ message: "This is not your course" });
    }

    const uniqueMemberIds = [...new Set(memberIds)];
    if (uniqueMemberIds.length > 0) {
        const enrollments = await Enrollment.find({
            course: course._id,
            user: { $in: uniqueMemberIds },
        }).select("user");
        if (enrollments.length !== uniqueMemberIds.length) {
            return res.status(400).json({
                message: "Only students enrolled in this course can be added to the batch",
            });
        }
    }

    let batch;
    try {
        batch = await ClassBatch.create({
            course: course._id,
            name,
            classroom,
            description,
            members: uniqueMemberIds,
            createdBy: req.user._id,
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "A batch with this name already exists in this course",
            });
        }
        throw error;
    }

    const members = await getEnrolledBatchMembers(batch);
    res.status(201).json({
        message: "Batch created",
        batch: toBatchSummaryForManager(batch, course, members, 0),
    });
});

// GET /api/classes/batches/:batchId
export const getBatch = TryCatch(async (req, res) => {
    const batch = await ClassBatch.findById(req.params.batchId);
    if (!batch) {
        return res.status(404).json({ message: "No batch with this id" });
    }
    const course = await Courses.findById(batch.course).select("title category createdBy owner");
    if (!course) {
        return res.status(404).json({ message: "No course with this id" });
    }

    const { studentId } = req.validatedQuery;

    // 1. Manager view (only when not requesting a specific guardian ward)
    if (!studentId && canEditCourse(req.user, course)) {
        const [members, sessions] = await Promise.all([
            getEnrolledBatchMembers(batch),
            ClassSession.find({ batch: batch._id }).sort({ date: 1, startTime: 1, _id: 1 }),
        ]);

        return res.json({
            access: "manage",
            batch: toBatchSummaryForManager(batch, course, members, sessions.length),
            sessions: sessions.map((s) => ({
                _id: s._id,
                batch: batch._id,
                title: s.title,
                date: s.date,
                startTime: s.startTime,
                endTime: s.endTime,
                classroom: s.classroom || batch.classroom,
                classroomOverride: s.classroom,
                notes: s.notes,
                status: s.status,
            })),
        });
    }

    // 2. Guardian view (explicit ward query parameter)
    if (studentId) {
        if (studentId === req.user._id.toString()) {
            // Fall through to student view below
        } else {
            const link = await getActiveGuardianLink(req.user._id, studentId);
            if (!link) {
                return res.status(403).json({
                    message: "You do not have active guardian access for this student",
                });
            }
            const isMember = batch.members.some((id) => id.toString() === studentId);
            const isEnrolled = await Enrollment.exists({ course: course._id, user: studentId });
            if (!isMember || !isEnrolled) {
                return res.status(403).json({ message: "You do not have access to this batch" });
            }

            const [ward, sessions, attendance] = await Promise.all([
                User.findById(studentId).select("name email"),
                ClassSession.find({ batch: batch._id }).sort({ date: 1, startTime: 1, _id: 1 }),
                ClassAttendance.find({ batch: batch._id, student: studentId }),
            ]);
            const attendanceBySession = new Map(
                attendance.map((a) => [a.session.toString(), { status: a.status, note: a.note }])
            );

            return res.json({
                access: "guardian",
                ward: toUserSummary(ward),
                batch: toBatchSummaryForViewer(batch, course, batch.members.length),
                sessions: sessions.map((s) => ({
                    _id: s._id,
                    batch: batch._id,
                    title: s.title,
                    date: s.date,
                    startTime: s.startTime,
                    endTime: s.endTime,
                    classroom: s.classroom || batch.classroom,
                    notes: s.notes,
                    status: s.status,
                    attendance: attendanceBySession.get(s._id.toString()) ?? null,
                })),
            });
        }
    }

    // 3. Student view (self only)
    const isMember = batch.members.some((id) => id.equals(req.user._id));
    const isEnrolled = await Enrollment.exists({ course: course._id, user: req.user._id });
    if (!isMember || !isEnrolled) {
        return res.status(403).json({ message: "You do not have access to this batch" });
    }

    const [sessions, attendance] = await Promise.all([
        ClassSession.find({ batch: batch._id }).sort({ date: 1, startTime: 1, _id: 1 }),
        ClassAttendance.find({ batch: batch._id, student: req.user._id }),
    ]);
    const attendanceBySession = new Map(
        attendance.map((a) => [a.session.toString(), { status: a.status, note: a.note }])
    );

    res.json({
        access: "student",
        batch: toBatchSummaryForViewer(batch, course, batch.members.length),
        sessions: sessions.map((s) => ({
            _id: s._id,
            batch: batch._id,
            title: s.title,
            date: s.date,
            startTime: s.startTime,
            endTime: s.endTime,
            classroom: s.classroom || batch.classroom,
            notes: s.notes,
            status: s.status,
            attendance: attendanceBySession.get(s._id.toString()) ?? null,
        })),
    });
});

// PUT /api/classes/batches/:batchId
export const updateBatch = TryCatch(async (req, res) => {
    const { batch, course, error } = await loadEditableBatch(req, req.params.batchId);
    if (error) return res.status(error.status).json({ message: error.message });

    const { name, classroom, description } = req.body;
    batch.name = name;
    batch.classroom = classroom;
    batch.description = description;

    try {
        await batch.save();
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({
                message: "A batch with this name already exists in this course",
            });
        }
        throw err;
    }

    const [members, sessionCount] = await Promise.all([
        getEnrolledBatchMembers(batch),
        ClassSession.countDocuments({ batch: batch._id }),
    ]);

    res.json({
        message: "Batch updated",
        batch: toBatchSummaryForManager(batch, course, members, sessionCount),
    });
});

// DELETE /api/classes/batches/:batchId
export const deleteBatch = TryCatch(async (req, res) => {
    const { batch, error } = await loadEditableBatch(req, req.params.batchId);
    if (error) return res.status(error.status).json({ message: error.message });

    await Promise.all([
        ClassAttendance.deleteMany({ batch: batch._id }),
        ClassSession.deleteMany({ batch: batch._id }),
        ClassFeeRecord.deleteMany({ batch: batch._id }),
    ]);
    await ClassBatch.deleteOne({ _id: batch._id });

    res.json({ message: "Batch deleted" });
});

// PUT /api/classes/batches/:batchId/members
export const setBatchMembers = TryCatch(async (req, res) => {
    const { batch, course, error } = await loadEditableBatch(req, req.params.batchId);
    if (error) return res.status(error.status).json({ message: error.message });

    const uniqueIds = [...new Set(req.body.studentIds)];
    if (uniqueIds.length > 0) {
        const enrollments = await Enrollment.find({
            course: course._id,
            user: { $in: uniqueIds },
        }).select("user");

        if (enrollments.length !== uniqueIds.length) {
            return res.status(400).json({
                message: "Only students enrolled in this course can be added to the batch",
            });
        }
    }

    batch.members = uniqueIds;
    await batch.save();

    const [members, sessionCount] = await Promise.all([
        getEnrolledBatchMembers(batch),
        ClassSession.countDocuments({ batch: batch._id }),
    ]);

    res.json({
        message: "Batch roster updated",
        batch: toBatchSummaryForManager(batch, course, members, sessionCount),
    });
});

// POST /api/classes/batches/:batchId/members
export const addBatchMember = TryCatch(async (req, res) => {
    const { batch, course, error } = await loadEditableBatch(req, req.params.batchId);
    if (error) return res.status(error.status).json({ message: error.message });

    const { studentId } = req.body;
    const isEnrolled = await Enrollment.exists({ course: course._id, user: studentId });
    if (!isEnrolled) {
        return res.status(400).json({
            message: "Only students enrolled in this course can be added to the batch",
        });
    }

    const updated = await ClassBatch.findByIdAndUpdate(
        batch._id,
        { $addToSet: { members: studentId } },
        { returnDocument: "after" }
    );

    const [members, sessionCount] = await Promise.all([
        getEnrolledBatchMembers(updated),
        ClassSession.countDocuments({ batch: updated._id }),
    ]);

    res.json({
        message: "Student added to batch",
        batch: toBatchSummaryForManager(updated, course, members, sessionCount),
    });
});

// DELETE /api/classes/batches/:batchId/members/:studentId
export const removeBatchMember = TryCatch(async (req, res) => {
    const { batch, course, error } = await loadEditableBatch(req, req.params.batchId);
    if (error) return res.status(error.status).json({ message: error.message });

    const updated = await ClassBatch.findByIdAndUpdate(
        batch._id,
        { $pull: { members: req.params.studentId } },
        { returnDocument: "after" }
    );

    const [members, sessionCount] = await Promise.all([
        getEnrolledBatchMembers(updated),
        ClassSession.countDocuments({ batch: updated._id }),
    ]);

    res.json({
        message: "Student removed from batch",
        batch: toBatchSummaryForManager(updated, course, members, sessionCount),
    });
});

// GET /api/classes/schedule
export const getSchedule = TryCatch(async (req, res) => {
    const { scope, batchId, studentId, from, to } = req.validatedQuery;
    const ctx = await resolveScope(req, { scope, batchId, studentId });
    if (ctx.error) return res.status(ctx.error.status).json({ message: ctx.error.message });

    if (ctx.batches.length === 0) {
        return res.json({ scope: ctx.scope, ward: ctx.ward, sessions: [] });
    }

    const batchMap = new Map(ctx.batches.map((b) => [b._id.toString(), b]));
    const filter = { batch: { $in: ctx.batches.map((b) => b._id) } };
    if (from || to) {
        filter.date = {};
        if (from) filter.date.$gte = from;
        if (to) filter.date.$lte = to;
    }

    const sessions = await ClassSession.find(filter).sort({ date: 1, startTime: 1, _id: 1 });
    const sessionIds = sessions.map((s) => s._id);

    // Attach attendance info according to scope
    let attendanceSummaryBySession = new Map();
    let singleAttendanceBySession = new Map();

    if (sessionIds.length > 0) {
        if (ctx.scope === "manage") {
            const grouped = await ClassAttendance.aggregate([
                { $match: { session: { $in: sessionIds } } },
                {
                    $group: {
                        _id: { session: "$session", status: "$status" },
                        count: { $sum: 1 },
                    },
                },
            ]);
            for (const row of grouped) {
                const sid = row._id.session.toString();
                const current = attendanceSummaryBySession.get(sid) ?? {
                    marked: 0,
                    present: 0,
                    late: 0,
                    absent: 0,
                    excused: 0,
                };
                current[row._id.status] = row.count;
                current.marked += row.count;
                attendanceSummaryBySession.set(sid, current);
            }
        } else {
            const rows = await ClassAttendance.find({
                session: { $in: sessionIds },
                student: ctx.targetStudentId,
            }).select("session status note");
            singleAttendanceBySession = new Map(
                rows.map((r) => [r.session.toString(), { status: r.status, note: r.note }])
            );
        }
    }

    const result = sessions.map((session) => {
        const batch = batchMap.get(session.batch.toString());
        const course = ctx.courseMap.get(session.course.toString());
        const base = {
            _id: session._id,
            title: session.title,
            date: session.date,
            startTime: session.startTime,
            endTime: session.endTime,
            classroom: session.classroom || batch.classroom,
            classroomOverride: session.classroom,
            notes: session.notes,
            status: session.status,
            batch: {
                _id: batch._id,
                name: batch.name,
                classroom: batch.classroom,
            },
            course: toCourseSummary(course),
        };

        if (ctx.scope === "manage") {
            base.memberCount = batch.members.length;
            base.attendanceSummary = attendanceSummaryBySession.get(session._id.toString()) ?? {
                marked: 0,
                present: 0,
                late: 0,
                absent: 0,
                excused: 0,
            };
        } else {
            base.attendance = singleAttendanceBySession.get(session._id.toString()) ?? null;
        }

        return base;
    });

    res.json({
        scope: ctx.scope,
        ward: ctx.ward,
        sessions: result,
    });
});

// POST /api/classes/batches/:batchId/sessions
export const createSession = TryCatch(async (req, res) => {
    const { batch, course, error } = await loadEditableBatch(req, req.params.batchId);
    if (error) return res.status(error.status).json({ message: error.message });

    const { title, date, startTime, endTime, classroom, notes, status } = req.body;
    const session = await ClassSession.create({
        batch: batch._id,
        course: course._id,
        title,
        date,
        startTime,
        endTime,
        classroom,
        notes,
        status,
        createdBy: req.user._id,
    });

    res.status(201).json({
        message: "Class session scheduled",
        session: {
            _id: session._id,
            title: session.title,
            date: session.date,
            startTime: session.startTime,
            endTime: session.endTime,
            classroom: session.classroom || batch.classroom,
            classroomOverride: session.classroom,
            notes: session.notes,
            status: session.status,
            batch: { _id: batch._id, name: batch.name, classroom: batch.classroom },
            course: toCourseSummary(course),
        },
    });
});

// PUT /api/classes/sessions/:sessionId
export const updateSession = TryCatch(async (req, res) => {
    const session = await ClassSession.findById(req.params.sessionId);
    if (!session) {
        return res.status(404).json({ message: "No class session with this id" });
    }
    const { batch, course, error } = await loadEditableBatch(req, session.batch);
    if (error) return res.status(error.status).json({ message: error.message });

    const { title, date, startTime, endTime, classroom, notes, status } = req.body;
    session.title = title;
    session.date = date;
    session.startTime = startTime;
    session.endTime = endTime;
    session.classroom = classroom;
    session.notes = notes;
    session.status = status;
    await session.save();

    res.json({
        message: "Class session updated",
        session: {
            _id: session._id,
            title: session.title,
            date: session.date,
            startTime: session.startTime,
            endTime: session.endTime,
            classroom: session.classroom || batch.classroom,
            classroomOverride: session.classroom,
            notes: session.notes,
            status: session.status,
            batch: { _id: batch._id, name: batch.name, classroom: batch.classroom },
            course: toCourseSummary(course),
        },
    });
});

// DELETE /api/classes/sessions/:sessionId
export const deleteSession = TryCatch(async (req, res) => {
    const session = await ClassSession.findById(req.params.sessionId);
    if (!session) {
        return res.status(404).json({ message: "No class session with this id" });
    }
    const { error } = await loadEditableBatch(req, session.batch);
    if (error) return res.status(error.status).json({ message: error.message });

    await ClassAttendance.deleteMany({ session: session._id });
    await ClassSession.deleteOne({ _id: session._id });

    res.json({ message: "Class session deleted" });
});

// GET /api/classes/sessions/:sessionId/attendance
export const getSessionAttendance = TryCatch(async (req, res) => {
    const session = await ClassSession.findById(req.params.sessionId);
    if (!session) {
        return res.status(404).json({ message: "No class session with this id" });
    }
    const batch = await ClassBatch.findById(session.batch);
    const course = batch
        ? await Courses.findById(batch.course).select("title category createdBy owner")
        : null;
    if (!batch || !course) {
        return res.status(404).json({ message: "No batch with this id" });
    }

    const { studentId } = req.validatedQuery;

    // 1. Manager view
    if (!studentId && canEditCourse(req.user, course)) {
        const [members, records] = await Promise.all([
            getEnrolledBatchMembers(batch),
            ClassAttendance.find({ session: session._id }),
        ]);
        const recordByStudent = new Map(records.map((r) => [r.student.toString(), r]));

        return res.json({
            access: "manage",
            session: {
                _id: session._id,
                title: session.title,
                date: session.date,
                startTime: session.startTime,
                endTime: session.endTime,
                classroom: session.classroom || batch.classroom,
                status: session.status,
                batch: { _id: batch._id, name: batch.name, classroom: batch.classroom },
                course: toCourseSummary(course),
            },
            records: members.map((member) => {
                const existing = recordByStudent.get(member._id.toString());
                return {
                    student: toUserSummary(member),
                    status: existing?.status ?? null,
                    note: existing?.note ?? "",
                    updatedAt: existing?.updatedAt ?? null,
                };
            }),
        });
    }

    // 2. Guardian or Student view (strictly single student)
    let targetId = req.user._id.toString();
    let access = "student";
    if (studentId && studentId !== targetId) {
        const link = await getActiveGuardianLink(req.user._id, studentId);
        if (!link) {
            return res.status(403).json({
                message: "You do not have active guardian access for this student",
            });
        }
        targetId = studentId;
        access = "guardian";
    }

    const isMember = batch.members.some((id) => id.toString() === targetId);
    const isEnrolled = await Enrollment.exists({ course: course._id, user: targetId });
    if (!isMember || !isEnrolled) {
        return res.status(403).json({ message: "You do not have access to this session" });
    }

    const [targetUser, record] = await Promise.all([
        User.findById(targetId).select("name email"),
        ClassAttendance.findOne({ session: session._id, student: targetId }),
    ]);

    res.json({
        access,
        session: {
            _id: session._id,
            title: session.title,
            date: session.date,
            startTime: session.startTime,
            endTime: session.endTime,
            classroom: session.classroom || batch.classroom,
            status: session.status,
            batch: { _id: batch._id, name: batch.name, classroom: batch.classroom },
            course: toCourseSummary(course),
        },
        records: [
            {
                student: toUserSummary(targetUser),
                status: record?.status ?? null,
                note: record?.note ?? "",
                updatedAt: record?.updatedAt ?? null,
            },
        ],
    });
});

// PUT /api/classes/sessions/:sessionId/attendance
export const saveSessionAttendance = TryCatch(async (req, res) => {
    const session = await ClassSession.findById(req.params.sessionId);
    if (!session) {
        return res.status(404).json({ message: "No class session with this id" });
    }
    const { batch, course, error } = await loadEditableBatch(req, session.batch);
    if (error) return res.status(error.status).json({ message: error.message });

    const { entries } = req.body;
    const memberSet = new Set(batch.members.map((id) => id.toString()));

    // Deduplicate by studentId (last entry wins if repeated in payload)
    const deduped = new Map();
    for (const entry of entries) {
        deduped.set(entry.studentId, entry);
    }
    const studentIds = [...deduped.keys()];

    for (const studentId of studentIds) {
        if (!memberSet.has(studentId)) {
            return res.status(400).json({
                message: "Attendance can only be marked for students in this batch",
            });
        }
    }

    // Verify all students are still enrolled in the course
    const enrollments = await Enrollment.find({
        course: course._id,
        user: { $in: studentIds },
    }).select("user");
    if (enrollments.length !== studentIds.length) {
        return res.status(400).json({
            message: "Attendance can only be marked for students enrolled in this course",
        });
    }

    const operations = [...deduped.values()].map((entry) => ({
        updateOne: {
            filter: { session: session._id, student: entry.studentId },
            update: {
                $set: {
                    batch: batch._id,
                    course: course._id,
                    status: entry.status,
                    note: entry.note,
                    markedBy: req.user._id,
                },
            },
            upsert: true,
        },
    }));

    await ClassAttendance.bulkWrite(operations);

    const [members, saved] = await Promise.all([
        getEnrolledBatchMembers(batch),
        ClassAttendance.find({ session: session._id }),
    ]);
    const savedMap = new Map(saved.map((r) => [r.student.toString(), r]));

    res.json({
        message: "Attendance saved",
        records: members.map((member) => {
            const record = savedMap.get(member._id.toString());
            return {
                student: toUserSummary(member),
                status: record?.status ?? null,
                note: record?.note ?? "",
                updatedAt: record?.updatedAt ?? null,
            };
        }),
    });
});

// GET /api/classes/fees (manual demo ledger only)
export const getFees = TryCatch(async (req, res) => {
    const { scope, batchId, studentId, month } = req.validatedQuery;
    const ctx = await resolveScope(req, { scope, batchId, studentId });
    if (ctx.error) return res.status(ctx.error.status).json({ message: ctx.error.message });

    const filter = {};
    if (month) filter.month = month;

    let batchMap = new Map(ctx.batches.map((b) => [b._id.toString(), b]));

    if (ctx.scope === "manage") {
        if (ctx.batches.length === 0) {
            return res.json({
                scope: ctx.scope,
                ward: null,
                demoOnly: true,
                records: [],
                summary: summarizeFees([]),
            });
        }
        filter.batch = { $in: ctx.batches.map((b) => b._id) };
        if (ctx.targetStudentId) {
            filter.student = ctx.targetStudentId;
        }
    } else {
        // Student or Guardian: strictly scoped to that single student
        filter.student = ctx.targetStudentId;
        if (batchId) {
            filter.batch = batchId;
        }
    }

    const rawRecords = await ClassFeeRecord.find(filter)
        .populate("student", "name email")
        .sort({ month: -1, createdAt: -1, _id: -1 });

    // Load any additional batch/course metadata for historical student fee records
    // (e.g., if a student still has a past ledger record from a batch they later left).
    const missingBatchIds = [
        ...new Set(
            rawRecords
                .map((r) => r.batch.toString())
                .filter((id) => !batchMap.has(id))
        ),
    ];
    if (missingBatchIds.length > 0) {
        const extraBatches = await ClassBatch.find({ _id: { $in: missingBatchIds } });
        const extraCourseIds = [
            ...new Set(
                extraBatches
                    .map((b) => b.course.toString())
                    .filter((id) => !ctx.courseMap.has(id))
            ),
        ];
        if (extraCourseIds.length > 0) {
            const extraCourses = await Courses.find({ _id: { $in: extraCourseIds } }).select(
                "title category createdBy"
            );
            for (const c of extraCourses) {
                ctx.courseMap.set(c._id.toString(), c);
            }
        }
        for (const b of extraBatches) {
            if (ctx.courseMap.has(b.course.toString())) {
                batchMap.set(b._id.toString(), b);
            }
        }
    }

    const records = rawRecords
        .filter(
            (r) =>
                r.student &&
                batchMap.has(r.batch.toString()) &&
                ctx.courseMap.has(r.course.toString())
        )
        .map((r) => {
            const batch = batchMap.get(r.batch.toString());
            const course = ctx.courseMap.get(r.course.toString());
            return {
                _id: r._id,
                month: r.month,
                amount: r.amount,
                paidAmount: r.paidAmount,
                balance: r.status === "waived" ? 0 : roundMoney(Math.max(0, r.amount - r.paidAmount)),
                status: r.status,
                dueDate: r.dueDate,
                paidDate: r.paidDate,
                note: r.note,
                demoOnly: true,
                student: toUserSummary(r.student),
                batch: { _id: batch._id, name: batch.name, classroom: batch.classroom },
                course: toCourseSummary(course),
                updatedAt: r.updatedAt,
            };
        });

    res.json({
        scope: ctx.scope,
        ward: ctx.ward,
        demoOnly: true,
        records,
        summary: summarizeFees(records),
    });
});

// POST /api/classes/batches/:batchId/fees (manual demo ledger entry)
export const createFeeRecord = TryCatch(async (req, res) => {
    const { batch, course, error } = await loadEditableBatch(req, req.params.batchId);
    if (error) return res.status(error.status).json({ message: error.message });

    const { studentId, month, amount, paidAmount, status, dueDate, paidDate, note } = req.body;

    const isMember = batch.members.some((id) => id.toString() === studentId);
    if (!isMember) {
        return res.status(400).json({
            message: "Fee records can only be added for students in this batch",
        });
    }

    const isEnrolled = await Enrollment.exists({ course: course._id, user: studentId });
    if (!isEnrolled) {
        return res.status(400).json({
            message: "Fee records can only be added for students enrolled in this course",
        });
    }

    const student = await User.findById(studentId).select("name email");
    if (!student) {
        return res.status(404).json({ message: "No student with this id" });
    }

    let record;
    try {
        record = await ClassFeeRecord.create({
            batch: batch._id,
            course: course._id,
            student: student._id,
            month,
            amount,
            paidAmount,
            status,
            dueDate,
            paidDate,
            note,
            recordedBy: req.user._id,
        });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({
                message: "A monthly fee record already exists for this student and month",
            });
        }
        throw err;
    }

    res.status(201).json({
        message: "Demo fee record added",
        record: {
            _id: record._id,
            month: record.month,
            amount: record.amount,
            paidAmount: record.paidAmount,
            balance:
                record.status === "waived"
                    ? 0
                    : roundMoney(Math.max(0, record.amount - record.paidAmount)),
            status: record.status,
            dueDate: record.dueDate,
            paidDate: record.paidDate,
            note: record.note,
            demoOnly: true,
            student: toUserSummary(student),
            batch: { _id: batch._id, name: batch.name, classroom: batch.classroom },
            course: toCourseSummary(course),
            updatedAt: record.updatedAt,
        },
    });
});

// PUT /api/classes/fees/:feeId
export const updateFeeRecord = TryCatch(async (req, res) => {
    const record = await ClassFeeRecord.findById(req.params.feeId);
    if (!record) {
        return res.status(404).json({ message: "No fee record with this id" });
    }
    const { batch, course, error } = await loadEditableBatch(req, record.batch);
    if (error) return res.status(error.status).json({ message: error.message });

    const { amount, paidAmount, status, dueDate, paidDate, note } = req.body;
    record.amount = amount;
    record.paidAmount = paidAmount;
    record.status = status;
    record.dueDate = dueDate;
    record.paidDate = paidDate;
    record.note = note;
    record.recordedBy = req.user._id;
    await record.save();

    const student = await User.findById(record.student).select("name email");

    res.json({
        message: "Demo fee record updated",
        record: {
            _id: record._id,
            month: record.month,
            amount: record.amount,
            paidAmount: record.paidAmount,
            balance:
                record.status === "waived"
                    ? 0
                    : roundMoney(Math.max(0, record.amount - record.paidAmount)),
            status: record.status,
            dueDate: record.dueDate,
            paidDate: record.paidDate,
            note: record.note,
            demoOnly: true,
            student: toUserSummary(student),
            batch: { _id: batch._id, name: batch.name, classroom: batch.classroom },
            course: toCourseSummary(course),
            updatedAt: record.updatedAt,
        },
    });
});

// DELETE /api/classes/fees/:feeId
export const deleteFeeRecord = TryCatch(async (req, res) => {
    const record = await ClassFeeRecord.findById(req.params.feeId);
    if (!record) {
        return res.status(404).json({ message: "No fee record with this id" });
    }
    const { error } = await loadEditableBatch(req, record.batch);
    if (error) return res.status(error.status).json({ message: error.message });

    await ClassFeeRecord.deleteOne({ _id: record._id });
    res.json({ message: "Demo fee record deleted" });
});

// GET /api/classes/reports
export const getReports = TryCatch(async (req, res) => {
    const { scope, batchId, studentId } = req.validatedQuery;
    const ctx = await resolveScope(req, { scope, batchId, studentId });
    if (ctx.error) return res.status(ctx.error.status).json({ message: ctx.error.message });

    if (ctx.batches.length === 0) {
        return res.json({ scope: ctx.scope, ward: ctx.ward, reports: [] });
    }

    const batchIds = ctx.batches.map((b) => b._id);
    const courseIds = [...new Set(ctx.batches.map((b) => b.course.toString()))];

    // Determine which (batch, student) pairs to report on
    let enrollments;
    if (ctx.scope === "manage") {
        const enrollFilter = { course: { $in: courseIds } };
        if (ctx.targetStudentId) enrollFilter.user = ctx.targetStudentId;
        enrollments = await Enrollment.find(enrollFilter).select("user course done");
    } else {
        enrollments = await Enrollment.find({
            course: { $in: courseIds },
            user: ctx.targetStudentId,
        }).select("user course done");
    }

    const enrollmentMap = new Map(
        enrollments.map((e) => [`${e.course.toString()}:${e.user.toString()}`, e])
    );

    const pairs = [];
    const studentIdSet = new Set();

    for (const batch of ctx.batches) {
        const courseKey = batch.course.toString();
        const candidateIds =
            ctx.scope === "manage"
                ? batch.members
                      .map((id) => id.toString())
                      .filter((id) => !ctx.targetStudentId || id === ctx.targetStudentId)
                : [ctx.targetStudentId];

        for (const sid of candidateIds) {
            if (!enrollmentMap.has(`${courseKey}:${sid}`)) continue;
            pairs.push({ batch, courseKey, studentId: sid });
            studentIdSet.add(sid);
        }
    }

    if (pairs.length === 0) {
        return res.json({ scope: ctx.scope, ward: ctx.ward, reports: [] });
    }

    const targetStudentIds = [...studentIdSet];

    const [scores, users, lectures, sessions, attendanceRows, feeRows] = await Promise.all([
        classScores(courseIds, targetStudentIds),
        User.find({ _id: { $in: targetStudentIds } }).select("name email"),
        Lecture.find({ course: { $in: courseIds } }).select("_id course"),
        ClassSession.find({ batch: { $in: batchIds }, status: { $ne: "cancelled" } }).sort({
            date: -1,
            startTime: -1,
            _id: -1,
        }),
        ClassAttendance.find({
            batch: { $in: batchIds },
            student: { $in: targetStudentIds },
        }),
        ClassFeeRecord.find({
            batch: { $in: batchIds },
            student: { $in: targetStudentIds },
        }),
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    // Lectures by course
    const lectureIdsByCourse = new Map();
    for (const lecture of lectures) {
        const key = lecture.course.toString();
        if (!lectureIdsByCourse.has(key)) lectureIdsByCourse.set(key, []);
        lectureIdsByCourse.get(key).push(lecture._id.toString());
    }

    // Active (non-cancelled) sessions by batch & lookup by session id
    const sessionsByBatch = new Map();
    const activeSessionMap = new Map();
    for (const session of sessions) {
        const bid = session.batch.toString();
        if (!sessionsByBatch.has(bid)) sessionsByBatch.set(bid, []);
        sessionsByBatch.get(bid).push(session);
        activeSessionMap.set(session._id.toString(), session);
    }

    // Attendance grouped by `${batchId}:${studentId}`
    const attendanceByPair = new Map();
    for (const row of attendanceRows) {
        if (!activeSessionMap.has(row.session.toString())) continue;
        const key = `${row.batch.toString()}:${row.student.toString()}`;
        if (!attendanceByPair.has(key)) attendanceByPair.set(key, []);
        attendanceByPair.get(key).push(row);
    }

    // Fee records grouped by `${batchId}:${studentId}`
    const feesByPair = new Map();
    for (const row of feeRows) {
        const key = `${row.batch.toString()}:${row.student.toString()}`;
        if (!feesByPair.has(key)) feesByPair.set(key, []);
        feesByPair.get(key).push(row);
    }

    const reports = pairs
        .filter(({ studentId: sid }) => userMap.has(sid))
        .map(({ batch, courseKey, studentId: sid }) => {
            const student = userMap.get(sid);
            const course = ctx.courseMap.get(courseKey);
            const enrollment = enrollmentMap.get(`${courseKey}:${sid}`);

            // 1. Course lesson progress (matches learn.js logic: only current lessons count)
            const currentLectures = lectureIdsByCourse.get(courseKey) ?? [];
            const doneSet = new Set((enrollment?.done ?? []).map(String));
            const completedLessons = currentLectures.filter((id) => doneSet.has(id)).length;
            const totalLessons = currentLectures.length;
            const percent =
                totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

            // 2. Attendance summary
            const bid = batch._id.toString();
            const pairKey = `${bid}:${sid}`;
            const batchSessions = sessionsByBatch.get(bid) ?? [];
            const rows = attendanceByPair.get(pairKey) ?? [];
            const counts = { present: 0, late: 0, absent: 0, excused: 0 };
            for (const row of rows) {
                counts[row.status] = (counts[row.status] ?? 0) + 1;
            }
            const markedSessions = rows.length;
            const totalSessions = batchSessions.length;
            const rate =
                markedSessions > 0
                    ? Math.round(((counts.present + counts.late) / markedSessions) * 100)
                    : null;

            const recent = rows
                .map((row) => {
                    const session = activeSessionMap.get(row.session.toString());
                    return {
                        sessionId: session._id,
                        title: session.title,
                        date: session.date,
                        startTime: session.startTime,
                        endTime: session.endTime,
                        status: row.status,
                        note: row.note,
                    };
                })
                .sort((a, b) =>
                    `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`)
                )
                .slice(0, 8);

            // 3. Fee summary (manual demo ledger)
            const pairFees = feesByPair.get(pairKey) ?? [];
            const feeSummary = summarizeFees(pairFees);

            return {
                student: toUserSummary(student),
                batch: { _id: batch._id, name: batch.name, classroom: batch.classroom },
                course: toCourseSummary(course),
                scores: scores.get(`${courseKey}:${sid}`) ?? {},
                progress: {
                    completedLessons,
                    totalLessons,
                    percent,
                },
                attendance: {
                    totalSessions,
                    markedSessions,
                    unmarkedSessions: Math.max(0, totalSessions - markedSessions),
                    present: counts.present,
                    late: counts.late,
                    absent: counts.absent,
                    excused: counts.excused,
                    rate,
                    recent,
                },
                fees: {
                    totalBilled: feeSummary.totalAmount,
                    totalPaid: feeSummary.totalPaid,
                    balanceDue: feeSummary.totalBalance,
                    recordCount: pairFees.length,
                    unpaidCount: feeSummary.counts.unpaid + feeSummary.counts.partial,
                    demoOnly: true,
                },
            };
        })
        .sort((a, b) => {
            const batchCmp = a.batch.name.localeCompare(b.batch.name);
            return batchCmp !== 0 ? batchCmp : a.student.name.localeCompare(b.student.name);
        });

    res.json({
        scope: ctx.scope,
        ward: ctx.ward,
        reports,
    });
});

// GET /api/classes/guardians
export const getGuardians = TryCatch(async (req, res) => {
    const [grantedLinks, wardLinks] = await Promise.all([
        GuardianLink.find({ student: req.user._id })
            .populate("guardian", "name email")
            .sort({ status: 1, createdAt: -1 }),
        GuardianLink.find({ guardian: req.user._id, status: "active" })
            .populate("student", "name email")
            .sort({ createdAt: -1 }),
    ]);

    res.json({
        guardians: grantedLinks
            .filter((link) => link.guardian)
            .map((link) => ({
                _id: link._id,
                guardian: toUserSummary(link.guardian),
                label: link.label,
                status: link.status,
                createdAt: link.createdAt,
                revokedAt: link.revokedAt,
            })),
        wards: wardLinks
            .filter((link) => link.student)
            .map((link) => ({
                _id: link._id,
                student: toUserSummary(link.student),
                label: link.label,
                createdAt: link.createdAt,
            })),
    });
});

// POST /api/classes/guardians
export const authorizeGuardian = TryCatch(async (req, res) => {
    const { email, label } = req.body;

    // Exact match first, then case-insensitive match for accounts registered with different casing.
    let guardian = await User.findOne({ email }).select("name email");
    if (!guardian) {
        guardian = await User.findOne({
            email: new RegExp(`^${escapeRegex(email)}$`, "i"),
        }).select("name email");
    }

    if (!guardian) {
        return res.status(404).json({
            message: "No existing account found with this email",
        });
    }

    if (guardian._id.equals(req.user._id)) {
        return res.status(400).json({
            message: "You cannot add yourself as your own guardian",
        });
    }

    const existingActive = await GuardianLink.findOne({
        student: req.user._id,
        guardian: guardian._id,
        status: "active",
    });
    if (existingActive) {
        return res.status(409).json({
            message: "This account already has active guardian access",
        });
    }

    let link;
    try {
        link = await GuardianLink.create({
            student: req.user._id,
            guardian: guardian._id,
            label,
            status: "active",
            revokedAt: null,
        });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({
                message: "This account already has active guardian access",
            });
        }
        throw err;
    }

    res.status(201).json({
        message: `Read-only guardian access granted to ${guardian.name}`,
        link: {
            _id: link._id,
            guardian: toUserSummary(guardian),
            label: link.label,
            status: link.status,
            createdAt: link.createdAt,
            revokedAt: link.revokedAt,
        },
    });
});

// DELETE /api/classes/guardians/:linkId
export const revokeGuardian = TryCatch(async (req, res) => {
    const link = await GuardianLink.findById(req.params.linkId).populate("guardian", "name email");
    if (!link) {
        return res.status(404).json({ message: "No guardian link with this id" });
    }

    if (!link.student.equals(req.user._id)) {
        return res.status(403).json({ message: "You can only revoke your own guardian links" });
    }

    if (link.status === "revoked") {
        return res.json({
            message: "Guardian access is already revoked",
            link: {
                _id: link._id,
                guardian: toUserSummary(link.guardian),
                label: link.label,
                status: link.status,
                createdAt: link.createdAt,
                revokedAt: link.revokedAt,
            },
        });
    }

    link.status = "revoked";
    link.revokedAt = new Date();
    await link.save();

    res.json({
        message: "Guardian access revoked",
        link: {
            _id: link._id,
            guardian: toUserSummary(link.guardian),
            label: link.label,
            status: link.status,
            createdAt: link.createdAt,
            revokedAt: link.revokedAt,
        },
    });
});
