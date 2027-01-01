import { useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, showError } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";
import { count } from "./count.js";
import { useLessonSave } from "./lessonSaves.js";

// For example "Algebra, its 8 lessons and their videos are deleted for good."
function whatIsDeleted(title, lessons) {
  if (lessons === 0) return `${title} is deleted for good.`;
  const videos = lessons === 1 ? "its video" : "their videos";
  return `${title}, its ${count(lessons, "lesson")} and ${videos} are deleted for good.`;
}

const DeleteCourse = ({ course, onDeleted }) => {
  const { refreshCourses, removeCourse } = CoursesData();
  const { refreshMyCourses } = MyCoursesData();
  const [busy, setBusy] = useState(false);
  // How many lessons and students the course has. While this is set, the question is open.
  const [numbers, setNumbers] = useState(null);
  const isSavingLesson = useLessonSave(course._id) !== undefined;

  // Gets the numbers now and not with the page, so that they are true when somebody decides.
  const ask = async () => {
    // Not "disabled", because then the button would lose the focus, and the browser could not
    // give it back when the question closes.
    if (busy) return;
    setBusy(true);
    try {
      const { courses } = await api.get("/api/teach/courses");
      const found = courses.find(({ course: id }) => id === course._id);
      if (found) setNumbers(found);
      // Somebody else has deleted it. With the new list, the page says so.
      else await refreshCourses();
    } catch (error) {
      showError(error);
    }
    setBusy(false);
  };

  const deleteCourse = async () => {
    setBusy(true);
    try {
      const { message } = await api.delete(`/api/course/${course._id}`);
      toast.success(message);
      removeCourse(course._id);
      onDeleted();
      refreshCourses();
      refreshMyCourses();
    } catch (error) {
      showError(error);
    }
    setBusy(false);
    setNumbers(null);
  };

  return (
    <section>
      <h2>Delete this course</h2>
      <p>This also deletes its lessons and their videos, and students lose access.</p>
      <button type="button" className="btn btn-danger" disabled={isSavingLesson} onClick={ask}>
        {busy && !numbers ? "Please wait..." : "Delete course"}
      </button>
      <ConfirmDialog
        open={numbers !== null}
        title="Delete this course?"
        confirmLabel="Delete course"
        danger
        busy={busy}
        onConfirm={deleteCourse}
        onCancel={() => setNumbers(null)}
      >
        {numbers && <p>{whatIsDeleted(course.title, numbers.lessons)}</p>}
        {numbers?.students > 0 && (
          <p>{count(numbers.students, "student")} {numbers.students === 1 ? "loses" : "lose"} access.</p>
        )}
        <p>This also removes coursework, grades, discussions, certificates, classes, attendance and fee records.</p>
      </ConfirmDialog>
    </section>
  );
};

DeleteCourse.propTypes = {
  course: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
  }).isRequired,
  onDeleted: PropTypes.func.isRequired,
};

export default DeleteCourse;
