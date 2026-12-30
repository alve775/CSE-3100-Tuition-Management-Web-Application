import { Link } from "react-router-dom";
import "./home.css";
import CourseVolume from "../../components/book/CourseVolume.jsx";
import LessonList from "../../components/book/LessonList.jsx";
import OpenBook from "../../components/book/OpenBook.jsx";
import Shelf from "../../components/book/Shelf.jsx";
import { useLessons } from "../../components/book/useLessons.js";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { usePageTitle } from "../../usePageTitle.js";

const Home = () => {
  const { courses } = CoursesData();
  const [firstCourse] = courses;
  const { lessons, failed } = useLessons(firstCourse?._id);
  usePageTitle();

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>Take one subject and learn it properly.</h1>
          <p>A small library of online courses. Pick a volume and start at page one.</p>
          <Link to="/courses" className="btn">Browse courses</Link>
        </div>
        <Shelf courses={courses} />
      </section>

      {/* While the courses load, or if that fails, the page is just the shelf.
          The courses page says what went wrong and has a button to try again. */}
      {firstCourse && (
        <>
          <section className="container home-courses">
            <h2>On the shelf now</h2>
            <div className="volumes">
              {courses.slice(0, 4).map((course) => (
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
