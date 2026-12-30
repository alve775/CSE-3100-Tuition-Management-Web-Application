import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";

// The video in its frame. Give it a new key for every lesson, so that nothing of the old
// lesson stays.
//
// src: undefined while the address is not known. The frame is there already then.
// onTryAgain: asks the server for a new address, and gives back whether there is one
const LessonVideo = ({ src, title, onEnded, onTryAgain }) => {
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [startAt, setStartAt] = useState(0); // in seconds
  const [focusMoves, setFocusMoves] = useState(0);
  const content = useRef(null); // the video, or the button that takes its place

  // When one of them had the focus and is replaced by the other, that one gets it.
  useEffect(() => {
    if (focusMoves > 0) content.current?.focus();
  }, [focusMoves]);

  const moveFocus = () => setFocusMoves((count) => count + 1);

  const handleError = ({ currentTarget: video }) => {
    // It is 0 if the video did not even start. Then an earlier place still counts.
    setStartAt(video.currentTime || startAt);
    setFailed(true);
    if (document.activeElement === video) moveFocus();
  };

  const tryAgain = async () => {
    setBusy(true);
    const worked = await onTryAgain();
    setBusy(false);
    if (worked) setFailed(false);
    moveFocus();
  };

  return (
    <div className="lesson-video">
      {failed && (
        <div role="alert">
          <p>This video could not be played.</p>
          <button ref={content} type="button" className="btn" disabled={busy} onClick={tryAgain}>
            {busy ? "Please wait..." : "Try again"}
          </button>
        </div>
      )}
      {src && !failed && (
        <video
          ref={content}
          src={src}
          aria-label={title}
          controls
          playsInline
          preload="metadata"
          controlsList="nodownload"
          tabIndex={0} // not every browser lets a video have the focus without it
          // Only after an error, to go on where it stopped
          autoPlay={startAt > 0}
          onLoadedMetadata={(event) => (event.currentTarget.currentTime = startAt)}
          onEnded={onEnded}
          onError={handleError}
        />
      )}
    </div>
  );
};

LessonVideo.propTypes = {
  src: PropTypes.string,
  title: PropTypes.string.isRequired,
  onEnded: PropTypes.func.isRequired,
  onTryAgain: PropTypes.func.isRequired,
};

export default LessonVideo;
