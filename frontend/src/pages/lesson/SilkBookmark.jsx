import PropTypes from "prop-types";
import { formatTimestamp } from "./studyState.js";

// Woven silk ribbon bookmark tucked into the open book spine.
// Clicking places a manual bookmark at the current playback second.
const SilkBookmark = ({ currentTime, bookmarkCount, onMarkPlace }) => {
  const timeText = formatTimestamp(currentTime);

  return (
    <button
      type="button"
      className="silk-bookmark"
      onClick={onMarkPlace}
      aria-label={`Place silk bookmark at ${timeText}`}
      title={`Bookmark ${timeText}`}
    >
      <span className="silk-bookmark-weave" aria-hidden="true" />
      <span className="silk-bookmark-tag">
        <span className="silk-bookmark-time">{timeText}</span>
        {bookmarkCount > 0 && (
          <span className="silk-bookmark-count" aria-hidden="true">
            {bookmarkCount}
          </span>
        )}
      </span>
    </button>
  );
};

SilkBookmark.propTypes = {
  currentTime: PropTypes.number.isRequired,
  bookmarkCount: PropTypes.number.isRequired,
  onMarkPlace: PropTypes.func.isRequired,
};

export default SilkBookmark;
