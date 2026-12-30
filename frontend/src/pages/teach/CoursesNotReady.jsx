import Message from "../../components/Message.jsx";
import { CoursesData } from "../../components/context/CoursesContext.jsx";

// Stands in for a page that needs the course list, while that is loading or after it failed.
const CoursesNotReady = () => {
  const { error, loadCourses } = CoursesData();

  if (!error) return <p className="page-message" role="status">Loading...</p>;

  return (
    <Message title="This page could not be loaded" role="alert">
      <p>{error}</p>
      <button type="button" className="btn" onClick={loadCourses}>
        Try again
      </button>
    </Message>
  );
};

export default CoursesNotReady;
