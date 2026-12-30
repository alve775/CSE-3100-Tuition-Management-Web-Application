import { useEffect, useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import axios from "axios";
import { getFieldErrors, showError } from "../../api.js";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";
import Field from "../../components/form/Field.jsx";
import FileField from "./FileField.jsx";
import UploadProgress from "./UploadProgress.jsx";
import { checkVideo, readForm } from "./files.js";
import { ignoreSecondClick } from "./ignoreSecondClick.js";
import { saveLesson, useLessonSave } from "./lessonSaves.js";
import { useMoveFocus } from "./useMoveFocus.js";

// The form for a new lesson, or for the changes to "lesson" if you give it one.
//
// hidden: keeps the form and everything in it, but does not show it
// titleRef: a ref for the first field, so that the page can give it the focus
const LessonForm = ({ courseId, lesson, hidden = false, titleRef, onSaved, onCancel }) => {
  const { refreshMyCourses } = MyCoursesData();
  // What is being saved in this course now. It can also be an upload that was started before
  // the teacher looked at another page, so this form may not know it.
  const save = useLessonSave(courseId);
  const [errors, setErrors] = useState({});
  const form = useRef(null);
  const actions = useRef(null); // the place of the buttons, and of the progress
  const submitButton = useRef(null);
  const moveFocus = useMoveFocus(form);
  const headingId = useId();

  const isUploading = save?.percent !== undefined;
  const isUploaded = save?.percent === 100;

  // "Cancel upload" goes away when everything has arrived. It may have had the focus.
  useEffect(() => {
    if (isUploaded && document.activeElement === document.body) {
      actions.current.focus({ preventScroll: true });
    }
  }, [isUploaded]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const body = readForm(formElement);
    setErrors({});
    // The fields and the button are off from now on, and "Cancel upload" must not get the focus
    // by itself: pressing Enter twice would start the upload and cancel it.
    actions.current.focus({ preventScroll: true });

    try {
      const { message } = await saveLesson(courseId, lesson, body);
      toast.success(message);
      // Students see how many lessons there are, and a teacher can be a student too.
      refreshMyCourses();
      formElement.reset();
      onSaved();
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (form.current && Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        moveFocus(() => form.current.querySelector("[aria-invalid]"));
      } else {
        if (!axios.isCancel(error)) showError(error);
        moveFocus(() => submitButton.current);
      }
    }
  };

  return (
    <form
      ref={form}
      className="form"
      aria-labelledby={headingId}
      hidden={hidden}
      onSubmit={handleSubmit}
    >
      <h2 id={headingId}>{lesson ? "Edit lesson" : "Add a lesson"}</h2>
      {/* A disabled fieldset turns off every field in it. */}
      <fieldset disabled={save !== undefined}>
        <Field label="Title" error={errors.title}>
          {(field) => (
            <input
              {...field}
              ref={titleRef}
              name="title"
              defaultValue={lesson?.title}
              maxLength={200}
              required
            />
          )}
        </Field>
        <Field label="Description" error={errors.description}>
          {(field) => (
            <textarea
              {...field}
              name="description"
              defaultValue={lesson?.description}
              maxLength={5000}
              required
            />
          )}
        </Field>
        {/* It also offers .mov, so that a teacher with an iPhone can read what to do. */}
        <FileField
          label="Video"
          hint={`${lesson ? "Leave this empty to keep the video. " : ""}An mp4 or webm file up to 500 MB.`}
          accept="video/*"
          check={checkVideo}
          required={!lesson}
        />
      </fieldset>
      <div ref={actions} className="lesson-actions" tabIndex={-1}>
        {isUploading ? (
          <UploadProgress
            title={save.title}
            percent={save.percent}
            onCancel={() => {
              // This button goes away in a moment, so the focus moves on now.
              actions.current.focus({ preventScroll: true });
              save.cancel();
            }}
          />
        ) : (
          <>
            <button
              ref={submitButton}
              type="submit"
              className="btn"
              disabled={save !== undefined}
              onClick={ignoreSecondClick}
            >
              {save ? "Please wait..." : lesson ? "Save lesson" : "Add lesson"}
            </button>
            {lesson && (
              <button
                type="button"
                className="btn btn-plain"
                disabled={save !== undefined}
                onClick={onCancel}
              >
                Cancel
              </button>
            )}
          </>
        )}
      </div>
    </form>
  );
};

LessonForm.propTypes = {
  courseId: PropTypes.string.isRequired,
  lesson: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
  }),
  hidden: PropTypes.bool,
  titleRef: PropTypes.shape({ current: PropTypes.instanceOf(Element) }),
  onSaved: PropTypes.func.isRequired,
  onCancel: PropTypes.func,
};

export default LessonForm;
