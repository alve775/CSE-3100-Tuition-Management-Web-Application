import { useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, getFieldErrors, showError } from "../../api.js";
import BookCover from "../../components/book/BookCover.jsx";
import Sheet from "../../components/book/Sheet.jsx";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import Field from "../../components/form/Field.jsx";
import { server } from "../../config.js";
import FileField from "./FileField.jsx";
import { checkPicture, readForm } from "./files.js";
import { ignoreSecondClick } from "./ignoreSecondClick.js";
import { useMoveFocus } from "./useMoveFocus.js";
import "./courseForm.css";

// The picture that a course has now. Without its file there is nothing to show.
const PresentPicture = ({ image }) => {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <img
      className="present-picture"
      src={`${server}/${image}`}
      alt="The present picture"
      width="180"
      height="120"
      onError={() => setFailed(true)}
    />
  );
};

PresentPicture.propTypes = {
  image: PropTypes.string.isRequired,
};

// The form for a new course, or for the details of "course" if you give it one. Beside it lies
// the closed book, and its cover follows what the teacher types.
//
// cloth: what the book is bound in, see cloths.js
// onSaved: gets the course that the server has saved
const CourseForm = ({ course, cloth, onSaved }) => {
  const { user } = UserData();
  const { courses, rememberCourse } = CoursesData();
  // Only these two are state, because the cover needs them. The browser keeps the others.
  const [title, setTitle] = useState(course?.title ?? "");
  const [category, setCategory] = useState(course?.category ?? "");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [pictureKey, setPictureKey] = useState(0);
  const form = useRef(null);
  const submitButton = useRef(null);
  const moveFocus = useMoveFocus(form);
  const categoriesId = useId();

  const categories = [...new Set(courses.map(({ category }) => category))];

  const save = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const body = readForm(formElement);
    setErrors({});
    setSaving(true);
    // The button is off while the server saves, and then it loses the focus.
    let nextFocus = () => submitButton.current;

    try {
      const { message, course: saved } = course
        ? await api.put(`/api/course/${course._id}`, body)
        : await api.post("/api/course/new", body);
      rememberCourse(saved);
      toast.success(message);
      // Reset both the selected file and any warning about a rejected picture.
      setPictureKey((key) => key + 1);
      onSaved?.(saved);
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        nextFocus = () => form.current.querySelector("[aria-invalid]");
      } else {
        showError(error);
      }
    }
    setSaving(false);
    moveFocus(nextFocus);
  };

  return (
    <div className="course-form">
      {/* Only to look at: it repeats what is in the form. */}
      <div className="course-form-cover" aria-hidden="true">
        <BookCover course={{ title: title.trim() || "Title", category, cloth }} titleAs="span" />
      </div>
      <Sheet color={cloth.color}>
        <form
          ref={form}
          className="form"
          aria-label={course ? "Details" : "Add a course"}
          onSubmit={save}
        >
          <Field label="Title" error={errors.title}>
            {(field) => (
              <input
                {...field}
                name="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={200}
                required
              />
            )}
          </Field>
          <Field label="Category" error={errors.category}>
            {(field) => (
              <input
                {...field}
                name="category"
                list={categoriesId}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                maxLength={100}
                required
              />
            )}
          </Field>
          {/* The browser suggests these while the teacher types. */}
          <datalist id={categoriesId}>
            {categories.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <Field label="Teacher" error={errors.createdBy}>
            {(field) => (
              <input
                {...field}
                name="createdBy"
                defaultValue={course ? course.createdBy : user.name}
                maxLength={100}
                required
              />
            )}
          </Field>
          <div className="form-row">
            {/* step="any" also allows 1.5 */}
            <Field label="Length in weeks" error={errors.duration}>
              {(field) => (
                <input
                  {...field}
                  type="number"
                  name="duration"
                  defaultValue={course?.duration}
                  min="0.1"
                  step="any"
                  required
                />
              )}
            </Field>
            <Field label="Price in taka" hint="0 means free" error={errors.price}>
              {(field) => (
                <input
                  {...field}
                  type="number"
                  name="price"
                  defaultValue={course?.price}
                  min="0"
                  step="any"
                  required
                />
              )}
            </Field>
          </div>
          <Field label="Description" error={errors.description}>
            {(field) => (
              <textarea
                {...field}
                name="description"
                defaultValue={course?.description}
                maxLength={5000}
                required
              />
            )}
          </Field>
          <FileField
            key={pictureKey}
            label="Picture"
            hint={`${course?.image ? "Choose a file to replace it." : "Optional."} A jpg, png or webp file up to 5 MB.`}
            accept="image/jpeg,image/png,image/webp"
            check={checkPicture}
          >
            {/* With the key, a new picture gets a new chance to load. */}
            {course?.image && <PresentPicture key={course.image} image={course.image} />}
          </FileField>
          <button
            ref={submitButton}
            type="submit"
            className="btn"
            disabled={saving}
            onClick={ignoreSecondClick}
          >
            {saving ? "Please wait..." : course ? "Save changes" : "Add course"}
          </button>
        </form>
      </Sheet>
    </div>
  );
};

CourseForm.propTypes = {
  course: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    category: PropTypes.string.isRequired,
    createdBy: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    duration: PropTypes.number,
    price: PropTypes.number,
    image: PropTypes.string,
  }),
  cloth: PropTypes.shape({ color: PropTypes.string.isRequired }).isRequired,
  onSaved: PropTypes.func,
};

export default CourseForm;
