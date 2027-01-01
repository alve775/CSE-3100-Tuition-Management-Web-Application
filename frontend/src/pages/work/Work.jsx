import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getErrorMessage } from "../../api.js";
import Message from "../../components/Message.jsx";
import Sheet from "../../components/book/Sheet.jsx";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { usePageTitle } from "../../usePageTitle.js";
import AssignmentSection from "./AssignmentSection.jsx";
import QuizSection from "./QuizSection.jsx";
import { useCourseWork } from "./useCourseWork.js";
import "./work.css";

// Route: /courses/:id/work
// Handles quiz/assignment authoring & grading for course editors, and submissions for enrolled learners.
const Work = () => {
  const { id } = useParams();
  const { courses, loading: coursesLoading, error: coursesError, loadCourses } = CoursesData();
  const course = courses.find((item) => item._id === id);
  const { data, error, loading, loadWork, setData } = useCourseWork(course ? id : null);
  const [tab, setTab] = useState("quizzes");

  usePageTitle(course ? `Course work — ${course.title}` : "Course work");

  if (coursesError) {
    return (
      <Message title="Course work could not be loaded" role="alert">
        <p>{coursesError}</p>
        <button type="button" onClick={loadCourses} className="btn">
          Try again
        </button>
      </Message>
    );
  }

  if (!coursesLoading && !course) {
    return (
      <Message title="There is no such course">
        <p>The address may be wrong, or the course was removed.</p>
        <Link to="/courses" className="btn">
          Browse courses
        </Link>
      </Message>
    );
  }

  if (error) {
    const status = error.response?.status;
    if (status === 403) {
      return (
        <Message title={getErrorMessage(error)} role="alert">
          <Link to={`/courses/${id}`} className="btn">
            Open the course
          </Link>
        </Message>
      );
    }
    if (status === 404 || status === 400) {
      return (
        <Message title="There is no such course" role="alert">
          <p>The address may be wrong, or the course was removed.</p>
          <Link to="/courses" className="btn">
            Browse courses
          </Link>
        </Message>
      );
    }
    return (
      <Message title="Course work could not be loaded" role="alert">
        <p>{getErrorMessage(error)}</p>
        <button type="button" onClick={loadWork} className="btn">
          Try again
        </button>
      </Message>
    );
  }

  if (coursesLoading || loading || !data) {
    return (
      <p className="page-message" role="status">
        Loading course work...
      </p>
    );
  }

  const updateQuizzes = (updater) => {
    setData((old) => ({
      ...old,
      quizzes: typeof updater === "function" ? updater(old.quizzes) : updater,
    }));
  };

  const updateAssignments = (updater) => {
    setData((old) => ({
      ...old,
      assignments: typeof updater === "function" ? updater(old.assignments) : updater,
    }));
  };

  return (
    <div className="container page work-page">
      <div className="work-nav">
        <Link to={`/courses/${id}`} className="back-link">
          {course.title}
        </Link>
      </div>

      <div className="work-head">
        <h1>Course work</h1>
        <p className="work-subtitle">
          {data.canEdit
            ? "Create quizzes and assignments, view quiz attempts, and review learner submissions."
            : "Complete quizzes and submit assignments for teacher feedback."}
        </p>
      </div>

      <div className="work-tabs" role="tablist" aria-label="Course work sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "quizzes"}
          onClick={() => setTab("quizzes")}
        >
          Quizzes ({data.quizzes.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "assignments"}
          onClick={() => setTab("assignments")}
        >
          Assignments ({data.assignments.length})
        </button>
      </div>

      <Sheet color={course.cloth.color}>
        {tab === "quizzes" ? (
          <QuizSection
            courseId={id}
            quizzes={data.quizzes}
            canEdit={data.canEdit}
            isTaker={data.isTaker}
            onChangeQuizzes={updateQuizzes}
          />
        ) : (
          <AssignmentSection
            courseId={id}
            assignments={data.assignments}
            canEdit={data.canEdit}
            isTaker={data.isTaker}
            onChangeAssignments={updateAssignments}
          />
        )}
      </Sheet>
    </div>
  );
};

export default Work;
