import { useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, showError } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";

// Asks before it deletes "lesson". While that is null, nothing is shown.
//
// onDeleted: only when it worked
// onEnd: after every answer of the server. The question stays until this is done.
const DeleteLesson = ({ lesson, onCancel, onDeleted, onEnd }) => {
  const { refreshMyCourses } = MyCoursesData();
  const [busy, setBusy] = useState(false);

  const deleteLesson = async () => {
    setBusy(true);
    try {
      const { message } = await api.delete(`/api/lecture/${lesson._id}`);
      toast.success(message);
      refreshMyCourses(); // a finished lesson that is gone does not count any more
      onDeleted();
    } catch (error) {
      showError(error);
    }
    await onEnd();
    setBusy(false);
  };

  return (
    <ConfirmDialog
      open={lesson !== null}
      title="Delete this lesson?"
      confirmLabel="Delete lesson"
      danger
      busy={busy}
      onConfirm={deleteLesson}
      onCancel={onCancel}
    >
      <p>{lesson?.title} and its video are deleted for good.</p>
      <p>This also removes all questions and replies for this lesson.</p>
    </ConfirmDialog>
  );
};

DeleteLesson.propTypes = {
  lesson: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
  }),
  onCancel: PropTypes.func.isRequired,
  onDeleted: PropTypes.func.isRequired,
  onEnd: PropTypes.func.isRequired,
};

export default DeleteLesson;
