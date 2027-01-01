import { Link } from "react-router-dom";
import "./home.css";
import CourseVolume from "../../components/book/CourseVolume.jsx";
import Shelf from "../../components/book/Shelf.jsx";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { usePageTitle } from "../../usePageTitle.js";
import Cabinet from "./Cabinet.jsx";
import LibraryCard from "./LibraryCard.jsx";
import LookInside from "./LookInside.jsx";
import { useShelfCourses } from "./useShelfCourses.js";

const Home = () => {
  const { user, loading: userLoading } = UserData();
  const {
    courses: books,
    loading: shelfLoading,
    error: shelfError,
    retry: retryShelf,
  } = useShelfCourses();
  const {
    courses: catalogue,
    loading: catalogueLoading,
    error: catalogueError,
    loadCourses,
  } = CoursesData();
  const { entries } = MyCoursesData();

  const isStudent = user?.role === "user";
  const isInstructor = user?.role === "instructor";
  const isAdmin = user?.role === "admin";

  usePageTitle();

  if (userLoading) {
    return <p className="page-message" role="status">Loading...</p>;
  }

  const catalogueEmpty = !catalogueLoading && !catalogueError && catalogue.length === 0;

  let heading;
  let description;
  let actions;

  if (!user) {
    heading = "Take one subject and learn it properly.";
    description = catalogueEmpty
      ? "Every student has a shelf here. There are no courses in the library yet."
      : "Every student has a shelf here. Log in to open the curtains on yours, or choose your first course from the library.";
    actions = catalogueEmpty ? (
      <>
        <Link to="/login" className="btn">Log in</Link>
        <Link to="/register">Create account</Link>
      </>
    ) : (
      <>
        <Link to="/courses" className="btn">Browse courses</Link>
        <Link to="/login">Log in</Link>
      </>
    );
  } else if (isStudent) {
    if (books.length === 0) {
      heading = "Your shelf is ready.";
      description = catalogueEmpty
        ? "There are no courses in the library yet. When you take one, its book will appear here."
        : "Choose a course and its book will appear here.";
      actions = !catalogueEmpty ? <Link to="/courses" className="btn">Browse courses</Link> : null;
    } else {
      heading = "Your shelf.";
      description = "Open a book to carry on with your lessons.";
      actions = (
        <>
          <Link to="/my-courses" className="btn">My courses</Link>
          <Link to="/courses">Browse courses</Link>
        </>
      );
    }
  } else if (isInstructor) {
    if (books.length === 0) {
      heading = "Your first book belongs here.";
      description = "Add a course, then upload its first lesson.";
      actions = (
        <>
          <Link to="/teach/new" className="btn">Add a course</Link>
          {!catalogueEmpty && <Link to="/courses">Browse courses</Link>}
        </>
      );
    } else {
      heading = "The courses you teach.";
      description = "Open a book to review its lessons or edit the course.";
      actions = (
        <>
          <Link to="/teach/new" className="btn">Add a course</Link>
          <Link to="/teach">Teach</Link>
        </>
      );
    }
  } else if (isAdmin) {
    if (books.length === 0) {
      heading = "The library is ready.";
      description = "Add the first course to the library.";
      actions = <Link to="/teach/new" className="btn">Add a course</Link>;
    } else {
      heading = "The course library.";
      description = "Open a book to review its lessons or manage the course.";
      actions = (
        <>
          <Link to="/teach/new" className="btn">Add a course</Link>
          <Link to="/teach">Teach</Link>
        </>
      );
    }
  }

  const enrolledIds = new Set(entries.map((entry) => entry.course));
  const availableCourses = isStudent
    ? catalogue.filter((course) => !enrolledIds.has(course._id))
    : catalogue;
  const showLibrary = !user || isStudent;

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>{heading}</h1>
          {shelfLoading ? (
            <p role="status">Loading your shelf...</p>
          ) : shelfError ? (
            <p role="alert">
              {`${isAdmin ? "The library" : "Your shelf"} could not be loaded. ${shelfError}`}
            </p>
          ) : (
            <p>{description}</p>
          )}
          <div className="hero-actions">
            {shelfError ? (
              <>
                <button type="button" className="btn" onClick={retryShelf}>Try again</button>
                {!catalogueError && <Link to="/courses">Browse courses</Link>}
              </>
            ) : (
              actions
            )}
          </div>
        </div>
        <Shelf key={user?._id ?? "guest"} courses={books} owner={user?._id} loading={shelfLoading} />
      </section>

      {!shelfLoading && !shelfError && (
        <LookInside key={`${user?._id} ${books.length > 0}`} books={books} />
      )}

      {showLibrary && (catalogueError && !shelfError ? (
        <section className="container home-courses">
          <h2>Available in the library</h2>
          <p role="alert">The library could not be loaded. {catalogueError}</p>
          <button type="button" className="btn" onClick={loadCourses}>Try again</button>
        </section>
      ) : !catalogueLoading && !catalogueError && availableCourses.length > 0 ? (
        <section className="container home-courses">
          <div className="page-head">
            <h2>Available in the library</h2>
            {availableCourses.length > 4 && <Link to="/courses">Browse courses</Link>}
          </div>
          <div className="volumes">
            {availableCourses.slice(0, 4).map((course) => (
              <CourseVolume key={course._id} course={course} />
            ))}
          </div>
        </section>
      ) : null)}

      {catalogue.length > 0 && <Cabinet courses={catalogue} />}
      <LibraryCard />
    </>
  );
};

export default Home;
