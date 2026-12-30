import { useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { showError } from "../../api.js";
import Message from "../../components/Message.jsx";
import LessonList from "../../components/book/LessonList.jsx";
import OpenBook from "../../components/book/OpenBook.jsx";
import { progressText } from "../../components/book/progress.js";
import { useLessons } from "../../components/book/useLessons.js";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { server } from "../../config.js";
import { canEdit } from "../../roles.js";
import { usePageTitle } from "../../usePageTitle.js";
import LessonError from "./LessonError.jsx";
import LessonSteps from "./LessonSteps.jsx";
import LessonVideo from "./LessonVideo.jsx";
import { useLesson } from "./useLesson.js";
import { useTicks } from "./useTicks.js";
import "./lesson.css";

// The server said no, and it will say the same when we ask again.
const isFinal = (error) => [400, 403, 404].includes(error?.response?.status);

// App.jsx only shows this page to logged-in users.
const Lesson = () => {
  const { id, lessonId } = useParams();
  const { user } = UserData();
  const { courses, loading, error, loadCourses } = CoursesData();
  const course = courses.find((course) => course._id === id);
  const { lessons, failed } = useLessons(course?._id);
  const { loading: entriesLoading, entryFor } = MyCoursesData();
  const { isDone, tick } = useTicks(id);
  const { lecture, video, error: lessonError, loadLesson } = useLesson(lessonId);

  // The contents know the title already. So "Next lesson" shows the next page at once, and
  // only the video has to wait for its address.
  const enrolled = Boolean(entryFor(id));
  const editor = course && canEdit(user, course);
  const lesson = lecture ?? (enrolled || editor ? lessons?.find(({ _id }) => _id === lessonId) : null);

  // If only a new address for the video could not be loaded, the page stays. See renewVideo.
  const isMissing =
    (lecture && lecture.course !== id) || (lessonError && (!lecture || isFinal(lessonError)));
  usePageTitle((!isMissing && lesson?.title) || "Lesson");

  // The link to this lesson is gone after a click on it, so the title gets the focus. Only
  // after opening another lesson here, not when the page itself opens.
  const title = useRef(null);
  const focusedLesson = useRef(lessonId);
  useEffect(() => {
    if (focusedLesson.current === lessonId) return;
    focusedLesson.current = lessonId;
    // ScrollToTop.jsx takes care of the scrolling.
    title.current?.focus({ preventScroll: true });
  }, [lessonId]);

  if (error) {
    return (
      <Message title="This lesson could not be loaded" role="alert">
        <p>{error}</p>
        <button type="button" onClick={loadCourses} className="btn">
          Try again
        </button>
      </Message>
    );
  }

  if (!loading && !course) {
    return (
      <Message title="There is no such course">
        <p>The address may be wrong, or the course was removed.</p>
        <Link to="/courses" className="btn">Browse courses</Link>
      </Message>
    );
  }

  if (isMissing) {
    return <LessonError error={lessonError} courseId={id} onTryAgain={loadLesson} />;
  }

  // Wait for everything but the video, so that nothing on the page jumps later.
  if (loading || entriesLoading || !lesson || !(lessons || failed)) {
    return <p className="page-message" role="status">Loading lesson...</p>;
  }

  // Somebody who may watch but not edit takes the course, also when My courses could not be
  // loaded. Ticking a lesson twice does no harm, and the answer brings the other ticks back.
  const isTaker = enrolled || !editor;
  const done = isTaker ? (lessons ?? [lesson]).map(({ _id }) => _id).filter(isDone) : undefined;

  // Gives back whether there is a new address for a video that stopped working.
  const renewVideo = async () => {
    const error = await loadLesson();
    if (error && !isFinal(error)) showError(error);
    return !error;
  };

  return (
    <div className="container lesson-page">
      <Link to={`/courses/${id}`} className="back-link">{course.title}</Link>
      <OpenBook
        still
        color={course.cloth.color}
        left={
          <>
            <LessonVideo
              key={lessonId}
              src={video && `${server}/${video}`}
              title={lesson.title}
              onEnded={() => isTaker && !isDone(lessonId) && tick(lessonId, true)}
              onTryAgain={renewVideo}
            />
            <h1 ref={title} tabIndex={-1}>{lesson.title}</h1>
            <LessonSteps
              courseId={id}
              lessonId={lessonId}
              lessons={lessons}
              done={done}
              onTick={(value) => tick(lessonId, value)}
            />
            <p className="lesson-text">{lesson.description}</p>
          </>
        }
        right={
          <>
            <h2>Contents</h2>
            {done && lessons && (
              <p className="lesson-progress">{progressText(done.length, lessons.length)}</p>
            )}
            <LessonList lessons={lessons} failed={failed} courseId={id} done={done} current={lessonId} />
          </>
        }
      />
    </div>
  );
};

export default Lesson;
