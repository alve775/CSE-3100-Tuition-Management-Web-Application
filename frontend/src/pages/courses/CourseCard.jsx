import { useState } from "react";
import PropTypes from "prop-types";
import { server } from "../../config.js";

const CourseCard = ({ course }) => {
  // True when the browser could not load the image, for example a deleted file.
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="course-card">
      {course.image && !imageFailed ? (
        <img
          src={`${server}/${course.image}`}
          alt=""
          className="course-image"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div className="course-image no-image">No image</div>
      )}
      <h3>{course.title}</h3>
      <p className="category">{course.category}</p>
      <p>{course.description}</p>
      <p>By {course.createdBy}</p>
      <p>
        <strong>Duration:</strong> {course.duration}
      </p>
      <p>
        <strong>Price:</strong> {course.price}
      </p>
    </div>
  );
};

CourseCard.propTypes = {
  course: PropTypes.shape({
    title: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    category: PropTypes.string.isRequired,
    createdBy: PropTypes.string.isRequired,
    duration: PropTypes.number.isRequired,
    price: PropTypes.number.isRequired,
    image: PropTypes.string,
  }).isRequired,
};

export default CourseCard;
