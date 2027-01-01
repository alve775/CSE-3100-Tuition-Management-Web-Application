import { useCallback, useEffect, useRef, useState } from "react";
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
import BrassLamp from "./BrassLamp.jsx";
import DeskNotebook from "./DeskNotebook.jsx";
import LessonError from "./LessonError.jsx";
import LessonSteps from "./LessonSteps.jsx";
import LessonVideo from "./LessonVideo.jsx";
import SilkBookmark from "./SilkBookmark.jsx";
import { formatTimestamp } from "./studyState.js";
import { useLesson } from "./useLesson.js";
import { useStudyState } from "./useStudyState.js";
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

  const studyUserId = user?._id || user?.id || "guest";
  const {
    isDark,
    resumeTime,
    notes,
    bookmarks,
    storageAvailable,
    toggleLamp,
    recordResume,
    clearResume,
    addNote,
    updateNote,
    deleteNote,
    addBookmark,
    deleteBookmark,
  } = useStudyState(studyUserId, id, lessonId);

  const studyScope = `${studyUserId}:${id}:${lessonId}`;
  const [clock, setClock] = useState(() => ({ scope: studyScope, time: resumeTime }));
  const [liveNotice, setLiveNotice] = useState(() => ({ scope: studyScope, text: "" }));
  const videoRef = useRef(null);

  const currentTime = clock.scope === studyScope ? clock.time : resumeTime;
  const announcement = liveNotice.scope === studyScope ? liveNotice.text : "";

  const updateCurrentTime = useCallback(
    (time) => setClock({ scope: studyScope, time }),
    [studyScope]
  );

  const announce = useCallback(
    (text) => setLiveNotice({ scope: studyScope, text }),
    [studyScope]
  );

  const getCurrentTime = useCallback(() => {
    return videoRef.current?.getCurrentTime() ?? currentTime;
  }, [currentTime]);

  const seekTo = useCallback(
    (seconds) => {
      videoRef.current?.seekTo(seconds);
      updateCurrentTime(seconds);
      announce(`Jumped to ${formatTimestamp(seconds)}`);
    },
    [announce, updateCurrentTime]
  );

  const handleSilkBookmark = useCallback(() => {
    const stamp = videoRef.current?.getCurrentTime() ?? currentTime;
    const created = addBookmark(stamp);
    if (created) {
      announce(`Placed silk bookmark at ${formatTimestamp(created.time)}`);
    }
  }, [addBookmark, announce, currentTime]);

  const handleStartOver = useCallback(() => {
    videoRef.current?.seekTo(0);
    updateCurrentTime(0);
    clearResume();
    announce("Restarted lesson from 0:00");
  }, [announce, clearResume, updateCurrentTime]);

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
    <div className="reading-desk" data-lamp={isDark ? "on" : "off"}>
      <div className="container lesson-page">
        <header className="desk-header">
          <div className="desk-header-left">
            <Link to={`/courses/${id}`} className="back-link">{course.title}</Link>
            <nav className="desk-links" aria-label="Lesson study links">
              <Link to={`/courses/${id}/work`}>Coursework</Link>
              <Link to={`/courses/${id}/lessons/${lessonId}/discussion`}>Discussion</Link>
            </nav>
          </div>

          <BrassLamp isDark={isDark} onToggle={toggleLamp} />
        </header>

        <div className="desk-surface">
          <div className="desk-lamp-glow" aria-hidden="true" />

          <div className="desk-book-stage">
            <SilkBookmark
              currentTime={currentTime}
              bookmarkCount={bookmarks.length}
              onMarkPlace={handleSilkBookmark}
            />

            <OpenBook
              still
              color={course.cloth?.color}
              left={
                <>
                  <LessonVideo
                    ref={videoRef}
                    key={lessonId}
                    src={video && `${server}/${video}`}
                    title={lesson.title}
                    initialResumeTime={resumeTime}
                    onTimeUpdate={updateCurrentTime}
                    onSaveResume={recordResume}
                    onClearResume={clearResume}
                    onEnded={() => isTaker && !isDone(lessonId) && tick(lessonId, true)}
                    onTryAgain={renewVideo}
                  />

                  <div className="desk-playback-bar">
                    <span className="desk-clock">
                      Time <strong>{formatTimestamp(currentTime)}</strong>
                    </span>

                    {resumeTime > 0 && (
                      <span className="desk-resume-strip">
                        <span className="desk-resume-label">
                          Saved place {formatTimestamp(resumeTime)}
                        </span>
                        <button
                          type="button"
                          className="desk-link-btn"
                          onClick={() => seekTo(resumeTime)}
                        >
                          Resume
                        </button>
                        <button
                          type="button"
                          className="desk-link-btn"
                          onClick={handleStartOver}
                        >
                          Start over
                        </button>
                      </span>
                    )}
                  </div>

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

          <DeskNotebook
            key={`${studyUserId}:${id}:${lessonId}`}
            currentTime={currentTime}
            getCurrentTime={getCurrentTime}
            notes={notes}
            bookmarks={bookmarks}
            storageAvailable={storageAvailable}
            onAddNote={addNote}
            onUpdateNote={updateNote}
            onDeleteNote={deleteNote}
            onAddBookmark={addBookmark}
            onDeleteBookmark={deleteBookmark}
            onSeek={seekTo}
            onAnnounce={announce}
          />
        </div>

        <p className="visually-hidden" aria-live="polite" aria-atomic="true">
          {announcement}
        </p>
      </div>
    </div>
  );
};

export default Lesson;
