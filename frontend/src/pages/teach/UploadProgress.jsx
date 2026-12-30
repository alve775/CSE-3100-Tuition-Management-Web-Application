import PropTypes from "prop-types";

// How far the upload of a video is. When everything has arrived, the server still has to save
// the file. Then it is too late to cancel.
const UploadProgress = ({ title, percent, onCancel }) => (
  <>
    <p className="upload-text">
      <span>{title}</span>
      <span>{percent === 100 ? "Saving..." : `${percent}%`}</span>
    </p>
    <progress aria-label={`Uploading ${title}`} value={percent} max="100" />
    {percent < 100 && (
      <button type="button" className="btn btn-plain" onClick={onCancel}>
        Cancel upload
      </button>
    )}
  </>
);

UploadProgress.propTypes = {
  title: PropTypes.string.isRequired,
  percent: PropTypes.number.isRequired,
  onCancel: PropTypes.func.isRequired,
};

export default UploadProgress;
