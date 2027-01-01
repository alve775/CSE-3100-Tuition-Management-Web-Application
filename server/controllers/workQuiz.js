import TryCatch from "../middlewares/TryCatch.js";
import { Courses } from "../models/course.js";
import { WorkQuiz } from "../models/workQuiz.js";
import { WorkQuizAttempt } from "../models/workQuizAttempt.js";
import { loadUsersMap, percentageFor, publicPerson } from "./workHelpers.js";

// Never includes `correctOption` unless `includeAnswers` is explicitly true (editors only).
export const serializeQuiz = (quiz, { includeAnswers = false, stats = null, mySummary = null } = {}) => ({
    _id: quiz.id,
    course: quiz.course.toString(),
    title: quiz.title,
    description: quiz.description,
    questions: quiz.questions.map((question) =>
        includeAnswers
            ? {
                  _id: question.id,
                  prompt: question.prompt,
                  options: [...question.options],
                  correctOption: question.correctOption,
              }
            : {
                  _id: question.id,
                  prompt: question.prompt,
                  options: [...question.options],
              }
    ),
    createdAt: quiz.createdAt,
    updatedAt: quiz.updatedAt,
    ...(stats ?? {}),
    ...(mySummary ?? {}),
});

export const serializeQuizAttempt = (attempt) => ({
    _id: attempt.id,
    quiz: attempt.quiz.toString(),
    answers: [...attempt.answers],
    score: attempt.score,
    total: attempt.total,
    percentage: percentageFor(attempt.score, attempt.total),
    submittedAt: attempt.submittedAt,
});

export const createQuiz = TryCatch(async (req, res) => {
    const { title, description, questions } = req.body;

    const quiz = await WorkQuiz.create({
        course: req.course._id,
        title,
        description,
        questions,
        createdBy: req.user._id,
    });

    if (!(await Courses.exists({ _id: req.course._id }))) {
        await WorkQuiz.deleteOne({ _id: quiz._id });
        return res.status(404).json({ message: "No course with this id" });
    }

    res.status(201).json({
        message: "Quiz added",
        quiz: serializeQuiz(quiz, {
            includeAnswers: true,
            stats: { attemptsCount: 0, averagePercentage: null },
        }),
    });
});

export const updateQuiz = TryCatch(async (req, res) => {
    const { title, description, questions } = req.body;

    const quiz = await WorkQuiz.findByIdAndUpdate(
        req.workQuiz._id,
        { title, description, questions },
        { returnDocument: "after", runValidators: true }
    );

    if (!quiz) {
        return res.status(404).json({ message: "No quiz with this id" });
    }

    res.json({
        message: "Quiz saved",
        quiz: serializeQuiz(quiz, { includeAnswers: true }),
    });
});

export const deleteQuiz = TryCatch(async (req, res) => {
    const id = req.workQuiz._id;

    await WorkQuizAttempt.deleteMany({ quiz: id });
    await WorkQuiz.findByIdAndDelete(id);
    // Clean up any attempt written while the deletion was running.
    await WorkQuizAttempt.deleteMany({ quiz: id });

    res.json({ message: "Quiz deleted" });
});

export const submitQuizAttempt = TryCatch(async (req, res) => {
    // Re-read the quiz so grading always uses the latest saved questions.
    const quiz = await WorkQuiz.findById(req.workQuiz._id);
    if (!quiz || !(await Courses.exists({ _id: req.course._id }))) {
        return res.status(404).json({ message: "No quiz with this id" });
    }

    const { answers } = req.body;
    if (answers.length !== quiz.questions.length) {
        return res.status(400).json({
            message: "Please answer all questions",
            errors: [{ field: "answers", message: "Please answer all questions" }],
        });
    }

    let score = 0;
    for (let index = 0; index < quiz.questions.length; index++) {
        const question = quiz.questions[index];
        const chosen = answers[index];
        if (chosen < 0 || chosen >= question.options.length) {
            return res.status(400).json({
                message: `Invalid option selected for question ${index + 1}`,
                errors: [
                    {
                        field: `answers.${index}`,
                        message: `Invalid option selected for question ${index + 1}`,
                    },
                ],
            });
        }
        if (chosen === question.correctOption) {
            score += 1;
        }
    }

    const total = quiz.questions.length;
    const attempt = await WorkQuizAttempt.create({
        quiz: quiz._id,
        course: req.course._id,
        user: req.user._id,
        answers,
        score,
        total,
        submittedAt: new Date(),
    });

    if (!(await WorkQuiz.exists({ _id: quiz._id })) || !(await Courses.exists({ _id: req.course._id }))) {
        await WorkQuizAttempt.deleteOne({ _id: attempt._id });
        return res.status(404).json({ message: "No quiz with this id" });
    }

    const userAttempts = await WorkQuizAttempt.find({ quiz: quiz._id, user: req.user._id }).select("score total");
    let bestPercentage = 0;
    let bestScore = 0;
    for (const one of userAttempts) {
        const pct = percentageFor(one.score, one.total);
        if (pct > bestPercentage || (pct === bestPercentage && one.score > bestScore)) {
            bestPercentage = pct;
            bestScore = one.score;
        }
    }

    res.status(201).json({
        message: "Quiz submitted",
        attempt: serializeQuizAttempt(attempt),
        myAttemptsCount: userAttempts.length,
        myBestScore: bestScore,
        myBestPercentage: bestPercentage,
    });
});

export const getQuizAttempts = TryCatch(async (req, res) => {
    const attempts = await WorkQuizAttempt.find({ quiz: req.workQuiz._id }).sort({
        submittedAt: -1,
        _id: -1,
    });
    const usersMap = await loadUsersMap(attempts.map((attempt) => attempt.user));

    res.json({
        quiz: {
            _id: req.workQuiz.id,
            title: req.workQuiz.title,
        },
        attempts: attempts.map((attempt) => ({
            _id: attempt.id,
            student: publicPerson(attempt.user, usersMap),
            score: attempt.score,
            total: attempt.total,
            percentage: percentageFor(attempt.score, attempt.total),
            submittedAt: attempt.submittedAt,
        })),
    });
});
