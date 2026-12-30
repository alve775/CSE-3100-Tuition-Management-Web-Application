import { Link } from "react-router-dom";
import "./home.css";
import CourseVolume from "../../components/book/CourseVolume.jsx";
import LessonList from "../../components/book/LessonList.jsx";
import OpenBook from "../../components/book/OpenBook.jsx";
import Shelf from "../../components/book/Shelf.jsx";
import { useLessons } from "../../components/book/useLessons.js";
import { UserData } from "../../components/context/UserContext.jsx";
import { usePageTitle } from "../../usePageTitle.js";
import { useShelfCourses } from "./useShelfCourses.js";

function introduction(role, empty) {
  if (role === "instructor") {
    return empty
      ? ["Your first book belongs here.", "Add a course, then upload its first lesson."]
      : ["The courses you teach.", "Open a book to review its lessons or edit the course."];
  }
  if (role === "user") {
    return empty
      ? ["Your shelf is ready.", "Choose a course to put your first book here."]
      : ["Pick up where you left off.", "Open any course on your shelf to continue learning."];
  }
  if (role === "admin") {
    return empty
      ? ["Your first book belongs here.", "Add the first course to the library."]
      : ["The course library.", "Open a book to review its lessons or manage the course."];
  }
  return [
    "Take one subject and learn it properly.",
    empty ? "There are no courses yet." : "A small library of online courses. Pick a volume and start at page one.",
  ];
}

const Home = () => {
  const { user } = UserData();
  const { courses: books, loading, error, retry } = useShelfCourses();
  const [firstCourse] = books;
  const [heading, description] = introduction(user?.role, !firstCourse && !loading && !error);
  const canAdd = user?.role === "instructor" || (user?.role === "admin" && !firstCourse);
  const { lessons, failed } = useLessons(firstCourse?._id);
  usePageTitle();

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>{heading}</h1>
          {loading ? (
            <p role="status">Loading your shelf...</p>
          ) : error ? (
            <p role="alert">The shelf could not be loaded. {error}</p>
          ) : (
            <p>{description}</p>
          )}
          <div className="hero-actions">
            {error && <button type="button" className="btn" onClick={retry}>Try again</button>}
            {canAdd && !error && !loading && <Link to="/teach/new" className="btn">Add a course</Link>}
            <Link to="/courses" className={error || (canAdd && !loading) ? undefined : "btn"}>Browse courses</Link>
          </div>
        </div>
        <Shelf courses={books} />
      </section>

      {firstCourse && (
        <>
          <section className="container home-courses">
            <h2>On the shelf now</h2>
            <div className="volumes">
              {books.slice(0, 4).map((course) => (
                <CourseVolume key={course._id} course={course} />
              ))}
            </div>
          </section>

          <section className="container home-inside">
            <h2>Open one and look inside</h2>
            <OpenBook
              color={firstCourse.cloth.color}
              left={
                <>
                  <h3>{firstCourse.title}</h3>
                  <p>{firstCourse.description}</p>
                  <Link to={`/courses/${firstCourse._id}`} className="btn">Open this course</Link>
                </>
              }
              right={<LessonList lessons={lessons} failed={failed} limit={8} />}
            />
          </section>
        </>
      )}
    </>
  );
};

export default Home;
