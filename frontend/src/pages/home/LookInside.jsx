import { useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { hasTallLetters } from "../../components/book/fitTitle.js";
import LessonList from "../../components/book/LessonList.jsx";
import TurningBook from "../../components/book/TurningBook.jsx";
import { useLessonLists } from "../../components/book/useLessonLists.js";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { formatDuration, formatPrice } from "../../format.js";
import { canEdit, canTeach } from "../../roles.js";
import "./lookInside.css";

// The pages for readers without a course of their own
const guideForReaders = (hasCourses) => ({
  id: "guide",
  title: "How it works",
  color: "var(--navy)",
  left: (
    <div className="title-page">
      <h3>A library of courses</h3>
      <p>Each book is a course. Open one to read about the subject and see the lessons inside.</p>
      <p>When you take a course, its book appears on your shelf.</p>
      {hasCourses && <p className="turn-hint">Turn the page or choose a course from the index.</p>}
    </div>
  ),
  right: (
    <>
      <h3>How it works</h3>
      <ol className="steps">
        <li>Choose a course</li>
        <li>Read the lesson list</li>
        <li>Take the course</li>
        <li>Watch a lesson</li>
        <li>Mark it as done</li>
        <li>Return to your shelf</li>
      </ol>
    </>
  ),
});

const guideForTeachers = {
  id: "guide",
  title: "How to add a course",
  color: "var(--navy)",
  left: (
    <>
      <h3>Your first course</h3>
      <p>Give your course a title and describe what you will teach. Once you have saved it, you can add lessons.</p>
      <div className="book-actions">
        <Link to="/teach/new" className="btn">Add a course</Link>
      </div>
    </>
  ),
  right: (
    <ol className="steps">
      <li>Add a course</li>
      <li>Write a description</li>
      <li>Save the course</li>
      <li>Add a lesson</li>
      <li>Upload the video</li>
    </ol>
  ),
};

// The left page. Whoever takes the course already does not need the price.
const About = ({ course, isTaken, mayEdit }) => {
  const facts = [
    ["Teacher", course.createdBy],
    ["Length", formatDuration(course.duration)],
    ["Price", !isTaken && formatPrice(course.price)],
  ].filter(([, fact]) => fact);
  const titleClass = [
    course.title.length > 28 && "long-title",
    hasTallLetters(course.title) && "tall-letters",
  ].filter(Boolean).join(" ");

  return (
    <>
      <h3 className={titleClass || undefined}>{course.title}</h3>
      <p>{course.description}</p>
      <dl>
        {facts.map(([name, fact]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{fact}</dd>
          </div>
        ))}
      </dl>
      <div className="book-actions">
        {mayEdit && <Link to={`/teach/${course._id}`} className="btn">Edit this course</Link>}
        <Link to={`/courses/${course._id}`} className={mayEdit ? undefined : "btn"}>Open this course</Link>
      </div>
    </>
  );
};

const courseType = PropTypes.shape({
  _id: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  createdBy: PropTypes.string.isRequired,
  duration: PropTypes.number,
  price: PropTypes.number,
});

About.propTypes = {
  course: courseType.isRequired,
  isTaken: PropTypes.bool.isRequired,
  mayEdit: PropTypes.bool.isRequired,
};

// The right page
const Contents = ({ lessons, failed, loadLessons, courseId, done }) => (
  <>
    <h3 className="contents-title">Contents</h3>
    {failed ? (
      <div role="alert">
        <p>The lessons could not be loaded.</p>
        <button type="button" className="btn btn-plain" onClick={loadLessons}>Try again</button>
      </div>
    ) : (
      <LessonList lessons={lessons} limit={8} courseId={courseId} done={done} />
    )}
  </>
);

Contents.propTypes = {
  lessons: PropTypes.arrayOf(PropTypes.object),
  failed: PropTypes.bool.isRequired,
  loadLessons: PropTypes.func.isRequired,
  courseId: PropTypes.string,
  done: PropTypes.arrayOf(PropTypes.string),
};

const isFinished = (entry) => entry?.lessons > 0 && entry.done.length === entry.lessons;

// A book on the home page that people can leaf through. Every course has two pages in it.
// With books on their shelf, readers see those. Otherwise they first see how the site works,
// and then the courses of the whole library.
//
// Mount it when the shelf is known, and give it another key for another reader. It only
// decides at the start where the book is open.
const LookInside = ({ books }) => {
  const { user } = UserData();
  const { courses: catalogue } = CoursesData();
  const { entryFor } = MyCoursesData();

  const isTeacher = canTeach(user);
  const hasShelf = books.length > 0;
  const courses = hasShelf || isTeacher ? books : catalogue;
  const guides = hasShelf ? [] : [isTeacher ? guideForTeachers : guideForReaders(courses.length > 0)];

  // The first course that a student has not finished, or simply the first one
  const [startAt] = useState(() =>
    Math.max(0, hasShelf ? books.findIndex(({ _id }) => !isFinished(entryFor(_id))) : 0)
  );
  const [open, setOpen] = useState(startAt);

  // The pages beside the open ones can be seen as soon as somebody turns a page.
  const openCourse = open - guides.length;
  const nearby = courses.filter((_, i) => Math.abs(i - openCourse) <= 1);
  const lessonsOf = useLessonLists(nearby.map(({ _id }) => _id));

  const spreads = courses.map((course) => {
    const entry = entryFor(course._id);
    const mayEdit = canEdit(user, course);
    return {
      id: course._id,
      title: course.title,
      color: course.cloth.color,
      left: <About course={course} isTaken={Boolean(entry)} mayEdit={mayEdit} />,
      right: (
        <Contents
          {...lessonsOf(course._id)}
          courseId={entry || mayEdit ? course._id : undefined}
          done={entry?.done}
        />
      ),
    };
  });

  let heading = "Look inside";
  if (hasShelf) heading = `Inside ${isTeacher ? "the" : "your"} course${courses.length > 1 ? "s" : ""}`;
  else if (isTeacher) heading = "How to add a course";

  return (
    <section className="container look-inside">
      <TurningBook heading={heading} spreads={[...guides, ...spreads]} startAt={startAt} onOpen={setOpen} />
    </section>
  );
};

LookInside.propTypes = {
  books: PropTypes.arrayOf(courseType).isRequired,
};

export default LookInside;
