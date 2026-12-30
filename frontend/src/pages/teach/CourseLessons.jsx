import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import OpenBook from "../../components/book/OpenBook.jsx";
import { useLessons } from "../../components/book/useLessons.js";
import DeleteLesson from "./DeleteLesson.jsx";
import LessonForm from "./LessonForm.jsx";
import LessonRows from "./LessonRows.jsx";
import { useLessonSave } from "./lessonSaves.js";
import { useMoveFocus } from "./useMoveFocus.js";

// The open book of a course: its lessons on the left page, and the form for them on the right.
const CourseLessons = ({ course }) => {
  const { lessons, failed, loadLessons } = useLessons(course._id);
  const [editing, setEditing] = useState(null); // the lesson that is open in the form
  const [deleting, setDeleting] = useState(null); // the lesson that the dialog asks about
  const saving = Boolean(useLessonSave(course._id));
  const area = useRef(null); // the book and the dialog
  const titleField = useRef(null);
  const moveFocus = useMoveFocus(area);

  // React runs the function that an effect gives back when "saving" changes. So this loads the
  // list as soon as a lesson is saved, also when the upload was started before the teacher
  // looked at another page.
  useEffect(() => {
    if (saving) return () => loadLessons();
  }, [saving, loadLessons]);

  const edit = (lesson) => {
    setEditing(lesson);
    moveFocus(() => titleField.current);
  };

  // Back to the button that the teacher came from
  const stopEditing = () => {
    setEditing(null);
    moveFocus(() => document.getElementById(`edit-${editing._id}`));
  };

  // After the question, also if it did not work: somebody else may have deleted the lesson.
  const afterDelete = async () => {
    const place = lessons.indexOf(deleting);
    const neighbour = lessons[place + 1] ?? lessons[place - 1];
    await loadLessons();
    setDeleting(null);
    moveFocus(
      () =>
        document.getElementById(`delete-${deleting._id}`) ??
        document.getElementById(`delete-${neighbour?._id}`) ??
        titleField.current
    );
  };

  return (
    <div ref={area}>
      <div className="lessons-book">
        <OpenBook
          color={course.cloth.color}
          left={
            <>
              <h1 className={course.title.length > 40 ? "long-title" : undefined}>{course.title}</h1>
              <Link to={`/courses/${course._id}`} className="course-link">Open the course page</Link>
              <LessonRows
                courseId={course._id}
                lessons={lessons}
                failed={failed}
                disabled={saving}
                onTryAgain={loadLessons}
                onEdit={edit}
                onDelete={setDeleting}
              />
            </>
          }
          right={
            <>
              {/* This form stays while another lesson is edited, only hidden. So a half-typed new
                  lesson is not lost, and neither is its video: a page cannot put a file back. */}
              <LessonForm
                courseId={course._id}
                hidden={editing !== null}
                titleRef={editing ? undefined : titleField}
                onSaved={() => moveFocus(() => titleField.current)}
              />
              {editing && (
                <LessonForm
                  key={editing._id}
                  courseId={course._id}
                  lesson={editing}
                  titleRef={titleField}
                  onSaved={stopEditing}
                  onCancel={stopEditing}
                />
              )}
            </>
          }
        />
      </div>
      <DeleteLesson
        lesson={deleting}
        onCancel={() => setDeleting(null)}
        onDeleted={() => editing?._id === deleting._id && setEditing(null)}
        onEnd={afterDelete}
      />
    </div>
  );
};

CourseLessons.propTypes = {
  course: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    cloth: PropTypes.shape({ color: PropTypes.string.isRequired }).isRequired,
  }).isRequired,
};

export default CourseLessons;
