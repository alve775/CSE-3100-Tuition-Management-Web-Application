import { useSearchParams } from "react-router-dom";
import CourseVolume from "../../components/book/CourseVolume.jsx";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { usePageTitle } from "../../usePageTitle.js";
import "./courses.css";

const Courses = () => {
  const { courses, loading, error, loadCourses } = CoursesData();
  // The chosen category is in the URL (/courses?category=Maths), so it is still chosen
  // when the reader opens a course and then goes back.
  const [searchParams, setSearchParams] = useSearchParams();
  usePageTitle("Courses");

  // A Set keeps every category only once.
  const categories = [...new Set(courses.map((course) => course.category))];
  const inUrl = searchParams.get("category");
  // undefined means all courses. A category that does not exist counts as that too.
  const chosen = categories.find((category) => category === inUrl);
  const shown = chosen ? courses.filter((course) => course.category === chosen) : courses;

  // "replace" keeps the browser's back button from going through every choice.
  const choose = (category) => setSearchParams(category ? { category } : {}, { replace: true });

  // Pick what to show below the heading.
  let content;
  if (loading) {
    content = <p role="status">Loading courses...</p>;
  } else if (error) {
    content = (
      <div role="alert">
        <p>The courses could not be loaded. {error}</p>
        <button type="button" onClick={loadCourses} className="btn">
          Try again
        </button>
      </div>
    );
  } else if (courses.length === 0) {
    content = <p>There are no courses yet. Please come back later.</p>;
  } else {
    content = (
      <>
        {categories.length > 1 && (
          <div className="category-filter" role="group" aria-label="Category">
            {[undefined, ...categories].map((category) => (
              <button
                key={category ?? ""}
                type="button"
                aria-pressed={category === chosen}
                onClick={() => choose(category)}
              >
                {category ?? "All"}
              </button>
            ))}
          </div>
        )}
        <div className="volumes">
          {shown.map((course) => (
            <CourseVolume key={course._id} course={course} titleAs="h2" />
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="container courses-page">
      <h1>Courses</h1>
      {content}
    </div>
  );
};

export default Courses;
